import { View } from 'react-native';
import type { QuizTint } from '@/lib/quiz';
import { gluedPrompt } from '@/lib/quiz-game';
import { IconButton } from '../actions/IconButton';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { textStyle } from '../type';
import { quizLook } from './quiz-look';

export type QuizAnswerRowProps = {
  prompt: string;
  emojis?: string | null;
  shelf: { label: string; icon: IconName; tint: QuizTint | null };
  good: string;
  /** Ce qu'on avait répondu, quand c'était faux. */
  wrong?: string | null;
  note?: string | null;
  /** Déjà signalée : le drapeau devient une coche. */
  reported: boolean;
  onReport: () => void;
};

/** Une question de « Les réponses » (chantier 58, §4), et son drapeau pour la signaler. */
export function QuizAnswerRow({
  prompt,
  emojis,
  shelf,
  good,
  wrong,
  note,
  reported,
  onReport,
}: QuizAnswerRowProps) {
  const { colors, palette, border, scheme } = useTheme();
  const look = quizLook(shelf.tint, scheme);
  const spoken = [
    `${shelf.label}. ${prompt}`,
    emojis,
    `La bonne réponse : ${good}`,
    wrong ? `Tu avais dit ${wrong}` : null,
    note,
  ];
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 14,
        borderBottomWidth: border.hairline,
        borderBottomColor: colors['border-subtle'],
      }}
    >
      <View
        accessible
        accessibilityLabel={spoken.filter(Boolean).join('. ')}
        style={{ flex: 1, flexDirection: 'row', gap: 12 }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: palette[look.tile],
          }}
        >
          <Icon name={shelf.icon} size={22} tint={palette['nori-900']} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="label-l">{gluedPrompt(prompt)}</Text>
          {emojis ? (
            <Text variant="body" fixed style={{ fontSize: 25, lineHeight: 34 }}>
              {emojis}
            </Text>
          ) : null}
          <Line icon="check-circle" tone="right" text={good} />
          {wrong ? <Line icon="x-circle" tone="wrong" text={`Tu avais dit ${wrong}`} /> : null}
          {note ? (
            <Text variant="subhead" color="text-secondary" style={{ marginTop: 2 }}>
              {note}
            </Text>
          ) : null}
        </View>
      </View>
      {reported ? (
        <View
          accessible
          accessibilityLabel="Question signalée, merci"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="check" size={22} color="text-secondary" />
        </View>
      ) : (
        <IconButton
          icon="flag"
          iconSize={22}
          color="text-secondary"
          label={`Signaler la question : ${prompt}`}
          onPress={onReport}
        />
      )}
    </View>
  );
}

function Line({ icon, tone, text }: { icon: IconName; tone: 'right' | 'wrong'; text: string }) {
  // La marque, au milieu de la première ligne, quelle que soit la taille du texte.
  const line = textStyle('subhead', useFontScale()).lineHeight;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <View style={{ height: line, justifyContent: 'center' }}>
        <Icon
          name={icon}
          weight="fill"
          size={16}
          color={tone === 'right' ? 'text-success' : 'text-danger'}
        />
      </View>
      <Text
        variant={tone === 'right' ? 'subhead-strong' : 'subhead'}
        color={tone === 'right' ? 'text-primary' : 'text-secondary'}
        style={{ flex: 1 }}
      >
        {text}
      </Text>
    </View>
  );
}
