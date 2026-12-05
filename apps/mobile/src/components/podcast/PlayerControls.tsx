import type { ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { FIXED_MAX_FONT_MULTIPLIER, scaledType } from '@/components/bento/font-scaling';
import { Icon, PopShadow, Spinner, Text, useTheme, type IconName } from '@/design';
import { usePress } from '@/design/actions/usePress';
import { useFontScale } from '@/design/Text';
import { busyA11y } from '@/lib/a11y-states';
import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS, formatSpeed } from '@/lib/player-rules';
import { speedAccessibilityLabel } from '@/lib/podcast-screen';

export type PlayerControlsProps = {
  /** Ce qu'on veut : jouer, ou non. Le bouton montre la pause pendant l'attente. */
  playing: boolean;
  /** On veut jouer, rien ne sort encore. */
  waiting: boolean;
  speed: number;
  onToggle: () => void;
  onSkip: (seconds: number) => void;
  onSpeed: () => void;
  onShare: () => void;
};

const PLAY = 84;
const PLAY_SHADOW = 4;
const SKIP = 46;

/**
 * Les commandes de l'écran d'un podcast (chantier 37, §5.2), sur une rangée :
 * la vitesse en pastille, le recul de 15 s, lecture ou pause en gros bouton
 * rond, l'avance de 30 s, « Partager ».
 *
 * Les pastilles et les chiffres des sauts s'arrêtent à 130 % du texte, comme un
 * moment de marque : à 200 %, la rangée ne tenait plus au SE. Le lecteur
 * d'écran dit la vitesse en entier.
 */
export function PlayerControls({
  playing,
  waiting,
  speed,
  onToggle,
  onSkip,
  onSpeed,
  onShare,
}: PlayerControlsProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pill
        label={speedAccessibilityLabel(speed)}
        hint="Change la vitesse de lecture."
        onPress={onSpeed}
      >
        <CappedLabel variant="label-m">{formatSpeed(speed)}</CappedLabel>
      </Pill>
      <SkipButton
        icon="arrow-counter-clockwise"
        seconds={SKIP_BACK_SECONDS}
        label={`Reculer de ${SKIP_BACK_SECONDS} secondes`}
        onPress={() => onSkip(-SKIP_BACK_SECONDS)}
      />
      <PlayButton playing={playing} waiting={waiting} onPress={onToggle} />
      <SkipButton
        icon="arrow-clockwise"
        seconds={SKIP_FORWARD_SECONDS}
        label={`Avancer de ${SKIP_FORWARD_SECONDS} secondes`}
        onPress={() => onSkip(SKIP_FORWARD_SECONDS)}
      />
      <Pill label="Partager l’épisode" onPress={onShare}>
        <Icon name="share-fat" size={20} />
      </Pill>
    </View>
  );
}

/** Un texte qui s'arrête à 130 %, la taille de son style au-delà. */
function CappedLabel({
  variant,
  children,
  bold,
}: {
  variant: 'label-m' | 'label-s';
  children: string;
  bold?: boolean;
}) {
  const fontScale = useFontScale();
  const { type } = useTheme();
  const { fontSize, lineHeight } = scaledType(
    fontScale,
    FIXED_MAX_FONT_MULTIPLIER,
    type[variant].fontSize,
    type[variant].lineHeight,
  );
  return (
    <Text
      variant={variant}
      weight={bold ? 700 : undefined}
      numberOfLines={1}
      style={{ fontSize, lineHeight, fontVariant: ['tabular-nums'] }}
    >
      {children}
    </Text>
  );
}

function Pill({
  label,
  hint,
  onPress,
  children,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const { colors, radius } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * pressed.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={{ top: 4, bottom: 4 }}
    >
      <Animated.View
        style={[
          {
            minWidth: 60,
            height: 40,
            paddingHorizontal: 10,
            borderRadius: radius.full,
            backgroundColor: colors['bg-sunken'],
            alignItems: 'center',
            justifyContent: 'center',
          },
          scale,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

function SkipButton({
  icon,
  seconds,
  label,
  onPress,
}: {
  icon: IconName;
  seconds: number;
  label: string;
  onPress: () => void;
}) {
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.08 * pressed.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={4}
    >
      <Animated.View
        style={[
          { width: SKIP, height: SKIP, alignItems: 'center', justifyContent: 'center' },
          scale,
        ]}
      >
        <Icon name={icon} size={SKIP} />
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: 2,
          }}
        >
          <CappedLabel variant="label-s" bold>
            {String(seconds)}
          </CappedLabel>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export type PlayButtonProps = {
  playing: boolean;
  waiting: boolean;
  onPress: () => void;
  /** 84 sur l'écran, 44 dans le mini-lecteur. */
  size?: number;
  /** Le décalage de l'ombre franche, que le bouton rejoint quand on l'enfonce. */
  shadow?: number;
  iconSize?: number;
  fill?: 'accent' | 'bg-app';
};

/**
 * Le bouton rond de lecture ou de pause, à l'ombre franche : celui de l'écran,
 * et en petit, crème, celui du mini-lecteur. Pendant l'attente, la roue.
 */
export function PlayButton({
  playing,
  waiting,
  onPress,
  size = PLAY,
  shadow = PLAY_SHADOW,
  iconSize = 38,
  fill = 'accent',
}: PlayButtonProps) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const sink = useAnimatedStyle(() => ({
    transform: [{ translateX: shadow * pressed.value }, { translateY: shadow * pressed.value }],
  }));
  const a11y = busyA11y({ busy: playing && waiting }, Platform.OS);
  return (
    <PopShadow radius={size / 2} offset={shadow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Mettre en pause' : 'Lire'}
        accessibilityState={a11y.state}
        accessibilityValue={a11y.value}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        <Animated.View
          style={[
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2.5,
              borderColor: colors.ink,
              backgroundColor: colors[fill],
              alignItems: 'center',
              justifyContent: 'center',
            },
            sink,
          ]}
        >
          {playing && waiting ? (
            <Spinner size={Math.round(iconSize * 0.8)} />
          ) : (
            // Le triangle de lecture, plus lourd à gauche, se pousse vers la droite.
            <View style={{ marginLeft: playing ? 0 : Math.round(iconSize / 13) }}>
              <Icon name={playing ? 'pause' : 'play'} weight="fill" size={iconSize} />
            </View>
          )}
        </Animated.View>
      </Pressable>
    </PopShadow>
  );
}
