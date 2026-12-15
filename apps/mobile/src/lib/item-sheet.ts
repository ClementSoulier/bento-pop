import { isMainCaseKey } from '@bento-pop/supabase-mobile/bento';
import type { CategoryKey } from '@/supabase/types';
import { cleanTitle } from './text';

/**
 * La feuille d'une case touchée : ce qu'elle dit de l'item. Chantier 53, cf.
 * `docs/UX-53-SAVOIR-PLUS-CASE.md`.
 *
 * Pur, sans stockage, sans client et sans `react-native` : les tests le lisent
 * sous `node:test`. Tout vient du catalogue, l'app n'appelle aucun service et
 * n'ouvre aucune recherche : le texte d'une fiche est écrit par l'équipe, ou par
 * la passe de la semaine (`docs/MON-BENTO-POP-CATALOG.md` §17).
 */

/** Ce qu'il faut savoir d'une case remplie pour en faire la feuille. */
export type SheetCase = {
  /** La clé de la case : celle d'une des six, ou celle d'une case d'édition. */
  key: string;
  /** Le type de l'item, lu en base pour une case d'édition. */
  typeKey?: string | null;
};

export type SheetItem = {
  title: string;
  subtitle?: string | null;
  /** Deux phrases qui disent qui c'est ; absentes tant que la passe n'est pas venue. */
  about?: string | null;
};

/** Le type des items de chaque case du bento principal, comme en base. */
const TYPE_BY_CATEGORY: Readonly<Record<CategoryKey, string>> = {
  film: 'film',
  series: 'series',
  artist: 'person',
  track: 'song',
  creator: 'person',
  place: 'place',
};

/** Le type de l'item d'une case, ou `null` quand rien ne le dit. */
export function sheetItemType(meta: SheetCase): string | null {
  if (isMainCaseKey(meta.key)) return TYPE_BY_CATEGORY[meta.key as CategoryKey];
  return meta.typeKey ?? null;
}

/**
 * Le titre affiché : nettoyé comme sur la case, avec repli sur le titre brut
 * quand il n'est qu'entre parenthèses ou crochets. La case montre alors une
 * ligne vide, la feuille ne peut pas.
 */
export function sheetTitle(item: SheetItem): string {
  return cleanTitle(item.title) || item.title.trim();
}

/**
 * Le sous-titre affiché, en entier : c'est lui que la case coupe. Celui d'une
 * personne commence par un nom commun écrit en minuscules au back-office
 * (« chanteuse japonaise ») et prend sa majuscule ; celui des autres est un nom
 * propre ou une année, et se lit tel quel (« thatgamecompany »).
 */
export function sheetSubtitle(item: SheetItem, type: string | null): string | null {
  const text = item.subtitle?.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (type !== 'person') return text;
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
}

/**
 * Le texte de la fiche, ou `null` : la feuille se lit alors avec le nom, le
 * sous-titre et l'image, sans annoncer qu'il manque quelque chose.
 */
export function sheetAbout(item: SheetItem): string | null {
  return item.about?.trim() || null;
}

/** Ce qu'un lecteur d'écran dit d'une case qui ouvre sa feuille, à la lecture. */
export const TILE_VIEW_HINT = 'Ouvre sa fiche';

/**
 * Qui d'autre l'a choisi, ou `null` quand personne : « Dans 1 autre bento »,
 * « Dans 9 autres bentos ». Les espaces autour du nombre ne se coupent pas.
 */
export function otherBentosLabel(count: number, capped = false): string | null {
  if (count <= 0) return null;
  const than = capped ? 'plus de ' : '';
  return `Dans ${than}${count} ${count > 1 ? 'autres bentos' : 'autre bento'}`;
}

/** La même ligne à l'oreille : elle mène à Trouver, le titre déjà écrit. */
export function otherBentosAccessibilityLabel(
  item: SheetItem,
  count: number,
  capped = false,
): string {
  const label = otherBentosLabel(count, capped)?.replace(/ /g, ' ') ?? '';
  return `${label} avec ${sheetTitle(item)}. Voir lesquels`;
}

/**
 * Le sur-titre de la feuille, à côté de la puce de la case : de qui est ce
 * choix, ou, dans un bento d'édition, la question à laquelle il répond et que la
 * case coupe souvent.
 */
export function sheetEyebrow(
  meta: SheetCase & { prompt: string },
  pseudo: string,
  isOwn: boolean,
): string {
  if (!isMainCaseKey(meta.key)) return meta.prompt;
  return isOwn ? 'Ton choix' : `Le choix de @${pseudo}`;
}

/**
 * Le titre au-dessus du pourquoi : « Son pourquoi » ne dirait pas de qui, la
 * feuille cachant l'en-tête de la page.
 */
export function sheetWhyTitle(pseudo: string, isOwn: boolean): string {
  return isOwn ? 'Ton pourquoi' : `Le pourquoi de @${pseudo}`;
}
