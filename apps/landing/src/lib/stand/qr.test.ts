import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  QR_MAX_BYTES,
  errorCorrection,
  formatBits,
  maskPenalty,
  qrModules,
  qrPath,
} from '@bento-pop/ui/qr';

/**
 * Notre QR (`packages/ui/src/qr`), chantier 46. Le 12 décembre 2026, le
 * décodeur de macOS (Vision) a relu à l'identique 29 textes dessinés par ce
 * code, des versions 1 à 6, dont 12 liens de carte et 12 du stand. Ces essais
 * tiennent ses valeurs : les exemples publiés de la norme, et une relecture
 * complète par un décodeur écrit ici, sans rien partager avec l'encodeur.
 */

const CARD = 'https://bento-pop.com/vignette/K7MX2QPA';
const STAND = 'https://bento-pop.com/vignette/YDBLKGUVM536';

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** Ce qui n'est pas une donnée : yeux, petit carré, pointillés, format. */
function isGuide(size: number, r: number, c: number): boolean {
  if (r === 6 || c === 6) return true;
  if ((r < 9 && c < 9) || (r < 9 && c >= size - 8) || (r >= size - 8 && c < 9)) return true;
  return size > 21 && r >= size - 9 && r <= size - 5 && c >= size - 9 && c <= size - 5;
}

/** Relit un QR d'un seul bloc de données (versions 1 à 3), sans corriger d'erreur. */
function decode(grid: boolean[][]): { text: string; mask: number } {
  const size = grid.length;
  let format = 0;
  for (let i = 0; i < 8; i += 1) format |= (grid[8]?.[size - 1 - i] ? 1 : 0) << i;
  for (let i = 8; i < 15; i += 1) format |= (grid[size - 15 + i]?.[8] ? 1 : 0) << i;
  const mask = ((format ^ 0x5412) >> 10) & 7;
  assert.equal((format ^ 0x5412) >> 13, 0, 'correction M');
  const bits: number[] = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let i = 0; i < size; i += 1) {
      const r = up ? size - 1 - i : i;
      for (const c of [right, right - 1]) {
        if (!isGuide(size, r, c)) bits.push(grid[r]?.[c] !== MASKS[mask]?.(r, c) ? 1 : 0);
      }
    }
    up = !up;
  }
  const read = (at: number, length: number) =>
    bits.slice(at, at + length).reduce((n, b) => n * 2 + b, 0);
  assert.equal(read(0, 4), 4, 'mode octet');
  const length = read(4, 8);
  const bytes = Uint8Array.from({ length }, (_, i) => read(12 + 8 * i, 8));
  return { text: new TextDecoder().decode(bytes), mask };
}

describe('notre QR', () => {
  it('calcule la correction de l’exemple de la norme', () => {
    // « HELLO WORLD », version 1, correction M : 10 octets de correction.
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    assert.deepEqual(errorCorrection(data, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('écrit les huit formats de la correction M', () => {
    assert.deepEqual(
      Array.from({ length: 8 }, (_, m) => formatBits(m).toString(2).padStart(15, '0')),
      [
        '101010000010010',
        '101000100100101',
        '101111001111100',
        '101101101001011',
        '100010111111001',
        '100000011001110',
        '100111110010111',
        '100101010100000',
      ],
    );
  });

  it('prend la plus petite version : 29 modules pour une carte, 33 pour le stand', () => {
    assert.equal(qrModules(CARD).length, 29);
    assert.equal(qrModules(STAND).length, 33);
    assert.equal(qrModules('A').length, 21);
    assert.equal(qrModules('x'.repeat(QR_MAX_BYTES)).length, 41);
    assert.throws(() => qrModules('x'.repeat(QR_MAX_BYTES + 1)), RangeError);
  });

  it('se relit, accents compris', () => {
    for (const text of ['A', 'BENTO', CARD, 'Crème brûlée, « Popy »']) {
      assert.equal(decode(qrModules(text)).text, text);
    }
  });

  it('garde le masque qui se lit le mieux', () => {
    const grid = qrModules(CARD);
    const { mask } = decode(grid);
    const kept = maskPenalty(grid);
    MASKS.forEach((other, m) => {
      if (m === mask) return;
      const swapped = grid.map((row, r) =>
        row.map((on, c) =>
          isGuide(grid.length, r, c) ? on : on !== (MASKS[mask]?.(r, c) !== other(r, c)),
        ),
      );
      // Le format diffère d'un masque à l'autre : quelques points d'écart, pas plus.
      assert.ok(kept <= maskPenalty(swapped) + 60, `masque ${m}`);
    });
  });

  it('se trace sans trou entre deux modules voisins', () => {
    const { size, d } = qrPath(CARD);
    assert.equal(size, 29);
    assert.ok(d.startsWith('M0 0h7v1H0z'), 'le haut du premier œil, d’un seul trait');
    const area = [...d.matchAll(/h(\d+)v1/g)].reduce((n, m) => n + Number(m[1]), 0);
    assert.equal(area, qrModules(CARD).flat().filter(Boolean).length);
  });
});
