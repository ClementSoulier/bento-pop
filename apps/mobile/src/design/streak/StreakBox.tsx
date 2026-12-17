import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { BOX, type StreakBox as Box, type StreakCell } from '@/lib/streak';
import { Popy } from '../brand/Popy';
import { CapsuleWrap } from '../collection/CapsuleWrap';
import { Icon } from '../Icon';
import { PopShadow } from '../PopShadow';
import { QuizBite } from '../quiz/QuizBite';
import { QuizGround } from '../quiz/QuizGround';
import { quizLook } from '../quiz/quiz-look';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { resizedTextStyle } from '../type';
import { timingConfig, useMotion } from '../useMotion';

/** Les six cases, dans l'ordre des mets du chemin des quiz. */
const TINTS = ['ume', 'ramune', 'wasabi', 'sakura', 'shiso', 'thon'] as const;
/** La septième, plus large : c'est elle qu'on attend. */
const LAST_FLEX = 1.28;

/** Les pois clairs du jaune de la marque. */
const BRAND = { ...quizLook('yolk', 'light'), dots: 'yolk-200', dotsOpacity: 1 } as const;

const SIZES = {
  m: { gap: 6, padding: 7, radius: 22, shadow: 4, cell: 54, cellRadius: 13, bite: 34, gift: 64 },
  l: { gap: 8, padding: 10, radius: 28, shadow: 5, cell: 78, cellRadius: 17, bite: 48, gift: 92 },
  /** La grande boîte d'un petit écran : sans elle, la récompense passait sous les boutons. */
  s: { gap: 8, padding: 10, radius: 28, shadow: 5, cell: 60, cellRadius: 15, bite: 40, gift: 74 },
} as const;
type Size = (typeof SIZES)[keyof typeof SIZES];

export type StreakBoxProps = {
  box: Box;
  size?: keyof typeof SIZES;
  /** La bouchée d'aujourd'hui vient de tomber : elle se pose, cerclée de jaune. */
  fresh?: boolean;
  /** Les capsules ouvertes ; fermées, un Popy garde la septième case (D11). */
  capsules: boolean;
  /** Le texte qui l'entoure dit déjà où l'on en est. */
  silent?: boolean;
};

/**
 * La boîte de la série (chantier 59, §4) : sept cases, une par jour, une bouchée
 * dans chaque jour joué. Les cases portent le vrai numéro du jour.
 */
export function StreakBox({ box, size = 'm', fresh, capsules, silent }: StreakBoxProps) {
  const { colors, palette, border, scheme } = useTheme();
  const s = SIZES[size];
  const last = box.cells[BOX - 1];
  const rows = [box.cells.slice(0, 3), box.cells.slice(3, 6)];
  const cell = (entry: StreakCell, index: number) => (
    <Cell
      key={entry.day}
      cell={entry}
      index={index}
      size={s}
      fresh={Boolean(fresh) && index === box.done - 1}
    />
  );
  return (
    <PopShadow
      radius={s.radius}
      offset={s.shadow}
      accessible={!silent}
      accessibilityRole={silent ? undefined : 'image'}
      accessibilityLabel={silent ? undefined : box.label}
      accessibilityElementsHidden={silent}
      importantForAccessibility={silent ? 'no-hide-descendants' : 'auto'}
    >
      <View
        style={{
          flexDirection: 'row',
          gap: s.gap,
          padding: s.padding,
          borderRadius: s.radius,
          borderWidth: border.ink,
          borderColor: colors.ink,
          backgroundColor: scheme === 'dark' ? colors['bg-plate'] : palette['rice-100'],
        }}
      >
        <View style={{ flex: 3, gap: s.gap }}>
          {rows.map((row, at) => (
            <View key={at} style={{ flexDirection: 'row', gap: s.gap }}>
              {row.map((entry, index) => cell(entry, at * 3 + index))}
            </View>
          ))}
        </View>
        {last ? (
          <LastCell
            cell={last}
            size={s}
            capsules={capsules}
            fresh={Boolean(fresh) && box.done === BOX}
          />
        ) : null}
      </View>
    </PopShadow>
  );
}

/** Une case : la bouchée d'un jour joué, la case du jour, ou un jour à venir. */
function Cell({
  cell,
  index,
  size,
  fresh,
}: {
  cell: StreakCell;
  index: number;
  size: Size;
  fresh: boolean;
}) {
  const { palette, scheme } = useTheme();
  const fontScale = useFontScale();
  const dark = scheme === 'dark';
  const radius = size.cellRadius;
  const frame = {
    height: size.cell,
    borderRadius: radius,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  } as const;
  const big = size.cell > 54;
  const number = (color: string, fontSize: number) => (
    <Text
      variant="tab-label"
      weight={600}
      style={[resizedTextStyle('tab-label', fontScale, fontSize, fontSize + 3), { color }]}
    >
      {String(cell.day)}
    </Text>
  );

  if (cell.state === 'done') {
    const tile = (
      <View
        style={[
          frame,
          {
            borderWidth: fresh ? 2 : 1.5,
            borderColor: fresh ? palette['nori-900'] : 'rgba(14,14,14,0.16)',
            backgroundColor: palette['neutral-0'],
          },
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            // La teinte du garde-manger, éclaircie : les mets y gardent leur bord.
            { backgroundColor: palette[`${TINTS[index % 6] ?? 'ume'}-300`], opacity: 0.47 },
          ]}
        />
        <QuizBite step={index + 1} size={size.bite} />
      </View>
    );
    return fresh ? (
      <Landing radius={radius} tilt>
        {tile}
      </Landing>
    ) : (
      <View style={{ flex: 1 }}>{tile}</View>
    );
  }

  if (cell.state === 'empty') {
    return (
      <View style={{ flex: 1 }}>
        <View style={frame}>
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: palette[dark ? 'neutral-900' : 'rice-300'],
                opacity: dark ? 1 : 0.55,
              },
            ]}
          />
          {number(palette[dark ? 'neutral-400' : 'neutral-700'], big ? 22 : 17)}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View
        style={[
          frame,
          {
            borderWidth: 2,
            borderColor: palette['nori-900'],
            backgroundColor: palette['neutral-0'],
          },
        ]}
      >
        <View
          style={{
            position: 'absolute',
            top: 3,
            right: 3,
            bottom: 3,
            left: 3,
            borderRadius: radius - 5,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: palette['yolk-600'],
          }}
        />
        {cell.state === 'locked' ? (
          <Icon name="lock-simple" size={20} tint={palette['nori-900']} />
        ) : (
          number(palette['nori-900'], big ? 24 : 19)
        )}
      </View>
    </View>
  );
}

/** La septième case, sur toute la hauteur : la capsule, et le jour qui la donne. */
function LastCell({
  cell,
  size,
  capsules,
  fresh,
}: {
  cell: StreakCell;
  size: Size;
  capsules: boolean;
  fresh: boolean;
}) {
  const { palette } = useTheme();
  const height = 2 * size.cell + size.gap;
  // Pleine, ou demain : elle se cerne d'encre.
  const marked = cell.state !== 'empty';
  const content = (
    <View
      style={{
        height,
        borderRadius: size.cellRadius,
        borderWidth: marked ? 2 : 0,
        borderColor: palette['nori-900'],
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: palette['yolk-300'],
      }}
    >
      <QuizGround look={BRAND} />
      {capsules ? (
        <CapsuleWrap origin="streak" size={size.gift} style={{ marginBottom: 12 }} />
      ) : (
        <View style={{ marginBottom: 18 }}>
          <Popy mood="content" size={size.gift * 0.82} />
        </View>
      )}
      <View
        style={{
          position: 'absolute',
          bottom: marked ? 5 : 7,
          paddingVertical: 1,
          paddingHorizontal: 8,
          borderRadius: 7,
          backgroundColor: palette['nori-900'],
        }}
      >
        <DayTag day={cell.day} />
      </View>
    </View>
  );
  if (!fresh) return <View style={{ flex: LAST_FLEX }}>{content}</View>;
  return (
    <Landing radius={size.cellRadius} flex={LAST_FLEX}>
      {content}
    </Landing>
  );
}

function DayTag({ day }: { day: number }) {
  const { palette } = useTheme();
  const fontScale = useFontScale();
  return (
    <Text
      variant="tab-label"
      weight={600}
      style={[resizedTextStyle('tab-label', fontScale, 12, 16), { color: palette['yolk-300'] }]}
    >
      {`Jour ${day}`}
    </Text>
  );
}

const RING = 5;
/** Le temps de voir la boîte, avant que la bouchée y tombe. */
const LAND_DELAY_MS = 260;

/**
 * La bouchée du jour qui tombe dans sa case, cerclée de jaune. « Réduire les
 * animations » la pose, sans chute.
 */
function Landing({
  radius,
  flex = 1,
  tilt,
  children,
}: {
  radius: number;
  flex?: number;
  tilt?: boolean;
  children: React.ReactNode;
}) {
  const { palette } = useTheme();
  const enter = useMotion().enter('slow');
  const falls = enter.kind === 'move';
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withDelay(LAND_DELAY_MS, withTiming(1, timingConfig(enter)));
    // Une fois : la bouchée ne retombe pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 3),
    transform: [
      { translateY: falls ? (1 - shown.value) * -36 : 0 },
      { rotate: tilt ? '-4deg' : '0deg' },
      { scale: tilt ? 1.06 : 1 },
    ],
  }));
  return (
    <Animated.View style={[{ flex, zIndex: 2 }, style]}>
      <View
        style={{
          position: 'absolute',
          top: -RING,
          right: -RING,
          bottom: -RING,
          left: -RING,
          borderRadius: radius + RING,
          backgroundColor: palette['yolk-300'],
        }}
      />
      {children}
    </Animated.View>
  );
}
