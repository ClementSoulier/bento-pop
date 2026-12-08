/**
 * Les deux bustes abstraits de la page « Collection » du catalogue de dev
 * (chantier 43, lot 4) : `assets/dev/buste-*.png`, transparents, au format
 * de la photo détourée d'une vignette (50 × 54).
 *
 * Le dessin et les couleurs sont ceux des maquettes du design
 * (`code-source/2-5/src/collection/core.js`, `ART` ; `43-collection.css`,
 * `.mbp-vg__bust`) : une tête ronde sur des épaules, jamais une vraie photo.
 * Le buste y fait 40 × 48 u, posé en bas de la case de 50 × 54 u.
 *
 * Relancer : `pnpm exec tsx scripts/dev-vignette-busts.ts` depuis apps/mobile.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = join(__dirname, '..', 'assets', 'dev');

/** 10 pixels par u : la case de 50 × 54 u. */
const W = 500;
const H = 540;

type Art = {
  base: [string, string];
  angle: number;
  spots: { x: number; y: number; r: number; color: string; stop: number }[];
};

/** Trois fonds de `ART`, en dégradés SVG. */
const ARTS: Record<'studio' | 'dusk' | 'neon', Art> = {
  studio: {
    base: ['#5b4a3f', '#141016'],
    angle: 170,
    spots: [
      { x: 0.4, y: 0.4, r: 0.52, color: '#f0c9a0', stop: 0.6 },
      { x: 0.8, y: 0.8, r: 0.6, color: '#3a2f5c', stop: 0.65 },
    ],
  },
  dusk: {
    base: ['#3b2346', '#120c18'],
    angle: 160,
    spots: [
      { x: 0.28, y: 0.3, r: 0.65, color: '#f6b26b', stop: 0.6 },
      { x: 0.78, y: 0.62, r: 0.57, color: '#8e4a9e', stop: 0.62 },
    ],
  },
  neon: {
    base: ['#23123f', '#08050f'],
    angle: 180,
    spots: [
      { x: 0.7, y: 0.3, r: 0.47, color: '#ff5fa2', stop: 0.55 },
      { x: 0.25, y: 0.7, r: 0.55, color: '#3c7bff', stop: 0.6 },
    ],
  },
};

/** Les dégradés d'un fond et les calques qui le peignent sur une forme. */
function paint(id: string, art: Art, shape: string): { defs: string; layers: string } {
  // L'angle CSS (0° vers le haut) en vecteur de la boîte.
  const a = ((art.angle - 90) * Math.PI) / 180;
  const dx = Math.cos(a) / 2;
  const dy = Math.sin(a) / 2;
  let defs = `<linearGradient id="${id}-base" x1="${0.5 - dx}" y1="${0.5 - dy}" x2="${0.5 + dx}" y2="${0.5 + dy}">`;
  defs += `<stop offset="0" stop-color="${art.base[0]}"/><stop offset="1" stop-color="${art.base[1]}"/></linearGradient>`;
  let layers = shape.replace('FILL', `url(#${id}-base)`);
  art.spots.forEach((spot, i) => {
    defs += `<radialGradient id="${id}-${i}" cx="${spot.x}" cy="${spot.y}" r="${spot.r}">`;
    defs += `<stop offset="0" stop-color="${spot.color}"/><stop offset="${spot.stop}" stop-color="${spot.color}" stop-opacity="0"/></radialGradient>`;
    layers += shape.replace('FILL', `url(#${id}-${i})`);
  });
  return { defs, layers };
}

function bust(head: Art, body: Art): string {
  // La boîte du buste : 40 × 48 u, centrée, posée en bas.
  const bx = 50;
  const by = 60;
  const bw = 400;
  const bh = 480;
  const headShape = `<ellipse cx="${bx + bw / 2}" cy="${by + 0.03 * bh + 0.21 * bh}" rx="${0.25 * bw}" ry="${0.21 * bh}" fill="FILL"/>`;
  const top = by + bh * (1.04 - 0.56);
  const bottom = by + bh * 1.04;
  const h = bottom - top;
  const ry = 0.74 * h;
  const rb = 0.06 * h;
  const rbx = 0.08 * bw;
  const bodyShape =
    `<path d="M${bx},${top + ry} A${bw / 2},${ry} 0 0 1 ${bx + bw / 2},${top} A${bw / 2},${ry} 0 0 1 ${bx + bw},${top + ry} ` +
    `L${bx + bw},${bottom - rb} A${rbx},${rb} 0 0 1 ${bx + bw - rbx},${bottom} L${bx + rbx},${bottom} A${rbx},${rb} 0 0 1 ${bx},${bottom - rb} Z" fill="FILL"/>`;
  const b = paint('b', body, bodyShape);
  const t = paint('h', head, headShape);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${b.defs}${t.defs}</defs>${b.layers}${t.layers}</svg>`;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const files: [string, string][] = [
    ['buste-bande.png', bust(ARTS.studio, ARTS.dusk)],
    ['buste-invite.png', bust(ARTS.studio, ARTS.neon)],
  ];
  for (const [name, svg] of files) {
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(OUT, name));
    console.log(`assets/dev/${name}`);
  }
}

void main();
