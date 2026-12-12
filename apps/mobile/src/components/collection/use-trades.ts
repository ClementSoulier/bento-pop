import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { COLLECTION_QUERY_ROOT } from '@/lib/collection-actions';
import { errorFeedback } from '@/lib/haptics';
import {
  answerTrade,
  cancelTrade,
  fetchMyTrades,
  fetchOffers,
  fetchPartners,
  fetchTrade,
  myTradesKey,
  offersKey,
  partnersKey,
  proposeTrade,
  tradeKey,
  type TradeOutcome,
} from '@/lib/trade-actions';
import { TRADE_NETWORK_ERROR, myDoubles, type Trade } from '@/lib/trades';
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
export function useTrade(tradeId: string | undefined, { refetchMs }: { refetchMs?: number } = {}) {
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
    refetchInterval: refetchMs,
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

/** Proposer, accepter, refuser, annuler : les gestes à distance. */
export function useTradeGestures() {
  const gesture = useTradeGesture();
  return useMemo(
    () => ({
      propose: (p: { to: string; give: string; get: string }) =>
        gesture(() => proposeTrade(supabase, p)),
      answer: (tradeId: string, accept: boolean) =>
        gesture(() => answerTrade(supabase, tradeId, accept)),
      cancel: (tradeId: string) => gesture(() => cancelTrade(supabase, tradeId)),
    }),
    [gesture],
  );
}
