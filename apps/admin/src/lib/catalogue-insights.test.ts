import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  differenceBetween,
  findMergeSuggestions,
  imagePriority,
  lookalikesFor,
  numberingOf,
  recentByDay,
  sourceOf,
  titleContained,
  titleSimilarity,
  type InsightItem,
} from './catalogue-insights';

let n = 0;
function item(partial: Partial<InsightItem> & Pick<InsightItem, 'title'>): InsightItem {
  n += 1;
  return {
    id: `i${n}`,
    subtitle: null,
    year: null,
    typeId: 1,
    status: 'validated',
    imageUrl: null,
    createdAt: '2026-11-01T10:00:00Z',
    bentoCount: 0,
    source: 'equipe',
    ...partial,
  };
}

test('la source se lit dans external_source et external_id', () => {
  assert.equal(sourceOf('user', null), 'utilisateur');
  assert.equal(sourceOf('admin', 'starter:film:titanic-1997'), 'liste');
  assert.equal(sourceOf('admin', null), 'equipe');
  assert.equal(sourceOf('tmdb', '123'), 'import');
});

test('la similarité ignore casse, accents et ponctuation', () => {
  assert.equal(titleSimilarity('Joueur du Grenier', 'joueur du grenier'), 1);
  assert.ok(titleSimilarity('Kaamelott', 'Kaamelot') > 0.6);
  assert.ok(titleSimilarity('Titanic', 'Interstellar') < 0.2);
});

test('la numérotation compte chiffres et romains', () => {
  assert.equal(numberingOf('Rocky 2'), '2');
  assert.equal(numberingOf('Final Fantasy VII'), 'vii');
  assert.equal(numberingOf('Inception'), '');
  assert.equal(numberingOf('Paris 13e'), '13e');
});

test('deux œuvres au même titre ne sont pas confondues', () => {
  const film = (title: string, year: number) => ({
    title,
    subtitle: String(year),
    year,
    typeId: 1,
  });
  assert.equal(
    differenceBetween(film('La vie est belle', 1946), film('La vie est belle', 1997)),
    'années différentes',
  );
  assert.equal(
    differenceBetween(film('Retour vers le futur', 1985), film('Retour vers le futur', 1985)),
    null,
  );
  const song = (title: string, subtitle: string) => ({ title, subtitle, year: null, typeId: 4 });
  assert.equal(
    differenceBetween(song('Dernière danse', 'Indila'), song('Dernière Danse', 'Kyo')),
    'sous-titres différents',
  );
  assert.equal(
    differenceBetween(song('Rocky 2', 'x'), song('Rocky 3', 'x')),
    'numérotation différente',
  );
  assert.equal(
    differenceBetween(song('Billie Jean', 'Michael Jackson'), {
      ...song('billie jean', ''),
      subtitle: null,
    }),
    null,
  );
  const game = (title: string) => ({ title, subtitle: 'Nintendo', year: null, typeId: 6 });
  assert.equal(
    differenceBetween(game('Super Mario Bros.'), game('Super Mario Bros. Wonder')),
    'un titre prolonge l’autre',
  );
  assert.equal(
    differenceBetween(
      film('Le Seigneur des anneaux : Les Deux Tours', 2002),
      film('Le Seigneur des anneaux : Le Retour du roi', 2003),
    ),
    'fins de titre différentes',
  );
  assert.equal(differenceBetween(film('Inception (film)', 2010), film('Inception', 2010)), null);
  const place = (title: string, subtitle: string | null) => ({
    title,
    subtitle,
    year: null,
    typeId: 5,
  });
  assert.equal(differenceBetween(place('Tokyo, Japon', null), place('Tokyo', 'Japon')), null);
});

test('les fusions séparent les homonymes et trouvent les titres proches', () => {
  const items = [
    item({ title: 'La vie est belle', year: 1946, subtitle: '1946' }),
    item({ title: 'La vie est belle', year: 1997, subtitle: '1997' }),
    item({ title: 'Billie Jean', typeId: 4, subtitle: 'Michael Jackson', bentoCount: 3 }),
    item({ title: 'billie jean', typeId: 4, status: 'pending' }),
    item({ title: 'Kaamelott', typeId: 2, year: 2005 }),
    item({ title: 'Kaamelot', typeId: 2, status: 'pending' }),
    item({ title: 'Rocky 2' }),
    item({ title: 'Rocky 3' }),
    item({ title: 'Ancien', status: 'merged' }),
    item({ title: 'ancien' }),
    item({ title: 'The Legend of Zelda: Breath of the Wild', typeId: 6, bentoCount: 2 }),
    item({ title: 'Zelda breath of the wild', typeId: 6, status: 'pending' }),
    item({ title: 'Hollow Knight', typeId: 6 }),
    item({ title: 'Hollow Knight: Silksong', typeId: 6 }),
    item({ title: 'Raclette', typeId: 8 }),
    item({ title: 'Fondue savoyarde', typeId: 8 }),
    item({ title: 'Raclette savoyarde', typeId: 8, status: 'pending' }),
  ];
  const s = findMergeSuggestions(items);
  assert.equal(s.length, 3);
  assert.deepEqual(
    s[2]!.items.map((i) => i.title),
    ['The Legend of Zelda: Breath of the Wild', 'Zelda breath of the wild'],
  );
  assert.equal(s[0]!.kind, 'exact');
  assert.deepEqual(
    s[0]!.items.map((i) => i.title),
    ['Billie Jean', 'billie jean'],
  );
  assert.equal(s[1]!.kind, 'proche');
  assert.deepEqual(
    s[1]!.items.map((i) => i.title),
    ['Kaamelott', 'Kaamelot'],
  );
});

// Cas repris de l'ancienne détection au titre exact (`findDuplicateGroups`, retirée).
test('les fusions au même titre : types, statuts et item gardé', () => {
  // Avant le chantier 15, un même vidéaste existait comme artiste et comme créateur.
  const persons = findMergeSuggestions([
    item({ id: 'jdg-a', title: 'Joueur du Grenier', typeId: 3, bentoCount: 3 }),
    item({ id: 'jdg-b', title: 'joueur du grenier', typeId: 3, bentoCount: 1 }),
    item({ title: 'Amixem', typeId: 3 }),
  ]);
  assert.deepEqual(persons.map((g) => g.items.map((i) => i.id)), [['jdg-a', 'jdg-b']]);
  assert.equal(
    findMergeSuggestions([item({ title: 'Arcane', typeId: 2 }), item({ title: 'Arcane', typeId: 3 })]).length,
    0,
  );
  assert.equal(
    findMergeSuggestions([
      item({ title: 'Queen', typeId: 3 }),
      item({ title: 'Queen', typeId: 3, status: 'merged' }),
      item({ title: 'Queen', typeId: 3, status: 'rejected' }),
    ]).length,
    0,
  );
  const [orelsan] = findMergeSuggestions([
    item({ id: 'brouillon', title: 'Orelsan', typeId: 3, status: 'draft', bentoCount: 9 }),
    item({ id: 'recent', title: 'Orelsan', typeId: 3, createdAt: '2026-09-01T00:00:00Z', imageUrl: 'x' }),
    item({ id: 'ancien', title: 'Orelsan', typeId: 3, createdAt: '2026-05-01T00:00:00Z', imageUrl: 'x' }),
    item({ id: 'pose', title: 'Orelsan', typeId: 3, bentoCount: 2 }),
  ]);
  assert.deepEqual(
    orelsan?.items.map((i) => i.id),
    ['pose', 'ancien', 'recent', 'brouillon'],
  );
});

test('une proposition montre les items validés qui lui ressemblent', () => {
  const pool = [
    item({ title: 'Inception', year: 2010 }),
    item({ title: 'Interstellar' }),
    item({ title: 'Inception', status: 'draft' }),
  ];
  const hits = lookalikesFor(
    { id: 'x', title: 'Inception (film)', subtitle: null, year: null, typeId: 1 },
    pool,
  );
  assert.deepEqual(
    hits.map((h) => h.item.title),
    ['Inception'],
  );
  assert.equal(hits[0]!.warning, null);
  assert.equal(hits[0]!.likely, true);
  const sequel = lookalikesFor(
    { id: 'y', title: 'Rocky 2', subtitle: null, year: null, typeId: 1 },
    [item({ title: 'Rocky 3' })],
  );
  assert.equal(sequel[0]!.warning, 'numérotation différente');
  assert.equal(sequel[0]!.likely, false);
  // Un mot en commun ne fait pas un doublon.
  const dish = lookalikesFor(
    { id: 'z', title: 'Raclette savoyarde', subtitle: null, year: null, typeId: 8 },
    [item({ title: 'Fondue savoyarde', typeId: 8 })],
  );
  assert.equal(dish[0]?.likely ?? false, false);
  // Un titre abrégé, mais dont tous les mots sont dans l'autre, en est un.
  const zelda = lookalikesFor(
    { id: 'w', title: 'Zelda breath of the wild', subtitle: null, year: null, typeId: 6 },
    [item({ title: 'The Legend of Zelda: Breath of the Wild', subtitle: 'Nintendo', typeId: 6 })],
  );
  assert.equal(zelda[0]!.likely, true);
});

test('un titre contenu dans l’autre, sous-titre compris', () => {
  const it = (title: string, subtitle: string | null = null) => ({ title, subtitle });
  assert.equal(titleContained(it('Tokyo, Japon'), it('Tokyo', 'Japon')), true);
  assert.equal(
    titleContained(it('Shape of you - Ed Sheeran'), it('Shape of You', 'Ed Sheeran')),
    true,
  );
  assert.equal(titleContained(it('Inception (film)'), it('Inception')), true);
  assert.equal(titleContained(it('Love'), it('Crazy, Stupid, Love')), false);
  assert.equal(titleContained(it('Raclette savoyarde'), it('Fondue savoyarde')), false);
});

test('les images à ajouter mettent en tête ce que les bentos portent', () => {
  const list = imagePriority([
    item({ title: 'a', bentoCount: 0, createdAt: '2026-12-01T10:00:00Z' }),
    item({ title: 'b', bentoCount: 4 }),
    item({ title: 'c', imageUrl: 'x' }),
    item({ title: 'd', status: 'draft' }),
  ]);
  assert.deepEqual(
    list.map((i) => i.title),
    ['b', 'a'],
  );
});

test('les nouveautés se rangent par jour, en heure de Paris', () => {
  const now = new Date('2026-12-01T20:00:00Z');
  const groups = recentByDay(
    [
      item({ title: 'ce soir', createdAt: '2026-12-01T19:00:00Z' }),
      item({ title: 'hier', createdAt: '2026-11-30T10:00:00Z' }),
      item({ title: 'vieux', createdAt: '2026-10-01T10:00:00Z' }),
    ],
    now,
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ["Aujourd'hui", 'Hier'],
  );
  assert.equal(groups[0]!.items[0]!.title, 'ce soir');
});
