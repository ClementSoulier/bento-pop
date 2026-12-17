import { useEffect, useRef, type Ref } from 'react';
import {
  Pressable,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type TextStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { QuizTint } from '@/lib/quiz';
import {
  answerLabel,
  answerLayout,
  balancedAnswer,
  emojiCount,
  gluedPrompt,
} from '@/lib/quiz-game';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Spinner } from '../overlays/Spinner';
import { PopShadow } from '../PopShadow';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { type as TYPE } from '../tokens';
import { breakableWords, displayFit, reachesWrapScale, resizedTextStyle } from '../type';
import { timingConfig, useMotion } from '../useMotion';
import { useWidest, useWordFit } from '../useWidest';
import { QuizGround } from './QuizGround';
import { quizLook } from './quiz-look';

const PADDING = 9;
const GAP = 8;
/** La marge intérieure de la case de la question, et celle d'une réponse. */
const INSIDE = 16;
const ANSWER_INSIDE = 12;
/** La taille des réponses, et celle des plus longues. */
const ANSWER = { size: 19, line: 23 };
const ANSWER_SMALL = { size: 17, line: 21 };
/** Le contour d'une réponse touchée, juste ou fausse. */
const CHOSEN = 2.5;
/** Sous cette hauteur (l'iPhone SE), le bento se resserre. */
const COMPACT_HEIGHT = 700;
/** Au-delà, la question passe à la taille en dessous : cinq lignes de trop sinon. */
const LONG_PROMPT = 90;

export type QuizBentoProps = {
  prompt: string;
  emojis?: string | null;
  /** Le rayon de la question : son étiquette et sa couleur. */
  shelf: { label: string; icon: IconName; tint: QuizTint | null };
  choices: readonly string[];
  /** La réponse touchée. Plus rien ne se touche ensuite. */
  picked?: string | null;
  /** La bonne réponse, une fois le verdict arrivé. */
  good?: string | null;
  /** La réponse touchée tarde à être corrigée. */
  waiting?: boolean;
  /** La largeur du bento, en points. */
  width: number;
  onAnswer: (answer: string) => void;
  /** Le verdict arrivé, où se trouve la bonne réponse dans le bento, de haut en bas. */
  onGoodPlace?: (place: { top: number; bottom: number }) => void;
  questionRef?: Ref<View>;
};

/**
 * Une question, en bento (chantier 58, §4) : elle tient la grande case, à la couleur
 * de son rayon, et ses quatre réponses les petites. Une réponse trop longue, ou un
 * texte agrandi, et les quatre passent en liste : à deux par rangée, un mot s'y
 * couperait.
 *
 * Le juste et le faux se disent par une coche, une croix et un mot du lecteur
 * d'écran, jamais par la seule couleur.
 */
export function QuizBento({
  prompt,
  emojis,
  shelf,
  choices,
  picked = null,
  good = null,
  waiting = false,
  width,
  onAnswer,
  onGoodPlace,
  questionRef,
}: QuizBentoProps) {
  const { colors, border, radius } = useTheme();
  const fontScale = useFontScale();
  const large = reachesWrapScale(fontScale);
  const compact = useWindowDimensions().height < COMPACT_HEIGHT;
  const layout = answerLayout(choices);
  const list = large || layout === 'list';
  const inner = width - 2 * (PADDING + border.ink);
  const cell = list ? inner : (inner - GAP) / 2;

  const rows: string[][] = list
    ? choices.map((choice) => [choice])
    : [choices.slice(0, 2), choices.slice(2)];
  const places = useRef<{ y: number; height: number }[]>([]);
  const goodRow = good === null ? -1 : rows.findIndex((row) => row.includes(good));
  const told = useRef('');
  const report = () => {
    const place = places.current[goodRow];
    const key = place ? `${place.y}:${place.height}` : '';
    if (!place || told.current === key) return;
    told.current = key;
    onGoodPlace?.({ top: place.y, bottom: place.y + place.height });
  };
  useEffect(report);

  // Les quatre gardent la même taille, celle que permet leur mot le plus long. En
  // liste, la marque se pose à droite, dans une place toujours gardée.
  const beside = list ? 40 : ANSWER_INSIDE;
  const room = cell - 2 * beside;
  const words = breakableWords(...choices);
  const { probe, widths } = useWidest([...choices, ...words], 'title-3');
  const asked = layout === 'grid' ? ANSWER : ANSWER_SMALL;
  const drawn = asked.size / TYPE['title-3'].fontSize;
  const widest = drawn * Math.max(0, ...words.map((word) => widths.get(word) ?? 0));
  const fit = displayFit(room, widest);
  const resized = resizedTextStyle('title-3', fontScale, asked.size, asked.line);
  const textStyle = { fontSize: resized.fontSize * fit, lineHeight: resized.lineHeight * fit };
  const lines = (choice: string) =>
    balancedAnswer(choice, (widths.get(choice) ?? 0) * drawn * fit, room);

  const stateOf = (choice: string): AnswerState => {
    if (good !== null) {
      if (choice === good) return 'right';
      return choice === picked ? 'wrong' : 'off';
    }
    return choice === picked ? 'sent' : 'idle';
  };

  return (
    <PopShadow level="pop-lg" radius={radius.xl}>
      <View
        style={{
          padding: PADDING,
          gap: GAP,
          borderRadius: radius.xl,
          borderWidth: border.ink,
          borderColor: colors['plate-outline'],
          backgroundColor: colors['bg-plate'],
        }}
      >
        <QuestionTile
          prompt={prompt}
          emojis={emojis ?? null}
          shelf={shelf}
          width={inner}
          // Une liste prend plus de hauteur que deux rangées : la question la lui rend.
          minHeight={large ? 0 : (compact ? 216 : 254) - (list ? 34 : 0)}
          questionRef={questionRef}
        />
        {probe}
        {rows.map((row, index) => (
          <View
            key={index}
            onLayout={(event: LayoutChangeEvent) => {
              const { y, height } = event.nativeEvent.layout;
              places.current[index] = { y, height };
              if (index === goodRow) report();
            }}
            style={{ flexDirection: 'row', gap: GAP }}
          >
            {row.map((choice) => (
              <AnswerTile
                key={choice}
                answer={choice}
                index={choices.indexOf(choice)}
                total={choices.length}
                state={stateOf(choice)}
                waiting={waiting}
                list={list}
                lines={lines(choice)}
                textStyle={textStyle}
                minHeight={list ? 56 : compact ? 88 : 104}
                beside={beside}
                disabled={picked !== null || good !== null}
                onPress={() => onAnswer(choice)}
              />
            ))}
          </View>
        ))}
      </View>
    </PopShadow>
  );
}

function QuestionTile({
  prompt,
  emojis,
  shelf,
  width,
  minHeight,
  questionRef,
}: {
  prompt: string;
  emojis: string | null;
  shelf: QuizBentoProps['shelf'];
  width: number;
  minHeight: number;
  questionRef?: Ref<View>;
}) {
  const { palette, radius, scheme } = useTheme();
  const look = quizLook(shelf.tint, scheme);
  const fontScale = useFontScale();
  const room = width - 2 * INSIDE;
  const small = emojis !== null || prompt.length > LONG_PROMPT;
  const variant = small ? 'title-2' : 'title-1';
  const fit = useWordFit([prompt], variant, room);
  return (
    <View
      style={{
        minHeight,
        padding: INSIDE,
        gap: 12,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: palette[look.ground],
      }}
    >
      <QuizGround look={look} step={16} />
      {fit.probe}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingVertical: 4,
          paddingHorizontal: 9,
          borderRadius: 8,
          backgroundColor: shelf.tint ? palette['nori-900'] : palette['yolk-300'],
        }}
      >
        <Icon
          name={shelf.icon}
          size={14}
          tint={shelf.tint ? palette[look.ground] : palette['nori-900']}
        />
        <Text
          variant="eyebrow"
          style={{ color: shelf.tint ? palette[look.ground] : palette['nori-900'] }}
        >
          {shelf.label}
        </Text>
      </View>
      {emojis ? <Emojis emojis={emojis} width={room} /> : null}
      {/* Lue d'un trait, son rayon d'abord ; les emojis à part, par leur nom. */}
      <View
        ref={questionRef}
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${shelf.label}. ${prompt}`}
        style={{ flexGrow: emojis ? 0 : 1, justifyContent: 'flex-end' }}
      >
        <Text
          variant={variant}
          style={[
            { color: palette[look.ink] },
            small ? null : resizedTextStyle(variant, fontScale, 28, 33),
            fit.style,
          ]}
        >
          {gluedPrompt(prompt)}
        </Text>
      </View>
    </View>
  );
}

/** Les emojis d'une question, au plus grand sans aller à la ligne. */
function Emojis({ emojis, width }: { emojis: string; width: number }) {
  // Un emoji d'Android est large d'un quart de plus que sa taille.
  const size = Math.min(68, Math.floor(width / (Math.max(1, emojiCount(emojis)) * 1.32)));
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text
        variant="body"
        fixed
        style={{
          fontSize: size,
          lineHeight: Math.round(size * 1.25),
          letterSpacing: Math.round(size * 0.06),
          textAlign: 'center',
        }}
      >
        {emojis}
      </Text>
    </View>
  );
}

type AnswerState = 'idle' | 'sent' | 'right' | 'wrong' | 'off';

function AnswerTile({
  answer,
  lines,
  index,
  total,
  state,
  waiting,
  list,
  textStyle,
  minHeight,
  beside,
  disabled,
  onPress,
}: {
  answer: string;
  /** La réponse telle qu'elle s'écrit, coupée là où ses lignes se valent. */
  lines: string;
  index: number;
  total: number;
  state: AnswerState;
  waiting: boolean;
  list: boolean;
  textStyle: TextStyle;
  minHeight: number;
  /** La marge de chaque côté du texte. */
  beside: number;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, palette, border, scheme } = useTheme();
  const motion = useMotion();
  const { pressed, onPressIn, onPressOut } = usePress();

  // La bonne réponse fait un bond ; rien ne bouge quand le mouvement est réduit.
  const bump = useSharedValue(0);
  const right = state === 'right';
  useEffect(() => {
    if (!right || motion.reduced) return;
    bump.value = withSequence(
      withTiming(1, timingConfig(motion.move('fast'))),
      withTiming(0, timingConfig(motion.move('slow', 'pop'))),
    );
  }, [right, motion, bump]);
  const scale = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.03 * pressed.value + 0.05 * bump.value }],
  }));

  const look = {
    idle: {
      ground: scheme === 'dark' ? palette['neutral-800'] : palette['neutral-0'],
      ink: colors['text-primary'],
      line: colors['border-default'],
    },
    sent: { ground: palette['yolk-200'], ink: palette['nori-900'], line: colors.ink },
    right: { ground: palette['wasabi-300'], ink: palette['nori-900'], line: colors.ink },
    wrong: {
      ground: colors['danger-soft'],
      ink: colors['on-danger-soft'],
      line: colors.danger,
    },
  }[state === 'off' ? 'idle' : state];

  const mark = right ? (
    <Icon name="check-circle" weight="fill" size={20} tint={look.ink} />
  ) : state === 'wrong' ? (
    <Icon name="x-circle" weight="fill" size={20} tint={look.ink} />
  ) : state === 'sent' && waiting ? (
    <Spinner size={18} tint={look.ink} />
  ) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={answerLabel(answer, index, total, state)}
      accessibilityState={{ disabled, selected: state === 'sent' || undefined }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ flex: 1 }}
    >
      <Animated.View
        style={[
          {
            flexGrow: 1,
            minHeight,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            paddingVertical: list ? 10 : 8,
            paddingHorizontal: beside,
            borderRadius: 18,
            backgroundColor: look.ground,
            opacity: state === 'off' ? 0.45 : 1,
          },
          scale,
        ]}
      >
        {/* Le contour, par-dessus : plus épais, il ne pousse rien. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: 18,
            borderWidth: state === 'idle' || state === 'off' ? border.control : CHOSEN,
            borderColor: look.line,
          }}
        />
        <Text
          variant="title-3"
          style={[
            textStyle,
            {
              textAlign: 'center',
              color: look.ink,
              textDecorationLine: state === 'wrong' ? 'line-through' : 'none',
            },
          ]}
        >
          {lines}
        </Text>
        {mark && list ? (
          <View
            style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' }}
          >
            {mark}
          </View>
        ) : (
          mark
        )}
      </Animated.View>
    </Pressable>
  );
}
