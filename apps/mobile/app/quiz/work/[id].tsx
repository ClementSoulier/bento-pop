import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EmptyState,
  QuizBannerBar,
  QuizPath,
  QuizWorkHero,
  Screen,
  TopBar,
  WORK_HERO_AIR,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { QuizFailed, QuizLoading } from '@/components/quiz/QuizStates';
import { playWorkStep } from '@/components/quiz/open-quiz';
import { shelfOf } from '@/components/quiz/shelf';
import { useQuizWorks } from '@/components/quiz/use-quiz';
import { useRevealStep } from '@/components/quiz/use-reveal-step';
import { workShelf } from '@/components/quiz/work-cards';
import { workHeadline, workSteps, type QuizWork } from '@/lib/quiz-works';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';

/** La barre posée sur l'image : le retour, sous l'heure. */
const BAR = 48;

const goBack = () => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz));

/**
 * Le quiz d'une œuvre, chantier 60 (§4) : son image, son nom, et le chemin de ses
 * étapes, comme un thème, sans choix de piment.
 */
export default function QuizWorkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { size } = useTheme();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const { home, isLoading, isError, refetch } = useQuizWorks();
  const work = home?.open ? home.works.find((w) => w.id === id) : undefined;

  if (work) {
    return <WorkPath key={work.id} work={work} width={width} side={side} refetch={refetch} />;
  }
  return (
    <Screen column="feed">
      <TopBar onBack={goBack} />
      {home ? (
        <View style={{ paddingTop: 48 }}>
          <EmptyState
            mood="gene"
            message="Cette œuvre n’a pas de quiz pour le moment."
            action="Revenir aux quiz"
            actionVariant="secondary"
            onAction={() => router.replace(TAB_HREFS.quiz)}
          />
        </View>
      ) : isLoading ? (
        <QuizLoading side={side} />
      ) : isError ? (
        <QuizFailed onRetry={() => void refetch()} />
      ) : null}
    </Screen>
  );
}

function WorkPath({
  work,
  width,
  side,
  refetch,
}: {
  work: QuizWork;
  width: number;
  side: number;
  refetch: () => Promise<unknown>;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const pull = usePulledRefresh(refetch);
  const covered = insets.top + BAR;
  const reveal = useRevealStep(covered);
  const [nameBottom, setNameBottom] = useState(Infinity);
  const [nameGone, setNameGone] = useState(false);
  const [bare, setBare] = useState(true);
  const { kind, category } = workShelf(work.shelf);

  return (
    <Screen column="feed" safeTop={false}>
      <View style={{ flex: 1 }}>
        <QuizBannerBar
          floating
          bare={bare}
          tint={null}
          title={nameGone ? work.name : undefined}
          onBack={goBack}
        />
        <ScrollView
          ref={reveal.scroll}
          onLayout={reveal.onFrame}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const { y } = e.nativeEvent.contentOffset;
            setBare(y < WORK_HERO_AIR);
            setNameGone(y > nameBottom - covered);
          }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={
            <RefreshControl
              refreshing={pull.refreshing}
              onRefresh={pull.onRefresh}
              progressViewOffset={covered}
              tintColor={palette['neutral-0']}
              colors={[palette['nori-900']]}
            />
          }
        >
          <QuizWorkHero
            image={work.image}
            category={category}
            kind={kind}
            title={work.name}
            progress={workHeadline(work)}
            width={width}
            onNameBottom={setNameBottom}
          />
          <View
            onLayout={reveal.onPath}
            style={{ paddingTop: 12, paddingLeft: side + 6, paddingRight: side }}
          >
            <QuizPath
              steps={workSteps(work)}
              tint={shelfOf(work.shelf).tint}
              onPlay={(step) => playWorkStep(work.id, step)}
              onOpenStep={reveal.onStep}
            />
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}
