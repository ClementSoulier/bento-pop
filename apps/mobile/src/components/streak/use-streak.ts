import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAchievementCatalogue } from '@/components/achievements/use-achievements';
import { useCapsulesOpen } from '@/components/collection/use-collection';
import { achievementLookup } from '@/lib/achievements';
import { everyParisMidnight } from '@/lib/paris-time';
import {
  streakWaitsForPlay,
  type Streak as StreakOf,
  type StreakGifts,
  type StreakReply,
} from '@/lib/streak';
import {
  STREAK_QUERY_ROOT,
  accountStreakKey,
  fetchAccountStreak,
  fetchMyStreak,
  fetchStreakMonth,
  myStreakKey,
  streakMonthKey,
} from '@/lib/streak-actions';
import { useAppStatus } from '@/state/app-status';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

/**
 * Les crochets de la série, chantier 59 (§4 de `docs/UX-59-LA-SERIE.md`) : quand elle
 * s'allume, la sienne, et celle d'un profil.
 */

/** La série demande les quiz, comme la base (R31) : sans eux, rien ne la ferait avancer. */
export function useStreakEnabled(): boolean {
  return useAppStatus((s) => (s.config?.streakEnabled && s.config.quizEnabled) ?? false);
}

/** Un seul écouteur pour toute l'app : la boîte change à minuit, app ouverte ou en fond. */
let listening: QueryClient | null = null;

function refreshOnForeground(client: QueryClient): void {
  if (listening === client) return;
  listening = client;
  AppState.addEventListener('change', (next) => {
    if (next === 'active') void client.invalidateQueries({ queryKey: [STREAK_QUERY_ROOT] });
  });
  everyParisMidnight(() => void client.invalidateQueries({ queryKey: [STREAK_QUERY_ROOT] }));
}

const CLOSED: StreakReply = { open: false };
const GUEST: StreakReply = { open: true, member: false };

/**
 * Sa série : `null` tant que la base n'a pas répondu, fermée interrupteur éteint.
 * Sans session, c'est une première boîte, comme sans pseudo (D6).
 */
function useStreakQuery() {
  const enabled = useStreakEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  const initialized = useSession((s) => s.initialized);
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  const query = useQuery({
    queryKey: myStreakKey(userId ?? ''),
    queryFn: () => fetchMyStreak(supabase),
    enabled: enabled && userId !== null,
    staleTime: 30_000,
  });
  const reply = !enabled
    ? CLOSED
    : userId === null
      ? initialized
        ? GUEST
        : null
      : (query.data ?? null);
  return { query, reply, streak: reply?.open && reply.member ? reply : null };
}

/** Pour un écran : relue aussi à chaque retour sur lui, les onglets restent montés. */
export function useStreak() {
  const { query, reply, streak } = useStreakQuery();
  const focused = useIsFocused();
  const client = useQueryClient();
  useEffect(() => {
    if (focused) {
      void client.refetchQueries({ queryKey: [STREAK_QUERY_ROOT], type: 'active', stale: true });
    }
  }, [focused, client]);
  return {
    reply,
    /** Sa série quand il en a une, `null` sans pseudo ou éteinte. */
    streak,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}

/** Pour la navigation, qui n'est pas un écran : la série déjà lue, sans la redemander. */
export function useStreakNews(): StreakOf | null {
  return useStreakQuery().streak;
}

/** Un quiz ferait avancer la boîte : le point de l'onglet Quiz (R33). */
export function useStreakDot(): boolean {
  const streak = useStreakNews();
  return streak !== null && streakWaitsForPlay(streak);
}

/** Un mois du calendrier de « Ma série ». */
export function useStreakMonth(month: string | null) {
  const enabled = useStreakEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: streakMonthKey(userId ?? '', month ?? ''),
    queryFn: () => fetchStreakMonth(supabase, month ?? ''),
    enabled: enabled && userId !== null && month !== null,
    staleTime: 30_000,
    // Changer de mois ne vide pas la grille.
    placeholderData: (previous) => previous,
  });
}

/** La série d'un profil (D8), ou rien à montrer. */
export function useAccountStreak(userId: string | null) {
  const enabled = useStreakEnabled();
  const viewerId = useSession((s) => s.user?.id ?? null);
  const { data } = useQuery({
    queryKey: accountStreakKey(userId ?? '', viewerId),
    queryFn: () => fetchAccountStreak(supabase, userId ?? ''),
    enabled: enabled && userId !== null,
    staleTime: 30_000,
  });
  return enabled ? (data ?? null) : null;
}

/**
 * Les capsules et les succès ouverts (D11) : sans eux, la série se raconte avec ses
 * bouchées et ses jokers, et ne promet rien d'autre.
 */
export function useStreakGifts(): StreakGifts {
  const capsules = useCapsulesOpen();
  const { data } = useAchievementCatalogue();
  const achievements = useMemo(
    () => (data?.source === 'base' ? achievementLookup(data) : null),
    [data],
  );
  return useMemo(() => ({ capsules, achievements }), [capsules, achievements]);
}
