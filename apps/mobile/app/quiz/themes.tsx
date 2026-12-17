import { useMemo } from 'react';
import { RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuizNextTheme, QuizThemeGrid, Screen, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { QuizFailed, QuizLoading, QuizPaused } from '@/components/quiz/QuizStates';
import { themeCards } from '@/components/quiz/theme-cards';
import { useQuizHome } from '@/components/quiz/use-quiz';
import { nextThemeMessage, quizThemeIcon } from '@/lib/quiz';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';

/**
 * « Tout voir », chantier 58 (§4) : tous les thèmes ouverts, dans l'ordre de
 * l'équipe, puis le prochain, avec le jour où il ouvre (65).
 */
export default function QuizThemesScreen() {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const { home, isLoading, isError, refetch } = useQuizHome();
  const pull = usePulledRefresh(refetch);
  const cards = useMemo(() => (home?.open ? themeCards(home.themes) : []), [home]);

  return (
    <Screen column="feed">
      <TopBar
        title="Les thèmes"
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
        {home?.open ? (
          <View style={{ paddingHorizontal: side, gap: 16 }}>
            <QuizThemeGrid
              themes={cards}
              width={width - 2 * side}
              onOpen={(key) => router.push({ pathname: '/quiz/theme/[key]', params: { key } })}
            />
            {home.next ? (
              <QuizNextTheme
                label={home.next.label}
                icon={quizThemeIcon(home.next.key)}
                message={nextThemeMessage(home.next)}
              />
            ) : null}
          </View>
        ) : home ? (
          <QuizPaused />
        ) : isLoading ? (
          <QuizLoading side={side} />
        ) : isError ? (
          <QuizFailed onRetry={() => void refetch()} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
