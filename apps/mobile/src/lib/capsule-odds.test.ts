import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  CAPSULE_ODDS,
  CAPSULE_RARITIES,
  CAPSULE_REPORT,
  capsuleShares,
  capsulesOutOf,
  vignetteCapsuleChance,
} from '@bento-pop/supabase-mobile/bento';

/**
 * Les chances des capsules, chantier 44 (D22 de `docs/UX-44-CAPSULES.md`) :
 * écrites deux fois, dans la migration (`capsule_odds()`, `capsule_draw()`)
 * et dans `bento.ts`, que l'app et le back-office lisent. Ce test relit le
 * SQL : une chance ou un report changé d'un côté seulement le fait tomber.
 * Le tirage lui-même est contrôlé sur la base par `check-capsules.mjs`.
 */

const MIGRATION = join(
  __dirname,
  '..',
  '..',
  'supabase',
  'migrations',
  '20261209200000_capsules.sql',
);
const sql = readFileSync(MIGRATION, 'utf8');

/** Le corps d'une fonction de la migration, de son `create` à son `$$;`. */
function body(name: string): string {
  const start = sql.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, `${name} introuvable dans la migration`);
  const end = sql.indexOf('$$;', sql.indexOf('as $$', start));
  return sql.slice(start, end);
}

const array = (text: string) => [...text.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);

describe('les chances, dans le SQL et dans bento.ts (D22)', () => {
  it('capsule_odds() rend les mêmes chances, dans le même ordre', () => {
    const odds = body('capsule_odds');
    const rows = [...odds.matchAll(/\('([a-z]+)'(?:::text)?, (\d), ([\d.]+)(?:::numeric)?\)/g)].map(
      (m) => ({
        rarity: m[1],
        rank: Number(m[2]),
        chance: Number(m[3]),
      }),
    );
    assert.deepEqual(
      rows,
      CAPSULE_RARITIES.map((rarity, i) => ({ rarity, rank: i + 1, chance: CAPSULE_ODDS[rarity] })),
    );
  });

  it('elles font 100 %, sans légendaire', () => {
    const total = CAPSULE_RARITIES.reduce((sum, r) => sum + CAPSULE_ODDS[r], 0);
    assert.ok(Math.abs(total - 1) < 1e-9, `${total}`);
    assert.ok(!(CAPSULE_RARITIES as readonly string[]).includes('legendary'));
  });

  it('capsule_draw() reporte dans le même ordre (D9)', () => {
    const draw = body('capsule_draw');
    const common = /when 'common' then array\[([^\]]+)\]/.exec(draw)?.[1] ?? '';
    const rare = /when 'rare' then array\[([^\]]+)\]/.exec(draw)?.[1] ?? '';
    const shiny = /else array\[([^\]]+)\]/.exec(draw)?.[1] ?? '';
    assert.deepEqual(array(common), CAPSULE_REPORT.common);
    assert.deepEqual(array(rare), CAPSULE_REPORT.rare);
    assert.deepEqual(array(shiny), CAPSULE_REPORT.shiny);
  });
});

describe('les parts après report', () => {
  const full = { common: 3, rare: 2, shiny: 1 };
  const near = (a: Record<string, number>, b: Record<string, number>) =>
    Object.keys(b).every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9);

  it('toutes les raretés en jeu : 85 / 12 / 3', () => {
    assert.ok(near(capsuleShares(full), { common: 0.85, rare: 0.12, shiny: 0.03 }));
  });

  it('les cas du banc, ceux de check-capsules.mjs', () => {
    const cases: [Partial<Record<'common' | 'rare' | 'shiny', number>>, Record<string, number>][] =
      [
        [
          { common: 3, rare: 2 },
          { common: 0.85, rare: 0.15, shiny: 0 },
        ],
        [{ common: 3 }, { common: 1, rare: 0, shiny: 0 }],
        [
          { common: 3, shiny: 1 },
          { common: 0.97, rare: 0, shiny: 0.03 },
        ],
        [
          { rare: 2, shiny: 1 },
          { common: 0, rare: 0.97, shiny: 0.03 },
        ],
        [{ shiny: 1 }, { common: 0, rare: 0, shiny: 1 }],
        [{}, { common: 0, rare: 0, shiny: 0 }],
      ];
    for (const [pool, want] of cases) {
      assert.ok(
        near(capsuleShares(pool), want),
        `${JSON.stringify(pool)} → ${JSON.stringify(capsuleShares(pool))}`,
      );
    }
  });

  it('chaque vignette d’une rareté a la même chance', () => {
    assert.ok(Math.abs(vignetteCapsuleChance('common', full) - 0.85 / 3) < 1e-9);
    assert.ok(Math.abs(vignetteCapsuleChance('rare', full) - 0.06) < 1e-9);
    assert.equal(vignetteCapsuleChance('shiny', { common: 3 }), 0);
  });

  it('« 1 000 capsules », un calcul exact (D23)', () => {
    assert.deepEqual(capsulesOutOf(1000, full), { common: 850, rare: 120, shiny: 30 });
    assert.deepEqual(capsulesOutOf(1000, { common: 3, rare: 2 }), {
      common: 850,
      rare: 150,
      shiny: 0,
    });
    assert.deepEqual(capsulesOutOf(1000, { shiny: 1 }), { common: 0, rare: 0, shiny: 1000 });
    assert.deepEqual(capsulesOutOf(1000, {}), { common: 0, rare: 0, shiny: 0 });
    for (const total of [1, 7, 33, 999]) {
      const out = capsulesOutOf(total, full);
      assert.equal(out.common + out.rare + out.shiny, total, `${total}`);
    }
  });
});
