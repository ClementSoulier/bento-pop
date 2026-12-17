import { useEffect, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../actions/Button';
import { Popy } from '../brand/Popy';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, resizedTextStyle } from '../type';
import { timingConfig, useMotion } from '../useMotion';

/** Le panneau ne prend jamais plus que cette part de l'écran : son texte défile. */
const MAX_SHARE = 0.7;
/** D'où il monte. */
const RISE = 260;

export type QuizPanelProps = {
  tone: 'right' | 'wrong' | 'neutral';
  title: string;
  message?: string | null;
  action: {
    label: string;
    variant?: 'primary' | 'secondary';
    loading?: boolean;
    onPress: () => void;
  };
  /** L'icône d'un panneau neutre, à la place de Popy. */
  icon?: IconName;
  /** Le lien du bas : « Signaler cette question », ou le merci qui le remplace. */
  link?: { label: string; icon: IconName; onPress?: () => void };
  /** Ce que lit le lecteur d'écran avant le titre : « Faux ». */
  spoken?: string;
  onHeight?: (height: number) => void;
  /** Là où le lecteur d'écran se pose quand le panneau paraît. */
  titleRef?: Ref<View>;
};

/**
 * Le bilan d'une question, au bas de l'écran (chantier 58, §4) : vert quand c'est
 * juste, rose quand c'est faux, neutre sans connexion. Popy, un titre, une phrase
 * qui apprend quelque chose, et la suite.
 */
export function QuizPanel({
  tone,
  title,
  message,
  action,
  icon = 'wifi-slash',
  link,
  spoken,
  onHeight,
  titleRef,
}: QuizPanelProps) {
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const windowHeight = useWindowDimensions().height;
  const fontScale = useFontScale();
  const motion = useMotion();
  const enter = motion.enter('slow', 'standard');
  const glides = enter.kind === 'move';
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(1, timingConfig(enter));
    // Une fois, à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const arrival = useAnimatedStyle(() => ({
    opacity: glides ? 1 : shown.value,
    transform: [{ translateY: glides ? (1 - shown.value) * RISE : 0 }],
  }));

  // En texte agrandi, la place de Popy va aux mots.
  const picture: ReactNode = reachesWrapScale(fontScale) ? null : tone === 'neutral' ? (
    <View
      style={{
        width: 60,
        height: 60,
        borderRadius: radius.lg,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors['bg-sunken'],
      }}
    >
      <Icon name={icon} size={30} />
    </View>
  ) : (
    <Popy mood={tone === 'right' ? 'content' : 'gene'} size={64} />
  );

  return (
    <Animated.View
      onLayout={(event: LayoutChangeEvent) => onHeight?.(event.nativeEvent.layout.height)}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: windowHeight * MAX_SHARE,
          paddingTop: 18,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 12) + (link ? 0 : 12),
          gap: 14,
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
          backgroundColor: {
            right: colors['status-live-bg'],
            wrong: colors['danger-soft'],
            neutral: colors['bg-elevated'],
          }[tone],
        },
        tone === 'neutral'
          ? { borderWidth: 1, borderBottomWidth: 0, borderColor: colors['border-subtle'] }
          : null,
        arrival,
      ]}
    >
      {/* Sans les marques d'ordinateur de la `ScrollView` du design : elle est dans le panneau. */}
      <ScrollView style={{ flexGrow: 0 }} bounces={false} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 }}>
          {picture}
          <View
            ref={titleRef}
            accessible
            accessibilityRole="header"
            accessibilityLabel={[spoken, title, message].filter(Boolean).join('. ')}
            style={{ flex: 1, gap: 2 }}
          >
            <Text variant="title-2" style={resizedTextStyle('title-2', fontScale, 23, 28)}>
              {title}
            </Text>
            {message ? (
              <Text variant="subhead" style={resizedTextStyle('subhead', fontScale, 15, 21)}>
                {message}
              </Text>
            ) : null}
          </View>
        </View>
      </ScrollView>
      <Button
        block
        variant={action.variant ?? 'primary'}
        label={action.label}
        loading={action.loading}
        onPress={action.onPress}
      />
      {link ? <PanelLink {...link} /> : null}
    </Animated.View>
  );
}

/** Sous le bouton : « Signaler cette question », puis son merci, qui ne se touche plus. */
function PanelLink({ label, icon, onPress }: NonNullable<QuizPanelProps['link']>) {
  const row = {
    minHeight: 44,
    marginTop: -6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  } as const;
  const content = (
    <>
      <Icon name={icon} size={16} color="text-secondary" />
      <Text variant="label-m" weight={500} color="text-secondary">
        {label}
      </Text>
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={row}>
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityRole="text" accessibilityLabel={label} style={row}>
      {content}
    </View>
  );
}
