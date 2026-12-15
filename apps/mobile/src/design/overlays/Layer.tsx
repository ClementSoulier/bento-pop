import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import type { Duration } from '../motion';
import { FrameWidth, LIVE_BESIDE, useLayerPlace } from '../structure/column';
import { WINDOW_WIDTH, panelWidth, type LayerPlace } from '../structure/wide-rules';
import { SheetTheme, useTheme } from '../theme';
import { timingConfig, useMotion } from '../useMotion';
import { POINTER_ONLY } from '../structure/pointer-only';
import { dialogProps, useEscape } from './layer-keys';

/**
 * Ce que partagent les calques posés sur l'écran (chantier 30, famille des
 * calques et des retours) : la `Modal`, qui couvre aussi la barre d'onglets,
 * le voile, l'entrée et la sortie, le retour d'Android et le geste
 * d'échappement de VoiceOver.
 */

/**
 * L'entrée et la sortie d'un calque : `mounted` le garde rendu le temps de sa
 * sortie, `progress` va de 0, caché, à 1, posé. Le calque lance lui-même son
 * entrée, quand il est prêt (une feuille attend de connaître sa hauteur).
 */
export function useLayer(
  visible: boolean,
  exit: Duration,
  /** Une fois la sortie jouée : la route qui portait la feuille peut partir. */
  onHidden?: () => void,
): { mounted: boolean; progress: SharedValue<number> } {
  const motion = useMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const hiddenRef = useRef(onHidden);
  hiddenRef.current = onHidden;
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible || !mounted) return;
    const hidden = () => {
      setMounted(false);
      hiddenRef.current?.();
    };
    progress.value = withTiming(0, timingConfig(motion.exit(exit)), (finished) => {
      if (finished) scheduleOnRN(hidden);
    });
  }, [visible, mounted, exit, motion, progress]);
  return { mounted, progress };
}

/** Le clavier est-il ouvert ? Une feuille rend alors la marge du bas d'écran qu'il recouvre. */
function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setShown(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setShown(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

/**
 * Les marges d'écran d'un calque : celles du téléphone dans une `Modal`,
 * celles du design (62 et 34) quand il est posé dans le catalogue, comme
 * dans ses aperçus.
 */
export function useLayerInsets(inline: boolean | undefined): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const { size } = useTheme();
  if (inline) return { top: size['safe-top'], bottom: size['safe-bottom'] };
  return { top: insets.top, bottom: insets.bottom };
}

/** Les calques ouverts dans leur `Modal`, chacun dans sa propre fenêtre. */
let covering = 0;

/**
 * Combien de boîtes et de feuilles couvrent l'écran dans leur `Modal` : ce que la
 * racine pose par-dessus resterait dessous. Une notification reçue app ouverte
 * reste alors au système (chantier 34, D6, D21).
 */
export function coveringLayers(): number {
  return covering;
}

/**
 * Le calque lui-même : dans une `Modal` transparente ; ou posé dans son parent,
 * pour le catalogue comme dans l'aperçu (`inline`), et pour une route qui n'est
 * que lui (`inScreen`), qui a déjà sa propre fenêtre.
 */
export function LayerHost({
  mounted,
  inline,
  inScreen,
  onRequestClose,
  children,
}: {
  mounted: boolean;
  inline?: boolean;
  inScreen?: boolean;
  onRequestClose: () => void;
  children: ReactNode;
}) {
  const inModal = mounted && !inline && !inScreen;
  useEffect(() => {
    if (!inModal) return;
    covering += 1;
    return () => {
      covering -= 1;
    };
  }, [inModal]);
  if (!mounted) return null;
  if (inline || inScreen) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {children}
      </View>
    );
  }
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
    >
      {children}
    </Modal>
  );
}

/** Le voile sous une feuille ou une boîte de dialogue, `scrim`, qui suit l'entrée. */
export function Scrim({
  progress,
  closeLabel,
  onPress,
  clear,
}: {
  progress: SharedValue<number>;
  /** Sans couleur, sous un panneau d'ordinateur : l'écran reste visible à côté. */
  clear?: boolean;
  /** Le voile d'une feuille la ferme ; celui d'une boîte de dialogue ne fait rien. */
  closeLabel?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const shown = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value)),
  }));
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: clear ? 'transparent' : colors.scrim },
        shown,
      ]}
      accessibilityElementsHidden={!onPress}
      importantForAccessibility={onPress ? 'auto' : 'no-hide-descendants'}
    >
      {onPress && closeLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onPress}
          style={StyleSheet.absoluteFill}
          {...POINTER_ONLY}
        />
      ) : null}
    </Animated.View>
  );
}

export type SheetHeight = 'auto' | 'large' | 'full';

/**
 * Une feuille qui monte du bas (`Sheet`, `AskSheet`, `ActionSheet`) : le
 * voile, qui la ferme quand on le touche, le panneau aux coins du haut de
 * 28, sa poignée, et la marge du bas d'écran.
 *
 * Elle monte de sa hauteur en 320 ms et redescend sur la courbe de sortie ;
 * un fondu de 120 ms quand le système réduit les animations. Tirée vers le
 * bas par la poignée ou l'en-tête, elle suit le doigt, et se ferme au-delà
 * du tiers de sa hauteur (120 au plus) ou d'un geste vif. Le clavier la
 * soulève ; elle ne passe jamais sous la barre d'état.
 *
 * Le voile et le panneau sont frères, et le panneau est modal pour
 * VoiceOver : un fond qui l'enveloppait ne laissait au lecteur d'écran
 * qu'un bouton, « Fermer » (relevé au chantier 22, `social/ActionSheet`).
 *
 * Dans un navigateur d'ordinateur (chantier 51, D13), une grande feuille devient un
 * panneau à droite, sans voile : l'écran reste visible à côté. Une petite devient
 * une fenêtre centrée. Ni l'un ni l'autre ne se tire : pas de poignée.
 */
export function SheetLayer({
  visible,
  onClose,
  onHidden,
  closeLabel = 'Fermer',
  height = 'auto',
  grabber = true,
  inline,
  inScreen,
  beside,
  head,
  overlay,
  onPanelHeight,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Une fois la feuille sortie de l'écran. */
  onHidden?: () => void;
  closeLabel?: string;
  height?: SheetHeight;
  grabber?: boolean;
  inline?: boolean;
  /**
   * Seule dans une route en `transparentModal` (D9 du 32) : sans `Modal` de
   * plus, aux marges du téléphone ; le retour d'Android la ferme, comme la
   * croix, au lieu de retirer la route d'un coup.
   */
  inScreen?: boolean;
  /**
   * En panneau d'ordinateur, l'écran à côté reste vivant (chantier 51) : pas de voile,
   * ses cases se touchent. Sans effet quand la feuille couvre l'écran.
   */
  beside?: boolean;
  /** L'en-tête, qu'on peut tirer avec la poignée. */
  head?: ReactNode;
  /** Ce qui se pose au-dessus de la feuille : les confettis d'une `AskSheet`. */
  overlay?: ReactNode;
  /**
   * De combien la feuille monte depuis le bas de l'écran, à chaque mise en page : un
   * toast se pose au-dessus (D12 du 32).
   */
  onPanelHeight?: (height: number) => void;
  children: ReactNode;
}) {
  const { border, colors, radius } = useTheme();
  const motion = useMotion();
  const window = useWindowDimensions();
  const insets = useLayerInsets(inline);
  const keyboard = useKeyboardShown();
  const { mounted, progress } = useLayer(visible, 'slow', onHidden);
  const wanted = useLayerPlace(height, visible && !inline, beside);
  const place: LayerPlace = inline ? 'sheet' : wanted;
  const live = beside && place === 'panel';
  const panel = panelWidth(window.width);
  const [layerHeight, setLayerHeight] = useState(window.height);
  const distance = useSharedValue(window.height);
  const drag = useSharedValue(0);
  const measured = useRef(false);

  const latest = useRef({ visible, onClose, motion });
  latest.current = { visible, onClose, motion };
  const enter = () => {
    drag.value = 0;
    progress.value = withTiming(1, timingConfig(latest.current.motion.enter('slow', 'standard')));
  };
  useEffect(() => {
    if (visible && measured.current) enter();
    // `enter` lit ses valeurs dans `latest` : seule la visibilité compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  useEffect(() => {
    if (!mounted) measured.current = false;
  }, [mounted]);
  // Pendant sa sortie, le retour ne fait rien : retirer la route à ce moment
  // ferait reculer la navigation deux fois.
  const onBack = useCallback(() => {
    if (latest.current.visible) latest.current.onClose();
  }, []);

  const onPanelLayout = (event: LayoutChangeEvent) => {
    const { height: tall } = event.nativeEvent.layout;
    distance.value = tall;
    onPanelHeight?.(place === 'window' ? (layerHeight + tall) / 2 : tall);
    if (measured.current) return;
    measured.current = true;
    if (latest.current.visible) enter();
  };

  const settle = () => {
    drag.value = withTiming(0, timingConfig(latest.current.motion.move('base')));
  };
  // La poignée et l'en-tête prennent le toucher dès le contact : React Native
  // 0.86 ne leur proposait jamais le glissé ensuite (`onMoveShouldSet…` muet,
  // relevé au Pixel 8 et à l'iPhone au lot 4). Les boutons de l'en-tête,
  // plus profonds, le prennent avant eux.
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        drag.value = Math.max(0, gesture.dy);
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > Math.min(120, distance.value / 3) || gesture.vy > 1) {
          latest.current.onClose();
        } else settle();
      },
      onPanResponderTerminate: settle,
    }),
  ).current;

  const moves = !motion.reduced;
  // L'opacité se dit partout, même pleine : Reanimated ne calcule le style de départ
  // qu'une fois, au premier rendu. Partie en fenêtre, donc à 0, puis passée en feuille
  // (téléphone redressé, navigateur rétréci), une feuille qui la taisait restait
  // invisible sous son voile, la case du captcha avec elle.
  const slide = useAnimatedStyle(() => {
    if (place === 'panel' && moves) {
      return { opacity: 1, transform: [{ translateX: (1 - progress.value) * panel }] };
    }
    if (place !== 'sheet') {
      return {
        opacity: progress.value,
        transform: [{ translateY: moves ? (1 - progress.value) * 16 : 0 }],
      };
    }
    return moves
      ? {
          opacity: 1,
          transform: [{ translateY: (1 - progress.value) * distance.value + drag.value }],
        }
      : { opacity: progress.value, transform: [{ translateY: drag.value }] };
  });

  const sizing =
    place === 'panel' || height === 'full'
      ? { flex: 1 }
      : height === 'large'
        ? { height: layerHeight * 0.82, flexShrink: 1 }
        : { flexShrink: 1 };
  return (
    <LayerHost mounted={mounted} inline={inline} inScreen={inScreen} onRequestClose={onClose}>
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(event) => setLayerHeight(event.nativeEvent.layout.height)}
      >
        {live ? null : (
          <Scrim
            progress={progress}
            closeLabel={closeLabel}
            onPress={onClose}
            clear={place === 'panel'}
          />
        )}
        <KeyboardAvoidingView
          behavior="padding"
          enabled={!inline}
          pointerEvents="box-none"
          style={[
            { flex: 1, justifyContent: 'flex-end', paddingTop: insets.top + 10 },
            PLACES[place],
          ]}
        >
          <Animated.View
            {...(inScreen ? dialogProps(Boolean(live)) : null)}
            {...(live ? LIVE_BESIDE : null)}
            accessibilityViewIsModal={!live}
            onAccessibilityEscape={onClose}
            onLayout={onPanelLayout}
            style={[
              sizing,
              {
                backgroundColor: colors['bg-elevated'],
                borderTopLeftRadius: radius.xl,
                borderTopRightRadius: radius.xl,
                paddingBottom: keyboard && !inline ? 0 : insets.bottom,
              },
              place === 'panel'
                ? {
                    ...PANEL,
                    width: panel,
                    borderLeftWidth: border.ink,
                    borderLeftColor: colors.ink,
                  }
                : place === 'window'
                  ? { ...WINDOW, borderRadius: radius.xl }
                  : null,
              slide,
            ]}
          >
            {/* Sous le panneau, son fond prolongé : rien ne se découvre quand la courbe de sortie le soulève. */}
            {place === 'sheet' ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: '100%',
                  height: 200,
                  backgroundColor: colors['bg-elevated'],
                }}
              />
            ) : null}
            <SheetTheme>
              <View {...(place === 'sheet' ? pan.panHandlers : null)}>
                {grabber && place === 'sheet' ? (
                  <View
                    style={{
                      alignSelf: 'center',
                      width: 40,
                      height: 5,
                      marginTop: 8,
                      borderRadius: 3,
                      backgroundColor: colors['border-default'],
                    }}
                  />
                ) : null}
                {head}
              </View>
              <LayerWidth
                width={place === 'panel' ? panel : place === 'window' ? WINDOW_WIDTH : null}
              >
                {children}
              </LayerWidth>
            </SheetTheme>
          </Animated.View>
        </KeyboardAvoidingView>
        {overlay}
      </View>
      {inScreen ? <ScreenExits visible={visible} onClose={onClose} onBack={onBack} /> : null}
    </LayerHost>
  );
}

/**
 * Les sorties d'une feuille seule dans sa route : le retour d'Android, écouté
 * après celui de la navigation, donc consulté avant lui, et Échap dans un
 * navigateur. Seulement quand la route est devant : une page ouverte par-dessus,
 * un compte, garde les siennes. Elles fermaient sinon la feuille dessous, dont la
 * route vide bloquait l'écran.
 */
function ScreenExits({
  visible,
  onClose,
  onBack,
}: {
  visible: boolean;
  onClose: () => void;
  onBack: () => void;
}) {
  const front = useIsFocused();
  useEscape(onClose, visible && front, () => covering > 0);
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => back.remove();
    }, [onBack]),
  );
  return null;
}

/** Où se range une feuille dans la fenêtre d'un ordinateur (chantier 51, D13). */
const PLACES = {
  sheet: null,
  panel: { justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 0 },
  window: { justifyContent: 'center', alignItems: 'center', padding: 24 },
} as const;

/** Le panneau : toute la hauteur, un filet d'encre à gauche et une ombre vers l'écran. */
const PANEL = {
  paddingTop: 10,
  borderTopLeftRadius: 0,
  borderTopRightRadius: 0,
  boxShadow: '-24px 0 48px rgba(14, 14, 14, 0.08)',
} as const;

/** La fenêtre centrée : ses quatre coins arrondis, et de l'air en haut et en bas. */
const WINDOW = {
  width: WINDOW_WIDTH,
  maxWidth: '100%',
  maxHeight: '100%',
  overflow: 'hidden',
  paddingVertical: 8,
} as const;

/** Ce qui se calcule dans la feuille part de sa largeur, pas de celle de l'écran dessous. */
function LayerWidth({ width, children }: { width: number | null; children: ReactNode }) {
  if (width === null) return children;
  return <FrameWidth.Provider value={width}>{children}</FrameWidth.Provider>;
}
