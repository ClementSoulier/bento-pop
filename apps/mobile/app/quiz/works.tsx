import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView as Row, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, EmptyState, QuizWorkGrid, Screen, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { QuizFailed, QuizLoading } from '@/components/quiz/QuizStates';
import { openQuizWork } from '@/components/quiz/open-quiz';
import { useQuizWorks } from '@/components/quiz/use-quiz';
import { WORK_FILTERS, workCards } from '@/components/quiz/work-cards';
import { selectionFeedback } from '@/lib/haptics';
import { shelfFilters } from '@/lib/quiz-works';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';

const ALL = { key: null, label: 'Tout' } as const;

/**
 * « Toutes les œuvres », chantier 60 (§4) : de quoi jouer aussi à ce qu'on n'a pas mis
 * dans son bento, les plus mises d'abord, triées par rayon.
 */
export default function QuizWorksScreen() {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const { home, isLoading, isError, refetch } = useQuizWorks();
  const pull = usePulledRefresh(refetch);
  const [chosen, setChosen] = useState<string | null>(null);
  const works = useMemo(() => (home?.open ? home.works : []), [home]);
  const filters = useMemo(() => shelfFilters(works, WORK_FILTERS), [works]);
  // Le rayon choisi n'a plus d'œuvre depuis la dernière lecture : on revient à tout.
  const shelf = filters.some((f) => f.key === chosen) ? chosen : null;
  const cards = useMemo(
    () => workCards(shelf ? works.filter((w) => w.shelf === shelf) : works),
    [works, shelf],
  );

  return (
    <Screen column="feed">
      <TopBar
        title="Toutes les œuvres"
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz))}
      />
      <ScrollView
        contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        {works.length > 0 ? (
          <View style={{ gap: 14 }}>
            {filters.length > 0 ? (
              <Row
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ paddingHorizontal: side, gap: 8 }}
              >
                {[ALL, ...filters].map((filter) => (
                  <Chip
                    key={filter.key ?? 'tout'}
                    label={filter.label}
                    selected={filter.key === shelf}
                    onPress={() => {
                      if (filter.key === shelf) return;
                      selectionFeedback();
                      setChosen(filter.key);
                    }}
                  />
                ))}
              </Row>
            ) : null}
            <View style={{ paddingHorizontal: side }}>
              <QuizWorkGrid works={cards} width={width - 2 * side} onOpen={openQuizWork} />
            </View>
          </View>
        ) : home ? (
          <View style={{ paddingTop: 48 }}>
            <EmptyState
              mood="content"
              message="Pas encore de quiz sur une œuvre. Les thèmes t’attendent."
              action="Voir les thèmes"
              actionVariant="secondary"
              onAction={() => router.replace('/quiz/themes')}
            />
          </View>
        ) : isLoading ? (
          <QuizLoading side={side} />
        ) : isError ? (
          <QuizFailed onRetry={() => void refetch()} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
