/**
 * Les codes de récupération, côté back-office : ceux des profils invités
 * (chantier 35, `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md` §5.9) et ceux des
 * membres qui ont perdu leur compte (chantier 50,
 * `docs/UX-50-RECUPERER-UN-COMPTE.md`).
 *
 * Fonctions pures, sans accès réseau : l'état d'un code et le message à
 * envoyer se trompent en silence, ce sont eux qu'on teste.
 */

/** Les liens des stores, ceux de `apps/landing/src/lib/bento/stores.ts`. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6768764158';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.bentopop.mobile';

/**
 * L'app en service sait-elle saisir un code ? Oui depuis la 2.0.0, publiée
 * sur les deux stores le 6 décembre 2026 : ses builds de sortie embarquent le
 * chantier 35 (étape 6 de §9.7 de la spécification). Faux, le dialogue
 * demanderait de ne rien envoyer.
 */
export const GUEST_CLAIM_APP_LIVE = true;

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
 * Où toucher dans l'app. Les deux noms, et pour longtemps : le bouton
 * s'appelle « J'ai un code d'invité » dans la 2.0.0 des stores, et une app
 * fraîchement installée l'affiche encore à sa première ouverture, avant de
 * prendre sa mise à jour à distance.
 */
const APP_ENTRY =
  "• À l'ouverture, touche « J'ai un code de récupération » ou « J'ai un code d'invité », selon ta version (ou plus tard, au même nom dans Réglages)";

/**
 * Le message à envoyer à l'invité, en texte brut, avec ses puces : il se colle
 * tel quel dans un message privé ou un mail.
 */
export function guestCodeMessage(code: string, expiresAt: string): string {
  return [
    "Ton bento t'attend dans l'app Mon Bento Pop !",
    `• Installe l'app : ${APP_STORE_URL} ou ${PLAY_STORE_URL}`,
    APP_ENTRY,
    `• Entre ce code : ${code}`,
    `Il marche une fois, jusqu'au ${parisDate(expiresAt)}.`,
  ].join('\n');
}

/** Le message à un membre qui a perdu son compte. Chantier 50. */
export function recoveryCodeMessage(code: string, pseudo: string, expiresAt: string): string {
  return [
    `Voici ton code pour retrouver ton compte @${pseudo} sur Mon Bento Pop.`,
    `• Installe l'app si besoin : ${APP_STORE_URL} ou ${PLAY_STORE_URL}`,
    APP_ENTRY,
    `• Entre ce code : ${code}`,
    "• Garde ton compte avec ton adresse mail quand l'app te le propose : tu ne pourras plus le perdre",
    `Il marche une fois, jusqu'au ${parisDate(expiresAt)}. Ne le donne à personne, il ouvre ton compte.`,
  ].join('\n');
}

/**
 * Le message à un membre dont le compte est gardé : il n'a pas besoin de code
 * de l'équipe, son adresse suffit (chantier 28). L'adresse reste masquée, la
 * personne qui écrit n'est peut-être pas celle du compte.
 */
export function keptAccountMessage(email: string, pseudo: string): string {
  return [
    `Ton compte @${pseudo} est gardé par une adresse mail, tu peux le retrouver sans nous :`,
    `• Installe l'app si besoin : ${APP_STORE_URL} ou ${PLAY_STORE_URL}`,
    "• À l'ouverture, touche « J'ai déjà un compte » (ou plus tard, au même nom dans Réglages)",
    `• Entre ton adresse, celle qui ressemble à ${maskEmail(email)}, puis le code reçu par mail`,
  ].join('\n');
}

/** Une adresse reconnaissable sans être donnée, comme l'app la montre. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return email;
  return `${email[0]}•••${email.slice(at)}`;
}

/** Sous ce délai, un compte dit perdu sert sans doute encore quelque part. */
const RECENT_VISIT_DAYS = 7;

/**
 * Le compte s'est-il ouvert ces derniers jours ? Son téléphone marche alors
 * peut-être encore, ou la personne qui écrit n'est pas celle du compte.
 */
export function seenRecently(lastSeenAt: string | null, now: Date = new Date()): boolean {
  if (!lastSeenAt) return false;
  return now.getTime() - new Date(lastSeenAt).getTime() < RECENT_VISIT_DAYS * 86_400_000;
}

/** Les refus de la base, traduits pour l'écran. */
export function explainCodeFailure(message: string | undefined): string {
  if (message?.includes('guest_profile_kept')) {
    return "Ce compte est gardé par une adresse : il se retrouve avec elle, sans code. Recharge la liste.";
  }
  // La réponse d'une base d'avant la migration du chantier 50.
  if (message?.includes('guest_profile_not_editorial')) {
    return "La base ne sait pas encore tirer de code pour un membre : la migration `20261213200000_recuperation_compte.sql` reste à appliquer.";
  }
  if (message?.includes('guest_profile_not_found')) {
    return 'Profil introuvable : il a peut-être été supprimé. Recharge la liste.';
  }
  return message ? `La base a refusé : ${message}` : 'La base a refusé, sans dire pourquoi.';
}
