import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, Linking, Platform, StyleSheet, View } from 'react-native';
import { useSegments } from 'expo-router';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import { Sheet, Text, useTheme } from '@/design';
import { CAPTCHA_ORIGIN, parseCaptchaMessage, turnstilePage } from '@/lib/captcha';
import { captcha } from '@/state/captcha';

/**
 * Les deux pages de Turnstile, cf. `lib/captcha.ts`.
 *
 * `CaptchaFrame`, invisible, se monte à la racine, hors de l'arbre qui passe
 * du démarrage à l'app : le lancement en a besoin avant tout écran. Elle
 * n'existe que le temps d'une demande, et un peu après.
 *
 * `CaptchaSheet`, quand Cloudflare veut qu'on touche la case : une seconde
 * page, visible, dans une feuille du design. Une WebView ne change pas de
 * parent sans recharger : la page invisible s'arrête, et celle-ci reprend.
 */

/** La page, et seulement elle : un lien de Turnstile s'ouvre dans le navigateur. */
function stayOnPage(request: ShouldStartLoadRequest): boolean {
  if (!request.isTopFrame) return true;
  if (request.url.startsWith(CAPTCHA_ORIGIN) || request.url.startsWith('about:')) return true;
  void Linking.openURL(request.url).catch(() => {});
  return false;
}

/** Ce que les deux pages partagent : JavaScript, stockage, cookies du cadre de Cloudflare. */
const PAGE_PROPS: WebViewProps = {
  originWhitelist: ['*'],
  javaScriptEnabled: true,
  domStorageEnabled: true,
  thirdPartyCookiesEnabled: true,
  scrollEnabled: false,
  bounces: false,
  overScrollMode: 'never',
  setSupportMultipleWindows: false,
  // Sur iPhone, une WebView retient la couleur de la barre d'état à sa création et la
  // remet dès qu'une fenêtre s'ouvre ou se ferme : l'heure restait noire sur le thème sombre.
  autoManageStatusBarEnabled: false,
  webviewDebuggingEnabled: __DEV__,
  onShouldStartLoadWithRequest: stayOnPage,
};

function useSilentPage() {
  const mounted = useSyncExternalStore(captcha.subscribe, captcha.isMounted);
  const generation = useSyncExternalStore(captcha.subscribe, captcha.generation);
  return { mounted, generation };
}

export function CaptchaFrame() {
  const { mounted, generation } = useSilentPage();
  const ref = useRef<WebView>(null);
  const html = useMemo(
    () => (captcha.siteKey ? turnstilePage(captcha.siteKey, 'silent') : null),
    [],
  );

  useEffect(() => {
    captcha.attach({
      run: () => ref.current?.injectJavaScript('window.bentoRun && window.bentoRun(); true;'),
      stop: () => ref.current?.injectJavaScript('window.bentoStop && window.bentoStop(); true;'),
    });
    return () => captcha.attach(null);
  }, []);

  if (!html || !mounted || Platform.OS === 'web') return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.silent}
    >
      <WebView
        key={generation}
        ref={ref}
        {...PAGE_PROPS}
        source={{ html, baseUrl: CAPTCHA_ORIGIN }}
        style={styles.transparent}
        onMessage={(event: WebViewMessageEvent) =>
          captcha.fromSilent(parseCaptchaMessage(event.nativeEvent.data))
        }
        onError={() => captcha.fromSilent({ type: 'error', code: 'load' })}
        onContentProcessDidTerminate={() => captcha.crashed()}
        onRenderProcessGone={() => captcha.crashed()}
      />
    </View>
  );
}

/**
 * Les routes en modale native qui montent leur propre feuille. Sur iOS, une
 * modale native se pose au-dessus de toute la racine : la feuille de la racine
 * s'y ouvrait cachée, et la demande attendait une case que personne ne voyait,
 * le bouton tournant sans fin (« Ajouter » sans compte, recette du 2 décembre
 * 2026). Comme les toasts, cf. `ToastHost`.
 */
const OWN_SHEET = new Set(['search-modal']);

/**
 * Montée une fois à la racine, et dans chaque route d'`OWN_SHEET`
 * (`scope="modal"`) ; la racine s'efface tant qu'une de ces routes est devant.
 */
export function CaptchaSheet({ scope = 'root' }: { scope?: 'root' | 'modal' }) {
  const open = useSyncExternalStore(captcha.subscribe, captcha.sheetOpen);
  const segments = useSegments();
  const ownSheetInFront = OWN_SHEET.has(segments[0] ?? '');
  const mine = scope === 'root' ? !ownSheetInFront : ownSheetInFront;
  const { scheme } = useTheme();
  const html = useMemo(
    () => (captcha.siteKey ? turnstilePage(captcha.siteKey, 'visible', scheme) : null),
    [scheme],
  );

  // Une page neuve à chaque ouverture : le widget s'y pose à son chargement.
  const [round, setRound] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setRound(round + 1);
  }
  // La case est dans la page : le clavier d'un champ la cacherait.
  useEffect(() => {
    if (open) Keyboard.dismiss();
  }, [open]);

  if (!html || Platform.OS === 'web' || !mine) return null;
  return (
    <Sheet visible={open} onClose={() => captcha.cancel()} title="Une petite vérification">
      <Text variant="body" color="text-secondary">
        Bento Pop vérifie que tu n’es pas un robot. Touche la case si elle te le demande.
      </Text>
      {/* Gardée pendant la sortie de la feuille, qui ne rapetisse pas. */}
      <View style={styles.visible}>
        <WebView
          key={round}
          {...PAGE_PROPS}
          source={{ html, baseUrl: CAPTCHA_ORIGIN }}
          style={styles.transparent}
          onMessage={(event: WebViewMessageEvent) =>
            captcha.fromVisible(parseCaptchaMessage(event.nativeEvent.data))
          }
          onError={() => captcha.fromVisible({ type: 'error', code: 'load' })}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // À la taille du widget, dans l'écran mais sans opacité : une WebView hors
  // de l'écran ou sans taille peut voir ses minuteries ralenties.
  silent: { position: 'absolute', left: 0, bottom: 0, width: 300, height: 65, opacity: 0 },
  // Le widget « flexible » : toute la largeur, 65 de haut.
  visible: { height: 72 },
  transparent: { backgroundColor: 'transparent' },
});
