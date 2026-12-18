import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { everyParisMidnight } from '@/lib/paris-time';
import {
  QUIZ_QUERY_ROOT,
  fetchQuizBento,
  fetchQuizHome,
  fetchQuizWorks,
  quizBentoKey,
  quizHomeKey,
  quizWorksKey,
} from '@/lib/quiz-actions';
import type { QuizWorks } from '@/lib/quiz-works';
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

/**
 * Le quiz d'une œuvre et celui d'un bento (chantier 60, D10) : leur interrupteur, qui
 * ne compte que les quiz allumés.
 */
export function useQuizWorksEnabled(): boolean {
  const quiz = useQuizEnabled();
  return useAppStatus((s) => s.config?.quizWorksEnabled ?? false) && quiz;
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
 * Relit ce que montrent les pages des quiz : au retour au premier plan, et à chaque
 * retour sur l'écran s'il date de plus de 30 secondes. Les onglets restent montés, et
 * une partie finie doit y paraître. Une page lit souvent deux choses : la seconde
 * demande laisse la première finir.
 */
function useFreshQuizzes(): void {
  const focused = useIsFocused();
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  useEffect(() => {
    if (!focused) return;
    void client.refetchQueries(
      { queryKey: [QUIZ_QUERY_ROOT], type: 'active', stale: true },
      { cancelRefetch: false },
    );
  }, [focused, client]);
}

/** Le quiz du jour et les thèmes, avec son avancée. */
export function useQuizHome() {
  const enabled = useQuizEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  useFreshQuizzes();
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

const CLOSED: QuizWorks = { open: false };

/** Les œuvres qui ont un quiz, avec son avancée, et le mélange de son bento (60). */
export function useQuizWorks({ wanted = true }: { wanted?: boolean } = {}) {
  const enabled = useQuizWorksEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  useFreshQuizzes();
  const query = useQuery({
    queryKey: quizWorksKey(userId),
    queryFn: () => fetchQuizWorks(supabase),
    enabled: enabled && wanted,
    staleTime: 30_000,
  });
  return {
    home: enabled ? (query.data ?? null) : CLOSED,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Ouvrir la fiche d'une case n'a pas à attendre : la page d'un bento les lit d'avance. */
const WORKS_ON_A_BENTO_MS = 10 * 60_000;

/** Les œuvres qui ont un quiz, pour la fiche d'une case : lues une fois, sans y revenir. */
export function useWorksOnABento(): QuizWorks | null {
  const enabled = useQuizWorksEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  const { data } = useQuery({
    queryKey: quizWorksKey(userId),
    queryFn: () => fetchQuizWorks(supabase),
    enabled,
    staleTime: WORKS_ON_A_BENTO_MS,
  });
  return enabled ? (data ?? null) : CLOSED;
}

/** « Le quiz de son bento », sous la boîte d'un autre. Rien tant qu'on ne sait pas. */
export function useQuizBento(bento: string, wanted: boolean) {
  const enabled = useQuizWorksEnabled() && wanted;
  const userId = useSession((s) => s.user?.id ?? null);
  const { data } = useQuery({
    queryKey: quizBentoKey(userId, bento),
    queryFn: () => fetchQuizBento(supabase, bento),
    enabled,
    staleTime: 30_000,
  });
  return enabled ? (data ?? null) : null;
}
