/**
 * Les boîtes de l'album (chantier 43, lot 5), sans React : le plateau, ses
 * rangées de vignettes entières (E1, D15 du design), les pastilles des cases,
 * le couvercle d'une boîte complète, et l'étagère qui les range deux par deux.
 *
 * Relevé dans le noyau du design (`docs/design-2-5/design-system/code-source/2-5/`,
 * `boxGeometry` et `boxHTML` de `src/collection/core.js`, `.mbp-vgb`,
 * `.mbp-shelf` et `.mbp-plate` de `css/43-collection.css` et du paquet), celui
 * que le back-office et le site dessinent.
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */
import { boxRows } from '@bento-pop/supabase-mobile/bento';
import { vignetteHeight, type VignetteSize } from './vignette-geometry';

/** Le plateau d'une boîte : en grand (v04), ou en petit sur l'étagère (v01). */
export const BOX = {
  full: { border: 2, pad: 8, gap: 6, radius: 28, shadow: 5 },
  mini: { border: 1.5, pad: 5, gap: 4, radius: 16, shadow: 2 },
} as const;

/** Les pastilles posées sur une case, en grand seulement. */
export const BOX_BADGE = {
  /** « ×3 », en haut à droite, détachée du plateau par un filet. */
  count: { height: 22, minWidth: 30, padX: 7, top: -8, right: -6, ring: 2, font: 13 },
  /** « Nouvelle », à cheval sur le haut de la case, penchée. */
  fresh: { height: 20, padX: 8, top: -11, rotate: -4, font: 11, tracking: 0.08, shadow: 2 },
} as const;

/** Le couvercle d'une boîte complète, en grand et en petit. */
export const BOX_LID = {
  dots: { cell: 14, r: 1.6, opacity: 0.25 },
  full: {
    band: 64,
    line: 2,
    label: { padX: 18, padY: 10, gap: 4, radius: 14, shadow: 3, rotate: -2 },
    title: { size: 22, line: 24 },
    meta: { size: 14, line: 18, icon: 16, gap: 6 },
  },
  mini: {
    band: 34,
    line: 1.5,
    label: { padX: 9, padY: 5, gap: 2, radius: 9, shadow: 2, rotate: -2 },
    title: { size: 12, line: 13 },
    meta: { size: 10, line: 12, icon: 11, gap: 3 },
  },
  /** L'étiquette ne prend jamais plus que cette part du couvercle. */
  labelMaxWidth: 0.82,
} as const;

/** L'étagère de l'album : deux boîtes par rangée. */
export const SHELF = { columns: 2, columnGap: 14, rowGap: 22, captionGap: 9 } as const;

/**
 * L'interligne du nom d'une boîte de l'étagère : 18 pour une police de 15, la
 * place de l'accent de « LES RÉPLIQUES ». Il suit la police agrandie : fixe à
 * 18, l'accent était rogné à 130 % et disparaissait à 200 % (recette du lot 6).
 */
export const shelfTitleLineHeight = (fontSize: number) => Math.ceil(fontSize * 1.2);

/** Une case d'une boîte : sa place dans l'ordre, sa largeur et sa taille de vignette. */
export type BoxCell = { index: number; width: number; size: VignetteSize };

export type BoxLayout = {
  border: number;
  pad: number;
  gap: number;
  radius: number;
  shadow: number;
  /** Le dedans du plateau, entre ses marges. */
  inner: number;
  /** Un sixième du dedans, gouttières ôtées. */
  col: number;
  /** Les rangées, centrées, de deux ou trois vignettes. */
  rows: BoxCell[][];
};

/**
 * Le plateau d'une boîte de `size` cases sur `width` points : chaque vignette
 * prend deux sixièmes (taille S, rangées de trois) ou trois (taille M,
 * rangées de deux, avec le nom). Vide hors de 1 à 9 cases. `border` épaissit
 * le trait, celui de l'image partagée (v13).
 */
export function boxLayout(width: number, size: number, mini = false, border?: number): BoxLayout {
  const g = { ...(mini ? BOX.mini : BOX.full), ...(border === undefined ? null : { border }) };
  const inner = width - 2 * g.border - 2 * g.pad;
  const col = (inner - 5 * g.gap) / 6;
  const span = { 2: 2 * col + g.gap, 3: 3 * col + 2 * g.gap };
  let index = 0;
  const rows = boxRows(size).map(([count, sixths]) =>
    Array.from({ length: count }, () => ({
      index: index++,
      width: span[sixths],
      size: (sixths === 3 ? 'm' : 's') as VignetteSize,
    })),
  );
  return { ...g, inner, col, rows };
}

/** La hauteur d'une boîte de `width` points : ses rangées, leurs gouttières, son cadre. */
export function boxHeight(width: number, size: number, mini = false, border?: number): number {
  const layout = boxLayout(width, size, mini, border);
  if (layout.rows.length === 0) return 0;
  const rows = layout.rows.reduce(
    (sum, row) => sum + Math.max(...row.map((cell) => vignetteHeight(cell.width))),
    0,
  );
  return rows + (layout.rows.length - 1) * layout.gap + 2 * (layout.pad + layout.border);
}

/** La largeur d'une boîte de l'étagère, pour `width` points disponibles. */
export function shelfCellWidth(width: number, columns: number = SHELF.columns): number {
  return (width - SHELF.columnGap * (columns - 1)) / columns;
}

/** « Complète · 5/5 », l'étiquette du couvercle. */
export const lidMeta = (size: number) => `Complète · ${size}/${size}`;

/** Ce que lit le lecteur d'écran du couvercle : « La bande, boîte complète, 5 sur 5. Ouvrir la boîte ». */
export const lidAccessibilityLabel = (name: string, size: number) =>
  `${name}, boîte complète, ${size} sur ${size}. Ouvrir la boîte`;
