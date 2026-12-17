'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin, type AdminSession } from '@/lib/auth';
import {
  createInvitation,
  INVITATION_KEY,
  invitationPath,
  readInvitation,
  unusablePassword,
  type InvitationKind,
} from '@/lib/invitation';
import { revokeAllConnections } from '@/lib/mcp/store';
import { createAdminClient } from '@/lib/supabase/admin';
import { accountStatus, canManageAccounts, revokeProblem } from '@/lib/team-accounts';

type Failure = { ok: false; error: string };

/** Un lien d'accès, montré une seule fois : la base n'en garde que l'empreinte. */
export type IssuedLink = {
  ok: true;
  path: string;
  email: string;
  expiresAt: string;
  kind: InvitationKind;
};

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Qui agit, et avec quel client. Le rôle se vérifie ici et pas seulement dans
 * l'interface : une action serveur s'appelle sans passer par ses boutons.
 */
async function accountManager(): Promise<
  { ok: true; admin: AdminSession; client: AdminClient } | Failure
> {
  const admin = await requireAdmin();
  if (!canManageAccounts(admin)) {
    return { ok: false, error: 'Seul un compte « admin » peut gérer les comptes.' };
  }
  const client = createAdminClient();
  if (!client) return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY manquante sur le serveur.' };
  return { ok: true, admin, client };
}

const roleSchema = z.enum(['admin', 'editor']);
const createSchema = z.object({
  email: z.string().trim().toLowerCase().email('Adresse email invalide.').max(254),
  role: roleSchema,
});
const targetSchema = z.object({ userId: z.string().uuid() });
const restoreSchema = targetSchema.extend({ role: roleSchema });

const INVALID: Failure = { ok: false, error: 'Compte invalide.' };

/** Crée un compte sans mot de passe connu, lui donne ses droits et rend son lien d'accès. */
export async function createTeamAccount(input: {
  email: string;
  role: 'admin' | 'editor';
}): Promise<IssuedLink | Failure> {
  const manager = await accountManager();
  if (!manager.ok) return manager;
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides.' };
  }
  const { admin, client } = manager;
  const { email, role } = parsed.data;

  const { token, record } = createInvitation('access');
  const { data, error } = await client.auth.admin.createUser({
    email,
    password: unusablePassword(),
    email_confirm: true,
    app_metadata: { [INVITATION_KEY]: record },
  });
  if (error || !data.user) {
    return {
      ok: false,
      error:
        error?.code === 'email_exists'
          ? 'Un compte existe déjà avec cette adresse : cherche-le dans les listes de cette page.'
          : `Le compte n’a pas pu être créé : ${error?.message ?? 'réponse vide'}`,
    };
  }

  const { error: roleError } = await client
    .from('admin_users')
    .insert({ user_id: data.user.id, role });
  if (roleError) {
    // Le compte vient d'être créé et ne sert à rien sans droits : on le retire
    // pour que la même adresse puisse être réessayée.
    await client.auth.admin.deleteUser(data.user.id);
    return { ok: false, error: `Les droits n’ont pas pu être donnés : ${roleError.message}` };
  }

  await logAdminAction(admin, {
    action: 'acces.compte_cree',
    target: data.user.id,
    details: { role },
  });
  revalidatePath('/comptes');
  return {
    ok: true,
    path: invitationPath(data.user.id, token),
    email,
    expiresAt: record.expires_at,
    kind: record.kind,
  };
}

/** Pose un nouveau lien sur un compte ; le précédent cesse de marcher. */
async function issueLink(
  client: AdminClient,
  userId: string,
  kind: InvitationKind,
): Promise<IssuedLink | Failure> {
  const { token, record } = createInvitation(kind);
  const { data, error } = await client.auth.admin.updateUserById(userId, {
    app_metadata: { [INVITATION_KEY]: record },
  });
  if (error || !data.user) {
    return {
      ok: false,
      error: `Le lien n’a pas pu être créé : ${error?.message ?? 'réponse vide'}`,
    };
  }
  return {
    ok: true,
    path: invitationPath(userId, token),
    email: data.user.email ?? '',
    expiresAt: record.expires_at,
    kind,
  };
}

/**
 * Un nouveau lien pour un compte qui a ses droits : invitation perdue ou
 * périmée, ou mot de passe oublié. Le mot de passe actuel marche tant que le
 * lien n'a pas servi, et la double authentification reste demandée ensuite.
 */
export async function issueAccessLink(input: { userId: string }): Promise<IssuedLink | Failure> {
  const manager = await accountManager();
  if (!manager.ok) return manager;
  const parsed = targetSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const { admin, client } = manager;
  const { userId } = parsed.data;

  const [{ data: row }, { data: account }] = await Promise.all([
    client.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle(),
    client.auth.admin.getUserById(userId),
  ]);
  if (!row || !account.user) {
    return { ok: false, error: 'Ce compte n’a plus accès au back-office : recharge la page.' };
  }

  // Un compte rétabli garde son appli d'authentification mais n'a plus de mot de
  // passe : c'est son état, et non l'appli seule, qui dit de quel lien il s'agit.
  const status = accountStatus({
    hasMfa: (account.user.factors ?? []).some((f) => f.status === 'verified'),
    invitation: readInvitation(account.user.app_metadata),
    lastSignInAt: account.user.last_sign_in_at ?? null,
  });
  const link = await issueLink(client, userId, status.kind === 'active' ? 'password' : 'access');
  if (!link.ok) return link;

  await logAdminAction(admin, {
    action: 'acces.lien_tire',
    target: userId,
    details: { motif: link.kind === 'access' ? 'invitation' : 'mot_de_passe' },
  });
  revalidatePath('/comptes');
  return link;
}

/**
 * Retire l'accès, tout de suite : chaque page et chaque règle de la base relit
 * `admin_users`. Le mot de passe est ensuite remplacé par un autre que personne
 * ne connaît, ce qui ferme toutes les sessions du compte : un accès rétabli plus
 * tard ne ranime ni une ancienne session, ni un ancien mot de passe, ni un Claude
 * branché avant.
 *
 * Le compte lui-même reste, pour pouvoir être rétabli.
 */
export async function revokeTeamAccount(input: {
  userId: string;
}): Promise<{ ok: true; warning?: string } | Failure> {
  const manager = await accountManager();
  if (!manager.ok) return manager;
  const parsed = targetSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const { admin, client } = manager;
  const { userId } = parsed.data;

  const problem = revokeProblem(admin, userId);
  if (problem) return { ok: false, error: problem };

  const { data: removed, error } = await client
    .from('admin_users')
    .delete()
    .eq('user_id', userId)
    .select('role');
  if (error) return { ok: false, error: `L’accès n’a pas pu être retiré : ${error.message}` };
  if (!removed?.length) {
    return { ok: false, error: 'Ce compte n’a déjà plus accès au back-office : recharge la page.' };
  }

  await logAdminAction(admin, {
    action: 'acces.revoque',
    target: userId,
    details: { role: removed[0]?.role },
  });

  const { error: closeError } = await client.auth.admin.updateUserById(userId, {
    password: unusablePassword(),
    app_metadata: { [INVITATION_KEY]: null },
  });
  const claudeCut = await revokeAllConnections(userId).then(
    () => true,
    (e: unknown) => {
      console.error('[comptes] Claude non coupé après révocation :', e);
      return false;
    },
  );
  revalidatePath('/comptes');
  if (closeError) {
    console.error('[comptes] sessions non fermées après révocation :', closeError.message);
    return {
      ok: true,
      warning:
        'L’accès est coupé, mais l’ancien mot de passe du compte n’a pas pu être effacé. Le compte ne voit plus rien du back-office.',
    };
  }
  if (!claudeCut) {
    return {
      ok: true,
      warning:
        'L’accès est coupé, mais le Claude de ce compte est resté branché : il ne peut rien faire pour l’instant, et il repartirait si tu rétablissais l’accès.',
    };
  }
  return { ok: true };
}

/** Redonne l'accès à un compte existant, avec un lien pour choisir un nouveau mot de passe. */
export async function restoreTeamAccount(input: {
  userId: string;
  role: 'admin' | 'editor';
}): Promise<IssuedLink | Failure> {
  const manager = await accountManager();
  if (!manager.ok) return manager;
  const parsed = restoreSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const { admin, client } = manager;
  const { userId, role } = parsed.data;

  // Le lien d'abord : sans droits il n'ouvre rien, alors que des droits sans
  // lien laisseraient un compte que personne ne peut utiliser.
  const link = await issueLink(client, userId, 'access');
  if (!link.ok) return link;
  const { error } = await client.from('admin_users').insert({ user_id: userId, role });
  if (error) {
    return {
      ok: false,
      error:
        error.code === '23505'
          ? 'Ce compte a déjà accès au back-office : recharge la page.'
          : `Les droits n’ont pas pu être donnés : ${error.message}`,
    };
  }

  await logAdminAction(admin, { action: 'acces.retabli', target: userId, details: { role } });
  revalidatePath('/comptes');
  return link;
}
