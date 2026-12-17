import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PROTECT_DAYS_BACK,
  oldestProtectable,
  playedText,
  protectError,
  protectedReason,
  protectedSpan,
  remindersText,
} from './streaks';

const aujourdhui = '2026-12-17';

describe('protéger une journée (59, D4)', () => {
  it('remonte trente jours, même au changement d’année', () => {
    assert.equal(PROTECT_DAYS_BACK, 30);
    assert.equal(oldestProtectable(aujourdhui), '2026-11-17');
    assert.equal(oldestProtectable('2027-01-10'), '2026-12-11');
  });

  it('dit chaque refus de la base', () => {
    assert.match(protectError('streak_day_out_of_range'), /30 jours passés/);
    assert.match(protectError('streak_reason_needed'), /raison/);
    assert.match(protectError('streak_day_already_protected'), /déjà protégée/);
    assert.match(protectError('autre'), /Recharge/);
  });

  it('une journée, plusieurs, ou en cours', () => {
    const span = (first_day: string, last_day: string | null) =>
      protectedSpan({ first_day, last_day }, aujourdhui);
    assert.equal(span('2026-12-16', '2026-12-16'), 'Mercredi 16 décembre');
    assert.equal(span('2026-12-01', '2026-12-05'), 'Du 1er au 5 décembre');
    assert.equal(span('2026-11-28', '2026-12-02'), 'Du 28 novembre au 2 décembre');
    assert.equal(span('2025-12-30', '2026-01-02'), 'Du 30 décembre 2025 au 2 janvier');
    assert.equal(span('2026-12-17', null), 'Depuis le 17 décembre');
  });

  it('sans raison, c’est l’interrupteur', () => {
    const span = { first_day: '2026-12-16', last_day: '2026-12-16' };
    assert.equal(protectedReason({ ...span, reason: 'Panne du soir' }), 'Panne du soir');
    assert.match(protectedReason({ ...span, reason: null }), /était éteinte/);
    assert.match(protectedReason({ ...span, last_day: null, reason: null }), /est éteinte/);
  });
});

describe('les phrases de l’onglet « Séries »', () => {
  it('qui a joué', () => {
    assert.equal(
      playedText({ played_today: 1, played_yesterday: 0 }),
      '1 membre a joué aujourd’hui, 0 hier.',
    );
    assert.equal(
      playedText({ played_today: 12, played_yesterday: 30 }),
      '12 membres ont joué aujourd’hui, 30 hier.',
    );
  });

  it('ce que les rappels ont donné', () => {
    const texte = (day: string, sent: number, played: number) =>
      remindersText({ today: aujourdhui, reminders: { day, sent, played } });
    assert.equal(remindersText({ today: aujourdhui, reminders: null }), null);
    assert.equal(
      texte(aujourdhui, 8, 3),
      'Ce soir : 8 rappels envoyés, 3 membres ont joué ensuite.',
    );
    assert.equal(
      texte('2026-12-16', 1, 0),
      'Le 16 décembre : 1 rappel envoyé, personne n’a joué ensuite.',
    );
  });
});
