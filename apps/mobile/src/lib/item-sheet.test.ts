import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  otherBentosAccessibilityLabel,
  otherBentosLabel,
  sheetAbout,
  sheetEyebrow,
  sheetItemType,
  sheetSubtitle,
  sheetTitle,
  sheetWhyTitle,
} from './item-sheet';

const edition = (typeKey: string | null) => ({ key: 'ed7_1', typeKey });

describe('sheetItemType', () => {
  it('donne le type des six cases du bento principal', () => {
    const types = ['film', 'series', 'artist', 'track', 'creator', 'place'].map((key) =>
      sheetItemType({ key }),
    );
    assert.deepEqual(types, ['film', 'series', 'person', 'song', 'person', 'place']);
  });

  it('lit celui d’une case d’édition, et rien quand la base ne le dit pas', () => {
    assert.equal(sheetItemType(edition('video_game')), 'video_game');
    assert.equal(sheetItemType(edition(null)), null);
  });
});

describe('les textes de la feuille', () => {
  it('reprend le titre de la case, ou le titre brut quand il n’en reste rien', () => {
    assert.equal(sheetTitle({ title: 'Waka Waka (This Time for Africa)' }), 'Waka Waka');
    assert.equal(sheetTitle({ title: '[unknown]' }), '[unknown]');
  });

  it('met la majuscule au sous-titre d’une personne, pas à un nom propre', () => {
    assert.equal(
      sheetSubtitle({ title: 'Ado', subtitle: 'chanteuse japonaise' }, 'person'),
      'Chanteuse japonaise',
    );
    assert.equal(
      sheetSubtitle({ title: 'X', subtitle: 'écrivain  belge' }, 'person'),
      'Écrivain belge',
    );
    assert.equal(
      sheetSubtitle({ title: 'Journey', subtitle: 'thatgamecompany' }, 'video_game'),
      'thatgamecompany',
    );
    assert.equal(sheetSubtitle({ title: 'Ado', subtitle: '  ' }, 'person'), null);
    assert.equal(sheetSubtitle({ title: 'Ado' }, 'person'), null);
  });

  it('montre le texte de la fiche, ou rien tant qu’il n’est pas écrit', () => {
    const about = 'Autrice, compositrice et pianiste, elle chante en français.';
    assert.equal(sheetAbout({ title: 'Matild', about: ` ${about}\n` }), about);
    for (const empty of [undefined, null, '', '  ']) {
      assert.equal(sheetAbout({ title: 'Matild', about: empty }), null);
    }
  });

  it('compte les autres bentos, et se tait quand il n’y en a pas', () => {
    assert.equal(otherBentosLabel(0), null);
    assert.equal(otherBentosLabel(-1), null);
    assert.equal(otherBentosLabel(1), 'Dans 1 autre bento');
    assert.equal(otherBentosLabel(9), 'Dans 9 autres bentos');
    assert.equal(otherBentosLabel(99, true), 'Dans plus de 99 autres bentos');
  });

  it('dit à l’oreille de quoi il s’agit et où mène la ligne', () => {
    assert.equal(
      otherBentosAccessibilityLabel({ title: 'Dune (2021)' }, 2),
      'Dans 2 autres bentos avec Dune. Voir lesquels',
    );
  });

  it('dit de qui est le choix, ou la question d’une case d’édition', () => {
    const main = { key: 'film', prompt: 'Film' };
    assert.equal(sheetEyebrow(main, 'alice', false), 'Le choix de @alice');
    assert.equal(sheetEyebrow(main, 'alice', true), 'Ton choix');
    const question = { key: 'ed7_1', prompt: 'Le film que tu reverrais ce soir' };
    assert.equal(sheetEyebrow(question, 'alice', false), 'Le film que tu reverrais ce soir');
  });

  it('nomme l’auteur du pourquoi', () => {
    assert.equal(sheetWhyTitle('alice', false), 'Le pourquoi de @alice');
    assert.equal(sheetWhyTitle('alice', true), 'Ton pourquoi');
  });
});
