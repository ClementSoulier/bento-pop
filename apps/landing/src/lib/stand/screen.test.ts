import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StandScreenRow } from '@bento-pop/supabase-mobile/types';
import {
  LOST_AFTER_MS,
  POLL_MS,
  TOKEN_SECONDS,
  countdownText,
  isStandKey,
  nextPollDelay,
  remainingText,
  standMessage,
  standView,
} from './screen';

const ROW: StandScreenRow = {
  state: 'live',
  event_name: 'Japan Expo 2027',
  logo_url: null,
  vignette_name: 'Popy au stand',
  popy: 'intello',
  total: 200,
  remaining: 113,
  last_day: false,
  token: 'YDBLKGUVM536',
  token_seconds_left: 22.4,
};

describe('la clé du lien', () => {
  it('32 signes, rien d’autre', () => {
    assert.ok(isStandKey('c2558edb70780673b607e04f74e94e82'));
    assert.ok(!isStandKey('c2558edb'));
    assert.ok(!isStandKey('c2558edb70780673b607e04f74e94e8/'));
  });
});

describe('ce que montre l’écran', () => {
  it('le jeton, son reste, la Popy du jour', () => {
    const view = standView(ROW);
    assert.equal(view.token, 'YDBLKGUVM536');
    assert.equal(view.secondsLeft, 22.4);
    assert.equal(view.popy, 'intello');
    assert.equal(standMessage(view), null);
  });

  it('jamais de jeton hors de « live », jamais de « live » sans jeton', () => {
    assert.equal(standView({ ...ROW, state: 'paused' }).token, null);
    assert.equal(standView({ ...ROW, token: null }).state, 'paused');
  });

  it('une réponse abîmée reste dessinable', () => {
    const view = standView({ ...ROW, popy: null, remaining: null, token_seconds_left: 400 });
    assert.equal(view.popy, 'content');
    assert.equal(view.remaining, 0);
    assert.equal(view.secondsLeft, TOKEN_SECONDS);
  });

  it('chaque autre état a son message', () => {
    const say = (patch: Partial<StandScreenRow>) =>
      standMessage(standView({ ...ROW, token: null, ...patch }));
    assert.equal(say({ state: 'paused' })?.title, 'Une petite pause');
    assert.equal(say({ state: 'soon' })?.title, 'C’est pour bientôt');
    assert.match(say({ state: 'sold_out' })?.text ?? '', /On remet ça demain/);
    assert.match(say({ state: 'sold_out', last_day: true })?.text ?? '', /Merci d’être passé/);
    assert.equal(say({ state: 'over' })?.title, 'Merci, Japan Expo\u00a0!');
    assert.equal(say({ state: 'over', event_name: 'Mang’Azur' })?.title, 'Merci, Mang’Azur\u00a0!');
    // L'échange n'existe pas avant le chantier 47.
    assert.doesNotMatch(say({ state: 'over' })?.text ?? '', /échange/);
  });
});

describe('le rythme', () => {
  it('toutes les trois secondes, ou dès la fin du jeton', () => {
    assert.equal(nextPollDelay(null), POLL_MS);
    assert.equal(nextPollDelay(standView(ROW)), POLL_MS);
    assert.equal(nextPollDelay(standView({ ...ROW, token_seconds_left: 1.2 })), 1350);
    assert.equal(nextPollDelay(standView({ ...ROW, token_seconds_left: 0 })), 150);
    assert.equal(nextPollDelay(standView({ ...ROW, state: 'paused' })), POLL_MS);
  });

  it('un QR retiré faute de nouvelles valait encore', () => {
    // Le jeton vaut sa tranche et la suivante : au pire trente secondes.
    assert.ok(LOST_AFTER_MS < TOKEN_SECONDS * 1000);
    // Et une demande perdue ne suffit pas à le retirer.
    assert.ok(LOST_AFTER_MS > 2 * POLL_MS);
  });
});

describe('les textes', () => {
  it('le temps qui reste, jamais zéro', () => {
    assert.equal(countdownText(22.4), 'Nouveau code dans 23\u00a0s');
    assert.equal(countdownText(0), 'Nouveau code dans 1\u00a0s');
  });

  it('les exemplaires restants, au singulier aussi', () => {
    assert.equal(remainingText(163), '163 exemplaires restants aujourd’hui');
    assert.equal(remainingText(1), '1 exemplaire restant aujourd’hui');
  });
});
