/**
 * Les motifs d'un don de vignette et d'un retrait d'exemplaire, chantier 43
 * (§7.2 de `docs/UX-43-ALBUM-VIGNETTES.md`), sur le modèle de
 * `deletion-reasons.ts` : une liste fermée plus une précision, pour que le
 * journal se relise dans un an. Le libellé est écrit en clair, et « Autre »
 * exige une précision.
 */

export const GIFT_REASONS = [
  { id: 'concours', label: 'Concours ou jeu' },
  { id: 'evenement', label: 'Événement ou rencontre' },
  { id: 'geste', label: 'Geste de l’équipe' },
  { id: 'correction', label: 'Correction d’une erreur' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

export const REVOKE_REASONS = [
  { id: 'fraude', label: 'Obtenu par fraude' },
  { id: 'erreur', label: 'Donné par erreur' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

/** Chantier 47 (§6) : annuler un échange fait rend chaque exemplaire à son propriétaire. */
export const VOID_TRADE_REASONS = [
  { id: 'arnaque', label: 'Un compte trompé par l’autre' },
  { id: 'fraude', label: 'Comptes multiples ou fraude' },
  { id: 'erreur', label: 'Erreur, à la demande des deux' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

/** Chantier 47 (§6) : couper l'échange d'un compte. */
export const TRADE_BAN_REASONS = [
  { id: 'arnaque', label: 'Trompe d’autres comptes' },
  { id: 'fraude', label: 'Comptes multiples ou fraude' },
  { id: 'harcelement', label: 'Propositions insistantes' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

/** Chantier 47 (§6) : le lui rendre. */
export const TRADE_UNBAN_REASONS = [
  { id: 'erreur', label: 'Coupé par erreur' },
  { id: 'fin', label: 'La sanction a assez duré' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

/**
 * Les motifs d'une capsule offerte, chantier 44 (§7.4) : le support d'abord,
 * pour réparer un souci, puis les mêmes occasions qu'un don de vignette. Le
 * motif reste dans la base (`capsules.gift_reason`, 200 caractères au plus) et
 * au journal ; le compte ne le voit jamais.
 */
export const CAPSULE_GIFT_REASONS = [
  { id: 'support', label: 'Support, un souci réparé' },
  { id: 'concours', label: 'Concours ou jeu' },
  { id: 'evenement', label: 'Événement ou rencontre' },
  { id: 'geste', label: 'Geste de l’équipe' },
  { id: 'test', label: 'Test' },
  { id: 'autre', label: 'Autre' },
] as const;

/** La limite de `capsules.gift_reason`, motif et précision ensemble. */
export const CAPSULE_REASON_MAX = 200;

export type GiftReasonId = (typeof GIFT_REASONS)[number]['id'];
export type RevokeReasonId = (typeof REVOKE_REASONS)[number]['id'];

export const MOTIF_DETAIL_MAX = 200;

/** Compose le motif écrit au journal : « Concours ou jeu : quiz du live ». */
export function composeMotif(
  list: readonly { id: string; label: string }[],
  id: string,
  detail: string,
): { ok: true; motif: string } | { ok: false; error: string } {
  const entry = list.find((r) => r.id === id);
  if (!entry) return { ok: false, error: 'Choisis un motif.' };
  const trimmed = detail.replace(/\s+/g, ' ').trim();
  if (Array.from(trimmed).length > MOTIF_DETAIL_MAX) {
    return { ok: false, error: `La précision fait ${MOTIF_DETAIL_MAX} caractères au plus.` };
  }
  if (id === 'autre' && trimmed.length === 0) {
    return { ok: false, error: 'Précise le motif : « Autre » seul ne trace rien.' };
  }
  return { ok: true, motif: trimmed ? `${entry.label} : ${trimmed}` : entry.label };
}

/**
 * La place laissée à la précision d'une capsule offerte : la base borne motif
 * et précision ensemble (`libellé : précision`).
 */
export function capsuleDetailMax(id: string): number {
  const entry = CAPSULE_GIFT_REASONS.find((r) => r.id === id);
  if (!entry) return Math.min(MOTIF_DETAIL_MAX, CAPSULE_REASON_MAX);
  return Math.min(MOTIF_DETAIL_MAX, CAPSULE_REASON_MAX - Array.from(`${entry.label} : `).length);
}

/**
 * Le motif d'une capsule offerte, borné comme la base : la précision se
 * raccourcit de la longueur du libellé.
 */
export function composeCapsuleMotif(
  id: string,
  detail: string,
): { ok: true; motif: string } | { ok: false; error: string } {
  const res = composeMotif(CAPSULE_GIFT_REASONS, id, detail);
  if (!res.ok) return res;
  if (Array.from(res.motif).length > CAPSULE_REASON_MAX) {
    return {
      ok: false,
      error: `Motif et précision font ${CAPSULE_REASON_MAX} caractères au plus ensemble.`,
    };
  }
  return res;
}
