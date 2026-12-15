import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CaptchaError,
  captchaCancelled,
  captchaFailure,
  createCaptchaBroker,
  parseCaptchaMessage,
  createTurnstileWidget,
  turnstileOptions,
  turnstilePage,
  type CaptchaFailure,
  type CaptchaMessage,
  type TurnstileApi,
} from './captcha';

/**
 * Le captcha sans WebView : la page écrite, ce qu'elle dit lu, et la file des
 * demandes, pilotée comme le fait `components/captcha/Captcha.tsx`. Les délais
 * de l'app, 6 et 20 secondes, deviennent quelques dizaines de millisecondes.
 */

const KEY = '1x00000000000000000000BB';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * La page `silent` montée : ce que l'app lui demande, compté. Une demande part
 * au tour suivant de la file : chaque test l'attend avant de parler pour la page.
 */
function harness(idleMs = 40) {
  const broker = createCaptchaBroker(KEY, idleMs);
  const calls = { run: 0, stop: 0 };
  broker.attach({ run: () => (calls.run += 1), stop: () => (calls.stop += 1) });
  return { broker, calls };
}

const rejectsWith = (reason: CaptchaFailure) => (error: unknown) =>
  error instanceof CaptchaError && error.reason === reason;

describe('la page de Turnstile', () => {
  it('silencieuse : invisible sauf s’il faut toucher la case, posée à la demande', () => {
    const html = turnstilePage(KEY, 'silent');
    assert.match(html, /"sitekey":"1x00000000000000000000BB"/);
    assert.match(html, /"appearance":"interaction-only"/);
    assert.match(html, /"retry":"never"/);
    assert.match(html, /"language":"fr"/);
    assert.match(html, /api\.js\?render=explicit&onload=onTurnstileLoad/);
    assert.doesNotMatch(html, /post\(\{ type: 'ready' \}\);\s*window\.bentoRun\(\);/);
  });

  it('visible : toujours affichée, posée dès le chargement', () => {
    const html = turnstilePage(KEY, 'visible');
    assert.match(html, /"appearance":"always"/);
    assert.match(html, /"size":"flexible"/);
    assert.match(html, /post\(\{ type: 'ready' \}\);\s*window\.bentoRun\(\);/);
  });

  it('ne laisse pas une clé fermer le script', () => {
    const html = turnstilePage('</script><script>alert(1)</script>', 'silent');
    assert.doesNotMatch(html, /<\/script><script>alert/);
  });
});

/** Le widget posé dans la page du web, devant un faux script de Cloudflare. */
describe('le widget du web (chantier 51, D6)', () => {
  function page() {
    const messages: CaptchaMessage[] = [];
    const rendered: Record<string, unknown>[] = [];
    const removed: string[] = [];
    const api: TurnstileApi = {
      render: (_, options) => `w${rendered.push(options)}`,
      remove: (id) => void removed.push(id),
    };
    return { messages, rendered, removed, api, post: (m: CaptchaMessage) => void messages.push(m) };
  }
  const call = (options: Record<string, unknown> | undefined, name: string, value?: unknown) =>
    (options?.[name] as (value?: unknown) => unknown)(value);

  it('a les réglages de la page de l’app, et parle dans ses mots', () => {
    const { messages, rendered, api, post } = page();
    const widget = createTurnstileWidget({
      siteKey: KEY,
      mode: 'silent',
      turnstile: () => api,
      container: () => ({}),
      post,
    });
    widget.run();
    const [options] = rendered;
    assert.deepEqual(
      JSON.parse(JSON.stringify(options)),
      turnstileOptions(KEY, 'silent'),
      'les mêmes réglages que la WebView',
    );
    call(options, 'callback', 'XXXX.DUMMY.TOKEN.XXXX');
    assert.equal(call(options, 'error-callback', 110200), true);
    call(options, 'before-interactive-callback');
    call(options, 'expired-callback');
    call(options, 'timeout-callback');
    call(options, 'unsupported-callback');
    assert.deepEqual(messages, [
      { type: 'token', token: 'XXXX.DUMMY.TOKEN.XXXX' },
      { type: 'error', code: '110200' },
      { type: 'interactive' },
      { type: 'expired' },
      { type: 'error', code: 'timeout' },
      { type: 'error', code: 'unsupported' },
    ]);
  });

  it('pose un widget neuf à chaque demande, et enlève l’ancien', () => {
    const { rendered, removed, api, post } = page();
    const widget = createTurnstileWidget({
      siteKey: KEY,
      mode: 'visible',
      turnstile: () => api,
      container: () => ({}),
      post,
    });
    widget.run();
    widget.run();
    widget.stop();
    widget.stop();
    assert.equal(rendered.length, 2);
    assert.deepEqual(removed, ['w1', 'w2']);
  });

  it('script absent, vue partie ou refus de Cloudflare : un échec dit, jamais levé', () => {
    const { messages, api, post } = page();
    const broken: TurnstileApi = {
      ...api,
      render: () => {
        throw new Error('clé refusée');
      },
    };
    const cases = [
      { turnstile: () => null, container: () => ({}) },
      { turnstile: () => api, container: () => null },
      { turnstile: () => broken, container: () => ({}) },
    ];
    for (const parts of cases) {
      createTurnstileWidget({ siteKey: KEY, mode: 'silent', post, ...parts }).run();
    }
    assert.deepEqual(
      messages,
      cases.map(() => ({ type: 'error', code: 'render' })),
    );
  });
});

describe('parseCaptchaMessage', () => {
  it('lit ce que la page envoie', () => {
    assert.deepEqual(parseCaptchaMessage('{"type":"ready"}'), { type: 'ready' });
    assert.deepEqual(parseCaptchaMessage('{"type":"token","token":"XXXX.DUMMY.TOKEN.XXXX"}'), {
      type: 'token',
      token: 'XXXX.DUMMY.TOKEN.XXXX',
    });
    assert.deepEqual(parseCaptchaMessage('{"type":"error","code":"110200"}'), {
      type: 'error',
      code: '110200',
    });
    assert.deepEqual(parseCaptchaMessage('{"type":"error"}'), { type: 'error', code: 'inconnu' });
    assert.deepEqual(parseCaptchaMessage('{"type":"interactive"}'), { type: 'interactive' });
  });

  it('refuse le reste', () => {
    for (const raw of [
      '',
      'pas du json',
      'null',
      '42',
      '{"type":"token"}',
      '{"type":"token","token":""}',
      '{"type":"autre"}',
    ]) {
      assert.equal(parseCaptchaMessage(raw), null, raw);
    }
  });
});

describe('les demandes de jeton', () => {
  it('sans clé de site : aucun jeton, aucune page', async () => {
    const broker = createCaptchaBroker(null);
    assert.equal(broker.enabled, false);
    assert.equal(await broker.token({ interactive: true, timeoutMs: 50 }), undefined);
    assert.equal(broker.isMounted(), false);
  });

  it('monte la page, attend Turnstile, rend le jeton, puis la démonte', async () => {
    const { broker, calls } = harness();
    const token = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    assert.equal(broker.isMounted(), true);
    assert.equal(broker.generation(), 1);
    assert.equal(calls.run, 0, 'rien avant que Turnstile soit chargé');

    broker.fromSilent({ type: 'ready' });
    assert.equal(calls.run, 1);
    broker.fromSilent({ type: 'token', token: 'jeton-1' });
    assert.equal(await token, 'jeton-1');

    assert.equal(broker.isMounted(), true, 'gardée pour la demande suivante');
    await wait(60);
    assert.equal(broker.isMounted(), false, 'démontée une fois au repos');
  });

  it('enchaîne sur une page déjà prête, sans la recharger', async () => {
    const { broker, calls } = harness();
    const first = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'token', token: 'jeton-1' });
    await first;

    const second = broker.token({ interactive: false, timeoutMs: 200 });

    await wait(0);
    await wait(0);
    assert.equal(calls.run, 2, 'lancée tout de suite');
    assert.equal(broker.generation(), 1);
    broker.fromSilent({ type: 'token', token: 'jeton-2' });
    assert.equal(await second, 'jeton-2');
  });

  it('une demande à la fois : la suivante attend la fin de la première', async () => {
    const { broker, calls } = harness();
    const first = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    const second = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    await wait(0);
    assert.equal(calls.run, 1);
    broker.fromSilent({ type: 'token', token: 'jeton-1' });
    assert.equal(await first, 'jeton-1');
    await wait(0);
    assert.equal(calls.run, 2);
    broker.fromSilent({ type: 'token', token: 'jeton-2' });
    assert.equal(await second, 'jeton-2');
  });

  it('ignore un message en retard, d’une demande déjà finie', async () => {
    const { broker } = harness();
    const first = broker.token({ interactive: false, timeoutMs: 30 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    await assert.rejects(first, rejectsWith('timeout'));
    broker.fromSilent({ type: 'token', token: 'trop-tard' });

    const second = broker.token({ interactive: false, timeoutMs: 200 });

    await wait(0);
    await wait(0);
    broker.fromSilent({ type: 'token', token: 'jeton-2' });
    assert.equal(await second, 'jeton-2');
  });

  it('rapporte le refus de Turnstile', async () => {
    const { broker } = harness();
    const token = broker.token({ interactive: true, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'error', code: '600010' });
    await assert.rejects(token, rejectsWith('failed'));
    assert.equal(broker.sheetOpen(), false);
  });

  /** Sans réseau, le script de Cloudflare ne charge pas : la demande suivante repart d'une page neuve. */
  it('démonte une page qui n’a pas pu charger Turnstile, et repart d’une neuve', async () => {
    const { broker } = harness();
    const first = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'error', code: 'load' });
    await assert.rejects(first, rejectsWith('unavailable'));
    assert.equal(broker.isMounted(), false, 'démontée tout de suite');

    const second = broker.token({ interactive: false, timeoutMs: 200 });

    await wait(0);
    assert.equal(broker.isMounted(), true);
    assert.equal(broker.generation(), 2);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'token', token: 'jeton' });
    assert.equal(await second, 'jeton');
  });

  it('abandonne au bout du délai si Turnstile ne répond pas', async () => {
    const { broker } = harness();
    const token = broker.token({ interactive: false, timeoutMs: 30 });
    await wait(0);
    await assert.rejects(token, rejectsWith('timeout'));
    assert.equal(broker.isMounted(), false, 'jamais prête : démontée');
  });

  it('recharge la page dont le processus s’est arrêté, et reprend la demande', async () => {
    const { broker, calls } = harness();
    const token = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    assert.equal(calls.run, 1);
    broker.crashed();
    assert.equal(broker.isMounted(), true);
    assert.equal(broker.generation(), 2);
    broker.fromSilent({ type: 'token', token: 'de-la-page-morte' });
    broker.fromSilent({ type: 'ready' });
    assert.equal(calls.run, 2);
    broker.fromSilent({ type: 'token', token: 'jeton' });
    assert.equal(await token, 'jeton');
  });
});

describe('la case à toucher', () => {
  it('au lancement, sans feuille : l’échec tout de suite', async () => {
    const { broker, calls } = harness();
    const token = broker.token({ interactive: false, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'interactive' });
    await assert.rejects(token, rejectsWith('interactive'));
    assert.equal(broker.sheetOpen(), false);
    assert.ok(calls.stop >= 1, 'la page invisible arrêtée');
  });

  it('depuis un écran : la feuille, sans délai, puis le jeton de la page visible', async () => {
    const { broker } = harness();
    let changes = 0;
    broker.subscribe(() => (changes += 1));
    const token = broker.token({ interactive: true, timeoutMs: 30 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'interactive' });
    assert.equal(broker.sheetOpen(), true);

    await wait(60);
    assert.equal(broker.sheetOpen(), true, 'pas de délai une fois la feuille ouverte');
    broker.fromSilent({ type: 'token', token: 'de-la-page-invisible' });
    broker.fromVisible({ type: 'ready' });
    broker.fromVisible({ type: 'token', token: 'jeton-visible' });
    assert.equal(await token, 'jeton-visible');
    assert.equal(broker.sheetOpen(), false);
    assert.ok(changes >= 3, 'la feuille suit');
  });

  it('feuille fermée : la demande échoue sans rien à dire', async () => {
    const { broker } = harness();
    const token = broker.token({ interactive: true, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'interactive' });
    broker.cancel();
    await assert.rejects(token, (e) => captchaCancelled(e));
    assert.equal(broker.sheetOpen(), false);
  });

  it('refus dans la feuille : la feuille se ferme sur l’échec', async () => {
    const { broker } = harness();
    const token = broker.token({ interactive: true, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromSilent({ type: 'interactive' });
    broker.fromVisible({ type: 'error', code: '300030' });
    await assert.rejects(token, rejectsWith('failed'));
    assert.equal(broker.sheetOpen(), false);
  });

  it('la page visible ne parle que feuille ouverte', async () => {
    const { broker } = harness();
    const token = broker.token({ interactive: true, timeoutMs: 200 });
    await wait(0);
    broker.fromSilent({ type: 'ready' });
    broker.fromVisible({ type: 'token', token: 'hors-feuille' });
    broker.cancel();
    broker.fromSilent({ type: 'token', token: 'jeton' });
    assert.equal(await token, 'jeton');
  });
});

describe('captchaFailure', () => {
  it('sépare la vérification, le réseau et la feuille fermée', () => {
    assert.equal(captchaFailure(new CaptchaError('failed')), 'captcha');
    assert.equal(captchaFailure(new CaptchaError('interactive')), 'captcha');
    assert.equal(captchaFailure(new CaptchaError('timeout')), 'captcha');
    assert.equal(captchaFailure(new CaptchaError('unavailable')), 'network');
    assert.equal(captchaFailure(new CaptchaError('cancelled')), 'cancelled');
    assert.equal(captchaFailure({ code: 'captcha_failed', status: 400 }), 'captcha');
    // GoTrue 2.188.1, sans jeton : une 500 qui ne dit le captcha que dans son message.
    assert.equal(
      captchaFailure({
        code: 'unexpected_failure',
        status: 500,
        message: 'captcha verification process failed',
      }),
      'captcha',
    );
    assert.equal(
      captchaFailure({ code: 'unexpected_failure', status: 500, message: 'boom' }),
      null,
    );
    assert.equal(captchaFailure({ code: 'otp_disabled' }), null);
    assert.equal(captchaFailure(null), null);
    assert.equal(captchaCancelled(new CaptchaError('cancelled')), true);
    assert.equal(captchaCancelled(new CaptchaError('failed')), false);
  });
});

it('la case suit le thème de l’app, et reste claire si on ne dit rien (chantier 55)', () => {
  assert.equal(turnstileOptions(KEY, 'visible').theme, 'light');
  assert.equal(turnstileOptions(KEY, 'visible', 'dark').theme, 'dark');
  assert.match(turnstilePage(KEY, 'visible', 'dark'), /"theme":"dark"/);
});
