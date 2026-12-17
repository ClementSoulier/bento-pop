/**
 * La mise en page d'ordinateur (chantier 51, D12 de `docs/UX-51-VERSION-WEB.md`),
 * sans écran et sans navigateur : testé sous `node:test`.
 *
 * Elle ne sert que dans un navigateur. L'app installée, tablette comprise,
 * garde ses écrans : c'est le chantier 52 qui les changera.
 */

/** Sous cette largeur, l'app du téléphone, telle quelle. */
export const WIDE_FROM = 768;
/** À partir de celle-ci, la navigation écrit ses noms. */
export const NAMES_FROM = 1100;

/** La colonne de navigation : en icônes, puis avec ses noms. */
export const NAV_ICONS_WIDTH = 84;
export const NAV_NAMES_WIDTH = 232;

/** Le panneau à droite, où s'ouvre une grande feuille (D13). */
export const PANEL_WIDTH = 440;
/** Le plus serré que devient le composer à côté de son panneau : un petit téléphone. */
export const BESIDE_MIN = 360;
/** La fenêtre centrée d'une petite feuille (D13). */
export const WINDOW_WIDTH = 420;

/** La marge d'écran du design, de chaque côté d'une colonne : `size['screen-margin']`. */
const MARGIN = 16;

/**
 * Les colonnes où tient le contenu d'un écran, leurs deux marges comprises :
 * - `feed`, un plateau de 480 : La table, la page d'un compte, le composer ;
 * - `list`, 680 : les listes, les réglages, un texte à lire ;
 * - `form`, 440 : un champ, un code, une étape.
 */
export const COLUMNS = {
  feed: 480 + 2 * MARGIN,
  list: 680 + 2 * MARGIN,
  form: 440 + 2 * MARGIN,
} as const;

export type Column = keyof typeof COLUMNS;

export type NavShape = 'bar' | 'icons' | 'names';

/** La barre du bas, la colonne d'icônes, ou la colonne avec ses noms. */
export function navShape(windowWidth: number): NavShape {
  if (windowWidth >= NAMES_FROM) return 'names';
  return windowWidth >= WIDE_FROM ? 'icons' : 'bar';
}

/** La place que prend la navigation à gauche de l'écran, 0 quand elle est en bas ou absente. */
export function navWidth(windowWidth: number, shown: boolean): number {
  const shape = navShape(windowWidth);
  if (!shown || shape === 'bar') return 0;
  return shape === 'names' ? NAV_NAMES_WIDTH : NAV_ICONS_WIDTH;
}

/** La largeur dont un écran dispose vraiment : celle de sa colonne, sauf si elle manque. */
export function columnWidth(windowWidth: number, column: Column, nav: boolean): number {
  if (navShape(windowWidth) === 'bar') return windowWidth;
  return Math.min(COLUMNS[column], windowWidth - navWidth(windowWidth, nav));
}

/** La largeur d'un panneau : la sienne, moins ce qu'il faut pour que le composer tienne à côté. */
export function panelWidth(windowWidth: number): number {
  return Math.min(PANEL_WIDTH, windowWidth - NAV_ICONS_WIDTH - BESIDE_MIN);
}

/**
 * La colonne du composer, sa recherche ouverte à côté : sa largeur d'usage tant
 * qu'elle tient entre la navigation et le panneau, ce qui reste sinon. Toutes ses
 * cases se voient et se touchent.
 */
export function besideWidth(windowWidth: number, nav: boolean): number {
  const room = windowWidth - navWidth(windowWidth, nav) - panelWidth(windowWidth);
  return Math.min(COLUMNS.feed, room);
}

/** À partir de celle-ci, une seconde colonne tient à droite du fil (planches 1 et 4). */
export const SIDE_FROM = 1160;
/** L'air entre les deux, en plus de la marge du fil. */
export const SIDE_GAP = 40;
/**
 * Ce que porte la seconde colonne : `aside`, les cartes de La table ; `page`, tout
 * ce qu'un compte dit à côté de son bento, aussi large que lui quand la place y est.
 */
export const SIDES = { aside: 320, page: 480 } as const;

export type Side = keyof typeof SIDES;

/** La largeur de la seconde colonne, ou `null` quand l'écran n'en a qu'une. */
export function sideWidth(windowWidth: number, side: Side): number | null {
  if (windowWidth < SIDE_FROM) return null;
  const room = windowWidth - NAV_NAMES_WIDTH - COLUMNS.feed - SIDE_GAP - MARGIN;
  return Math.min(SIDES[side], room);
}

/** Ce que prend une feuille (D13) : le bas de l'écran, un panneau à droite, ou une fenêtre. */
export type LayerPlace = 'sheet' | 'panel' | 'window';

/**
 * Une grande feuille passe à droite, une petite au milieu ; toutes montent du bas
 * sur un téléphone.
 */
export function layerPlace(windowWidth: number, height: 'auto' | 'large' | 'full'): LayerPlace {
  if (navShape(windowWidth) === 'bar') return 'sheet';
  return height === 'auto' ? 'window' : 'panel';
}

/** D'où se pose un message passager : l'écran, un panneau à droite, ou une fenêtre centrée. */
export type FloatingIn = 'screen' | 'panel' | 'window';

export type FloatingFrame = { left?: number; right?: number; width?: number };

/**
 * Où se pose un message passager : bord à bord, 12 de chaque côté, sur un téléphone.
 * Sur un ordinateur, centré dans ce qui n'est pas la navigation, au plus large d'une
 * colonne de formulaire ; sur le panneau qui l'a levé ; ou au milieu de la fenêtre.
 */
export function floatingFrame(
  windowWidth: number,
  nav: boolean,
  within: FloatingIn,
): FloatingFrame {
  if (navShape(windowWidth) === 'bar') return { left: 12, right: 12 };
  if (within === 'panel') return { right: 12, width: panelWidth(windowWidth) - 24 };
  const start = within === 'screen' ? navWidth(windowWidth, nav) : 0;
  const width = COLUMNS.form - 2 * MARGIN;
  return { left: Math.round(start + (windowWidth - start - width) / 2), width };
}

/**
 * Les écrans sans navigation : l'entrée, un parcours de compte, l'ouverture
 * d'une capsule, une partie de quiz, un échange en vrai, une adresse inconnue. Partout ailleurs, elle
 * reste là.
 */
const WITHOUT_NAV: ReadonlySet<string> = new Set([
  'onboarding',
  'account',
  'capsule',
  'echange',
  '+not-found',
]);

export function showsNav(segments: readonly string[]): boolean {
  const [first, second] = segments;
  if (!first || WITHOUT_NAV.has(first)) return false;
  // Une partie de quiz (chantier 58) ; la page Quiz et ses thèmes la gardent.
  if (first === 'quiz' && second === 'play') return false;
  return !(first === 'trades' && second === 'live');
}
