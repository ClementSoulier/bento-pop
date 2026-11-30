import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { stickerFor } from './sticker';

const INVITE = { label: 'Invité', tone: 'ink' } as const;
const COUP_DE_COEUR = { label: 'Coup de cœur', tone: 'rice' } as const;

describe('stickerFor', () => {
  it('ne pose rien sur un bento ordinaire', () => {
    assert.equal(stickerFor({ isGuest: false, isFeatured: false }), null);
  });

  it('pose le coup de cœur quand il est seul', () => {
    assert.deepEqual(stickerFor({ isGuest: false, isFeatured: true }), COUP_DE_COEUR);
  });

  it('pose l’étiquette invité quand elle est seule', () => {
    assert.deepEqual(stickerFor({ isGuest: true, isFeatured: false }), INVITE);
  });

  /**
   * Le cas qui compte, et le plus fréquent en pratique : un bento invité est
   * presque toujours aussi un coup de cœur, c'est même la raison de le
   * composer.
   *
   * « Coup de cœur » est un avis que le lecteur peut deviner. « Invité » est
   * la seule information qu'il ne peut déduire de rien d'autre : sans elle,
   * le fil attribue à une personne réelle une composition qu'elle n'a pas
   * faite. En cas de conflit, on affiche ce qui ne se devine pas.
   */
  it('fait gagner « invité » sur « coup de cœur »', () => {
    assert.deepEqual(stickerFor({ isGuest: true, isFeatured: true }), INVITE);
  });

  it('distingue les trois étiquettes par la teinte (D21 du 33)', () => {
    const edition = stickerFor({ isGuest: false, isFeatured: false, editionTitle: 'Semaine 38' });
    const tones = new Set([INVITE.tone, COUP_DE_COEUR.tone, edition?.tone]);
    assert.equal(tones.size, 3);
  });

  it('garde des étiquettes assez courtes pour le coin du plateau', () => {
    for (const s of [INVITE, COUP_DE_COEUR]) {
      assert.ok(s.label.length <= 14, `${s.label} risque de déborder`);
    }
  });
});

describe('l’étiquette d’une édition', () => {
  const base = { isGuest: false, isFeatured: false };

  it('porte le titre de l’édition, pas le mot « hebdomadaire », en jaune', () => {
    assert.deepEqual(stickerFor({ ...base, editionTitle: 'La semaine du film qui pique' }), {
      label: 'La semaine du film qui pique',
      tone: 'yolk',
    });
  });

  /**
   * L'ordre est une décision, pas un hasard. La boîte d'une édition n'a pas
   * les cases du bento principal : sans son titre, le lecteur ne comprend
   * pas pourquoi. C'est une information sur ce qu'il voit, quand « coup de
   * cœur » est un avis dessus.
   */
  it('passe devant le coup de cœur', () => {
    const s = stickerFor({ ...base, isFeatured: true, editionTitle: 'Semaine 38' });
    assert.equal(s?.label, 'Semaine 38');
  });

  it('cède devant « invité », la seule chose qui ne se devine pas', () => {
    assert.deepEqual(
      stickerFor({ isGuest: true, isFeatured: true, editionTitle: 'Semaine 38' }),
      INVITE,
    );
  });

  it('ne s’affiche pas pour un bento libre', () => {
    assert.equal(stickerFor({ ...base, editionTitle: null }), null);
    assert.equal(stickerFor(base), null);
  });

  /** Chantier 21 (D2) : dans la liste d'un compte, le post la nomme déjà. */
  it('se tait dans la liste d’un compte, sans masquer le coup de cœur ni l’invité', () => {
    const noEdition = { edition: false };
    assert.equal(stickerFor({ ...base, editionTitle: 'Semaine 38' }, noEdition), null);
    assert.deepEqual(
      stickerFor({ ...base, isFeatured: true, editionTitle: 'Semaine 38' }, noEdition),
      COUP_DE_COEUR,
    );
    assert.deepEqual(
      stickerFor({ isGuest: true, isFeatured: false, editionTitle: 'Semaine 38' }, noEdition),
      INVITE,
    );
  });
});
