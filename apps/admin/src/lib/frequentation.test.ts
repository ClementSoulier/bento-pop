import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFirstReturns,
  buildReturnRows,
  buildWeekBlocks,
  buildWeekColumns,
  cameSentence,
  chartScale,
  firstWeekSentence,
  isStale,
  latestWithDay,
  loadFrequentation,
  loadStreaks,
  mondayOf,
  monthsLabel,
  newcomersText,
  parsePeriod,
  periodFrom,
  periodHref,
  setMemberCounted,
  showsOlderDays,
  streakText,
  shortDay,
  sweptMoment,
  visitsHint,
  visitsText,
  FrequentationNotMigrated,
  type FrequentationJson,
} from './frequentation';
import type { MobileClient } from './collection';

const month = (key: string, n: Partial<FrequentationJson['months'][number]> = {}) => ({
  month: `${key}-01`,
  arrived: 0,
  d1_of: 0,
  d1_back: 0,
  w1_of: 0,
  w1_back: 0,
  m2_of: 0,
  m2_back: 0,
  ...n,
});

const firsts = (n: Partial<FrequentationJson['firsts']> = {}): FrequentationJson['firsts'] => ({
  members: 0,
  d1: 0,
  d2_6: 0,
  d7_13: 0,
  d14_29: 0,
  d30: 0,
  none: 0,
  none_recent: 0,
  ...n,
});

describe('la période', () => {
  it('lit l’adresse, et se rabat sur cinq semaines', () => {
    assert.equal(parsePeriod('3-mois'), '3-mois');
    assert.equal(parsePeriod(['tout', '3-mois']), 'tout');
    assert.equal(parsePeriod(undefined), '5-semaines');
    assert.equal(parsePeriod('n’importe quoi'), '5-semaines');
    assert.equal(periodHref('5-semaines'), '/frequentation');
    assert.equal(parsePeriod(periodHref('tout').split('=')[1]), 'tout');
  });

  it('part d’un lundi, la semaine en cours comprise', () => {
    // Mardi 15 décembre 2026 : cinq semaines remontent au lundi 16 novembre.
    assert.equal(periodFrom('5-semaines', '2026-12-15'), '2026-11-16');
    assert.equal(periodFrom('5-semaines', '2026-12-14'), '2026-11-16');
    assert.equal(periodFrom('5-semaines', '2026-12-13'), '2026-11-09');
    assert.equal(periodFrom('3-mois', '2026-12-15'), '2026-09-21');
    assert.equal(periodFrom('tout', '2026-12-15'), null);
  });

  it('ne glisse d’aucun jour aux changements d’heure et d’année', () => {
    assert.equal(mondayOf('2026-10-25'), '2026-10-19');
    assert.equal(mondayOf('2027-03-28'), '2027-03-22');
    assert.equal(mondayOf('2027-01-01'), '2026-12-28');
  });
});

describe('les visites', () => {
  const data = {
    since: '2026-12-07',
    today: '2026-12-15',
    days: [
      { day: '2026-12-07', came: 1, acted: 1 },
      { day: '2026-12-14', came: 9, acted: 8 },
      { day: '2026-12-15', came: 6, acted: 5 },
    ],
    weeks: [
      {
        week: '2026-12-14',
        members: 12,
        members_acted: 11,
        newcomers: 4,
        visits: 15,
        visits_idle: 2,
      },
    ],
  };

  it('sept colonnes par semaine, les jours vides et ceux à venir compris', () => {
    const [before, current] = buildWeekBlocks(data);
    assert.equal(before?.days.length, 7);
    assert.deepEqual(
      before?.days.map((d) => d.came),
      [1, 0, 0, 0, 0, 0, 0],
    );
    assert.deepEqual(
      current?.days.map((d) => d.future),
      [false, false, true, true, true, true, true],
    );
    assert.equal(current?.days[0]?.title, 'Lundi 14 décembre');
    assert.equal(current?.days[1]?.title, 'Mardi 15 décembre, en cours');
    assert.deepEqual(current?.days[0]?.lines, ['9 membres venus, 8 ont fait quelque chose']);
  });

  it('écrit les nombres de chaque semaine, même vide', () => {
    const [before, current] = buildWeekBlocks(data);
    assert.deepEqual(
      [before?.members, before?.newcomers, before?.label, before?.visits],
      ['0 membre', 'aucun nouveau', 'semaine du 7 déc.', 'aucune visite'],
    );
    assert.deepEqual(
      [current?.members, current?.newcomers, current?.label, current?.visits],
      ['12 membres', 'dont 4 nouveaux', 'en cours, du 14 déc.', '15 visites, 2 sans geste'],
    );
  });

  it('une colonne par semaine sur une longue période, le mois à sa première', () => {
    const columns = buildWeekColumns({ ...data, since: '2026-11-23' });
    assert.deepEqual(
      columns.map((c) => [c.tick, c.month, c.came]),
      [
        ['23', 'nov.', 0],
        ['30', null, 0],
        ['7', 'déc.', 0],
        ['14', null, 12],
      ],
    );
    assert.deepEqual(columns[0]?.lines, ['personne']);
    assert.equal(columns[3]?.title, 'Semaine du 14 décembre, en cours');
    assert.deepEqual(columns[3]?.lines, [
      '12 membres venus, 11 ont fait quelque chose',
      'dont 4 nouveaux',
      '15 visites, 2 sans geste',
    ]);
  });

  it('accorde ses phrases', () => {
    assert.equal(cameSentence(0, 0), 'personne');
    assert.equal(cameSentence(1, 0), '1 membre venu, sans rien faire');
    assert.equal(cameSentence(1, 1), '1 membre venu, qui a fait quelque chose');
    assert.equal(cameSentence(3, 0), '3 membres venus, sans rien faire');
    assert.equal(cameSentence(3, 1), '3 membres venus, 1 a fait quelque chose');
    assert.equal(cameSentence(3, 3), '3 membres venus, tous ont fait quelque chose');
    assert.equal(newcomersText(1), 'dont 1 nouveau');
    assert.equal(visitsText(1, 0), '1 visite, toujours un geste');
  });

  it('passe aux barres dès qu’une colonne dépasse vingt, pour toutes', () => {
    assert.deepEqual(chartScale([{ came: 20 }, { came: 3 }]), { squares: true, max: 20 });
    assert.deepEqual(chartScale([{ came: 21 }, { came: 3 }]), { squares: false, max: 21 });
    assert.deepEqual(chartScale([]), { squares: true, max: 0 });
    assert.equal(visitsHint(true, true), 'un carré, un membre venu ce jour-là');
    assert.equal(visitsHint(false, false), 'les membres venus chaque semaine');
  });
});

describe('les retours', () => {
  const months = [
    month('2026-12', { arrived: 16, d1_of: 12, d1_back: 6, w1_of: 2, w1_back: 1 }),
    month('2026-11', { arrived: 24, d1_of: 24, d1_back: 6, w1_of: 24, w1_back: 5 }),
    month('2026-10', {
      arrived: 6,
      d1_of: 6,
      d1_back: 2,
      w1_of: 6,
      w1_back: 2,
      m2_of: 4,
      m2_back: 1,
    }),
    month('2026-09', { arrived: 15, d1_of: 15, d1_back: 1, m2_of: 15 }),
    month('2026-08', { arrived: 29, d1_of: 29, d1_back: 11 }),
    month('2026-07', { arrived: 4, d1_of: 4, d1_back: 1, m2_of: 4, m2_back: 1 }),
    month('2026-05', { arrived: 8, d1_of: 8, d1_back: 1, m2_of: 8, m2_back: 1 }),
  ];
  const data = { today: '2026-12-15', months };

  it('cinq mois un par un, les anciens ensemble', () => {
    const rows = buildReturnRows(data, false);
    assert.deepEqual(
      rows.map((r) => [r.label, r.arrived]),
      [
        ['Décembre', 16],
        ['Novembre', 24],
        ['Octobre', 6],
        ['Septembre', 15],
        ['Août', 29],
        ['Mai à juillet', 12],
      ],
    );
    assert.deepEqual(rows[5]?.nextDay, { back: 2, of: 12 });
    assert.deepEqual(rows[5]?.secondMonth, { back: 2, of: 12 });
    assert.deepEqual(
      rows.map((r) => r.current),
      [true, false, false, false, false, false],
    );
  });

  it('« Tout » les détaille, dans l’ordre même si la base les mélange', () => {
    const rows = buildReturnRows({ ...data, months: [...months].reverse() }, true);
    assert.equal(rows.length, 7);
    assert.equal(rows[0]?.label, 'Décembre');
    assert.equal(rows[6]?.label, 'Mai');
  });

  it('ne regroupe pas un mois tout seul', () => {
    const rows = buildReturnRows({ ...data, months: months.slice(0, 6) }, false);
    assert.equal(rows[5]?.label, 'Juillet');
  });

  it('dit « trop tôt » quand aucun délai n’est passé, et zéro quand personne n’est revenu', () => {
    const rows = buildReturnRows(data, false);
    assert.equal(rows[0]?.secondMonth, null);
    assert.deepEqual(rows[3]?.secondMonth, { back: 0, of: 15 });
  });

  it('ajoute l’année quand ce n’est pas celle-ci', () => {
    assert.equal(monthsLabel('2026-12-01', '2026-12-01', '2027-01-04'), 'Décembre 2026');
    assert.equal(monthsLabel('2026-05-01', '2026-08-01', '2027-01-04'), 'Mai à août 2026');
    assert.equal(monthsLabel('2026-05-01', '2027-01-01', '2027-06-04'), 'Mai 2026 à janvier 2027');
  });

  it('range les premiers retours, et retient ceux de la première semaine', () => {
    const n = firsts({
      members: 102,
      d1: 28,
      d2_6: 13,
      d7_13: 3,
      d30: 3,
      none: 55,
      none_recent: 9,
    });
    const rows = buildFirstReturns(n);
    assert.deepEqual(
      rows.map((r) => r.members),
      [28, 13, 3, 0, 3, 55],
    );
    assert.equal(
      rows.reduce((total, r) => total + r.members, 0),
      n.members,
    );
    assert.equal(rows[5]?.note, 'dont 9 inscrits depuis moins d’une semaine');
    assert.equal(firstWeekSentence(n), '41 des 47 membres revenus l’ont fait dans les six jours.');
  });

  it('accorde la phrase des premiers retours', () => {
    assert.equal(firstWeekSentence(firsts({ members: 3, none: 3 })), null);
    assert.equal(
      firstWeekSentence(firsts({ members: 1, d1: 1 })),
      'Le seul membre revenu l’a fait dans les six jours.',
    );
    assert.equal(
      firstWeekSentence(firsts({ members: 1, d30: 1 })),
      'Le seul membre revenu l’a fait après plus de six jours.',
    );
    assert.equal(
      firstWeekSentence(firsts({ members: 4, d1: 1, d30: 3 })),
      '1 des 4 membres revenus l’a fait dans les six jours.',
    );
    assert.equal(
      firstWeekSentence(firsts({ members: 2, d1: 2 })),
      'Les 2 membres revenus l’ont tous fait dans les six jours.',
    );
    assert.equal(
      firstWeekSentence(firsts({ members: 2, d30: 2 })),
      'Aucun des 2 membres revenus ne l’a fait dans les six jours.',
    );
    assert.equal(buildFirstReturns(firsts())[5]?.note, null);
  });
});

describe('le relevé', () => {
  it('est arrêté au-delà de trois heures, ou s’il n’est jamais passé', () => {
    const now = new Date('2026-12-15T14:07:00Z');
    assert.equal(isStale('2026-12-15T11:07:00Z', now), false);
    assert.equal(isStale('2026-12-15T11:06:59Z', now), true);
    assert.equal(isStale(null, now), true);
  });

  it('dit son heure à Paris', () => {
    assert.equal(sweptMoment('2026-12-15T13:07:00Z'), '15 décembre à 14 h 07');
    assert.equal(sweptMoment('2026-07-01T22:07:00Z'), '2 juillet à 0 h 07');
    assert.equal(sweptMoment('2027-01-01T08:00:00Z'), '1er janvier à 9 h 00');
    assert.equal(shortDay('2026-06-01'), '1er juin');
    assert.equal(shortDay('2026-12-11'), '11 déc.');
  });

  it('prévient tant que la période commence avant la mise en service', () => {
    assert.equal(showsOlderDays({ since: '2026-12-14', started_on: '2026-12-21' }), true);
    assert.equal(showsOlderDays({ since: '2026-12-21', started_on: '2026-12-21' }), false);
  });
});

describe('les jours d’affilée', () => {
  it('ne se disent qu’à partir de deux', () => {
    assert.equal(streakText(0), null);
    assert.equal(streakText(1), null);
    assert.equal(streakText(2), '2 jours d’affilée');
  });

  it('la dernière visite prend le plus récent des deux, au jour de Paris', () => {
    const seen = '2026-12-14T23:30:00Z'; // le 15 à 0 h 30, à Paris
    assert.equal(latestWithDay(seen, '2026-12-15'), seen);
    assert.equal(latestWithDay(seen, '2026-12-14'), seen);
    assert.equal(latestWithDay(seen, null), seen);
    assert.equal(latestWithDay(seen, '2026-12-16')?.slice(0, 10), '2026-12-16');
    assert.equal(latestWithDay(null, '2026-12-16')?.slice(0, 10), '2026-12-16');
    assert.equal(latestWithDay(null, null), null);
  });
});

describe('la base', () => {
  type Reply = { data: unknown; error: { code?: string; message: string } | null };
  const fake = (reply: (name: string, args: Record<string, unknown>) => Reply) =>
    ({
      rpc: async (name: string, args: Record<string, unknown>) => reply(name, args),
    }) as unknown as MobileClient;
  const missing = { data: null, error: { code: 'PGRST202', message: 'introuvable' } };

  it('avant la migration : la page le sait, la liste s’en passe', async () => {
    await assert.rejects(
      loadFrequentation(
        fake(() => missing),
        'tout',
      ),
      FrequentationNotMigrated,
    );
    assert.equal(
      await loadStreaks(
        fake(() => missing),
        ['a'],
      ),
      null,
    );
  });

  it('une vraie erreur ne passe pas pour une migration absente', async () => {
    const broken = fake(() => ({ data: null, error: { code: '57014', message: 'délai dépassé' } }));
    await assert.rejects(loadFrequentation(broken, 'tout'), /délai dépassé/);
    await assert.rejects(loadStreaks(broken, ['a']), /délai dépassé/);
  });

  it('demande les comptes par paquets de cinq cents, sans en perdre', async () => {
    const sizes: number[] = [];
    const db = fake((_, args) => {
      const users = args.p_users as string[];
      sizes.push(users.length);
      return { data: users.map((user_id) => ({ user_id })), error: null };
    });
    const ids = Array.from({ length: 1_201 }, (_, i) => `u${i}`);
    assert.equal((await loadStreaks(db, ids))?.size, 1_201);
    assert.deepEqual(sizes, [500, 500, 201]);
  });

  it('traduit un membre disparu, et dit si rien n’a changé', async () => {
    const gone = fake(() => ({
      data: null,
      error: { code: 'P0002', message: 'member_not_found' },
    }));
    assert.match(JSON.stringify(await setMemberCounted(gone, 'a', false)), /introuvable/);
    assert.deepEqual(
      await setMemberCounted(
        fake(() => ({ data: false, error: null })),
        'a',
        false,
      ),
      {
        ok: true,
        changed: false,
      },
    );
  });
});
