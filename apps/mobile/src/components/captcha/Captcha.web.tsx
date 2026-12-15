import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { Sheet, Text, useTheme } from '@/design';
import { TURNSTILE_SCRIPT, createTurnstileWidget, type TurnstileApi } from '@/lib/captcha';
import { captcha } from '@/state/captcha';

/**
 * Turnstile dans la page du navigateur, chantier 51 (D6) : les deux pages de
 * `Captcha.tsx`, sans leurs WebView. La file des demandes est la même, et le
 * widget parle dans les mêmes mots, cf. `createTurnstileWidget`.
 *
 * Le script de Cloudflare ne se charge qu'à la première demande : une visite
 * sans compte à créer ne lui parle jamais.
 */

function turnstile(): TurnstileApi | null {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile ?? null;
}

let loading: Promise<void> | null = null;

/** Le script de Cloudflare, une fois pour la page. Un échec laisse la demande suivante réessayer. */
function loadTurnstile(): Promise<void> {
  if (turnstile()) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (turnstile()) resolve();
      else reject(new Error('turnstile absent'));
    };
    script.onerror = () => reject(new Error('turnstile injoignable'));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Le widget invisible, monté le temps d'une demande, et un peu après. */
export function CaptchaFrame() {
  const mounted = useSyncExternalStore(captcha.subscribe, captcha.isMounted);
  const generation = useSyncExternalStore(captcha.subscribe, captcha.generation);
  const container = useRef<View>(null);

  useEffect(() => {
    const { siteKey } = captcha;
    if (!siteKey || !mounted) return;
    let gone = false;
    const widget = createTurnstileWidget({
      siteKey,
      mode: 'silent',
      turnstile,
      container: () => container.current,
      post: (message) => {
        if (!gone) captcha.fromSilent(message);
      },
    });
    captcha.attach(widget);
    loadTurnstile().then(
      () => {
        if (!gone) captcha.fromSilent({ type: 'ready' });
      },
      () => {
        if (!gone) captcha.fromSilent({ type: 'error', code: 'load' });
      },
    );
    return () => {
      gone = true;
      widget.stop();
      captcha.attach(null);
    };
  }, [mounted, generation]);

  if (!captcha.siteKey || !mounted) return null;
  return <View ref={container} key={generation} aria-hidden style={styles.silent} />;
}

/**
 * La case, quand Cloudflare la demande, dans une feuille du design. La feuille
 * de la racine passe devant toutes les autres : celle des modales ne sert pas.
 */
export function CaptchaSheet({ scope = 'root' }: { scope?: 'root' | 'modal' }) {
  const open = useSyncExternalStore(captcha.subscribe, captcha.sheetOpen);
  if (!captcha.siteKey || scope === 'modal') return null;
  return (
    <Sheet visible={open} onClose={() => captcha.cancel()} title="Une petite vérification">
      <Text variant="body" color="text-secondary">
        Bento Pop vérifie que tu n’es pas un robot. Coche la case si elle te le demande.
      </Text>
      <VisibleWidget />
    </Sheet>
  );
}

/** Le widget visible : monté avec la feuille, retiré avec elle. */
function VisibleWidget() {
  const container = useRef<View>(null);
  const { scheme } = useTheme();
  const widget = useMemo(
    () =>
      createTurnstileWidget({
        siteKey: captcha.siteKey ?? '',
        mode: 'visible',
        theme: scheme,
        turnstile,
        container: () => container.current,
        post: (message) => captcha.fromVisible(message),
      }),
    [scheme],
  );
  useEffect(() => {
    widget.run();
    return widget.stop;
  }, [widget]);
  return <View ref={container} style={styles.visible} />;
}

const styles = StyleSheet.create({
  // À la taille du widget, dans l'écran mais sans opacité, comme dans l'app.
  silent: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 300,
    height: 65,
    opacity: 0,
    pointerEvents: 'none',
  },
  // Le widget « flexible » : toute la largeur, 65 de haut.
  visible: { height: 72 },
});
