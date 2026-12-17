import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Popy, QuizScene, QuizScore, QuizTile, Screen, TopBar, readFrom } from '@/design';
import { homeThemes, type QuizTheme } from '@/lib/quiz';
import { quizRunKey, type QuizRunReply } from '@/lib/quiz-actions';
import { quizResult, shareMessage, stepEnd, type QuizRun } from '@/lib/quiz-game';
import { shareText } from '@/lib/share';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizHeat } from '@/state/quiz-heat';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { reviewQuizRun } from './open-quiz';
import { useQuizHome } from './use-quiz';
import { useQuizKeys } from './use-quiz-keys';

const COPIED = 'Score copié. Tu peux le coller où tu veux.';

/**
 * La fin d'une partie, chantier 58 (§4) : le score du premier coup, ce qui vient
 * ensuite, et de quoi revoir les réponses. Le quiz du jour se partage (D11) ; une
 * étape ouvre la suivante.
 */
export function QuizFinished({ run, onClose }: { run: QuizRun; onClose: () => void }) {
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
  const theme = themes.find((t) => t.key === run.theme);
  const step = daily ? null : stepScene(run, theme, result.score, onClose);
  const onward = daily
    ? dailyOnward(themes, onClose)
    : (step?.action ?? { label: '', onPress: onClose });
  useQuizKeys({ active: true, onAnswer: () => undefined, onNext: onward.onPress });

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
        action={onward}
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

/** Après une étape : celle qu'elle ouvre, et le retour au thème. */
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
  if (!theme || !run.level || !run.step) return { message: '', action: back, secondary: undefined };
  const { message, next } = stepEnd(theme, run.level, run.step, score);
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
