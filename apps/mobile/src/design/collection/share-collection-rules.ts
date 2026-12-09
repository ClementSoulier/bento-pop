/**
 * L'image partagée de la collection (chantier 43, lot 6, v13) : une vignette,
 * ou une boîte complète, au format story de l'image du bento (`u07`, D19), dans
 * les mêmes zones sûres. Les mesures de `bundle.css` (`.mbp-sharecol`) et de
 * `ShareCollection` (`docs/design-2-5/design-system/code-source/2-5/src/collection.jsx`).
 *
 * Aucun import de `react-native` : les tests lisent ce module sous `node:test`.
 */
import { GASOEK_CAP_MATCH, gasoekTextWidth } from '@bento-pop/supabase-mobile/gasoek';
import { SHARE_CARD, SHARE_PLATE_WIDTH } from '../bento/share-card-rules';
import { boxHeight } from './box-geometry';
import { rarityLabel, vignetteHeight } from './vignette-geometry';
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';

/** La largeur entre les marges, 960 : celle du titre et de la boîte au plus large. */
export const SHARE_COLLECTION_WIDTH = SHARE_PLATE_WIDTH;

export const SHARE_COLLECTION = {
  /** L'écart entre la tête, l'image, les titres et le pied. */
  gap: 34,
  logo: 76,
  /** L'autocollant noir, penché à droite, et son ombre légère. */
  sticker: {
    height: 64,
    paddingH: 26,
    radius: 16,
    fontSize: 30,
    letterSpacing: 1.8,
    rotate: 3,
    shadow: 6,
    shadowOpacity: 0.28,
  },
  /** La vignette en M, penchée, son ombre plus franche que dans l'app. */
  vignette: { width: 560, rotate: -3, shadow: 14 },
  /** La boîte ouverte, sans pastilles, son trait épaissi. */
  box: { width: 900, border: 5, shadow: 12 },
  /**
   * Le titre : le dossier le dessine en Extenda de 92, sur un interligne de
   * 0,98 et une approche de 0,01 em. En Gasoek One, il en garde la hauteur de
   * capitales (`GASOEK_CAP_MATCH`), l'interligne et l'approche.
   */
  title: { fontSize: 92 * GASOEK_CAP_MATCH, lineHeight: 92 * 0.98, letterSpacing: 0.92, lines: 2 },
  titlesGap: 10,
  sub: { fontSize: 36, lineHeight: 44 },
} as const;

/** Ce que dit l'autocollant. */
export const SHARE_STICKER = { vignette: 'Nouvelle vignette', box: 'Boîte complète' } as const;

/** L'invitation du pied, sous l'adresse. */
export const SHARE_COLLECTION_CTA = 'Collectionne aussi sur Mon Bento Pop';

/** Les zones sûres et le fond à pois : ceux de l'image du bento. */
export const SHARE_FRAME = {
  width: SHARE_CARD.width,
  height: SHARE_CARD.height,
  inset: SHARE_CARD.inset,
  dots: SHARE_CARD.dots,
} as const;

/** « Les Popys · Rare · dans la collection de @theo.pixel ». */
export function shareVignetteSub(seriesName: string, rarity: VignetteRarity, handle: string) {
  return `${seriesName} · ${rarityLabel(rarity)} · dans la collection de ${handle}`;
}

/** « 5 sur 5 · dans la collection de @theo.pixel ». */
export function shareBoxSub(size: number, handle: string) {
  return `${size} sur ${size} · dans la collection de ${handle}`;
}

/**
 * Le nombre de lignes d'un titre en capitales, coupé aux espaces comme le fait
 * la plateforme ; l'infini si un mot dépasse seul la ligne. Gasoek One mesurée
 * sans crénage majore le rendu : la plateforme ne coupe jamais plus tôt.
 */
function lineCount(words: readonly string[], fontSize: number, letterSpacing: number): number {
  let lines = 1;
  let current = '';
  for (const word of words) {
    if (gasoekTextWidth(word, fontSize, letterSpacing) > SHARE_COLLECTION_WIDTH) return Infinity;
    const next = current ? `${current} ${word}` : word;
    if (gasoekTextWidth(next, fontSize, letterSpacing) <= SHARE_COLLECTION_WIDTH) {
      current = next;
    } else {
      lines += 1;
      current = word;
    }
  }
  return lines;
}

/**
 * Le titre tient sur deux lignes : un nom va jusqu'à 40 caractères, et
 * rapetisse plutôt que de passer à la troisième. Taille, approche et
 * interligne baissent ensemble, de 2 % à la fois, au dixième en dessous.
 */
export function shareTitleType(text: string): {
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  lines: number;
} {
  const { fontSize, lineHeight, letterSpacing, lines: room } = SHARE_COLLECTION.title;
  const words = text.toLocaleUpperCase('fr').split(/\s+/).filter(Boolean);
  let size = fontSize;
  let lines = lineCount(words, size, letterSpacing);
  while (lines > room && size > 1) {
    size = Math.floor(size * 0.98 * 10) / 10;
    lines = lineCount(words, size, (letterSpacing * size) / fontSize);
  }
  const ratio = size / fontSize;
  return {
    fontSize: size,
    lineHeight: Math.round(lineHeight * ratio * 100) / 100,
    letterSpacing: Math.round(letterSpacing * ratio * 100) / 100,
    lines,
  };
}

const tilt = (deg: number) => (Math.abs(deg) * Math.PI) / 180;

/**
 * La largeur de la vignette, 560 tant que sa place le permet : penchée, son
 * ombre comprise, elle tient dans `room` points de haut.
 */
export function shareVignetteWidth(room: number): number {
  const { width, rotate, shadow } = SHARE_COLLECTION.vignette;
  const t = tilt(rotate);
  // La hauteur penchée, ombre ôtée, suit la largeur en proportion.
  const perPoint = vignetteHeight(1) * Math.cos(t) + Math.sin(t);
  if (width * perPoint + shadow <= room) return width;
  return Math.max(0, Math.floor((room - shadow) / perPoint));
}

/**
 * La largeur de la boîte, 900 tant que sa place le permet : ses rangées, son
 * cadre et son ombre tiennent dans `room` points de haut. Une boîte de neuf
 * (trois rangées) ou de quatre (deux rangées en M) rapetisse.
 */
export function shareBoxWidth(size: number, room: number): number {
  const { width, border, shadow } = SHARE_COLLECTION.box;
  const tall = (w: number) => boxHeight(w, size, false, border) + shadow;
  if (tall(width) <= room) return width;
  // La hauteur suit la largeur en ligne droite : deux points suffisent.
  const slope = (tall(width) - tall(width / 2)) / (width / 2);
  const origin = tall(width) - slope * width;
  return Math.max(0, Math.floor((room - origin) / slope));
}
