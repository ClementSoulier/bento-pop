/**
 * Les mesures de l'image partagée (chantier 32, D14 et D19), celles de
 * `bundle.css` (`.mbp-share`), et ce qui tient dans ses zones sûres. Aucun
 * import de `react-native` : les tests lisent ce module sous `node:test`.
 */
import { gasoekTextWidth } from '@bento-pop/supabase-mobile/gasoek';
import { PLATE, plateMinHeight } from './bento-rules';
import { tagLabelWidth } from './tile-metrics';

/** L'image au format story, en points : capturée à la densité de l'écran. */
export const SHARE_CARD = {
  width: 1080,
  height: 1920,
  /**
   * Les zones sûres des stories : Instagram et TikTok posent leurs boutons sur
   * les 120 du haut et les 300 du bas. 60 de chaque côté, comme le dossier.
   */
  inset: { top: 120, bottom: 300, side: 60 },
  /** L'écart entre la tête, l'autocollant, le pseudo, le plateau et le pied. */
  gap: 30,
  head: { logo: 76, popy: 120, tilt: 8 },
  /**
   * L'autocollant du titre. Le dossier lui donne 64 de haut, son PNG 30, à
   * la hauteur de sa ligne : le PNG fait foi (D19 du 30).
   */
  sticker: { height: 30, paddingH: 26, radius: 16, fontSize: 30, letterSpacing: 1.8, rotate: -2 },
  /**
   * Le pseudo : le dossier le dessine en Extenda de 104, sur un interligne de
   * 98,8 et une approche de 0,01 em. En Gasoek One depuis le 1er décembre 2026,
   * il en garde la hauteur de capitales, à 0,862 de sa taille, son interligne et
   * son approche de 0,01 em (`DISPLAY_CAP_MATCH`).
   */
  handle: { marginTop: 14, fontSize: 89.65, lineHeight: 98.8, letterSpacing: 0.9 },
  foot: {
    icon: 104,
    gap: 28,
    url: { fontSize: 40, lineHeight: 48 },
    cta: { fontSize: 30, lineHeight: 38 },
  },
  /** Les pois `yolk-300` du fond, un tous les 40, centrés dans leur carré. */
  dots: { cell: 40, radius: 4.5 },
} as const;

/** Le plateau prend toute la largeur entre les marges, 960. */
export const SHARE_PLATE_WIDTH = SHARE_CARD.width - 2 * SHARE_CARD.inset.side;

/** La largeur que l'adresse partage avec l'icône d'app, dans le pied. */
export const SHARE_URL_WIDTH = SHARE_PLATE_WIDTH - SHARE_CARD.foot.icon - SHARE_CARD.foot.gap;

/** La phrase de l'invitation, sous l'adresse. */
export const SHARE_CTA = 'Compose le tien sur Mon Bento Pop';

/** La hauteur que le plateau peut prendre, une fois servis la tête, le pseudo et le pied. */
export function sharePlateRoom(): number {
  const { inset, gap, head, sticker, handle, foot } = SHARE_CARD;
  const inner = SHARE_CARD.height - inset.top - inset.bottom;
  const around = head.popy + sticker.height + handle.marginTop + handle.lineHeight + foot.icon;
  return inner - around - 4 * gap;
}

/**
 * La part de sa hauteur que garde le plateau pour que le pied reste au-dessus
 * des 300 du bas (D19). Le dossier y dépasse : son pied finit à 1 705, 85 sous
 * la limite. Seules les rangées rapetissent, de 3 %, la largeur et les marges
 * du plateau restent celles du dossier. Au millième en dessous.
 */
export function shareHeightScale(): number {
  const { gap, border, padding } = PLATE.share;
  const frame = 2 * gap + 2 * (border + padding);
  const rows = plateMinHeight(SHARE_PLATE_WIDTH, 'share') - frame;
  const scale = Math.floor(((sharePlateRoom() - frame) / rows) * 1000) / 1000;
  return Math.min(1, scale);
}

/** Ce que dit l'autocollant : le titre de l'édition, ou la phrase du bento principal. */
export function shareStickerText(editionTitle: string | null | undefined): string {
  return editionTitle?.trim() || 'Mon bento pop culture';
}

/** Une taille et l'approche qui la suit, au dixième en dessous : jamais un cheveu trop large. */
type LineType = { fontSize: number; letterSpacing: number };

function fitLine(
  width: (fontSize: number, letterSpacing: number) => number,
  room: number,
  fontSize: number,
  letterSpacing: number,
): LineType {
  const natural = width(fontSize, letterSpacing);
  if (natural <= room) return { fontSize, letterSpacing };
  const fitted = Math.floor(((fontSize * room) / natural) * 10) / 10;
  return { fontSize: fitted, letterSpacing: (letterSpacing * fitted) / fontSize };
}

/** Le tampon d'invité de l'image partagée : sa taille, et la place qu'il prend avec son écart. */
export function shareStampSize(handleFontSize: number): number {
  return Math.round(handleFontSize * 0.85);
}

export function shareStampRoom(): number {
  return shareStampSize(SHARE_CARD.handle.fontSize) + SHARE_STAMP_GAP;
}

export const SHARE_STAMP_GAP = 14;

/**
 * L'autocollant tient sur une ligne : un titre d'édition va jusqu'à 30
 * caractères, et rapetisse plutôt que de passer à la ligne.
 */
export function shareStickerType(text: string): LineType {
  const { fontSize, letterSpacing, paddingH } = SHARE_CARD.sticker;
  return fitLine(
    (size, spacing) => tagLabelWidth(text, size, spacing),
    SHARE_PLATE_WIDTH - 2 * paddingH,
    fontSize,
    letterSpacing,
  );
}

/** Le pseudo tel que l'image l'écrit, arobase comprise. */
export function shareHandle(pseudo: string): string {
  return `@${pseudo.trim() || 'anonyme'}`;
}

/**
 * Le pseudo tient sur une ligne, en rétrécissant (D14) : la maquette le
 * coupe, mais un pseudo de 20 caractères ne doit ni repousser le plateau ni
 * se couper. Son interligne reste celui du dossier, le plateau ne bouge pas.
 * Gasoek One, mesurée sans crénage, majore le rendu.
 */
export function shareHandleType(
  handle: string,
  guest = false,
): LineType & { lineHeight: number } {
  const { fontSize, letterSpacing, lineHeight } = SHARE_CARD.handle;
  const upper = handle.toLocaleUpperCase('fr');
  const fit = fitLine(
    (size, spacing) => gasoekTextWidth(upper, size, spacing),
    // Le tampon d'invité prend sa place sur la ligne, à sa plus grande taille
    // (chantier 35) : le pseudo rapetisse plutôt que de le pousser dehors.
    SHARE_PLATE_WIDTH - (guest ? shareStampRoom() : 0),
    fontSize,
    letterSpacing,
  );
  return { ...fit, lineHeight };
}
