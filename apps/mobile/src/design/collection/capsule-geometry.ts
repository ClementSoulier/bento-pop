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

/** Les pictogrammes de l'autocollant, Phosphor (MIT) en `fill`, viewBox 256. */
export const CAPSULE_PICTOS: Readonly<Record<CapsulePicto, string>> = {
  calendar:
    'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,48H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z',
  trophy:
    'M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z',
  star: 'M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z',
  gift: 'M216,72H180.92c.39-.33.79-.65,1.17-1A29.53,29.53,0,0,0,192,49.57,32.62,32.62,0,0,0,158.44,16,29.53,29.53,0,0,0,137,25.91a54.94,54.94,0,0,0-9,14.48,54.94,54.94,0,0,0-9-14.48A29.53,29.53,0,0,0,97.56,16,32.62,32.62,0,0,0,64,49.57,29.53,29.53,0,0,0,73.91,71c.38.33.78.65,1.17,1H40A16,16,0,0,0,24,88v32a16,16,0,0,0,16,16v64a16,16,0,0,0,16,16h60a4,4,0,0,0,4-4V120H40V88h80v32h16V88h80v32H136v92a4,4,0,0,0,4,4h60a16,16,0,0,0,16-16V136a16,16,0,0,0,16-16V88A16,16,0,0,0,216,72ZM84.51,59a13.69,13.69,0,0,1-4.5-10A16.62,16.62,0,0,1,96.59,32h.49a13.69,13.69,0,0,1,10,4.5c8.39,9.48,11.35,25.2,12.39,34.92C109.71,70.39,94,67.43,84.51,59Zm87,0c-9.49,8.4-25.24,11.36-35,12.4C137.7,60.89,141,45.5,149,36.51a13.69,13.69,0,0,1,10-4.5h.49A16.62,16.62,0,0,1,176,49.08,13.69,13.69,0,0,1,171.49,59Z',
};

/** La teinte de la coque et ses trois tons du garde-manger. */
export const tintTones = (tint: CapsuleTint) =>
  ({ light: `${tint}-300`, mid: `${tint}-500`, dark: `${tint}-700` }) as const;
