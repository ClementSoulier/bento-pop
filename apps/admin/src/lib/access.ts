/**
 * Décision d'accès au back-office, sans dépendance à Next ni à Supabase pour être
 * testée seule. `lib/auth.ts` lui fournit l'utilisateur, le résultat de la lecture
 * de `admin_users` et le niveau d'authentification de la session.
 *
 * La double authentification (TOTP) est obligatoire pour tout compte d'équipe : un
 * mot de passe seul (`aal1`) mène à /securite, qui fait enregistrer une appli
 * d'authentification ou demande son code. La base exige aussi `aal2` (`is_admin`).
 *
 * Trois cas, et non deux : un compte connecté mais absent de `admin_users` n'est pas
 * un visiteur anonyme. Le renvoyer vers /login le faisait tourner en boucle, puisque
 * le middleware renvoie toute session valide de /login vers / (26/11/2026, compte de
 * Florian créé après le premier administrateur).
 */

export type AdminRole = 'admin' | 'editor';

export type AdminSession = {
  userId: string;
  email: string;
  role: AdminRole;
};

/** Résultat de la lecture de `admin_users` pour l'utilisateur connecté. */
export type RoleLookup =
  | { ok: true; role: AdminRole | null }
  /** Clé de service absente ou lecture en erreur : droits impossibles à vérifier. */
  | { ok: false };

/**
 * Le niveau d'authentification de la session : `current` vient du jeton vérifié
 * (`aal` du JWT), `hasVerifiedFactor` dit si le compte a déjà une appli
 * d'authentification enregistrée.
 */
export type Assurance = { current: string | null; hasVerifiedFactor: boolean };

export type AccessState =
  | { kind: 'anonymous' }
  | { kind: 'denied'; email: string; reason: 'not_listed' | 'unverifiable' | 'anonymous_account' }
  /** Compte d'équipe connecté par mot de passe seul : `enroll` sans appli enregistrée, `verify` sinon. */
  | { kind: 'mfa'; email: string; step: 'enroll' | 'verify' }
  | { kind: 'admin'; session: AdminSession };

export function decideAccess(
  user: { id: string; email?: string | null; is_anonymous?: boolean } | null,
  lookup: RoleLookup,
  assurance: Assurance = { current: null, hasVerifiedFactor: false },
): AccessState {
  if (!user) return { kind: 'anonymous' };
  const email = user.email ?? '';
  // Une session anonyme de Supabase n'est jamais un compte d'équipe, quoi que dise admin_users.
  if (user.is_anonymous) return { kind: 'denied', email, reason: 'anonymous_account' };
  if (!lookup.ok) return { kind: 'denied', email, reason: 'unverifiable' };
  if (!lookup.role) return { kind: 'denied', email, reason: 'not_listed' };
  if (assurance.current !== 'aal2') {
    return { kind: 'mfa', email, step: assurance.hasVerifiedFactor ? 'verify' : 'enroll' };
  }
  return { kind: 'admin', session: { userId: user.id, email, role: lookup.role } };
}

/** Où envoyer la personne quand une page protégée refuse l'accès. */
export function deniedRedirect(state: AccessState): string | null {
  if (state.kind === 'anonymous') return '/login';
  if (state.kind === 'denied') return '/acces-refuse';
  if (state.kind === 'mfa') return '/securite';
  return null;
}

/**
 * Le niveau `aal` d'un jeton d'accès, lu sans vérifier la signature : à n'appeler
 * que sur un jeton que le serveur d'Auth vient d'accepter (`auth.getUser(jwt)`).
 */
export function aalOf(jwt: string): string | null {
  const payload = jwt.split('.')[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      aal?: unknown;
    };
    return typeof claims.aal === 'string' ? claims.aal : null;
  } catch {
    return null;
  }
}
