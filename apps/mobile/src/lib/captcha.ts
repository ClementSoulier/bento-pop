/**
 * Le captcha, Cloudflare Turnstile, sur les deux appels de l'authentification
 * qui partent sans session : la connexion anonyme du lancement
 * (`bootSession`) et l'envoi d'un code par mail (`requestSignInCode`). L'app
 * joint un jeton à chacun (`captchaToken`), que Supabase fait vérifier par
 * Cloudflare quand « Captcha protection » est allumé, et ignore sinon.
 *
 * ─── Où tourne Turnstile ──────────────────────────────────────────────────
 *
 * Turnstile n'existe pas en natif : Cloudflare le fait tourner dans une page
 * web, ici une WebView. La page est écrite plus bas, embarquée dans l'app, et
 * prend l'origine `CAPTCHA_ORIGIN`, le nom déclaré au site Turnstile : rien à
 * déployer ailleurs.
 *
 * Deux pages, toutes deux dans `components/captcha/Captcha.tsx` :
 *   - `silent`, invisible, montée à la racine le temps d'une demande : elle
 *     rend un jeton sans rien montrer, presque toujours ;
 *   - `visible`, dans une feuille, quand Cloudflare veut qu'on touche la case
 *     (mode « Managed »), et seulement si la demande le permet.
 *
 * Au lancement, la demande ne le permet pas : l'écran de démarrage ne se
 * retient pas pour une case à cocher. L'app s'ouvre alors comme hors ligne,
 * sur le brouillon, et le compte se crée quand on valide son pseudo, où la
 * case est permise (`ensureAccount`).
 *
 * Sur le web (chantier 51, D6), l'app est déjà dans une page : le widget s'y
 * pose directement, sans WebView, aux mêmes options et par la même file
 * (`components/captcha/Captcha.web.tsx`). Et le lancement n'y demande aucun
 * jeton : un compte ne naît qu'au premier geste qui en a besoin (D5).
 *
 * Un jeton ne sert qu'une fois : un neuf à chaque appel.
 *
 * Sans clé de site (`EXPO_PUBLIC_TURNSTILE_SITE_KEY`), aucun jeton : la pile
 * locale et les scripts `check-*` marchent sans captcha.
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */

/** L'origine de la page : le nom déclaré au site Turnstile, chez Cloudflare. */
export const CAPTCHA_ORIGIN = 'https://bento-pop.com';

/** Combien de temps la page reste montée après sa dernière demande. */
export const CAPTCHA_IDLE_MS = 30_000;

export type CaptchaPageMode = 'silent' | 'visible';

/** Ce que la page dit à l'app. */
export type CaptchaMessage =
  | { type: 'ready' }
  | { type: 'token'; token: string }
  | { type: 'interactive' }
  | { type: 'error'; code: string }
  | { type: 'expired' };

/**
 * Pourquoi aucun jeton : refusé par Turnstile (`failed`), Turnstile
 * injoignable (`unavailable`), une case à toucher quand la demande ne le
 * permet pas (`interactive`), trop long (`timeout`), feuille fermée
 * (`cancelled`).
 */
export type CaptchaFailure = 'failed' | 'unavailable' | 'interactive' | 'timeout' | 'cancelled';

export class CaptchaError extends Error {
  readonly reason: CaptchaFailure;
  constructor(reason: CaptchaFailure, detail?: string) {
    super(detail ? `Captcha ${reason} (${detail})` : `Captcha ${reason}`);
    this.name = 'CaptchaError';
    this.reason = reason;
  }
}

/** Le script de Cloudflare, qui pose les widgets à la demande. */
export const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Le thème de la case, celui de l'app (chantier 55). Invisible, il n'importe pas. */
export type CaptchaTheme = 'light' | 'dark';

/** Les réglages du widget, les mêmes dans la WebView de l'app et dans la page du web. */
export function turnstileOptions(
  siteKey: string,
  mode: CaptchaPageMode,
  theme: CaptchaTheme = 'light',
) {
  const silent = mode === 'silent';
  return {
    sitekey: siteKey,
    language: 'fr',
    theme,
    appearance: silent ? 'interaction-only' : 'always',
    size: silent ? 'normal' : 'flexible',
    // Silencieuse, un échec se dit tout de suite : l'app décide de la suite.
    retry: silent ? 'never' : 'auto',
    'refresh-expired': 'manual',
  };
}

/**
 * La page de Turnstile. `silent` attend `bentoRun()` pour poser le widget,
 * qui reste invisible sauf s'il faut toucher la case, ce qu'il dit avant de
 * se montrer. `visible` le pose tout de suite, toujours affiché.
 *
 * Un widget neuf à chaque demande, plutôt que `reset` puis `execute` : un
 * état de moins à suivre, pour un script déjà chargé.
 */
export function turnstilePage(
  siteKey: string,
  mode: CaptchaPageMode,
  theme: CaptchaTheme = 'light',
): string {
  const silent = mode === 'silent';
  const options = turnstileOptions(siteKey, mode, theme);
  // Échappé pour un `<script>` : la clé vient de la configuration, pas d'un tiers.
  const json = JSON.stringify(options).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}</style>
</head>
<body>
<div id="w"></div>
<script>
(function () {
  var options = ${json};
  var id = null;
  function post(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  options.callback = function (token) { post({ type: 'token', token: token }); };
  options['error-callback'] = function (code) { post({ type: 'error', code: String(code) }); return true; };
  options['expired-callback'] = function () { post({ type: 'expired' }); };
  options['timeout-callback'] = function () { post({ type: 'error', code: 'timeout' }); };
  options['unsupported-callback'] = function () { post({ type: 'error', code: 'unsupported' }); };
  options['before-interactive-callback'] = function () { post({ type: 'interactive' }); };
  window.bentoStop = function () {
    if (id !== null) { try { turnstile.remove(id); } catch (e) {} id = null; }
  };
  window.bentoRun = function () {
    window.bentoStop();
    try { id = turnstile.render('#w', options); } catch (e) { post({ type: 'error', code: 'render' }); }
  };
  window.onTurnstileLoad = function () {
    post({ type: 'ready' });
    ${silent ? '' : 'window.bentoRun();'}
  };
  window.onTurnstileFail = function () { post({ type: 'error', code: 'load' }); };
})();
</script>
<script src="${TURNSTILE_SCRIPT}&onload=onTurnstileLoad" async defer onerror="onTurnstileFail()"></script>
</body>
</html>`;
}

/** Ce que le script de Cloudflare pose sur la page. */
export type TurnstileApi = {
  render: (container: unknown, options: Record<string, unknown>) => string | null | undefined;
  remove: (widget: string) => void;
};

/**
 * Le widget posé dans la page du web, sans WebView (chantier 51, D6) : `run` en
 * pose un neuf, `stop` l'enlève, et ce qu'il dit arrive à `post`, dans les mots
 * de la page de l'app. `turnstile` et `container` se lisent à chaque pose : le
 * script et la vue arrivent après lui.
 */
export function createTurnstileWidget({
  siteKey,
  mode,
  theme,
  turnstile,
  container,
  post,
}: {
  siteKey: string;
  mode: CaptchaPageMode;
  theme?: CaptchaTheme;
  turnstile: () => TurnstileApi | null;
  container: () => unknown;
  post: (message: CaptchaMessage) => void;
}): CaptchaFrame {
  let widget: string | null = null;
  const stop = () => {
    if (widget === null) return;
    const id = widget;
    widget = null;
    try {
      turnstile()?.remove(id);
    } catch {
      // Le widget était déjà parti avec sa vue.
    }
  };
  const run = () => {
    stop();
    const api = turnstile();
    const target = container();
    if (!api || !target) {
      post({ type: 'error', code: 'render' });
      return;
    }
    try {
      widget =
        api.render(target, {
          ...turnstileOptions(siteKey, mode, theme),
          callback: (token: string) => post({ type: 'token', token }),
          'error-callback': (code: unknown) => {
            post({ type: 'error', code: String(code) });
            return true;
          },
          'expired-callback': () => post({ type: 'expired' }),
          'timeout-callback': () => post({ type: 'error', code: 'timeout' }),
          'unsupported-callback': () => post({ type: 'error', code: 'unsupported' }),
          'before-interactive-callback': () => post({ type: 'interactive' }),
        }) ?? null;
    } catch {
      post({ type: 'error', code: 'render' });
    }
  };
  return { run, stop };
}

/** Ce qu'envoie la page, lu sans rien supposer. */
export function parseCaptchaMessage(raw: string): CaptchaMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const message = value as { type?: unknown; token?: unknown; code?: unknown };
  switch (message.type) {
    case 'ready':
    case 'interactive':
    case 'expired':
      return { type: message.type };
    case 'token':
      return typeof message.token === 'string' && message.token.length > 0
        ? { type: 'token', token: message.token }
        : null;
    case 'error':
      return { type: 'error', code: typeof message.code === 'string' ? message.code : 'inconnu' };
    default:
      return null;
  }
}

/** La page `silent` montée, telle que l'app la pilote. */
export type CaptchaFrame = { run: () => void; stop: () => void };

type Stage = 'waiting' | 'silent' | 'visible';

type Request = {
  interactive: boolean;
  stage: Stage;
  timer: ReturnType<typeof setTimeout> | null;
  resolve: (token: string) => void;
  reject: (error: CaptchaError) => void;
};

export type CaptchaBroker = ReturnType<typeof createCaptchaBroker>;

/**
 * Les demandes de jeton, une à la fois, et ce qu'en voit l'interface : la page
 * `silent` montée ou non, la feuille ouverte ou non.
 *
 * La page ne reste montée que le temps d'une demande, et `CAPTCHA_IDLE_MS`
 * après pour la suivante : une WebView est un processus de plus, inutile le
 * reste du temps. Une page qui n'a pas pu charger Turnstile est démontée tout
 * de suite, et remontée neuve à la demande suivante.
 */
export function createCaptchaBroker(siteKey: string | null, idleMs = CAPTCHA_IDLE_MS) {
  let frame: CaptchaFrame | null = null;
  let mounted = false;
  let ready = false;
  /** Change à chaque montage : la clé de la WebView. */
  let generation = 0;
  let current: Request | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let idle: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const mount = () => {
    if (idle) {
      clearTimeout(idle);
      idle = null;
    }
    if (mounted) return;
    mounted = true;
    ready = false;
    generation += 1;
    notify();
  };

  const unmount = () => {
    if (idle) {
      clearTimeout(idle);
      idle = null;
    }
    if (!mounted) return;
    mounted = false;
    ready = false;
    notify();
  };

  const runSilent = (request: Request) => {
    request.stage = 'silent';
    frame?.run();
  };

  const finish = (outcome: { token: string } | { error: CaptchaError }) => {
    const request = current;
    if (!request) return;
    current = null;
    if (request.timer) clearTimeout(request.timer);
    frame?.stop();
    if (request.stage === 'visible') notify();
    if ('token' in outcome) request.resolve(outcome.token);
    else request.reject(outcome.error);
    if (!mounted) return;
    if (!ready) {
      // Turnstile n'a jamais répondu : la prochaine demande repart d'une page neuve.
      unmount();
      return;
    }
    idle = setTimeout(unmount, idleMs);
  };

  const start = (interactive: boolean, timeoutMs: number) =>
    new Promise<string>((resolve, reject) => {
      const request: Request = { interactive, stage: 'waiting', timer: null, resolve, reject };
      current = request;
      request.timer = setTimeout(() => finish({ error: new CaptchaError('timeout') }), timeoutMs);
      mount();
      if (ready) runSilent(request);
    });

  return {
    enabled: siteKey !== null,
    siteKey,

    /**
     * Un jeton neuf, ou `undefined` sans clé de site. `interactive` permet la
     * feuille ; `timeoutMs` borne ce qui se passe sans elle, le chargement et
     * la vérification invisible. Une fois la feuille ouverte, plus de délai :
     * on la ferme. Les demandes passent l'une après l'autre.
     */
    token(options: { interactive: boolean; timeoutMs: number }): Promise<string | undefined> {
      if (siteKey === null) return Promise.resolve(undefined);
      const run = () => start(options.interactive, options.timeoutMs);
      const next = queue.then(run, run);
      queue = next.catch(() => undefined);
      return next;
    },

    /** La page montée se fait connaître, pour être pilotée. */
    attach(next: CaptchaFrame | null) {
      frame = next;
    },

    /** Ce que dit la page `silent`. */
    fromSilent(message: CaptchaMessage | null) {
      if (!message) return;
      if (message.type === 'ready') {
        ready = true;
        if (current?.stage === 'waiting') runSilent(current);
        return;
      }
      const request = current;
      // Le script de Cloudflare n'a pas chargé, avant même d'être prêt : la
      // demande échoue tout de suite, et la page est démontée.
      if (message.type === 'error' && message.code === 'load') {
        ready = false;
        if (request && request.stage !== 'visible') {
          finish({ error: new CaptchaError('unavailable', message.code) });
        } else if (!request) unmount();
        return;
      }
      // Un message en retard, d'une demande déjà finie : ignoré.
      if (!request || request.stage !== 'silent') return;
      if (message.type === 'token') {
        finish({ token: message.token });
      } else if (message.type === 'error') {
        finish({ error: new CaptchaError('failed', message.code) });
      } else if (message.type === 'interactive') {
        frame?.stop();
        if (!request.interactive) {
          finish({ error: new CaptchaError('interactive') });
          return;
        }
        request.stage = 'visible';
        if (request.timer) clearTimeout(request.timer);
        request.timer = null;
        notify();
      }
    },

    /** Ce que dit la page `visible`, dans la feuille. */
    fromVisible(message: CaptchaMessage | null) {
      if (!message || current?.stage !== 'visible') return;
      if (message.type === 'token') finish({ token: message.token });
      else if (message.type === 'error') {
        finish({
          error: new CaptchaError(message.code === 'load' ? 'unavailable' : 'failed', message.code),
        });
      }
    },

    /** La feuille fermée sans jeton. */
    cancel() {
      if (current?.stage === 'visible') finish({ error: new CaptchaError('cancelled') });
    },

    /** Le processus de la WebView s'est arrêté : une page neuve, et la demande reprend. */
    crashed() {
      if (!mounted) return;
      mounted = false;
      if (current?.stage === 'silent') current.stage = 'waiting';
      if (current) mount();
      else notify();
    },

    isMounted: () => mounted,
    generation: () => generation,
    sheetOpen: () => current?.stage === 'visible',
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Ce que veut dire un échec, pour la phrase à montrer. */
export function captchaFailure(error: unknown): 'captcha' | 'network' | 'cancelled' | null {
  const e = (error ?? {}) as {
    name?: unknown;
    reason?: unknown;
    code?: unknown;
    message?: unknown;
  };
  if (e.name === 'CaptchaError') {
    if (e.reason === 'cancelled') return 'cancelled';
    if (e.reason === 'unavailable') return 'network';
    return 'captcha';
  }
  // Le refus de GoTrue : jeton refusé par Cloudflare, `captcha_failed` en 400 ;
  // jeton absent, une 500 « captcha verification process failed » (relevé sur
  // GoTrue 2.188.1, le 1er décembre 2026).
  if (e.code === 'captcha_failed') return 'captcha';
  if (typeof e.message === 'string' && /captcha/i.test(e.message)) return 'captcha';
  return null;
}

/** La feuille fermée : rien à dire, la personne l'a voulu. */
export function captchaCancelled(error: unknown): boolean {
  return captchaFailure(error) === 'cancelled';
}

export const CAPTCHA_MESSAGE = "La vérification anti-robot n'a pas abouti. Réessaie.";
