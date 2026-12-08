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
