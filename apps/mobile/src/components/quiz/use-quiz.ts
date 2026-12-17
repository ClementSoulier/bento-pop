import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { everyParisMidnight } from '@/lib/paris-time';
import { QUIZ_QUERY_ROOT, fetchQuizHome, quizHomeKey } from '@/lib/quiz-actions';
import { useAppStatus } from '@/state/app-status';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

/**
 * Les crochets des quiz, chantier 58 (§8 de `docs/UX-58-LES-QUIZ.md`) : quand ils
 * s'allument, et leur page.
 */

/**
 * Les quiz sont allumés (D19) : leur interrupteur, à sa dernière valeur connue
 * hors connexion, éteint sans valeur. Aucune garde de version : rien de natif
 * n'est nécessaire pour jouer.
 */
export function useQuizEnabled(): boolean {
  return useAppStatus((s) => s.config?.quizEnabled ?? false);
}

/** Un seul écouteur pour toute l'app : le quiz du jour change à minuit, app ouverte ou en fond. */
let listening: QueryClient | null = null;

function refreshOnForeground(client: QueryClient): void {
  if (listening === client) return;
  listening = client;
  AppState.addEventListener('change', (next) => {
    if (next === 'active') void client.invalidateQueries({ queryKey: [QUIZ_QUERY_ROOT] });
  });
  everyParisMidnight(() => void client.invalidateQueries({ queryKey: [QUIZ_QUERY_ROOT, 'home'] }));
}

/**
 * Le quiz du jour et les thèmes, avec son avancée. Relus au retour au premier
 * plan, et à chaque retour sur l'écran s'ils datent de plus de 30 secondes : les
 * onglets restent montés, et une partie finie doit y paraître.
 */
export function useQuizHome() {
  const enabled = useQuizEnabled();
  const focused = useIsFocused();
  const userId = useSession((s) => s.user?.id ?? null);
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  useEffect(() => {
    if (focused) {
      void client.refetchQueries({ queryKey: [QUIZ_QUERY_ROOT], type: 'active', stale: true });
    }
  }, [focused, client]);
  const query = useQuery({
    queryKey: quizHomeKey(userId),
    queryFn: () => fetchQuizHome(supabase),
    enabled,
    staleTime: 30_000,
  });
  return {
    /** Éteints dans la base alors que l'app les croit allumés : la base a raison. */
    home: enabled ? (query.data ?? null) : ({ open: false } as const),
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
