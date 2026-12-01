import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addressKey, createPendingTracker, MAX_BODY_BYTES, refuseRequest } from './request-guard';

const SITE = 'https://bento-pop.com';
const headers = (h: Record<string, string>) => ({
  get: (name: string) => h[name.toLowerCase()] ?? null,
});

test('un POST JSON du site passe', () => {
  assert.equal(
    refuseRequest(
      headers({ 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }),
      SITE,
    ),
    null,
  );
  assert.equal(
    refuseRequest(
      headers({
        'content-type': 'application/json; charset=utf-8',
        origin: 'https://bento-pop.com',
      }),
      SITE,
    ),
    null,
  );
  assert.equal(
    refuseRequest(headers({ 'content-type': 'application/json' }), SITE),
    null,
    'client sans navigateur',
  );
});

test('un formulaire ou un autre site est refusé', () => {
  assert.equal(
    refuseRequest(headers({ 'content-type': 'text/plain', 'sec-fetch-site': 'same-origin' }), SITE),
    'bad_type',
  );
  assert.equal(
    refuseRequest(headers({ 'content-type': 'application/x-www-form-urlencoded' }), SITE),
    'bad_type',
  );
  assert.equal(refuseRequest(headers({}), SITE), 'bad_type');
  assert.equal(
    refuseRequest(
      headers({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }),
      SITE,
    ),
    'cross_site',
  );
  assert.equal(
    refuseRequest(
      headers({ 'content-type': 'application/json', 'sec-fetch-site': 'same-site' }),
      SITE,
    ),
    'cross_site',
  );
  assert.equal(
    refuseRequest(
      headers({ 'content-type': 'application/json', origin: 'https://attaquant.example' }),
      SITE,
    ),
    'cross_site',
  );
});

test('un corps démesuré est refusé avant d’être lu', () => {
  const big = String(MAX_BODY_BYTES + 1);
  assert.equal(
    refuseRequest(headers({ 'content-type': 'application/json', 'content-length': big }), SITE),
    'too_large',
  );
});

test('la clé d’une adresse IPv6 est son préfixe /64', () => {
  assert.equal(addressKey('203.0.113.7'), '203.0.113.7');
  assert.equal(addressKey('2001:db8:85a3:12:1:2:3:4'), '2001:db8:85a3:12::/64');
  assert.equal(addressKey('2001:0db8:85a3:0012:ffff::1'), '2001:db8:85a3:12::/64');
  assert.equal(addressKey('2001:db8::1'), '2001:db8:0:0::/64');
  assert.equal(addressKey(null), 'inconnu');
});

test('au plus 3 commandes en attente par adresse pendant la fenêtre', () => {
  const tracker = createPendingTracker({ limit: 3, windowMs: 31 * 60_000 });
  const t0 = 1_000_000;
  for (const id of ['a', 'b', 'c']) {
    assert.equal(tracker.canReserve('ip', t0), true);
    tracker.record('ip', id, t0);
  }
  assert.equal(tracker.canReserve('ip', t0 + 1000), false);
  assert.equal(tracker.canReserve('autre', t0 + 1000), true);
  tracker.release('ip', 'b');
  assert.equal(tracker.canReserve('ip', t0 + 2000), true, 'une commande rendue libère sa place');
  tracker.record('ip', 'd', t0 + 2000);
  assert.equal(
    tracker.canReserve('ip', t0 + 31 * 60_000 + 1),
    true,
    'la fenêtre passée, tout se libère',
  );
});
