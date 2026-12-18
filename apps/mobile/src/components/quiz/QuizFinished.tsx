import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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
import { nextWork, workEnd, type QuizWorks } from '@/lib/quiz-works';
import { shareText } from '@/lib/share';
import { isStreakRun, playedToday, streakStory } from '@/lib/streak';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizHeat } from '@/state/quiz-heat';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { reviewQuizRun } from './open-quiz';
import { shelfOf } from './shelf';
import { useQuizHome, useQuizWorks } from './use-quiz';
import { useQuizKeys } from './use-quiz-keys';

/** Au-delà, la fin du quiz n'attend plus de savoir si la série a avancé. */
const STREAK_WAIT_MS = 2_500;

const COPIED = 'Score copié. Tu peux le coller où tu veux.';

/**
 * La fin d'une partie, chantier 58 (§4) : le score du premier coup, ce qui vient
 * ensuite, et de quoi revoir les réponses. Le quiz du jour se partage (D11) ; une
 * étape ouvre la suivante, d'un thème ou d'une œuvre ; un bento se rejoue (60).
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
  const { home: works } = useQuizWorks({ wanted: run.kind === 'work' });
  const { turn } = useLocalSearchParams<{ turn?: string }>();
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
  const work = works?.open ? works.works.find((w) => w.id === run.work?.id) : undefined;
  const scene: EndScene =
    run.kind === 'daily'
      ? { message: '', action: dailyOnward(themes, onClose) }
      : run.kind === 'bento'
        ? bentoScene(turn, onClose)
        : run.kind === 'work'
          ? workScene(run, works, result, onClose)
          : stepScene(run, theme, result.score, onClose);
  const onward = scene.action;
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
          daily || run.kind === 'bento' ? (
            <Popy mood="content" size={132} wiggle />
          ) : (
            <QuizTile
              tint={run.kind === 'work' ? shelfOf(work?.shelf ?? null).tint : (theme?.tint ?? null)}
              step={run.step ?? 1}
            />
          )
        }
        title={result.title}
        titleRef={titleRef}
        action={action}
        secondary={daily ? { label: 'Revoir les réponses', onPress: review } : scene.secondary}
      >
        <QuizScore
          score={result.score}
          total={result.total}
          cases={result.cases}
          line={scene.message || result.line}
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

type EndAction = { label: string; onPress: () => void };
/** Ce que dit la fin, ce qui vient ensuite, et l'autre choix. */
type EndScene = { message: string; action: EndAction; secondary?: EndAction };

/** Après le quiz du jour : le thème qu'on joue, ou le premier. */
function dailyOnward(themes: readonly QuizTheme[], onClose: () => void): EndAction {
  const theme = homeThemes(themes)[0];
  if (!theme) return { label: 'Revenir aux quiz', onPress: onClose };
  return {
    label: `Continuer avec ${theme.label}`,
    onPress: () => router.replace({ pathname: '/quiz/theme/[key]', params: { key: theme.key } }),
  };
}

/** Après une étape : celle qu'elle ouvre, ou le jour de la suite, et le retour au thème. */
function stepScene(
  run: QuizRun,
  theme: QuizTheme | undefined,
  score: number,
  onClose: () => void,
): EndScene {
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
  if (!theme || !level || !step) return { message: '', action: back };
  const { message, next } = stepEnd(theme, { level, step, name }, score);
  if (!next) return { message, action: back };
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

/** Après une étape d'une œuvre : la suivante, et la dernière finie, une autre des siennes. */
function workScene(
  run: QuizRun,
  home: QuizWorks | null,
  result: { score: number; line: string },
  onClose: () => void,
): EndScene {
  const id = run.work?.id;
  const work = home?.open ? home.works.find((w) => w.id === id) : undefined;
  const back = {
    label: 'Retour à l’œuvre',
    onPress: () => {
      if (router.canGoBack()) onClose();
      else if (id) router.replace({ pathname: '/quiz/work/[id]', params: { id } });
      else router.replace(TAB_HREFS.quiz);
    },
  };
  if (!work || !home || !run.step) return { message: '', action: back };
  const { message, next } = workEnd(work, run.step, result.score, result.line);
  if (next !== null) {
    return {
      message,
      action: {
        label: `Étape ${next}`,
        onPress: () => router.setParams({ work: work.id, step: String(next) }),
      },
      secondary: back,
    };
  }
  const other = nextWork(home, work.id);
  if (!other) return { message, action: back };
  return {
    message,
    action: {
      label: `Continuer avec ${other.name}`,
      onPress: () => router.replace({ pathname: '/quiz/work/[id]', params: { id: other.id } }),
    },
    secondary: back,
  };
}

/** Après le quiz d'un bento : huit autres questions, d'abord celles qu'on n'a jamais vues. */
function bentoScene(turn: string | undefined, onClose: () => void): EndScene {
  return {
    message: '',
    action: {
      label: 'Encore une partie',
      onPress: () => router.setParams({ turn: String((Number(turn) || 0) + 1) }),
    },
    secondary: {
      label: 'Retour',
      onPress: () => (router.canGoBack() ? onClose() : router.replace(TAB_HREFS.quiz)),
    },
  };
}
