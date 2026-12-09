import type { AchievementLookup, CatalogueAchievement } from './achievements';

/**
 * La fête d'un succès débloqué, chantier 42 (b05, §8.2 de
 * `docs/UX-42-SUCCES-VISIBLES.md`), sans React ni réseau : ce qui se fête, et
 * ce que ce téléphone a déjà fêté.
 *
 * Après une publication ou un commentaire (D13), l'app relit ses succès : un
 * succès débloqué il y a moins de deux minutes, et pas encore fêté sur ce
 * téléphone, donne le toast, les confettis et le retour de succès. Le push du
 * même succès, reçu app ouverte, ne s'affiche pas en double : ce téléphone
 * l'a noté fêté.
 */

/** Débloqué depuis moins longtemps, un succès est « du moment ». */
export const CELEBRATION_WINDOW_MS = 2 * 60_000;

/** Ce que ce téléphone a fêté, par compte : les clés, dans l'ordre. */
export const celebratedStorageKey = (userId: string) => `bento:succes-fetes:${userId}`;

/**
 * Les succès à fêter, dans l'ordre du back-office : débloqués il y a moins de
 * deux minutes, pas encore fêtés, connus du catalogue. Une date à venir, quand
 * l'horloge du téléphone retarde sur la base, compte comme du moment ; une
 * date illisible, jamais.
 */
export function freshUnlocks({
  rows,
  celebrated,
  now,
  lookup,
}: {
  rows: readonly { key: string; unlocked_at: string }[];
  celebrated: ReadonlySet<string>;
  now: number;
  lookup: AchievementLookup;
}): CatalogueAchievement[] {
  const fresh: CatalogueAchievement[] = [];
  for (const row of rows) {
    if (celebrated.has(row.key)) continue;
    const at = Date.parse(row.unlocked_at);
    if (Number.isNaN(at) || now - at >= CELEBRATION_WINDOW_MS) continue;
    const meta = lookup(row.key);
    if (meta && !fresh.some((a) => a.key === meta.key)) fresh.push(meta);
  }
  return fresh.sort((a, b) => a.position - b.position);
}

/**
 * Les succès de `keys` obtenus et pas encore fêtés sur ce téléphone, quel que
 * soit leur âge, dans l'ordre du back-office : Collectionneur, fêté à
 * l'ouverture de la boîte qui l'a gagné, peut-être des jours après le don
 * (chantier 43, v08).
 */
export function pendingUnlocks({
  rows,
  celebrated,
  keys,
  lookup,
}: {
  rows: readonly { key: string; unlocked_at: string }[];
  celebrated: ReadonlySet<string>;
  keys: readonly string[];
  lookup: AchievementLookup;
}): CatalogueAchievement[] {
  const pending: CatalogueAchievement[] = [];
  for (const row of rows) {
    if (!keys.includes(row.key) || celebrated.has(row.key)) continue;
    const meta = lookup(row.key);
    if (meta && !pending.some((a) => a.key === meta.key)) pending.push(meta);
  }
  return pending.sort((a, b) => a.position - b.position);
}

/** Le succès de la première boîte complète (D9 de la roadmap de la collection). */
export const FIRST_COMPLETE_BOX = 'first_complete_box';

/** Les clés fêtées, relues de leur forme rangée ; rien de lisible, aucune. */
export function parseCelebrated(stored: string | null): Set<string> {
  if (!stored) return new Set();
  try {
    const value: unknown = JSON.parse(stored);
    return new Set(
      Array.isArray(value) ? value.filter((k): k is string => typeof k === 'string') : [],
    );
  } catch {
    return new Set();
  }
}
