import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { QuizTint } from '@/lib/quiz';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, resizedTextStyle } from '../type';
import { QuizGround } from './QuizGround';
import { quizLook, quizShare } from './quiz-look';

export type QuizThemeCardItem = {
  key: string;
  label: string;
  icon: IconName;
  /** Sa teinte, ou rien pour un angle, en noir. */
  tint: QuizTint | null;
  /** « 4 étapes finies sur 24 ». */
  progress: string;
  done: number;
  steps: number;
  /** Une étape vient de sortir (65-D14). */
  fresh: boolean;
};

const FRESH = 'Nouvelle étape';

const GAP = 10;

/**
 * Les thèmes des quiz (chantier 58, §4), deux par rangée, et un seul dès 130 % : à
 * côté d'un autre, son nom se couperait au milieu d'un mot. Les cartes d'une même
 * rangée ont la même hauteur.
 */
export function QuizThemeGrid({
  themes,
  width,
  onOpen,
}: {
  themes: readonly QuizThemeCardItem[];
  /** La largeur disponible, en points. */
  width: number;
  onOpen: (key: string) => void;
}) {
  const alone = reachesWrapScale(useFontScale());
  const cell = alone ? width : Math.floor((width - GAP) / 2);
  return (
    <View
      accessibilityRole="list"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, alignItems: 'stretch' }}
    >
      {themes.map((theme) => (
        <QuizThemeCard
          key={theme.key}
          theme={theme}
          width={cell}
          onPress={() => onOpen(theme.key)}
        />
      ))}
    </View>
  );
}

/** Un thème : son icône, son nom, où l'on en est, et la barre. Toute la carte l'ouvre. */
function QuizThemeCard({
  theme,
  width,
  onPress,
}: {
  theme: QuizThemeCardItem;
  width: number;
  onPress: () => void;
}) {
  const { palette, scheme } = useTheme();
  const look = quizLook(theme.tint, scheme);
  const fontScale = useFontScale();
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * pressed.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[theme.label, theme.fresh && FRESH.toLowerCase(), theme.progress]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ width }}
    >
      <Animated.View
        style={[
          {
            flexGrow: 1,
            minHeight: 126,
            padding: 13,
            borderRadius: 20,
            backgroundColor: palette[look.ground],
          },
          scale,
        ]}
      >
        <QuizGround look={look} radius={20} />
        {/* Sur une carte étroite ou en texte agrandi, la puce passe sous l'icône. */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            marginRight: -3,
          }}
        >
          <Icon name={theme.icon} size={26} tint={palette[look.icon]} />
          {theme.fresh ? (
            <View
              style={{
                marginLeft: 'auto',
                paddingVertical: 4,
                paddingHorizontal: 8,
                borderRadius: 999,
                backgroundColor: palette[look.fill],
              }}
            >
              <Text
                variant="tab-label"
                weight={600}
                style={[
                  resizedTextStyle('tab-label', fontScale, 12, 16),
                  { color: palette[look.onFill] },
                ]}
              >
                {FRESH}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 10 }}>
          <Text variant="label-l" style={{ color: palette[look.ink] }}>
            {theme.label}
          </Text>
          <Text
            variant="label-s"
            weight={500}
            style={{ color: palette[look.soft], fontVariant: ['tabular-nums'] }}
          >
            {theme.progress}
          </Text>
          <View
            style={{
              height: 8,
              marginTop: 8,
              borderRadius: 4,
              overflow: 'hidden',
              backgroundColor: look.track,
            }}
          >
            <View
              style={{
                width: `${quizShare(theme.done, theme.steps)}%`,
                height: '100%',
                borderRadius: 4,
                backgroundColor: palette[look.fill],
              }}
            />
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Le thème suivant, encore fermé : « Ouvre le jeudi 14 janvier. » Rien à toucher. */
export function QuizNextTheme({
  label,
  icon,
  message,
}: {
  label: string;
  icon: IconName;
  message: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}. ${message}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 13,
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: colors['border-strong'],
      }}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors['bg-sunken'],
        }}
      >
        <Icon name={icon} size={24} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="label-l">{label}</Text>
        <Text variant="subhead" color="text-secondary">
          {message}
        </Text>
      </View>
    </View>
  );
}
