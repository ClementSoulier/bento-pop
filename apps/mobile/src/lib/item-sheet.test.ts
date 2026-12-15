import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  containedSize,
  heroHeight,
  isLargeText,
  otherBentosAccessibilityLabel,
  otherBentosLabel,
  sheetAbout,
  sheetEyebrow,
  sheetEyebrowAccessibilityLabel,
  sheetSubtitle,
  sheetTitle,
  sheetWhyTitle,
} from './item-sheet';

describe('les textes de la feuille', () => {
  it('reprend le titre de la case, ou le titre brut quand il n’en reste rien', () => {
    assert.equal(sheetTitle({ title: 'Waka Waka (This Time for Africa)' }), 'Waka Waka');
    assert.equal(sheetTitle({ title: '[unknown]' }), '[unknown]');
  });

  it('met la majuscule au sous-titre d’une personne, pas à un nom propre', () => {
    const subtitle = (text: string | undefined, typeKey: string | null = 'person') =>
      sheetSubtitle({ title: 'X', subtitle: text, typeKey });
    assert.equal(subtitle('chanteuse japonaise'), 'Chanteuse japonaise');
    assert.equal(subtitle('écrivain  belge'), 'Écrivain belge');
    assert.equal(subtitle('thatgamecompany', 'video_game'), 'thatgamecompany');
    assert.equal(subtitle('thatgamecompany', null), 'thatgamecompany');
    assert.equal(subtitle('  '), null);
    assert.equal(subtitle(undefined), null);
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

  it('lit la case avec son sur-titre, la puce n’étant qu’un tampon', () => {
    const main = { key: 'film', prompt: 'Film' };
    assert.equal(sheetEyebrowAccessibilityLabel(main, 'alice', false), 'Film. Le choix de @alice');
    assert.equal(sheetEyebrowAccessibilityLabel(main, 'alice', true), 'Film. Ton choix');
    const question = { key: 'ed7_1', prompt: 'Le film que tu reverrais ce soir' };
    assert.equal(
      sheetEyebrowAccessibilityLabel(question, 'alice', true),
      'Le film que tu reverrais ce soir',
    );
  });

  it('nomme l’auteur du pourquoi', () => {
    assert.equal(sheetWhyTitle('alice', false), 'Le pourquoi de @alice');
    assert.equal(sheetWhyTitle('alice', true), 'Ton pourquoi');
  });
});

describe('l’image de la feuille', () => {
  it('cède la place au texte agrandi et sur un petit écran', () => {
    assert.equal(heroHeight(874, 1, true), 224);
    assert.equal(heroHeight(874, 1.3, true), 224);
    assert.equal(heroHeight(874, 2, true), 150);
    assert.equal(heroHeight(667, 1, true), 168);
    assert.equal(heroHeight(667, 2, true), 120);
    assert.equal(heroHeight(874, 1, false), 120);
    assert.equal(heroHeight(667, 2, false), 120);
  });

  it('se réorganise dès 160 %, pas avant', () => {
    assert.equal(isLargeText(1.35), false);
    assert.equal(isLargeText(1.6), true);
    assert.equal(isLargeText(2), true);
  });

  it('se montre entière, au plus grand dans sa boîte', () => {
    const box = { width: 334, height: 196 };
    assert.deepEqual(containedSize(box, 0.5), { width: 98, height: 196 });
    assert.deepEqual(containedSize(box, 1), { width: 196, height: 196 });
    assert.deepEqual(containedSize(box, 2), { width: 334, height: 167 });
  });
});
