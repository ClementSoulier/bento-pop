import { View } from 'react-native';
import { Icon, Text, THEMES, ThemeProvider, useFontScale, useTheme } from '@/design';
import { textStyle } from '@/design/type';
import { percentLabel } from '@/lib/article-doc';
import { pollRowAccessibilityLabel, votesLabel, type PollRow } from '@/lib/poll';

/** Les réponses sans bouton : un compte pas gardé, ou un sondage clos sans vote. */
export function PollChoices({ labels }: { labels: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {labels.map((label, i) => (
        <View
          key={i}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: colors['border-subtle'],
            backgroundColor: colors['bg-surface'],
          }}
        >
          <Text variant="subhead-strong">{label}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Les résultats après le vote, au vocabulaire du sondage d'un article (36) :
 * une barre jaune par réponse, la réponse en tête en rouge, la sienne cochée.
 * Les lignes restent claires en thème sombre : le texte passe sur la barre, où
 * un texte crème ne se lirait pas (chantier 55, D7).
 */
export function PollResults({ rows }: { rows: PollRow[] }) {
  const { colors } = THEMES.light;
  const fontScale = useFontScale();
  const mark = Math.max(22, Math.ceil(textStyle('label-s', fontScale).lineHeight + 6));
  return (
    <ThemeProvider scheme="light">
      <View style={{ gap: 8 }}>
        {rows.map((row) => (
          <View
            key={row.id}
            accessible
            accessibilityLabel={pollRowAccessibilityLabel(row)}
            style={{
              borderRadius: 12,
              borderWidth: 2,
              borderColor: colors.ink,
              overflow: 'hidden',
              backgroundColor: colors['bg-surface'],
            }}
          >
            <View
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${row.percent}%`,
                backgroundColor: row.leading ? colors.like : colors.accent,
              }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              {row.mine ? (
                <View
                  style={{
                    width: mark,
                    height: mark,
                    borderRadius: mark / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.ink,
                  }}
                >
                  <Icon name="check" size={14} tint={colors['text-on-inverse']} />
                </View>
              ) : null}
              <Text variant="subhead-strong" style={{ flex: 1 }}>
                {row.label}
              </Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="label-m" style={{ fontVariant: ['tabular-nums'] }}>
                  {percentLabel(row.percent)}
                </Text>
                <Text variant="caption" color="text-secondary">
                  {votesLabel(row.votes)}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </ThemeProvider>
  );
}
