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
import { useQuizKeys } from '@/components/quiz/use-quiz-keys';
import { ringQuizSound } from '@/components/quiz/use-quiz-sounds';
import { ON_WEB } from '@/lib/on-web';
import {
  acceptStreakReminder,
  rememberStreakReminderAnswer,
  streakReminderAskable,
} from '@/lib/push-runtime';
import { prepareQuizSounds } from '@/lib/quiz-sound-player';
import { streakSound } from '@/lib/quiz-sounds';
import { BOX, keepGains, streakBox, streakStory, type Streak } from '@/lib/streak';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useQuizSound } from '@/state/quiz-sound';
import { useToast } from '@/state/toast';
import { keepForStreak, settleRewards } from './streak-moments';
import { useStreakGifts } from './use-streak';

/** La bouchée touche sa case : la note part avec elle. */
const NOTE_MS = 380;
/** La capsule se fait entendre après la bouchée. */
const CAPSULE_MS = 1_100;
/** Le temps de voir sa boîte, avant qu'une feuille monte. */
const ASK_MS = 1_500;

const REMINDER_FAILED = 'Le rappel n’a pas pu s’activer. Réessaie dans les réglages.';

type Action = { label: string; onPress: () => void };

/**
 * L'écran « Ta série », après le quiz qui vient de gagner la journée (chantier 59, §4.2) :
 * la bouchée tombe dans sa case, ce qu'elle rapporte, puis la suite. Au 2e jour, le rappel
 * se propose, une fois ; au 3e, garder son compte (D1). Jamais les deux.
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
  const [sheet, setSheet] = useState<'keep' | 'reminder' | null>(null);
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

  // Refermer la feuille sans choisir, c'est non : la question ne revient pas (D12).
  const declineReminder = () => {
    setSheet(null);
    rememberStreakReminderAnswer();
  };

  const { waiting } = streak;
  // Un jour sans récompense : le rappel ne vient pas couvrir une capsule.
  const quiet = days > 1 && days % BOX !== 0 && story.gains.length === 0 && !waiting;
  useEffect(() => {
    if (!waiting && !quiet) return;
    let live = true;
    const timer = setTimeout(() => {
      if (waiting) setSheet('keep');
      else {
        void streakReminderAskable().then((askable) => {
          if (live && askable) setSheet('reminder');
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
    active: sheet === null,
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
      <KeepSheet visible={sheet === 'keep'} capsules={capsules} onClose={() => setSheet(null)} />
      {ON_WEB ? null : (
        <AskSheet
          visible={sheet === 'reminder'}
          title={'On te fait signe le soir ?'}
          message={'Un seul message, vers 19 h, et seulement si tu n’as pas encore joué.'}
          primary="Me le rappeler"
          onPrimary={() => {
            setSheet(null);
            void acceptStreakReminder().then((answer) => {
              const { show } = useToast.getState();
              if (answer === 'on') show('Rappel du soir activé', { variant: 'success' });
              if (answer === 'failed') show(REMINDER_FAILED, { variant: 'danger' });
            });
          }}
          secondary="Non merci"
          onSecondary={declineReminder}
          onClose={declineReminder}
        />
      )}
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
