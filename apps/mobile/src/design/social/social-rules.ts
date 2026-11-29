/**
 * Ce que disent les composants sociaux (chantier 33) : les textes de la barre
 * d'actions, les nombres d'un profil et leurs accords, ce que lit le lecteur
 * d'écran d'une ligne. Aucun import de `react-native` : les tests lisent ce
 * module sous `node:test`.
 */
import { formatCount, type ActionPill } from '@/lib/social';

/**
 * Ce que la barre écrit à côté du cœur et de la bulle, d'après le modèle de
 * `actionBarModel`, qui garde ses libellés lus. Le dessin n'écrit rien sous un
 * cœur à zéro, et « Commenter » tant que personne n'a commenté.
 */
export function actionTexts(
  heart: ActionPill | null,
  bubble: ActionPill | null,
): { heart: string | null; bubble: string | null } {
  return {
    heart: heart ? (heart.count > 0 ? formatCount(heart.count) : '') : null,
    bubble: bubble ? (bubble.count > 0 ? formatCount(bubble.count) : 'Commenter') : null,
  };
}

/** « Léa · il y a 4 semaines » : les parties présentes, jointes d'un point médian. */
export function metaLine(...parts: (string | null | undefined)[]): string {
  return parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' · ');
}

export type StatKind = 'followers' | 'following' | 'visits' | 'matches';

const STAT_WORDS: Record<StatKind, [singular: string, plural: string]> = {
  followers: ['abonné', 'abonnés'],
  following: ['abonnement', 'abonnements'],
  visits: ['visite', 'visites'],
  matches: ['même goût', 'mêmes goûts'],
};

/**
 * Le libellé d'un nombre de profil, accordé : au singulier jusqu'à 1, comme on
 * écrit « 0 visite » (D16). La maquette écrit « 1 mêmes goûts ».
 */
export function statLabel(kind: StatKind, count: number): string {
  const [singular, plural] = STAT_WORDS[kind];
  return count > 1 ? plural : singular;
}

export type ProfileStat = {
  value: string;
  label: string;
  /** Ce que lit le lecteur d'écran, le nombre entier : « 1 234 abonnés ». */
  accessibilityLabel: string;
};

/** Un nombre de l'en-tête d'un profil, sa valeur affichée et son libellé. */
export function profileStat(kind: StatKind, count: number): ProfileStat {
  const label = statLabel(kind, count);
  return { value: formatCount(count), label, accessibilityLabel: `${count} ${label}` };
}

/** Une ligne de compte, lue d'une traite : « @noxito, Noé, Artiste : Hans Zimmer ». */
export function accountRowLabel({
  handle,
  name,
  detail,
  detailLabel,
}: {
  handle: string;
  name?: string | null;
  detail?: string | null;
  /** La catégorie de l'item en commun, « Artiste ». */
  detailLabel?: string | null;
}): string {
  const shown = detail?.trim();
  const what = shown ? (detailLabel ? `${detailLabel} : ${shown}` : shown) : null;
  return [handle, name?.trim(), what].filter(Boolean).join(', ');
}

/** Un commentaire, lu d'une traite : « @noxito, il y a 2 semaines : Inception… ». */
export function commentLabel(
  handle: string,
  time: string | null | undefined,
  text: string,
): string {
  const who = [handle, time?.trim()].filter(Boolean).join(', ');
  return `${who} : ${text.trim()}`;
}

/** Un pourquoi, lu d'une traite : « Film, Inception : Je le revois chaque année… ». */
export function whyLabel(categoryLabel: string, title: string, quote?: string | null): string {
  const head = `${categoryLabel}, ${title}`;
  const said = quote?.trim();
  return said ? `${head} : ${said}` : head;
}

/**
 * Le nombre de colonnes des succès : trois, comme le dossier, ou moins quand le
 * plus long mot d'un libellé ne tiendrait plus dans sa colonne (« Défricheur »
 * au-delà de 200 % sur un iPhone SE) : un mot ne se coupe jamais (D24 du 30).
 */
export function achievementColumns(width: number, widestWord: number, gap = 8): number {
  if (width <= 0 || widestWord <= 0) return 3;
  for (let columns = 3; columns > 1; columns -= 1) {
    if (widestWord + 2 <= (width - gap * (columns - 1)) / columns) return columns;
  }
  return 1;
}

/** Ce qu'un bouton `md` prend de large autour de son libellé : 18 de chaque côté, son contour. */
export const BUTTON_MD_FRAME = 2 * 18 + 2 * 2;

/** Son icône, 20, et l'écart qui la sépare du libellé, 8. */
export const BUTTON_ICON_ROOM = 20 + 8;

/**
 * Les boutons côte à côte passent l'un sous l'autre quand l'un d'eux ne tient plus
 * dans sa moitié : au-delà de 200 %, « Partager » se coupait en « Partag / er ».
 */
export function buttonsStack(width: number, needs: readonly number[], gap = 8): boolean {
  if (width <= 0 || needs.length < 2) return false;
  const each = (width - gap * (needs.length - 1)) / needs.length;
  return needs.some((need) => need > each);
}

/**
 * La barre d'un commentaire passe « Envoyer » sous le champ quand le plus long mot
 * de son texte d'exemple ne tiendrait plus dans le champ, ses 16 de marge et son
 * contour compris.
 */
export function composerStacks(width: number, buttonWidth: number, widestWord: number): boolean {
  if (width <= 0 || buttonWidth <= 0 || widestWord <= 0) return false;
  return width - buttonWidth - 8 < widestWord + 2 * 16 + 3;
}
