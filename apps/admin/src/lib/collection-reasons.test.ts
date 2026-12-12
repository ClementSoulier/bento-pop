import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GIFT_REASONS,
  MOTIF_DETAIL_MAX,
  REVOKE_REASONS,
  TRADE_BAN_REASONS,
  TRADE_UNBAN_REASONS,
  VOID_TRADE_REASONS,
  composeMotif,
} from './collection-reasons';

describe('composeMotif', () => {
  it('écrit le libellé en clair, et la précision après', () => {
    assert.deepEqual(composeMotif(GIFT_REASONS, 'concours', ''), {
      ok: true,
      motif: 'Concours ou jeu',
    });
    assert.deepEqual(composeMotif(GIFT_REASONS, 'concours', '  quiz   du live '), {
      ok: true,
      motif: 'Concours ou jeu : quiz du live',
    });
  });

  it('exige une précision pour « Autre »', () => {
    assert.equal(composeMotif(REVOKE_REASONS, 'autre', '  ').ok, false);
    assert.ok(composeMotif(REVOKE_REASONS, 'autre', 'Doublon de compte').ok);
  });

  it('refuse un motif hors de sa liste, ou une précision trop longue', () => {
    assert.equal(composeMotif(GIFT_REASONS, 'fraude', '').ok, false);
    assert.equal(composeMotif(REVOKE_REASONS, '', '').ok, false);
    assert.equal(composeMotif(GIFT_REASONS, 'test', 'x'.repeat(MOTIF_DETAIL_MAX + 1)).ok, false);
    assert.ok(composeMotif(GIFT_REASONS, 'test', 'x'.repeat(MOTIF_DETAIL_MAX)).ok);
  });

  it('a des identifiants uniques dans chaque liste', () => {
    for (const list of [
      GIFT_REASONS,
      REVOKE_REASONS,
      VOID_TRADE_REASONS,
      TRADE_BAN_REASONS,
      TRADE_UNBAN_REASONS,
    ]) {
      assert.equal(new Set(list.map((r) => r.id)).size, list.length);
      assert.ok(list.some((r) => r.id === 'autre'));
    }
  });
});
