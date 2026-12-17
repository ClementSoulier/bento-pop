import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseCapsuleWeek,
  parseCollectionCatalogue,
  parseMyCapsules,
  parseOpenedCapsule,
  type MyCapsule,
} from '@bento-pop/supabase-mobile/bento';
import type { CollectionCatalogueRow } from '@/supabase/types';
import {
  ANNOUNCED_CAPSULES_MAX,
  CAPSULE_LOOKS,
  capsuleCardModel,
  capsuleDotLabel,
  capsuleOdds,
  CAPSULE_WRAPS,
  capsuleReason,
  capsuleReportNotes,
  capsuleReveal,
  capsuleWrap,
  openingHeading,
  wrapAccessibilityLabel,
  capsuleRowLabel,
  capsuleSources,
  capsulesSummary,
  capsuleToast,
  collectionTabLabel,
  editionCapsuleLine,
  editionCapsuleOf,
  orderCapsules,
  vignetteInCapsules,
  drawSentence,
  editionsGiveVignettes,
  firstVignettes,
  freshCapsules,
  isRandomCapsule,
  ofEdition,
  openCapsuleError,
  parseAnnounced,
  parseCapsuleNotification,
  percentText,
  serializeAnnounced,
  waitingTitle,
} from './capsules';
import {
  calendarDayLabel,
  parisDayMonth,
  parisDayNumber,
  parisDayShortMonth,
  parisOffsetMs,
  parisTimeLabel,
  parisWeekday,
} from './paris-time';
import { parseAppCatalogue, upcomingCaseHow, upcomingEditionName } from './collection';
import { vignetteAccessibilityLabel } from '@bento-pop/supabase-mobile/bento';

/** Mercredi 13 janvier 2027, 15 h à Paris. */
const NOW = Date.parse('2027-01-13T14:00:00Z');

function capsule(over: Partial<MyCapsule> = {}): MyCapsule {
  return {
    id: 'k1',
    origin: 'week',
    grantedAt: '2027-01-11T09:00:00Z',
    weekStart: '2027-01-11',
    weekTrigger: 'retouch',
    achievementKey: null,
    achievementTitle: null,
    editionId: null,
    editionTitle: null,
    editionVignetteId: null,
    streakBox: null,
    ...over,
  };
}

function row(over: Partial<CollectionCatalogueRow> = {}): CollectionCatalogueRow {
  const number = over.number ?? 1;
  return {
    series_id: 's-popys',
    series_name: 'Les Popys',
    series_intro: null,
    series_kind: 'permanent',
    series_position: 10,
    series_retired: false,
    series_cover_url: null,
    series_tint: 'sakura',
    series_size: 3,
    vignette_id: `v-${over.series_id ?? 's-popys'}-${number}`,
    number,
    name: `Popy ${number}`,
    content: 'popy',
    popy: 'content',
    image_url: null,
    quote_text: null,
    quote_episode: null,
    quote_date: null,
    tint: 'yolk',
    rarity: 'common',
    provenance: null,
    back_text: null,
    series_in_capsules: true,
    edition_id: null,
    edition_released_at: null,
    vignette_hidden: false,
    code_episode_season: null,
    code_episode_number: null,
    code_opens_at: null,
    code_ends_at: null,
    event_name: null,
    event_place: null,
    event_stand: null,
    event_starts_on: null,
    event_ends_on: null,
    event_logo_url: null,
    event_day: null,
    event_total: null,
    ...over,
  };
}

/** Une série de trois cases : courante, rare, brillante, sauf contre-ordre. */
function series(
  id: string,
  name: string,
  rarities: CollectionCatalogueRow['rarity'][] = ['common', 'rare', 'shiny'],
  over: Partial<CollectionCatalogueRow> = {},
) {
  return rarities.map((rarity, i) =>
    row({
      series_id: id,
      series_name: name,
      series_size: rarities.length,
      number: i + 1,
      rarity,
      ...over,
    }),
  );
}

describe('les capsules lues de la base (paquet partagé)', () => {
  it('lit une capsule de chaque provenance', () => {
    const parsed = parseMyCapsules([
      {
        capsule_id: 'a',
        origin: 'week',
        granted_at: '2027-01-11T09:00:00+00:00',
        week_start: '2027-01-11',
        week_trigger: 'comment',
        achievement_key: null,
        achievement_title: null,
        edition_id: null,
        edition_title: null,
        edition_released_at: null,
        edition_vignette_id: null,
      },
      {
        capsule_id: 'b',
        origin: 'edition',
        granted_at: '2027-01-12T09:00:00+00:00',
        edition_id: 4,
        edition_title: 'Le Bento du Nouvel An',
        edition_vignette_id: 'v-ed',
      },
    ]);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0]?.weekTrigger, 'comment');
    assert.equal(parsed[0]?.weekStart, '2027-01-11');
    assert.equal(parsed[1]?.editionId, 4);
    assert.equal(parsed[1]?.editionTitle, 'Le Bento du Nouvel An');
    assert.equal(parsed[1]?.weekTrigger, null);
  });

  it('saute ce qui ne se lit pas, sans faire tomber l’écran', () => {
    assert.deepEqual(parseMyCapsules(null), []);
    assert.deepEqual(parseMyCapsules({ capsule_id: 'a' }), []);
    const parsed = parseMyCapsules([
      null,
      { capsule_id: 'a', origin: 'loot', granted_at: '2027-01-11T09:00:00Z' },
      { capsule_id: '', origin: 'week', granted_at: '2027-01-11T09:00:00Z' },
      { capsule_id: 'b', origin: 'week', granted_at: 'hier' },
      {
        capsule_id: 'c',
        origin: 'gift',
        granted_at: '2027-01-11T09:00:00Z',
        week_trigger: 'dance',
      },
      { capsule_id: 'c', origin: 'gift', granted_at: '2027-01-11T09:00:00Z' },
      { capsule_id: 'd', origin: 'edition', granted_at: '2027-01-11T09:00:00Z', edition_id: 2.5 },
    ]);
    assert.deepEqual(
      parsed.map((c) => c.id),
      ['c', 'd'],
    );
    assert.equal(parsed[0]?.weekTrigger, null);
    assert.equal(parsed[1]?.editionId, null);
  });

  it('lit la semaine, reçue ou non', () => {
    assert.deepEqual(
      parseCapsuleWeek([{ week_start: '2027-01-11', received_at: null, opened_at: null }]),
      { weekStart: '2027-01-11', receivedAt: null, openedAt: null },
    );
    assert.deepEqual(
      parseCapsuleWeek({
        week_start: '2027-01-11',
        received_at: '2027-01-11T09:00:00Z',
        opened_at: '2027-01-11T10:00:00Z',
      }),
      {
        weekStart: '2027-01-11',
        receivedAt: '2027-01-11T09:00:00Z',
        openedAt: '2027-01-11T10:00:00Z',
      },
    );
    assert.equal(parseCapsuleWeek([]), null);
    assert.equal(parseCapsuleWeek([{ week_start: 'lundi' }]), null);
    assert.equal(parseCapsuleWeek(null), null);
  });

  it('lit l’ouverture', () => {
    assert.deepEqual(
      parseOpenedCapsule([
        {
          capsule_id: 'k',
          vignette_id: 'v',
          copy_id: 'c',
          opened_at: '2027-01-11T10:00:00Z',
          is_new: true,
          copies: 1,
        },
      ]),
      { capsuleId: 'k', vignetteId: 'v', copyId: 'c', isNew: true, copies: 1 },
    );
    assert.equal(parseOpenedCapsule([{ capsule_id: 'k', vignette_id: 'v' }]), null);
    assert.equal(
      parseOpenedCapsule({ capsule_id: 'k', vignette_id: 'v', copy_id: 'c', copies: 0 })?.copies,
      1,
    );
  });

  it('lit « dans les capsules » d’une série du catalogue', () => {
    const parsed = parseCollectionCatalogue([
      ...series('s-a', 'Alpha'),
      ...series('s-b', 'Bêta', ['common'], { series_in_capsules: false, series_position: 20 }),
    ]);
    assert.deepEqual(
      parsed.map((s) => s.inCapsules),
      [true, false],
    );
  });
});

describe('l’heure de Paris', () => {
  it('suit l’heure d’été européenne', () => {
    assert.equal(parisOffsetMs(Date.parse('2027-01-13T12:00:00Z')), 3_600_000);
    assert.equal(parisOffsetMs(Date.parse('2027-07-13T12:00:00Z')), 7_200_000);
    // Le dernier dimanche de mars 2027 est le 28, à 1 h UTC.
    assert.equal(parisOffsetMs(Date.parse('2027-03-28T00:59:00Z')), 3_600_000);
    assert.equal(parisOffsetMs(Date.parse('2027-03-28T01:00:00Z')), 7_200_000);
    // Le dernier dimanche d'octobre 2027 est le 31.
    assert.equal(parisOffsetMs(Date.parse('2027-10-31T00:59:00Z')), 7_200_000);
    assert.equal(parisOffsetMs(Date.parse('2027-10-31T01:00:00Z')), 3_600_000);
  });

  it('change de jour à minuit de Paris, pas d’UTC', () => {
    const beforeMidnight = Date.parse('2027-01-10T22:59:00Z');
    const afterMidnight = Date.parse('2027-01-10T23:01:00Z');
    assert.equal(parisDayNumber(afterMidnight) - parisDayNumber(beforeMidnight), 1);
    assert.equal(parisWeekday(beforeMidnight), 'dimanche');
    assert.equal(parisWeekday(afterMidnight), 'lundi');
    assert.equal(parisDayMonth(afterMidnight), '11 janvier');
  });

  it('dit un jour du calendrier', () => {
    assert.equal(calendarDayLabel('2027-01-11', 7), 'lundi 18 janvier');
    assert.equal(calendarDayLabel('2026-12-28', 7), 'lundi 4 janvier');
    assert.equal(calendarDayLabel('2027-01-11'), 'lundi 11 janvier');
    assert.equal(calendarDayLabel('lundi'), null);
  });
});

describe('pourquoi une capsule est là', () => {
  it('dit le geste de la semaine et son jour', () => {
    assert.equal(capsuleReason(capsule(), NOW), 'Pour ton bento retouché lundi');
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'publish', grantedAt: '2027-01-13T08:00:00Z' }), NOW),
      'Pour ton bento publié aujourd’hui',
    );
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'comment', grantedAt: '2027-01-12T08:00:00Z' }), NOW),
      'Pour ton commentaire de mardi',
    );
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'comment', grantedAt: '2027-01-13T08:00:00Z' }), NOW),
      'Pour ton commentaire d’aujourd’hui',
    );
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'item', grantedAt: '2027-01-11T08:00:00Z' }), NOW),
      'Pour ton item proposé lundi',
    );
  });

  it('dit la date au-delà d’une semaine, et tient sans geste connu', () => {
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'comment', grantedAt: '2026-12-29T08:00:00Z' }), NOW),
      'Pour ton commentaire du 29 décembre',
    );
    assert.equal(
      capsuleReason(capsule({ weekTrigger: 'retouch', grantedAt: '2026-12-29T08:00:00Z' }), NOW),
      'Pour ton bento retouché le 29 décembre',
    );
    assert.equal(capsuleReason(capsule({ weekTrigger: null }), NOW), 'Pour ta semaine');
  });

  it('dit le succès, l’édition, le cadeau', () => {
    assert.equal(
      capsuleReason(capsule({ origin: 'achievement', achievementTitle: 'Commentateur' })),
      'Succès débloqué : Commentateur',
    );
    assert.equal(capsuleReason(capsule({ origin: 'achievement' })), 'Succès débloqué');
    assert.equal(
      capsuleReason(capsule({ origin: 'edition', editionTitle: 'Le Bento du Nouvel An' })),
      'Le Bento du Nouvel An · contient sa vignette',
    );
    assert.equal(capsuleReason(capsule({ origin: 'gift' })), 'L’équipe te l’a offerte');
  });

  it('montre des chances seulement pour une capsule tirée au hasard', () => {
    assert.equal(isRandomCapsule('week'), true);
    assert.equal(isRandomCapsule('achievement'), true);
    assert.equal(isRandomCapsule('gift'), true);
    assert.equal(isRandomCapsule('edition'), false);
    assert.equal(CAPSULE_LOOKS.week.title, 'Capsule de la semaine');
    assert.equal(CAPSULE_LOOKS.edition.title, 'Capsule de l’édition');
  });
});

describe('plusieurs capsules', () => {
  it('compte celles qui attendent', () => {
    assert.equal(waitingTitle(1), 'Une capsule t’attend');
    assert.equal(waitingTitle(3), '3 capsules t’attendent');
  });

  it('range la semaine, puis les succès, les éditions, les cadeaux, les plus anciennes d’abord', () => {
    const ordered = orderCapsules([
      capsule({ id: 'g', origin: 'gift', grantedAt: '2026-12-01T10:00:00Z' }),
      capsule({ id: 'a2', origin: 'achievement', grantedAt: '2026-12-09T19:31:51Z' }),
      capsule({ id: 'e', origin: 'edition', grantedAt: '2026-12-02T10:00:00Z' }),
      capsule({ id: 'a1', origin: 'achievement', grantedAt: '2026-12-08T09:00:00Z' }),
      capsule({ id: 'w', origin: 'week', grantedAt: '2026-12-09T19:31:52Z' }),
    ]);
    assert.deepEqual(
      ordered.map((c) => c.id),
      ['w', 'a1', 'a2', 'e', 'g'],
    );
  });

  it('dit d’où elles viennent : semaine, succès, édition, cadeau', () => {
    assert.equal(
      capsulesSummary([
        capsule({ id: 'k3', origin: 'edition', editionTitle: 'Le Bento du Nouvel An' }),
        capsule({ id: 'k2', origin: 'achievement' }),
        capsule(),
      ]),
      'De la semaine, d’un succès et du Bento du Nouvel An.',
    );
    assert.equal(
      capsulesSummary([
        capsule(),
        capsule({ id: 'k2', origin: 'achievement' }),
        capsule({ id: 'k3', origin: 'edition', editionTitle: 'Le Bento du Nouvel An' }),
      ]),
      'De la semaine, d’un succès et du Bento du Nouvel An.',
    );
    assert.equal(
      capsulesSummary([
        capsule({ origin: 'achievement' }),
        capsule({ id: 'k2', origin: 'achievement' }),
        capsule({ id: 'k3', origin: 'gift' }),
      ]),
      'De 2 succès et d’un cadeau de l’équipe.',
    );
    assert.equal(
      capsulesSummary([capsule({ origin: 'edition' }), capsule({ id: 'k2', origin: 'edition' })]),
      'De 2 éditions.',
    );
  });

  it('contracte l’article du titre d’une édition', () => {
    assert.equal(ofEdition('Le Bento du Nouvel An'), 'du Bento du Nouvel An');
    assert.equal(ofEdition('La Saint-Valentin'), 'de la Saint-Valentin');
    assert.equal(ofEdition('Les Oscars'), 'des Oscars');
    assert.equal(ofEdition('L’été des séries'), 'de l’été des séries');
    assert.equal(ofEdition('Bento d’hiver'), 'de l’édition Bento d’hiver');
    assert.equal(ofEdition('Lego et bentos'), 'de l’édition Lego et bentos');
  });
});

describe('la carte de l’album', () => {
  const week = { weekStart: '2027-01-11', receivedAt: null, openedAt: null };

  it('une capsule attend : k01', () => {
    const model = capsuleCardModel({ capsules: [capsule()], week, owned: 3, now: NOW });
    assert.equal(model?.kind, 'one');
    if (model?.kind !== 'one') return;
    assert.equal(model.eyebrow, 'Capsule de la semaine');
    assert.equal(model.title, 'Une capsule t’attend');
    assert.equal(model.detail, 'Pour ton bento retouché lundi');
    assert.equal(model.offline, false);
  });

  it('plusieurs attendent : k02', () => {
    const model = capsuleCardModel({
      capsules: [capsule(), capsule({ id: 'k2', origin: 'achievement' })],
      week,
      owned: 3,
      now: NOW,
    });
    assert.equal(model?.kind, 'many');
    if (model?.kind !== 'many') return;
    assert.equal(model.eyebrow, 'Tes capsules');
    assert.equal(model.title, '2 capsules t’attendent');
    assert.equal(model.detail, 'De la semaine et d’un succès.');
    assert.equal(model.origin, 'week');
  });

  it('sans réseau, elle attend : v12', () => {
    const one = capsuleCardModel({ capsules: [capsule()], week, owned: 3, offline: true });
    assert.equal(
      one?.kind === 'one' && one.detail,
      'Il faut du réseau pour l’ouvrir : elle t’attend.',
    );
    const many = capsuleCardModel({
      capsules: [capsule(), capsule({ id: 'k2' })],
      week,
      owned: 3,
      offline: true,
    });
    assert.equal(
      many?.kind === 'many' && many.detail,
      'Il faut du réseau pour les ouvrir : elles t’attendent.',
    );
  });

  it('celle de la semaine est ouverte : k09, et la prochaine', () => {
    const model = capsuleCardModel({
      capsules: [],
      week: { ...week, receivedAt: '2027-01-11T09:00:00Z', openedAt: '2027-01-11T09:05:00Z' },
      owned: 3,
    });
    assert.equal(model?.kind, 'week-opened');
    if (model?.kind !== 'week-opened') return;
    assert.equal(model.title, 'Ouverte cette semaine');
    assert.equal(
      model.detail,
      'La prochaine arrive dès lundi 18 janvier, à ton premier geste : publier ou retoucher ton bento, commenter, proposer un item.',
    );
  });

  it('rien encore cette semaine, ou rien du tout', () => {
    assert.equal(capsuleCardModel({ capsules: [], week, owned: 3 })?.kind, 'week-pending');
    assert.equal(capsuleCardModel({ capsules: [], week, owned: 0 })?.kind, 'first');
    // Les capsules fermées : la semaine ne se lit pas, pas de carte.
    assert.equal(capsuleCardModel({ capsules: [], week: null, owned: 0 }), null);
  });
});

describe('le toast et le point', () => {
  it('annonce les capsules du moment, une fois par téléphone', () => {
    const fresh = capsule({ id: 'new', grantedAt: new Date(NOW - 30_000).toISOString() });
    const old = capsule({ id: 'old', grantedAt: new Date(NOW - 5 * 60_000).toISOString() });
    const ahead = capsule({ id: 'ahead', grantedAt: new Date(NOW + 20_000).toISOString() });
    assert.deepEqual(
      freshCapsules({ capsules: [fresh, old, ahead], announced: new Set(), now: NOW }).map(
        (c) => c.id,
      ),
      ['new', 'ahead'],
    );
    assert.deepEqual(
      freshCapsules({ capsules: [fresh], announced: new Set(['new']), now: NOW }),
      [],
    );
  });

  it('range les capsules annoncées, sans grossir sans fin', () => {
    assert.deepEqual([...parseAnnounced(null)], []);
    assert.deepEqual([...parseAnnounced('pas du json')], []);
    assert.deepEqual([...parseAnnounced('{"a":1}')], []);
    assert.deepEqual([...parseAnnounced('["a",2,"b"]')], ['a', 'b']);
    const many = new Set(Array.from({ length: ANNOUNCED_CAPSULES_MAX }, (_, i) => `k${i}`));
    const stored: unknown = JSON.parse(serializeAnnounced(many, ['k0', 'neuve']));
    assert.ok(Array.isArray(stored));
    assert.equal(stored.length, ANNOUNCED_CAPSULES_MAX);
    assert.equal(stored[stored.length - 1], 'neuve');
    assert.equal(stored[0], 'k1');
  });

  it('dit le toast d’une ou de plusieurs capsules', () => {
    assert.deepEqual(capsuleToast([capsule({ weekTrigger: 'comment' })], NOW), {
      title: 'Une capsule t’attend',
      message: 'Pour ton commentaire de lundi',
      origin: 'week',
    });
    assert.deepEqual(capsuleToast([capsule(), capsule({ id: 'k2', origin: 'achievement' })], NOW), {
      title: '2 capsules t’attendent',
      message: 'De la semaine et d’un succès.',
      origin: 'week',
    });
    assert.equal(capsuleToast([]), null);
  });

  it('dit le point de l’onglet Collection', () => {
    assert.equal(capsuleDotLabel(0), null);
    assert.equal(capsuleDotLabel(1), 'Une capsule à ouvrir');
    assert.equal(capsuleDotLabel(4), '4 capsules à ouvrir');
    assert.equal(collectionTabLabel(1, 4, 5), 'Collection, une capsule à ouvrir, onglet 4 sur 5');
    assert.equal(collectionTabLabel(0, 4, 5), 'Collection, onglet 4 sur 5');
  });
});

describe('les chances', () => {
  it('85, 12 et 3 %, sans le catalogue ou tout en jeu', () => {
    const fixed = capsuleOdds().map((o) => `${o.label} ${percentText(o.percent)}`);
    assert.deepEqual(fixed, ['Courante 85 %', 'Rare 12 %', 'Brillante 3 %']);
    const catalogue = parseCollectionCatalogue(series('s-a', 'Alpha'));
    assert.deepEqual(
      capsuleOdds(catalogue).map((o) => o.percent),
      [85, 12, 3],
    );
    assert.deepEqual(capsuleReportNotes(catalogue), []);
  });

  it('reporte la part d’une rareté sans vignette, et dit pourquoi', () => {
    const catalogue = parseCollectionCatalogue(series('s-a', 'Alpha', ['common', 'rare']));
    assert.deepEqual(
      capsuleOdds(catalogue).map((o) => o.percent),
      [85, 15, 0],
    );
    assert.deepEqual(capsuleReportNotes(catalogue), [
      'Aucune vignette brillante en jeu pour l’instant : sa part va aux rares.',
    ]);
  });

  it('ne compte que les séries permanentes cochées', () => {
    const catalogue = parseCollectionCatalogue([
      ...series('s-a', 'Les Popys', ['common', 'rare', 'shiny']),
      ...series('s-b', 'La bande', ['common'], { series_position: 20 }),
      ...series('s-c', 'Hors jeu', ['common'], { series_position: 30, series_in_capsules: false }),
      ...series('s-d', 'Le Nouvel An', ['common'], { series_position: 40, series_kind: 'edition' }),
    ]);
    assert.equal(
      drawSentence(catalogue),
      'La capsule tire d’abord la rareté, puis une vignette de cette rareté parmi Les Popys et La bande.',
    );
    assert.equal(
      drawSentence(null),
      'La capsule tire d’abord la rareté, puis une vignette de cette rareté parmi les séries en jeu.',
    );
  });

  it('dit si une case vide peut sortir d’une capsule', () => {
    const series = { inCapsules: true, kind: 'permanent' as const, retired: false };
    assert.equal(vignetteInCapsules({ rarity: 'rare' }, series), true);
    assert.equal(vignetteInCapsules({ rarity: 'legendary' }, series), false);
    assert.equal(vignetteInCapsules({ rarity: 'rare' }, { ...series, inCapsules: false }), false);
    assert.equal(vignetteInCapsules({ rarity: 'rare' }, { ...series, kind: 'edition' }), false);
    assert.equal(vignetteInCapsules({ rarity: 'rare' }, { ...series, retired: true }), false);
  });

  it('dit une ligne de « Tes capsules » au lecteur d’écran', () => {
    const odds = capsuleOdds();
    assert.equal(
      capsuleRowLabel(capsule(), odds, NOW),
      'Capsule de la semaine, Pour ton bento retouché lundi, Chances : courante 85 %, rare 12 %, brillante 3 %',
    );
    assert.equal(
      capsuleRowLabel(capsule({ origin: 'edition', editionTitle: 'Le Bento du Nouvel An' }), odds),
      'Capsule de l’édition, Le Bento du Nouvel An · contient sa vignette',
    );
  });
});

describe('Notifs et l’ouverture', () => {
  it('lit le détail d’une ligne capsule', () => {
    assert.deepEqual(parseCapsuleNotification('week|'), { origin: 'week', editionTitle: null });
    assert.deepEqual(parseCapsuleNotification('edition|Le Bento du Nouvel An'), {
      origin: 'edition',
      editionTitle: 'Le Bento du Nouvel An',
    });
    assert.deepEqual(parseCapsuleNotification('gift'), { origin: 'gift', editionTitle: null });
    assert.equal(parseCapsuleNotification('achievement|'), null);
    assert.equal(parseCapsuleNotification('loot|'), null);
    assert.equal(parseCapsuleNotification(null), null);
  });

  it('dit pourquoi l’ouverture n’a pas marché', () => {
    assert.equal(
      openCapsuleError('capsules : aucune vignette en jeu'),
      'Aucune vignette n’est en jeu pour l’instant : ta capsule t’attend.',
    );
    assert.equal(
      openCapsuleError('capsules : fermées'),
      'Les capsules sont fermées pour l’instant : la tienne t’attend.',
    );
    assert.equal(openCapsuleError(undefined), 'L’ouverture n’a pas marché. Réessaie.');
  });
});

describe('l’emballage (D11)', () => {
  it('est le même pour la même capsule, et les trois sortent', () => {
    const ids = Array.from(
      { length: 600 },
      (_, i) => `0b6f${i.toString(16).padStart(4, '0')}-1c2d-4e5f-8a9b-0c1d2e3f4a5b`,
    );
    const counts = new Map<string, number>();
    for (const id of ids) {
      const wrap = capsuleWrap(id);
      assert.equal(capsuleWrap(id), wrap);
      counts.set(wrap, (counts.get(wrap) ?? 0) + 1);
    }
    for (const wrap of CAPSULE_WRAPS) {
      // Au hasard pour l'œil : chacun autour du tiers.
      assert.ok((counts.get(wrap) ?? 0) > 150, `${wrap} : ${counts.get(wrap)}`);
    }
  });

  it('se décrit au lecteur d’écran', () => {
    assert.equal(
      wrapAccessibilityLabel('week', 'furoshiki'),
      'Capsule de la semaine, emballage furoshiki',
    );
    assert.equal(
      wrapAccessibilityLabel('achievement', 'capsule'),
      'Capsule d’un succès, emballage capsule de distributeur',
    );
  });
});

describe('le haut de l’écran d’ouverture (k03)', () => {
  it('dit la provenance, puis la raison', () => {
    assert.deepEqual(
      openingHeading(capsule({ weekTrigger: 'retouch', grantedAt: '2027-01-11T09:00:00Z' }), NOW),
      { eyebrow: 'Cette semaine', title: 'Pour ton bento retouché lundi', contains: null },
    );
    assert.deepEqual(
      openingHeading(capsule({ origin: 'achievement', achievementTitle: 'Commentateur' }), NOW),
      { eyebrow: 'Succès débloqué', title: 'Commentateur', contains: null },
    );
    assert.deepEqual(openingHeading(capsule({ origin: 'gift' }), NOW), {
      eyebrow: 'Offerte',
      title: 'L’équipe te l’a offerte',
      contains: null,
    });
  });

  it('dit ce que contient celle d’une édition, sans chances', () => {
    assert.deepEqual(
      openingHeading(capsule({ origin: 'edition', editionTitle: 'Le Bento du Nouvel An' }), NOW),
      {
        eyebrow: 'Édition',
        title: 'Pour ton bento d’édition',
        contains: 'Contient la vignette de l’édition : Le Bento du Nouvel An.',
      },
    );
  });
});

describe('la révélation (k06)', () => {
  const odds = capsuleOdds();
  const intello = { name: 'Popy intello', number: 6, rarity: 'rare' as const };
  const popys = { name: 'Les Popys', size: 9 };

  it('une nouvelle', () => {
    const reveal = capsuleReveal({
      vignette: intello,
      series: popys,
      isNew: true,
      copies: 1,
      origin: 'week',
      odds,
    });
    assert.equal(reveal.badge, 'Nouvelle');
    assert.equal(reveal.badgeTone, 'ink');
    assert.equal(reveal.seriesLine, 'Les Popys · n° 6 sur 9');
    assert.equal(reveal.note, null);
    assert.equal(reveal.announcement, 'Nouvelle vignette : Popy intello, Les Popys, rare');
    assert.equal(reveal.confetti, false);
  });

  it('un double, ×4', () => {
    const reveal = capsuleReveal({
      vignette: { name: 'Popy content', number: 1, rarity: 'common' },
      series: popys,
      isNew: false,
      copies: 4,
      origin: 'achievement',
      odds,
    });
    assert.equal(reveal.badge, 'Double · ×4');
    assert.equal(reveal.badgeTone, 'rice');
    assert.equal(reveal.note, 'Tu l’avais déjà : elle rejoint sa case, ×4.');
    assert.equal(reveal.announcement, 'Double : Popy content, Les Popys, courante, ×4');
  });

  it('une brillante nouvelle : sa part et les confettis', () => {
    const nani = { name: 'Popy nani', number: 9, rarity: 'shiny' as const };
    const reveal = capsuleReveal({
      vignette: nani,
      series: popys,
      isNew: true,
      copies: 1,
      origin: 'week',
      odds,
    });
    assert.equal(reveal.note, `Brillante : ${percentText(3)} des capsules en donnent une.`);
    assert.equal(reveal.confetti, true);
    // Celle d'une édition n'a rien tiré au hasard ; un double ne se fête pas.
    const edition = capsuleReveal({
      vignette: nani,
      series: popys,
      isNew: true,
      copies: 1,
      origin: 'edition',
      odds,
    });
    assert.equal(edition.note, null);
    assert.equal(edition.confetti, true);
    const twice = capsuleReveal({
      vignette: nani,
      series: popys,
      isNew: false,
      copies: 2,
      origin: 'week',
      odds,
    });
    assert.equal(twice.confetti, false);
  });
});

describe('les éditions (lot 5)', () => {
  /** Une boîte d'éditions de janvier : la première sortie, la seconde masquée. */
  const box = (over: Partial<CollectionCatalogueRow> = {}) => [
    row({
      series_id: 's-jan',
      series_name: 'Éditions de janvier 2027',
      series_kind: 'edition',
      series_size: 2,
      series_in_capsules: false,
      number: 1,
      name: 'Le Bento du Nouvel An',
      content: 'full',
      popy: null,
      provenance: 'Édition du lundi 4 janvier',
      edition_id: 50,
      edition_released_at: '2027-01-04T17:00:00Z',
    }),
    row({
      series_id: 's-jan',
      series_name: 'Éditions de janvier 2027',
      series_kind: 'edition',
      series_size: 2,
      series_in_capsules: false,
      number: 2,
      name: null,
      content: null,
      popy: null,
      tint: 'sakura',
      rarity: 'rare',
      provenance: null,
      edition_id: 51,
      edition_released_at: '2027-01-18T17:00:00Z',
      vignette_hidden: true,
      ...over,
    }),
  ];

  it('la silhouette datée d’une édition à venir, à l’heure de Paris (D3)', () => {
    const [series0] = parseAppCatalogue(box());
    const upcoming = series0?.vignettes[1];
    assert.equal(series0?.vignettes.length, 2);
    assert.equal(upcoming?.name, 'Édition du lundi 18 janvier');
    assert.equal(upcoming?.provenance, 'Édition du lundi 18 janvier');
    assert.equal(upcoming?.upcomingAt, '2027-01-18T17:00:00Z');
    assert.equal(upcoming?.content, 'full');
    assert.equal(upcoming?.imageUrl, null);
    assert.equal(upcoming?.rarity, 'rare');
    assert.equal(series0?.vignettes[0]?.upcomingAt, undefined);
    // Dimanche 23 h 30 UTC, lundi 0 h 30 à Paris.
    assert.equal(upcomingEditionName('2027-01-17T23:30:00Z'), 'Édition du lundi 18 janvier');
    assert.equal(upcomingEditionName('demain'), null);
  });

  it('sans boîte d’éditions, l’app ne promet ni capsule ni vignette d’édition', () => {
    const origins = (list: readonly { origin: string }[]) => list.map((s) => s.origin);
    const popys = parseAppCatalogue([row({ series_size: 1 })]);
    assert.equal(popys.length, 1);
    for (const catalogue of [null, [], popys]) {
      assert.equal(editionsGiveVignettes(catalogue), false);
      assert.deepEqual(origins(capsuleSources(catalogue, false)), ['week', 'achievement']);
      assert.deepEqual(origins(capsuleSources(catalogue, true)), ['week', 'achievement', 'streak']);
      assert.deepEqual(origins(firstVignettes(catalogue)), ['week', 'achievement']);
    }
  });

  it('une boîte d’éditions publiée, même à venir : les deux lignes reviennent', () => {
    const origins = (list: readonly { origin: string }[]) => list.map((s) => s.origin);
    const popys = row({ series_size: 1 });
    const upcoming = parseAppCatalogue([
      popys,
      { ...box()[1]!, number: 1, series_size: 1, vignette_id: 'v-18-janvier' },
    ]);
    assert.equal(upcoming.length, 2);
    for (const catalogue of [parseAppCatalogue([popys, ...box()]), upcoming]) {
      assert.equal(editionsGiveVignettes(catalogue), true);
      assert.deepEqual(origins(capsuleSources(catalogue, true)), [
        'week',
        'achievement',
        'edition',
        'streak',
      ]);
      assert.deepEqual(origins(firstVignettes(catalogue)), ['week', 'achievement', 'edition']);
    }
    const retired = upcoming.map((s) => ({ ...s, retired: true }));
    assert.equal(editionsGiveVignettes(retired), false);
  });

  it('sans date lisible, ou sans silhouette à écrire, la boîte se saute comme avant', () => {
    assert.equal(parseAppCatalogue(box({ edition_released_at: null })).length, 0);
    assert.equal(parseAppCatalogue(box({ edition_released_at: 'bientôt' })).length, 0);
    assert.equal(parseCollectionCatalogue(box()).length, 0);
  });

  it('le lecteur d’écran et la feuille de la silhouette', () => {
    const [series0] = parseAppCatalogue(box());
    const upcoming = series0?.vignettes[1];
    assert.ok(upcoming && series0);
    assert.equal(
      vignetteAccessibilityLabel(upcoming, series0, { copies: 0 }),
      'Édition du lundi 18 janvier, Éditions de janvier 2027, 2 sur 2, rare, pas encore sortie',
    );
    assert.equal(
      upcomingCaseHow('2027-01-18T17:00:00Z'),
      'Elle sort avec l’édition du lundi 18 janvier, à 18\u00a0h. Publie ton bento de cette édition avant la suivante : sa capsule te la donne.',
    );
    assert.equal(parisTimeLabel(Date.parse('2027-07-12T16:30:00Z')), '18\u00a0h\u00a030');
    // La date de la silhouette S, à Paris : le 31 décembre 23 h 30 UTC est déjà janvier.
    assert.equal(parisDayShortMonth(Date.parse('2027-01-18T17:00:00Z')), '18\u00a0janv.');
    assert.equal(parisDayShortMonth(Date.parse('2026-12-31T23:30:00Z')), '1\u00a0janv.');
  });

  it('le toast d’une capsule d’édition seule (u04-25)', () => {
    const edition = capsule({
      origin: 'edition',
      editionId: 51,
      editionTitle: 'Le Bento du Nouvel An',
    });
    assert.deepEqual(capsuleToast([edition], NOW), {
      title: 'La capsule de l’édition t’attend',
      message: 'Le Bento du Nouvel An',
      origin: 'edition',
    });
    assert.equal(
      capsuleToast([edition, capsule({ id: 'k2' })], NOW)?.title,
      '2 capsules t’attendent',
    );
    assert.equal(
      capsuleToast([capsule({ origin: 'edition', editionId: 51 })], NOW)?.title,
      'Une capsule t’attend',
    );
  });

  it('la ligne du composer, pour un bento de son édition (u05-25)', () => {
    const edition = capsule({
      id: 'k3',
      origin: 'edition',
      editionId: 51,
      editionTitle: 'Le Bento du Nouvel An',
    });
    const list = [capsule(), edition];
    assert.equal(editionCapsuleOf(list, 51)?.id, 'k3');
    assert.equal(editionCapsuleOf(list, 50), null);
    assert.equal(editionCapsuleOf(list, null), null);
    assert.deepEqual(editionCapsuleLine(edition), {
      title: 'La capsule de l’édition t’attend',
      detail: 'Elle contient la vignette du Bento du Nouvel An.',
    });
    assert.equal(
      editionCapsuleLine({ editionTitle: null }).detail,
      'Elle contient la vignette de l’édition.',
    );
  });
});
