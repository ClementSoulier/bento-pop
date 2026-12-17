import { View } from 'react-native';
import { StreakCard, useTheme } from '@/design';
import { guestCard, streakCard } from '@/lib/streak';
import { keepForStreak, openCompose, openMyStreak } from './streak-moments';
import { useStreak, useStreakGifts } from './use-streak';

/** La hauteur de la carte, à peu près : le quiz du jour ne saute pas quand elle arrive. */
const PLACEHOLDER = 205;

/**
 * La série en tête de l'onglet Quiz (chantier 59, §4.1). Rien interrupteur éteint, ni
 * quand elle ne répond pas : les quiz se jouent sans elle.
 */
export function StreakHead({
  finishedToday,
}: {
  /** Le quiz du jour est fini : sans pseudo, il peut devenir le premier jour (D6). */
  finishedToday: boolean;
}) {
  const { colors } = useTheme();
  const { reply, streak, isError } = useStreak();
  const { capsules } = useStreakGifts();
  if (reply?.open === false || (!reply && isError)) return null;
  if (!reply) {
    return (
      <View
        accessible
        accessibilityLabel="Chargement de ta série"
        style={{ height: PLACEHOLDER, borderRadius: 22, backgroundColor: colors['bg-sunken'] }}
      />
    );
  }
  const card = streak ? streakCard(streak, capsules) : guestCard(finishedToday, capsules);
  const { action } = card;
  return (
    <StreakCard
      title={card.title}
      message={card.message}
      box={card.box}
      jokers={card.jokers}
      capsules={capsules}
      onOpen={streak ? openMyStreak : undefined}
      action={
        action
          ? { label: action.label, onPress: action.kind === 'keep' ? keepForStreak : openCompose }
          : undefined
      }
    />
  );
}
