import { boxRows, sharedBoxPath, type AlbumBox } from '@bento-pop/supabase-mobile/bento';
import type { SiteCollection } from './collection';

/**
 * La boîte partagée, `bento-pop.com/boite/<pseudo>/<série>`, chantier 48
 * (w02, §8 de `docs/UX-48-WEB.md`), sans réseau : l'adresse, la boîte
 * qu'elle montre, ses textes, et la géométrie de son aperçu de lien.
 *
 * La série se nomme par son identifiant, comme l'écran d'une boîte dans
 * l'app (`/album/<série>`) : une adresse qui ne change pas quand l'équipe
 * renomme la série (D12).
 */

const SERIES_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Un identifiant de série, en minuscules : la seule forme que la page sert. */
export function isSeriesId(value: string): boolean {
  return SERIES_ID.test(value);
}

/** L'adresse d'une boîte, sous sa forme canonique : celle que partage l'app. */
export const boxPath = sharedBoxPath;

/**
 * La boîte que montre la page : complète, dans la collection d'un compte
 * gardé, la collection allumée. Tout autre cas donne 404 : la base ne rend
 * rien d'un compte pas gardé ni d'une collection éteinte.
 */
export function completeBox(collection: SiteCollection, seriesId: string): AlbumBox | null {
  if (!collection.on || !collection.collection) return null;
  const box = collection.collection.boxes.find((b) => b.series.id === seriesId);
  return box?.complete ? box : null;
}

/** « 5 sur 5 dans la collection de @theo.pixel » (w02). */
export function boxOwnerLine(box: AlbumBox, pseudo: string): string {
  const n = box.series.size;
  return `${n} sur ${n} dans la collection de @${pseudo}`;
}

/** Titre de page et `og:title`. */
export function boxTitle(box: AlbumBox, pseudo: string): string {
  return `${box.series.name}, boîte complète de @${pseudo}`;
}

export function boxDescription(box: AlbumBox, pseudo: string): string {
  const n = box.series.size;
  const vignettes = n > 1 ? `les ${n} vignettes` : 'sa vignette';
  return `@${pseudo} a complété la boîte « ${box.series.name} » : ${vignettes} dans sa collection Mon Bento Pop.`;
}

/** Le texte de remplacement de l'aperçu. */
export function boxImageAlt(box: AlbumBox, pseudo: string): string {
  return `La boîte « ${box.series.name} », complète, dans la collection de @${pseudo}`;
}

// ─── L'aperçu de lien ──────────────────────────────────────────────────

/** Une vignette fait 63 sur 88, comme une carte à collectionner. */
export const VIGNETTE_RATIO = 88 / 63;

/** Une case de l'aperçu, en pixels ; les grandes portent le nom de leur vignette, comme le dessin. */
export type ShareCell = { width: number; height: number; named: boolean };

export type ShareBoxLayout = {
  width: number;
  height: number;
  border: number;
  pad: number;
  gap: number;
  /** Les rangées de la boîte (E1), centrées, chacune avec ses cases. */
  rows: ShareCell[][];
};

const SHARE_BORDER = 5;
const SHARE_PAD = 14;
const SHARE_GAP = 10;

const round = (x: number) => Math.round(x * 10) / 10;

function layoutAt(size: number, width: number): ShareBoxLayout {
  const rows = boxRows(size);
  const inner = width - 2 * SHARE_BORDER - 2 * SHARE_PAD;
  const col = (inner - 5 * SHARE_GAP) / 6;
  const cells = rows.map(([count, span]) => {
    const w = span * col + (span - 1) * SHARE_GAP;
    return Array.from({ length: count }, () => ({
      width: round(w),
      height: round(w * VIGNETTE_RATIO),
      named: span === 3,
    }));
  });
  const rowsHeight = cells.reduce((sum, row) => sum + (row[0]?.height ?? 0), 0);
  return {
    width,
    height: round(
      2 * SHARE_BORDER + 2 * SHARE_PAD + rowsHeight + SHARE_GAP * Math.max(0, cells.length - 1),
    ),
    border: SHARE_BORDER,
    pad: SHARE_PAD,
    gap: SHARE_GAP,
    rows: cells,
  };
}

/**
 * La boîte de l'aperçu, la plus large qui tienne dans `maxWidth` ×
 * `maxHeight`. Sa hauteur croît avec sa largeur, en ligne droite : deux
 * mesures suffisent à trouver la largeur qui donne la hauteur voulue.
 */
export function shareBoxLayout(size: number, maxWidth: number, maxHeight: number): ShareBoxLayout {
  const widest = layoutAt(size, maxWidth);
  if (widest.height <= maxHeight) return widest;
  const narrow = layoutAt(size, maxWidth / 2);
  const slope = (widest.height - narrow.height) / (maxWidth / 2);
  let width = Math.floor(maxWidth - (widest.height - maxHeight) / slope);
  // Les arrondis au dixième peuvent dépasser d'un cheveu.
  while (layoutAt(size, width).height > maxHeight) width -= 1;
  return layoutAt(size, width);
}
