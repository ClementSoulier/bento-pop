import { useCallback, useRef, useState } from 'react';
import {
  RefreshControl,
  View,
  type LayoutChangeEvent,
  type ScrollView as RNScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EmptyState,
  QuizBannerBar,
  QuizBannerTitle,
  QuizHeatPicker,
  QuizPath,
  Screen,
  TopBar,
  useFontScale,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { QuizFailed, QuizLoading, QuizPaused } from '@/components/quiz/QuizStates';
import { playQuizStep } from '@/components/quiz/open-quiz';
import { useQuizHome } from '@/components/quiz/use-quiz';
import {
  HEAT_LABELS,
  levelLabel,
  levelProgress,
  openingLevel,
  quizSteps,
  quizThemeIcon,
  themeProgress,
  type QuizTheme,
} from '@/lib/quiz';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { useQuizHeat } from '@/state/quiz-heat';

/** La moitié du nom du thème, en haut de la page : au-delà, il ne se lit plus. */
const HALF_NAME = 18;

const goBack = () => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz));

/**
 * Un thème, chantier 58 (§4) : son bandeau, les piments, et le chemin du piment
 * choisi. On y entre sur celui qu'on a laissé, l'étape à jouer en vue.
 */
export default function QuizThemeScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { size } = useTheme();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const { home, isLoading, isError, refetch } = useQuizHome();
  const theme = home?.open ? home.themes.find((t) => t.key === key) : undefined;

  if (theme) return <ThemePath key={theme.key} theme={theme} side={side} refetch={refetch} />;
  return (
    <Screen column="feed">
      <TopBar onBack={goBack} />
      {home?.open ? (
        <View style={{ paddingTop: 48 }}>
          <EmptyState
            mood="gene"
            message="Ce thème n’est pas ouvert."
            action="Voir les thèmes"
            actionVariant="secondary"
            onAction={() => router.replace('/quiz/themes')}
          />
        </View>
      ) : home ? (
        <QuizPaused />
      ) : isLoading ? (
        <QuizLoading side={side} />
      ) : isError ? (
        <QuizFailed onRetry={() => void refetch()} />
      ) : null}
    </Screen>
  );
}

function ThemePath({
  theme,
  side,
  refetch,
}: {
  theme: QuizTheme;
  side: number;
  refetch: () => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pull = usePulledRefresh(refetch);
  const here = useQuizHeat((s) => s.byTheme[theme.key]);
  const last = useQuizHeat((s) => s.last);
  const choose = useQuizHeat((s) => s.choose);
  // L'étape qui vient de sortir passe avant le piment laissé la dernière fois (65).
  const [news, setNews] = useState(() => theme.levels.find((l) => l.fresh)?.level);
  const level = openingLevel(theme, news ?? here, last ?? undefined);
  const reveal = useReveal();
  const halfName = HALF_NAME * useFontScale();
  const [nameGone, setNameGone] = useState(false);

  return (
    <Screen column="feed" safeTop={false}>
      <QuizBannerBar tint={theme.tint} title={nameGone ? theme.label : undefined} onBack={goBack} />
      <ScrollView
        ref={reveal.scroll}
        onLayout={reveal.onFrame}
        scrollEventThrottle={32}
        onScroll={(e) => setNameGone(e.nativeEvent.contentOffset.y > halfName)}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        <QuizBannerTitle
          tint={theme.tint}
          icon={quizThemeIcon(theme.key)}
          title={theme.label}
          progress={themeProgress(theme)}
        />
        {level ? (
          <>
            <View style={{ paddingTop: 14, paddingBottom: 6, paddingHorizontal: side }}>
              <QuizHeatPicker
                options={theme.levels.map((l) => ({
                  heat: l.level,
                  label: HEAT_LABELS[l.level],
                  detail: levelProgress(l),
                  accessibilityLabel: levelLabel(l),
                }))}
                value={level.level}
                onChange={(heat) => {
                  setNews(undefined);
                  choose(theme.key, heat);
                }}
              />
            </View>
            <View onLayout={reveal.onPath} style={{ paddingLeft: side + 6, paddingRight: side }}>
              <QuizPath
                steps={quizSteps(level)}
                tint={theme.tint}
                onPlay={(step) => playQuizStep(theme.key, level.level, step)}
                onOpenStep={reveal.onStep}
              />
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/** Au-dessus de l'étape à jouer, celle qu'on vient de finir reste en vue. */
const ABOVE = 108;
/** Une étape, et un peu de la suivante. */
const ROOM = 128;

/**
 * À l'arrivée, l'étape à jouer se met en vue si elle est plus bas que l'écran. Une
 * seule fois : ensuite, c'est le lecteur qui défile.
 */
function useReveal() {
  const scroll = useRef<RNScrollView>(null);
  const at = useRef<{ frame?: number; path?: number; step?: number; done?: boolean }>({});
  const settle = useCallback((part: { frame?: number; path?: number; step?: number }) => {
    const a = Object.assign(at.current, part);
    if (a.done || a.frame === undefined || a.path === undefined || a.step === undefined) return;
    a.done = true;
    const y = a.path + a.step;
    if (y + ROOM > a.frame) scroll.current?.scrollTo({ y: y - ABOVE, animated: false });
  }, []);
  return {
    scroll,
    onFrame: useCallback(
      (e: LayoutChangeEvent) => settle({ frame: e.nativeEvent.layout.height }),
      [settle],
    ),
    onPath: useCallback(
      (e: LayoutChangeEvent) => settle({ path: e.nativeEvent.layout.y }),
      [settle],
    ),
    onStep: useCallback((step: number) => settle({ step }), [settle]),
  };
}
