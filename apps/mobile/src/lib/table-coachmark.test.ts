import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tableCoachmark, type CoachmarkSide } from './table-coachmark';

const off: CoachmarkSide = { on: false, seen: null };
const due: CoachmarkSide = { on: true, seen: false };
const seen: CoachmarkSide = { on: true, seen: true };
const unread: CoachmarkSide = { on: true, seen: null };

describe('la bulle de La table', () => {
  it('n’en montre aucune, la cloche et la loupe absentes ou déjà vues', () => {
    assert.equal(tableCoachmark(off, off, false), null);
    assert.equal(tableCoachmark(seen, seen, false), null);
    assert.equal(tableCoachmark({ on: false, seen: false }, off, false), null);
    assert.equal(tableCoachmark(off, { on: false, seen: false }, false), null);
  });

  it('montre celle de la cloche, quiz éteints, comme avant', () => {
    assert.equal(tableCoachmark(due, off, false), 'bell');
    assert.equal(tableCoachmark(due, off, true), 'bell');
  });

  it('montre celle de la cloche d’abord, jamais les deux', () => {
    assert.equal(tableCoachmark(due, due, false), 'bell');
  });

  it('attend de savoir si celle de la cloche est due', () => {
    assert.equal(tableCoachmark(unread, due, false), null);
    assert.equal(tableCoachmark(seen, unread, false), null);
  });

  it('montre celle de la loupe une fois la cloche vue, au lancement suivant', () => {
    assert.equal(tableCoachmark(seen, due, true), null);
    assert.equal(tableCoachmark(seen, due, false), 'loupe');
    assert.equal(tableCoachmark(off, due, false), 'loupe');
  });
});
