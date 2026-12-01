/**
 * Les règles du tampon d'invité, sans React Native : les tests les lisent sous
 * `node:test`. Chantier 35, D21.
 */
import { FIXED_MAX_FONT_MULTIPLIER, fontScaleFor } from '@/components/bento/font-scaling';

/**
 * Le contour du sceau, repris tel quel de l'icône `seal-check` (Phosphor,
 * plein), sans sa coche : le même dessin que sur le web
 * (`apps/landing/src/components/bento/GuestStamp.tsx`).
 */
export const SEAL_PATH =
  'M225.86,102.82c-3.77-3.94-7.67-8-9.14-11.57-1.36-3.27-1.44-8.69-1.52-13.94-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52-3.56-1.47-7.63-5.37-11.57-9.14C146.28,23.51,138.44,16,128,16s-18.27,7.51-25.18,14.14c-3.94,3.77-8,7.67-11.57,9.14C88,40.64,82.56,40.72,77.31,40.8c-9.76.15-20.82.31-28.51,8S41,67.55,40.8,77.31c-.08,5.25-.16,10.67-1.52,13.94-1.47,3.56-5.37,7.63-9.14,11.57C23.51,109.72,16,117.56,16,128s7.51,18.27,14.14,25.18c3.77,3.94,7.67,8,9.14,11.57,1.36,3.27,1.44,8.69,1.52,13.94.15,9.76.31,20.82,8,28.51s18.75,7.85,28.51,8c5.25.08,10.67.16,13.94,1.52,3.56,1.47,7.63,5.37,11.57,9.14C109.72,232.49,117.56,240,128,240s18.27-7.51,25.18-14.14c3.94-3.77,8-7.67,11.57-9.14,3.27-1.36,8.69-1.44,13.94-1.52,9.76-.15,20.82-.31,28.51-8s7.85-18.75,8-28.51c.08-5.25.16-10.67,1.52-13.94,1.47-3.56,5.37-7.63,9.14-11.57C232.49,146.28,240,138.44,240,128S232.49,109.73,225.86,102.82Z';

/** La coche, au tracé de celle de `seal-check`, dans le repère 256. */
export const CHECK_POINTS = '88,136 112,160 168,104';

/** L'épaisseur du contour et de la coche, dans le repère 256. */
export const SEAL_STROKE = 18;
export const CHECK_STROKE = 24;

/** Penché comme un tampon posé à la main. */
export const STAMP_TILT = -6;

/** L'écart entre le pseudo et son tampon. */
export const STAMP_GAP = 4;

/** La zone de toucher minimale, celle du système. */
export const STAMP_HIT = 44;

/**
 * La taille du tampon, en points : un peu plus que la taille du texte qu'il
 * suit, soit à peu près sa hauteur de capitales et d'accents, et jamais plus de
 * deux caractères de large. Il grandit avec la taille du texte, plafonnée à
 * 130 % comme le `Sticker` : au-delà, collé à un pseudo qui, lui, grandit
 * jusqu'à 200 %, il resterait lisible sans pousser la ligne.
 */
export function stampSize(textFontSize: number, fontScale: number): number {
  return Math.round(textFontSize * 1.05 * fontScaleFor(fontScale, FIXED_MAX_FONT_MULTIPLIER));
}

/** Ce qui manque à la zone de toucher, de chaque côté. */
export function stampHitSlop(size: number): number {
  return Math.max(0, Math.ceil((STAMP_HIT - size) / 2));
}
