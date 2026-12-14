import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isPersonalPlace,
  otherBentosAccessibilityLabel,
  otherBentosLabel,
  sheetEyebrow,
  sheetItemType,
  sheetSubtitle,
  sheetTitle,
  sheetWhyTitle,
  webSearchAccessibilityLabel,
  webSearchQuery,
  webSearchUrl,
} from './item-sheet';

/**
 * Les exemples sont des items vrais du catalogue, posés au 14 décembre 2026 : ce
 * sont eux que l'essai de recherche a départagés (§3 de la spec).
 */

const artist = { key: 'artist' };
const creator = { key: 'creator' };
const place = { key: 'place' };
const edition = (typeKey: string | null, stamp = 'X') => ({ key: 'ed7_1', typeKey, stamp });

describe('sheetItemType', () => {
  it('donne le type des six cases du bento principal', () => {
    const types = ['film', 'series', 'artist', 'track', 'creator', 'place'].map((key) =>
      sheetItemType({ key }),
    );
    assert.deepEqual(types, ['film', 'series', 'person', 'song', 'person', 'place']);
  });

  it('lit celui d’une case d’édition, et rien quand la base ne le dit pas', () => {
    assert.equal(sheetItemType(edition('video_game')), 'video_game');
    assert.equal(sheetItemType(edition(null, 'FILM')), null);
  });
});

describe('webSearchQuery, avec un sous-titre', () => {
  it('laisse le sous-titre lever l’ambiguïté du titre', () => {
    assert.equal(
      webSearchQuery({ title: 'Ado', subtitle: 'chanteuse japonaise' }, artist),
      'Ado chanteuse japonaise',
    );
    assert.equal(
      webSearchQuery({ title: 'Sora', subtitle: 'vidéaste français' }, creator),
      'Sora vidéaste français',
    );
    assert.equal(webSearchQuery({ title: 'Caen', subtitle: 'France' }, place), 'Caen France');
  });

  it('ajoute le mot du type quand le sous-titre est une année, un artiste ou un studio', () => {
    assert.equal(
      webSearchQuery({ title: 'Fury', subtitle: '2014' }, { key: 'film' }),
      'Fury 2014 film',
    );
    assert.equal(
      webSearchQuery({ title: 'H', subtitle: '1998' }, { key: 'series' }),
      'H 1998 série',
    );
    assert.equal(
      webSearchQuery({ title: 'Demons', subtitle: 'Imagine Dragons' }, { key: 'track' }),
      'Demons Imagine Dragons chanson',
    );
    assert.equal(
      webSearchQuery({ title: 'Doom', subtitle: 'id Software' }, edition('video_game')),
      'Doom id Software jeu vidéo',
    );
    assert.equal(
      webSearchQuery({ title: 'Nana', subtitle: 'Ai Yazawa' }, edition('book')),
      'Nana Ai Yazawa livre',
    );
  });

  it('garde ce que disent les parenthèses, et retire les guillemets', () => {
    assert.equal(
      webSearchQuery(
        { title: 'Waka Waka (This Time for Africa)', subtitle: 'Shakira' },
        { key: 'track' },
      ),
      'Waka Waka This Time for Africa Shakira chanson',
    );
    assert.equal(
      webSearchQuery({ title: 'Le « Grand » "Bleu"', subtitle: ' 1988 ' }, { key: 'film' }),
      'Le Grand Bleu 1988 film',
    );
  });
});

describe('webSearchQuery, sans sous-titre', () => {
  it('part du titre tel que proposé, faute comprise : le moteur la corrige', () => {
    assert.equal(
      webSearchQuery({ title: 'Star Treck : Next Generation' }, { key: 'series' }),
      'Star Treck : Next Generation série',
    );
  });

  it('dit « artiste » ou « créateur de contenu » selon la case, édition comprise', () => {
    assert.equal(webSearchQuery({ title: 'Théa', subtitle: null }, artist), 'Théa artiste');
    assert.equal(webSearchQuery({ title: 'J.', subtitle: '' }, creator), 'J. créateur de contenu');
    assert.equal(
      webSearchQuery({ title: 'J.' }, edition('person', ' créa ')),
      'J. créateur de contenu',
    );
    assert.equal(webSearchQuery({ title: 'J.' }, edition('person', 'DUEL')), 'J. artiste');
  });

  it('garde ce que le titre dit entre parenthèses, sa seule précision', () => {
    assert.equal(
      webSearchQuery({ title: 'zelda ocarina of time (Switch 2)' }, edition('video_game')),
      'zelda ocarina of time Switch 2 jeu vidéo',
    );
  });

  it('cherche le seul titre quand le type est inconnu ou n’a pas de mot', () => {
    assert.equal(webSearchQuery({ title: 'Alabasta' }, place), 'Alabasta');
    assert.equal(webSearchQuery({ title: 'Alabasta' }, edition(null)), 'Alabasta');
    assert.equal(webSearchQuery({ title: 'Alabasta' }, edition('type_de_demain')), 'Alabasta');
  });
});

describe('webSearchQuery, sans rien à chercher', () => {
  it('n’offre pas la recherche d’un lieu à soi', () => {
    for (const title of [
      'Chez moi',
      'Ma chambre',
      'Maison',
      'Mon lit',
      'La maison',
      'CHEZ  NOUS',
      'Chez ma grand-mère',
    ]) {
      assert.equal(webSearchQuery({ title }, place), null, title);
    }
  });

  it('la garde pour un vrai lieu, même s’il commence pareil', () => {
    for (const title of [
      'Maisons-Laffitte',
      'Monaco',
      'Marseille',
      'Chez Janou',
      'Lituanie',
      'Cinéma',
    ]) {
      assert.equal(webSearchQuery({ title }, place), title, title);
    }
    assert.equal(
      webSearchQuery({ title: 'Mon Repos', subtitle: 'Suisse' }, place),
      'Mon Repos Suisse',
    );
  });

  it('ne prend pas une chanson ou un film pour un lieu à soi', () => {
    assert.equal(isPersonalPlace({ title: 'Ma chambre' }, 'song'), false);
    assert.equal(webSearchQuery({ title: 'Mon lit' }, { key: 'track' }), 'Mon lit chanson');
  });

  it('ne cherche pas un titre vide, entre crochets, ou sans lettre ni chiffre', () => {
    for (const title of ['', '   ', '[unknown]', '...']) {
      assert.equal(webSearchQuery({ title }, artist), null, title);
      assert.equal(webSearchUrl({ title }, artist), null, title);
    }
  });
});

describe('webSearchUrl', () => {
  it('écrit une adresse Google en français, filtrée, sans rien de la personne', () => {
    const url = webSearchUrl({ title: 'Ado', subtitle: 'chanteuse japonaise' }, artist);
    assert.equal(
      url,
      'https://www.google.com/search?hl=fr&safe=active&q=Ado%20chanteuse%20japonaise',
    );
    const params = new URL(url ?? '').searchParams;
    assert.deepEqual([...params.keys()], ['hl', 'safe', 'q']);
  });

  it('encode ce qui casserait l’adresse', () => {
    const titles = ['Bigflo & Oli', 'C# ?', '100 %', 'Møn', '千と千尋', 'a=b+c', 'P!nk'];
    for (const title of titles) {
      const url = webSearchUrl({ title, subtitle: 'x' }, artist);
      assert.equal(new URL(url ?? '').searchParams.get('q'), `${title} x`, title);
    }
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

  it('compte les autres bentos, et se tait quand il n’y en a pas', () => {
    assert.equal(otherBentosLabel(0), null);
    assert.equal(otherBentosLabel(-1), null);
    assert.equal(otherBentosLabel(1), 'Dans 1 autre bento');
    assert.equal(otherBentosLabel(9), 'Dans 9 autres bentos');
    assert.equal(otherBentosLabel(99, true), 'Dans plus de 99 autres bentos');
  });

  it('dit à l’oreille de quoi il s’agit et où mènent les gestes', () => {
    assert.equal(
      otherBentosAccessibilityLabel({ title: 'Dune (2021)' }, 2),
      'Dans 2 autres bentos avec Dune. Voir lesquels',
    );
    assert.equal(webSearchAccessibilityLabel({ title: 'Ado' }), 'Chercher Ado sur le web');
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
