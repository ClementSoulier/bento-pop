import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NEWSLETTER_PATH,
  NEWSLETTER_SNOOZE_MS,
  NewsletterError,
  fetchNewsletterStatus,
  isSnoozed,
  newsletterConfirmMessage,
  newsletterSnoozeKey,
  newsletterSubscribedMessage,
  parseSnooze,
  shouldOfferNewsletter,
  subscribeToNewsletter,
} from './newsletter';

const LANDING = 'https://bento-pop.com';
const DAY = 24 * 60 * 60 * 1000;

type Seen = { url: string; method: string; headers: Record<string, string> };

/** Un `fetch` qui répond `status` et `body`, et retient ce qu'on lui a demandé. */
function fakeFetch(status: number, body: unknown, seen: Seen[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    seen.push({
      url,
      method: init.method ?? 'GET',
      headers: init.headers as Record<string, string>,
    });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
}

describe('newsletter, appels à la landing', () => {
  it('lit l’état avec le jeton de la session, en GET', async () => {
    const seen: Seen[] = [];
    const status = await fetchNewsletterStatus(
      fakeFetch(200, { status: 'none' }, seen),
      LANDING,
      'jeton',
    );
    assert.equal(status, 'none');
    assert.equal(seen[0]?.url, `${LANDING}${NEWSLETTER_PATH}`);
    assert.equal(seen[0]?.method, 'GET');
    assert.equal(seen[0]?.headers.Authorization, 'Bearer jeton');
  });

  it('rend « subscribed » pour une adresse inscrite', async () => {
    assert.equal(
      await fetchNewsletterStatus(fakeFetch(200, { status: 'subscribed' }), LANDING, 'jeton'),
      'subscribed',
    );
  });

  it('lève une erreur portant le statut sur un refus, une panne ou une réponse illisible', async () => {
    for (const [status, body] of [
      [401, { error: 'unauthorized' }],
      [403, { error: 'not_kept' }],
      [404, '<html>Not found</html>'],
      [503, { error: 'unavailable' }],
      [200, { status: 'peut-être' }],
      [200, 'pas du json'],
    ] as const) {
      await assert.rejects(
        () => fetchNewsletterStatus(fakeFetch(status, body), LANDING, 'jeton'),
        (e: unknown) => e instanceof NewsletterError && e.status === status,
        `${status} ${JSON.stringify(body)}`,
      );
    }
  });

  it('s’abonne en POST, et n’y croit que si la landing confirme', async () => {
    const seen: Seen[] = [];
    await subscribeToNewsletter(fakeFetch(200, { status: 'subscribed' }, seen), LANDING, 'jeton');
    assert.equal(seen[0]?.method, 'POST');
    assert.equal(seen[0]?.headers.Authorization, 'Bearer jeton');

    await assert.rejects(() =>
      subscribeToNewsletter(fakeFetch(200, { status: 'none' }), LANDING, 'j'),
    );
    await assert.rejects(() =>
      subscribeToNewsletter(fakeFetch(429, { error: 'rate_limited' }), LANDING, 'j'),
    );
    await assert.rejects(() => subscribeToNewsletter(fakeFetch(503, {}), LANDING, 'j'));
  });
});

describe('newsletter, le bandeau', () => {
  const offer = {
    email: 'popy@exemple.fr',
    status: 'none' as const,
    snoozed: false,
    offline: false,
  };

  it('ne paraît que pour un compte gardé, pas inscrit, sans croix récente, en ligne', () => {
    assert.equal(shouldOfferNewsletter(offer), true);
    assert.equal(shouldOfferNewsletter({ ...offer, email: null }), false);
    assert.equal(shouldOfferNewsletter({ ...offer, status: 'subscribed' }), false);
    assert.equal(shouldOfferNewsletter({ ...offer, status: undefined }), false);
    assert.equal(shouldOfferNewsletter({ ...offer, snoozed: true }), false);
    assert.equal(shouldOfferNewsletter({ ...offer, offline: true }), false);
  });

  it('revient 30 jours après la croix', () => {
    const now = 1_800_000_000_000;
    assert.equal(isSnoozed(null, now), false);
    assert.equal(isSnoozed(now, now), true);
    assert.equal(isSnoozed(now - 29 * DAY, now), true);
    assert.equal(isSnoozed(now - NEWSLETTER_SNOOZE_MS, now), false);
    assert.equal(isSnoozed(now - 31 * DAY, now), false);
    // Une date à venir : l'horloge a reculé, la croix ne retient rien.
    assert.equal(isSnoozed(now + DAY, now), false);
  });

  it('lit la date de la croix, et rien de ce qui n’en est pas une', () => {
    assert.equal(parseSnooze('1800000000000'), 1_800_000_000_000);
    for (const raw of [null, '', 'hier', '-5', '0', 'NaN', 'Infinity']) {
      assert.equal(parseSnooze(raw), null, String(raw));
    }
  });

  it('range la croix par compte', () => {
    assert.notEqual(newsletterSnoozeKey('a'), newsletterSnoozeKey('b'));
  });

  it('montre l’adresse masquée, jamais en entier', () => {
    const email = 'clement@exemple.fr';
    for (const text of [newsletterConfirmMessage(email), newsletterSubscribedMessage(email)]) {
      assert.ok(text.includes('c•••@exemple.fr'), text);
      assert.ok(!text.includes(email), text);
    }
  });
});
