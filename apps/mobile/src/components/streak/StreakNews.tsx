import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { playDailyQuiz } from '@/components/quiz/open-quiz';
import { jokerNotice, type Streak } from '@/lib/streak';
import { ask } from '@/state/ask';
import { useSession } from '@/state/session';
import { useStreakNews } from './use-streak';

const toldKey = (userId: string) => `bp_streak_joker:${userId}`;

/** « Ton joker a servi hier », une fois par joker parti : dit, il ne se redit pas. */
async function tellJoker(userId: string, streak: Streak): Promise<void> {
  const notice = jokerNotice(streak);
  if (!notice) return;
  const told = await AsyncStorage.getItem(toldKey(userId)).catch(() => null);
  if (told !== null && told >= notice.day) return;
  await AsyncStorage.setItem(toldKey(userId), notice.day).catch(() => {});
  const answer = await ask({
    key: 'streak-joker',
    icon: 'ticket',
    title: notice.title,
    message: notice.message,
    primary: 'Jouer le quiz du jour',
    secondary: 'Plus tard',
  });
  if (answer === 'primary') playDailyQuiz();
}

/**
 * Ce que la série a à dire au retour (chantier 59, §4.3) : un joker est parti pour un
 * jour oublié. Sans joker, rien : la carte de l'onglet Quiz dit « Une nouvelle boîte ».
 */
export function StreakNews() {
  const userId = useSession((s) => s.user?.id ?? null);
  const streak = useStreakNews();
  useEffect(() => {
    if (userId && streak) void tellJoker(userId, streak);
  }, [userId, streak]);
  return null;
}
