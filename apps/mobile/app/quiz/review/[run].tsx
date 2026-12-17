import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState, QuizAnswerRow, Screen, TopBar, useTheme } from '@/design';
import { ScrollView } from '@/design/structure/scroll';
import { QuizFailed, QuizLoading } from '@/components/quiz/QuizStates';
import { QuizReportSheet, type QuizReportTarget } from '@/components/quiz/QuizReportSheet';
import { shelfOf } from '@/components/quiz/shelf';
import { quizRunKey, reviewQuiz } from '@/lib/quiz-actions';
import { reviewQuestions } from '@/lib/quiz-game';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizReported } from '@/state/quiz-reported';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

const goBack = () => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz));

/**
 * « Les réponses », chantier 58 (§4) : les questions d'une partie, les ratées
 * d'abord, la bonne réponse et sa phrase, et un drapeau pour signaler chacune (D14).
 */
export default function QuizReviewScreen() {
  const { run: id } = useLocalSearchParams<{ run: string }>();
  const { size } = useTheme();
  const insets = useSafeAreaInsets();
  const userId = useSession((s) => s.user?.id ?? null);
  const reported = useQuizReported((s) => s.ids);
  const [reporting, setReporting] = useState<QuizReportTarget | null>(null);
  const query = useQuery({
    queryKey: quizRunKey(userId, id),
    queryFn: () => reviewQuiz(supabase, id),
    enabled: userId !== null,
  });
  const questions = query.data && 'run' in query.data ? reviewQuestions(query.data.run) : [];

  return (
    <Screen column="feed">
      <TopBar title="Les réponses" onBack={goBack} />
      {questions.length > 0 ? (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: size['screen-margin'],
            paddingBottom: insets.bottom + 24,
          }}
        >
          {questions.map((q) => (
            <QuizAnswerRow
              key={q.id}
              prompt={q.prompt}
              emojis={q.emojis}
              shelf={shelfOf(q.shelf)}
              good={q.good ?? ''}
              wrong={q.right ? null : q.picked}
              note={q.note}
              reported={reported.has(q.id)}
              onReport={() => setReporting({ id: q.id, prompt: q.prompt })}
            />
          ))}
        </ScrollView>
      ) : query.isLoading ? (
        <QuizLoading side={size['screen-margin']} />
      ) : query.isError ? (
        <QuizFailed onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ paddingTop: 48 }}>
          <EmptyState
            mood="gene"
            message="On ne retrouve plus cette partie."
            action="Revenir aux quiz"
            actionVariant="secondary"
            onAction={goBack}
          />
        </View>
      )}
      <QuizReportSheet question={reporting} onClose={() => setReporting(null)} />
    </Screen>
  );
}
