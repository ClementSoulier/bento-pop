import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type AccountCapsule,
  type PoolSeries,
  capsulePool,
  capsuleReason,
  CAPSULES_NOT_MIGRATED,
  capsulesError,
  editionProvenance,
  editionVignetteName,
  isCapsuleRarity,
  monthBoxName,
  monthKey,
  parisMidnight,
  parisWeekStart,
  percent,
  pickMonthBox,
  poolAlerts,
  poolExclusion,
  previousWeekStart,
  summarizeActivity,
  thousandCapsules,
} from './capsules';
import { CAPSULE_REASON_MAX, capsuleDetailMax, composeCapsuleMotif } from './collection-reasons';

// Mercredi 9 décembre 2026, 11 h à Paris.
const maintenant = new Date('2026-12-09T10:00:00Z');

const serie = (over: Partial<PoolSeries> = {}): PoolSeries => ({
  id: 's-1',
  name: 'Les mascottes',
  kind: 'permanent',
  status: 'published',
  publishAt: null,
  inCapsules: true,
  vignettes: [],
  ...over,
});

const v = (id: string, number: number, rarity: PoolSeries['vignettes'][number]['rarity']) => ({
  id,
  number,
  name: `Vignette ${number}`,
  rarity,
});

const proche = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('ce qui est en jeu dans les capsules (§6.2)', () => {
  it('une série permanente cochée et sortie, et elle seule', () => {
    assert.equal(poolExclusion(serie(), maintenant), null);
    assert.equal(poolExclusion(serie({ kind: 'edition' }), maintenant), 'pas une série permanente');
    assert.equal(poolExclusion(serie({ inCapsules: false }), maintenant), 'pas cochée');
    assert.equal(poolExclusion(serie({ status: 'draft' }), maintenant), 'en brouillon');
    assert.equal(poolExclusion(serie({ status: 'retired' }), maintenant), 'retirée');
    assert.equal(
      poolExclusion(serie({ status: 'scheduled', publishAt: '2026-12-10T17:00:00Z' }), maintenant),
      'pas encore sortie',
    );
    assert.equal(
      poolExclusion(serie({ status: 'scheduled', publishAt: '2026-12-09T09:00:00Z' }), maintenant),
      null,
      'programmée et l’heure passée : sortie (D7 du 43)',
    );
  });

  it('les vignettes en jeu dans l’ordre de l’album, sans les légendaires', () => {
    const pool = capsulePool(
      [
        serie({ vignettes: [v('b', 2, 'rare'), v('a', 1, 'common'), v('l', 3, 'legendary')] }),
        serie({ id: 's-2', inCapsules: false, vignettes: [v('x', 1, 'shiny')] }),
      ],
      maintenant,
    );
    assert.deepEqual(
      pool.vignettes.map((p) => [p.id, p.seriesId]),
      [
        ['a', 's-1'],
        ['b', 's-1'],
      ],
    );
    assert.deepEqual(pool.counts, { common: 1, rare: 1, shiny: 0 });
    assert.equal(isCapsuleRarity('legendary'), false);
  });

  it('les alertes : rien en jeu, ou une rareté vide et où va sa part (D9)', () => {
    assert.equal(poolAlerts({ common: 0, rare: 0, shiny: 0 }).length, 1);
    assert.match(poolAlerts({ common: 0, rare: 0, shiny: 0 })[0] ?? '', /^Aucune vignette en jeu/);
    assert.deepEqual(poolAlerts({ common: 2, rare: 1, shiny: 0 }), [
      'Aucune vignette brillante en jeu : sa part, 3 %, va aux rares.',
    ]);
    assert.deepEqual(poolAlerts({ common: 2, rare: 0, shiny: 0 }), [
      'Aucune vignette rare en jeu : sa part, 12 %, va aux courantes.',
      'Aucune vignette brillante en jeu : sa part, 3 %, va aux courantes.',
    ]);
    assert.deepEqual(poolAlerts({ common: 0, rare: 0, shiny: 4 }), [
      'Aucune vignette courante en jeu : sa part, 85 %, va aux brillantes.',
      'Aucune vignette rare en jeu : sa part, 12 %, va aux brillantes.',
    ]);
    assert.deepEqual(poolAlerts({ common: 3, rare: 2, shiny: 1 }), []);
  });

  it('sur 1 000 capsules : exact, d’après la règle partagée (D23)', () => {
    const pool = capsulePool(
      [serie({ vignettes: [v('a', 1, 'common'), v('b', 2, 'common'), v('c', 3, 'rare')] })],
      maintenant,
    );
    const mille = thousandCapsules(pool);
    assert.deepEqual(mille.byRarity, { common: 850, rare: 150, shiny: 0 });
    assert.deepEqual(
      mille.rows.map((r) => r.id),
      ['a', 'b', 'c'],
    );
    assert.ok(proche(mille.rows[0]?.chance ?? 0, 0.425));
    assert.ok(proche(mille.rows[0]?.outOf ?? 0, 425));
    assert.ok(proche(mille.rows[2]?.outOf ?? 0, 150));
    const total = mille.rows.reduce((n, r) => n + r.outOf, 0);
    assert.ok(proche(total, 1000), 'les vignettes en jeu se partagent toutes les capsules');
  });

  it('les pourcentages, à la française', () => {
    assert.equal(percent(0.85), '85 %');
    assert.equal(percent(1 / 3), '33,33 %');
  });
});

describe('la semaine et le mois, heure de Paris (D6)', () => {
  it('le lundi 0 h de la semaine', () => {
    assert.equal(parisWeekStart(maintenant).toISOString(), '2026-12-06T23:00:00.000Z');
    // Dimanche 23 h 30 : encore la même semaine.
    assert.equal(
      parisWeekStart(new Date('2026-12-13T22:30:00Z')).toISOString(),
      '2026-12-06T23:00:00.000Z',
    );
    // Lundi 0 h pile : la suivante.
    assert.equal(
      parisWeekStart(new Date('2026-12-13T23:00:00Z')).toISOString(),
      '2026-12-13T23:00:00.000Z',
    );
  });

  it('à travers les changements d’heure', () => {
    // Le passage à l'heure d'été, dimanche 28 mars 2027.
    const ete = parisWeekStart(new Date('2027-03-31T12:00:00Z'));
    assert.equal(ete.toISOString(), '2027-03-28T22:00:00.000Z');
    assert.equal(previousWeekStart(ete).toISOString(), '2027-03-21T23:00:00.000Z');
    // Le retour à l'heure d'hiver, dimanche 31 octobre 2027.
    const hiver = parisWeekStart(new Date('2027-11-02T12:00:00Z'));
    assert.equal(hiver.toISOString(), '2027-10-31T23:00:00.000Z');
    assert.equal(previousWeekStart(hiver).toISOString(), '2027-10-24T22:00:00.000Z');
    assert.equal(parisMidnight(2027, 10, 31).toISOString(), '2027-10-30T22:00:00.000Z');
  });

  it('le mois d’une sortie, et le nom de sa boîte', () => {
    assert.equal(monthKey('2027-01-31T23:30:00Z'), '2027-02');
    assert.equal(monthBoxName('2027-01-18T17:00:00Z'), 'Éditions de janvier 2027');
    assert.equal(monthBoxName('2027-04-05T16:00:00Z'), 'Éditions d’avril 2027');
    assert.equal(monthBoxName('2027-08-02T16:00:00Z'), 'Éditions d’août 2027');
    assert.equal(monthBoxName('2027-10-04T16:00:00Z'), 'Éditions d’octobre 2027');
    assert.equal(monthBoxName('2027-12-06T17:00:00Z'), 'Éditions de décembre 2027');
  });

  it('la provenance et le nom d’une vignette d’édition', () => {
    assert.equal(editionProvenance('2027-01-18T17:00:00Z'), 'Édition du lundi 18 janvier');
    assert.equal(editionVignetteName('  Le Bento   du Nouvel An '), 'Le Bento du Nouvel An');
    const long = 'Les films que personne n’a vus mais que tout le monde cite';
    assert.equal(Array.from(editionVignetteName(long)).length <= 40, true);
  });
});

describe('le suivi des capsules (§7.1)', () => {
  it('données et ouvertes, par provenance, cette semaine et la précédente', () => {
    const activity = summarizeActivity(
      [
        { origin: 'week', grantedAt: '2026-12-07T08:00:00Z', openedAt: '2026-12-07T09:00:00Z' },
        { origin: 'week', grantedAt: '2026-12-01T08:00:00Z', openedAt: '2026-12-08T09:00:00Z' },
        { origin: 'gift', grantedAt: '2026-12-02T08:00:00Z', openedAt: null },
        // Il y a trois semaines : hors du tableau.
        { origin: 'achievement', grantedAt: '2026-11-16T08:00:00Z', openedAt: null },
      ],
      { week: 0, streak: 2, achievement: 1, edition: 0, gift: 1 },
      maintenant,
    );
    assert.equal(activity.thisWeek, '2026-12-06T23:00:00.000Z');
    assert.equal(activity.lastWeek, '2026-11-29T23:00:00.000Z');
    assert.deepEqual(activity.byOrigin.week, {
      thisWeek: { given: 1, opened: 2 },
      lastWeek: { given: 1, opened: 0 },
      waiting: 0,
    });
    assert.deepEqual(activity.byOrigin.gift, {
      thisWeek: { given: 0, opened: 0 },
      lastWeek: { given: 1, opened: 0 },
      waiting: 1,
    });
    assert.deepEqual(activity.byOrigin.achievement, {
      thisWeek: { given: 0, opened: 0 },
      lastWeek: { given: 0, opened: 0 },
      waiting: 1,
    });
  });
});

describe('d’où vient une capsule, en clair (§7.4)', () => {
  const capsule = (over: Partial<AccountCapsule>): AccountCapsule => ({
    id: 'c-1',
    origin: 'week',
    grantedAt: '2026-12-07T08:00:00Z',
    openedAt: null,
    weekStart: null,
    weekTrigger: null,
    achievementKey: null,
    achievementTitle: null,
    editionId: null,
    editionTitle: null,
    giftReason: null,
    streakBox: null,
    gave: null,
    ...over,
  });

  it('chaque provenance', () => {
    assert.equal(
      capsuleReason(capsule({ weekStart: '2026-12-07', weekTrigger: 'publish' })),
      'Semaine du 7 décembre, un bento publié',
    );
    assert.equal(
      capsuleReason(
        capsule({
          origin: 'achievement',
          achievementKey: 'ten_comments',
          achievementTitle: 'Commentateur',
        }),
      ),
      'Succès « Commentateur »',
    );
    assert.equal(
      capsuleReason(
        capsule({ origin: 'edition', editionId: 4, editionTitle: 'Le Bento du Nouvel An' }),
      ),
      'Édition « Le Bento du Nouvel An »',
    );
    assert.equal(
      capsuleReason(capsule({ origin: 'gift', giftReason: 'Support, un souci réparé' })),
      'Support, un souci réparé',
    );
    assert.equal(
      capsuleReason(capsule({ origin: 'streak', streakBox: 0 })),
      'Trois jours d’affilée',
    );
    assert.equal(capsuleReason(capsule({ origin: 'streak', streakBox: 2 })), 'Boîte pleine n° 2');
  });
});

describe('la boîte du mois (§6.6)', () => {
  const boite = (id: string, name: string, editionIds: number[]) => ({
    id,
    name,
    status: 'draft' as const,
    publishAt: null,
    size: editionIds.length,
    editionIds,
  });
  const mois = new Map([
    [1, '2027-01'],
    [2, '2027-02'],
  ]);

  it('celle qui a déjà une édition du mois, même renommée, avant celle qui porte le nom', () => {
    const boxes = [
      boite('nom', 'Éditions de janvier 2027', []),
      boite('renommee', 'Nouvel An et compagnie', [1]),
    ];
    assert.equal(pickMonthBox(boxes, mois, '2027-01', 'Éditions de janvier 2027')?.id, 'renommee');
  });

  it('sinon celle qui porte le nom du mois, sinon aucune', () => {
    const boxes = [
      boite('fevrier', 'Éditions de février 2027', [2]),
      boite('nom', 'Éditions de janvier 2027', []),
    ];
    assert.equal(pickMonthBox(boxes, mois, '2027-01', 'Éditions de janvier 2027')?.id, 'nom');
    assert.equal(pickMonthBox(boxes, mois, '2027-03', 'Éditions de mars 2027'), null);
  });
});

describe('les refus de la base, en clair', () => {
  it('sans le nom de la table, en phrase', () => {
    assert.equal(
      capsulesError({ message: 'capsules : réservé aux comptes gardés' }),
      'Réservé aux comptes gardés.',
    );
    assert.equal(
      capsulesError({ message: 'editions : édition introuvable' }),
      'Édition introuvable.',
    );
    assert.equal(
      capsulesError({ message: 'vignettes : édition figée, la vignette a des exemplaires' }),
      'Édition figée, la vignette a des exemplaires.',
    );
  });

  it('une base sans la migration du 44 : la phrase de l’onglet Capsules (recette du lot 6)', () => {
    for (const code of ['42703', '42P01', 'PGRST205', 'PGRST202', '42883']) {
      assert.equal(
        capsulesError({ message: 'column vignette_series.in_capsules does not exist', code }),
        CAPSULES_NOT_MIGRATED,
      );
    }
    assert.equal(
      capsulesError({ message: 'autre chose', code: '23505' }),
      'Deux cases portent le même numéro.',
    );
  });
});

describe('le motif d’une capsule offerte (§7.4)', () => {
  it('un motif de la liste, sa précision', () => {
    assert.deepEqual(composeCapsuleMotif('support', ' appli  plantée '), {
      ok: true,
      motif: 'Support, un souci réparé : appli plantée',
    });
    assert.equal(composeCapsuleMotif('', 'x').ok, false);
    assert.equal(composeCapsuleMotif('autre', '  ').ok, false);
  });

  it('la place de la précision tient compte du libellé', () => {
    assert.equal(capsuleDetailMax('test'), CAPSULE_REASON_MAX - 'Test : '.length);
    assert.equal(
      capsuleDetailMax('support'),
      CAPSULE_REASON_MAX - 'Support, un souci réparé : '.length,
    );
    assert.equal(capsuleDetailMax(''), CAPSULE_REASON_MAX);
    const plein = composeCapsuleMotif('support', 'x'.repeat(capsuleDetailMax('support')));
    assert.equal(plein.ok, true);
  });

  it('motif et précision ensemble tiennent dans la base', () => {
    const res = composeCapsuleMotif('support', 'x'.repeat(190));
    assert.equal(res.ok, false);
    const juste = composeCapsuleMotif('test', 'x'.repeat(CAPSULE_REASON_MAX - 'Test : '.length));
    assert.equal(juste.ok, true);
  });
});
