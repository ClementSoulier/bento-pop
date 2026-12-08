import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  ACHIEVEMENTS_QUERY_ROOT,
  ACHIEVEMENT_CATALOGUE_KEY,
  ACHIEVEMENT_CATALOGUE_STALE_MS,
  achievementProgressKey,
  achievementsKey,
  fetchAchievementCatalogue,
  fetchAchievementProgress,
  fetchAchievements,
} from '@/lib/achievement-actions';
import {
  CODE_CATALOGUE,
  achievementLookup,
  achievementTally,
  achievementViews,
  type AchievementCatalogue,
  type AchievementLookup,
  type AchievementView,
} from '@/lib/achievements';
import { onAchievementPushReceived } from '@/lib/push-runtime';
import { useAppStatus } from '@/state/app-status';
import { useSession } from '@/state/session';
import { publicSupabase, supabase } from '@/supabase/client';

/**
 * Les crochets du chantier 27 : l'interrupteur, et les succès d'un compte. Les
 * règles vivent dans la base ; ces crochets tiennent l'écran à jour.
 *
 * Depuis le chantier 42 (§8.1) : le catalogue de la base, sa progression, et
 * les médailles d'un compte qui en sortent. Tout se relit au retour au
 * premier plan, et quand un push de succès arrive app ouverte.
 */

/** L'interrupteur (D18), allumé tant que la configuration n'a pas répondu. */
export function useAchievementsEnabled(): boolean {
  return useAppStatus((s) => s.config?.achievementsEnabled ?? true);
}

/**
 * Un seul écouteur pour toute l'app, et non un par médaille ou par ligne de
 * Notifs : chaque écran qui nomme un succès appelle le crochet.
 */
let listening: QueryClient | null = null;

function refreshOnForeground(client: QueryClient): void {
  if (listening === client) return;
  listening = client;
  const refresh = () => void client.invalidateQueries({ queryKey: [ACHIEVEMENTS_QUERY_ROOT] });
  AppState.addEventListener('change', (next) => {
    if (next === 'active') refresh();
  });
  onAchievementPushReceived(refresh);
}

/**
 * Les succès d'un compte, par le client sans session, comme la page : ils sont
 * les mêmes pour tous (D2). `undefined` tant que la base n'a pas répondu.
 */
export function useAchievements(userId: string | null) {
  const enabled = useAchievementsEnabled();
  return useQuery({
    queryKey: achievementsKey(userId ?? ''),
    queryFn: () => fetchAchievements(publicSupabase, userId ?? ''),
    enabled: enabled && Boolean(userId),
    staleTime: 30_000,
  });
}

/** Le catalogue (§6.1), le même pour tous, lu sans session. */
export function useAchievementCatalogue() {
  const enabled = useAchievementsEnabled();
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  return useQuery({
    queryKey: ACHIEVEMENT_CATALOGUE_KEY,
    queryFn: () => fetchAchievementCatalogue(publicSupabase),
    enabled,
    staleTime: ACHIEVEMENT_CATALOGUE_STALE_MS,
  });
}

/**
 * De quoi nommer un succès par sa clé, pour Notifs et la feuille : le
 * catalogue de la base, celui du code en attendant.
 */
export function useAchievementLookup(): AchievementLookup {
  const { data } = useAchievementCatalogue();
  return useMemo(() => achievementLookup(data), [data]);
}

/** Sa progression, compteur par compteur (§6.2), pour le compte connecté seul. */
export function useAchievementProgress(enabled: boolean) {
  const viewerId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: achievementProgressKey(viewerId ?? ''),
    queryFn: () => fetchAchievementProgress(supabase),
    enabled: enabled && viewerId !== null,
    staleTime: 30_000,
  });
}

export type AccountAchievements = {
  /** Faux tant que le catalogue ou ses succès n'ont pas répondu, ou interrupteur éteint. */
  ready: boolean;
  /** `base`, ou `code` quand la base n'est pas migrée (D12). */
  source: AchievementCatalogue['source'];
  /** Ses obtenus, puis ceux à débloquer s'il s'agit de son propre compte (b01, b04). */
  views: AchievementView[];
  /** « 4 sur 11 », `null` avec le catalogue du code. */
  tally: { unlocked: number; total: number } | null;
  /** Une lecture est en cours. */
  fetching: boolean;
  /** Relit ses succès, sa progression et le catalogue. */
  refetch: () => Promise<unknown>;
};

/**
 * Les médailles d'un compte (§8.1) : le catalogue, ses obtenus et, pour le
 * compte connecté sur sa propre page, sa progression. Un catalogue en panne
 * se replie sur celui du code, comme une base pas migrée : la page montre
 * ses obtenus plutôt que rien.
 */
export function useAccountAchievements(userId: string | null, isOwn: boolean): AccountAchievements {
  const enabled = useAchievementsEnabled();
  const catalogue = useAchievementCatalogue();
  const unlocked = useAchievements(userId);
  const cat = catalogue.data ?? (catalogue.isError ? CODE_CATALOGUE : undefined);
  const progress = useAchievementProgress(enabled && isOwn && cat?.source === 'base');

  const fetching = catalogue.isFetching || unlocked.isFetching || progress.isFetching;
  const { refetch: refetchCatalogue } = catalogue;
  const { refetch: refetchUnlocked } = unlocked;
  const { refetch: refetchProgress } = progress;
  const progressOn = enabled && isOwn && cat?.source === 'base';

  return useMemo(() => {
    const refetch = () =>
      Promise.all([refetchCatalogue(), refetchUnlocked(), progressOn ? refetchProgress() : null]);
    if (!enabled || !cat || !unlocked.data) {
      return {
        ready: false,
        source: cat?.source ?? 'base',
        views: [],
        tally: null,
        fetching,
        refetch,
      };
    }
    return {
      ready: true,
      source: cat.source,
      views: achievementViews({
        catalogue: cat,
        unlocked: unlocked.data,
        progress: progress.data,
        isOwn,
      }),
      tally: achievementTally(cat, unlocked.data),
      fetching,
      refetch,
    };
  }, [
    enabled,
    cat,
    unlocked.data,
    progress.data,
    isOwn,
    fetching,
    progressOn,
    refetchCatalogue,
    refetchUnlocked,
    refetchProgress,
  ]);
}
