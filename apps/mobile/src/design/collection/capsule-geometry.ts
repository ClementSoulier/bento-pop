import type { CapsulePicto, CapsuleTint } from '@/lib/capsules';

/**
 * La capsule de distributeur du design 2.5 (`docs/design-2-5/design-system/
 * code-source/2-5/src/collection/capsule.js`), en unités de son viewBox de
 * 240 sur 240 : ovale, dessus translucide, jointure qui se dévisse,
 * autocollant de provenance. Avant l'ouverture, toujours elle : l'emballage
 * au hasard ne se découvre qu'à l'ouverture (lot 4).
 */

export const CAPSULE_VIEWBOX = 240;

/** Le dessus translucide. */
export const DOME = 'M64 104 C64 50 88 24 120 24 C152 24 176 50 176 104 Z';
/** La coque teintée. */
export const SHELL = 'M64 114 C64 174 88 208 120 208 C152 208 176 174 176 114 Z';

/** La jointure : un anneau et ses huit stries. */
export const COLLAR = { x: 60, y: 100, width: 120, height: 16, rx: 6 } as const;
export const RIDGES = Array.from({ length: 8 }, (_, i) => `M${72 + i * 13.5} 103 l5 10`);

/** Les reflets de la coque et du dessus. */
export const SHELL_SHADE = 'M74 152 C80 184 100 202 120 203';
export const SHELL_GLINT = 'M79 128 C79 148 84 164 93 176';
export const DOME_SHADE = 'M76 98 C76 66 88 44 106 34';

/** Les traits de l'ouverture (open2). */
export const OPEN_LINES = ['M36 70 L52 82', 'M24 112 L44 112', 'M60 34 L68 52'];

/**
 * L'autocollant de provenance : 94 sur 30, centré en (120, 160), penché de
 * 6 degrés ; le pictogramme de 16 à 10 du bord, le mot à 31.
 */
export const STICKER = { cx: 120, cy: 160, width: 94, height: 30, rx: 8, rotate: -6 } as const;

/** Les pictogrammes de l'autocollant, Phosphor (MIT) en `fill`, viewBox 256 ; l'onigiri est de nous. */
export const CAPSULE_PICTOS: Readonly<Record<CapsulePicto, string>> = {
  calendar:
    'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,48H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z',
  trophy:
    'M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z',
  star: 'M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z',
  gift: 'M216,72H180.92c.39-.33.79-.65,1.17-1A29.53,29.53,0,0,0,192,49.57,32.62,32.62,0,0,0,158.44,16,29.53,29.53,0,0,0,137,25.91a54.94,54.94,0,0,0-9,14.48,54.94,54.94,0,0,0-9-14.48A29.53,29.53,0,0,0,97.56,16,32.62,32.62,0,0,0,64,49.57,29.53,29.53,0,0,0,73.91,71c.38.33.78.65,1.17,1H40A16,16,0,0,0,24,88v32a16,16,0,0,0,16,16v64a16,16,0,0,0,16,16h60a4,4,0,0,0,4-4V120H40V88h80v32h16V88h80v32H136v92a4,4,0,0,0,4,4h60a16,16,0,0,0,16-16V136a16,16,0,0,0,16-16V88A16,16,0,0,0,216,72ZM84.51,59a13.69,13.69,0,0,1-4.5-10A16.62,16.62,0,0,1,96.59,32h.49a13.69,13.69,0,0,1,10,4.5c8.39,9.48,11.35,25.2,12.39,34.92C109.71,70.39,94,67.43,84.51,59Zm87,0c-9.49,8.4-25.24,11.36-35,12.4C137.7,60.89,141,45.5,149,36.51a13.69,13.69,0,0,1,10-4.5h.49A16.62,16.62,0,0,1,176,49.08,13.69,13.69,0,0,1,171.49,59Z',
  // Le riz en un triangle rond, la feuille d'algue en réserve au pied.
  onigiri:
    'M128,24c16,0,26,9,35,24l62,108c16,29,2,64-34,64H172V164a12,12,0,0,0-12-12H96a12,12,0,0,0-12,12v56H65c-36,0-50-35-34-64L93,48C102,33,112,24,128,24ZM100,168h56v52H100Z',
};

/** La teinte de la coque et ses trois tons du garde-manger. */
export const tintTones = (tint: CapsuleTint) =>
  ({ light: `${tint}-300`, mid: `${tint}-500`, dark: `${tint}-700` }) as const;

// ─── Lot 4 : les trois emballages et l'ouverture ───────────────────────
//
// Le reste du dessin de `capsule.js` du design, en unités du même viewBox :
// l'anneau de l'appui, le furoshiki, l'onigiri, et ce qui bouge à
// l'ouverture. Une pose est la transformation d'un calque autour de son
// pivot : `translate(tx ty) rotate(rotate) scale(scale)` autour de (ox, oy),
// comme un `transform-origin`.

export type WrapPose = { tx: number; ty: number; rotate: number; scale: number };

export const REST: WrapPose = { tx: 0, ty: 0, rotate: 0, scale: 1 };

/** Où une pose envoie un point : `origine + t + R·S·(p − origine)`. */
export function applyPose(
  pose: WrapPose,
  origin: { x: number; y: number },
  point: { x: number; y: number },
): { x: number; y: number } {
  const a = (pose.rotate * Math.PI) / 180;
  const dx = (point.x - origin.x) * pose.scale;
  const dy = (point.y - origin.y) * pose.scale;
  return {
    x: origin.x + pose.tx + dx * Math.cos(a) - dy * Math.sin(a),
    y: origin.y + pose.ty + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

/** L'anneau de l'appui : rayon 108, trait de 8, `hold-track` puis `hold-ring`. */
export const RING = { cx: 120, cy: 120, r: 108, width: 8 } as const;
export const RING_LENGTH = 2 * Math.PI * RING.r;

/** Le tremblement de l'appui, de part et d'autre de l'emballage. */
export const TREMBLE = ['M30 96 C22 108 22 124 30 136', 'M210 96 C218 108 218 124 210 136'];

/** L'ombre au sol : son rayon, son centre et son opacité, par emballage et par temps. */
export const GROUND = {
  capsule: { closed: 48, hold: 44, open: 54, cy: 216, openCy: 216, opacity: 0.14 },
  furoshiki: { closed: 62, hold: 58, open: 84, cy: 216, openCy: 222, opacity: 0.14 },
  onigiri: { closed: 66, hold: 56, open: 66, cy: 216, openCy: 216, opacity: 0.14 },
} as const;

/** Le pivot de l'emballage penché pendant l'appui, et son angle. */
export const HOLD_TILT = {
  capsule: { x: 120, y: 206, rotate: -5 },
  furoshiki: { x: 120, y: 208, rotate: -3 },
  onigiri: { x: 120, y: 206, rotate: -4 },
} as const;

/** L'autocollant d'un emballage : son centre, sa pente, et le trou d'une étiquette nouée. */
export type StickerSpot = { cx: number; cy: number; rotate: number; hole?: boolean };

// ─── La capsule de distributeur ───

/** Le dessus pivote autour de la jointure. */
export const DOME_ORIGIN = { x: 120, y: 102 } as const;

/**
 * Dévissé d'un quart de tour (open1, `translate(4 -16) rotate(-18 120 102)`),
 * puis envolé (open2, `translate(186 58) rotate(38) scale(.62)
 * translate(-120 -66)`), ramené au même pivot.
 */
export const DOME_POSES: Readonly<{ open1: WrapPose; open2: WrapPose }> = {
  open1: { tx: 4, ty: -16, rotate: -18, scale: 1 },
  open2: { tx: 52.258, ty: -26.412, rotate: 38, scale: 0.62 },
};

/** Les flèches du dévissage (open1). */
export const UNSCREW_LINES = [
  'M196 56 C210 70 212 90 204 106',
  'M44 56 C30 70 28 90 36 106',
  'M204 106 l-12 -2 l8 -9',
];

/** La vignette qu'on devine sous le dessus, penchée de 7 degrés autour de (120, 80). */
export const HINT_CARD = { x: 95, y: 40, width: 50, height: 70, rx: 6, rotate: -7 } as const;

// ─── Le furoshiki ───

/** Le tissu noué. */
export const CLOTH =
  'M62 112 C62 100 70 94 82 94 L158 94 C170 94 178 100 178 112 L186 188 C187 200 179 208 167 208 L73 208 C61 208 53 200 54 188 Z';
/** Ses deux plis. */
export const CLOTH_FOLDS = ['M120 100 C110 132 90 170 66 198', 'M120 100 C130 132 150 170 174 198'];
/** Le nœud. */
export const KNOT = { cx: 120, cy: 92, r: 14 } as const;
/** Le fil de l'étiquette. */
export const TAG_STRING = 'M128 102 C134 118 140 128 146 136';
/** Le tissu qui s'ouvre par le haut (open1), puis à plat (open2). */
export const CLOTH_OPEN1 = 'M120 86 L196 140 L170 208 L70 208 L44 140 Z';
export const CLOTH_OPEN2 = 'M120 88 L214 152 L120 216 L26 152 Z';
export const CLOTH_OPEN2_HEM = 'M120 102 L194 152 L120 202 L46 152 Z';
/** La vignette qui se montre dans le tissu ouvert, penchée de 4 degrés autour de (120, 120). */
export const CLOTH_CARD = { x: 94, y: 82, width: 52, height: 72, rx: 6, rotate: -4 } as const;
/** Les traits du dénouage (open1) et de la tension de l'appui. */
export const UNTIE_LINES = ['M34 90 L20 82', 'M206 90 L220 82'];
export const PULL_LINES = ['M44 74 L30 68', 'M196 74 L210 68'];

/**
 * Une oreille du nœud : un coin de tissu en pointe, vers la gauche ; celle
 * de droite est la même, retournée autour de son centre.
 */
export function earPath(cx: number, cy: number, rx: number, ry: number): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  return (
    `M${r(cx + rx * 0.55)} ${r(cy + 4)} ` +
    `C${r(cx)} ${r(cy + ry * 0.9)} ${r(cx - rx * 0.8)} ${r(cy + ry * 0.4)} ${r(cx - rx)} ${r(cy - ry * 0.7)} ` +
    `C${r(cx - rx * 0.4)} ${r(cy - ry * 1.1)} ${r(cx + rx * 0.2)} ${r(cy - ry * 0.8)} ${r(cx + rx * 0.55)} ${r(cy - 4)} Z`
  );
}

export type Ear = { cx: number; cy: number; rx: number; ry: number; mirrored: boolean };

/** Les oreilles : nouées, tirées pendant l'appui, tombées à l'ouverture. */
export const EARS: Readonly<Record<'closed' | 'hold' | 'open1', readonly [Ear, Ear]>> = {
  closed: [
    { cx: 102, cy: 82, rx: 30, ry: 20, mirrored: false },
    { cx: 138, cy: 82, rx: 30, ry: 20, mirrored: true },
  ],
  hold: [
    { cx: 96, cy: 80, rx: 34, ry: 18, mirrored: false },
    { cx: 144, cy: 80, rx: 34, ry: 18, mirrored: true },
  ],
  open1: [
    { cx: 64, cy: 118, rx: 34, ry: 16, mirrored: false },
    { cx: 176, cy: 118, rx: 34, ry: 16, mirrored: true },
  ],
};

/** L'étiquette accrochée au nœud, puis tombée avec le tissu. */
export const FUROSHIKI_TAG: Readonly<Record<'closed' | 'open1' | 'open2', StickerSpot>> = {
  closed: { cx: 150, cy: 150, rotate: 7, hole: true },
  open1: { cx: 150, cy: 186, rotate: 4, hole: true },
  open2: { cx: 176, cy: 204, rotate: 10, hole: true },
};

// ─── L'onigiri 1-2-3 ───

/** Le riz. */
export const RICE =
  'M120 58 C138 58 152 76 168 104 C184 132 198 160 194 182 C190 200 172 206 120 206 C68 206 50 200 46 182 C42 160 56 132 72 104 C88 76 102 58 120 58 Z';
/** Ses grains : centre et pente. */
export const GRAINS: readonly (readonly [number, number, number])[] = [
  [96, 100, -30],
  [140, 112, 20],
  [84, 140, 10],
  [150, 146, -20],
  [112, 128, 40],
  [128, 90, -10],
  [70, 170, 0],
  [170, 174, 30],
];
/** La feuille de nori, découpée par le riz. */
export const NORI = { x: 92, y: 150, width: 56, height: 60 } as const;
/** Le film, le riz agrandi de 6 % autour de (120, 132), et ses reflets. */
export const FILM_SCALE = { x: 120, y: 132, scale: 1.06 } as const;
export const FILM_GLINTS = ['M74 128 L92 98', 'M160 124 L168 138'];
/** La languette 1, qui fend le film. */
export const STRIP = { x: 115, y: 50, width: 10, height: 158, rx: 2 } as const;
/** Ce qu'il en reste, tirée en bas (open1). */
export const STRAND = 'M120 206 C124 216 136 222 150 226';
/** L'autocollant, sur le film par-dessus la languette ; il se déchire en deux. */
export const ONIGIRI_STICKER: StickerSpot = { cx: 120, cy: 124, rotate: -4 };
/** L'écart de ses deux moitiés quand le film se fend. */
export const STICKER_SPLIT = 5;

/** Les deux moitiés du film qui partent (open2), chacune autour de son coin. */
export const FILM_HALVES: Readonly<
  Record<'left' | 'right', { origin: { x: number; y: number }; pose: WrapPose }>
> = {
  left: { origin: { x: 60, y: 200 }, pose: { tx: -34, ty: 8, rotate: -12, scale: 1 } },
  right: { origin: { x: 180, y: 200 }, pose: { tx: 34, ty: 8, rotate: 12, scale: 1 } },
};

/** Les languettes 1, 2 et 3 : où elles sont au repos, et où l'ouverture les laisse. */
export const TABS: Readonly<
  Record<'1' | '2' | '3', { from: readonly [number, number]; to: readonly [number, number] }>
> = {
  '1': { from: [120, 48], to: [150, 226] },
  '2': { from: [58, 196], to: [40, 212] },
  '3': { from: [182, 196], to: [200, 212] },
};
/** Une languette : un rond de 11, trait de 3, son chiffre en 13. */
export const TAB = { r: 11, stroke: 3, font: 13 } as const;
/** Les traits du film qui part, à gauche puis à droite. */
export const FILM_LINES = { left: 'M22 132 L8 126', right: 'M218 132 L232 126' } as const;

// ─── La vignette qui sort ───

/** Où se pose son dos dans l'emballage ouvert (open2) : centre, largeur, pente. */
export const CARD_SPOT = {
  capsule: { x: 120, y: 78, width: 64, rotate: -4 },
  furoshiki: { x: 120, y: 150, width: 62, rotate: 0 },
  onigiri: { x: 120, y: 62, width: 62, rotate: 3 },
} as const;

/** Hauteur sur largeur d'une vignette. */
export const CARD_RATIO = 88 / 63;

/** La main qui appuie de « Maintiens pour ouvrir », Phosphor `hand-tap` (MIT), en `bold`. */
export const HAND_TAP =
  'M228,156v36c0,13.85-1.63,26.52-4.58,35.68a12,12,0,1,1-22.84-7.36c2.14-6.65,3.42-17.24,3.42-28.32V156a8,8,0,0,0-16,0v4a12,12,0,0,1-24,0V140a8,8,0,0,0-16,0v12a12,12,0,0,1-24,0V84a8,8,0,0,0-16,0V192a12,12,0,0,1-22.18,6.34l-18.68-30-.21-.34A8,8,0,0,0,53,175.92L78.27,217.8a12,12,0,0,1-20.56,12.39l-25.31-42-.12-.2A32,32,0,0,1,84,150.83V84a32,32,0,0,1,64,0v25a32,32,0,0,1,36.78,17A32,32,0,0,1,228,156ZM56,96A12,12,0,0,0,68,84a48,48,0,0,1,96,0,12,12,0,0,0,24,0A72,72,0,0,0,44,84,12,12,0,0,0,56,96Z';
