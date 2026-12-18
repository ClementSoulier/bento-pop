import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import {
  QuizMixCard,
  QuizWorkCard,
  SectionHeader,
  Text,
  WORK_CARD,
  useFontScale,
  useTheme,
} from '@/design';
import { SkeletonBar, useSkeletonPulse } from '@/design/overlays/Skeleton';
import { bentoInvite, worksShelf, type QuizBento, type QuizWorks } from '@/lib/quiz-works';
import { openQuizWork, playBentoQuiz } from './open-quiz';
import { workCards } from './work-cards';

const GAP = 10;
/** La carte du mélange est un peu plus large : « 8 questions, 5 œuvres » tient sur sa ligne. */
const MIX_WIDTH = 168;
/** Le texte d'une case s'arrête de grandir à 130 %, sa carte aussi. */
const MAX_GROWTH = 1.3;

/**
 * « Ton bento en quiz », dans l'onglet Quiz (chantier 60, D4) : le mélange de son bento,
 * puis ses œuvres ; sans elles, les plus mises. La rangée va jusqu'aux bords de l'écran.
 */
export function WorksShelf({ home, side }: { home: QuizWorks; side: number }) {
  const shelf = useMemo(() => worksShelf(home), [home]);
  const cards = useMemo(() => workCards(shelf?.works ?? []), [shelf]);
  const growth = Math.min(MAX_GROWTH, Math.max(1, useFontScale()));
  if (!shelf) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <SectionHeader
          title={shelf.title}
          action="Toutes"
          onAction={() => router.push('/quiz/works')}
        />
        <Text variant="subhead" color="text-secondary">
          {shelf.message}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -side, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: side, gap: GAP, alignItems: 'stretch' }}
      >
        {shelf.bento ? <MixCard bento={shelf.bento} width={MIX_WIDTH * growth} /> : null}
        {cards.map((work) => (
          <QuizWorkCard
            key={work.id}
            work={work}
            width={WORK_CARD.width * growth}
            height={WORK_CARD.height * growth}
            onPress={() => openQuizWork(work.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function MixCard({ bento, width }: { bento: QuizBento; width: number }) {
  return (
    <QuizMixCard
      width={width}
      progress={bentoInvite(bento)}
      gauge={bento.answered ? Math.round((bento.answered / bento.total) * 100) : undefined}
      onPress={() => playBentoQuiz(bento.bento)}
    />
  );
}

/** La place de la rangée pendant qu'elle se charge : les thèmes ne descendent pas après coup. */
export function WorksShelfLoading({ side }: { side: number }) {
  const { radius } = useTheme();
  const pulse = useSkeletonPulse();
  return (
    <View
      accessible
      accessibilityLabel="Chargement des œuvres"
      style={{ gap: 10, marginRight: -side, overflow: 'hidden' }}
    >
      <View style={{ height: 50, gap: 8, justifyContent: 'center' }}>
        <SkeletonBar pulse={pulse} style={{ width: 150, height: 16, borderRadius: 8 }} />
        <SkeletonBar pulse={pulse} style={{ width: 220, height: 12, borderRadius: 6 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={{ flexShrink: 0 }}>
            <SkeletonBar pulse={pulse} style={{ ...WORK_CARD, borderRadius: radius.lg }} />
          </View>
        ))}
      </View>
    </View>
  );
}
