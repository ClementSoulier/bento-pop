/**
 * Les codes de récupération des profils invités, côté back-office.
 * Chantier 35, lot 2. Cf. `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md` §5.9.
 *
 * Fonctions pures, sans accès réseau : l'état d'un code et le message à
 * envoyer à l'invité se trompent en silence, ce sont eux qu'on teste.
 */

/** Les liens des stores, ceux de `apps/landing/src/lib/bento/stores.ts`. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6768764158';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.bentopop.mobile';

/**
 * L'app en service sait-elle saisir un code ? Faux jusqu'à la mise à jour à
 * distance de la runtime 2.0.0, publiée après la sortie store (D26) : d'ici
 * là, le dialogue demande de ne rien envoyer. À passer à `true` dans un commit
 * à part, une fois la mise à jour publiée et vérifiée (étape 6 de §9.7 de la
 * spécification).
 */
export const GUEST_CLAIM_APP_LIVE = false;

/** Une ligne de `guest_claim_codes`, telle que lue par le service-role. */
export type GuestCodeRow = {
  id: number;
  user_id: string;
  created_at: string;
  created_by: string;
  expires_at: string;
  revoked_at: string | null;
  used_at: string | null;
};

/**
 * Où en est le dernier code d'un profil.
 *
 * Le code lui-même n'est jamais là : la base n'en garde que l'empreinte, et
 * le back-office ne le montre qu'une fois, au tirage.
 */
export type GuestCodeState =
  | { kind: 'none' }
  | { kind: 'live'; createdAt: string; createdBy: string; expiresAt: string }
  | { kind: 'expired'; createdBy: string; expiresAt: string }
  | { kind: 'revoked'; revokedAt: string }
  | { kind: 'used'; usedAt: string };

/** L'état du code le plus récent de chaque profil. */
export function latestCodeStates(
  codes: GuestCodeRow[],
  now: Date = new Date(),
): Map<string, GuestCodeState> {
  const latest = new Map<string, GuestCodeRow>();
  for (const c of codes) {
    const known = latest.get(c.user_id);
    // L'identifiant croît avec le tirage : il départage deux codes tirés dans
    // la même milliseconde, ce que la date ne ferait pas.
    if (!known || c.id > known.id) latest.set(c.user_id, c);
  }
  const states = new Map<string, GuestCodeState>();
  for (const [userId, c] of latest) states.set(userId, codeState(c, now));
  return states;
}

export function codeState(code: GuestCodeRow | undefined, now: Date = new Date()): GuestCodeState {
  if (!code) return { kind: 'none' };
  if (code.used_at) return { kind: 'used', usedAt: code.used_at };
  if (code.revoked_at) return { kind: 'revoked', revokedAt: code.revoked_at };
  if (new Date(code.expires_at).getTime() <= now.getTime()) {
    return { kind: 'expired', createdBy: code.created_by, expiresAt: code.expires_at };
  }
  return { kind: 'live', createdAt: code.created_at, createdBy: code.created_by, expiresAt: code.expires_at };
}

/**
 * La date, à l'heure de Paris : c'est celle de l'équipe et de l'invité, pas
 * celle du serveur qui rend la page.
 */
export function parisDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

/**
 * Le message à envoyer à l'invité, en texte brut, avec ses puces : il se colle
 * tel quel dans un message privé ou un mail.
 */
export function guestCodeMessage(code: string, expiresAt: string): string {
  return [
    "Ton bento t'attend dans l'app Mon Bento Pop !",
    `• Installe l'app : ${APP_STORE_URL} ou ${PLAY_STORE_URL}`,
    "• À l'ouverture, touche « J'ai un code d'invité » (ou plus tard : Réglages, puis « J'ai un code d'invité »)",
    `• Entre ce code : ${code}`,
    `Il marche une fois, jusqu'au ${parisDate(expiresAt)}.`,
  ].join('\n');
}

/** Les refus de la base, traduits pour l'écran. */
export function explainCodeFailure(message: string | undefined): string {
  if (message?.includes('guest_profile_not_editorial')) {
    return "Ce profil n'est plus un profil invité : il a sans doute été réclamé. Recharge la liste.";
  }
  if (message?.includes('guest_profile_not_found')) {
    return 'Profil introuvable : il a peut-être été supprimé. Recharge la liste.';
  }
  return message ? `La base a refusé : ${message}` : 'La base a refusé, sans dire pourquoi.';
}
