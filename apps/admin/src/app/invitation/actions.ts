'use server';

import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import type { AdminRole } from '@/lib/access';
import { logAdminAction } from '@/lib/audit';
import {
  checkInvitation,
  INVITATION_KEY,
  parseInvitationKey,
  readInvitation,
} from '@/lib/invitation';
import { revokeAllConnections } from '@/lib/mcp/store';
import { passwordProblem } from '@/lib/password-rules';
import { createAdminClient } from '@/lib/supabase/admin';
import { createServerClient } from '@/lib/supabase/server';

type Failure = { ok: false; error: string };

/** Le même message pour un compte inconnu, un jeton faux et un lien déjà utilisé. */
const DEAD_LINK: Failure = {
  ok: false,
  error: 'Ce lien n’est plus valable : il a déjà servi, ou un plus récent l’a remplacé.',
};

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Le compte que ce lien ouvre. Ces deux actions sont publiques, par nature :
 * le jeton est la seule preuve, et il se revérifie à chaque appel.
 */
async function resolve(
  key: unknown,
): Promise<{ ok: true; client: AdminClient; user: User; role: AdminRole } | Failure> {
  const parsed = typeof key === 'string' ? parseInvitationKey(key) : null;
  if (!parsed) return DEAD_LINK;
  const client = createAdminClient();
  if (!client) {
    return { ok: false, error: 'Le back-office ne peut pas vérifier ce lien pour le moment.' };
  }

  const { data } = await client.auth.admin.getUserById(parsed.userId);
  if (!data.user) return DEAD_LINK;
  const state = checkInvitation(readInvitation(data.user.app_metadata), parsed.token);
  if (state === 'invalid') return DEAD_LINK;
  if (state === 'expired') {
    return {
      ok: false,
      error: 'Ce lien est périmé. Demande un nouveau lien à la personne qui te l’a envoyé.',
    };
  }

  // Un compte révoqué a perdu son lien ; cette relecture couvre le cas où
  // l'effacement du lien aurait échoué.
  const { data: row } = await client
    .from('admin_users')
    .select('role')
    .eq('user_id', parsed.userId)
    .maybeSingle();
  if (!row) return DEAD_LINK;
  return { ok: true, client, user: data.user, role: row.role };
}

/** Vérifie le lien sans l'utiliser, et dit de quel compte il s'agit. */
export async function openInvitation(key: string): Promise<{ ok: true; email: string } | Failure> {
  const found = await resolve(key);
  return found.ok ? { ok: true, email: found.user.email ?? '' } : found;
}

/**
 * Enregistre le mot de passe choisi et efface le lien, en une seule écriture :
 * le serveur d'Auth ferme au passage les autres sessions du compte. La personne
 * est ensuite connectée et poursuit sur la double authentification.
 */
export async function chooseInvitationPassword(key: string, password: string): Promise<Failure> {
  const problem =
    typeof password === 'string' ? passwordProblem(password) : 'Mot de passe manquant.';
  if (problem) return { ok: false, error: problem };
  const found = await resolve(key);
  if (!found.ok) return found;
  const { client, user, role } = found;

  const { error } = await client.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
    app_metadata: { [INVITATION_KEY]: null },
  });
  if (error) return { ok: false, error: `Mot de passe refusé : ${error.message}` };
  // Un nouveau mot de passe ferme les sessions du compte : les Claude branchés aussi.
  await revokeAllConnections(user.id).catch((e: unknown) =>
    console.error('[invitation] Claude non coupé :', e),
  );

  const email = user.email ?? '';
  await logAdminAction(
    { userId: user.id, email, role },
    { action: 'acces.mot_de_passe_choisi', target: user.id },
  );

  const supabase = await createServerClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  redirect(signInError ? '/login' : '/securite');
}
