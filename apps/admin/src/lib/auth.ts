import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  aalOf,
  decideAccess,
  deniedRedirect,
  type AccessState,
  type AdminRole,
  type AdminSession,
  type RoleLookup,
} from '@/lib/access';
import { mcpActor } from '@/lib/mcp/actor';
import { RETURN_PATH_HEADER, withNext } from '@/lib/next-path';

export type { AccessState, AdminSession };

/**
 * État d'accès de la requête en cours (cf. `lib/access.ts`).
 *
 * Stratégie en 2 temps :
 *   1. SSR client (cookies aware) → vérifie que le jeton de la session est valide
 *      via `auth.getUser(jwt)` (réseau vers Supabase, anti-tampering), puis lit
 *      son niveau `aal` et les facteurs vérifiés du compte (double authentification).
 *   2. Service-role client → vérifie l'appartenance à `admin_users`.
 *      On bypass volontairement la RLS sur cette table car on a déjà
 *      authentifié le user à l'étape 1 ; ça évite tout aléa lié aux
 *      policies RLS récursives ou aux subtilités de timing JWT/cookies.
 *
 * Cached pour partager le résultat entre Server Components d'une même req.
 */
export const getAccessState = cache(async (): Promise<AccessState> => {
  const supabase = await createServerClient();
  // Le jeton est lu une fois puis vérifié par le serveur d'Auth : son `aal` est
  // celui de ce même jeton, pas d'un autre rafraîchi entre-temps.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const jwt = session?.access_token;
  const {
    data: { user },
  } = jwt ? await supabase.auth.getUser(jwt) : { data: { user: null } };
  if (!jwt || !user) return decideAccess(null, { ok: true, role: null });
  const assurance = {
    current: aalOf(jwt),
    hasVerifiedFactor: (user.factors ?? []).some((f) => f.status === 'verified'),
  };

  const admin = createAdminClient();
  if (!admin) {
    console.warn('[admin/auth] SUPABASE_SERVICE_ROLE_KEY manquante.');
    return decideAccess(user, { ok: false }, assurance);
  }
  const { data, error } = await admin
    .from('admin_users')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) console.warn('[admin/auth] lecture de admin_users en échec :', error.message);
  const lookup: RoleLookup = error
    ? { ok: false }
    : { ok: true, role: (data as { role: AdminRole } | null)?.role ?? null };
  return decideAccess(user, lookup, assurance);
});

/** La session admin, ou `null` si la personne n'est pas connectée ou pas admin. */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const actor = mcpActor();
  if (actor) return actor.session;
  const state = await getAccessState();
  return state.kind === 'admin' ? state.session : null;
});

/**
 * Garde-fou pour les pages protégées : /login sans session, /acces-refuse pour un
 * compte connecté qui n'est pas dans `admin_users`, /securite pour un compte
 * d'équipe sans double authentification. À appeler en tête de chaque
 * Server Component de page protégée et de chaque action serveur.
 *
 * Appelé par Claude (chantier 66), rend la personne dont le jeton vient d'être
 * vérifié par `app/mcp/route.ts`. La page demandée, paramètres compris, suit la
 * personne à travers la connexion : sans cela, la page « Autoriser Claude » se
 * perdait dès que la session avait expiré.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const actor = mcpActor();
  if (actor) return actor.session;
  const state = await getAccessState();
  if (state.kind !== 'admin') {
    const target = deniedRedirect(state) ?? '/login';
    redirect(withNext(target, (await headers()).get(RETURN_PATH_HEADER)));
  }
  return state.session;
}
