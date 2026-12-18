import { useEffect, useMemo } from 'react';
import { RefreshControl, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { QuizDayCard, QuizThemeGrid, Screen, SectionHeader, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { QuizFailed, QuizLoading, QuizPaused } from '@/components/quiz/QuizStates';
import { playDailyQuiz } from '@/components/quiz/open-quiz';
import { themeCards } from '@/components/quiz/theme-cards';
import { useQuizEnabled, useQuizHome, useQuizWorks } from '@/components/quiz/use-quiz';
import { WorksShelf, WorksShelfLoading } from '@/components/quiz/WorksShelf';
import { StreakHead } from '@/components/streak/StreakHead';
import { refreshStreak } from '@/components/streak/streak-moments';
import {
  QUIZ_SHELVES,
  dailyCard,
  homeThemes,
  quizDayTitle,
  quizThemeIcon,
  type QuizDaily,
  type QuizTheme,
} from '@/lib/quiz';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';

/** Ce que la page montre des thèmes : celui qu'on joue, et trois autres. */
const THEMES_SHOWN = 4;

const SHELVES = QUIZ_SHELVES.map(({ key, tint }) => ({ key, tint, icon: quizThemeIcon(key) }));

/**
 * L'onglet Quiz, chantier 58 (§4), à la place de Trouver : le quiz du jour, les œuvres
 * de son bento (60), puis quatre thèmes, le dernier joué en tête. Tout le monde y joue,
 * même sans compte (D15).
 *
 * Les quiz éteints pendant qu'il est à l'écran, La table le remplace : son onglet a
 * quitté la barre.
 */
export default function QuizTab() {
  const { colors, size } = useTheme();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const enabled = useQuizEnabled();
  const focused = useIsFocused();
  const { home, isLoading, isError, refetch } = useQuizHome();
  // Sans réponse, la page se passe de ses œuvres : le quiz du jour et les thèmes suffisent.
  const works = useQuizWorks();
  const pull = usePulledRefresh(() => {
    refreshStreak();
    return Promise.all([refetch(), works.refetch()]);
  });

  useEffect(() => {
    if (focused && !enabled) router.navigate(TAB_HREFS.table);
  }, [focused, enabled]);

  return (
    <Screen column="feed">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        <TopBar variant="large" title="Quiz" />
        {home?.open ? (
          <View style={{ paddingTop: 4, paddingHorizontal: side, gap: 24 }}>
            <StreakHead finishedToday={home.daily.finished} />
            <DayCard daily={home.daily} />
            {works.home ? (
              <WorksShelf home={works.home} side={side} />
            ) : works.isLoading ? (
              <WorksShelfLoading side={side} />
            ) : null}
            {home.themes.length > 0 ? (
              <Themes themes={home.themes} more={home.next !== null} width={width - 2 * side} />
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

function DayCard({ daily }: { daily: QuizDaily }) {
  const card = dailyCard(daily);
  return (
    <QuizDayCard
      date={quizDayTitle(daily.day)}
      message={card.message}
      shelves={card.state === 'new' ? SHELVES : undefined}
      progress={card.state === 'started' ? { value: card.answered, total: card.total } : undefined}
      result={card.state === 'done' ? { label: card.result, onPress: playDailyQuiz } : undefined}
      action={
        card.state === 'done'
          ? undefined
          : {
              label: card.action,
              accessibilityLabel: `${card.action} le quiz du jour`,
              onPress: playDailyQuiz,
            }
      }
    />
  );
}

function Themes({
  themes,
  more,
  width,
}: {
  themes: readonly QuizTheme[];
  /** Un thème de plus s'annonce sur la page de tous les thèmes. */
  more: boolean;
  width: number;
}) {
  const cards = useMemo(() => themeCards(homeThemes(themes).slice(0, THEMES_SHOWN)), [themes]);
  return (
    <View style={{ gap: 10 }}>
      <SectionHeader
        title="Les thèmes"
        action={more || themes.length > THEMES_SHOWN ? 'Tout voir' : undefined}
        onAction={() => router.push('/quiz/themes')}
      />
      <QuizThemeGrid themes={cards} width={width} onOpen={openTheme} />
    </View>
  );
}

const openTheme = (key: string) => router.push({ pathname: '/quiz/theme/[key]', params: { key } });
