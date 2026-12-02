import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { makeSession, memoryStorage, startGotrueStub, type GotrueStub } from '../test/gotrue-stub';
import type { Database } from '@/supabase/types';
import { ENSURE_ACCOUNT_TIMEOUT, accountError } from './account';
import {
  confirmKeepCode,
  confirmSignInCode,
  deleteOwnAccountNow,
  requestKeepCode,
  requestSignInCode,
  sendKeepCode,
  type AccountClient,
  type EnsureAccount,
} from './account-actions';
import { CaptchaError } from './captcha';

/**
 * Les appels de garder son compte et de se reconnecter, chantier 28, avec le
 * vrai `supabase-js` contre le bouchon de GoTrue. Ce qu'ils gardent : la forme
 * de chaque requête, celle que la vraie authentification a acceptée dans
 * `scripts/check-account.mjs`, et le refus qui remonte intact.
 */

const ME = { id: '6c5b4a39-2817-4f6e-9d5c-4b3a29180f7e', is_anonymous: true };

let stub: GotrueStub;
let phone: AccountClient;
const storage = memoryStorage();

const OPTIONS = { realtime: { transport: class {} as never } };

before(async () => {
  stub = await startGotrueStub({ refreshUser: ME });
  phone = createClient<Database>(stub.url, 'cle-anon-de-test', {
    ...OPTIONS,
    auth: { storage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const session = makeSession(ME);
  const { error } = await phone.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) throw error;
});

beforeEach(() => {
  stub.requests.length = 0;
  stub.fail.clear();
});

after(() => stub.close());

const body = (path: string) => {
  const request = stub.requests.find((r) => r.path === path);
  return request ? (JSON.parse(request.body || '{}') as Record<string, unknown>) : null;
};

describe('garder son compte', () => {
  it('demande un code pour l’adresse rangée en minuscules, sans espaces', async () => {
    const email = await requestKeepCode(phone, '  Popy@Recette.TEST ');
    assert.equal(email, 'popy@recette.test');
    const request = stub.requests.find((r) => r.path === '/auth/v1/user');
    assert.equal(request?.method, 'PUT');
    assert.equal(body('/auth/v1/user')?.email, 'popy@recette.test');
  });

  it('vérifie le code comme un changement d’adresse', async () => {
    const user = await confirmKeepCode(phone, 'popy@recette.test', '123456');
    assert.equal(user.id, ME.id);
    assert.deepEqual(
      { email: body('/auth/v1/verify')?.email, token: body('/auth/v1/verify')?.token, type: body('/auth/v1/verify')?.type },
      { email: 'popy@recette.test', token: '123456', type: 'email_change' },
    );
  });

  it('laisse remonter le refus d’une adresse déjà gardée', async () => {
    stub.fail.set('/auth/v1/user', {
      status: 422,
      body: { code: 422, error_code: 'email_exists', msg: 'A user with this email address has already been registered' },
    });
    await assert.rejects(
      () => requestKeepCode(phone, 'prise@recette.test'),
      (e) => accountError(e) === 'email-taken',
    );
  });

  it('laisse remonter le refus d’un code faux', async () => {
    stub.fail.set('/auth/v1/verify', {
      status: 403,
      body: { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' },
    });
    await assert.rejects(
      () => confirmKeepCode(phone, 'popy@recette.test', '000000'),
      (e) => accountError(e) === 'wrong-code',
    );
  });
});

/**
 * Un téléphone sans compte : le lancement n'a pas pu le créer (captcha,
 * réseau), et aucun pseudo ne l'a encore fait naître. Relevé le 2 décembre
 * 2026 sur la build 17 : « Garde ton compte » échouait sans rien envoyer.
 */
describe('garder son compte sans compte sur le téléphone', () => {
  /** Un client neuf, sans session, à côté de celui du téléphone. */
  const freshPhone = () =>
    createClient<Database>(stub.url, 'cle-anon-de-test', {
      ...OPTIONS,
      auth: { storage: memoryStorage(), persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });

  it('sans session, l’envoi du code échoue sur le téléphone même', async () => {
    await assert.rejects(
      () => requestKeepCode(freshPhone(), 'popy@recette.test'),
      (e) => (e as { name?: string }).name === 'AuthSessionMissingError',
    );
    assert.equal(stub.requests.length, 0, 'rien n’est parti');
  });

  it('crée le compte manquant, puis demande le code avec sa session', async () => {
    const fresh = freshPhone();
    const ensureAccount: EnsureAccount = async () => {
      const { data, error } = await fresh.auth.signInAnonymously();
      if (error) throw error;
      if (!data.user) throw new Error('Compte anonyme sans utilisateur');
      return { userId: data.user.id };
    };
    const signupsBefore = stub.signups.length;

    const email = await sendKeepCode(fresh, ' Popy@Recette.test', ensureAccount);

    assert.equal(email, 'popy@recette.test');
    assert.equal(stub.signups.length, signupsBefore + 1, 'un compte anonyme créé');
    const paths = stub.requests.map((r) => `${r.method} ${r.path}`);
    assert.deepEqual(paths, ['POST /auth/v1/signup', 'PUT /auth/v1/user'], 'le compte, puis le code');
    assert.equal(body('/auth/v1/user')?.email, 'popy@recette.test');
  });

  it('ne recrée rien quand le compte est là', async () => {
    let asked = 0;
    const email = await sendKeepCode(phone, 'popy@recette.test', async () => {
      asked += 1;
      return { userId: ME.id };
    });
    assert.equal(email, 'popy@recette.test');
    assert.equal(asked, 1);
    assert.deepEqual(
      stub.requests.map((r) => r.path),
      ['/auth/v1/user'],
    );
  });

  it('s’arrête sans rien dire quand la feuille du captcha est fermée', async () => {
    const email = await sendKeepCode(freshPhone(), 'popy@recette.test', async () => ({
      userId: null,
      error: null,
    }));
    assert.equal(email, null);
    assert.equal(stub.requests.length, 0);
  });

  it('laisse remonter ce qui a empêché le compte, sans demander de code', async () => {
    await assert.rejects(
      () =>
        sendKeepCode(freshPhone(), 'popy@recette.test', async () => ({
          userId: null,
          error: new CaptchaError('failed', '110200'),
        })),
      (e) => accountError(e) === 'captcha',
    );
    await assert.rejects(
      () =>
        sendKeepCode(freshPhone(), 'popy@recette.test', async () => ({
          userId: null,
          error: new Error(ENSURE_ACCOUNT_TIMEOUT),
        })),
      (e) => accountError(e) === 'network',
    );
    assert.equal(stub.requests.length, 0);
  });
});

describe('se reconnecter', () => {
  /** Sans `create_user: false`, une adresse inconnue ouvrirait un compte vide. */
  it('demande un code sans jamais créer de compte', async () => {
    await requestSignInCode(phone, 'Popy@recette.test');
    assert.equal(body('/auth/v1/otp')?.email, 'popy@recette.test');
    assert.equal(body('/auth/v1/otp')?.create_user, false);
  });

  /** Un appel sans session : le jeton du captcha, là où GoTrue le lit. */
  it('joint le jeton du captcha à la demande de code', async () => {
    await requestSignInCode(phone, 'popy@recette.test', 'jeton-de-test');
    assert.deepEqual(body('/auth/v1/otp')?.gotrue_meta_security, { captcha_token: 'jeton-de-test' });
  });

  it('laisse remonter le refus du captcha', async () => {
    stub.fail.set('/auth/v1/otp', {
      status: 400,
      body: { code: 400, error_code: 'captcha_failed', msg: 'captcha protection: request disallowed (no captcha response)' },
    });
    await assert.rejects(
      () => requestSignInCode(phone, 'popy@recette.test'),
      (e) => accountError(e) === 'captcha',
    );
  });

  it('vérifie le code sur un client sans stockage, et rend la session', async () => {
    const signInStorage = memoryStorage();
    const signIn = createClient<Database>(stub.url, 'cle-anon-de-test', {
      ...OPTIONS,
      auth: { storage: signInStorage, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const before = [...storage.items.entries()];

    const session = await confirmSignInCode(signIn, 'popy@recette.test', '654321');
    assert.equal(session.user.id, ME.id);
    assert.equal(body('/auth/v1/verify')?.type, 'email');
    assert.equal(signInStorage.items.size, 0, 'rien de rangé par le client à part');
    assert.deepEqual([...storage.items.entries()], before, 'la session du téléphone n’a pas bougé');
  });

  it('laisse remonter le refus d’une adresse sans compte', async () => {
    stub.fail.set('/auth/v1/otp', {
      status: 422,
      body: { code: 422, error_code: 'otp_disabled', msg: 'Signups not allowed for otp' },
    });
    await assert.rejects(
      () => requestSignInCode(phone, 'inconnue@recette.test'),
      (e) => accountError(e) === 'no-account',
    );
  });
});

describe('supprimer son compte', () => {
  it('appelle delete_own_account avec la session du téléphone', async () => {
    await deleteOwnAccountNow(phone);
    const request = stub.requests.find((r) => r.path === '/rest/v1/rpc/delete_own_account');
    assert.equal(request?.method, 'POST');
  });
});
