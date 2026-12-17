import { List, ListRow } from '@/design';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { expoAudio } from '@/lib/audio-runtime';
import { webOr } from '@/lib/on-web';
import { useQuizSound } from '@/state/quiz-sound';

/**
 * « Quiz », chantier 58 (D22) : l'interrupteur des sons, gardé sur l'appareil. Les
 * vibrations, elles, suivent les réglages du téléphone. Rien tant que les quiz sont
 * éteints, ni sur une build d'avant les podcasts, qui ne sait rien jouer.
 */
export function QuizSettings() {
  const enabled = useQuizEnabled();
  const on = useQuizSound((s) => s.on);
  const setOn = useQuizSound((s) => s.setOn);
  if (!enabled || !expoAudio()) return null;
  return (
    <List header="Quiz" footer={webOr('Réglé sur cet appareil.', 'Réglé sur ce téléphone.')}>
      <ListRow
        icon="lightbulb"
        title="Sons du quiz"
        subtitle={webOr(
          'Muets pendant un podcast.',
          'Muets en mode silencieux, et pendant un podcast.',
        )}
        trailing="switch"
        checked={on}
        onValueChange={setOn}
      />
    </List>
  );
}
