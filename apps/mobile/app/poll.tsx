import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  EmptyState,
  Icon,
  List,
  PromptCard,
  RadioRow,
  Sheet,
  SheetFooter,
  Spinner,
  Text,
  useFontScale,
  useTheme,
} from '@/design';
import { reachesWrapScale, textStyle } from '@/design/type';
import { useWordFit } from '@/design/useWidest';
import { ToastHost } from '@/components/ToastHost';
import { pollToken, usePoll } from '@/components/poll/PollBanner';
import { keptEmail } from '@/lib/account';
import { percentLabel } from '@/lib/article-doc';
import { selectionFeedback, successFeedback, warningFeedback } from '@/lib/haptics';
import { LANDING_URL } from '@/lib/landing-url';
import {
  POLL_SHEET,
  POLL_TIMEOUT_MS,
  PollError,
  castPollVote,
  isPollLive,
  pollDeadlineLabel,
  pollQueryKey,
  pollRowAccessibilityLabel,
  pollRows,
  voteFailureMessage,
  votesLabel,
  type Poll,
  type PollRow,
} from '@/lib/poll';
import { withAbortTimeout } from '@/lib/abort-timeout';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';

/**
 * La feuille du sondage de la semaine (chantier 38, §5.2, D13) : une `Sheet`
 * du design dans une route transparente, comme le signalement, ouverte par
 * le bandeau de La table ou par un lien `/#thermometre` d'un article.
 *
 * - Avant de voter, un compte gardé a une ligne par réponse, en boutons
 *   radio : un tap vote (retour haptique de sélection, toast « Vote
 *   enregistré »).
 * - Après, une barre par réponse, pourcentage et nombre, la sienne cochée, le
 *   total ; « Changer ma réponse » repasse aux boutons, l'ancienne cochée, et
 *   un autre tap la remplace (« Vote modifié »).
 * - Un compte qui n'est pas gardé voit les réponses sans bouton, le total, et
 *   en pied « Garde ton compte pour voter » (D1) ; au retour du parcours du
 *   28, le sondage relu, la feuille repasse aux boutons.
 * - Clos pendant la lecture : « Ce sondage est terminé », les résultats si
 *   l'on a voté.
 */
export default function PollScreen() {
  const offlineInset = useOfflineInset();
  const fontScale = useFontScale();
  const viewerId = useSession((s) => s.user?.id ?? null);
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);
  const poll = usePoll();
  const { refetch } = poll;
  const data = poll.data;

  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte
  // (cf. `report.tsx`, le même filet d'une seconde).
  const [open, setOpen] = useState(true);
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const leave = () => {
    if (left.current || !alive.current) return;
    left.current = true;
    router.back();
  };
  useEffect(() => {
    if (open) return;
    const fallback = setTimeout(leave, 1000);
    return () => clearTimeout(fallback);
    // `leave` ne lit que des refs : seule la fermeture compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Relu à l'ouverture, et au retour de « Garder mon compte ».
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const now = Date.now();
  const live = isPollLive(data, now);

  const vote = async (optionId: string) => {
    if (!data || busy) return;
    if (data.myVote === optionId) {
      setChanging(false);
      return;
    }
    selectionFeedback();
    setBusy(optionId);
    const changed = data.myVote !== null;
    try {
      const token = await pollToken();
      if (!token) throw new PollError(0);
      const next = await withAbortTimeout(
        (signal) => castPollVote(fetch, LANDING_URL, token, { pollId: data.id, optionId }, signal),
        POLL_TIMEOUT_MS,
      );
      queryClient.setQueryData<Poll | null>(pollQueryKey(viewerId), next);
      setChanging(false);
      successFeedback();
      showToast(changed ? POLL_SHEET.changed : POLL_SHEET.saved, { variant: 'success' });
    } catch (e) {
      warningFeedback();
      if (!(e instanceof PollError) || e.code !== 'closed') console.warn('[sondage] vote', e);
      showToast(voteFailureMessage(e), { variant: 'danger' });
      if (e instanceof PollError && e.code === 'closed') void refetch();
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const deadline = data ? pollDeadlineLabel(data.endsAt, now) : '';
  const eyebrow = data
    ? [data.weekTag, live ? deadline : POLL_SHEET.closed].filter(Boolean).join(' · ')
    : undefined;
  const rows = data ? pollRows(data) : null;
  const voting = Boolean(data && live && kept && (!data.myVote || changing));

  // « Garde ton compte pour voter » : collé en bas de la feuille ; dès 130 %,
  // dans le contenu qui défile, sous les réponses, sans quoi il prenait toute
  // la feuille au SE à 200 % et cachait le sondage (lot 3, D21).
  const keepPrompt =
    data && live && !kept ? (
      <PromptCard
        mood="intello"
        text={`${POLL_SHEET.keepTitle}. ${POLL_SHEET.keepHelp}`}
        action={POLL_SHEET.keepAction}
        onAction={() => router.push('/account/keep')}
      />
    ) : null;
  const keepInline = reachesWrapScale(fontScale);

  const footer =
    keepPrompt && !keepInline ? (
      <SheetFooter>{keepPrompt}</SheetFooter>
    ) : data && live && kept && data.myVote && !changing ? (
      <SheetFooter>
        <Button
          block
          variant="secondary"
          label={POLL_SHEET.change}
          onPress={() => {
            selectionFeedback();
            setChanging(true);
          }}
        />
      </SheetFooter>
    ) : undefined;

  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        onHidden={leave}
        inScreen
        height="large"
        eyebrow={eyebrow}
        title={POLL_SHEET.title}
        footer={footer}
      >
        <ScrollView contentContainerStyle={{ paddingBottom: 24, gap: 16 }}>
          {data ? (
            <>
              <Question text={data.question} />
              {voting ? (
                <View accessibilityRole="radiogroup">
                  <List>
                    {data.options.map((option) => (
                      <RadioRow
                        key={option.id}
                        label={option.label}
                        checked={busy ? busy === option.id : data.myVote === option.id}
                        onPress={() => void vote(option.id)}
                      />
                    ))}
                  </List>
                </View>
              ) : rows ? (
                <Results rows={rows} />
              ) : (
                <Choices labels={data.options.map((option) => option.label)} />
              )}
              <Text variant="footnote" color="text-secondary">
                {votesLabel(data.total)}
              </Text>
              {keepInline ? keepPrompt : null}
            </>
          ) : poll.isPending ? (
            <View style={{ paddingVertical: 32, alignItems: 'center' }}>
              <Spinner />
            </View>
          ) : poll.isError ? (
            <EmptyState
              mood="gene"
              title="Oups, ça coince"
              message={POLL_SHEET.unavailable}
              action={POLL_SHEET.retry}
              actionVariant="secondary"
              onAction={() => void refetch()}
            />
          ) : (
            <EmptyState title="Pas de sondage cette semaine" message="Reviens bientôt." />
          )}
        </ScrollView>
      </Sheet>
      {/* Les toasts du vote : une route transparente couvre l'hôte de la racine sur iOS. */}
      <ToastHost scope="modal" />
    </View>
  );
}

/** La question en titre, réduite juste assez pour garder son plus long mot entier (D29 du 36). */
function Question({ text }: { text: string }) {
  const [width, setWidth] = useState(0);
  const fit = useWordFit([text], 'title-3', width);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {fit.probe}
      <Text variant="title-3" accessibilityRole="header" style={fit.style}>
        {text}
      </Text>
    </View>
  );
}

/** Les réponses sans bouton : un compte pas gardé, ou un sondage clos sans vote. */
function Choices({ labels }: { labels: string[] }) {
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
 */
function Results({ rows }: { rows: PollRow[] }) {
  const { colors } = useTheme();
  const fontScale = useFontScale();
  const mark = Math.max(22, Math.ceil(textStyle('label-s', fontScale).lineHeight + 6));
  return (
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
  );
}
