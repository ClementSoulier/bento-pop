import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  agendaChoices,
  fairDatesLabel,
  fairDays,
  fairPhase,
  fairWarnings,
  fairsError,
  fillDays,
  shiftFair,
  standGestures,
  standLink,
  stockSplit,
  validateFair,
  type FairForm,
} from './fairs';

/** Chantier 46, lot 3 : les règles de la fiche d'un salon (§6 de `docs/UX-46-EVENEMENTS.md`). */

const V1 = '11111111-1111-4111-8111-111111111111';
const V2 = '22222222-2222-4222-8222-222222222222';
const NAMES = new Map([
  [V1, 'Popy au stand'],
  [V2, 'Popy en cosplay'],
]);
const FORM: FairForm = {
  agendaId: '',
  name: ' Japan  Expo 2027 ',
  place: 'Paris Nord Villepinte',
  stand: '',
  startsOn: '2027-07-08',
  endsOn: '2027-07-11',
  logoUrl: '',
  days: [
    { vignetteId: V1, day: '2027-07-08', total: '200', cards: '50' },
    { vignetteId: V2, day: '', total: '', cards: '' },
  ],
};
const refused = (patch: Partial<FairForm>) => {
  const res = validateFair({ ...FORM, ...patch }, NAMES);
  return res.ok ? 'accepté' : res.error;
};

test('les jours d’un salon, un changement de mois compris', () => {
  assert.deepEqual(fairDays('2027-06-30', '2027-07-02'), [
    '2027-06-30',
    '2027-07-01',
    '2027-07-02',
  ]);
  assert.deepEqual(fairDays('2027-07-08', '2027-07-08'), ['2027-07-08']);
  assert.deepEqual(fairDays('2027-07-08', '2027-07-07'), []);
  assert.deepEqual(fairDays('2027-07-08', '2027-07-17'), []);
  assert.deepEqual(fairDays('', '2027-07-07'), []);
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(fairDatesLabel('2027-07-08', '2027-07-11'), 'du 8 juillet 2027 au 11 juillet 2027');
});

test('avant, pendant, après, au jour de Paris', () => {
  const fair = { startsOn: '2027-07-08', endsOn: '2027-07-11' };
  assert.equal(fairPhase(fair, new Date('2027-07-07T21:59:00Z')), 'before');
  assert.equal(fairPhase(fair, new Date('2027-07-07T22:00:00Z')), 'during');
  assert.equal(fairPhase(fair, new Date('2027-07-11T22:00:00Z')), 'after');
});

test('l’agenda : les jours qui se suivent ne font qu’un salon', () => {
  const row = (id: string, date: string, title = 'Japan Expo') => ({
    id,
    date,
    title,
    place: 'Villepinte',
    stand: 'K120',
  });
  assert.deepEqual(
    agendaChoices([
      row('c', '2027-07-09'),
      row('a', '2027-07-08'),
      row('b', '2027-07-09', 'Comic Con'),
      row('d', '2027-07-10', ' japan expo'),
      row('e', '2028-07-06'),
    ]).map((c) => [c.id, c.startsOn, c.endsOn]),
    [
      ['e', '2028-07-06', '2028-07-06'],
      ['b', '2027-07-09', '2027-07-09'],
      ['a', '2027-07-08', '2027-07-10'],
    ],
  );
});

test('la fiche se range : espaces, stand vide, légendaire sans jour laissée de côté', () => {
  const res = validateFair(FORM, NAMES);
  assert.deepEqual(res, {
    ok: true,
    value: {
      agendaId: null,
      name: 'Japan Expo 2027',
      place: 'Paris Nord Villepinte',
      stand: null,
      startsOn: '2027-07-08',
      endsOn: '2027-07-11',
      logoUrl: null,
      days: [{ vignetteId: V1, day: '2027-07-08', total: 200, cards: 50 }],
    },
  });
});

test('ce qui ne tient pas est dit avec ses mots', () => {
  assert.match(refused({ name: 'Japan Expo Paris 2027' }), /18 signes/);
  assert.equal(refused({ name: ' ' }), 'Le nom du salon manque.');
  assert.equal(refused({ endsOn: '2027-07-07' }), 'Le dernier jour tombe avant le premier.');
  assert.match(refused({ endsOn: '2027-07-30' }), /9 jours au plus/);
  assert.equal(refused({ startsOn: '2027-02-30' }), 'Le premier jour n’est pas une date.');
  const day = (patch: object) => [{ ...FORM.days[0]!, ...patch }];
  assert.equal(
    refused({ days: day({ day: '2027-07-20' }) }),
    'Popy au stand : son jour n’est pas un jour du salon.',
  );
  assert.equal(
    refused({ days: day({ cards: '201' }) }),
    'Popy au stand : plus de cartes que d’exemplaires.',
  );
  assert.match(refused({ days: day({ total: '0' }) }), /entre 1 et 9999/);
  assert.match(refused({ days: day({ total: '12,5' }) }), /entre 1 et 9999/);
  assert.equal(
    refused({ days: [FORM.days[0]!, { ...FORM.days[0]!, vignetteId: V2 }] }),
    'Popy au stand et Popy en cosplay ont le même jour : une seule légendaire par jour.',
  );
});

test('les numéros : les premiers au QR, les derniers aux cartes (D33)', () => {
  assert.equal(stockSplit(200, 50), '1 à 150 au QR, 151 à 200 en cartes');
  assert.equal(stockSplit(200, 0), '1 à 200 au QR');
  assert.equal(stockSplit(50, 50), '1 à 50 en cartes');
  assert.equal(stockSplit(10, 11), '');
});

test('les jours libres se remplissent dans l’ordre, avec le tirage habituel', () => {
  const days = fillDays(
    [
      { vignetteId: V1, day: '', total: '', cards: '' },
      { vignetteId: V2, day: '2027-07-08', total: '30', cards: '0' },
    ],
    '2027-07-08',
    '2027-07-09',
  );
  assert.deepEqual(days, [
    { vignetteId: V1, day: '2027-07-09', total: '200', cards: '50' },
    { vignetteId: V2, day: '2027-07-08', total: '30', cards: '0' },
  ]);
});

test('le premier jour change : tout le salon suit', () => {
  const moved = shiftFair(FORM, '2027-07-01');
  assert.equal(moved.endsOn, '2027-07-04');
  assert.deepEqual(
    moved.days.map((d) => d.day),
    ['2027-07-01', ''],
  );
  assert.equal(shiftFair({ ...FORM, startsOn: '' }, '2027-07-01').endsOn, '2027-07-11');
});

test('l’écran : ses gestes selon son état, son lien', () => {
  assert.deepEqual(
    standGestures('live').map((g) => g.to),
    ['paused', 'stopped'],
  );
  assert.deepEqual(
    standGestures('stopped').map((g) => g.to),
    ['live'],
  );
  assert.equal(standLink('https://bento-pop.com/', 'abc'), 'https://bento-pop.com/stand/abc');
});

test('ce qui bloquerait le matin du salon se lit avant', () => {
  const ready = {
    collectionOn: true,
    codesOn: true,
    released: true,
    statusLabel: 'Publiée',
    legendaries: [{ name: 'Popy au stand', day: '2027-07-08' }],
    openDays: ['2027-07-08'],
  };
  assert.deepEqual(fairWarnings(ready), []);
  assert.match(
    fairWarnings({ ...ready, collectionOn: false, codesOn: false })[0] ?? '',
    /collection/,
  );
  assert.equal(fairWarnings({ ...ready, collectionOn: false, codesOn: false }).length, 1);
  assert.match(fairWarnings({ ...ready, released: false })[0] ?? '', /pas sortie/);
  assert.deepEqual(fairWarnings({ ...ready, legendaries: [] }), [
    'La série n’a pas encore de légendaire.',
  ]);
  assert.deepEqual(
    fairWarnings({
      ...ready,
      legendaries: [...ready.legendaries, { name: 'Popy en cosplay', day: null }],
      openDays: ['2027-07-08', '2027-07-09'],
    }),
    [
      'Popy en cosplay n’a pas de jour : personne ne pourra l’obtenir.',
      'Aucune vignette ce jour-là, l’écran y restera en pause : ven. 9 juil.',
    ],
  );
});

test('les refus de la base deviennent des phrases', () => {
  assert.equal(
    fairsError({
      message: 'vignette_event_days : le tirage est figé, des numéros sont déjà partis',
    }),
    'Le tirage est figé, des numéros sont déjà partis.',
  );
  assert.match(
    fairsError({ code: '23505', message: 'key "vignette_event_days_one_per_day"' }),
    /une seule par jour/,
  );
  assert.match(fairsError({ code: 'PGRST202', message: 'x' }), /20261212200000_evenements\.sql/);
});
