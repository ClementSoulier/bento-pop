import { Pressable, View } from 'react-native';
import type { QuizTint } from '@/lib/quiz';
import { Button } from '../actions/Button';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text, useFontScale } from '../Text';
import { ThemeProvider, useTheme } from '../theme';
import { reachesWrapScale } from '../type';

export type QuizDayCardProps = {
  /** « Mercredi 16 décembre ». */
  date: string;
  message: string;
  /** Les rayons du jour, avant de commencer. */
  shelves?: readonly { key: string; icon: IconName; tint: QuizTint }[];
  /** Où l'on en est, une partie commencée. */
  progress?: { value: number; total: number };
  /** « Jouer », « Reprendre » ; rien une fois fini. */
  action?: { label: string; accessibilityLabel: string; onPress: () => void };
  /** « Fini : 7 sur 8 », qui rouvre la fin de la partie : ses réponses, et le partage. */
  result?: { label: string; onPress: () => void };
};

/**
 * Le quiz du jour, en tête de la page Quiz (chantier 58, §4) : la seule carte noire
 * de l'app, un grand « ? » en filigrane. Noire dans les deux thèmes, elle se lit
 * avec les couleurs du sombre.
 */
export function QuizDayCard(props: QuizDayCardProps) {
  const { palette, scheme } = useTheme();
  return (
    <ThemeProvider scheme="dark">
      <View
        style={{
          padding: 18,
          paddingBottom: 20,
          borderRadius: 24,
          overflow: 'hidden',
          backgroundColor: palette[scheme === 'dark' ? 'neutral-850' : 'nori-900'],
        }}
      >
        <Body {...props} />
      </View>
    </ThemeProvider>
  );
}

function Body({ date, message, shelves, progress, action, result }: QuizDayCardProps) {
  const { colors, palette } = useTheme();
  // Le « ? » reste dégagé, sauf en grands caractères, où la phrase prend la place.
  const maxWidth = reachesWrapScale(useFontScale()) ? undefined : 290;
  return (
    <>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', top: -44, right: 4, transform: [{ rotate: '9deg' }] }}
      >
        <Text
          variant="display-xl"
          fixed
          style={{
            fontSize: 216,
            lineHeight: 250,
            letterSpacing: 0,
            color: '#ffffff',
            opacity: 0.07,
          }}
        >
          ?
        </Text>
      </View>
      <Text variant="label-s" style={{ color: palette['yolk-300'] }}>
        {date}
      </Text>
      <Text
        variant="title-1"
        accessibilityRole="header"
        style={{ marginTop: 2, color: palette['neutral-0'] }}
      >
        Le quiz du jour
      </Text>
      {result ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${result.label}. ${message}`}
          accessibilityHint="Rouvre ton score et les réponses"
          onPress={result.onPress}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginTop: 14,
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderRadius: 16,
            backgroundColor: 'rgba(255,255,255,0.1)',
          }}
        >
          <Icon name="check-circle" weight="fill" size={24} tint={palette['wasabi-300']} />
          <View style={{ flex: 1 }}>
            <Text variant="label-l" style={{ color: palette['neutral-0'] }}>
              {result.label}
            </Text>
            <Text variant="subhead" style={{ color: palette['neutral-300'] }}>
              {message}
            </Text>
          </View>
          <Icon name="caret-right" size={18} tint={palette['neutral-300']} />
        </Pressable>
      ) : (
        <Text variant="subhead" style={{ marginTop: 4, maxWidth, color: palette['neutral-300'] }}>
          {message}
        </Text>
      )}
      {shelves ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 }}
        >
          {shelves.map((shelf) => (
            <View
              key={shelf.key}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette[`${shelf.tint}-300`],
              }}
            >
              <Icon name={shelf.icon} size={18} tint={palette['nori-900']} />
            </View>
          ))}
        </View>
      ) : null}
      {progress ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Questions répondues : ${progress.value} sur ${progress.total}`}
          accessibilityValue={{ min: 0, max: progress.total, now: progress.value }}
          style={{ flexDirection: 'row', gap: 5, marginTop: 16, paddingVertical: 1 }}
        >
          {Array.from({ length: progress.total }, (_, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                height: 10,
                borderRadius: 5,
                backgroundColor: index < progress.value ? colors.accent : 'rgba(255,255,255,0.14)',
              }}
            />
          ))}
        </View>
      ) : null}
      {action ? (
        <Button
          block
          label={action.label}
          accessibilityLabel={action.accessibilityLabel}
          onPress={action.onPress}
          style={{ marginTop: 18 }}
        />
      ) : null}
    </>
  );
}
