/**
 * Le cadre d'une vignette (chantier 43, lot 4), sans React : ses mesures, ses
 * couleurs, ses pictogrammes, son reflet et ses textes imprimés, relevés dans
 * le noyau du design (`docs/design-2-5/design-system/code-source/2-5/`,
 * `src/collection/core.js` et `css/43-collection.css`), celui que le
 * back-office et le site dessinent.
 *
 * Toutes les mesures sont en u, le soixante-troisième de la largeur : la
 * vignette fait 63 × 88 u comme la carte imprimée fait 63 × 88 mm.
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */
import { RARITY_LABELS } from '@bento-pop/supabase-mobile/bento';
import type { AchievementTint, VignetteRarity } from '@bento-pop/supabase-mobile/types';
import type { ColorToken, PaletteToken } from '../tokens';

/** Largeur et hauteur, en u. */
export const VIGNETTE_WIDTH_U = 63;
export const VIGNETTE_HEIGHT_U = 88;

/** Un u, en points, pour une vignette de `width` points. */
export const vignetteUnit = (width: number) => width / VIGNETTE_WIDTH_U;

/** La hauteur d'une vignette de `width` points. */
export const vignetteHeight = (width: number) => (width * VIGNETTE_HEIGHT_U) / VIGNETTE_WIDTH_U;

/** Le trait d'encre du cadre, de l'image 16:9 et des panneaux, jamais sous un point. */
export const vignetteLine = (u: number) => Math.max(1, 0.67 * u);

export type VignetteSide = 'recto' | 'verso' | 'dos';

/** M : l'art et l'étiquette ; S (boîtes de 3 et de 5 à 9) : l'art seul. */
export type VignetteSize = 'm' | 's';

/** Les mesures du cadre, en u. */
export const VG = {
  radius: 3.6,
  /** L'ombre franche, décalée d'autant vers la droite et le bas. */
  shadow: 1,
  padding: { m: 2.67, s: 2.4 },
  gap: { m: 2, s: 0 },
  /** L'anneau des rare, brillante et légendaire, dans le cadre. */
  ring: { inset: 0.9, width: 0.55, radius: 2.8 },
  /** La fenêtre : sa hauteur en M (elle remplit en S), ses pois. */
  art: { height: 59, radius: 2.4, dotCell: 4, dotRadius: 0.5, dotOpacity: 0.2 },
  /** Popy, centrée à 50 % et 53 % de la fenêtre. */
  popy: { side: 46, x: 0.5, y: 0.53 },
  /** La photo détourée, posée en bas, et son contour blanc puis encre. */
  cutout: { width: 50, height: 54 },
  /**
   * La photo pleine (lot 4 bis, hors design) : elle remplit la fenêtre,
   * envoyée en 5:7 (la fenêtre S), centrée et rognée en M.
   */
  full: { aspect: 5 / 7 },
  /** L'image 16:9, posée comme un écran. */
  wide: { width: 48, height: 27, y: 0.52, rotate: -3, radius: 1.8, shadow: 0.9 },
  quote: {
    mark: { left: 3, top: 2, size: 18, opacity: 0.32 },
    markS: { top: 10, size: 26, opacity: 0.45 },
    block: { side: 4, top: 11, bottom: 4, gap: 2 },
    blockTopS: 30,
    text: { size: 4.6, line: 1.22 },
    meta: { size: 3.1, line: 4, tracking: 0.02, opacity: 0.8 },
    metaS: { size: 6.4 },
  },
  pill: {
    m: { inset: 2, height: 6, padLeft: 1.4, padRight: 1.9, radius: 1.6, gap: 0.9, picto: 3.5 },
    s: { inset: 1.8, side: 11, picto: 6.4 },
    text: { size: 3.2, tracking: 0.07 },
  },
  label: {
    padV: 1.8,
    padH: 2.6,
    radius: 2.4,
    gap: 0.9,
    series: { size: 3.2, line: 4, tracking: 0.06 },
    name: { size: 5, line: 5.2, tracking: 0.01 },
    provenance: { size: 3.8, line: 4.5 },
  },
  /** Le numéro fantôme d'une case vide. */
  ghost: { m: { size: 9, bottom: 3.5 }, s: { size: 12, bottom: 3 } },
  /**
   * La date d'une édition à venir (chantier 44, D3), au-dessus du numéro
   * fantôme d'une case S ; la case M l'imprime dans son étiquette. Celle d'un
   * épisode (chantier 45), « dès le 14 janv. », plus longue, à 80 %.
   */
  upcoming: { size: 5.6, line: 6.4, bottom: 16, tracking: 0.04, smaller: 0.8 },
  /** Le sceau d'une légendaire numérotée. */
  stamp: {
    m: { side: 17, right: 1.2, top: 44, number: 6.6 },
    s: { side: 21, right: 1.5, bottom: 1.5, number: 8 },
    rotate: -12,
    /** L'anneau clair, entre 0,7 et 1,1 u du bord ; l'encre, 0,5 u dehors. */
    ring: { from: 0.7, to: 1.1 },
    edge: 0.5,
    total: { size: 2.7, tracking: 0.08, gap: 0.6 },
  },
  /** Le badge du salon (chantier 46), en bas à gauche de la fenêtre M. */
  event: {
    left: 2,
    bottom: 2.4,
    maxWidth: 38,
    height: 6.6,
    padH: 1.6,
    radius: 1.6,
    edge: 0.5,
    rotate: -3,
    text: { size: 2.7, tracking: 0.03 },
    logo: 4.6,
  },
  verso: {
    dotCell: 5.4,
    dotRadius: 0.65,
    panel: { padding: 2.6, radius: 2.8, gap: 2, headGap: 1.1 },
    title: { size: 4.8, line: 5.6 },
    meta: { size: 3.1, line: 4, tracking: 0.05 },
    back: { size: 3.6, line: 4.9, padTop: 2, rule: 0.4 },
    dosGap: 1.6,
  },
  medal: { side: 26, top: 8, paper: 1.2, ink: 1.9 },
  brand: { height: 9, padH: 2.6, radius: 2.4, logo: 5.4 },
} as const;

/** La couleur de chaque rareté : son pictogramme, sa médaille. */
export const RARITY_COLORS: Readonly<Record<VignetteRarity, ColorToken>> = {
  common: 'rarity-courante',
  rare: 'rarity-rare',
  shiny: 'rarity-brillante',
  legendary: 'rarity-legendaire',
};

/**
 * Le pictogramme de chaque rareté (D5 et D13 du design : un nom et un
 * pictogramme, jamais la couleur seule), Phosphor en `fill`, MIT, dans un
 * carré de 256.
 */
export const RARITY_PICTOS: Readonly<Record<VignetteRarity, string>> = {
  common: 'M232,128A104,104,0,1,1,128,24,104.13,104.13,0,0,1,232,128Z',
  rare: 'M240,128a15.85,15.85,0,0,1-4.67,11.28l-96.05,96.06a16,16,0,0,1-22.56,0h0l-96-96.06a16,16,0,0,1,0-22.56l96.05-96.06a16,16,0,0,1,22.56,0l96.05,96.06A15.85,15.85,0,0,1,240,128Z',
  shiny:
    'M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z',
  legendary:
    'M239.75,90.81c0,.11,0,.21-.07.32L217,195a16,16,0,0,1-15.72,13H54.71A16,16,0,0,1,39,195L16.32,91.13c0-.11-.05-.21-.07-.32A16,16,0,0,1,44,77.39l33.67,36.29,35.8-80.29a1,1,0,0,0,0-.1,16,16,0,0,1,29.06,0,1,1,0,0,0,0,.1l35.8,80.29L212,77.39a16,16,0,0,1,27.71,13.42Z',
};

/** Le carré des pictogrammes Phosphor. */
export const PICTO_VIEWBOX = '0 0 256 256';

/** « Courante », « Rare », « Brillante », « Légendaire ». */
export const rarityLabel = (rarity: VignetteRarity) => RARITY_LABELS[rarity];

/** L'anneau intérieur : rare et au-dessus, jamais sur une case vide. */
export const hasRing = (rarity: VignetteRarity, empty: boolean) => !empty && rarity !== 'common';

/** L'anneau d'or de la légendaire, d'encre ailleurs. */
export const ringColor = (rarity: VignetteRarity): ColorToken =>
  rarity === 'legendary' ? 'rarity-legendaire' : 'vignette-ink';

/** Le reflet de la brillante, jamais sur une case vide. */
export const hasGlint = (rarity: VignetteRarity, empty: boolean) => !empty && rarity === 'shiny';

/** La fenêtre d'une teinte du garde-manger, et la nuance de ses pois et du guillemet. */
export function tintTones(tint: AchievementTint): { window: PaletteToken; deep: PaletteToken } {
  return { window: `${tint}-300` as const, deep: `${tint}-700` as const };
}

/**
 * Le reflet de la brillante : une bande de 46 % de la largeur, débordant de
 * 30 % en haut et en bas, tournée de 24°, faite de deux lames blanches à bords
 * francs. Elle attend à -70 % jusqu'à 52 % du cycle de 4,2 s, traverse
 * jusqu'à 125 % à 84 % sur la courbe standard, puis attend. Immobile, ou les
 * animations réduites, elle reste à 80 %.
 */
export const GLINT = {
  cycle: 4200,
  holdUntil: 0.52,
  arriveAt: 0.84,
  from: -0.7,
  to: 1.25,
  still: 0.8,
  width: 0.46,
  overflow: 0.3,
  angle: 24,
  blades: [
    { from: 0.14, to: 0.44, opacity: 0.8 },
    { from: 0.58, to: 0.72, opacity: 0.62 },
  ],
} as const;

/** Le cycle du reflet en trois temps, en millisecondes : l'attente, la traversée, le repos. */
export function glintSchedule(): { wait: number; cross: number; rest: number } {
  const wait = Math.round(GLINT.cycle * GLINT.holdUntil);
  const cross = Math.round(GLINT.cycle * (GLINT.arriveAt - GLINT.holdUntil));
  return { wait, cross, rest: GLINT.cycle - wait - cross };
}

/**
 * Le contour d'une photo détourée, ce que le design obtient par six ombres
 * portées enchaînées : trois blanches à 0,9 u (droite, gauche, haut), puis
 * trois d'encre à 0,5 u sur le tout. Ici, des copies de l'image teintées et
 * décalées, en u : le blanc, l'union exacte ; l'encre, les huit points du bord
 * de son étendue, à 0,7 u au plus les uns des autres. Rien vers le bas : la
 * photo est posée sur le bord de la fenêtre.
 */
/**
 * Le paysage en silhouette d'une photo pleine pas encore obtenue, ou sans
 * photo : un soleil et des collines, en part de la fenêtre. Le même au
 * back-office et au site (`SCENE_HILLS` de `@bento-pop/ui/vignette`). Sans photo, il prend
 * la couleur des pois à 35 %.
 */
export const SCENE = {
  sun: { x: 0.7, y: 0.3, r: 0.1 },
  hills: [
    [0, 1],
    [0, 0.78],
    [0.34, 0.5],
    [0.52, 0.66],
    [0.7, 0.54],
    [1, 0.8],
    [1, 1],
  ] as const,
  placeholderOpacity: 0.35,
};

/** Les collines du paysage dans une fenêtre de `width` sur `height`. */
export function sceneHills(width: number, height: number): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const points = SCENE.hills.map(([x, y]) => `${r(x * width)},${r(y * height)}`);
  return `M${points[0]} ${points
    .slice(1)
    .map((p) => `L${p}`)
    .join(' ')} Z`;
}

export const CUTOUT_OUTLINE: { white: [number, number][]; ink: [number, number][] } = {
  white: [
    [-0.9, 0],
    [0.9, 0],
    [-0.9, -0.9],
    [0, -0.9],
    [0.9, -0.9],
  ],
  ink: [
    [-1.4, 0],
    [1.4, 0],
    [-1.4, -0.7],
    [1.4, -0.7],
    [-1.4, -1.4],
    [-0.7, -1.4],
    [0, -1.4],
    [0.7, -1.4],
    [1.4, -1.4],
  ],
};

/** Ce que l'étiquette d'une case vide dit à la place du nom, sans provenance. */
export const EMPTY_PROVENANCE = 'Pas encore obtenue';

/** « Les Popys · 5/9 », la ligne de la série sur l'étiquette (en capitales à l'écran). */
export function vignetteSeriesLine(
  series: string,
  number: number | null,
  size: number | null,
): string {
  return number != null && size != null ? `${series} · ${number}/${size}` : series;
}

/** « N° 5 sur 9 », sous le titre du verso. */
export const vignetteNumberLine = (number: number, size: number) => `N° ${number} sur ${size}`;

/** « Exemplaire 37 sur 200 », au verso d'une légendaire numérotée. */
export const vignetteSerialLine = (serial: { number: number; total: number }) =>
  `Exemplaire ${serial.number} sur ${serial.total}`;
