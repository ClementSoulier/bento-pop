import { isMainCaseKey } from '@bento-pop/supabase-mobile/bento';
import type { CategoryKey } from '@/supabase/types';
import { cleanTitle } from './text';

/**
 * La feuille d'une case touchée : ce qu'elle dit de l'item, et la recherche web
 * qui en dit plus. Chantier 53, cf. `docs/UX-53-SAVOIR-PLUS-CASE.md`.
 *
 * Pur, sans stockage, sans client et sans `react-native` : les tests le lisent
 * sous `node:test`. Le catalogue reste interne, l'app n'appelle aucun service :
 * elle ouvre un lien dans le navigateur du téléphone, que la personne a demandé.
 *
 * La formule de recherche vient d'un essai, pas d'une intuition (§3 de la spec).
 * Le titre seul se trompe dès qu'un nom est aussi un mot : « Savant » rend le
 * dictionnaire, « Ado » une radio, « Laos » le pays. Le titre suivi du sous-titre
 * de l'équipe tombe juste presque partout.
 */

/** Ce qu'il faut savoir d'une case remplie pour en faire la feuille. */
export type SheetCase = {
  /** La clé de la case : celle d'une des six, ou celle d'une case d'édition. */
  key: string;
  /** Le type de l'item, lu en base pour une case d'édition. */
  typeKey?: string | null;
  /** Le tampon, qui départage « Artiste » et « Créateur » dans une édition. */
  stamp?: string;
};

export type SheetItem = {
  title: string;
  subtitle?: string | null;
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

/**
 * Le mot qui dit au moteur de quoi on parle. Aucun pour une personne ni pour un
 * lieu : leur sous-titre le dit mieux (« chanteuse japonaise », « France »), et
 * « personne » ajouté à un nom éloignait le bon résultat au lieu de l'approcher.
 */
const SEARCH_WORD: Readonly<Record<string, string>> = {
  film: 'film',
  series: 'série',
  song: 'chanson',
  video_game: 'jeu vidéo',
  book: 'livre',
  dish: 'plat',
  activity: 'activité',
};

/** Le type de l'item d'une case, ou `null` quand rien ne le dit. */
export function sheetItemType(meta: SheetCase): string | null {
  if (isMainCaseKey(meta.key)) return TYPE_BY_CATEGORY[meta.key as CategoryKey];
  return meta.typeKey ?? null;
}

/** La case attend-elle un créateur de contenu plutôt qu'un artiste ? */
function isCreatorCase(meta: SheetCase): boolean {
  if (meta.key === 'creator') return true;
  return !isMainCaseKey(meta.key) && /^cr[ée]a/i.test((meta.stamp ?? '').trim());
}

/** Sans accents ni majuscules, apostrophes droites : la forme comparée. */
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’ʼ]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const PERSONAL_PLACE =
  /^(mon|ma|mes|notre|nos) |^chez (moi|nous|mes |mon |ma |mamie\b|papi\b|papy\b)|^(la )?maison$|^(la )?chambre$|^(le )?lit$/;

/**
 * Un lieu à soi : « Chez moi », « Ma chambre », « Maison », « Mon lit ». Une
 * case Lieu sur trois au 14 décembre 2026, et rien à en apprendre sur le web :
 * la feuille n'offre alors pas la recherche.
 *
 * Seulement sans sous-titre : un lieu que l'équipe a situé (« Mon Repos,
 * Suisse ») est un vrai lieu.
 */
export function isPersonalPlace(item: SheetItem, type: string | null): boolean {
  if (type !== 'place' || item.subtitle?.trim()) return false;
  return PERSONAL_PLACE.test(plain(item.title));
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
 * Les mots d'un texte, sans ses guillemets, qui demanderaient au moteur la
 * phrase exacte, ni ses parenthèses, dont le contenu reste.
 */
function words(text: string): string {
  return text
    .replace(/["“”«»()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Ce qu'on demande au moteur, ou `null` quand il n'y a rien à demander : le
 * titre, son sous-titre, puis le mot du type. « Ado chanteuse japonaise »,
 * « Demons Imagine Dragons chanson », « Fury 2014 film ».
 *
 * - **Sans sous-titre**, une personne prend le mot de sa case : « Théa artiste ».
 * - **Ce que le titre dit entre parenthèses reste** : c'est une précision, la
 *   seule parfois (« zelda ocarina of time Switch 2 jeu vidéo »).
 * - **Pas de guillemets** autour du titre. Ils ne changeaient le premier résultat
 *   d'aucun des cas les plus ambigus, et un titre proposé avec une faute
 *   (« G G. G ») ne rendait alors plus rien de juste.
 */
export function webSearchQuery(item: SheetItem, meta: SheetCase): string | null {
  const type = sheetItemType(meta);
  if (isPersonalPlace(item, type)) return null;
  // « [unknown] » et les titres sans lettre ni chiffre : rien à chercher.
  if (!/[\p{L}\p{N}]/u.test(cleanTitle(item.title))) return null;

  const who = type === 'person' ? (isCreatorCase(meta) ? 'créateur de contenu' : 'artiste') : '';
  const about = words(item.subtitle ?? '') || who;
  const word = (type && SEARCH_WORD[type]) ?? '';
  return [words(item.title), about, word].filter(Boolean).join(' ');
}

/**
 * Le moteur. Google a trouvé la bonne personne là où un autre se trompait, et
 * résume souvent l'inconnu en français dès le premier écran (§3.4 de la spec).
 * `hl` demande l'interface en français, `safe` le filtre des contenus pour
 * adultes : le catalogue porte des titres comme « Hooker », et l'app a un public
 * jeune.
 *
 * L'adresse ne porte que les mots cherchés : ni compte, ni identifiant, ni
 * provenance.
 */
const SEARCH_URL = 'https://www.google.com/search?hl=fr&safe=active&q=';

/** L'adresse ouverte par « Chercher sur le web », ou `null` sans recherche. */
export function webSearchUrl(item: SheetItem, meta: SheetCase): string | null {
  const query = webSearchQuery(item, meta);
  return query === null ? null : SEARCH_URL + encodeURIComponent(query);
}

/** Le bouton, et ce qu'en dit un lecteur d'écran : le nom cherché, puis l'effet. */
export const WEB_SEARCH_LABEL = 'Chercher sur le web';
export const WEB_SEARCH_HINT = 'Ouvre ton navigateur';

export function webSearchAccessibilityLabel(item: SheetItem): string {
  return `Chercher ${sheetTitle(item)} sur le web`;
}

/** L'invitation sous la boîte, jusqu'à la première case touchée. */
export const TILE_INVITATION = 'Touche une case pour en savoir plus.';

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
