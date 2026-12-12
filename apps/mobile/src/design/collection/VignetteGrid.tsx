import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { radioA11y } from '@/lib/a11y-states';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { Text } from '../Text';
import { useTheme } from '../theme';
import type { TradeSide } from './TradeSummary';
import { Vignette } from './Vignette';
import { vignetteHeight } from './vignette-geometry';

export type VignetteGridItem = TradeSide & {
  key: string;
  copies: number;
  accessibilityLabel: string;
};

export type VignetteGridProps = {
  items: readonly VignetteGridItem[];
  width: number;
  onPress: (key: string) => void;
  /**
   * La grille se choisit : une seule vignette, cerclée de jaune, la coche en
   * coin ; `null`, rien encore. Sans elle, chaque vignette s'ouvre.
   */
  selected?: string | null;
  /** Où mène une vignette, quand la grille ne se choisit pas. */
  accessibilityHint?: string;
};

const GAP = 26;
const ROW_GAP = 24;

/**
 * Des vignettes en double, deux par rangée (chantier 47 : x01, x02-1, x02-3,
 * x05-2), leur nombre d'exemplaires en coin. À choisir, celle qu'on prend est
 * cerclée d'encre et de jaune, la coche en haut à gauche.
 */
export function VignetteGrid({
  items,
  width,
  onPress,
  selected,
  accessibilityHint,
}: VignetteGridProps) {
  const cell = Math.floor((width - GAP) / 2);
  const choosing = selected !== undefined;
  return (
    <View
      accessibilityRole={choosing ? 'radiogroup' : undefined}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: ROW_GAP }}
    >
      {items.map((item) => (
        <Cell
          key={item.key}
          item={item}
          width={cell}
          choosing={choosing}
          selected={selected === item.key}
          accessibilityHint={accessibilityHint}
          onPress={() => onPress(item.key)}
        />
      ))}
    </View>
  );
}

/** Le cercle de la vignette choisie : 4 de jaune entre deux traits d'encre. */
const RING = { line: 2, fill: 4, gap: 1 } as const;
const CHECK = 30;

function Cell({
  item,
  width,
  choosing,
  selected,
  accessibilityHint,
  onPress,
}: {
  item: VignetteGridItem;
  width: number;
  choosing: boolean;
  selected: boolean;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.03 * pressed.value }] }));
  const out = RING.line + RING.fill + RING.gap;
  const a11y = choosing
    ? radioA11y(selected, Platform.OS)
    : { role: 'button' as const, state: undefined };
  return (
    <Pressable
      accessibilityRole={a11y.role}
      accessibilityState={a11y.state}
      accessibilityLabel={item.accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ width, height: vignetteHeight(width) }}
    >
      <Animated.View style={scale}>
        {selected ? (
          <View
            style={{
              position: 'absolute',
              left: -out,
              top: -out,
              // L'ombre de la vignette tient dans le cercle.
              right: -out,
              bottom: -out,
              borderRadius: 20,
              borderWidth: RING.line,
              borderColor: palette['nori-900'],
              backgroundColor: palette['yolk-300'],
            }}
          />
        ) : null}
        <Vignette
          vignette={item.vignette}
          series={item.series}
          width={width}
          still={choosing}
          hidden
        />
        <CopiesBadge copies={item.copies} />
        {selected ? (
          <View
            style={{
              position: 'absolute',
              left: -10,
              top: -10,
              width: CHECK,
              height: CHECK,
              borderRadius: CHECK / 2,
              backgroundColor: palette['nori-900'],
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="check" weight="bold" size={18} tint={palette['yolk-300']} />
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/** « ×3 », à cheval sur le coin, détaché de l'écran par un filet de son fond. */
function CopiesBadge({ copies }: { copies: number }) {
  const { colors } = useTheme();
  if (copies < 2) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: -10,
        top: -10,
        minWidth: 34,
        height: 28,
        paddingHorizontal: 9,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: colors['bg-plate'],
        backgroundColor: colors['count-bg'],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="label-s"
        fixed
        style={{
          fontSize: 14,
          lineHeight: 18,
          color: colors['count-fg'],
          fontVariant: ['tabular-nums'],
        }}
      >
        {`×${copies}`}
      </Text>
    </View>
  );
}
