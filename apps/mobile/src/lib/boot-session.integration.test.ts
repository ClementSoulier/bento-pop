import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { makeSession, memoryStorage, startGotrueStub, type GotrueStub } from '../test/gotrue-stub';
import {
  DEVICE_ACCOUNT_KEY,
  authStorageKey,
  bootSession,
  parseDeviceAccount,
  parseStoredSession,
  serializeDeviceAccount,
  type DeviceAccount,
} from './boot-session';
import { CaptchaError } from './captcha';
import { withTimeout } from './with-timeout';

/**
 * Le lancement, chantier 28 (D5, D6), avec le vrai `supabase-js` contre un
 * bouchon de GoTrue. Le délai de l'app, 8 secondes, devient 150 ms, et le
 * renouvellement lent du bouchon 600 ms : la même course, quarante fois plus
 * vite.
 */

const OLD = { id: '0b7c6d5e-4f3a-4b2c-8d1e-0f9a8b7c6d5e', is_anonymous: true };
const TIMEOUT = 150;
const SLOW = 600;

let stub: GotrueStub;
const clients: SupabaseClient[] = [];

before(async () => {
  stub = await startGotrueStub({ refreshUser: OLD });
});

beforeEach(() => {
  stub.requests.length = 0;
  stub.signups.length = 0;
  stub.refresh = { kind: 'ok', delayMs: 0 };
});

/**
 * Chaque client arrête son renouvellement automatique une fois son
 * initialisation finie, bouchon encore ouvert : arrêté avant, `auth-js` le
 * relance à la fin de l'initialisation ; bouchon fermé avant, il réessaie
 * sans fin de renouveler contre un port mort.
 */
after(async () => {
  for (const client of clients) {
    await client.auth.initialize();
    await client.auth.stopAutoRefresh();
  }
  await stub.close();
});

/** Un téléphone : son stockage, et le client que l'app crée au démarrage. */
function phone({ stored, device }: { stored?: object; device?: DeviceAccount } = {}) {
  const storage = memoryStorage();
  const key = authStorageKey(stub.url);
  if (stored) storage.items.set(key, JSON.stringify(stored));
  if (device) storage.items.set(DEVICE_ACCOUNT_KEY, serializeDeviceAccount(device));
  const client = createClient(stub.url, 'cle-anon-de-test', {
    auth: { storage, storageKey: key, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    realtime: { transport: class {} as never },
  });
  clients.push(client);
  const deps = {
    auth: client.auth,
    readStoredSession: async () => parseStoredSession((await storage.getItem(key)) ?? null),
    readDeviceAccount: async () => parseDeviceAccount((await storage.getItem(DEVICE_ACCOUNT_KEY)) ?? null),
    captchaToken: async (): Promise<string | undefined> => undefined,
    createIfMissing: true,
    timeoutMs: TIMEOUT,
  };
  const storedUser = () => parseStoredSession(storage.items.get(key) ?? null)?.userId ?? null;
  return { client, deps, storedUser };
}

const refreshes = () => stub.requests.filter((r) => r.path === '/auth/v1/token').length;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('le lancement d’avant le chantier 28', () => {
  /**
   * Les lignes 58 à 76 de `session.ts` d'avant, recopiées telles quelles.
   *
   * Le renouvellement traîne au-delà du délai : l'app crée un compte, l'ouvre,
   * et range sa session à la place de l'ancienne. Ici le renouvellement finit
   * par aboutir et remet l'ancienne session dans le stockage, sous un compte
   * neuf déjà ouvert : l'app et son stockage ne parlent plus du même compte.
   * S'il échoue sur le réseau, l'ancienne ne revient jamais : c'est la perte.
   */
  it('ouvre un compte neuf quand le renouvellement traîne', async () => {
    stub.refresh = { kind: 'ok', delayMs: SLOW };
    const { client, storedUser } = phone({ stored: makeSession(OLD, { expired: true }) });

    const existing = await withTimeout(
      client.auth.getSession().then(({ data }) => data.session),
      TIMEOUT,
      null,
    );
    let session = existing;
    if (!session) {
      const signIn = client.auth.signInAnonymously().then(({ data, error }) => {
        if (error) throw error;
        return data.session;
      });
      session = await withTimeout(signIn, TIMEOUT, null);
    }

    assert.equal(stub.signups.length, 1, 'un compte a été créé');
    assert.equal(session?.user.id, stub.signups[0], "l'app s'ouvre sur le compte neuf");
    assert.equal(storedUser(), stub.signups[0], "sa session a pris la place de l'ancienne");

    await wait(SLOW + 100);
    assert.equal(storedUser(), OLD.id, "le renouvellement remet l'ancienne, sous le compte neuf ouvert");
  });
});

describe('bootSession', () => {
  it('rend la session rangée quand elle est valide, sans renouveler', async () => {
    const { deps } = phone({ stored: makeSession(OLD), device: { userId: OLD.id, email: null } });
    const outcome = await bootSession(deps);
    assert.equal(outcome.kind, 'session');
    assert.equal(outcome.kind === 'session' && outcome.session.user.id, OLD.id);
    assert.equal(refreshes(), 0);
  });

  it('rend la session renouvelée à temps', async () => {
    const { deps } = phone({ stored: makeSession(OLD, { expired: true }), device: { userId: OLD.id, email: null } });
    const outcome = await bootSession(deps);
    assert.equal(outcome.kind, 'session');
    assert.equal(stub.signups.length, 0);
  });

  /** D5 : le défaut d'au-dessus, corrigé. */
  it('ne crée aucun compte quand le renouvellement traîne, et garde le compte', async () => {
    stub.refresh = { kind: 'ok', delayMs: SLOW };
    const { client, deps, storedUser } = phone({
      stored: makeSession(OLD, { expired: true }),
      device: { userId: OLD.id, email: null },
    });
    const events: string[] = [];
    client.auth.onAuthStateChange((event, session) => {
      events.push(`${event}:${session?.user.id ?? 'aucun'}`);
    });

    const outcome = await bootSession(deps);
    assert.deepEqual(outcome, { kind: 'pending', userId: OLD.id });
    assert.equal(stub.signups.length, 0, 'aucun compte créé');

    await wait(SLOW + 100);
    assert.equal(storedUser(), OLD.id);
    assert.ok(
      events.some((e) => e === `TOKEN_REFRESHED:${OLD.id}` || e === `INITIAL_SESSION:${OLD.id}`),
      `le compte arrive par onAuthStateChange : ${events.join(', ')}`,
    );
  });

  /** La première ouverture de la nouvelle version : une session de la 1.1, pas encore de marque. */
  it('attend aussi une session rangée sans marque, celle d’une version d’avant', async () => {
    stub.refresh = { kind: 'ok', delayMs: SLOW };
    const { deps } = phone({ stored: makeSession(OLD, { expired: true }) });
    const outcome = await bootSession(deps);
    assert.deepEqual(outcome, { kind: 'pending', userId: OLD.id });
    assert.equal(stub.signups.length, 0);
  });

  /** D6 : un compte gardé dont la session est refusée pour de bon se retrouve d'un code. */
  it('propose de se reconnecter quand la session d’un compte gardé est refusée', async () => {
    stub.refresh = { kind: 'revoked', delayMs: 0 };
    const { deps, storedUser } = phone({
      stored: makeSession({ ...OLD, is_anonymous: false, email: 'popy@recette.test' }, { expired: true }),
      device: { userId: OLD.id, email: 'popy@recette.test' },
    });
    const outcome = await bootSession(deps);
    assert.deepEqual(outcome, { kind: 'lost', device: { userId: OLD.id, email: 'popy@recette.test' } });
    assert.equal(stub.signups.length, 0, 'aucun compte créé');
    assert.equal(storedUser(), null, 'auth-js a effacé la session refusée');
  });

  /** D6 : un anonyme refusé est perdu, rien ne le retrouve ; un compte neuf le remplace. */
  it('remplace un compte anonyme dont la session est refusée', async () => {
    stub.refresh = { kind: 'revoked', delayMs: 0 };
    const { deps } = phone({
      stored: makeSession(OLD, { expired: true }),
      device: { userId: OLD.id, email: null },
    });
    const outcome = await bootSession(deps);
    assert.equal(outcome.kind, 'created');
    assert.equal(outcome.kind === 'created' && outcome.replacing, OLD.id);
    assert.equal(stub.signups.length, 1);
  });

  it('crée un compte anonyme au premier lancement', async () => {
    const { deps, storedUser } = phone();
    const outcome = await bootSession(deps);
    assert.equal(outcome.kind, 'created');
    assert.equal(outcome.kind === 'created' && outcome.replacing, null);
    assert.equal(storedUser(), stub.signups[0]);
  });

  it('ne rend rien au premier lancement sans réseau', async () => {
    const closed = await startGotrueStub({ refreshUser: OLD });
    await closed.close();
    const storage = memoryStorage();
    const client = createClient(closed.url, 'cle-anon-de-test', {
      auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      realtime: { transport: class {} as never },
    });
    clients.push(client);
    const outcome = await bootSession({
      auth: client.auth,
      readStoredSession: async () => null,
      readDeviceAccount: async () => null,
      captchaToken: async () => undefined,
      createIfMissing: true,
      timeoutMs: TIMEOUT,
    });
    assert.equal(outcome.kind, 'offline');
  });
});

describe('bootSession sur le web (chantier 51, D5)', () => {
  /** Le lancement d'une page : sans compte, il n'en crée pas et ne demande aucun jeton. */
  const visit = (deps: ReturnType<typeof phone>['deps']) => {
    const asked = { tokens: 0 };
    const outcome = bootSession({
      ...deps,
      createIfMissing: false,
      captchaToken: async () => {
        asked.tokens += 1;
        return 'jeton-de-test';
      },
    });
    return { asked, outcome };
  };

  it('une première visite ne crée aucun compte', async () => {
    const { deps } = phone();
    const { asked, outcome } = visit(deps);
    assert.deepEqual(await outcome, { kind: 'none' });
    assert.equal(asked.tokens, 0);
    assert.equal(stub.signups.length, 0);
  });

  it('un compte anonyme dont la session est refusée n’est pas remplacé par une visite', async () => {
    stub.refresh = { kind: 'revoked', delayMs: 0 };
    const { deps } = phone({
      stored: makeSession(OLD, { expired: true }),
      device: { userId: OLD.id, email: null },
    });
    assert.deepEqual(await visit(deps).outcome, { kind: 'none' });
    assert.equal(stub.signups.length, 0);
  });

  it('rend la session rangée, et un compte gardé se reconnecte comme dans l’app', async () => {
    const back = phone({ stored: makeSession(OLD), device: { userId: OLD.id, email: null } });
    assert.equal((await visit(back.deps).outcome).kind, 'session');

    stub.refresh = { kind: 'revoked', delayMs: 0 };
    const lost = phone({
      stored: makeSession(OLD, { expired: true }),
      device: { userId: OLD.id, email: 'popy@recette.test' },
    });
    assert.equal((await visit(lost.deps).outcome).kind, 'lost');
    assert.equal(stub.signups.length, 0);
  });
});

describe('bootSession et le captcha', () => {
  const signupBody = () => {
    const request = stub.requests.find((r) => r.path === '/auth/v1/signup');
    return request ? (JSON.parse(request.body || '{}') as Record<string, unknown>) : null;
  };

  it('joint le jeton à la création du compte, là où GoTrue le lit', async () => {
    const { deps } = phone();
    const outcome = await bootSession({ ...deps, captchaToken: async () => 'jeton-de-test' });
    assert.equal(outcome.kind, 'created');
    assert.deepEqual(signupBody()?.gotrue_meta_security, { captcha_token: 'jeton-de-test' });
  });

  it('ne joint rien sans clé de site', async () => {
    const { deps } = phone();
    await bootSession(deps);
    assert.equal(stub.signups.length, 1);
    const security = signupBody()?.gotrue_meta_security as { captcha_token?: unknown } | undefined;
    assert.equal(security?.captcha_token, undefined);
  });

  it('ne demande pas de jeton quand la session rangée suffit', async () => {
    let asked = 0;
    const { deps } = phone({ stored: makeSession(OLD), device: { userId: OLD.id, email: null } });
    const outcome = await bootSession({
      ...deps,
      captchaToken: async () => {
        asked += 1;
        return 'jeton-de-test';
      },
    });
    assert.equal(outcome.kind, 'session');
    assert.equal(asked, 0);
  });

  /** Turnstile injoignable, ou une case à toucher au lancement : comme hors ligne, l'échec rapporté. */
  it('s’ouvre hors ligne quand le captcha échoue, sans rien demander à GoTrue', async () => {
    const { deps } = phone();
    const failure = new CaptchaError('interactive');
    const outcome = await bootSession({
      ...deps,
      captchaToken: async () => {
        throw failure;
      },
    });
    assert.deepEqual(outcome, { kind: 'offline', error: failure });
    assert.equal(stub.signups.length, 0);
    assert.equal(stub.requests.filter((r) => r.path === '/auth/v1/signup').length, 0);
  });

  it('rapporte le refus de GoTrue, jeton refusé par Cloudflare', async () => {
    stub.fail.set('/auth/v1/signup', {
      status: 400,
      body: { code: 400, error_code: 'captcha_failed', msg: 'captcha protection: request disallowed (invalid-input-response)' },
    });
    try {
      const { deps } = phone();
      const outcome = await bootSession({ ...deps, captchaToken: async () => 'jeton-refuse' });
      assert.equal(outcome.kind, 'offline');
      assert.equal(outcome.kind === 'offline' && (outcome.error as { code?: string }).code, 'captcha_failed');
    } finally {
      stub.fail.clear();
    }
  });
});

describe('les clés de l’appareil', () => {
  /**
   * La clé de la session doit rester celle que `supabase-js` calcule seul :
   * une autre clé ferait perdre leur session à tous les téléphones qui
   * passent à la nouvelle version.
   */
  it('authStorageKey rend la clé par défaut de supabase-js', () => {
    for (const url of ['https://ggjgktbcqumfxrixcdyx.supabase.co', 'http://127.0.0.1:54331']) {
      const client = createClient(url, 'cle-anon-de-test', {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { transport: class {} as never },
      });
      assert.equal(authStorageKey(url), (client as unknown as { storageKey: string }).storageKey);
    }
  });

  it('parseStoredSession lit l’identifiant, et rien d’illisible', () => {
    assert.deepEqual(parseStoredSession(JSON.stringify(makeSession(OLD))), { userId: OLD.id });
    assert.equal(parseStoredSession(null), null);
    assert.equal(parseStoredSession('pas du json'), null);
    assert.deepEqual(parseStoredSession('{}'), { userId: null });
  });

  it('la marque de l’appareil fait l’aller-retour, et refuse une forme inattendue', () => {
    const device = { userId: OLD.id, email: 'popy@recette.test' };
    assert.deepEqual(parseDeviceAccount(serializeDeviceAccount(device)), device);
    assert.deepEqual(parseDeviceAccount(serializeDeviceAccount({ userId: OLD.id, email: null })), {
      userId: OLD.id,
      email: null,
    });
    assert.equal(parseDeviceAccount('{"email":"x@y.fr"}'), null);
    assert.equal(parseDeviceAccount('nope'), null);
  });
});
