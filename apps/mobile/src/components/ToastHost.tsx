import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useGlobalSearchParams, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti, Toast } from '@/design';
import { useClearBottom, useFloatingFrame, useNavShape } from '@/design/structure/column';
import { toastBottom, toastIcon } from '@/design/overlays/toast-rules';
import { useFontScale } from '@/design/Text';
import { miniPlayerHeight, miniPlayerShown } from '@/lib/mini-player';
import { successFeedback } from '@/lib/haptics';
import { showsTabBar } from '@/lib/tab-routes';
import { useAsk } from '@/state/ask';
import { usePageLevel } from '@/state/page-level';
import { usePlayer } from '@/state/player';
import { useToast } from '@/state/toast';

/**
 * Les modales qui montent leur propre hôte : sur iOS, une modale native se
 * pose au-dessus de toute la racine, et le toast de la racine y restait caché
 * (recette du lot 2 du 31). La recherche d'une case lève un toast quand une
 * écriture échoue ; les commentaires, le merci d'un signalement, que la feuille
 * « Signaler » lève en partant (chantier 33, lot 5) ; le vote du sondage de la
 * semaine (chantier 38) ; le lien copié depuis la liste des j'aime (chantier 54).
 */
const OWN_HOST = new Set(['search-modal', 'comments', 'poll', 'likes']);

/**
 * L'hôte des toasts de l'app (chantier 31, D7) : le `Toast` du design, en bas,
 * 8 points au-dessus de la barre d'onglets sur une racine, 12 au-dessus de la
 * zone sûre ailleurs, 12 au-dessus du clavier quand il est ouvert ; 8
 * au-dessus du mini-lecteur quand il est là (chantier 37). Il reste
 * au moins 4 s, 6 s avec une action, part quand on le touche, et se dit au
 * lecteur d'écran avec son action, sans prendre son focus.
 *
 * Monté une fois à la racine, et dans chaque modale d'`OWN_HOST`
 * (`scope="modal"`), où il ne montre que les toasts levés depuis son
 * ouverture ; la racine s'efface tant qu'une de ces modales est devant.
 * `FullWindowOverlay`, essayé d'abord, cachait tout l'écran à VoiceOver le
 * temps du toast et lui prenait son focus.
 *
 * Sur iPhone, une page ouverte depuis une feuille passe elle aussi devant la
 * racine : chaque feuille porte donc un hôte de plus pour ses pages (`level`,
 * monté par `pages-over-sheets.ios.tsx`), et seul montre le toast celui de
 * l'étage où est la page.
 *
 * Et dans la fenêtre d'une demande (`scope="ask"`, chantier 32, D12) : la
 * feuille de Popy recouvre la racine comme les modales, et le toast qu'elle
 * suit, « Proposition envoyée à la modération » (`c05`), se pose à 8 au-dessus
 * d'elle (`bottom`). Il y montre le toast courant, même levé juste avant elle.
 */
export function ToastHost({
  scope = 'root',
  level = 0,
  bottom,
}: {
  scope?: 'root' | 'modal' | 'ask';
  /** L'étage des pages que l'hôte couvre, cf. `pageLevel` : `0`, celles de la racine. */
  level?: number;
  /** La distance au bas de l'écran, quand l'hôte la connaît mieux que le calcul d'usage. */
  bottom?: number;
}) {
  const message = useToast((s) => s.message);
  const variant = useToast((s) => s.variant);
  const icon = useToast((s) => s.icon);
  const action = useToast((s) => s.action);
  const durationMs = useToast((s) => s.durationMs);
  const medal = useToast((s) => s.medal);
  const capsule = useToast((s) => s.capsule);
  const seq = useToast((s) => s.seq);
  const dismiss = useToast((s) => s.dismiss);
  const since = useRef(useToast.getState().seq).current;
  const segments = useSegments();
  const { slug } = useGlobalSearchParams<{ slug?: string }>();
  const loadedSlug = usePlayer((s) => s.episode?.slug);
  const fontScale = useFontScale();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const frame = useFloatingFrame(
    scope === 'modal' ? 'panel' : scope === 'ask' ? 'window' : 'screen',
  );
  const barBelow = useNavShape() === 'bar';
  const ownHostInFront = OWN_HOST.has(segments[0] ?? '');
  // Une feuille de demande à l'écran : son hôte montre les toasts, cf. `AskHost`.
  const askInFront = useAsk((s) => s.shown);
  const levelInFront = usePageLevel((s) => s.level);
  const mine =
    scope === 'ask'
      ? true
      : askInFront
        ? false
        : scope === 'root'
          ? !ownHostInFront && level === levelInFront
          : ownHostInFront && seq > since;
  const shown = Boolean(message) && mine;
  const offset = useClearBottom(
    bottom ??
      toastBottom({
        // Un onglet, ou la page d'un compte, qui porte la barre (D22 du 33).
        tabBar: barBelow && showsTabBar(segments[0]),
        insetBottom: insets.bottom,
        // Le mini-lecteur, sur la barre ou au bas de l'écran d'un autre épisode.
        raised: miniPlayerShown({ firstSegment: segments[0], routeSlug: slug, loadedSlug })
          ? miniPlayerHeight(fontScale)
          : 0,
        // Android annonce un clavier sans la barre de navigation qu'il
        // recouvre (24 dp mesurés au Pixel 8, au lot 2) : on la lui rend.
        keyboard: keyboard > 0 && Platform.OS === 'android' ? keyboard + insets.bottom : keyboard,
      }),
    scope === 'root' && shown ? seq : null,
  );
  // Le toast d'un succès (chantier 42, b05) : le retour de succès quand il
  // paraît, une fois, même si l'hôte qui le montre change en route.
  useEffect(() => {
    if (!shown || !medal || celebratedSeq === seq) return;
    celebratedSeq = seq;
    successFeedback();
  }, [shown, medal, seq]);
  if (!message || !mine) return null;
  const toast = (
    <Toast
      key={seq}
      message={message}
      title={medal?.title ?? capsule?.title}
      mood={medal?.mood}
      color={medal?.color}
      capsule={capsule?.origin}
      icon={icon ?? toastIcon(variant)}
      action={action?.label}
      onAction={action?.onPress}
      duration={durationMs ?? undefined}
      onDismiss={() => dismiss(seq)}
      frame={frame}
      offset={offset}
    />
  );
  if (!medal) return toast;
  // Les confettis tombent avec lui, sur tout ce que couvre l'hôte : l'écran, ou
  // la feuille des commentaires ; rien quand les animations sont réduites.
  return (
    <>
      <Confetti key={`confettis-${seq}`} />
      {toast}
    </>
  );
}

/** Le dernier toast de succès dont le retour haptique a joué. */
let celebratedSeq = -1;

/** La hauteur du clavier à l'écran, 0 quand il est fermé. */
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setHeight(0),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}
