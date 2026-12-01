import {
  ACHIEVEMENTS,
  ACHIEVEMENT_KEYS,
  achievementLabel,
  isAchievementKey,
  shownAchievements,
  type ShownAchievement,
} from '@bento-pop/supabase-mobile/bento';

/**
 * Les succès, chantier 27 : la base les pose et les date (§4) ; le catalogue,
 * leurs noms et leurs Popys sont partagés avec le web. Ici, ce que la page
 * d'un compte en fait : combien de médailles par rangée, et leur taille.
 */

export {
  ACHIEVEMENTS,
  ACHIEVEMENT_KEYS,
  achievementLabel,
  isAchievementKey,
  shownAchievements,
  type ShownAchievement,
};

/**
 * Quand un succès a été débloqué, dans la feuille de sa médaille (retour de
 * recette de la 2.0.0, 1er décembre 2026, D3) : « Tu l'as débloqué le 28 mai
 * 2026. » sur sa page, « @bensys l'a débloqué le 28 mai 2026. » sur celle d'un
 * autre, à l'heure du téléphone, le premier du mois en « 1er ». Sans date
 * lisible, rien : la feuille dit alors la règle seule.
 */
export function achievementUnlockLine({
  unlockedAt,
  isOwn,
  pseudo,
}: {
  unlockedAt: string;
  isOwn: boolean;
  pseudo: string;
}): string | null {
  const date = new Date(unlockedAt);
  if (Number.isNaN(date.getTime())) return null;
  const rest = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const day = date.getDate();
  const when = `${day === 1 ? '1er' : day} ${rest}`;
  return isOwn ? `Tu l'as débloqué le ${when}.` : `@${pseudo} l'a débloqué le ${when}.`;
}

/** L'écart entre deux médailles, en largeur comme en hauteur. */
export const MEDAL_GAP = 10;

/** Le cercle d'une médaille, à l'échelle 1. */
export const MEDAL_CIRCLE = 56;

/**
 * Le nom le plus large d'un seul mot, « Inconditionnel », en gras à 12 pt :
 * 88 pt mesurés au pixel au 17 Pro. Un mot plus large que sa médaille se
 * couperait au milieu, sur iOS : la recette l'a vu au SE, « Inconditionn »
 * puis « el », dans une médaille de 84 pt.
 */
export const LONGEST_WORD_WIDTH = 88;

/** La largeur d'une médaille, à l'échelle 1 : ce nom, et 4 pt de marge. */
const MEDAL_MIN_WIDTH = LONGEST_WORD_WIDTH + 4;

/**
 * La grille des médailles dans une largeur donnée : quatre par rangée au plus,
 * deux au moins, moins quand le texte agrandi ne tiendrait plus (D12). Les
 * médailles se partagent la rangée, au point près.
 */
export function medalGrid(width: number, textScale: number): { columns: number; medalWidth: number } {
  const scale = Math.max(textScale, 1);
  const fits = Math.floor((width + MEDAL_GAP) / (MEDAL_MIN_WIDTH * scale + MEDAL_GAP));
  const columns = Math.min(4, Math.max(2, fits));
  return { columns, medalWidth: Math.floor((width - MEDAL_GAP * (columns - 1)) / columns) };
}
