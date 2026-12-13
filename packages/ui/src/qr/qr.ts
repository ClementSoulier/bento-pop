/**
 * Un QR code, dessiné par nous. Chantier 46 (§5 de
 * `docs/UX-46-EVENEMENTS.md`) : le même pour l'écran du stand et pour les
 * cartes imprimées, sans dépendance ni service en ligne.
 *
 * Ce qu'il faut et rien de plus : mode octet, correction M (un module sur
 * sept peut manquer), versions 1 à 6, soit 106 octets. Le lien d'une carte,
 * `https://bento-pop.com/vignette/` et 8 signes, tient en version 3 (29 × 29
 * modules) ; celui du stand, et ses 12 signes, en version 4 (33 × 33).
 *
 * La norme est ISO/IEC 18004. Les essais relisent ses valeurs connues, et le
 * décodeur du Mac a lu ce que ce fichier dessine
 * (`apps/landing/src/lib/stand/qr.test.ts`).
 */

/** Par version, à la correction M : octets de données, octets de correction par bloc, blocs. */
const VERSIONS = [
  { data: 16, ec: 10, blocks: 1 },
  { data: 28, ec: 16, blocks: 1 },
  { data: 44, ec: 26, blocks: 1 },
  { data: 64, ec: 18, blocks: 2 },
  { data: 86, ec: 24, blocks: 2 },
  { data: 108, ec: 16, blocks: 4 },
] as const;

/** Ce que tient la plus grande version, en octets. */
export const QR_MAX_BYTES = 106;

// ─── La correction d'erreurs : Reed-Solomon sur GF(256) ──────────────────

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i += 1) {
  EXP[i] = x;
  EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const times = (a: number, b: number): number =>
  a === 0 || b === 0 ? 0 : (EXP[(LOG[a] ?? 0) + (LOG[b] ?? 0)] ?? 0);

/** Le polynôme générateur de `n` octets de correction, sans son premier 1. */
function generator(n: number): number[] {
  let poly = [1];
  for (let i = 0; i < n; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    poly.forEach((c, j) => {
      next[j] = (next[j] ?? 0) ^ c;
      next[j + 1] = (next[j + 1] ?? 0) ^ times(c, EXP[i] ?? 0);
    });
    poly = next;
  }
  return poly.slice(1);
}

/** Les octets de correction d'un bloc. */
export function errorCorrection(data: readonly number[], count: number): number[] {
  const gen = generator(count);
  const rest = new Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ (rest.shift() ?? 0);
    rest.push(0);
    gen.forEach((g, i) => {
      rest[i] = (rest[i] ?? 0) ^ times(g, factor);
    });
  }
  return rest;
}

// ─── Les données ─────────────────────────────────────────────────────────

function codewords(bytes: Uint8Array, version: number): number[] {
  const spec = VERSIONS[version - 1];
  if (!spec) throw new RangeError('QR : version inconnue');
  const bits: number[] = [];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
  };
  put(0b0100, 4);
  put(bytes.length, 8);
  bytes.forEach((b) => put(b, 8));
  // Le terminateur, puis le bourrage : 0xEC et 0x11 en alternance.
  put(0, Math.min(4, spec.data * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((n, b) => (n << 1) | b, 0));
  }
  for (let pad = 0xec; data.length < spec.data; pad ^= 0xec ^ 0x11) data.push(pad);

  // Des blocs égaux à ces versions, entrelacés octet par octet.
  const size = spec.data / spec.blocks;
  const blocks = Array.from({ length: spec.blocks }, (_, i) =>
    data.slice(i * size, (i + 1) * size),
  );
  const fixes = blocks.map((b) => errorCorrection(b, spec.ec));
  const out: number[] = [];
  for (let i = 0; i < size; i += 1) blocks.forEach((b) => out.push(b[i] ?? 0));
  for (let i = 0; i < spec.ec; i += 1) fixes.forEach((b) => out.push(b[i] ?? 0));
  return out;
}

// ─── Le dessin ───────────────────────────────────────────────────────────

const MASKS: readonly ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** Les 15 bits de format : correction M (00), le masque, leur code BCH. */
export function formatBits(mask: number): number {
  let rest = mask << 10;
  for (let i = 14; i >= 10; i -= 1) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
  return ((mask << 10) | rest) ^ 0x5412;
}

type Grid = boolean[][];

const emptyGrid = (size: number): Grid =>
  Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

/** Ce qui guide l'appareil photo : les trois yeux, le petit carré, les pointillés. */
function guides(version: number): { dark: Grid; fixed: Grid } {
  const size = 17 + 4 * version;
  const dark = emptyGrid(size);
  const fixed = emptyGrid(size);
  const set = (r: number, c: number, on: boolean) => {
    const row = dark[r];
    const taken = fixed[r];
    if (!row || !taken || c < 0 || c >= size) return;
    row[c] = on;
    taken[c] = true;
  };
  for (const [r0, c0] of [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ] as const) {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(r0 + r, c0 + c, ring !== 2 && ring !== 4);
      }
    }
  }
  if (version > 1) {
    const at = size - 7;
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        set(at + r, at + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
      }
    }
  }
  for (let i = 8; i < size - 8; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // La place du format, et le module toujours noir.
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      set(8, i, false);
      set(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    set(8, size - 1 - i, false);
    set(size - 1 - i, 8, false);
  }
  set(size - 8, 8, true);
  return { dark, fixed };
}

function writeFormat(dark: Grid, mask: number): void {
  const size = dark.length;
  const bits = formatBits(mask);
  const put = (r: number, c: number, i: number) => {
    const row = dark[r];
    if (row) row[c] = ((bits >> i) & 1) === 1;
  };
  for (let i = 0; i < 15; i += 1) {
    // Autour de l'œil du haut à gauche.
    if (i < 6) put(i, 8, i);
    else if (i < 8) put(i + 1, 8, i);
    else if (i === 8) put(8, 7, i);
    else put(8, 14 - i, i);
    // Et sa copie, partagée entre les deux autres yeux.
    if (i < 8) put(8, size - 1 - i, i);
    else put(size - 15 + i, 8, i);
  }
}

/** La note d'un masque (§7.8.3 de la norme) : la plus basse se lit le mieux. */
export function maskPenalty(dark: readonly (readonly boolean[])[]): number {
  const size = dark.length;
  const at = (r: number, c: number) => dark[r]?.[c] === true;
  let score = 0;
  for (const read of [at, (r: number, c: number) => at(c, r)]) {
    for (let r = 0; r < size; r += 1) {
      let run = 1;
      for (let c = 1; c <= size; c += 1) {
        if (c < size && read(r, c) === read(r, c - 1)) run += 1;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      for (let c = 0; c + 11 <= size; c += 1) {
        const line = Array.from({ length: 11 }, (_, i) => (read(r, c + i) ? '1' : '0')).join('');
        if (line === '10111010000' || line === '00001011101') score += 40;
      }
    }
  }
  let on = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (at(r, c)) on += 1;
      if (
        r + 1 < size &&
        c + 1 < size &&
        at(r, c) === at(r, c + 1) &&
        at(r, c) === at(r + 1, c) &&
        at(r, c) === at(r + 1, c + 1)
      ) {
        score += 3;
      }
    }
  }
  return score + 10 * Math.floor(Math.abs((on * 100) / (size * size) - 50) / 5);
}

/** Le texte en modules, `true` pour un noir, sans la zone de silence. */
export function qrModules(text: string): Grid {
  const bytes = new TextEncoder().encode(text);
  const version = VERSIONS.findIndex((v) => bytes.length <= v.data - 2) + 1;
  if (version === 0) throw new RangeError(`QR : ${bytes.length} octets, ${QR_MAX_BYTES} au plus`);
  const { dark: base, fixed } = guides(version);
  const size = base.length;

  // Les bits montent et descendent par colonnes de deux, de droite à gauche,
  // en sautant la ligne de pointillés.
  const path: [number, number][] = [];
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right -= 1;
    for (let i = 0; i < size; i += 1) {
      const r = up ? size - 1 - i : i;
      for (const c of [right, right - 1]) if (!fixed[r]?.[c]) path.push([r, c]);
    }
  }
  const bits = codewords(bytes, version).flatMap((b) =>
    Array.from({ length: 8 }, (_, i) => ((b >> (7 - i)) & 1) === 1),
  );

  let best: { grid: Grid; score: number } | null = null;
  MASKS.forEach((mask, m) => {
    const grid = base.map((row) => [...row]);
    path.forEach(([r, c], i) => {
      const row = grid[r];
      if (row) row[c] = (bits[i] ?? false) !== mask(r, c);
    });
    writeFormat(grid, m);
    const score = maskPenalty(grid);
    if (!best || score < best.score) best = { grid, score };
  });
  return (best as { grid: Grid; score: number } | null)?.grid ?? base;
}

/**
 * Le QR en un seul tracé SVG, un module valant 1, à poser dans une
 * `viewBox="0 0 n n"`. Les modules voisins d'une ligne ne font qu'un
 * rectangle : aucun filet blanc entre eux, à l'écran comme à l'impression.
 */
export function qrPath(text: string): { size: number; d: string } {
  const grid = qrModules(text);
  let d = '';
  grid.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      if (!row[c]) continue;
      let end = c;
      while (row[end + 1]) end += 1;
      d += `M${c} ${r}h${end - c + 1}v1H${c}z`;
      c = end;
    }
  });
  return { size: grid.length, d };
}
