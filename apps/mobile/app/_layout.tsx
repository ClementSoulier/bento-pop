import { startDraft } from '@/state/draft-mirror';
import { GuestStampHost } from '@/components/guest/GuestStampHost';
import { Stack, router, usePathname, useRootNavigationState } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { queryClient } from '@/lib/query-client';
import { FONTS } from '@/lib/fonts';
import { useSession } from '@/state/session';
import { useDraft } from '@/state/draft';
import { usePushTarget } from '@/state/push-target';
import { useBlocked } from '@/state/blocked';
import { useAppScheme, useAppearance } from '@/state/appearance';
import { paintPage } from '@/lib/appearance-host';
import { useAppStatus } from '@/state/app-status';
import { Splash } from '@/components/Splash';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ForceUpdateScreen, MaintenanceScreen } from '@/components/AppBlocker';
import { AskHost } from '@/components/AskHost';
import { InAppNoticeHost } from '@/components/InAppNoticeHost';
import { StoreReviewHost } from '@/components/StoreReviewHost';
import { ToastHost } from '@/components/ToastHost';
import { pagesOverSheets } from '@/components/pages-over-sheets';
import { WideFrame } from '@/components/WideFrame';
import { tradeLink, vignetteLink } from '@/lib/link-sheet';
import { startPlayer } from '@/lib/player-runtime';
import { startPushRegistration, startPushResponses } from '@/lib/push-runtime';
import { PROFILE_TAB, QUIZ_TAB, isSocialTarget, socialPushRoute } from '@/lib/push';
import { useInAppNotice } from '@/state/in-app-notice';
import { AccountResponder } from '@/components/account/AccountResponder';
import { CaptchaFrame, CaptchaSheet } from '@/components/captcha/Captcha';
import { THEMES, ThemeProvider } from '@/design';

// Le lancement natif reste à l'écran jusqu'à ce que `Splash` y soit, qui le
// retire : laissé à lui-même, il partait avant, et Popy disparaissait entre les
// deux (chantier 31, D11). Une erreur le retire aussi, cf. `renderRootComponent`.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 200, fade: true });

/**
 * Root layout : l'app, et à côté d'elle la page invisible du captcha, que la
 * session anonyme du lancement attend avant tout écran : posée ici, elle ne
 * se recharge pas quand le démarrage laisse la place à l'app.
 */
export default function RootLayout() {
  return (
    <>
      <RootScreens />
      <CaptchaFrame />
    </>
  );
}

/**
 * Charge les polices, démarre la session anonyme, monte les providers (React
 * Query, gesture handler, safe area, thème du design system v2), puis délègue
 * au Stack.
 */
function RootScreens() {
  const [fontsLoaded] = useFonts(FONTS);
  const init = useSession((s) => s.init);
  const initialized = useSession((s) => s.initialized);
  const setInitialized = useSession((s) => s.setInitialized);

  const appStatus = useAppStatus((s) => s.status);
  const appStatusLoading = useAppStatus((s) => s.loading);
  const appStatusConfig = useAppStatus((s) => s.config);
  const initAppStatus = useAppStatus((s) => s.init);
  const stopAppStatusLoading = useAppStatus((s) => s.stopLoading);

  // Chantier 55 : le thème choisi dans les Réglages, ou celui du téléphone. Lu
  // avant le premier écran, sous le jaune du lancement : rien ne change de
  // couleur sous les yeux.
  const scheme = useAppScheme();
  const appearanceRead = useAppearance((s) => s.hydrated);
  const loadAppearance = useAppearance((s) => s.load);
  const stopAppearanceWait = useAppearance((s) => s.stopWaiting);
  useEffect(() => void loadAppearance(), [loadAppearance]);
  useEffect(() => {
    if (appearanceRead) paintPage(scheme);
  }, [appearanceRead, scheme]);

  // Chantier 9 : le brouillon d'avant compte, dans les deux sens.
  useEffect(() => startDraft(), []);

  // Chantier 37 : le lecteur de podcasts, un seul pour toute l'app. Rien de
  // natif n'est ouvert avant le premier « Écouter » ; la racine qui remonte ne
  // l'arrête pas (D50).
  useEffect(() => startPlayer(), []);

  useEffect(() => {
    init()
      .catch((err) => {
        // Safety net : init() pose déjà initialized=true dans son finally,
        // mais on garde un fallback ici au cas où une erreur synchrone
        // remonterait avant l'entrée dans le try.
        console.error('[session.init] failed', err);
        setInitialized(true);
      })
      // Chantier 17 : une fois la session posée, l'appareil se réenregistre,
      // à chaque ouverture et à chaque retour au premier plan. Sans jamais
      // rien demander, et sans rien bloquer.
      .finally(() => startPushRegistration());
    // Charge le verdict app-config (maintenance / force update) en parallèle
    // de session.init. Le store gère lui-même son timeout / fail-open et
    // attache un listener AppState pour refetch sur retour foreground.
    initAppStatus().catch((err) => {
      console.error('[app-status.init] failed', err);
    });
    // Hydrate la liste locale de pseudos bloqués (mute list device).
    useBlocked.getState().load();
  }, [init, setInitialized, initAppStatus]);

  // Les mises à jour à distance ne se rechargent plus au lancement (12 quater,
  // décidé le 1er décembre 2026) : un rechargement pendant le montage peut
  // fermer l'app, défaut de React Native encore ouvert (facebook/react-native#58601).
  // `expo-updates` vérifie et télécharge seul, en arrière-plan, et la mise à
  // jour s'applique au démarrage suivant. Cf. `docs/MISES-A-JOUR-APP.md` §3.5.

  // Garde-fou ultime : si pour une raison X le splash dure plus de 12 s,
  // on force l'entrée dans l'app. Évite le rejet App Store « stuck on
  // splash ».
  //
  // Il libère TOUS les verrous, pas seulement `initialized` : la version
  // précédente laissait passer `appStatusLoading`, si bien qu'une lecture
  // d'`app_config` qui n'aboutissait jamais gardait l'écran jaune pour
  // toujours. Un seul point de sortie, pas trois timeouts qui se coursent.
  useEffect(() => {
    const t = setTimeout(() => {
      setInitialized(true);
      stopAppStatusLoading();
      stopAppearanceWait();
    }, 12000);
    return () => clearTimeout(t);
  }, [setInitialized, stopAppStatusLoading, stopAppearanceWait]);

  if (!fontsLoaded || !initialized || appStatusLoading || !appearanceRead) {
    // Splash custom (logo + Popy animé) tant que les fonts ne sont pas
    // chargées ET que la session anonymous n'est pas démarrée. Voilà
    // ce que l'utilisateur voit pendant ~500ms-2s au boot.
    return <Splash />;
  }

  // Verdict app-config : maintenance ou force update bloquent tout accès
  // à l'app. Les écrans sont rendus sans le Stack expo-router → pas de
  // navigation possible. Refetch sur retour foreground (cf. app-status store).
  if (appStatus === 'maintenance' && appStatusConfig) {
    return (
      <MaintenanceScreen
        title={appStatusConfig.maintenanceTitle}
        message={appStatusConfig.maintenanceMessage}
      />
    );
  }
  if (appStatus === 'force_update') {
    return <ForceUpdateScreen />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider scheme={scheme}>
          <QueryClientProvider client={queryClient}>
            {/* L'heure et la batterie, lisibles sur le fond du thème ; un écran jaune
                les redemande en noir (`Screen`). */}
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <WideFrame>
              <Stack
                layout={pagesOverSheets}
                screenOptions={{
                  headerShown: false,
                  // Le jaune du lancement : rien ne saute avant le premier écran.
                  contentStyle: { backgroundColor: THEMES.light.colors['bg-brand'] },
                }}
              >
                {/* Chantier 32 (D9) : une route qui n'est qu'une feuille du design,
                  posée sur le composer, qu'on voit dessous. La feuille joue
                  elle-même son entrée et sa sortie : la route arrive et part
                  sans animation, et sans geste du système. */}
                <Stack.Screen
                  name="search-modal"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 22 : les commentaires d'un bento ; depuis le 33 (D13), une
                  feuille sur la page, comme la recherche d'une case. */}
                <Stack.Screen
                  name="comments/[bentoId]"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 54 : qui a aimé son bento, une feuille sur la page. */}
                <Stack.Screen
                  name="likes/[bentoId]"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 33 (D12, D13) : « Signaler », une feuille sur la page,
                  comme la recherche d'une case. */}
                <Stack.Screen
                  name="report"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 38 (D13) : le sondage de la semaine, une feuille sur La
                  table ou sur un article, comme le signalement. */}
                <Stack.Screen
                  name="poll"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 37 (D40) : le lecteur d'un podcast, plein écran, monté
                  par le bas et refermé en glissant vers le bas. Une page de la
                  pile, pas une modale native : les toasts de la racine s'y
                  posent (D45). */}
                <Stack.Screen
                  name="podcast/[slug]"
                  options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical' }}
                />
                {/* Chantier 44 (k03) : l'ouverture d'une capsule, plein écran, montée
                  par le bas, refermée par sa croix : un glissé pendant l'appui
                  maintenu ne doit pas fermer l'écran. */}
                <Stack.Screen
                  name="capsule/[id]"
                  options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
                />
                {/* Chantier 58 (§4) : une partie de quiz, plein écran, refermée par sa
                  croix : un glissé pendant qu'on répond ne doit pas la quitter. */}
                <Stack.Screen
                  name="quiz/play"
                  options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
                />
                {/* Chantier 12 (D2) : « Tes pourquoi » ; depuis le 33 (D13), une
                  feuille pleine sur la page. */}
                <Stack.Screen
                  name="whys/[bentoId]"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 45 (q04) : le lien `bento-pop.com/vignette/<code>`, une
                  feuille sur l'écran ouvert, comme le sondage. */}
                <Stack.Screen
                  name="vignette/[code]"
                  dangerouslySingular={vignetteLink.id}
                  options={{
                    presentation: 'transparentModal',
                    animation: 'none',
                    gestureEnabled: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                />
                {/* Chantier 47 (x05) : l'échange en vrai, des deux côtés : celui qui
                  montre son QR, et le lien `bento-pop.com/echange/<jeton>` qui
                  l'ouvre chez l'autre. Plein écran, montés par le bas, refermés
                  par leur croix : les quitter annule l'échange, un glissé ne doit
                  pas le faire. */}
                <Stack.Screen
                  name="trades/live"
                  options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
                />
                <Stack.Screen
                  name="echange/[token]"
                  dangerouslySingular={tradeLink.id}
                  options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
                />
              </Stack>
            </WideFrame>
            <PushResponder />
            <AccountResponder />
            <OfflineBanner />
            <ToastHost />
            {/* Chantier 34 (D6) : la notification reçue app ouverte, en haut. */}
            <InAppNoticeHost />
            {/* Chantier 32 (D10) : les demandes, une à la fois, et la célébration
                de la publication. « Garde ton bento » n'est plus une route. */}
            <AskHost />
            {/* Chantier 64 : la fenêtre de note du store, à la première série complétée. */}
            <StoreReviewHost />
            {/* Chantier 35 (D8) : la feuille du tampon d'invité, une pour toute l'app. */}
            <GuestStampHost />
            {/* La case du captcha, quand Cloudflare la demande (`lib/captcha.ts`). */}
            <CaptchaSheet />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Le tap d'une notification (chantier 17, lot 4). La cible attend dans
 * `usePushTarget`, et le composer la suit dès qu'il est à l'écran. Ici, on
 * l'y mène, et seulement si l'entrée de l'app y mènerait elle-même
 * (`app/index.tsx`) : sinon, l'accueil ou les règles d'abord, et le tap
 * s'oublie.
 *
 * **Une seule navigation à la fois.** Mesuré au simulateur le 23 septembre
 * 2026 : quand la racine et le composer naviguaient chacun de leur côté, le
 * composer ouvrait la recherche, puis la racine empilait un second composer
 * dans la feuille de la recherche. Désormais la racine ne fait rien quand le
 * composer est déjà là, et ferme d'abord toute modale.
 *
 * **Les sortes sociales (chantier 40, D15)** ne passent pas par le composer :
 * la racine ouvre elle-même ses abonnés, la page d'un bento ou ses
 * commentaires, par-dessus l'écran où l'on est, comme une ligne de Notifs.
 * Une route en modale devant, la recherche d'une case ou des commentaires,
 * part d'abord. Au démarrage par la notification, elle attend que l'entrée de
 * l'app ait mené au composer, pour s'empiler dessus.
 *
 * **Un succès (chantier 42)** ouvre son profil, l'onglet plutôt qu'une page
 * empilée, et sa section « Succès » ouvre la feuille du succès.
 *
 * **Une série annoncée (chantier 44)** ouvre sa boîte dans l'album, et **un
 * échange (chantier 47)**, sa page ; **le rappel de la série (chantier 59)**,
 * l'onglet Quiz.
 */
function PushResponder() {
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const pathname = usePathname();
  const target = usePushTarget((s) => s.target);
  const profile = useSession((s) => s.profile);
  const viewerId = useSession((s) => s.user?.id ?? null);
  const draftHydrated = useDraft((s) => s.hydrated);
  const termsAcceptedAt = useDraft((s) => s.termsAcceptedAt);

  useEffect(() => startPushResponses((next) => usePushTarget.getState().set(next)), []);

  useEffect(() => {
    if (!target || !navigationReady) return;
    if (!profile && !draftHydrated) return;
    const composerOpen = profile ? Boolean(profile.terms_accepted_at) : Boolean(termsAcceptedAt);
    if (!composerOpen) {
      usePushTarget.getState().take();
      return;
    }
    if (isSocialTarget(target)) {
      if (pathname === '/') return;
      usePushTarget.getState().take();
      const route = socialPushRoute(
        target,
        viewerId ? { id: viewerId, pseudo: profile?.pseudo ?? null } : null,
      );
      if (!route) return;
      if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
      // Chantier 42 : un succès ouvre son profil, l'onglet, où sa section
      // ouvre la feuille d'elle-même.
      if (route === PROFILE_TAB || route === QUIZ_TAB) {
        if (target.kind === 'achievement')
          usePushTarget.getState().spotlightAchievement(target.key);
        router.navigate(route);
        return;
      }
      router.push(route);
      return;
    }
    // Déjà sur le composer, ou l'entrée de l'app qui y redirige encore : il
    // suivra la cible lui-même.
    if (pathname === '/compose' || pathname === '/') return;
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/(tabs)/compose');
  }, [target, navigationReady, pathname, profile, draftHydrated, termsAcceptedAt, viewerId]);

  return null;
}
