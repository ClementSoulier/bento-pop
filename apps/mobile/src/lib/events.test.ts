import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlbum,
  parseCollectionCatalogue,
  type SeriesEvent,
} from '@bento-pop/supabase-mobile/bento';
import type { VignetteCodeRefusal } from '@bento-pop/supabase-mobile/types';
import { codeBadge, codeRefusalView, codeReveal, parseCodeLink, parseCodeUse } from './codes';
import { holdingsFromMine, obtainedLine } from './collection';
import {
  eventCard,
  eventCaseHow,
  eventDatesLine,
  eventDaysLabel,
  eventPhase,
  eventPlaceLine,
  eventUntilLabel,
  liveEventsFirst,
} from './events';

/** Chantier 46, lot 2 : les événements dans l'app (§4 de `docs/UX-46-EVENEMENTS.md`). */

const at = (iso: string) => Date.parse(iso);

const EVENT: SeriesEvent = {
  name: 'Japan Expo 2027',
  place: 'Paris Nord Villepinte',
  stand: 'Stand K120',
  startsOn: '2027-07-08',
  endsOn: '2027-07-11',
  logoUrl: null,
};

/** Une ligne du catalogue, telle que la base la rend : deux légendaires de salon, une boîte permanente. */
const row = (n: number, over: Record<string, unknown> = {}) => ({
  series_id: 's-je',
  series_name: 'Japan Expo 2027',
  series_intro: null,
  series_kind: 'event',
  series_position: 90,
  series_retired: false,
  series_cover_url: null,
  series_tint: 'yolk',
  series_size: 2,
  vignette_id: `v-je-${n}`,
  number: n,
  name: n === 1 ? 'Popy au stand' : 'Popy en cosplay',
  content: 'popy',
  popy: 'content',
  tint: 'yolk',
  rarity: 'legendary',
  provenance: 'Au stand Bento Pop, du 8 au 11 juillet',
  event_name: 'Japan Expo 2027',
  event_place: 'Paris Nord Villepinte',
  event_stand: 'Stand K120',
  event_starts_on: '2027-07-08',
  event_ends_on: '2027-07-11',
  event_logo_url: null,
  event_day: `2027-07-0${7 + n}`,
  event_total: 200,
  ...over,
});
const permanent = row(1, {
  series_id: 's-popys',
  series_name: 'Les Popys',
  series_kind: 'permanent',
  series_position: 10,
  series_size: 1,
  vignette_id: 'v-popys-1',
  rarity: 'common',
  event_name: null,
  event_place: null,
  event_stand: null,
  event_starts_on: null,
  event_ends_on: null,
  event_day: null,
  event_total: null,
});
const catalogue = () => parseCollectionCatalogue([permanent, row(1), row(2)]);
const mine = (source: 'event' | 'code', serial: number | null) =>
  holdingsFromMine([
    {
      copy_id: 'c1',
      vignette_id: 'v-je-1',
      source,
      obtained_at: '2027-07-08T10:00:00Z',
      seen_at: '2027-07-08T10:05:00Z',
      serial,
    },
  ]);

describe('un salon et ses jours (e01)', () => {
  it('avant, pendant, après, au jour de Paris', () => {
    assert.equal(eventPhase(EVENT, at('2027-07-07T21:59:59Z')), 'before');
    assert.equal(eventPhase(EVENT, at('2027-07-07T22:00:00Z')), 'live');
    assert.equal(eventPhase(EVENT, at('2027-07-11T21:59:59Z')), 'live');
    assert.equal(eventPhase(EVENT, at('2027-07-11T22:00:00Z')), 'over');
  });

  it('ses jours en toutes lettres', () => {
    assert.equal(eventDaysLabel(EVENT), 'du 8 au 11 juillet');
    assert.equal(
      eventDaysLabel({ startsOn: '2027-06-30', endsOn: '2027-07-03' }),
      'du 30 juin au 3 juillet',
    );
    assert.equal(eventDaysLabel({ startsOn: '2027-07-08', endsOn: '2027-07-08' }), 'le 8 juillet');
    assert.equal(
      eventDaysLabel({ startsOn: '2027-10-01', endsOn: '2027-10-01' }),
      'le 1er octobre',
    );
    assert.equal(eventUntilLabel(EVENT), 'jusqu’au 11 juillet');
    assert.equal(eventDatesLine(EVENT), 'Du 8 au 11 juillet 2027');
    assert.equal(eventPlaceLine(EVENT), 'Paris Nord Villepinte · Stand K120');
    assert.equal(eventPlaceLine({ ...EVENT, stand: null }), 'Paris Nord Villepinte');
  });

  it('la carte de l’album', () => {
    const series = catalogue().find((s) => s.id === 's-je');
    assert.ok(series);
    assert.deepEqual(eventCard(series, EVENT), {
      title: 'Exclusive Japan Expo 2027',
      body: 'Au stand Bento Pop, du 8 au 11 juillet. Deux légendaires numérotées.',
    });
    assert.equal(
      eventCard({ vignettes: series.vignettes.slice(0, 1) }, EVENT).body,
      'Au stand Bento Pop, du 8 au 11 juillet. Une légendaire numérotée.',
    );
    assert.equal(
      eventCard({ vignettes: [] }, EVENT).body,
      'Au stand Bento Pop, du 8 au 11 juillet.',
    );
  });

  it('sa boîte passe en tête pendant ses jours, pas après', () => {
    const { boxes } = buildAlbum(catalogue(), new Map());
    const order = (iso: string) => liveEventsFirst(boxes, at(iso)).map((b) => b.series.id);
    assert.deepEqual(order('2027-07-09T10:00:00Z'), ['s-je', 's-popys']);
    assert.deepEqual(order('2027-07-12T10:00:00Z'), ['s-popys', 's-je']);
  });

  it('comment obtenir une légendaire, avant puis après son jour', () => {
    const v = catalogue().find((s) => s.id === 's-je')?.vignettes[1];
    assert.ok(v);
    assert.equal(
      eventCaseHow(v, EVENT, at('2027-07-08T10:00:00Z')),
      'Au stand Bento Pop de Japan Expo 2027, le 9 juillet : vise le QR de l’écran, ou demande une carte à l’équipe. Une par personne.',
    );
    assert.equal(
      eventCaseHow(v, EVENT, at('2027-07-10T10:00:00Z')),
      'Elle se donnait au stand Bento Pop de Japan Expo 2027, le 9 juillet.',
    );
    assert.equal(
      eventCaseHow({}, EVENT, at('2027-07-01T10:00:00Z')),
      'Au stand Bento Pop de Japan Expo 2027, du 8 au 11 juillet : vise le QR de l’écran, ou demande une carte à l’équipe. Une par personne.',
    );
  });
});

describe('une légendaire numérotée (e02)', () => {
  it('le catalogue porte le salon, le jour et le tirage', () => {
    const series = catalogue().find((s) => s.id === 's-je');
    assert.deepEqual(series?.event, EVENT);
    assert.deepEqual(series?.vignettes[0]?.event, {
      name: 'Japan Expo 2027',
      logoUrl: null,
      day: '2027-07-08',
      total: 200,
    });
    assert.equal(catalogue().find((s) => s.id === 's-popys')?.event, undefined);
  });

  it('un salon illisible s’oublie, sa boîte reste', () => {
    const [series] = parseCollectionCatalogue([
      row(1, { event_starts_on: 'jeudi' }),
      row(2, { event_starts_on: 'jeudi' }),
    ]);
    assert.equal(series?.vignettes.length, 2);
    assert.equal(series?.event, undefined);
    assert.equal(series?.vignettes[0]?.event, undefined);
  });

  it('son numéro, dans la case et au lecteur d’écran', () => {
    const { boxes } = buildAlbum(catalogue(), mine('event', 37));
    const c = boxes[1]?.cases[0];
    assert.deepEqual(c?.serial, { number: 37, total: 200 });
    assert.equal(
      c?.accessibilityLabel,
      'Popy au stand, Japan Expo 2027, 1 sur 2, légendaire, exemplaire 37 sur 200',
    );
    assert.equal(boxes[1]?.cases[1]?.serial, null);
  });

  it('d’où elle vient : le QR, ou une carte', () => {
    const date = () => '8 juil. 2027';
    assert.equal(obtainedLine('event', 'x', date, true), 'QR du stand, 8 juil. 2027');
    assert.equal(obtainedLine('code', 'x', date, true), 'Carte du stand, 8 juil. 2027');
    assert.equal(obtainedLine('code', 'x', date), 'Avec un code, 8 juil. 2027');
  });
});

const vignette = {
  vignette_id: 'v-je-1',
  series_id: 's-je',
  series_name: 'Japan Expo 2027',
  series_kind: 'event',
  series_tint: 'yolk',
  series_size: 4,
  number: 1,
  name: 'Popy au stand',
  rarity: 'legendary',
  tint: 'yolk',
  provenance: null,
} as const;
const code = { kind: 'event', event_name: 'Japan Expo 2027', serial: 37, total: 200 };
const refusal = (data: Record<string, unknown>): VignetteCodeRefusal => {
  const read = parseCodeUse(data);
  assert.ok(read && read.error !== undefined);
  return read;
};

describe('le QR du stand (e03)', () => {
  it('la révélation dit l’exemplaire, à ton nom', () => {
    const opened = parseCodeLink({
      result: 'added',
      code,
      vignette,
      copy_id: 'c1',
      is_new: true,
      copies: 1,
    });
    assert.ok(opened?.kind === 'use' && opened.use.error === undefined);
    assert.equal(codeBadge(opened.use.code), 'Japan Expo 2027');
    const reveal = codeReveal({
      vignette: { name: 'Popy au stand', number: 1, rarity: 'legendary' },
      series: { name: 'Japan Expo 2027', size: 4 },
      isNew: true,
      copies: 1,
      about: opened.use.code,
    });
    assert.equal(reveal.note, 'Exemplaire 37 sur 200, à ton nom.');
    assert.equal(reveal.seriesLine, 'Japan Expo 2027 · n° 1 sur 4');
    assert.equal(reveal.confetti, true);
    assert.equal(
      reveal.announcement,
      'Japan Expo 2027. Ajoutée à ta collection : Popy au stand, Japan Expo 2027, légendaire. Exemplaire 37 sur 200, à ton nom.',
    );
  });

  it('un lien de carte s’annonce, un refus aussi', () => {
    const card = { ...code, kind: 'card', opens_at: '2027-07-07T22:00:00Z' };
    assert.equal(
      parseCodeLink({ code: card, vignette, kept: true, has_profile: true })?.kind,
      'preview',
    );
    assert.equal(parseCodeLink({ error: 'unknown' })?.kind, 'preview');
    assert.equal(parseCodeLink({ result: 'added', code }), null);
    assert.equal(parseCodeLink(null), null);
  });

  it('chaque refus a son titre, sa phrase et sa suite', () => {
    const about = { ...code, serial: null, series_id: 's-je' };
    assert.deepEqual(codeRefusalView(refusal({ error: 'stand_stale', code: about })), {
      title: 'Ce code a déjà changé',
      popy: 'intello',
      message:
        'Le QR de l’écran change toutes les 30 secondes. Vise l’écran du stand encore une fois.',
      next: 'ok',
    });
    assert.deepEqual(codeRefusalView(refusal({ error: 'event_over', code: about })), {
      title: 'Japan Expo 2027 est terminé',
      popy: 'malade',
      message: 'Les vignettes de l’événement ne se donnent plus. Merci d’être passé !',
      next: 'series',
      seriesId: 's-je',
    });
    assert.deepEqual(codeRefusalView(refusal({ error: 'event_sold_out', code: about, vignette })), {
      title: 'Toutes sont parties',
      popy: 'nani',
      message: 'Les exemplaires de Popy au stand ont trouvé preneur. Merci d’être passé !',
      next: 'series',
      seriesId: 's-je',
    });
  });

  it('déjà reçue : son numéro, ou qu’elle attend ; une carte reste à offrir', () => {
    const see = { id: 'v-je-1', seriesId: 's-je' };
    const own = codeRefusalView(refusal({ error: 'event_owned', code, vignette }));
    assert.equal(
      own.message,
      'Popy au stand est dans ta collection, exemplaire 37 sur 200. Une par personne.',
    );
    assert.deepEqual([own.next, own.vignette], ['see', see]);
    const card = { ...code, kind: 'card', opens_at: '2027-07-07T22:00:00Z' };
    assert.equal(
      codeRefusalView(refusal({ error: 'event_owned', code: card, vignette })).message,
      'Popy au stand est dans ta collection, exemplaire 37 sur 200. Une par personne. Cette carte n’a pas servi : offre-la !',
    );
    const waiting = codeRefusalView(
      refusal({ error: 'event_owned', code: card, vignette, waiting: true }),
    );
    assert.equal(waiting.next, 'keep');
    const gone = codeRefusalView(
      refusal({ error: 'event_owned', code: { ...code, serial: null }, vignette }),
    );
    assert.equal(gone.message, 'Tu as déjà reçu Popy au stand. Une par personne.');
  });

  it('un compte pas encore gardé : le garder, ou composer d’abord (E4)', () => {
    const view = (has_profile: boolean) =>
      codeRefusalView(refusal({ error: 'needs_account', code, vignette, has_profile }));
    assert.equal(
      view(true).message,
      'Popy au stand est réservée aux comptes gardés. Garde le tien, puis vise l’écran du stand encore une fois.',
    );
    assert.deepEqual([view(true).next, view(true).compose], ['keep', false]);
    assert.equal(
      view(false).message,
      'Popy au stand est réservée aux comptes gardés. Compose ton bento et garde ton compte, puis vise l’écran du stand encore une fois.',
    );
    assert.equal(view(false).compose, true);
  });
});
