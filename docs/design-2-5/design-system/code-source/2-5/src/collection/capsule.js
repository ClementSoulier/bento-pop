// Mon Bento Pop 2.5 · les trois emballages d'une capsule (D14), en SVG, sans dépendance.
// La capsule de distributeur (redessinée : ovale, dessus translucide, jointure qui se dévisse, autocollant),
// le furoshiki et l'onigiri. Un seul geste pour les trois : l'appui maintenu, avec toujours le bouton « Ouvrir ».
// États : closed (au repos), hold (appui en cours, anneau qui se remplit), open1 et open2 (les deux temps de l'ouverture propres à l'emballage).
import { PICTO, esc } from './core.js';

/** D'où vient la capsule (§3) : un mot et un pictogramme sur l'autocollant, une teinte de coque. */
export const ORIGINES = {
  semaine: { label: 'Semaine', long: 'Capsule de la semaine', picto: 'calendar-blank/fill', tint: 'ramune' },
  succes: { label: 'Succès', long: 'Capsule d’un succès', picto: 'trophy/fill', tint: 'wasabi' },
  edition: { label: 'Édition', long: 'Capsule d’une édition', picto: 'star/fill', tint: 'sakura' },
};

/** Les trois emballages, tirés au hasard à chaque ouverture. */
export const EMBALLAGES = {
  capsule: 'capsule de distributeur',
  furoshiki: 'furoshiki',
  onigiri: 'onigiri',
};

const INK = 'var(--nori-900)';
const tv = (t, n) => `var(--${t}-${n})`;
let seq = 0;

function icon(name, x, y, s, color = INK) {
  return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 256 256" style="fill:${color}">${PICTO[name] || ''}</svg>`;
}

/** L'autocollant de provenance : un pictogramme et un mot. */
function sticker(origin, cx, cy, rot = -6, hole = false) {
  const O = ORIGINES[origin] || ORIGINES.semaine;
  const w = 94, h = 30;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">`
    + `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" style="fill:var(--rice-0);stroke:${INK};stroke-width:3"/>`
    + (hole ? `<circle cx="${-w / 2 + 7}" cy="0" r="2.6" style="fill:${INK}"/>` : '')
    + icon(O.picto, -w / 2 + (hole ? 14 : 10), -8, 16)
    + `<text x="${-w / 2 + (hole ? 35 : 31)}" y="4.6" style="font:600 12px/1 var(--font-heading);letter-spacing:.06em;fill:${INK}">${esc(O.label.toUpperCase())}</text>`
    + '</g>';
}

function ring(p, r = 108) {
  const L = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number(p) || 0));
  return `<circle cx="120" cy="120" r="${r}" style="fill:none;stroke:var(--hold-track);stroke-width:8"/>`
    + (v > 0 ? `<circle cx="120" cy="120" r="${r}" transform="rotate(-90 120 120)" stroke-dasharray="${(L * v).toFixed(1)} ${L.toFixed(1)}" style="fill:none;stroke:var(--hold-ring);stroke-width:8;stroke-linecap:round"/>` : '');
}

const ground = (rx = 48, cy = 216, op = 0.14) => `<ellipse cx="120" cy="${cy}" rx="${rx}" ry="6" style="fill:${INK};fill-opacity:${op}"/>`;
const line = (d, w = 5, extra = '') => `<path d="${d}" style="fill:none;stroke:${INK};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round${extra}"/>`;
const tremble = () => line('M30 96 C22 108 22 124 30 136') + line('M210 96 C218 108 218 124 210 136');

function dots(id, color, size = 7, r = 1.3, op = 1) {
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" style="fill:${color};fill-opacity:${op}"/></pattern>`;
}

/* ---------- La capsule de distributeur, redessinée ---------- */
const DOME = 'M64 104 C64 50 88 24 120 24 C152 24 176 50 176 104 Z';
const SHELL = 'M64 114 C64 174 88 208 120 208 C152 208 176 174 176 114 Z';

function capsuleParts(o, uid) {
  const T = ORIGINES[o.origin].tint;
  const card = `<g transform="rotate(-7 120 80)"><rect x="95" y="40" width="50" height="70" rx="6" style="fill:var(--yolk-500);stroke:${INK};stroke-width:3"/>`
    + `<rect x="95" y="40" width="50" height="70" rx="6" style="fill:url(#d${uid})"/>`
    + `<circle cx="120" cy="66" r="11" style="fill:${INK}"/><circle cx="120" cy="66" r="4.5" style="fill:var(--yolk-300)"/></g>`;
  const ridges = Array.from({ length: 8 }, (_, i) => `<path d="M${72 + i * 13.5} 103 l5 10" style="stroke:${tv(T, 700)};stroke-width:2.5;stroke-linecap:round;opacity:.75"/>`).join('');
  const collar = `<rect x="60" y="100" width="120" height="16" rx="6" style="fill:${tv(T, 500)};stroke:${INK};stroke-width:4"/>${ridges}`;
  const shell = `<path d="${SHELL}" style="fill:${tv(T, 300)};stroke:${INK};stroke-width:4;stroke-linejoin:round"/>`
    + `<path d="M74 152 C80 184 100 202 120 203" style="fill:none;stroke:${tv(T, 500)};stroke-width:9;stroke-linecap:round;opacity:.55"/>`
    + `<path d="M79 128 C79 148 84 164 93 176" style="fill:none;stroke:var(--rice-0);stroke-width:6;stroke-linecap:round;opacity:.6"/>`
    + sticker(o.origin, 120, 160, -6);
  const dome = `<path d="${DOME}" style="fill:var(--rice-0);fill-opacity:.42;stroke:none"/>`
    + `<path d="${DOME}" style="fill:${tv(T, 300)};fill-opacity:.22;stroke:${INK};stroke-width:4;stroke-linejoin:round"/>`
    + `<path d="M76 98 C76 66 88 44 106 34" style="fill:none;stroke:${tv(T, 500)};stroke-width:3;stroke-linecap:round;opacity:.5"/>`
    + `<ellipse cx="91" cy="58" rx="8" ry="18" transform="rotate(-30 91 58)" style="fill:var(--rice-0);opacity:.92"/>`
    + `<circle cx="105" cy="38" r="4" style="fill:var(--rice-0);opacity:.92"/>`;
  return { card, collar, shell, dome };
}

function capsuleSVG(o, uid) {
  const P = capsuleParts(o, uid);
  const defs = dots(`d${uid}`, 'var(--yolk-300)', 7, 1.4);
  if (o.state === 'open1') {
    return `<defs>${defs}</defs>${ground()}${P.card}${P.shell}${P.collar}`
      + `<g transform="translate(4 -16) rotate(-18 120 102)">${P.dome}</g>`
      + line('M196 56 C210 70 212 90 204 106') + line('M44 56 C30 70 28 90 36 106')
      + `<path d="M204 106 l-12 -2 l8 -9" style="fill:none;stroke:${INK};stroke-width:5;stroke-linecap:round;stroke-linejoin:round"/>`;
  }
  if (o.state === 'open2') {
    return `<defs>${defs}</defs>${ground(54)}${P.shell}${P.collar}`
      + `<g transform="translate(186 58) rotate(38) scale(.62) translate(-120 -66)">${P.dome}</g>`
      + line('M36 70 L52 82') + line('M24 112 L44 112') + line('M60 34 L68 52');
  }
  const body = `${P.card}${P.shell}${P.collar}${P.dome}`;
  if (o.state === 'hold') return `<defs>${defs}</defs>${ring(o.progress)}${ground(44)}<g transform="rotate(-5 120 206)">${body}</g>${tremble()}`;
  return `<defs>${defs}</defs>${ground()}${body}`;
}

/* ---------- Le furoshiki ---------- */
const CLOTH = 'M62 112 C62 100 70 94 82 94 L158 94 C170 94 178 100 178 112 L186 188 C187 200 179 208 167 208 L73 208 C61 208 53 200 54 188 Z';

function furoshikiSVG(o, uid) {
  const T = ORIGINES[o.origin].tint;
  const defs = dots(`f${uid}`, 'var(--rice-0)', 12, 2.3, 0.85);
  const fill = (d, extra = '') => `<path d="${d}" style="fill:${tv(T, 300)};stroke:${INK};stroke-width:4;stroke-linejoin:round"${extra}/><path d="${d}" style="fill:url(#f${uid})"${extra}/>`;
  // Une oreille du nœud : un coin de tissu en pointe, orienté par rot (0 = vers la gauche).
  const ear = (cx, cy, rx, ry, rot) => {
    const d = `M${cx + rx * 0.55} ${cy + 4} C${cx} ${cy + ry * 0.9} ${cx - rx * 0.8} ${cy + ry * 0.4} ${cx - rx} ${cy - ry * 0.7} C${cx - rx * 0.4} ${cy - ry * 1.1} ${cx + rx * 0.2} ${cy - ry * 0.8} ${cx + rx * 0.55} ${cy - 4} Z`;
    const tf = rot > 0 ? `translate(${2 * cx} 0) scale(-1 1)` : '';
    return `<g transform="${tf}"><path d="${d}" style="fill:${tv(T, 300)};stroke:${INK};stroke-width:4;stroke-linejoin:round"/><path d="${d}" style="fill:url(#f${uid})"/></g>`;
  };
  const folds = `<path d="M120 100 C110 132 90 170 66 198" style="fill:none;stroke:${INK};stroke-opacity:.22;stroke-width:3;stroke-linecap:round"/>`
    + `<path d="M120 100 C130 132 150 170 174 198" style="fill:none;stroke:${INK};stroke-opacity:.22;stroke-width:3;stroke-linecap:round"/>`;
  const knot = `<circle cx="120" cy="92" r="14" style="fill:${tv(T, 500)};stroke:${INK};stroke-width:4"/>`;
  const tag = `<path d="M128 102 C134 118 140 128 146 136" style="fill:none;stroke:${INK};stroke-width:2.5"/>` + sticker(o.origin, 150, 150, 7, true);
  if (o.state === 'open1') {
    return `<defs>${defs}</defs>${ground(70)}`
      + fill('M120 86 L196 140 L170 208 L70 208 L44 140 Z')
      + `<g transform="rotate(-4 120 120)"><rect x="94" y="82" width="52" height="72" rx="6" style="fill:var(--yolk-500);stroke:${INK};stroke-width:3"/></g>`
      + ear(64, 118, 34, 16, -1) + ear(176, 118, 34, 16, 1)
      + line('M34 90 L20 82') + line('M206 90 L220 82') + sticker(o.origin, 150, 186, 4, true);
  }
  if (o.state === 'open2') {
    return `<defs>${defs}</defs>${ground(84, 222, 0.12)}`
      + fill('M120 88 L214 152 L120 216 L26 152 Z')
      + `<path d="M120 102 L194 152 L120 202 L46 152 Z" style="fill:none;stroke:${INK};stroke-opacity:.22;stroke-width:3"/>`
      + sticker(o.origin, 176, 204, 10, true);
  }
  const body = fill(CLOTH) + folds + (o.state === 'hold' ? ear(96, 80, 34, 18, -1) + ear(144, 80, 34, 18, 1) : ear(102, 82, 30, 20, -1) + ear(138, 82, 30, 20, 1)) + knot + tag;
  if (o.state === 'hold') {
    return `<defs>${defs}</defs>${ring(o.progress)}${ground(58)}<g transform="rotate(-3 120 208)">${body}</g>`
      + line('M44 74 L30 68') + line('M196 74 L210 68');
  }
  return `<defs>${defs}</defs>${ground(62)}${body}`;
}

/* ---------- L'onigiri 1-2-3 ---------- */
const RICE = 'M120 58 C138 58 152 76 168 104 C184 132 198 160 194 182 C190 200 172 206 120 206 C68 206 50 200 46 182 C42 160 56 132 72 104 C88 76 102 58 120 58 Z';

function onigiriSVG(o, uid) {
  const T = ORIGINES[o.origin].tint;
  const grains = [[96, 100, -30], [140, 112, 20], [84, 140, 10], [150, 146, -20], [112, 128, 40], [128, 90, -10], [70, 170, 0], [170, 174, 30]]
    .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.6" transform="rotate(${r} ${x} ${y})" style="fill:var(--rice-300)"/>`).join('');
  const rice = `<clipPath id="o${uid}"><path d="${RICE}"/></clipPath><path d="${RICE}" style="fill:var(--rice-0);stroke:${INK};stroke-width:4;stroke-linejoin:round"/>${grains}`
    + `<g clip-path="url(#o${uid})"><rect x="92" y="150" width="56" height="60" style="fill:var(--nori-900)"/></g>`;
  const tab = (x, y, n) => `<circle cx="${x}" cy="${y}" r="11" style="fill:var(--rice-0);stroke:${INK};stroke-width:3"/>`
    + `<text x="${x}" y="${y + 4.5}" text-anchor="middle" style="font:600 13px/1 var(--font-heading);fill:${INK}">${n}</text>`;
  const film = (tf = '', clip = '') => `<g transform="${tf}"${clip}><path d="${RICE}" transform="translate(120 132) scale(1.06) translate(-120 -132)" style="fill:var(--rice-0);fill-opacity:.32;stroke:${INK};stroke-opacity:.5;stroke-width:3"/>`
    + `<path d="M74 128 L92 98" style="stroke:var(--rice-0);stroke-width:5;stroke-linecap:round;opacity:.85"/><path d="M160 124 L168 138" style="stroke:var(--rice-0);stroke-width:5;stroke-linecap:round;opacity:.85"/></g>`;
  const strip = `<rect x="115" y="50" width="10" height="158" rx="2" style="fill:var(--ume-500);stroke:${INK};stroke-width:2"/>`;
  if (o.state === 'open1') {
    return `<defs></defs>${ground(66)}${rice}${film()}`
      + `<path d="M120 206 C124 216 136 222 150 226" style="fill:none;stroke:var(--ume-500);stroke-width:10;stroke-linecap:round"/>`
      + `<path d="M120 206 C124 216 136 222 150 226" style="fill:none;stroke:${INK};stroke-width:2;stroke-dasharray:0"/>`
      + `<g transform="translate(-5 0)"><g clip-path="url(#ol${uid})">${sticker(o.origin, 120, 124, -4)}</g></g>`
      + `<g transform="translate(5 0)"><g clip-path="url(#or${uid})">${sticker(o.origin, 120, 124, -4)}</g></g>`
      + `<clipPath id="ol${uid}"><rect x="0" y="0" width="120" height="240"/></clipPath><clipPath id="or${uid}"><rect x="120" y="0" width="120" height="240"/></clipPath>`
      + tab(150, 226, '1') + tab(58, 196, '2') + tab(182, 196, '3');
  }
  if (o.state === 'open2') {
    return `<defs><clipPath id="ol${uid}"><rect x="0" y="0" width="120" height="240"/></clipPath><clipPath id="or${uid}"><rect x="120" y="0" width="120" height="240"/></clipPath></defs>`
      + `${ground(66)}${rice}`
      + `<g transform="translate(-34 8) rotate(-12 60 200)"><g clip-path="url(#ol${uid})">${film()}</g></g>`
      + `<g transform="translate(34 8) rotate(12 180 200)"><g clip-path="url(#or${uid})">${film()}</g></g>`
      + tab(40, 212, '2') + tab(200, 212, '3') + line('M22 132 L8 126') + line('M218 132 L232 126');
  }
  const body = rice + film() + strip + sticker(o.origin, 120, 124, -4) + tab(120, 48, '1') + tab(58, 196, '2') + tab(182, 196, '3');
  if (o.state === 'hold') return `<defs></defs>${ring(o.progress)}${ground(56)}<g transform="rotate(-4 120 206)">${body}</g>${tremble()}`;
  return `<defs></defs>${ground(66)}${body}`;
}

/**
 * Un emballage en SVG (viewBox 240 × 240).
 * o : { wrap: 'capsule'|'furoshiki'|'onigiri', state: 'closed'|'hold'|'open1'|'open2', origin: 'semaine'|'succes'|'edition', progress (0 à 1), size }
 */
export function wrapSVG(o = {}) {
  const opt = {
    wrap: EMBALLAGES[o.wrap] ? o.wrap : 'capsule',
    state: ['closed', 'hold', 'open1', 'open2'].includes(o.state) ? o.state : 'closed',
    origin: ORIGINES[o.origin] ? o.origin : 'semaine',
    progress: o.progress,
  };
  const uid = `${opt.wrap[0]}${++seq}`;
  const inner = opt.wrap === 'furoshiki' ? furoshikiSVG(opt, uid) : opt.wrap === 'onigiri' ? onigiriSVG(opt, uid) : capsuleSVG(opt, uid);
  const sz = o.size ? ` width="${o.size}" height="${o.size}"` : '';
  return `<svg class="mbp-wrap" viewBox="0 0 240 240"${sz} aria-hidden="true" focusable="false">${inner}</svg>`;
}

/** Où se pose la vignette (son dos) quand l'emballage s'ouvre (état open2) : centre et largeur, en unités du viewBox. */
export const CARD_SPOT = {
  capsule: { x: 120, y: 78, w: 64, rot: -4 },
  furoshiki: { x: 120, y: 150, w: 62, rot: 0 },
  onigiri: { x: 120, y: 62, w: 62, rot: 3 },
};
