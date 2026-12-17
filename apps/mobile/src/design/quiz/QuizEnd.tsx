import type { ReactNode, Ref } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { QuizTint } from '@/lib/quiz';
import { Button } from '../actions/Button';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { PopShadow } from '../PopShadow';
import { ScrollView } from '../structure/scroll';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { resizedTextStyle } from '../type';
import { QuizBite } from './QuizBite';
import { quizLook } from './quiz-look';

/** `loading` : ce qui vient ensuite se décide encore. */
export type SceneAction = { label: string; onPress: () => void; loading?: boolean };

export type QuizSceneProps = {
  picture: ReactNode;
  title: string;
  message?: string;
  children?: ReactNode;
  action: SceneAction;
  secondary?: SceneAction;
  titleRef?: Ref<View>;
};

/**
 * Un écran de passage d'une partie (chantier 58, §4) : les ratées à rattraper, et
 * la fin. Tout au milieu, les boutons en bas ; en texte agrandi, il défile.
 */
export function QuizScene({
  picture,
  title,
  message,
  children,
  action,
  secondary,
  titleRef,
}: QuizSceneProps) {
  return (
    <>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 20,
          paddingHorizontal: 24,
        }}
      >
        {picture}
        <View
          ref={titleRef}
          accessible
          accessibilityRole="header"
          accessibilityLabel={title}
          style={{ marginTop: 20 }}
        >
          <Text variant="title-1" style={{ textAlign: 'center' }}>
            {title}
          </Text>
        </View>
        {message ? (
          <Text
            variant="body-l"
            color="text-secondary"
            style={{ marginTop: 8, textAlign: 'center' }}
          >
            {message}
          </Text>
        ) : null}
        {children}
      </ScrollView>
      <SceneActions action={action} secondary={secondary} />
    </>
  );
}

/** Les boutons d'un écran de passage, en bas : ce qui vient ensuite, et l'autre choix. */
export function SceneActions({
  action,
  secondary,
}: {
  action: SceneAction;
  secondary?: SceneAction;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: 8,
        paddingHorizontal: 16,
        paddingBottom: Math.max(insets.bottom, 12) + (secondary ? 0 : 12),
        gap: 4,
      }}
    >
      <Button block label={action.label} loading={action.loading} onPress={action.onPress} />
      {secondary ? (
        <Button
          variant="tertiary"
          size="md"
          label={secondary.label}
          onPress={secondary.onPress}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
    </View>
  );
}

/** La tuile penchée d'un écran de passage : l'icône d'un rayon, ou la bouchée d'une étape. */
export function QuizTile({
  tint,
  icon,
  step,
}: {
  tint: QuizTint | null;
  icon?: IconName;
  step?: number;
}) {
  const { colors, palette, border, scheme } = useTheme();
  const side = step === undefined ? 92 : 124;
  const radius = step === undefined ? 26 : 34;
  return (
    <PopShadow
      level="pop-lg"
      radius={radius}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ transform: [{ rotate: '-5deg' }] }}
    >
      <View
        style={{
          width: side,
          height: side,
          borderRadius: radius,
          borderWidth: border.ink,
          borderColor: colors.ink,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette[quizLook(tint, scheme).tile],
        }}
      >
        {step === undefined ? (
          <Icon name={icon ?? 'seal-question'} size={42} tint={palette['nori-900']} />
        ) : (
          <QuizBite step={step} size={64} />
        )}
      </View>
    </PopShadow>
  );
}

/** Le score : « 7 sur 8 », une case par question, et ce qu'il en dit. */
export function QuizScore({
  score,
  total,
  cases,
  line,
}: {
  score: number;
  total: number;
  /** Du premier coup, ou rattrapée. */
  cases: readonly boolean[];
  line: string;
}) {
  const { palette } = useTheme();
  const fontScale = useFontScale();
  // La police d'affiche est rendue plus petite que la taille demandée, cf. `type.ts`.
  const display = resizedTextStyle('display-xl', fontScale, 72, 80);
  return (
    <View
      accessible
      accessibilityLabel={`${score} sur ${total}. ${line}`}
      style={{ alignItems: 'center', marginTop: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text variant="display-xl" style={[display, { letterSpacing: 0 }]}>
          {String(score)}
        </Text>
        <Text
          variant="title-2"
          color="text-secondary"
          style={resizedTextStyle('title-2', fontScale, 24, 30)}
        >
          {`sur ${total}`}
        </Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 6,
          marginTop: 10,
        }}
      >
        {cases.map((right, index) => (
          <View
            key={index}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette[right ? 'wasabi-300' : 'yolk-300'],
            }}
          >
            <Icon
              name={right ? 'check' : 'arrow-counter-clockwise'}
              size={18}
              tint={palette['nori-900']}
            />
          </View>
        ))}
      </View>
      <Text variant="body" color="text-secondary" style={{ marginTop: 12, textAlign: 'center' }}>
        {line}
      </Text>
    </View>
  );
}
