import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACHIEVEMENT_KEY_PATTERN,
  achievementKeyFromTitle,
  charCount,
  deletionBlocker,
  lockReason,
  moveAchievement,
  nextPosition,
  validateAchievementInput,
  type AchievementInput,
} from './achievements';

const VALID: AchievementInput = {
  counter: 'comments',
  threshold: '25',
  title: 'Grand bavard',
  rule: 'Écris vingt-cinq commentaires sous les bentos des autres.',
  reward: 'Vingt-cinq commentaires chez les autres.',
  tip: 'Un mot sur un choix surprenant suffit.',
  pushTitle: 'Succès débloqué : Grand bavard',
  pushBody: 'Vingt-cinq commentaires. La médaille est sur ton profil.',
  popy: 'nani',
  tint: 'ramune',
};

describe('validateAchievementInput', () => {
  it('accepte une fiche complète et lit le seuil saisi', () => {
    const res = validateAchievementInput(VALID);
    assert.ok(res.ok);
    assert.equal(res.value.threshold, 25);
    assert.equal(res.value.counter, 'comments');
  });

  it('resserre les espaces comme la base les veut, sans bord', () => {
    const res = validateAchievementInput({ ...VALID, title: '  Grand \n bavard ' });
    assert.ok(res.ok);
    assert.equal(res.value.title, 'Grand bavard');
  });

  it('refuse un compteur, une Popy ou une teinte hors des listes', () => {
    assert.deepEqual(validateAchievementInput({ ...VALID, counter: 'likes' }), {
      ok: false,
      error: 'Choisis un compteur.',
    });
    assert.equal(validateAchievementInput({ ...VALID, popy: 'bisou' }).ok, false);
    assert.equal(validateAchievementInput({ ...VALID, tint: 'red' }).ok, false);
  });

  it('veut un seuil entier de 1 à 100 000', () => {
    for (const threshold of ['0', '-3', '2.5', 'dix', '', '100001']) {
      assert.equal(validateAchievementInput({ ...VALID, threshold }).ok, false, threshold);
    }
    assert.ok(validateAchievementInput({ ...VALID, threshold: 100_000 }).ok);
    assert.ok(validateAchievementInput({ ...VALID, threshold: ' 1 ' }).ok);
  });

  it('nomme le champ vide ou trop long, aux limites de la base', () => {
    assert.deepEqual(validateAchievementInput({ ...VALID, tip: '   ' }), {
      ok: false,
      error: 'Conseil : à remplir.',
    });
    assert.deepEqual(validateAchievementInput({ ...VALID, title: 'x'.repeat(25) }), {
      ok: false,
      error: 'Titre : 24 caractères au plus.',
    });
    assert.ok(validateAchievementInput({ ...VALID, title: 'x'.repeat(24) }).ok);
    assert.equal(validateAchievementInput({ ...VALID, pushTitle: 'x'.repeat(61) }).ok, false);
    assert.equal(validateAchievementInput({ ...VALID, pushBody: 'x'.repeat(141) }).ok, false);
    assert.equal(validateAchievementInput({ ...VALID, rule: 'x'.repeat(161) }).ok, false);
    assert.equal(validateAchievementInput({ ...VALID, reward: 'x'.repeat(201) }).ok, false);
  });

  it('compte un emoji pour un caractère, comme char_length', () => {
    assert.equal(charCount('🍙🍙'), 2);
    assert.ok(validateAchievementInput({ ...VALID, title: '🍙'.repeat(24) }).ok);
  });
});

describe('achievementKeyFromTitle', () => {
  it('tire la clé du titre, sans accent ni espace', () => {
    assert.equal(achievementKeyFromTitle('Habitué des éditions', []), 'habitue_des_editions');
    assert.equal(achievementKeyFromTitle('Cœur d’artichaut !', []), 'coeur_d_artichaut');
  });

  it('suffixe une clé prise, et évite la page de création', () => {
    assert.equal(achievementKeyFromTitle('Ancien', ['ancien']), 'ancien_2');
    assert.equal(achievementKeyFromTitle('Ancien', ['ancien', 'ancien_2']), 'ancien_3');
    assert.equal(achievementKeyFromTitle('Nouveau', []), 'nouveau_2');
  });

  it('rend toujours une clé au format de la base', () => {
    for (const title of [
      '10 ans',
      'Ô',
      '!!!',
      'x'.repeat(24),
      '🍙 Riz 🍙',
      'Le très très très long titre',
    ]) {
      const key = achievementKeyFromTitle(title, []);
      assert.match(key, ACHIEVEMENT_KEY_PATTERN, `${title} → ${key}`);
      assert.match(achievementKeyFromTitle(title, [key]), ACHIEVEMENT_KEY_PATTERN);
    }
  });
});

describe('les blocages', () => {
  it('fige compteur et seuil dès le premier compte', () => {
    assert.equal(lockReason(0), null);
    assert.equal(lockReason(1), 'Obtenu par 1 compte : le compteur et le seuil ne changent plus.');
    assert.match(lockReason(1234) ?? '', /^Obtenu par 1\s234 comptes/);
  });

  it('ne supprime qu’un succès inactif que personne n’a', () => {
    assert.equal(deletionBlocker({ active: false, holders: 0 }), null);
    assert.match(deletionBlocker({ active: true, holders: 0 }) ?? '', /désactive-le/);
    assert.match(deletionBlocker({ active: false, holders: 3 }) ?? '', /ne se supprime pas/);
    assert.match(deletionBlocker({ active: true, holders: 3 }) ?? '', /ne se supprime pas/);
  });
});

describe('l’ordre', () => {
  const rows = [
    { key: 'a', position: 10 },
    { key: 'b', position: 20 },
    { key: 'c', position: 30 },
  ];

  it('place un succès créé après le dernier', () => {
    assert.equal(nextPosition(rows), 40);
    assert.equal(nextPosition([]), 10);
  });

  it('échange deux voisins et ne rend que ce qui bouge', () => {
    assert.deepEqual(moveAchievement(rows, 'c', 'up'), [
      { key: 'c', position: 20 },
      { key: 'b', position: 30 },
    ]);
    assert.deepEqual(moveAchievement(rows, 'a', 'down'), [
      { key: 'b', position: 10 },
      { key: 'a', position: 20 },
    ]);
  });

  it('ne fait rien au bout de la liste ni pour une clé inconnue', () => {
    assert.deepEqual(moveAchievement(rows, 'a', 'up'), []);
    assert.deepEqual(moveAchievement(rows, 'c', 'down'), []);
    assert.deepEqual(moveAchievement(rows, 'z', 'up'), []);
  });

  it('renumérote de dix en dix des places irrégulières ou égales', () => {
    const messy = [
      { key: 'b', position: 5 },
      { key: 'a', position: 5 },
      { key: 'c', position: 99 },
    ];
    assert.deepEqual(moveAchievement(messy, 'c', 'up'), [
      { key: 'a', position: 10 },
      { key: 'c', position: 20 },
      { key: 'b', position: 30 },
    ]);
  });
});
