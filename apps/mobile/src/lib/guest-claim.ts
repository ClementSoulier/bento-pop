import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  GuestClaimError,
  GuestClaimPreview,
  GuestClaimResult,
} from '@/supabase/types';

/**
 * Réclamer un profil invité, et le tampon d'invité. Chantier 35.
 * Cf. `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md` §5 et §6. Le même code rend
 * aussi un compte perdu depuis le chantier 50, `docs/UX-50-RECUPERER-UN-COMPTE.md`.
 *
 * Le client est passé en argument, comme dans `follow-actions.ts`, pour être
 * éprouvé contre le bouchon PostgREST sous `node:test`.
 */

export type GuestClaimClient = SupabaseClient<Database>;

/** Base 32 de Crockford : ni I, ni L, ni O, ni U. */
const CROCKFORD = /^[0-9A-HJKMNP-TV-Z]*$/;

/** La longueur d'un code, sans son tiret. */
export const GUEST_CODE_LENGTH = 8;

/**
 * Le code tel que la base le lit : capitales, sans tiret ni espace, les
 * lettres que Crockford confond lues comme leur chiffre (O pour 0, I et L
 * pour 1). Même règle que `guest_code_hash`, pour que l'app accepte ce que la
 * base acceptera.
 */
export function normalizeGuestCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .slice(0, GUEST_CODE_LENGTH);
}

/**
 * Le code tel que le champ l'affiche pendant la frappe : `XXXX-XXXX`, le
 * tiret posé dès le cinquième caractère.
 */
export function formatGuestCode(raw: string): string {
  const code = normalizeGuestCode(raw);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Huit caractères, tous de l'alphabet : de quoi tenter l'aperçu. */
export function isCompleteGuestCode(raw: string): boolean {
  const code = normalizeGuestCode(raw);
  return code.length === GUEST_CODE_LENGTH && CROCKFORD.test(code);
}

/** Le texte d'un refus, cf. §5.2 de la spécification. */
const ERROR_MESSAGES: Record<GuestClaimError, string> = {
  guest_code_invalid: "Ce code ne marche pas. Vérifie-le, ou demande-en un nouveau à l’équipe.",
  guest_claim_rate_limited: "Trop d’essais. Réessaie dans une heure.",
  guest_claim_edition_conflict:
    "On ne peut pas réunir ces deux profils tout seuls. Écris-nous, on s’en occupe.",
  guest_claims_disabled: 'La récupération de profil est en pause. Réessaie plus tard.',
  guest_claim_needs_kept_account: 'Garde ton compte avec ton adresse pour récupérer ce profil.',
  guest_claim_needs_terms: "Accepte les conditions d’utilisation pour récupérer ce profil.",
  guest_claim_own_profile:
    'Ce code ouvre ton compte, et tu y es déjà. Garde-le avec ton adresse dans Réglages pour ne plus le perdre.',
};

/** Un refus connu, traduit ; un inconnu se laisse au message commun de l'app. */
export function guestClaimErrorMessage(error: string): string | null {
  return error in ERROR_MESSAGES ? ERROR_MESSAGES[error as GuestClaimError] : null;
}

/** Ce que l'aperçu rend à l'écran : le profil, ou le refus. */
export type GuestPreview =
  | {
      ok: true;
      pseudo: string;
      displayName: string | null;
      avatar: string | null;
      guestBadge: boolean;
      bentoId: string | null;
      bentoSlug: string | null;
      hasProfile: boolean;
      /** Un compte perdu, pas un profil invité. Chantier 50. */
      recovery: boolean;
      /** Le profil refait, qui se fondra dans l'ancien compte. Chantier 50. */
      mergePseudo: string | null;
    }
  | { ok: false; error: GuestClaimError };

/**
 * L'aperçu du profil qu'un code ouvre, sans rien consommer (D12). Un refus
 * attendu revient dans la réponse ; une panne, réseau ou base, lève.
 */
export async function previewGuestClaim(client: GuestClaimClient, code: string): Promise<GuestPreview> {
  const { data, error } = await client.rpc('preview_guest_claim', { p_code: normalizeGuestCode(code) });
  if (error) throw error;
  const row = data as GuestClaimPreview | null;
  if (!row) throw new Error('Aperçu sans réponse');
  if (row.error) return { ok: false, error: row.error };
  return {
    ok: true,
    pseudo: row.pseudo,
    displayName: row.display_name,
    avatar: row.avatar,
    guestBadge: row.guest_badge,
    bentoId: row.bento_id,
    bentoSlug: row.bento_slug,
    hasProfile: row.has_profile,
    recovery: row.recovery ?? false,
    mergePseudo: row.merge_pseudo ?? null,
  };
}

/**
 * Ce que la récupération va faire, dit avant d'accepter : l'invité rejoint le
 * profil déjà là (D2 du 35), le compte perdu l'emporte sur le profil refait
 * (chantier 50).
 */
export function claimSummary(
  preview: Pick<Extract<GuestPreview, { ok: true }>, 'pseudo' | 'hasProfile' | 'recovery' | 'mergePseudo'>,
): string {
  const { pseudo, hasProfile, recovery, mergePseudo } = preview;
  if (recovery) {
    const base = 'Tu retrouves ton compte comme tu l’as laissé : ton pseudo, tes bentos et tes abonnés.';
    return mergePseudo
      ? `${base} Ton profil actuel, @${mergePseudo}, le rejoint avec ses bentos et ses abonnés, et @${mergePseudo} mènera vers @${pseudo}.`
      : base;
  }
  return hasProfile
    ? `Ses bentos rejoignent ton profil. @${pseudo} mènera vers toi, et tu pourras reprendre ce pseudo dans Modifier le profil.`
    : 'Ce profil, son bento et ses abonnés deviennent les tiens.';
}

export type GuestClaimOutcome =
  | { ok: true; pseudo: string; merged: boolean }
  | { ok: false; error: GuestClaimError };

/**
 * Réclame le profil (§6.4). `termsAcceptedAt` ne sert que sans profil : la
 * base l'exige alors, et le borne à son heure.
 */
export async function claimGuestProfile(
  client: GuestClaimClient,
  code: string,
  termsAcceptedAt: string | null,
): Promise<GuestClaimOutcome> {
  const { data, error } = await client.rpc('claim_guest_profile', {
    p_code: normalizeGuestCode(code),
    p_terms_accepted_at: termsAcceptedAt,
  });
  if (error) throw error;
  const row = data as GuestClaimResult | null;
  if (!row) throw new Error('Réclamation sans réponse');
  if (row.error) return { ok: false, error: row.error };
  return { ok: true, pseudo: row.pseudo, merged: row.merged };
}

/**
 * Les comptes qui portent le tampon (D17, révisée au lot 1) : peu nombreux,
 * lus d'un coup, à la clé anonyme. Chaque surface regarde l'identifiant ou le
 * pseudo qu'elle affiche, sans qu'aucune fonction en service ait à changer.
 */
export type GuestBadges = {
  readonly ids: ReadonlySet<string>;
  /** En minuscules : un pseudo se compare sans sa casse. */
  readonly pseudos: ReadonlySet<string>;
  /**
   * Ceux qui ne sont pas encore réclamés, par identifiant et par pseudo : leur
   * feuille dit que l'équipe a composé leur bento.
   */
  readonly editorialIds: ReadonlySet<string>;
  readonly editorialPseudos: ReadonlySet<string>;
};

export const NO_GUEST_BADGES: GuestBadges = {
  ids: new Set(),
  pseudos: new Set(),
  editorialIds: new Set(),
  editorialPseudos: new Set(),
};

/**
 * Lit la liste. Une colonne encore absente (`42703`, base d'avant la
 * migration) rend une liste vide : pas de tampon, rien de cassé.
 */
export async function fetchGuestBadges(client: GuestClaimClient): Promise<GuestBadges> {
  const { data, error } = await client
    .from('users')
    .select('id, pseudo, kind')
    .not('guest_badge_at', 'is', null);
  if (error?.code === '42703') return NO_GUEST_BADGES;
  if (error) throw error;
  return toGuestBadges(data ?? []);
}

export function toGuestBadges(
  rows: readonly { id: string; pseudo: string; kind?: string | null }[],
): GuestBadges {
  const editorial = rows.filter((r) => r.kind === 'editorial');
  return {
    ids: new Set(rows.map((r) => r.id)),
    pseudos: new Set(rows.map((r) => r.pseudo.toLowerCase())),
    editorialIds: new Set(editorial.map((r) => r.id)),
    editorialPseudos: new Set(editorial.map((r) => r.pseudo.toLowerCase())),
  };
}

/** Ce compte porte-t-il le tampon ? Par son identifiant, à défaut son pseudo. */
export function hasGuestBadge(
  badges: GuestBadges,
  account: { id?: string | null; pseudo?: string | null },
): boolean {
  if (account.id && badges.ids.has(account.id)) return true;
  return Boolean(account.pseudo && badges.pseudos.has(account.pseudo.replace(/^@/, '').toLowerCase()));
}

/** Ce compte à tampon n'est-il pas encore réclamé ? Son bento est alors celui de l'équipe. */
export function isComposedByTeam(
  badges: GuestBadges,
  account: { id?: string | null; pseudo?: string | null },
): boolean {
  if (account.id && badges.editorialIds.has(account.id)) return true;
  return Boolean(
    account.pseudo && badges.editorialPseudos.has(account.pseudo.replace(/^@/, '').toLowerCase()),
  );
}

/** Le libellé du lecteur d'écran, ajouté après le pseudo dans une ligne (D23). */
export const GUEST_BADGE_LABEL = 'invité de Bento Pop';

/**
 * La phrase de la feuille (§5.6, §5.10). « Le compte » porte l'accord :
 * « passé » reste juste pour une invitée comme pour un invité.
 */
export function guestSheetLine(pseudo: string, composedByTeam: boolean): string {
  const base = `Le compte @${pseudo} est passé dans l’émission.`;
  return composedByTeam ? `${base} Son bento a été composé par l’équipe.` : base;
}
