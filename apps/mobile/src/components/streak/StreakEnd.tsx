import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import {
  AskSheet,
  Button,
  Screen,
  Sheet,
  SheetFooter,
  StreakGains,
  StreakScene,
  Text,
  TopBar,
  readFrom,
} from '@/design';
import { NotificationPreviews } from '@/components/notifications/NotificationPreviews';
import { useQuizKeys } from '@/components/quiz/use-quiz-keys';
import { ringQuizSound } from '@/components/quiz/use-quiz-sounds';
import type { NotificationAsk } from '@/lib/notification-ask';
import { answerNotificationOffer, notificationOffer } from '@/lib/push-runtime';
import { prepareQuizSounds } from '@/lib/quiz-sound-player';
import { streakSound } from '@/lib/quiz-sounds';
import { offerStoreReview } from '@/lib/store-review';
import { BOX, keepGains, streakBox, streakStory, type Streak } from '@/lib/streak';
import { TAB_HREFS } from '@/lib/tab-routes';
import type { AskAnswer } from '@/state/ask';
import { useQuizSound } from '@/state/quiz-sound';
import { keepForStreak, settleRewards } from './streak-moments';
import { useStreakGifts } from './use-streak';

/** La bouchée touche sa case : la note part avec elle. */
const NOTE_MS = 380;
/** La capsule se fait entendre après la bouchée. */
const CAPSULE_MS = 1_100;
/** Le temps de voir sa boîte, avant qu'une feuille monte. */
const ASK_MS = 1_500;

type Action = { label: string; onPress: () => void };

/**
 * L'écran « Ta série », après le quiz qui vient de gagner la journée (chantier 59, §4.2) :
 * la bouchée tombe dans sa case, ce qu'elle rapporte, puis la suite. Au 3e jour, garder
 * son compte (D1) ; un jour sans récompense, les notifications (chantier 63). Jamais les
 * deux.
 */
export function StreakEnd({
  streak,
  onward,
  onClose,
}: {
  streak: Streak;
  /** « Continuer avec Cinéma » : ce que proposait la fin du quiz. */
  onward: Action;
  onClose: () => void;
}) {
  const gifts = useStreakGifts();
  const { capsules } = gifts;
  const days = streak.streak;
  const story = streakStory(streak, gifts);
  const titleRef = useRef<View>(null);
  const [keeping, setKeeping] = useState(false);
  // La feuille garde sa demande le temps de redescendre.
  const [offer, setOffer] = useState<NotificationAsk | null>(null);
  const [offering, setOffering] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (useQuizSound.getState().on) prepareQuizSounds([streakSound(days), 'capsule']);
    const note = setTimeout(() => ringQuizSound(streakSound(days)), NOTE_MS);
    const read = setTimeout(() => readFrom(titleRef), 400);
    return () => {
      clearTimeout(note);
      clearTimeout(read);
    };
    // Une bouchée par écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dites ici, la capsule et le succès ne s'annoncent pas une seconde fois. Au 3e jour,
  // elles arrivent au retour de « Garde ton compte ».
  const reward = useRef<Promise<string | null> | null>(null);
  const won = story.achievements.join();
  useEffect(() => {
    if (!story.capsule && !won) return;
    reward.current = settleRewards(won ? won.split(',') : []);
    if (!story.capsule) return;
    const timer = setTimeout(() => ringQuizSound('capsule'), CAPSULE_MS);
    return () => clearTimeout(timer);
  }, [story.capsule, won]);

  const answerOffer = (answer: AskAnswer) => {
    setOffering(false);
    void answerNotificationOffer(answer);
  };

  const { waiting } = streak;
  // La boîte pleine : la note de l'app, au retour sur un onglet (chantier 64).
  const full = days > 0 && days % BOX === 0;
  useEffect(() => {
    if (full) void offerStoreReview();
  }, [full]);

  // Un jour sans récompense : la demande ne vient pas couvrir une capsule.
  const quiet = !full && story.gains.length === 0 && !waiting;
  useEffect(() => {
    if (!waiting && !quiet) return;
    let live = true;
    const timer = setTimeout(() => {
      if (waiting) setKeeping(true);
      else {
        void notificationOffer('streak').then((next) => {
          if (!live || !next) return;
          setOffer(next);
          setOffering(true);
        });
      }
    }, ASK_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [waiting, quiet]);

  const openCapsule = async () => {
    setOpening(true);
    const id = await reward.current;
    setOpening(false);
    if (id) router.replace({ pathname: '/capsule/[id]', params: { id } });
    else router.dismissTo(TAB_HREFS.collection);
  };

  const action = waiting
    ? { label: 'Garder mon compte', onPress: keepForStreak }
    : story.capsule
      ? { label: 'Ouvrir ma capsule', loading: opening, onPress: () => void openCapsule() }
      : onward;
  const secondary =
    waiting || story.capsule
      ? { label: 'Plus tard', onPress: onClose }
      : { label: 'Retour aux quiz', onPress: () => router.dismissTo(TAB_HREFS.quiz) };
  useQuizKeys({
    active: !keeping && !offering,
    onAnswer: () => undefined,
    onNext: action.onPress,
  });

  return (
    <Screen column="feed">
      <TopBar transparent onClose={onClose} closeLabel="Quitter le quiz" />
      <StreakScene
        days={days}
        box={streakBox({ streak: days, played: true })}
        capsules={capsules}
        lead={story.lead}
        text={story.text}
        action={action}
        secondary={secondary}
        titleRef={titleRef}
      >
        {story.gains.length > 0 ? <StreakGains gains={story.gains} /> : null}
      </StreakScene>
      <KeepSheet visible={keeping} capsules={capsules} onClose={() => setKeeping(false)} />
      {offer ? (
        <AskSheet
          visible={offering}
          lead={<NotificationPreviews previews={offer.previews} />}
          title={offer.title}
          message={offer.message}
          primary={offer.primary}
          onPrimary={() => answerOffer('primary')}
          secondary={offer.secondary}
          onSecondary={() => answerOffer('secondary')}
          onClose={() => answerOffer('dismissed')}
        />
      ) : null}
    </Screen>
  );
}

/** « Garde ta série » (D1) : une adresse au 3e jour, et ce qu'elle débloque. */
function KeepSheet({
  visible,
  capsules,
  onClose,
}: {
  visible: boolean;
  capsules: boolean;
  onClose: () => void;
}) {
  // L'écran s'ouvre une fois la feuille redescendue : une route poussée pendant qu'une
  // modale se ferme se perd sous iOS (chantier 58).
  const keep = useRef(false);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={() => {
        if (!keep.current) return;
        keep.current = false;
        keepForStreak();
      }}
      title="Garde ta série"
      close="none"
      footer={
        <SheetFooter flat>
          <Button
            block
            label="Garder mon compte"
            onPress={() => {
              keep.current = true;
              onClose();
            }}
          />
          <Button
            variant="tertiary"
            size="md"
            label="Pas maintenant"
            onPress={onClose}
            style={{ alignSelf: 'center' }}
          />
        </SheetFooter>
      }
    >
      <ScrollView style={{ flexGrow: 0 }} bounces={false} contentContainerStyle={{ gap: 14 }}>
        <Text variant="body" color="text-secondary">
          Laisse ton adresse pour que demain compte. Elle sert à retrouver ton compte, c’est tout.
        </Text>
        <StreakGains gains={keepGains(capsules)} />
      </ScrollView>
    </Sheet>
  );
}
