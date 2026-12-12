import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { COLLECTION_QUERY_ROOT } from '@/lib/collection-actions';
import { errorFeedback } from '@/lib/haptics';
import {
  answerTrade,
  cancelTrade,
  chooseLiveTrade,
  confirmLiveTrade,
  fetchHistory,
  fetchMyTrades,
  fetchOffers,
  fetchPartners,
  fetchTrade,
  historyKey,
  myTradesKey,
  offersKey,
  partnersKey,
  proposeTrade,
  startLiveTrade,
  tradeKey,
  type TradeOutcome,
} from '@/lib/trade-actions';
import { TRADE_NETWORK_ERROR, doneLine, myDoubles, secondsLeft, type Trade } from '@/lib/trades';
import { useAppStatus } from '@/state/app-status';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';
import { useMyAlbum, useTradesOpen } from './use-collection';

/**
 * Les crochets de l'échange, chantier 47 (§4 de `docs/UX-47-ECHANGE.md`) :
 * ses doubles et ses échanges, les abonnés mutuels, et les gestes.
 */

const NONE: Trade[] = [];

/** Ses échanges, en attente puis finis ; vides, l'échange éteint. */
export function useMyTrades() {
  const open = useTradesOpen();
  const userId = useSession((s) => s.user?.id ?? null);
  const query = useQuery({
    queryKey: myTradesKey(userId ?? ''),
    queryFn: () => fetchMyTrades(supabase),
    enabled: open && userId !== null,
    staleTime: 30_000,
  });
  return {
    trades: query.data ?? NONE,
    loaded: query.data !== undefined,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Ses doubles (x01) : l'album, et ce qui en est déjà en jeu. */
export function useMyDoubles() {
  const { album, isLoading, isError, refetch, offline } = useMyAlbum();
  const { trades, refetch: refetchTrades } = useMyTrades();
  const doubles = useMemo(() => (album ? myDoubles(album, trades) : null), [album, trades]);
  const refetchAll = useCallback(
    () => Promise.all([refetch(), refetchTrades()]),
    [refetch, refetchTrades],
  );
  return { album, doubles, trades, isLoading, isError, offline, refetch: refetchAll };
}

/** Un échange (x03) : d'abord tel que la liste le connaît, puis relu. */
export function useTrade(tradeId: string | undefined) {
  const open = useTradesOpen();
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: tradeKey(userId ?? '', tradeId ?? ''),
    queryFn: () => fetchTrade(supabase, tradeId ?? ''),
    enabled: open && userId !== null && Boolean(tradeId),
    placeholderData: () =>
      client.getQueryData<Trade[]>(myTradesKey(userId ?? ''))?.find((t) => t.id === tradeId),
    staleTime: 0,
  });
}

/** Chaque téléphone relit l'échange en vrai : l'autre a choisi, confirmé ou annulé (§3.6). */
const LIVE_POLL_MS = 1_500;

/**
 * Un échange en vrai, relu tant qu'il est ouvert. Le quitter l'annule : le
 * double se libère aussitôt, et l'autre, en face, le sait. Fait entre-temps,
 * un toast le dit.
 */
export function useLiveTrade(started: Trade | null): Trade | null {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  const id = started?.id ?? null;
  const { data } = useQuery({
    queryKey: tradeKey(userId ?? '', id ?? ''),
    queryFn: () => fetchTrade(supabase, id ?? ''),
    enabled: userId !== null && id !== null,
    initialData: started ?? undefined,
    staleTime: 0,
    refetchInterval: (query) => (query.state.data?.status === 'open' ? LIVE_POLL_MS : false),
  });
  const trade = id === null ? null : (data ?? started);

  const latest = useRef(trade);
  latest.current = trade;
  useEffect(
    () => () => {
      const left = latest.current;
      if (left?.status !== 'open') return;
      void cancelTrade(supabase, left.id)
        .then((outcome) => {
          const after = outcome.kind === 'ok' ? outcome.trade : outcome.refusal.trade;
          if (after?.status === 'done') {
            useToast.getState().show(`Échange fait. ${doneLine(after)}`, { variant: 'success' });
          }
        })
        .catch((error: unknown) => console.warn('[trades] quitter', error))
        .finally(() => void client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] }));
    },
    // Un échange par identifiant : changer de code laisse la base annuler l'ancien.
    [client],
  );
  return trade;
}

/** Les secondes qui restent, à la seconde. */
export function useSecondsLeft(expiresAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [expiresAt]);
  return expiresAt ? secondsLeft(expiresAt, now) : 0;
}

/** L'histoire de mon exemplaire (x07), l'échange ouvert. */
export function useVignetteHistory(vignetteId: string, enabled: boolean) {
  const open = useTradesOpen();
  const userId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: historyKey(userId ?? '', vignetteId),
    queryFn: () => fetchHistory(supabase, vignetteId),
    enabled: open && enabled && userId !== null,
    staleTime: 60_000,
  });
}

/** Les abonnés mutuels (x02-2), avec ce qu'ils ont pour moi. */
export function useTradePartners(give: string | null, enabled: boolean) {
  const open = useTradesOpen();
  const userId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: partnersKey(userId ?? '', give),
    queryFn: () => fetchPartners(supabase, give),
    enabled: open && enabled && userId !== null,
    staleTime: 30_000,
  });
}

/** Les doubles d'un abonné mutuel que je n'ai pas (x02-3). */
export function useTradeOffers(other: string | null) {
  const open = useTradesOpen();
  const userId = useSession((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: offersKey(userId ?? '', other ?? ''),
    queryFn: () => fetchOffers(supabase, other ?? ''),
    enabled: open && userId !== null && other !== null,
    staleTime: 30_000,
  });
}

/**
 * Un geste d'échange, quel qu'il soit : sa réponse range l'échange dans ce que
 * l'app en sait, puis l'album et les échanges se relisent. Sans réponse, un
 * toast, rien n'a changé ; `null`.
 */
export function useTradeGesture() {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  return useCallback(
    async (call: () => Promise<TradeOutcome>): Promise<TradeOutcome | null> => {
      try {
        const outcome = await call();
        if (outcome.kind === 'ok') {
          client.setQueryData(tradeKey(userId ?? '', outcome.trade.id), outcome.trade);
        } else {
          errorFeedback();
          if (outcome.refusal.error === 'disabled') void useAppStatus.getState().refresh();
          if (outcome.refusal.trade) {
            client.setQueryData(
              tradeKey(userId ?? '', outcome.refusal.trade.id),
              outcome.refusal.trade,
            );
          }
        }
        void client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] });
        return outcome;
      } catch (error) {
        console.warn('[trades] geste', error);
        errorFeedback();
        useToast.getState().show(TRADE_NETWORK_ERROR, { variant: 'danger' });
        return null;
      }
    },
    [client, userId],
  );
}

/** Proposer, accepter, refuser, annuler, et les trois gestes de l'échange en vrai. */
export function useTradeGestures() {
  const gesture = useTradeGesture();
  return useMemo(
    () => ({
      propose: (p: { to: string; give: string; get: string }) =>
        gesture(() => proposeTrade(supabase, p)),
      answer: (tradeId: string, accept: boolean) =>
        gesture(() => answerTrade(supabase, tradeId, accept)),
      cancel: (tradeId: string) => gesture(() => cancelTrade(supabase, tradeId)),
      start: (give: string) => gesture(() => startLiveTrade(supabase, give)),
      choose: (token: string, give: string) =>
        gesture(() => chooseLiveTrade(supabase, token, give)),
      confirm: (tradeId: string, get: string) =>
        gesture(() => confirmLiveTrade(supabase, tradeId, get)),
    }),
    [gesture],
  );
}
