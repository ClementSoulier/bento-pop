import {
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { busyA11y } from '@/lib/a11y-states';
import { Icon, type IconWeight } from '../Icon';
import type { IconName } from '../icons';
import { Spinner } from '../overlays/Spinner';
import { PopShadow } from '../PopShadow';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, textStyle } from '../type';
import { WRAP_LENGTH, balancedLabel } from './button-rules';
import { usePress } from './usePress';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'tertiary'
  | 'tertiary-danger'
  | 'danger'
  | 'inverse'
  | 'on-inverse'
  | 'on-brand';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  /** `primary` : l'action principale de l'écran, une seule par écran. */
  variant?: ButtonVariant;
  /** `lg` 52, `md` 44, `sm` 32 dont la zone tactile reste de 44. */
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  iconRight?: IconName;
  /** `fill` pour une icône qui se lit pleine, comme la lecture ; `bold` sinon. */
  iconWeight?: IconWeight;
  /** Toute la largeur que le parent lui laisse. */
  block?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Ce que le bouton provoque, quand son libellé ne le dit pas, pour le lecteur d'écran. */
  accessibilityHint?: string;
  /** Ce que lit le lecteur d'écran quand le libellé ne suffit pas seul : « Accepter @tomkun ». */
  accessibilityLabel?: string;
  /** La place du bouton dans l'écran (marges, alignement), jamais son dessin. */
  style?: StyleProp<ViewStyle>;
};

const SIZES = {
  lg: { height: 52, padding: 24, text: 'label-l', icon: 20, spinner: 18, gap: 8 },
  md: { height: 44, padding: 18, text: 'label-m', icon: 20, spinner: 18, gap: 8 },
  sm: { height: 32, padding: 14, text: 'label-s', icon: 16, spinner: 14, gap: 6 },
} as const;

/**
 * Le bouton, en pilule (chantier 30, famille des actions).
 *
 * `primary` se pose sur son ombre franche et s'y enfonce à l'appui : sa face
 * glisse sur le calque de l'ombre, du décalage de celle-ci arrondi au pixel,
 * pour le couvrir exactement. `secondary` et `inverse` se réduisent à 98 %.
 * Au-delà de 34 caractères, et dès que le texte du système passe 130 %, le
 * libellé va à la ligne et le bouton grandit, jamais sous sa hauteur.
 * Désactivé, il passe en creux ; en chargement, il garde ses couleurs et
 * se dit occupé.
 *
 * `tertiary` est souligné, sauf en petite taille : les aperçus du dossier ne
 * le soulignent pas (« Tout voir » de `SectionHeader`), leur CSS coupant le
 * trait sous un libellé de 16 de haut.
 *
 * Le fond est un style simple, et seule la teinte de l'appui s'anime. Tout
 * animé, il passait par un calcul qu'aucun appui n'attendait : à l'émulateur,
 * quand la case des règles allumait « Continuer », le contour changeait aussitôt
 * et le fond pouvait suivre plus d'une demi-seconde après (lot 3 du 31).
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  iconWeight,
  block,
  loading,
  disabled,
  accessibilityHint,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors, palette, border, radius, shadow } = useTheme();
  const { fontScale } = useWindowDimensions();
  const { pressed, onPressIn, onPressOut } = usePress();
  const metrics = SIZES[size];
  const blocked = Boolean(disabled || loading);
  const dimmed = Boolean(disabled && !loading);
  const tertiary = variant === 'tertiary' || variant === 'tertiary-danger';
  const wraps = label.length > WRAP_LENGTH || reachesWrapScale(fontScale);

  const looks: Record<ButtonVariant, { bg: string; fg: string; pressedBg?: string }> = {
    primary: { bg: colors.accent, fg: colors['on-accent'], pressedBg: colors['accent-pressed'] },
    secondary: {
      bg: colors['bg-sunken'],
      fg: colors['text-primary'],
      pressedBg: colors['bg-pressed'],
    },
    outline: { bg: 'transparent', fg: colors['text-primary'] },
    tertiary: { bg: 'transparent', fg: colors['text-primary'] },
    'tertiary-danger': { bg: 'transparent', fg: colors['text-danger'] },
    danger: { bg: colors.danger, fg: colors['on-danger'] },
    inverse: { bg: colors['bg-inverse'], fg: colors['text-on-inverse'] },
    // Sur un fond inverse, la bulle de la cloche (chantier 43) : ses couleurs retournées.
    'on-inverse': { bg: colors['text-on-inverse'], fg: colors['bg-inverse'] },
    'on-brand': { bg: palette['nori-900'], fg: palette['rice-100'] },
  };
  const look = dimmed
    ? { bg: tertiary ? 'transparent' : colors['bg-sunken'], fg: colors['text-tertiary'] }
    : looks[variant];
  const bg = look.bg;
  const pressedBg = ('pressedBg' in look && look.pressedBg) || bg;
  const outline = variant === 'outline' && !dimmed;
  const shadowed = variant === 'primary' && !dimmed;
  const level = size === 'sm' ? 'pop-sm' : 'pop';
  const sinkX = shadowed ? PixelRatio.roundToNearestPixel(shadow[level].x) : 0;
  const sinkY = shadowed ? PixelRatio.roundToNearestPixel(shadow[level].y) : 0;
  const shrinks =
    (variant === 'secondary' || variant === 'inverse' || variant === 'on-inverse') && !dimmed;

  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: sinkX * pressed.value },
      { translateY: sinkY * pressed.value },
      { scale: shrinks ? 1 - 0.02 * pressed.value : 1 },
    ],
  }));
  const pressTint = useAnimatedStyle(() => ({ opacity: pressed.value }));

  const a11y = busyA11y({ disabled: blocked, busy: Boolean(loading) }, Platform.OS);
  const pressable = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={a11y.state}
      accessibilityValue={a11y.value}
      disabled={blocked}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={size === 'sm' ? { top: 6, bottom: 6, left: 2, right: 2 } : undefined}
      style={shadowed ? undefined : [block && { alignSelf: 'stretch' }, style]}
    >
      <Animated.View
        style={[
          {
            minHeight: tertiary && size !== 'sm' ? 44 : metrics.height,
            height: wraps || tertiary ? undefined : metrics.height,
            paddingHorizontal: tertiary ? 8 : metrics.padding,
            paddingVertical: wraps ? 8 : 0,
            borderRadius: radius.full,
            borderWidth: outline ? border.control : border.ink,
            borderColor: shadowed ? colors.ink : outline ? colors['border-strong'] : 'transparent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: metrics.gap,
            backgroundColor: bg,
          },
          animated,
        ]}
      >
        {pressedBg === bg ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                // Sous un contour d'encre, la teinte s'arrête au contour ; sous un
                // contour transparent, elle couvre aussi sa place.
                margin: shadowed ? 0 : -border.ink,
                borderRadius: radius.full,
                backgroundColor: pressedBg,
              },
              pressTint,
            ]}
          />
        )}
        {loading ? (
          <Spinner size={metrics.spinner} tint={look.fg} />
        ) : icon ? (
          <Icon name={icon} weight={iconWeight} size={metrics.icon} tint={look.fg} />
        ) : null}
        <Text
          variant={metrics.text}
          numberOfLines={wraps ? undefined : 1}
          style={[
            { color: look.fg, flexShrink: 1 },
            wraps && { textAlign: 'center' },
            // Sur plusieurs lignes, 20 de haut : le `.mbp-btn--wrap` du dossier.
            wraps &&
              size === 'lg' && {
                lineHeight: (textStyle(metrics.text, fontScale).fontSize * 20) / 17,
              },
            variant === 'tertiary' && size !== 'sm' && { textDecorationLine: 'underline' },
          ]}
        >
          {balancedLabel(label)}
        </Text>
        {iconRight && !loading ? (
          <Icon name={iconRight} size={metrics.icon} tint={look.fg} />
        ) : null}
      </Animated.View>
    </Pressable>
  );
  if (!shadowed) return pressable;
  return (
    <PopShadow
      level={level}
      radius={radius.full}
      style={[block && { alignSelf: 'stretch' }, style]}
    >
      {pressable}
    </PopShadow>
  );
}
