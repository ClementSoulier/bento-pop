import { useEffect, useRef, useState } from 'react';
import { View, type ScrollView as RNScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EmptyState,
  QuizBento,
  QuizGameBar,
  QuizPanel,
  QuizScene,
  QuizTile,
  Screen,
  Spinner,
  Text,
  TopBar,
  readFrom,
  timingConfig,
  useMotion,
  useTheme,
} from '@/design';
import { useNavShape, useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import type { QuizWanted } from '@/lib/quiz-actions';
import {
  againMessage,
  currentQuestion,
  gameProgress,
  nextLabel,
  refusalMessage,
  verdictScroll,
  verdictTitle,
  type QuizGame,
} from '@/lib/quiz-game';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizReported } from '@/state/quiz-reported';
import { QuizFinished } from './QuizFinished';
import { QuizReportSheet, REPORTED, type QuizReportTarget } from './QuizReportSheet';
import { shelfOf } from './shelf';
import { SERVER_TROUBLE, useQuizGame, type QuizSending } from './use-quiz-game';
import { QUIZ_KEYS_HINT, useQuizKeys } from './use-quiz-keys';
import { useQuizSounds } from './use-quiz-sounds';

/** L'air au-dessus du bento, et sa marge de chaque côté. */
const TOP = 8;
/** D'où glisse la question suivante. */
const SLIDE = 28;
/** Le temps laissé à un panneau pour monter, avant d'y poser le lecteur d'écran. */
const READ_DELAY_MS = 400;

const close = () => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz));

/**
 * Une partie, chantier 58 (§4 de `docs/UX-58-LES-QUIZ.md`), plein écran : une
 * question à la fois, son bilan, les ratées à rattraper, la fin. La croix la quitte
 * sans rien demander : on la reprend où on l'a laissée (D9, D13).
 */
export function QuizPlay({ wanted }: { wanted: QuizWanted }) {
  const { status, start, answer, next, resend } = useQuizGame(wanted);
  const { touch } = useQuizSounds(status.kind === 'playing' ? status.game : null);
  // Une partie finie sous ses yeux se fête ; rouverte, elle se relit (D7 du 59).
  const played = useRef(false);
  if (status.kind === 'playing' && status.game.stage !== 'done') played.current = true;
  const left = status.kind === 'left';
  useEffect(() => {
    if (left) close();
  }, [left]);

  if (status.kind === 'playing') {
    const { game, sending } = status;
    if (game.stage === 'done') {
      return <QuizFinished run={game.run} fresh={played.current} onClose={close} />;
    }
    if (game.stage === 'again') return <CatchUp game={game} onNext={() => void next()} />;
    return (
      <Question
        // Une question, un écran : rien de la précédente ne se recycle.
        key={`${game.round.kind}:${game.round.ids[game.round.at]}`}
        game={game}
        sending={sending}
        onAnswer={(choice) => {
          if (answer(choice)) touch();
        }}
        onNext={() => void next()}
        onResend={resend}
      />
    );
  }

  const refusal = status.kind === 'refused' ? refusalMessage(status.refusal) : null;
  return (
    <Screen column="feed">
      <TopBar transparent onClose={close} closeLabel="Quitter le quiz" />
      {status.kind === 'loading' ? (
        <View style={{ flex: 1, alignItems: 'center', paddingTop: 160 }}>
          <Spinner size={28} label="Le quiz arrive" />
        </View>
      ) : status.kind === 'left' ? null : (
        <View style={{ paddingTop: 48 }}>
          <EmptyState
            mood={refusal?.title ? 'content' : 'gene'}
            title={refusal?.title}
            message={refusal?.message ?? (status.kind === 'failed' ? status.message : '')}
            action={refusal && !refusal.retry ? 'Revenir aux quiz' : 'Réessayer'}
            actionVariant="secondary"
            onAction={refusal && !refusal.retry ? close : start}
          />
        </View>
      )}
    </Screen>
  );
}

function Question({
  game,
  sending,
  onAnswer,
  onNext,
  onResend,
}: {
  game: QuizGame;
  sending: QuizSending | null;
  onAnswer: (answer: string) => void;
  onNext: () => void;
  onResend: () => void;
}) {
  const { size } = useTheme();
  const width = useScreenWidth('feed') - 2 * size['screen-margin'];
  const insets = useSafeAreaInsets();
  const motion = useMotion();
  const wide = useNavShape() !== 'bar';
  const question = currentQuestion(game);
  const { verdict } = game;
  const progress = gameProgress(game);
  const [reporting, setReporting] = useState<QuizReportTarget | null>(null);
  const reported = useQuizReported((s) => s.ids.has(question?.id ?? ''));

  const stuck = sending?.state === 'offline' || sending?.state === 'broken';
  const panel = verdict !== null || stuck;

  useQuizKeys({
    active: reporting === null,
    onAnswer: (index) => {
      const choice = question?.choices[index];
      if (choice) onAnswer(choice);
    },
    onNext: () => {
      if (verdict) onNext();
    },
  });

  // Le lecteur d'écran suit : la question qui arrive, puis le bilan qui monte.
  const questionRef = useRef<View>(null);
  const titleRef = useRef<View>(null);
  useEffect(() => {
    const timer = setTimeout(() => readFrom(panel ? titleRef : questionRef), READ_DELAY_MS);
    return () => clearTimeout(timer);
  }, [panel]);

  const reveal = useReveal(motion.reduced);

  // La question glisse à sa place ; réduit, elle paraît en fondu.
  const enter = motion.enter('base', 'standard');
  const glides = enter.kind === 'move';
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(1, timingConfig(enter));
    // Une fois par question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const arrival = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateX: glides ? (1 - shown.value) * SLIDE : 0 }],
  }));

  if (!question) return null;
  return (
    <Screen column="feed">
      <QuizGameBar {...progress} again={game.round.kind === 'again'} onClose={close} />
      <ScrollView
        ref={reveal.scroll}
        onLayout={(event) => reveal.place({ frame: event.nativeEvent.layout.height })}
        onContentSizeChange={(_, height) => reveal.place({ content: height })}
        contentContainerStyle={{
          paddingTop: TOP,
          paddingHorizontal: size['screen-margin'],
        }}
      >
        <Animated.View
          onLayout={(event) => reveal.place({ height: event.nativeEvent.layout.height })}
          style={arrival}
        >
          <QuizBento
            prompt={question.prompt}
            emojis={question.emojis}
            shelf={shelfOf(question.shelf)}
            choices={question.choices}
            picked={verdict?.picked ?? sending?.answer ?? null}
            good={verdict?.good ?? null}
            waiting={sending?.state === 'slow'}
            width={width}
            onAnswer={onAnswer}
            onGoodPlace={(good) => reveal.place({ good })}
            questionRef={questionRef}
          />
        </Animated.View>
        {wide && QUIZ_KEYS_HINT ? (
          <Text
            variant="footnote"
            color="text-secondary"
            style={{ marginTop: 24, textAlign: 'center' }}
          >
            {QUIZ_KEYS_HINT}
          </Text>
        ) : null}
        {/* Une marge en bas ne dirait rien au navigateur, qui ne mesure que le contenu. */}
        <View style={{ height: 24 + (panel ? reveal.panelHeight : insets.bottom) }} />
      </ScrollView>
      {verdict ? (
        <QuizPanel
          key="verdict"
          tone={verdict.right ? 'right' : 'wrong'}
          title={verdictTitle(verdict)}
          message={verdict.note}
          spoken={verdict.right ? undefined : 'Raté'}
          titleRef={titleRef}
          onHeight={reveal.onPanel}
          action={{ label: nextLabel(game), onPress: onNext }}
          link={
            reported
              ? { label: REPORTED, icon: 'check' }
              : {
                  label: 'Signaler cette question',
                  icon: 'flag',
                  onPress: () => setReporting({ id: question.id, prompt: question.prompt }),
                }
          }
        />
      ) : stuck ? (
        <QuizPanel
          key="reseau"
          tone="neutral"
          icon={sending.state === 'offline' ? 'wifi-slash' : 'warning-circle'}
          title={sending.state === 'offline' ? 'Pas de connexion' : 'Un souci de notre côté'}
          message={
            sending.state === 'offline'
              ? 'Ta réponse est gardée. Elle part dès que le réseau revient.'
              : SERVER_TROUBLE
          }
          titleRef={titleRef}
          onHeight={reveal.onPanel}
          action={{
            label: 'Réessayer',
            variant: 'secondary',
            loading: sending.trying,
            onPress: onResend,
          }}
        />
      ) : null}
      <QuizReportSheet question={reporting} onClose={() => setReporting(null)} />
    </Screen>
  );
}

/** Entre deux tours : combien de ratées, et on les rejoue. */
function CatchUp({ game, onNext }: { game: QuizGame; onNext: () => void }) {
  const titleRef = useRef<View>(null);
  useEffect(() => {
    const timer = setTimeout(() => readFrom(titleRef), READ_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  useQuizKeys({ active: true, onAnswer: () => undefined, onNext });
  const first = game.run.questions.find((q) => q.id === game.round.ids[0]);
  const shelf = shelfOf(first?.shelf ?? null);
  const { title, message, action } = againMessage(game);
  return (
    <Screen column="feed">
      <TopBar transparent onClose={close} closeLabel="Quitter le quiz" />
      <QuizScene
        picture={<QuizTile tint={shelf.tint} icon={shelf.icon} />}
        title={title}
        message={message}
        titleRef={titleRef}
        action={{ label: action, onPress: onNext }}
      />
    </Screen>
  );
}

type Places = {
  panel?: number;
  frame?: number;
  content?: number;
  height?: number;
  good?: { top: number; bottom: number };
};

/**
 * Le bilan monte : le bento remonte au-dessus de lui, une fois, quand toutes les
 * mesures sont là. Ensuite, c'est le lecteur qui défile.
 */
function useReveal(reduced: boolean) {
  const scroll = useRef<RNScrollView>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  // Les mesures arrivent dans le désordre, entre deux rendus : elles ne vivent qu'ici.
  const places = useRef<Places>({});
  const done = useRef(false);
  const settle = () => {
    const { panel, frame, content, height, good } = places.current;
    if (done.current || !panel || !frame || !content || !height || !good) return;
    const y = verdictScroll({ frame, panel, top: TOP, height, good });
    // La place du bilan s'ajoute en bas : avant elle, il n'y a pas où défiler.
    if (content - frame < y - 1) return;
    done.current = true;
    if (y > 0) scroll.current?.scrollTo({ y, animated: !reduced });
  };
  const place = (part: Places) => {
    Object.assign(places.current, part);
    settle();
  };
  return {
    scroll,
    place,
    panelHeight,
    onPanel: (height: number) => {
      setPanelHeight(height);
      place({ panel: height });
    },
  };
}
