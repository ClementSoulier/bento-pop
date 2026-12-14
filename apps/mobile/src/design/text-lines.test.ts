import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeLines, sameLines } from './text-lines';

const piece = (text: string, x: number, y: number, width: number, height = 20) => ({
  text,
  x,
  y,
  width,
  height,
});

describe('les lignes d’un texte dans un navigateur (chantier 51, lot 2)', () => {
  it('réunit les morceaux d’une même ligne, un mot en gras compris', () => {
    const lines = mergeLines([
      piece('Tu peux ', 0, 0, 60),
      piece('signaler', 60, 1, 50, 18),
      piece(' tout', 110, 0, 30),
    ]);
    assert.equal(lines.length, 1);
    assert.equal(lines[0]?.text, 'Tu peux signaler tout');
    assert.equal(lines[0]?.width, 140);
  });

  it('garde une ligne par retour à la ligne', () => {
    const lines = mergeLines([piece('Compose', 0, 0, 90), piece('ton bento', 0, 24, 120)]);
    assert.deepEqual(
      lines.map((line) => [line.text, line.width]),
      [
        ['Compose', 90],
        ['ton bento', 120],
      ],
    );
  });

  it('ne voit rien de neuf quand seule la place dans la page a changé', () => {
    assert.ok(sameLines([piece('Série', 0, 0, 40)], [piece('Série', 12, 300, 40.04)]));
    assert.ok(!sameLines([piece('Série', 0, 0, 40)], [piece('Série', 0, 0, 44)]));
    assert.ok(!sameLines([], [piece('Série', 0, 0, 44)]));
  });
});
