import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { STUB_CLIENT_OPTIONS, startPostgrestStub, type PostgrestStub } from '../test/postgrest-stub';
import {
  claimGuestProfile,
  fetchGuestBadges,
  hasGuestBadge,
  isComposedByTeam,
  previewGuestClaim,
  type GuestClaimClient,
} from './guest-claim';
import type { Database } from '@/supabase/types';

/**
 * Les appels du chantier 35, avec un vrai `supabase-js` contre le bouchon
 * PostgREST : le nom de chaque fonction, ses arguments, et ce que l'app garde
 * de la réponse. Les règles elles-mêmes se contrôlent contre un Supabase
 * local, `scripts/check-guest-claims.mjs`.
 */

let stub: PostgrestStub;
let client: GuestClaimClient;

before(async () => {
  stub = await startPostgrestStub();
  client = createClient<Database>(stub.url, 'cle-anon-de-test', STUB_CLIENT_OPTIONS);
});

afterEach(() => {
  stub.requests.length = 0;
});

after(() => stub.close());

const body = (i = 0) => JSON.parse(stub.requests[i]?.body ?? '{}');

describe('l’aperçu', () => {
  it('envoie le code lu comme la base le lit, rend le profil', async () => {
    stub.enqueue({
      pseudo: 'elda',
      display_name: 'Elda',
      avatar: 'fille',
      guest_badge: true,
      bento_id: 'b1',
      bento_slug: 'mon-bento',
      has_profile: false,
    });
    const preview = await previewGuestClaim(client, ' 7kq2-m9xo ');
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/preview_guest_claim');
    assert.deepEqual(body(), { p_code: '7KQ2M9X0' });
    assert.deepEqual(preview, {
      ok: true,
      pseudo: 'elda',
      displayName: 'Elda',
      avatar: 'fille',
      guestBadge: true,
      bentoId: 'b1',
      bentoSlug: 'mon-bento',
      hasProfile: false,
      // Une base d'avant le chantier 50 ne rend ni l'un ni l'autre.
      recovery: false,
      mergePseudo: null,
    });
  });

  it('rend un compte perdu, et le profil qui s’y fondra', async () => {
    stub.enqueue({
      pseudo: 'ancien',
      display_name: null,
      avatar: null,
      guest_badge: false,
      bento_id: null,
      bento_slug: null,
      has_profile: false,
      recovery: true,
      merge_pseudo: 'refait',
    });
    const preview = await previewGuestClaim(client, '7KQ2-M9XD');
    assert.equal(preview.ok && preview.recovery, true);
    assert.equal(preview.ok && preview.mergePseudo, 'refait');
  });

  it('rend un refus attendu sans lever', async () => {
    stub.enqueue({ error: 'guest_code_invalid' });
    assert.deepEqual(await previewGuestClaim(client, 'ZZZZ-ZZZZ'), { ok: false, error: 'guest_code_invalid' });
  });

  it('lève une panne', async () => {
    stub.enqueue({ message: 'boom', code: 'XX000' }, 500);
    await assert.rejects(previewGuestClaim(client, 'ZZZZ-ZZZZ'));
  });
});

describe('la réclamation', () => {
  it('envoie le code et les CGU, rend le pseudo et la fusion', async () => {
    stub.enqueue({ pseudo: 'elda', merged: false });
    const outcome = await claimGuestProfile(client, '7KQ2-M9XD', '2026-12-01T10:00:00.000Z');
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/claim_guest_profile');
    assert.deepEqual(body(), { p_code: '7KQ2M9XD', p_terms_accepted_at: '2026-12-01T10:00:00.000Z' });
    assert.deepEqual(outcome, { ok: true, pseudo: 'elda', merged: false });
  });

  it('envoie des CGU vides pour une fusion, et rend le refus d’édition', async () => {
    stub.enqueue({ error: 'guest_claim_edition_conflict' });
    const outcome = await claimGuestProfile(client, '7KQ2-M9XD', null);
    assert.equal(body().p_terms_accepted_at, null);
    assert.deepEqual(outcome, { ok: false, error: 'guest_claim_edition_conflict' });
  });
});

describe('les comptes à tampon', () => {
  it('lit les seuls comptes à tampon, identifiant et pseudo', async () => {
    stub.enqueue([{ id: 'u1', pseudo: 'Elda', kind: 'editorial' }, { id: 'u2', pseudo: 'Rob', kind: 'member' }]);
    const badges = await fetchGuestBadges(client);
    assert.equal(stub.requests[0]?.path, '/rest/v1/users');
    assert.match(stub.requests[0]?.query ?? '', /select=id,pseudo,kind/);
    assert.match(stub.requests[0]?.query ?? '', /guest_badge_at=not\.is\.null/);
    assert.equal(hasGuestBadge(badges, { pseudo: 'elda' }), true);
    assert.equal(isComposedByTeam(badges, { pseudo: 'elda' }), true);
    assert.equal(isComposedByTeam(badges, { id: 'u2' }), false);
  });

  it('rend une liste vide sur une base d’avant la migration', async () => {
    stub.enqueue({ message: 'column users.guest_badge_at does not exist', code: '42703' }, 400);
    const badges = await fetchGuestBadges(client);
    assert.equal(badges.ids.size, 0);
  });
});
