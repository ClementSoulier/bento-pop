import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACHIEVEMENT_TINT_HEX,
  POPY_ACCENTS,
  parseAchievementCatalogue,
} from '@bento-pop/supabase-mobile/bento';
import { NO_ACHIEVEMENTS, publicAchievements } from './achievements';

/**
 * Chantier 42 (§9) : la section « Succès » de la page publique suit le profil
 * d'un autre dans l'app (b04), avec le catalogue de la base, et revient à la
 * section d'avant sans lui (D12).
 */

const row = (key: string, popy: string, tint: string, position: number, active = true) => ({
  key,
  counter: 'bentos_published',
  threshold: 1,
  title: key === 'first_bento' ? 'Premier bento' : key === 'one_year' ? 'Ancien' : `Titre ${key}`,
  rule: 'r',
  reward: 'w',
  tip: 't',
  popy,
  tint,
  position,
  active,
});

/** Un catalogue rendu dans le désordre, avec un succès éteint. */
const CATALOGUE = parseAchievementCatalogue([
  row('one_year', 'intello-enerve', 'shiso', 110),
  row('first_bento', 'content', 'yolk', 10),
  row('first_item', 'intello', 'ramune', 40),
  row('retired', 'malade', 'ume', 120, false),
  row('three_bentos', 'content', 'thon', 20),
]);

const got = (...keys: string[]) =>
  keys.map((key) => ({ key, unlocked_at: '2026-11-03T10:00:00Z' }));

describe('publicAchievements, avec le catalogue de la base', () => {
  it('ses obtenus seuls, dans l’ordre du back-office, sans la clé inconnue', () => {
    const { medals } = publicAchievements(got('one_year', 'first_bento', 'first_like'), CATALOGUE);
    assert.deepEqual(
      medals.map((m) => m.key),
      ['first_bento', 'one_year'],
    );
  });

  it('la Popy et la teinte du catalogue, les neuf Popys comprises', () => {
    const { medals } = publicAchievements(got('first_bento', 'one_year'), CATALOGUE);
    assert.deepEqual(
      medals.map((m) => [m.popy, m.color]),
      [
        ['content', ACHIEVEMENT_TINT_HEX.yolk],
        ['intello-enerve', ACHIEVEMENT_TINT_HEX.shiso],
      ],
    );
  });

  it('le lecteur d’écran lit son nom, celui du back-office', () => {
    const { medals } = publicAchievements(got('one_year'), CATALOGUE);
    assert.deepEqual(
      medals.map((m) => [m.title, m.label]),
      [['Ancien', 'Ancien']],
    );
  });

  it('« N sur M » : les actifs, plus l’éteint qu’il a (D8)', () => {
    assert.deepEqual(publicAchievements(got('first_bento'), CATALOGUE).tally, {
      unlocked: 1,
      total: 4,
    });
    const withRetired = publicAchievements(got('first_bento', 'retired'), CATALOGUE);
    assert.deepEqual(
      withRetired.medals.map((m) => m.key),
      ['first_bento', 'retired'],
    );
    assert.deepEqual(withRetired.tally, { unlocked: 2, total: 5 });
  });

  it('rien sans obtenu, et rien quand l’interrupteur vide le catalogue', () => {
    assert.equal(publicAchievements([], CATALOGUE), NO_ACHIEVEMENTS);
    assert.equal(publicAchievements(null, CATALOGUE), NO_ACHIEVEMENTS);
    assert.equal(publicAchievements(got('first_bento'), []), NO_ACHIEVEMENTS);
  });
});

describe('publicAchievements, sans le catalogue (D12)', () => {
  it('la section d’avant : les huit du code, leurs couleurs, leurs phrases, sans compte', () => {
    const shown = publicAchievements(got('first_item', 'first_bento', 'ten_comments'), null);
    assert.equal(shown.tally, null);
    assert.deepEqual(
      shown.medals.map((m) => [m.key, m.color, m.label]),
      [
        ['first_bento', POPY_ACCENTS.content, 'Premier bento : un bento publié'],
        ['first_item', POPY_ACCENTS.intello, "Défricheur : un item validé par l'équipe"],
      ],
    );
  });

  it('rien sans obtenu connu', () => {
    assert.equal(publicAchievements(got('ten_comments'), null), NO_ACHIEVEMENTS);
  });
});
