import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  parseCollectionCatalogue,
  vignetteAccessibilityLabel,
  type EpisodeCodeCase,
} from '@bento-pop/supabase-mobile/bento';
import type { CollectionCatalogueRow } from '@/supabase/types';
import {
  CODES_SOURCE,
  CODE_MAX_LENGTH,
  codeBadge,
  codeDisplay,
  codeFromLink,
  codeOfferSheet,
  codeRefusalView,
  codeTooOldSheet,
  codeReveal,
  codeSpokenValue,
  codeVignetteArt,
  codeWaitingSheet,
  deliveredToast,
  episodeCaseHow,
  episodeCaseName,
  episodeCodeEnded,
  episodeCodeLive,
  isCodeReady,
  longDayLabel,
  normalizeCodeInput,
  parseCodePreview,
  parseCodeUse,
  parseDeliveredClaims,
  retryHourLabel,
  upcomingEpisodeCase,
  upcomingEpisodeDate,
} from './codes';
import { buildAlbum, parseAppCatalogue } from './collection';
import { APP_LINK_PREFIXES } from './app-links';

/** Le 45 se recette en janvier 2027 : à Paris, une heure de plus qu'en UTC. */
const OPENS = '2027-01-14T19:00:00Z'; // jeudi 14 janvier, 20 h à Paris
const ENDS = '2027-01-20T22:59:59Z'; // mercredi 20 janvier, 23 h 59 à Paris
const at = (iso: string) => Date.parse(iso);

const vignette = {
  vignette_id: 'v-ep-5',
  series_id: 's-rep',
  series_name: 'Les répliques',
  series_kind: 'episode',
  series_tint: 'sakura',
  series_size: 6,
  number: 5,
  name: 'Épisode 142',
  rarity: 'shiny',
  tint: 'sakura',
  provenance: 'Code de l’épisode 142, saison 2',
} as const;

const about = {
  kind: 'episode',
  episode_season: 2,
  episode_number: 142,
  episode_title: 'Les nanars',
  opens_at: OPENS,
  ends_at: ENDS,
  event_name: null,
  serial: null,
  total: null,
} as const;

describe('la saisie d’un code (§8.1)', () => {
  it('passe en capitales, sans accent, sans espace ni tiret', () => {
    assert.equal(normalizeCodeInput('k7mx-2qpa'), 'K7MX2QPA');
    assert.equal(normalizeCodeInput(' K7MX 2QPA '), 'K7MX2QPA');
    assert.equal(normalizeCodeInput('Générique'), 'GENERIQUE');
    assert.equal(normalizeCodeInput('crème brûlée'), 'CREMEBRULEE');
    assert.equal(normalizeCodeInput('Œuf'), 'OEUF');
    assert.equal(normalizeCodeInput('ra-mu_ne!?'), 'RAMUNE');
  });

  it('garde O et I tels que tapés : la base les lit comme 0 et 1 (D1)', () => {
    assert.equal(normalizeCodeInput('onigiri'), 'ONIGIRI');
    assert.equal(normalizeCodeInput('0n1g1r1'), '0N1G1R1');
  });

  it('s’arrête à douze signes, et se valide dès quatre', () => {
    assert.equal(normalizeCodeInput('abcdefghijklmnop').length, CODE_MAX_LENGTH);
    assert.equal(isCodeReady('ABC'), false);
    assert.equal(isCodeReady('ABCD'), true);
  });

  it('montre une carte coupée en deux, un mot de l’émission tel quel', () => {
    assert.equal(codeDisplay('K7MX2QPA'), 'K7MX-2QPA');
    // Le design le coupe dès le cinquième signe (q03, « K7MX-2QP »).
    assert.equal(codeDisplay('K7MX2QP'), 'K7MX-2QP');
    assert.equal(codeDisplay('K7MX2'), 'K7MX-2');
    assert.equal(codeDisplay('K7MX'), 'K7MX');
    // Un mot de huit lettres ne se coupe pas, ni un mot qui a un O ou un I.
    assert.equal(codeDisplay('TAKOYAKI'), 'TAKOYAKI');
    assert.equal(codeDisplay('ONIGIRIS'), 'ONIGIRIS');
    assert.equal(codeDisplay('POP42'), 'POP42');
    assert.equal(codeDisplay('RAMUNE'), 'RAMUNE');
    assert.equal(codeDisplay('K7MX2QPAB'), 'K7MX2QPAB');
    assert.equal(codeDisplay(''), '');
  });

  it('se lit signe par signe (§8.4)', () => {
    assert.equal(codeSpokenValue('RAMUNE'), 'R A M U N E');
    assert.equal(codeSpokenValue('K7MX2QPA'), 'K 7 M X 2 Q P A');
  });
});

describe('les refus (q03)', () => {
  it('un code inconnu laisse le champ ouvert', () => {
    assert.deepEqual(codeRefusalView({ error: 'unknown' }), {
      message: 'Ce code ne correspond à rien. Vérifie les lettres.',
      next: 'retry',
    });
  });

  it('un code expiré dit jusqu’à quand il marchait, et mène à la vignette', () => {
    const view = codeRefusalView({
      error: 'expired',
      code: { ...about, ends_at: '2027-01-13T22:59:59Z' },
      vignette,
    });
    assert.equal(view.message, 'Ce code a expiré : il marchait jusqu’au mercredi 13 janvier.');
    assert.equal(view.next, 'see');
    assert.deepEqual(view.vignette, { id: 'v-ep-5', seriesId: 's-rep' });
    const endless = codeRefusalView({
      error: 'expired',
      code: { ...about, ends_at: null },
      vignette,
    });
    assert.equal(endless.message, 'Ce code a expiré.');
  });

  it('déjà utilisé : la vignette est dans la collection, ou attend un compte gardé', () => {
    const mine = codeRefusalView({ error: 'already_yours', code: about, vignette, waiting: false });
    assert.equal(mine.message, 'Tu as déjà utilisé ce code : sa vignette est dans ta collection.');
    assert.equal(mine.next, 'see');
    const waiting = codeRefusalView({
      error: 'already_yours',
      code: about,
      vignette,
      waiting: true,
    });
    assert.equal(waiting.next, 'keep');
    assert.match(waiting.message, /t’attend/);
    assert.equal(waiting.compose, false);
  });

  it('sans bento, une vignette qui attend invite d’abord à composer', () => {
    const typed = codeRefusalView(
      { error: 'already_yours', code: about, vignette, waiting: true },
      false,
    );
    const scanned = codeRefusalView(
      { error: 'event_owned', code: { ...about, kind: 'event' }, vignette, waiting: true },
      false,
    );
    for (const view of [typed, scanned]) {
      assert.equal(view.compose, true);
      assert.match(view.message, /ompose ton bento et garde ton compte pour la recevoir/);
    }
  });

  it('une carte servie mène à l’équipe', () => {
    const view = codeRefusalView({ error: 'card_used' });
    assert.equal(view.message, 'Cette carte a déjà servi. Chaque carte ne marche qu’une fois.');
    assert.equal(view.next, 'mail');
  });

  it('trop d’essais bloque jusqu’à l’heure de Paris', () => {
    const view = codeRefusalView({ error: 'rate_limited', retry_at: '2027-01-14T20:52:10Z' });
    assert.equal(view.message, 'Trop d’essais ratés en une heure. Réessaie à 21 h 52.');
    assert.equal(view.next, 'locked');
    assert.equal(view.lockedUntil, at('2027-01-14T20:52:10Z'));
    // L'été, deux heures de plus qu'en UTC.
    assert.equal(retryHourLabel('2027-07-09T19:05:00Z'), '21 h 05');
    const unknown = codeRefusalView({ error: 'rate_limited', retry_at: null });
    assert.equal(unknown.next, 'retry');
    assert.equal(unknown.lockedUntil, undefined);
  });

  it('les codes éteints le disent', () => {
    assert.equal(codeRefusalView({ error: 'disabled' }).next, 'retry');
  });

  it('les jours à l’heure de Paris', () => {
    assert.equal(longDayLabel(ENDS), 'mercredi 20 janvier');
    // 23 h 30 UTC le 13, déjà le 14 à Paris.
    assert.equal(longDayLabel('2027-01-13T23:30:00Z'), 'jeudi 14 janvier');
    assert.equal(longDayLabel('demain'), null);
  });
});

describe('ce que rend la base (§6.2)', () => {
  it('une vignette donnée', () => {
    const use = parseCodeUse({
      result: 'added',
      code: about,
      vignette,
      copy_id: 'c-1',
      is_new: true,
      copies: 1,
    });
    assert.deepEqual(use, {
      result: 'added',
      code: about,
      vignette,
      copy_id: 'c-1',
      is_new: true,
      copies: 1,
    });
    const twice = parseCodeUse({
      result: 'added',
      code: about,
      vignette,
      copy_id: 'c-2',
      copies: 0,
    });
    assert.equal(twice && 'copies' in twice ? twice.copies : null, 1);
  });

  it('une vignette mise de côté', () => {
    assert.deepEqual(
      parseCodeUse({ result: 'set_aside', code: about, vignette, has_profile: true }),
      {
        result: 'set_aside',
        code: about,
        vignette,
        has_profile: true,
      },
    );
  });

  it('les refus, avec ce qui sert à leur suite', () => {
    assert.deepEqual(parseCodeUse({ error: 'unknown' }), { error: 'unknown' });
    assert.deepEqual(parseCodeUse({ error: 'disabled' }), { error: 'disabled' });
    assert.deepEqual(parseCodeUse({ error: 'card_used' }), { error: 'card_used' });
    assert.deepEqual(parseCodeUse({ error: 'rate_limited', retry_at: '2027-01-14T20:52:00Z' }), {
      error: 'rate_limited',
      retry_at: '2027-01-14T20:52:00Z',
    });
    assert.deepEqual(parseCodeUse({ error: 'expired', code: about, vignette }), {
      error: 'expired',
      code: about,
      vignette,
    });
    assert.deepEqual(
      parseCodeUse({ error: 'already_yours', code: about, vignette, waiting: true }),
      {
        error: 'already_yours',
        code: about,
        vignette,
        waiting: true,
      },
    );
  });

  it('rend `null` pour une réponse illisible', () => {
    for (const data of [
      null,
      [],
      'added',
      { error: 'inconnu' },
      { error: 'expired', code: about },
      { result: 'added', code: about, vignette },
      { result: 'ailleurs', code: about, vignette, copy_id: 'c' },
      { result: 'added', code: { ...about, kind: 'salon' }, vignette, copy_id: 'c' },
      { result: 'added', code: about, vignette: { ...vignette, rarity: 'mythique' }, copy_id: 'c' },
    ]) {
      assert.equal(parseCodeUse(data), null, JSON.stringify(data));
    }
  });

  it('la vignette d’un code que le catalogue ne connaît pas encore', () => {
    const art = codeVignetteArt(vignette);
    assert.equal(art.id, 'v-ep-5');
    assert.equal(art.name, 'Épisode 142');
    assert.equal(art.content, 'full');
    assert.equal(art.imageUrl, null);
    assert.equal(art.rarity, 'shiny');
  });
});

describe('la révélation d’un code (q02)', () => {
  const series = { name: 'Les répliques', size: 6 };

  it('l’étiquette dit d’où vient la vignette', () => {
    assert.equal(codeBadge(about), 'Code de l’épisode 142, saison\u00a02');
    assert.equal(
      codeBadge({ kind: 'episode', episode_season: 2, episode_number: null }),
      'Code d’un épisode',
    );
    assert.equal(
      codeBadge({ kind: 'card', episode_season: null, episode_number: null }),
      'Code d’une carte',
    );
  });

  it('deux épisodes du même numéro se distinguent par leur saison (D25)', () => {
    const badges = [1, 2].map((season) =>
      codeBadge({ kind: 'episode', episode_season: season, episode_number: 11 }),
    );
    assert.deepEqual(badges, [
      'Code de l’épisode 11, saison\u00a01',
      'Code de l’épisode 11, saison\u00a02',
    ]);
    // Une base d'avant la saison ne la dit pas : le numéro seul.
    const before = { kind: 'episode', episode_season: null, episode_number: 11 } as const;
    assert.equal(codeBadge(before), 'Code de l’épisode 11');
    assert.match(codeWaitingSheet(before, true).body, /^La vignette de l’épisode 11 t’attend\./);
    assert.equal(
      deliveredToast([{ code_kind: 'episode', episode_season: null, episode_number: 11 }]),
      'Ta vignette de l’épisode 11 est arrivée.',
    );
  });

  it('une nouvelle, ajoutée à la collection, fêtée si elle brille', () => {
    const reveal = codeReveal({ vignette, series, isNew: true, copies: 1, about });
    assert.deepEqual(reveal, {
      badge: 'Code de l’épisode 142, saison\u00a02',
      badgeTone: 'rice',
      name: 'Épisode 142',
      seriesLine: 'Les répliques · n° 5 sur 6',
      note: 'Ajoutée à ta collection.',
      announcement:
        'Code de l’épisode 142, saison\u00a02. Ajoutée à ta collection : Épisode 142, Les répliques, brillante',
      confetti: true,
    });
  });

  it('un double, ×2, comme une capsule (D23)', () => {
    const reveal = codeReveal({
      vignette: { ...vignette, rarity: 'common' },
      series,
      isNew: false,
      copies: 2,
      about,
    });
    assert.equal(reveal.note, 'Tu l’avais déjà : elle rejoint sa case, ×2.');
    assert.equal(
      reveal.announcement,
      'Code de l’épisode 142, saison\u00a02. Double : Épisode 142, Les répliques, courante, ×2',
    );
    assert.equal(reveal.confetti, false);
    assert.equal(codeReveal({ vignette, series, isNew: false, copies: 3, about }).confetti, false);
  });
});

describe('les cases d’épisode (§6.5, v07)', () => {
  const code: EpisodeCodeCase = {
    episodeSeason: 2,
    episodeNumber: 142,
    opensAt: OPENS,
    endsAt: ENDS,
    upcoming: false,
  };

  it('la case masquée : son épisode, et le jour où son code s’ouvre (D4, D16)', () => {
    assert.deepEqual(
      upcomingEpisodeCase({ episodeSeason: 2, episodeNumber: 142, opensAt: OPENS }),
      {
        name: 'Épisode 142, saison\u00a02',
        provenance: 'Son code s’ouvre le 14 janvier',
      },
    );
    assert.deepEqual(
      upcomingEpisodeCase({ episodeSeason: null, episodeNumber: null, opensAt: null }),
      {
        name: 'Un épisode à venir',
        provenance: null,
      },
    );
    assert.equal(episodeCaseName(1, 7), 'Épisode 7, saison\u00a01');
    assert.equal(episodeCaseName(null, 7), 'Épisode 7');
    assert.equal(episodeCaseName(2, null), 'Un épisode à venir');
    assert.equal(upcomingEpisodeDate(OPENS), 'dès le 14 janv.');
    assert.equal(upcomingEpisodeDate('bientôt'), null);
  });

  it('quand le code marche', () => {
    assert.equal(episodeCodeLive(code, at('2027-01-14T18:59:59Z')), false);
    assert.equal(episodeCodeLive(code, at(OPENS)), true);
    assert.equal(episodeCodeLive(code, at('2027-01-20T22:59:58Z')), true);
    assert.equal(episodeCodeLive(code, at(ENDS)), false);
    assert.equal(episodeCodeEnded(code, at(ENDS)), true);
    assert.equal(episodeCodeEnded(code, at(OPENS)), false);
    assert.equal(episodeCodeLive({ ...code, endsAt: null }, at('2030-01-01T00:00:00Z')), true);
  });

  it('« Comment l’obtenir », au futur, au présent, au passé', () => {
    assert.equal(
      episodeCaseHow(code, at('2027-01-15T10:00:00Z')),
      'Avec le code de l’épisode 142 de la saison\u00a02, dit à l’antenne le 14 janvier. Il marche une fois par compte, jusqu’au mercredi 20 janvier.',
    );
    assert.equal(
      episodeCaseHow({ ...code, upcoming: true }, at('2027-01-10T10:00:00Z')),
      'Avec le code de l’épisode 142 de la saison\u00a02, dit à l’antenne le 14 janvier. Il marchera une fois par compte, jusqu’au mercredi 20 janvier.',
    );
    assert.equal(
      episodeCaseHow(code, at('2027-01-25T10:00:00Z')),
      'Le code de l’épisode 142 de la saison\u00a02, dit à l’antenne le 14 janvier, marchait jusqu’au mercredi 20 janvier.',
    );
    assert.equal(
      episodeCaseHow({ ...code, episodeNumber: null, endsAt: null }, at('2027-01-15T10:00:00Z')),
      'Avec le code de son épisode, dit à l’antenne le 14 janvier. Il marche une fois par compte.',
    );
  });

  it('les codes parmi les premières vignettes (v02)', () => {
    assert.equal(CODES_SOURCE.title, 'Les codes de l’émission');
    assert.equal(CODES_SOURCE.detail, 'Un code dit à l’antenne ? Touche « J’ai un code ».');
  });
});

describe('le catalogue des cases d’épisode (§6.5)', () => {
  const row = (over: Partial<CollectionCatalogueRow>): CollectionCatalogueRow => ({
    series_id: 's-rep',
    series_name: 'Les répliques',
    series_intro: null,
    series_kind: 'episode',
    series_position: 20,
    series_retired: false,
    series_cover_url: null,
    series_tint: 'sakura',
    series_size: 3,
    vignette_id: `v-rep-${over.number ?? 1}`,
    number: 1,
    name: null,
    content: null,
    popy: null,
    image_url: null,
    quote_text: null,
    quote_episode: null,
    quote_date: null,
    tint: 'sakura',
    rarity: 'common',
    provenance: null,
    back_text: null,
    series_in_capsules: false,
    edition_id: null,
    edition_released_at: null,
    vignette_hidden: true,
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
  });
  /** Une boîte de trois épisodes : le 141 ouvert, le 142 à venir, le troisième sans code. */
  const box = () => [
    row({
      number: 1,
      name: 'Épisode 141',
      content: 'quote',
      quote_text: 'Celle-là, je la mets dans mon bento.',
      provenance: 'Code de l’épisode 141, saison 2',
      vignette_hidden: false,
      code_episode_season: 2,
      code_episode_number: 141,
      code_opens_at: '2027-01-07T19:00:00Z',
      code_ends_at: '2027-01-13T22:59:59Z',
    }),
    row({
      number: 2,
      rarity: 'shiny',
      code_episode_season: 2,
      code_episode_number: 142,
      code_opens_at: OPENS,
      code_ends_at: ENDS,
    }),
    row({ number: 3 }),
  ];

  it('la case ouverte porte son code, la masquée son épisode et sa date', () => {
    const [rep] = parseAppCatalogue(box());
    assert.ok(rep);
    assert.equal(rep.vignettes.length, 3);
    const [open, upcoming, later] = rep.vignettes;
    assert.equal(open?.name, 'Épisode 141');
    assert.equal(open?.content, 'quote');
    assert.deepEqual(open?.episodeCode, {
      episodeSeason: 2,
      episodeNumber: 141,
      opensAt: '2027-01-07T19:00:00Z',
      endsAt: '2027-01-13T22:59:59Z',
      upcoming: false,
    });
    assert.equal(upcoming?.name, 'Épisode 142, saison\u00a02');
    assert.equal(upcoming?.provenance, 'Son code s’ouvre le 14 janvier');
    assert.equal(upcoming?.upcomingAt, undefined);
    assert.equal(upcoming?.content, 'full');
    assert.deepEqual(upcoming?.episodeCode, {
      episodeSeason: 2,
      episodeNumber: 142,
      opensAt: OPENS,
      endsAt: ENDS,
      upcoming: true,
    });
    assert.equal(later?.name, 'Un épisode à venir');
    assert.equal(later?.provenance, null);
    assert.equal(later?.episodeCode, undefined);
  });

  it('le lecteur d’écran d’une case à venir (§8.4)', () => {
    const album = buildAlbum(parseAppCatalogue(box()), new Map());
    assert.equal(
      album.boxes[0]?.cases[1]?.accessibilityLabel,
      'Épisode 142, saison\u00a02, Les répliques, 2 sur 3, brillante, pas encore obtenue, Son code s’ouvre le 14 janvier',
    );
  });

  it('sans l’écrire, ou hors d’une série d’épisode, la boîte se saute comme avant', () => {
    assert.equal(parseCollectionCatalogue(box()).length, 0);
    const edition = box().map((r) => ({ ...r, series_kind: 'edition' as const }));
    assert.equal(parseAppCatalogue(edition).length, 0);
  });

  it('une fin illisible vaut « sans fin », une ouverture illisible, pas de code', () => {
    const [rep] = parseAppCatalogue(
      box().map((r) =>
        r.number === 1
          ? { ...r, code_ends_at: 'plus tard' }
          : r.number === 2
            ? { ...r, code_opens_at: 'jeudi' }
            : r,
      ),
    );
    assert.equal(rep?.vignettes[0]?.episodeCode?.endsAt, null);
    assert.equal(rep?.vignettes[1]?.episodeCode, undefined);
    assert.equal(rep?.vignettes[1]?.provenance, null);
    assert.equal(
      vignetteAccessibilityLabel(
        rep?.vignettes[1] ?? { name: '', number: 0, rarity: 'common' },
        rep ?? { name: '', size: 0 },
        {
          copies: 0,
        },
      ),
      'Épisode 142, saison\u00a02, Les répliques, 2 sur 3, brillante, pas encore obtenue',
    );
  });
});

describe('le lien bento-pop.com/vignette/… (q04, §8.3)', () => {
  it('lit le code du lien comme une saisie', () => {
    assert.equal(codeFromLink('K7MX2QPA'), 'K7MX2QPA');
    assert.equal(codeFromLink('k7mx-2qpa'), 'K7MX2QPA');
    assert.equal(codeFromLink('G%C3%A9n%C3%A9rique'), 'GENERIQUE');
    assert.equal(codeFromLink('ramune'), 'RAMUNE');
  });

  it('écarte ce qui ne peut pas être un code, sans interroger la base', () => {
    assert.equal(codeFromLink(undefined), null);
    assert.equal(codeFromLink(['K7MX', '2QPA']), null);
    assert.equal(codeFromLink('K7M'), null);
    assert.equal(codeFromLink('ABCDEFGHJKLMN'), null);
    assert.equal(codeFromLink('%E0%A4%A'), null);
  });

  it('l’aperçu : ce que donnerait le code, ou son refus', () => {
    assert.deepEqual(parseCodePreview({ code: about, vignette, kept: true, has_profile: true }), {
      code: about,
      vignette,
      kept: true,
      has_profile: true,
    });
    assert.deepEqual(parseCodePreview({ code: about, vignette }), {
      code: about,
      vignette,
      kept: false,
      has_profile: false,
    });
    assert.deepEqual(parseCodePreview({ error: 'unknown' }), { error: 'unknown' });
    assert.deepEqual(
      parseCodePreview({ error: 'already_yours', code: about, vignette, waiting: false }),
      { error: 'already_yours', code: about, vignette, waiting: false },
    );
    for (const data of [
      null,
      { error: 'expired', code: about },
      { code: about },
      { result: 'added', code: about, vignette, copy_id: 'c' },
    ]) {
      assert.equal(parseCodePreview(data), null, JSON.stringify(data));
    }
  });

  it('« Une vignette pour toi » : la série, et jusqu’à quand le code marche', () => {
    assert.deepEqual(codeOfferSheet(about, 'Les répliques'), {
      eyebrow: 'Code de l’épisode 142, saison\u00a02',
      title: 'Une vignette pour toi',
      body: 'La vignette de l’épisode 142 de la saison\u00a02 rejoint ta collection, dans Les répliques. Ce code marche une fois par compte, jusqu’au mercredi 20 janvier.',
      primary: 'L’ajouter à ma collection',
      secondary: 'Annuler',
    });
    const card = codeOfferSheet(
      { ...about, kind: 'card', episode_season: null, episode_number: null, ends_at: null },
      'Les Popys',
    );
    assert.equal(card.eyebrow, 'Code d’une carte');
    assert.equal(
      card.body,
      'La vignette de ta carte rejoint ta collection, dans Les Popys. Une carte ne marche qu’une fois.',
    );
  });

  it('« Une vignette t’attend » : composer d’abord sans profil, garder son compte avec (D14)', () => {
    const fresh = codeWaitingSheet(about, false);
    assert.equal(fresh.title, 'Une vignette t’attend');
    assert.equal(
      fresh.body,
      'La vignette de l’épisode 142 de la saison\u00a02 t’attend. Compose ton bento et garde ton compte : elle arrivera dans ta collection, même si tu le fais demain.',
    );
    assert.equal(fresh.primary, 'Composer mon bento');
    assert.equal(fresh.secondary, 'Plus tard');
    const known = codeWaitingSheet(
      { kind: 'card', episode_season: null, episode_number: null },
      true,
    );
    assert.equal(
      known.body,
      'La vignette de ta carte t’attend. Garde ton compte : elle arrivera dans ta collection, même si tu le fais demain.',
    );
    assert.equal(known.primary, 'Garder mon compte');
  });

  it('une app d’avant la 2.5 invite à mettre à jour et redonne le code (49, D3)', () => {
    const view = codeTooOldSheet('K7MX2QPA');
    assert.equal(view.title, 'Une vignette t’attend');
    assert.ok(view.body.endsWith('Garde ton code : K7MX-2QPA.'));
    assert.equal(view.primary, 'Mettre à jour');
    assert.equal(codeTooOldSheet('DASHI').body.includes('DASHI'), true);
  });

  it('le filtre Android ouvre les liens de l’app, vérifiés (D20 ; 49, D1)', () => {
    const app = JSON.parse(readFileSync(resolve(__dirname, '../../app.json'), 'utf8')) as {
      expo: {
        android: {
          intentFilters: {
            autoVerify?: boolean;
            data: { scheme: string; host: string; pathPrefix: string }[];
          }[];
        };
      };
    };
    const filter = app.expo.android.intentFilters.find((f) =>
      f.data.some((d) => d.pathPrefix === '/u/'),
    );
    assert.equal(filter?.autoVerify, true);
    assert.deepEqual(
      filter?.data.map((d) => `${d.scheme}://${d.host}${d.pathPrefix}`),
      APP_LINK_PREFIXES.map((prefix) => `https://bento-pop.com${prefix}`),
    );
  });
});

describe('la remise des codes mis de côté (D15)', () => {
  const row = {
    claim_id: 'cl-1',
    code_kind: 'episode',
    episode_season: 2,
    episode_number: 142,
    episode_title: 'Les nanars',
    vignette_id: 'v-ep-5',
    copy_id: 'cp-1',
    delivered_at: '2027-01-15T09:00:00Z',
    is_new: true,
    copies: 1,
  } as const;

  it('lit ce que my_code_claims vient de remettre, sans les lignes illisibles', () => {
    assert.deepEqual(parseDeliveredClaims([row]), [row]);
    assert.deepEqual(parseDeliveredClaims(null), []);
    assert.deepEqual(
      parseDeliveredClaims([
        { ...row, code_kind: 'salon' },
        { ...row, copy_id: null },
        'cl-2',
        { ...row, claim_id: 'cl-3', episode_number: null, copies: 0 },
      ]),
      [{ ...row, claim_id: 'cl-3', episode_number: null, copies: 1 }],
    );
  });

  it('le toast dit la vignette arrivée, ou leur nombre', () => {
    assert.equal(deliveredToast([]), null);
    assert.equal(
      deliveredToast([row]),
      'Ta vignette de l’épisode 142 de la saison\u00a02 est arrivée.',
    );
    assert.equal(
      deliveredToast([{ code_kind: 'card', episode_season: null, episode_number: null }]),
      'La vignette de ta carte est arrivée.',
    );
    assert.equal(
      deliveredToast([{ code_kind: 'episode', episode_season: 2, episode_number: null }]),
      'Ta vignette mise de côté est arrivée.',
    );
    assert.equal(deliveredToast([row, row]), 'Tes 2 vignettes mises de côté sont arrivées.');
  });
});
