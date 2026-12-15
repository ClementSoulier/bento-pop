import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { toastAnnouncement } from '@/lib/announce';
import { pantryTone, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { PopyImage } from '../brand/PopyImage';
import { CapsuleWrap } from '../collection/CapsuleWrap';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text } from '../Text';
import type { FloatingFrame } from '../structure/wide-rules';
import { useTheme } from '../theme';
import { useAnnouncement } from '../useAnnouncement';
import { timingConfig, useMotion } from '../useMotion';
import { TOAST_DURATION, toastBottom, toastDuration } from './toast-rules';

export { TOAST_DURATION };

export type ToastProps = {
  /** Ce qui vient de se passer : « Compte gardé ». */
  message: string;
  icon?: IconName;
  /** Une action réversible, « Annuler » : le toast reste alors 6 s au lieu de 4. */
  action?: string;
  /** Une durée plus longue que celle du guide, que l'appel demande. */
  duration?: number;
  onAction?: () => void;
  /** Une fois parti, de lui-même, touché, ou par son action : le parent le retire. */
  onDismiss: () => void;
  /** Au-dessus de la barre d'onglets, par défaut, ou du bas de l'écran. */
  tabBar?: boolean;
  /** La distance au bas de son parent, quand ce n'est pas un écran : le catalogue. */
  offset?: number;
  /** Sa place en largeur : 12 de chaque côté par défaut, centré sur un ordinateur (chantier 51). */
  frame?: FloatingFrame;
  /** Pour le catalogue : il reste, comme dans l'aperçu, jusqu'à ce qu'on le touche. */
  inline?: boolean;
  /** Le sur-titre d'un succès débloqué, « Succès débloqué » (chantier 42) ; `message` dit alors son nom. */
  title?: string;
  /** La médaille d'un succès, à la place de l'icône : sa Popy… */
  mood?: Mood;
  /** … et sa teinte. */
  color?: PantryColor;
  /** Une capsule reçue (chantier 44, k01), fermée, à la place de l'icône. */
  capsule?: CapsuleOrigin;
};

/** La médaille d'un succès dans le toast, `.mbp-toast__medal`. */
const TOAST_MEDAL = 46;

/**
 * Le message bref qui confirme une action (chantier 30, famille des calques
 * et des retours) : en bas, jamais en haut, où il couvrirait le titre et le
 * retour ; 8 au-dessus de la barre d'onglets, 12 au-dessus du bas de l'écran
 * sans elle ; encre, texte crème, icône et action jaunes.
 *
 * Il paraît en 200 ms avec un léger rebond, se dit au lecteur d'écran avec
 * son action, reste 4 s ou 6 s, et part quand on le touche. Le parent le
 * monte pour un message et le retire à `onDismiss` ; dans l'app, c'est
 * `ToastHost`, depuis le chantier 31.
 */
export function Toast({
  message,
  icon,
  action,
  duration,
  onAction,
  onDismiss,
  tabBar = true,
  offset,
  frame,
  inline,
  title,
  mood,
  color,
  capsule,
}: ToastProps) {
  const { colors, palette, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const motion = useMotion();
  const shown = useSharedValue(0);
  const leaving = useRef(false);
  const latest = useRef({ onDismiss, motion });
  latest.current = { onDismiss, motion };

  const hide = () => {
    if (leaving.current) return;
    leaving.current = true;
    const { onDismiss: done, motion: now } = latest.current;
    shown.value = withTiming(0, timingConfig(now.exit('base')), (finished) => {
      if (finished) scheduleOnRN(done);
    });
  };
  // Le toast d'un succès arrive avec un petit rebond, 320 ms sur `pop` ; un
  // fondu de 120 ms quand les animations sont réduites (chantier 42).
  const medal = mood !== undefined || capsule !== undefined;
  useEffect(() => {
    shown.value = withTiming(1, timingConfig(latest.current.motion.enter(medal ? 'slow' : 'base')));
    if (inline) return;
    const timer = setTimeout(hide, toastDuration(Boolean(action), duration));
    return () => clearTimeout(timer);
    // Un toast par montage : un nouveau message est un nouveau toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useAnnouncement(toastAnnouncement(title ? `${title} : ${message}` : message, action));

  const moves = !motion.reduced;
  const appear = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, shown.value)),
    transform: [
      { translateY: moves ? 16 * (1 - shown.value) : 0 },
      { scale: moves && medal ? 0.96 + 0.04 * shown.value : 1 },
    ],
  }));
  return (
    <Animated.View
      onStartShouldSetResponder={() => true}
      onResponderRelease={hide}
      style={[
        {
          position: 'absolute',
          ...(frame ?? { left: 12, right: 12 }),
          bottom: offset ?? toastBottom({ tabBar, insetBottom: insets.bottom }),
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: medal ? 64 : 52,
          paddingTop: 8,
          paddingRight: 6,
          paddingBottom: 8,
          paddingLeft: medal ? 6 : 14,
          borderRadius: radius.md,
          backgroundColor: colors['toast-bg'],
        },
        appear,
      ]}
    >
      {medal ? (
        // Le rond de sa teinte cerclé d'encre, puis d'un filet de riz, comme
        // les deux ombres incrustées de `.mbp-toast__medal` ; la capsule, sur
        // le jaune (k01).
        <View
          style={{
            width: TOAST_MEDAL + 4,
            height: TOAST_MEDAL + 4,
            borderRadius: TOAST_MEDAL / 2 + 2,
            padding: 2,
            backgroundColor: palette['rice-100'],
          }}
        >
          <View
            style={{
              width: TOAST_MEDAL,
              height: TOAST_MEDAL,
              borderRadius: TOAST_MEDAL / 2,
              borderWidth: 2,
              borderColor: palette['nori-900'],
              backgroundColor: capsule ? palette['yolk-300'] : palette[pantryTone(color ?? 'yolk')],
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {capsule ? (
              <CapsuleWrap origin={capsule} size={TOAST_MEDAL - 4} />
            ) : (
              <PopyImage
                mood={mood ?? 'content'}
                size={TOAST_MEDAL * 0.84}
                style={{ marginTop: TOAST_MEDAL * 0.08 }}
              />
            )}
          </View>
        </View>
      ) : icon ? (
        <Icon name={icon} size={22} weight="fill" tint={palette['yolk-300']} />
      ) : null}
      {title ? (
        <View style={{ flex: 1 }}>
          <Text variant="eyebrow" style={{ color: palette['yolk-300'] }}>
            {title}
          </Text>
          <Text variant="label-l" style={{ color: palette['rice-100'] }}>
            {message}
          </Text>
        </View>
      ) : (
        <Text variant="subhead" weight={500} style={{ flex: 1, color: palette['rice-100'] }}>
          {message}
        </Text>
      )}
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={() => {
            onAction?.();
            hide();
          }}
          style={{
            minHeight: 44,
            paddingHorizontal: 12,
            borderRadius: 10,
            justifyContent: 'center',
          }}
        >
          <Text variant="label-m" style={{ color: palette['yolk-300'] }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
