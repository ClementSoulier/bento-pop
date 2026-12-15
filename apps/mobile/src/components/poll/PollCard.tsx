import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button, PopShadow, Text, ThemeProvider, useTheme } from '@/design';
import { LIGHT_GROUND } from '@/design/structure/column';
import { radioA11y } from '@/lib/a11y-states';
import { keptEmail } from '@/lib/account';
import { POLL_BANNER, POLL_SHEET, isPollLive, pollRows, votesLabel } from '@/lib/poll';
import { useIsOffline } from '@/lib/use-is-offline';
import { useSession } from '@/state/session';
import { PollChoices, PollResults } from './PollAnswers';
import { useLivePoll, usePollVote } from './use-poll';

/**
 * Le sondage de la semaine en carte, dans la seconde colonne de La table (chantier
 * 51, planche 1) : le bandeau et sa feuille d'un seul tenant. On y vote d'un clic,
 * on y lit les résultats, et un compte pas gardé y est invité à l'être. Les mêmes
 * règles que le bandeau : rien hors connexion, après sa fin, ni en panne.
 *
 * Jaune pâle dans les deux thèmes, donc tout ce qu'elle contient en clair ; son
 * ombre est celle de la page (chantier 55, D3).
 */
export function PollCard() {
  const { colors, palette, radius, border } = useTheme();
  const { poll, now } = useLivePoll();
  const offline = useIsOffline();
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const data = poll.data;
  const { vote, busy, changing, change } = usePollVote(data, poll.refetch);
  if (offline || !isPollLive(data, now)) return null;
  const voted = data.myVote !== null && !changing;
  const rows = pollRows(data);

  return (
    <PopShadow level="pop-sm" radius={radius.lg}>
      <ThemeProvider scheme="light">
        <View
          {...LIGHT_GROUND}
          style={{
            gap: 12,
            padding: 18,
            borderRadius: radius.lg,
            borderWidth: border.ink,
            borderColor: colors.ink,
            backgroundColor: palette['yolk-100'],
          }}
        >
          <View style={{ gap: 4 }}>
            <Text variant="eyebrow" color="text-secondary">
              {POLL_BANNER.eyebrow}
            </Text>
            <Text variant="title-3" accessibilityRole="header">
              {data.question}
            </Text>
          </View>
          {kept && !voted ? (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={data.question}
              style={{ gap: 8 }}
            >
              {data.options.map((option) => (
                <Answer
                  key={option.id}
                  label={option.label}
                  checked={(busy ?? data.myVote) === option.id}
                  onPress={() => void vote(option.id)}
                />
              ))}
            </View>
          ) : rows ? (
            <PollResults rows={rows} />
          ) : (
            <PollChoices labels={data.options.map((option) => option.label)} />
          )}
          {kept ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text variant="footnote" color="text-secondary">
                {votesLabel(data.total)}
              </Text>
              {voted ? (
                <Button label={POLL_SHEET.change} variant="secondary" size="sm" onPress={change} />
              ) : null}
            </View>
          ) : (
            <>
              <Text variant="footnote" color="text-secondary">
                {POLL_SHEET.keepTitle}. {POLL_SHEET.keepHelp}
              </Text>
              <Button
                label={POLL_SHEET.keepAction}
                variant="secondary"
                size="sm"
                onPress={() => router.push('/account/keep')}
              />
            </>
          )}
        </View>
      </ThemeProvider>
    </PopShadow>
  );
}

/** Une réponse : un clic vote. */
function Answer({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  const { colors, radius, border } = useTheme();
  const [over, setOver] = useState(false);
  const a11y = radioA11y(checked, Platform.OS);
  return (
    <Pressable
      accessibilityRole={a11y.role}
      accessibilityState={a11y.state}
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: radius.md,
        borderWidth: checked ? border.ink : border.control,
        borderColor: checked || over ? colors.ink : colors['border-strong'],
        backgroundColor: checked ? colors.accent : colors['bg-surface'],
      }}
    >
      <Text variant="subhead-strong">{label}</Text>
    </Pressable>
  );
}
