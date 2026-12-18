import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, TopBar } from '@/design';
import { QuizPlay } from '@/components/quiz/QuizPlay';
import { QuizPaused } from '@/components/quiz/QuizStates';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { wantedQuiz } from '@/lib/quiz-game';
import { TAB_HREFS } from '@/lib/tab-routes';

/**
 * Une partie de quiz, chantier 58 : `/quiz/play` pour le quiz du jour, avec
 * `theme`, `level` et `step` pour une étape, `work` et `step` pour celle d'une œuvre,
 * `bento` pour les cases d'un bento (60). `turn` en relance une neuve.
 *
 * Quiz éteints, rien ne part : ni question, ni compte créé pour elle. Éteints pendant
 * qu'on joue, c'est la base qui le dit, à la réponse suivante.
 */
export default function QuizPlayScreen() {
  const params = useLocalSearchParams();
  const wanted = wantedQuiz(params);
  const enabled = useQuizEnabled();
  const [opened, setOpened] = useState(enabled);
  useEffect(() => {
    if (enabled) setOpened(true);
  }, [enabled]);

  if (opened) return <QuizPlay key={JSON.stringify([wanted, params.turn])} wanted={wanted} />;
  return (
    <Screen column="feed">
      <TopBar
        transparent
        closeLabel="Quitter le quiz"
        onClose={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.table))}
      />
      <QuizPaused />
    </Screen>
  );
}
