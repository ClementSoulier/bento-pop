import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  GASOEK_ADVANCES,
  GASOEK_UNITS_PER_EM,
  GASOEK_WIDEST,
  gasoekTextWidth,
} from './gasoek-metrics';

/**
 * La table des largeurs, relue dans le fichier de la police : une police
 * mise à jour sans la table ferait mesurer les titres à côté, sans que rien
 * ne le signale à l'écran.
 */

const FONT_PATH = join(
  __dirname,
  ...['..', '..', '..', '..', '..'],
  'packages/brand/assets/fonts/google/gasoek-one.ttf',
);

type FontMetrics = {
  unitsPerEm: number;
  /** Point de code → avance horizontale, en unités de la grille. */
  advances: Map<number, number>;
  /** Point de code → glyphe. */
  glyphs: Map<number, number>;
  /** Crénage des paires de GPOS, glyphe de gauche → glyphe de droite → écart, en unités. */
  pairs: (left: number, right: number) => number;
};

/**
 * Lecture minimale d'une police TrueType : `head`, `hhea`, `hmtx`, `cmap` format 4,
 * et les paires de `GPOS` (type 2, formats 1 et 2, extensions comprises), où
 * Gasoek One range son crénage : elle n'a pas de table `kern`.
 */
function readFont(path: string): FontMetrics {
  const font = readFileSync(path);
  const u16 = (offset: number) => font.readUInt16BE(offset);
  const i16 = (offset: number) => font.readInt16BE(offset);
  const tables = new Map<string, number>();
  for (let i = 0; i < u16(4); i += 1) {
    const record = 12 + 16 * i;
    tables.set(font.toString('latin1', record, record + 4), font.readUInt32BE(record + 8));
  }
  const table = (tag: string): number => {
    const offset = tables.get(tag);
    assert.ok(offset !== undefined, `table ${tag} absente`);
    return offset;
  };

  const unitsPerEm = u16(table('head') + 18);
  const metricsCount = u16(table('hhea') + 34);
  const advanceOf = (glyph: number) => u16(table('hmtx') + 4 * Math.min(glyph, metricsCount - 1));

  const cmap = table('cmap');
  let unicode: number | undefined;
  for (let i = 0; i < u16(cmap + 2); i += 1) {
    const record = cmap + 4 + 8 * i;
    const subtable = cmap + font.readUInt32BE(record + 4);
    const windowsUnicode = u16(record) === 3 && u16(record + 2) === 1;
    if (windowsUnicode && u16(subtable) === 4) unicode = subtable;
  }
  assert.ok(unicode !== undefined, 'cmap Unicode au format 4 absente');
  const segments = u16(unicode + 6) / 2;
  const ends = unicode + 14;
  const starts = ends + 2 * segments + 2;
  const deltas = starts + 2 * segments;
  const rangeOffsets = deltas + 2 * segments;
  const advances = new Map<number, number>();
  const glyphs = new Map<number, number>();
  for (let s = 0; s < segments; s += 1) {
    const start = u16(starts + 2 * s);
    const end = u16(ends + 2 * s);
    const delta = i16(deltas + 2 * s);
    const rangeOffset = u16(rangeOffsets + 2 * s);
    for (let code = start; code <= end && code !== 0xffff; code += 1) {
      let glyph = code + delta;
      if (rangeOffset !== 0) {
        const indexed = u16(rangeOffsets + 2 * s + rangeOffset + 2 * (code - start));
        glyph = indexed === 0 ? 0 : indexed + delta;
      }
      glyph &= 0xffff;
      if (glyph !== 0) {
        advances.set(code, advanceOf(glyph));
        glyphs.set(code, glyph);
      }
    }
  }

  // Les paires de GPOS : l'écart horizontal (XAdvance) du premier glyphe.
  const coverage = (offset: number): number[] => {
    if (u16(offset) === 1) return Array.from({ length: u16(offset + 2) }, (_, i) => u16(offset + 4 + 2 * i));
    const covered: number[] = [];
    for (let r = 0; r < u16(offset + 2); r += 1) {
      for (let g = u16(offset + 4 + 6 * r); g <= u16(offset + 6 + 6 * r); g += 1) covered.push(g);
    }
    return covered;
  };
  const classes = (offset: number): Map<number, number> => {
    const byGlyph = new Map<number, number>();
    if (u16(offset) === 1) {
      const first = u16(offset + 2);
      for (let i = 0; i < u16(offset + 4); i += 1) byGlyph.set(first + i, u16(offset + 6 + 2 * i));
    } else {
      for (let r = 0; r < u16(offset + 2); r += 1) {
        for (let g = u16(offset + 4 + 6 * r); g <= u16(offset + 6 + 6 * r); g += 1) {
          byGlyph.set(g, u16(offset + 8 + 6 * r));
        }
      }
    }
    return byGlyph;
  };
  const valueSize = (format: number) => 2 * [...(format & 0xff).toString(2)].filter((b) => b === '1').length;
  const xAdvance = (offset: number, format: number) => {
    if (!(format & 4)) return 0;
    return i16(offset + 2 * [format & 1, format & 2].filter(Boolean).length);
  };
  // Les sous-tables de paires, dans l'ordre des recherches : la première qui
  // donne un écart pour la paire l'emporte.
  type PairTable = (left: number, right: number) => number | undefined;
  const tablesOfPairs: PairTable[] = [];
  const gpos = table('GPOS');
  const lookups = gpos + u16(gpos + 8);
  for (let l = 0; l < u16(lookups); l += 1) {
    const lookup = lookups + u16(lookups + 2 + 2 * l);
    for (let s = 0; s < u16(lookup + 4); s += 1) {
      let sub = lookup + u16(lookup + 6 + 2 * s);
      let type = u16(lookup);
      if (type === 9) {
        type = u16(sub + 2);
        sub += font.readUInt32BE(sub + 4);
      }
      if (type !== 2) continue;
      const firsts = new Map(coverage(sub + u16(sub + 2)).map((glyph, index) => [glyph, index]));
      const format1 = u16(sub + 4);
      const size1 = valueSize(format1);
      const size2 = valueSize(u16(sub + 6));
      if (u16(sub) === 1) {
        const at = sub;
        tablesOfPairs.push((left, right) => {
          const index = firsts.get(left);
          if (index === undefined) return undefined;
          const set = at + u16(at + 10 + 2 * index);
          for (let p = 0; p < u16(set); p += 1) {
            const record = set + 2 + p * (2 + size1 + size2);
            if (u16(record) === right) return xAdvance(record + 2, format1);
          }
          return undefined;
        });
      } else {
        const classes1 = classes(sub + u16(sub + 8));
        const classes2 = classes(sub + u16(sub + 10));
        const count2 = u16(sub + 14);
        const at = sub;
        tablesOfPairs.push((left, right) => {
          if (!firsts.has(left)) return undefined;
          const record =
            at + 16 + ((classes1.get(left) ?? 0) * count2 + (classes2.get(right) ?? 0)) * (size1 + size2);
          return xAdvance(record, format1) || undefined;
        });
      }
    }
  }
  const pairs = (left: number, right: number) => {
    for (const pairTable of tablesOfPairs) {
      const value = pairTable(left, right);
      if (value !== undefined) return value;
    }
    return 0;
  };
  return { unitsPerEm, advances, glyphs, pairs };
}

/** Les écritures qu'un titre en capitales peut afficher, cf. `gasoek-metrics.ts`. */
const TITLE_RANGES: [number, number][] = [
  [0x20, 0x7e],
  [0xa1, 0x24f],
  [0x370, 0x3ff],
  [0x400, 0x4ff],
  [0x1e00, 0x1eff],
  [0x2010, 0x205e],
  [0x20a0, 0x20cf],
  [0x2122, 0x2122],
];

/** Un caractère qu'un titre en capitales affiche tel quel : ni minuscule, ni marque, ni contrôle. */
function shownInCapitals(char: string): boolean {
  if (char.toUpperCase() !== char) return false;
  if (/[\p{M}\p{C}]/u.test(char)) return false;
  return char === ' ' || !/\p{Zs}/u.test(char);
}

describe('largeurs de Gasoek One', () => {
  const font = readFont(FONT_PATH);

  it('reprend la grille de la police', () => {
    assert.equal(font.unitsPerEm, GASOEK_UNITS_PER_EM);
  });

  it('donne à chaque caractère la largeur du fichier', () => {
    const wrong = [...GASOEK_ADVANCES].filter(
      ([char, width]) => font.advances.get(char.codePointAt(0) ?? -1) !== width,
    );
    assert.deepEqual(wrong, []);
  });

  it('couvre tout ce qu’un titre en capitales peut afficher dans la police', () => {
    const missing = [...font.advances.keys()]
      .filter((code) => TITLE_RANGES.some(([from, to]) => from <= code && code <= to))
      .map((code) => String.fromCodePoint(code))
      .filter((char) => shownInCapitals(char) && !GASOEK_ADVANCES.has(char));
    assert.deepEqual(missing, []);
  });

  it('prête à un caractère absent la largeur du plus large glyphe de la police', () => {
    assert.equal(GASOEK_WIDEST, Math.max(...font.advances.values()));
    assert.equal(gasoekTextWidth('★', 10, 0), (GASOEK_WIDEST / GASOEK_UNITS_PER_EM) * 10);
  });

  /**
   * Ce qui fait de la mesure sans crénage une majoration : entre deux caractères
   * de titre, la police resserre 1 040 paires et n'en écarte que 74, de 10 unités
   * au plus, 1 % de la taille, sauf trois paires de I accentués, « ÎÏ », « ÏÌ » et
   * « ÍÎ », qui ne se rencontrent pas.
   */
  it('n’écarte presque jamais deux caractères de titre', () => {
    const chars = [...GASOEK_ADVANCES.keys()];
    const values: [string, number][] = [];
    for (const left of chars) {
      for (const right of chars) {
        const value = font.pairs(
          font.glyphs.get(left.codePointAt(0) ?? -1) ?? -1,
          font.glyphs.get(right.codePointAt(0) ?? -1) ?? -1,
        );
        if (value !== 0) values.push([left + right, value]);
      }
    }
    const widening = values.filter(([, value]) => value > 0);
    assert.equal(widening.length, 74);
    assert.equal(values.filter(([, value]) => value < 0).length, 1040);
    assert.deepEqual(
      widening.filter(([pair, value]) => value > 10 && !/^[ÌÍÎÏ]{2}$/u.test(pair)),
      [],
    );
  });
});

describe('gasoekTextWidth', () => {
  it('additionne les glyphes à la taille demandée, et l’espacement pour chaque caractère', () => {
    // S 729, O 774, N 765, sur 1 000 par em.
    assert.equal(gasoekTextWidth('SON', 1000, 0), 729 + 774 + 765);
    assert.equal(gasoekTextWidth('SON', 1000, 1), 729 + 774 + 765 + 3);
  });

  it('compte espaces insécables et traits d’union Unicode comme leurs voisins', () => {
    assert.equal(gasoekTextWidth('A B', 12, 0.5), gasoekTextWidth('A B', 12, 0.5));
    assert.equal(gasoekTextWidth('C‐C', 12, 0.5), gasoekTextWidth('C-C', 12, 0.5));
  });

  /**
   * Mesuré dans Chrome le 1er décembre 2026, crénage compris : « MEGALOVA » en
   * Gasoek One de 12 px, avec une approche de 0,5, occupe 75,78 px.
   */
  it('majore le rendu mesuré', () => {
    assert.ok(gasoekTextWidth('MEGALOVA', 12, 0.5) > 75.78);
  });
});
