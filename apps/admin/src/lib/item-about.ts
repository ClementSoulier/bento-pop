/**
 * Le texte d'une fiche : deux phrases qui disent qui c'est, ou ce que c'est.
 * Chantier 53, cf. `docs/UX-53-SAVOIR-PLUS-CASE.md` et, pour la passe de la
 * semaine, `docs/MON-BENTO-POP-CATALOG.md` §17.
 *
 * Pur, sans client ni `server-only` : la fiche du back-office et le script de la
 * passe (`scripts/catalog-about.mjs`) appliquent les mêmes règles.
 */

export type AboutItem = {
  title: string;
  subtitle: string | null;
  /** `film`, `person`, `place`… comme `item_types.key`. */
  typeKey: string;
};

/** Six lignes de la feuille à 100 % sur un petit iPhone. */
export const ABOUT_MAX = 240;
/** En dessous, le texte ne dit rien de plus que le sous-titre. */
export const ABOUT_MIN = 40;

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
 * Un lieu à soi : « Chez moi », « Ma chambre », « Maison », « Mon lit ». Presque
 * une case Lieu sur trois au 14 décembre 2026, et rien à en dire : la passe
 * l'ignore, la feuille se lit sans texte.
 *
 * Seulement sans sous-titre : un lieu que l'équipe a situé (« Mon Repos,
 * Suisse ») est un vrai lieu.
 */
export function isPersonalPlace(item: AboutItem): boolean {
  if (item.typeKey !== 'place' || item.subtitle?.trim()) return false;
  return PERSONAL_PLACE.test(plain(item.title));
}

/** Y a-t-il quelque chose à chercher ? « [unknown] » n'a ni lettre ni chiffre à lui. */
export function canHaveAbout(item: AboutItem): boolean {
  if (isPersonalPlace(item)) return false;
  const bare = item.title.replace(/\[[^\]]*\]|\([^)]*\)/g, '');
  return /[\p{L}\p{N}]/u.test(bare);
}

/**
 * Où en est le texte d'une fiche, pour la trier :
 *
 * - `written` : écrit ;
 * - `todo` : à la passe de la semaine ;
 * - `team` : une passe a cherché sans rien trouver de sûr, à l'équipe d'écrire ;
 * - `none` : rien à en dire, « Chez moi ».
 */
export type AboutState = 'written' | 'todo' | 'team' | 'none';

export function aboutState(
  item: AboutItem & { about: string | null; aboutCheckedAt: string | null },
): AboutState {
  if (item.about?.trim()) return 'written';
  if (!canHaveAbout(item)) return 'none';
  return item.aboutCheckedAt ? 'team' : 'todo';
}

/**
 * Le texte prêt à ranger : une seule ligne, et les espaces insécables du
 * français, pour qu'un guillemet ou un deux-points ne passe pas seul à la ligne.
 */
export function tidyAbout(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/« ?/g, '« ')
    .replace(/ ?»/g, ' »')
    .replace(/ ([:;?!])/g, ' $1');
}

const RULES: readonly { test: RegExp; problem: string }[] = [
  { test: /[—–]/, problem: 'un tiret long' },
  { test: /https?:|www\./i, problem: 'une adresse web' },
  {
    test: /\b(cultes?|incontournables?|legendaires?|iconiques?|emblematiques?|mythiques?|genial|geniale|talentueux|talentueuse|chef-d'oeuvre)\b/,
    problem: 'un jugement plutôt qu’un fait',
  },
  {
    test: /\b(actuellement|recemment|prochainement|aujourd'hui|cette annee|dernier album|abonnes|followers|vues)\b/,
    problem: 'un fait qui vieillira',
  },
];

/**
 * Pour une personne seulement : sa vie publique, rien d'autre. Lu avec ses
 * accents, pour que « on ne le présente plus » ne passe pas pour « né le ».
 */
const PRIVATE_LIFE =
  /(^|[\s'’])(née? (le|en)|de son vrai nom|vrai prénom|en couple|mariée?|divorcée?|âgée? de|sa (femme|compagne|mère)|son (mari|compagnon|père))(?=[\s,.;:!?]|$)/;

/**
 * Ce qui ne va pas dans un texte, en clair, ou une liste vide. Ce sont les
 * règles qu'une machine sait vérifier ; la justesse des faits se vérifie à la
 * source, avant.
 */
export function aboutProblems(text: string, item: AboutItem): string[] {
  const tidy = tidyAbout(text);
  const flat = plain(tidy);
  const problems: string[] = [];
  if (tidy.length < ABOUT_MIN) problems.push(`trop court (${tidy.length} signes sur ${ABOUT_MIN})`);
  if (tidy.length > ABOUT_MAX) problems.push(`trop long (${tidy.length} signes sur ${ABOUT_MAX})`);
  if (!/[.!?…]$/.test(tidy)) problems.push('pas de point à la fin');
  for (const rule of RULES) if (rule.test.test(flat)) problems.push(rule.problem);
  if (item.typeKey === 'person' && PRIVATE_LIFE.test(tidy.toLowerCase()))
    problems.push('la vie privée');

  // La feuille montre déjà le titre et le sous-titre, juste au-dessus.
  const title = plain(item.title);
  if (title && flat.startsWith(`${title} `)) problems.push('répète le titre en commençant');
  const subtitle = plain(item.subtitle ?? '');
  if (subtitle.length > 4 && flat.startsWith(subtitle)) {
    problems.push('répète le sous-titre en commençant');
  }
  return problems;
}
