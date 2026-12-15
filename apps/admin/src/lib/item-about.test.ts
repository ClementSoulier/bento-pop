import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ABOUT_MAX,
  aboutState,
  aboutProblems,
  canHaveAbout,
  isPersonalPlace,
  tidyAbout,
  type AboutItem,
} from './item-about';

const item = (typeKey: string, title: string, subtitle: string | null = null): AboutItem => ({
  typeKey,
  title,
  subtitle,
});
const KAZE = item('person', 'Fujii Kaze', 'chanteur japonais');
const ANNEAU = item('film', "Le Seigneur des anneaux : La Communauté de l'anneau", '2001');

describe('les textes de l’essai du 15 décembre 2026', () => {
  const texts: readonly [AboutItem, string][] = [
    [
      ANNEAU,
      'Premier volet de la trilogie de Peter Jackson, d’après Tolkien. Un jeune Hobbit hérite d’un anneau maléfique et part le détruire, avec huit compagnons.',
    ],
    [
      item('person', 'Matild', 'chanteuse'),
      'Autrice, compositrice et pianiste, elle chante en français une pop entre piano et électronique. On la connaît pour « Paradis Bleu », avec Revers Gagnant.',
    ],
    [
      KAZE,
      'Révélé par ses reprises au piano sur YouTube, il mêle pop, R&B et jazz. « Shinunoga E-Wa » l’a fait connaître dans le monde entier en 2022.',
    ],
    [
      item('person', 'Eiichirō Oda', 'mangaka japonais'),
      'Auteur de « One Piece », l’un des mangas les plus vendus au monde, publié au Japon depuis 1997.',
    ],
    [
      item('song', 'Lost Umbrella', 'Inabakumori'),
      'Chanson japonaise de 2018, chantée par Kaai Yuki, une voix de synthèse. Elle a fait le tour du monde grâce à TikTok.',
    ],
    [
      item('film', 'Starship Troopers', '1997'),
      'De jeunes recrues affrontent des insectes géants venus de l’espace. Paul Verhoeven en fait une satire de la propagande militaire.',
    ],
  ];
  for (const [about, text] of texts) {
    it(`passent les règles : ${about.title}`, () => {
      assert.deepEqual(aboutProblems(text, about), []);
    });
  }
});

describe('aboutProblems', () => {
  const ok = 'Il mêle pop, R&B et jazz, et chante en japonais comme en anglais.';

  it('borne la longueur', () => {
    assert.deepEqual(aboutProblems('Il chante.', KAZE), ['trop court (10 signes sur 40)']);
    const long = `${'a'.repeat(ABOUT_MAX)}.`;
    assert.deepEqual(aboutProblems(long, KAZE), ['trop long (241 signes sur 240)']);
    assert.deepEqual(aboutProblems(`${'a'.repeat(ABOUT_MAX - 1)}.`, KAZE), []);
  });

  it('demande une phrase finie', () => {
    assert.deepEqual(aboutProblems(ok.slice(0, -1), KAZE), ['pas de point à la fin']);
  });

  it('refuse ce qu’on n’écrit pas', () => {
    const cases: readonly [string, string][] = [
      ['Il mêle pop, R&B et jazz — et chante en japonais comme en anglais.', 'un tiret long'],
      ['Il mêle pop et jazz, à écouter sur https://exemple.fr, en japonais.', 'une adresse web'],
      ['Un artiste culte de la pop japonaise, pianiste depuis toujours.', 'un jugement'],
      ['Une figure emblématique de la pop japonaise, pianiste de formation.', 'un jugement'],
      [
        'Pianiste et chanteur, il compte deux millions d’abonnés sur YouTube.',
        'un fait qui vieillira',
      ],
    ];
    for (const [text, problem] of cases) {
      const found = aboutProblems(text, KAZE);
      assert.equal(found.length, 1, text);
      assert.ok(found[0]?.startsWith(problem), `${text} : ${found[0]}`);
    }
  });

  it('laisse « inculte » et « aculturé » tranquilles', () => {
    const text = 'Un berger inculte devient roi, et apprend à lire avec ses sujets.';
    assert.deepEqual(aboutProblems(text, ANNEAU), []);
  });

  it('protège la vie privée d’une personne, pas celle d’un personnage', () => {
    const born = 'Né le 14 juin 1997, il mêle pop, R&B et jazz dans ses chansons.';
    const wife = 'Un policier part à la recherche de sa femme, enlevée par la mafia.';
    assert.deepEqual(aboutProblems(born, KAZE), ['la vie privée']);
    assert.deepEqual(aboutProblems(wife, KAZE), ['la vie privée']);
    assert.deepEqual(aboutProblems(wife, ANNEAU), []);
    const known = 'On ne le présente plus au Japon, où il remplit les stades au piano.';
    assert.deepEqual(aboutProblems(known, KAZE), []);
  });

  it('ne répète ni le titre ni le sous-titre', () => {
    assert.deepEqual(aboutProblems('Fujii Kaze mêle pop, R&B et jazz dans ses chansons.', KAZE), [
      'répète le titre en commençant',
    ]);
    assert.deepEqual(aboutProblems('Chanteur japonais, il mêle pop, R&B et jazz au piano.', KAZE), [
      'répète le sous-titre en commençant',
    ]);
  });

  it('rend tous les défauts à la fois', () => {
    assert.deepEqual(aboutProblems('Culte', KAZE), [
      'trop court (5 signes sur 40)',
      'pas de point à la fin',
      'un jugement plutôt qu’un fait',
    ]);
  });
});

describe('tidyAbout', () => {
  it('tient sur une ligne, avec ses espaces insécables', () => {
    assert.equal(
      tidyAbout('  Auteur de « One Piece »,\n un manga : le plus vendu !  '),
      'Auteur de « One Piece », un manga : le plus vendu !',
    );
  });

  it('ne change plus rien au second passage', () => {
    const once = tidyAbout('Auteur de «One Piece», un manga ; le plus vendu ?');
    assert.equal(tidyAbout(once), once);
  });
});

describe('aboutState', () => {
  const at = '2026-12-15T07:00:00Z';
  const state = (about: string | null, aboutCheckedAt: string | null, base = KAZE) =>
    aboutState({ ...base, about, aboutCheckedAt });

  it('range une fiche selon son texte et la dernière passe', () => {
    assert.equal(state('Il mêle pop, R&B et jazz.', null), 'written');
    assert.equal(state(null, null), 'todo');
    assert.equal(state('  ', null), 'todo');
    assert.equal(state(null, at), 'team');
  });

  it('ne réclame rien pour un lieu à soi, mais garde un texte écrit quand même', () => {
    assert.equal(state(null, null, item('place', 'Chez moi')), 'none');
    assert.equal(
      state('Le salon de toutes les soirées.', null, item('place', 'Chez moi')),
      'written',
    );
  });
});

describe('ce que la passe ignore', () => {
  it('les lieux à soi', () => {
    for (const title of [
      'Chez moi',
      'Ma chambre',
      'Maison',
      'La maison',
      'Mon lit',
      'Chez Mamie',
    ]) {
      assert.equal(isPersonalPlace(item('place', title)), true, title);
      assert.equal(canHaveAbout(item('place', title)), false, title);
    }
  });

  it('mais pas les vrais lieux, ni les œuvres du même nom', () => {
    const real = [
      item('place', 'Mon Repos', 'Suisse'),
      item('place', 'Maison de la Radio'),
      item('place', 'Montréal', 'Canada'),
      item('place', 'Chez Michou'),
      item('film', 'Chez nous', '2017'),
    ];
    for (const place of real) assert.equal(canHaveAbout(place), true, place.title);
  });

  it('un titre vide de sens', () => {
    assert.equal(canHaveAbout(item('person', '[unknown]')), false);
    assert.equal(canHaveAbout(item('person', 'J.')), true);
    assert.equal(canHaveAbout(item('series', '24')), true);
  });
});
