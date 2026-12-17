import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { jokersLabel, type StreakBadge, type StreakBox as Box } from '@/lib/streak';
import { Button } from '../actions/Button';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { QuizBite } from '../quiz/QuizBite';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, resizedTextStyle } from '../type';
import { StreakBox } from './StreakBox';

export type StreakCardProps = {
  /** « 4 jours de série », « Ta première boîte ». */
  title: string;
  message: string;
  box: Box;
  capsules: boolean;
  /** Les jokers en réserve ; `null` tant qu'aucun n'a pu être gagné. */
  jokers: number | null;
  /** « Ma série », à qui en a une. */
  onOpen?: () => void;
  /** « Garder mon compte ». */
  action?: { label: string; onPress: () => void };
};

/**
 * La série en tête de l'onglet Quiz (chantier 59, §4.1) : où l'on en est, la boîte,
 * et ce qu'il reste à faire aujourd'hui. Toute la carte ouvre « Ma série ».
 */
export function StreakCard({
  title,
  message,
  box,
  capsules,
  jokers,
  onOpen,
  action,
}: StreakCardProps) {
  const fontScale = useFontScale();
  const stacked = reachesWrapScale(fontScale);
  const { pressed, onPressIn, onPressOut } = usePress();
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.01 * pressed.value }] }));
  const heading = resizedTextStyle('title-2', fontScale, 24, 28);
  const spoken = [title, message, jokers === null ? null : jokersLabel(jokers), box.label]
    .filter(Boolean)
    .map((part) => String(part).replace(/[.!\s]+$/, ''))
    .join('. ');

  const body = (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: stacked ? 'column' : 'row',
          alignItems: 'flex-start',
          gap: stacked ? 8 : 12,
        }}
      >
        <View style={stacked ? { alignSelf: 'stretch', gap: 3 } : { flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Text
              variant="title-2"
              accessibilityRole={onOpen ? undefined : 'header'}
              style={[heading, { flexShrink: 1 }]}
            >
              {title}
            </Text>
            {onOpen ? <Icon name="caret-right" size={17} /> : null}
          </View>
          <Text variant="subhead" color="text-secondary">
            {message}
          </Text>
        </View>
        {jokers === null ? null : <Jokers count={jokers} />}
      </View>
      <StreakBox box={box} capsules={capsules} silent={Boolean(onOpen)} />
    </View>
  );

  return (
    <View style={{ gap: 14 }}>
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint="Ouvre ta série"
          onPress={onOpen}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
        >
          <Animated.View style={press}>{body}</Animated.View>
        </Pressable>
      ) : (
        body
      )}
      {action ? <Button block label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

/** Les jokers en réserve : « 1 joker », « Aucun joker ». */
export function Jokers({ count }: { count: number }) {
  const { colors } = useTheme();
  const color = count === 0 ? 'text-secondary' : 'text-primary';
  return (
    <View
      accessible
      accessibilityLabel={jokersLabel(count)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 30,
        paddingVertical: 4,
        paddingLeft: 9,
        paddingRight: 10,
        borderRadius: 999,
        backgroundColor: colors['bg-sunken'],
      }}
    >
      <Icon name="ticket" size={16} color={color} />
      {/* Un point de plus que le texte : arrondie au pixel d'Android, sa largeur suffisait à
          faire passer « joker » à la ligne, hors de la pastille. */}
      <Text variant="label-s" color={color} style={{ paddingRight: 1 }}>
        {jokersLabel(count).replace(' ', '\u00a0')}
      </Text>
    </View>
  );
}

/**
 * La pastille de Compose (chantier 59, §4.5) : « Jouer », les jours de la série, et
 * une coche quand la journée est gagnée. Elle ouvre les quiz.
 */
export function StreakPill({ badge, onPress }: { badge: StreakBadge; onPress: () => void }) {
  const { colors } = useTheme();
  const fontScale = useFontScale();
  const { pressed, onPressIn, onPressOut } = usePress();
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.04 * pressed.value }] }));
  const color = badge.done ? 'on-accent-soft' : 'text-primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge.label}
      accessibilityHint="Ouvre les quiz"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      <Animated.View
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 44,
            paddingLeft: 9,
            paddingRight: badge.done ? 12 : 15,
            borderRadius: 999,
            borderWidth: 1.5,
            borderColor: colors[badge.done ? 'accent-soft' : 'border-subtle'],
            backgroundColor: colors[badge.done ? 'accent-soft' : 'bg-sunken'],
          },
          press,
        ]}
      >
        <QuizBite step={1} size={26} />
        <Text
          variant="label-l"
          color={color}
          style={[
            resizedTextStyle('label-l', fontScale, 18, 22),
            { fontVariant: ['tabular-nums'] },
          ]}
        >
          {badge.text}
        </Text>
        {badge.done ? <Icon name="check" size={16} color={color} /> : null}
      </Animated.View>
    </Pressable>
  );
}

/** Après le quiz du jour, sans pseudo (D6) : ce qu'il faut pour que la série commence. */
export function StreakInvite() {
  const { colors } = useTheme();
  return (
    <View
      accessible
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'stretch',
        gap: 14,
        marginTop: 20,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: colors['bg-sunken'],
      }}
    >
      <QuizBite step={1} size={40} />
      <Text variant="body" color="text-secondary" style={{ flex: 1 }}>
        <Text variant="body-strong">Ta série peut commencer ici.</Text>
        {' Publie ton premier bento aujourd’hui, et ce quiz en devient le premier jour.'}
      </Text>
    </View>
  );
}

/** La série d'un profil (D8) : « 23 jours de série », et son record. */
export function StreakRow({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail: string | null;
  /** La sienne ouvre « Ma série ». */
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * pressed.value }] }));
  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 66,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
      }}
    >
      <QuizBite step={1} size={44} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="label-l">{title}</Text>
        {detail ? (
          <Text variant="subhead" color="text-secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      {onPress ? <Icon name="caret-right" size={18} color="text-secondary" /> : null}
    </View>
  );
  const label = detail ? `${title}. ${detail}` : title;
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Ouvre ta série"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      <Animated.View style={press}>{body}</Animated.View>
    </Pressable>
  );
}
