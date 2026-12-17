import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QUIZ_TINTS } from '@/lib/quiz';
import { contrast } from '../contrast';
import { colors, palette } from '../tokens';
import { quizLook, quizShare } from './quiz-look';

describe('les couleurs d’un thème de quiz', () => {
  const looks = [...QUIZ_TINTS, null].flatMap((tint) =>
    (['light', 'dark'] as const).map((scheme) => ({
      name: `${tint ?? 'angle'} en ${scheme}`,
      look: quizLook(tint, scheme),
    })),
  );

  it('se lisent : 4,5 pour un texte, 3 pour l’icône et la barre', () => {
    for (const { name, look } of looks) {
      const ground = palette[look.ground];
      assert.ok(contrast(palette[look.ink], ground) >= 4.5, `${name} : le nom`);
      assert.ok(contrast(palette[look.soft], ground) >= 4.5, `${name} : l’avancée`);
      assert.ok(contrast(palette[look.icon], ground) >= 3, `${name} : l’icône`);
      assert.ok(contrast(palette[look.fill], ground) >= 3, `${name} : la barre`);
      assert.ok(contrast(palette[look.onFill], palette[look.fill]) >= 4.5, `${name} : la puce`);
      // Le retour et le titre du bandeau prennent l'encre du thème qu'il annonce.
      const back = colors[look.scheme]['text-primary'];
      assert.ok(contrast(back, ground) >= 4.5, `${name} : le retour`);
      // Une étape finie : son mets, cerné de noir.
      assert.ok(contrast(palette['nori-900'], palette[look.tile]) >= 4.5, `${name} : la tuile`);
    }
  });

  it('gardent leur couleur en sombre, les angles en gris plutôt qu’en noir sur noir', () => {
    for (const tint of QUIZ_TINTS) {
      assert.deepEqual(quizLook(tint, 'dark'), quizLook(tint, 'light'));
    }
    assert.notEqual(palette[quizLook(null, 'dark').ground], colors.dark['bg-app']);
  });
});

describe('la barre d’avancée', () => {
  it('est vide au départ, pleine à la fin, et se voit dès la première étape', () => {
    assert.equal(quizShare(0, 24), 0);
    assert.equal(quizShare(1, 30), 4);
    assert.equal(quizShare(12, 24), 50);
    assert.equal(quizShare(24, 24), 100);
    assert.equal(quizShare(30, 24), 100);
    assert.equal(quizShare(3, 0), 0);
  });
});
