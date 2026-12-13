import 'server-only';
import type { User } from '@supabase/supabase-js';
import { readInvitation } from '@/lib/invitation';
import type { createAdminClient } from '@/lib/supabase/admin';
import type { ClosedAccount, TeamAccount } from '@/lib/team-accounts';

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

/** Largement au-dessus d'une équipe : l'inscription publique est fermée sur cette base. */
const AUTH_PAGE = 1000;

export type TeamAccounts = { open: TeamAccount[]; closed: ClosedAccount[] };

/**
 * Les comptes du Supabase web : ceux qui ont des droits (`admin_users`), et les
 * autres comptes connus du serveur d'Auth, révoqués ou jamais admis.
 *
 * Les comptes ouverts sont relus un par un : la liste du serveur d'Auth ne dit
 * pas si une double authentification est enregistrée.
 */
export async function loadTeamAccounts(client: AdminClient): Promise<TeamAccounts> {
  const [roles, users] = await Promise.all([
    client.from('admin_users').select('user_id, role, created_at').order('created_at'),
    client.auth.admin.listUsers({ page: 1, perPage: AUTH_PAGE }),
  ]);
  if (roles.error) throw new Error(roles.error.message);
  if (users.error) throw new Error(users.error.message);

  const known = new Map<string, User>(users.data.users.map((u) => [u.id, u]));
  const open = await Promise.all(
    (roles.data ?? []).map(async (row): Promise<TeamAccount> => {
      const [detail, last] = await Promise.all([
        client.auth.admin.getUserById(row.user_id),
        client
          .from('admin_audit_log')
          .select('created_at, action')
          .eq('actor_id', row.user_id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const user = detail.data.user ?? known.get(row.user_id) ?? null;
      const invitation = readInvitation(user?.app_metadata);
      return {
        id: row.user_id,
        email: user?.email ?? '',
        role: row.role,
        createdAt: user?.created_at ?? row.created_at,
        lastSignInAt: user?.last_sign_in_at ?? null,
        hasMfa: detail.data.user
          ? (detail.data.user.factors ?? []).some((f) => f.status === 'verified')
          : null,
        invitation: invitation && {
          kind: invitation.kind,
          issued_at: invitation.issued_at,
          expires_at: invitation.expires_at,
        },
        lastAction: last.data ? { at: last.data.created_at, action: last.data.action } : null,
      };
    }),
  );

  const openIds = new Set(open.map((a) => a.id));
  const others = users.data.users.filter((u) => !openIds.has(u.id) && !u.is_anonymous);
  const revocations = new Map<string, { at: string; by: string }>();
  if (others.length > 0) {
    // Les plus anciennes d'abord : la dernière révocation d'un compte l'emporte.
    const { data } = await client
      .from('admin_audit_log')
      .select('target, created_at, actor_email')
      .eq('action', 'acces.revoque')
      .order('created_at');
    for (const row of data ?? []) {
      if (row.target) revocations.set(row.target, { at: row.created_at, by: row.actor_email });
    }
  }

  return {
    open,
    closed: others.map((u) => ({
      id: u.id,
      email: u.email ?? '',
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      revoked: revocations.get(u.id) ?? null,
    })),
  };
}
