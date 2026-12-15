import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '@/design';
import { PopyImage } from '@/design/brand/PopyImage';
import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS } from '@/lib/player-rules';
import { positionAt, scrubberValueText } from '@/lib/podcast-screen';
import { scrubberKeys } from './scrubber-keys';

export type ScrubberProps = {
  /** La position montrée : celle du lecteur, ou celle du doigt. */
  position: number;
  duration: number;
  /** Les crans des chapitres, de 0 à 1 (`chapterTicks`). */
  ticks: readonly number[];
  /** Le doigt glisse : la position sous lui, puis `null` quand il part. */
  onScrub: (position: number | null) => void;
  /** Le doigt lâche la jauge, ou la touche : on y va. */
  onSeek: (position: number) => void;
  /** Le lecteur d'écran avance ou recule (§5.5). */
  onSkip: (seconds: number) => void;
};

const HEIGHT = 34;
const RAIL_TOP = 10;
const RAIL_HEIGHT = 14;
const RAIL_BORDER = 2;
const THUMB = 34;
const FORWARD_LABEL = `Avancer de ${SKIP_FORWARD_SECONDS} secondes`;
const BACK_LABEL = `Reculer de ${SKIP_BACK_SECONDS} secondes`;
/** Ce que le doigt peut glisser en travers avant que la page ne défile. */
const SLOP_Y = 12;

/**
 * La jauge de l'écran d'un podcast (chantier 37, D18, §5.2) : un rail au contour
 * encre, la partie écoutée en jaune, un cran par chapitre, et Popy pour
 * curseur. On la glisse, on la touche ; le lecteur d'écran l'ajuste, de 30 s
 * vers le haut et de 15 s vers le bas, et la lit « 12 minutes 30 sur
 * 48 minutes ».
 *
 * Le glissé ne prend la main qu'en travers : un geste vertical qui part de la
 * jauge fait défiler la page.
 */
export function Scrubber({ position, duration, ticks, onScrub, onSeek, onSkip }: ScrubberProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const ratio = duration > 0 ? Math.min(Math.max(position / duration, 0), 1) : 0;
  const inner = Math.max(width - RAIL_BORDER * 2, 0);
  const at = (x: number) => positionAt(x, width, duration);
  const enabled = duration > 0 && width > 0;

  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(enabled)
    .hitSlop({ vertical: 10 })
    .activeOffsetX([-4, 4])
    .failOffsetY([-SLOP_Y, SLOP_Y])
    .onStart((event) => onScrub(at(event.x)))
    .onUpdate((event) => onScrub(at(event.x)))
    .onEnd((event) => onSeek(at(event.x)))
    .onFinalize(() => onScrub(null));
  const tap = Gesture.Tap()
    .runOnJS(true)
    .enabled(enabled)
    .hitSlop({ vertical: 10 })
    .onEnd((event, success) => {
      if (success) onSeek(at(event.x));
    });

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Position dans l’épisode"
        accessibilityValue={{ text: scrubberValueText(position, duration) }}
        accessibilityActions={[
          { name: 'increment', label: FORWARD_LABEL },
          { name: 'decrement', label: BACK_LABEL },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') onSkip(SKIP_FORWARD_SECONDS);
          if (event.nativeEvent.actionName === 'decrement') onSkip(-SKIP_BACK_SECONDS);
        }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        {...scrubberKeys(position, duration, onSeek)}
        style={{ height: HEIGHT }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: RAIL_TOP,
            height: RAIL_HEIGHT,
            borderWidth: RAIL_BORDER,
            borderColor: colors.ink,
            borderRadius: RAIL_HEIGHT / 2 + 2,
            backgroundColor: colors['bg-surface'],
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: ratio * inner,
              height: '100%',
              backgroundColor: colors.accent,
              borderRightWidth: ratio > 0 && ratio < 1 ? RAIL_BORDER : 0,
              borderRightColor: colors.ink,
            }}
          />
          {ticks.map((tick) => (
            <View
              key={tick}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: tick * inner - 1,
                width: 2,
                backgroundColor: colors.ink,
                opacity: 0.22,
              }}
            />
          ))}
        </View>
        <PopyImage
          mood="content"
          size={THUMB}
          style={{ position: 'absolute', top: 0, left: RAIL_BORDER + ratio * inner - THUMB / 2 }}
        />
      </View>
    </GestureDetector>
  );
}
