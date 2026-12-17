import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Popy,
  QuizScene,
  QuizScore,
  QuizTile,
  Screen,
  StreakInvite,
  TopBar,
  readFrom,
} from '@/design';
import { StreakEnd } from '@/components/streak/StreakEnd';
import { noteStreakAchievements, openCompose } from '@/components/streak/streak-moments';
import { useStreak, useStreakGifts } from '@/components/streak/use-streak';
import { offerNotifications } from '@/lib/push-runtime';
import { homeThemes, type QuizTheme } from '@/lib/quiz';
import { quizRunKey, type QuizRunReply } from '@/lib/quiz-actions';
import { quizResult, shareMessage, stepEnd, type QuizRun } from '@/lib/quiz-game';
import { shareText } from '@/lib/share';
import { isStreakRun, playedToday, streakStory } from '@/lib/streak';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizHeat } from '@/state/quiz-heat';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { reviewQuizRun } from './open-quiz';
import { useQuizHome } from './use-quiz';
import { useQuizKeys } from './use-quiz-keys';

/** Au-delà, la fin du quiz n'attend plus de savoir si la série a avancé. */
const STREAK_WAIT_MS = 2_500;

const COPIED = 'Score copié. Tu peux le coller où tu veux.';

/**
 * La fin d'une partie, chantier 58 (§4) : le score du premier coup, ce qui vient
 * ensuite, et de quoi revoir les réponses. Le quiz du jour se partage (D11) ; une
 * étape ouvre la suivante.
 *
 * Quand la partie vient de gagner la journée, la suite passe par l'écran « Ta série »
 * (chantier 59, §4.2) ; sans pseudo, le quiz du jour invite à commencer la sienne (D6).
 */
export function QuizFinished({
  run,
  fresh,
  onClose,
}: {
  run: QuizRun;
  /** La partie vient de se finir sous ses yeux. */
  fresh: boolean;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  const { home } = useQuizHome();
  const themes = home?.open ? home.themes : [];
  const result = quizResult(run);
  const message = shareMessage(run);

  const titleRef = useRef<View>(null);
  useEffect(() => {
    const timer = setTimeout(() => readFrom(titleRef), 400);
    return () => clearTimeout(timer);
  }, []);

  const review = () => {
    // La partie est déjà là : les réponses s'ouvrent sans attendre.
    client.setQueryData<QuizRunReply>(quizRunKey(userId, run.id), { run });
    reviewQuizRun(run.id);
  };
  const share = async (text: string) => {
    const outcome = await shareText(text);
    if (outcome === 'copied') useToast.getState().show(COPIED, { variant: 'success' });
    if (outcome === 'unsupported') {
      useToast.getState().show('Le partage ne s’ouvre pas sur cet appareil.');
    }
  };

  const daily = run.kind === 'daily';
  const { reply, streak, isFetching } = useStreak();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), STREAK_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  const [showStreak, setShowStreak] = useState(false);
  // Les notifications se proposent au retour sur l'onglet (chantier 63). « Ta série » a sa
  // propre demande, et qui part composer l'aura à sa dernière case.
  const composing = useRef(false);
  const asks = useRef(false);
  asks.current = fresh && !showStreak;
  useEffect(
    () => () => {
      if (asks.current && !composing.current) void offerNotifications('quiz');
    },
    [],
  );
  const won = fresh && isStreakRun(reply, run.id);
  const gifts = useStreakGifts();
  const told = won && streak ? streakStory(streak, gifts).achievements.join() : '';
  useEffect(() => {
    if (told) noteStreakAchievements(told.split(','));
  }, [told]);
  // La base n'a pas encore dit si la journée est gagnée : le bouton ne change pas sous le doigt.
  const waiting =
    fresh && !won && !late && isFetching && (streak ? !playedToday(streak) : reply === null);
  const invited = fresh && daily && reply?.open === true && !reply.member;
  const theme = themes.find((t) => t.key === run.theme);
  const step = daily ? null : stepScene(run, theme, result.score, onClose);
  const onward = daily
    ? dailyOnward(themes, onClose)
    : (step?.action ?? { label: '', onPress: onClose });
  const action = won
    ? { label: 'Voir ma série', onPress: () => setShowStreak(true) }
    : invited
      ? {
          label: 'Composer mon bento',
          onPress: () => {
            composing.current = true;
            openCompose();
          },
        }
      : { ...onward, loading: waiting };
  useQuizKeys({
    active: !showStreak && !waiting,
    onAnswer: () => undefined,
    onNext: action.onPress,
  });

  if (showStreak && streak) {
    return <StreakEnd streak={streak} onward={onward} onClose={onClose} />;
  }

  return (
    <Screen column="feed">
      <TopBar transparent onClose={onClose} closeLabel="Quitter le quiz" />
      <QuizScene
        picture={
          daily ? (
            <Popy mood="content" size={132} wiggle />
          ) : (
            <QuizTile tint={theme?.tint ?? null} step={run.step ?? 1} />
          )
        }
        title={result.title}
        titleRef={titleRef}
        action={action}
        secondary={step ? step.secondary : { label: 'Revoir les réponses', onPress: review }}
      >
        <QuizScore
          score={result.score}
          total={result.total}
          cases={result.cases}
          line={step?.message || result.line}
        />
        <View style={{ marginTop: 20 }}>
          {message ? (
            <Button
              variant="secondary"
              size="md"
              icon="share-fat"
              label="Partager mon score"
              onPress={() => void share(message)}
            />
          ) : (
            <Button
              variant="secondary"
              size="md"
              icon="list-checks"
              label="Revoir les réponses"
              onPress={review}
            />
          )}
        </View>
        {invited ? <StreakInvite /> : null}
      </QuizScene>
    </Screen>
  );
}

/** Après le quiz du jour : le thème qu'on joue, ou le premier. */
function dailyOnward(themes: readonly QuizTheme[], onClose: () => void) {
  const theme = homeThemes(themes)[0];
  if (!theme) return { label: 'Revenir aux quiz', onPress: onClose };
  return {
    label: `Continuer avec ${theme.label}`,
    onPress: () => router.replace({ pathname: '/quiz/theme/[key]', params: { key: theme.key } }),
  };
}

/** Après une étape : celle qu'elle ouvre, ou le jour de la suite, et le retour au thème. */
function stepScene(run: QuizRun, theme: QuizTheme | undefined, score: number, onClose: () => void) {
  const back = {
    label: 'Retour au thème',
    onPress: () => {
      if (router.canGoBack()) onClose();
      else if (run.theme) {
        router.replace({ pathname: '/quiz/theme/[key]', params: { key: run.theme } });
      } else router.replace(TAB_HREFS.quiz);
    },
  };
  const { level, step, name } = run;
  if (!theme || !level || !step) return { message: '', action: back, secondary: undefined };
  const { message, next } = stepEnd(theme, { level, step, name }, score);
  if (!next) return { message, action: back, secondary: undefined };
  return {
    message,
    action: {
      label: next.label,
      onPress: () => {
        // Le thème s'ouvrira sur le piment qu'on vient de choisir.
        useQuizHeat.getState().choose(theme.key, next.level);
        router.setParams({
          theme: theme.key,
          level: String(next.level),
          step: String(next.step),
        });
      },
    },
    secondary: back,
  };
}
