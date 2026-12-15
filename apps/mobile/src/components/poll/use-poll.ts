import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { withAbortTimeout } from '@/lib/abort-timeout';
import { selectionFeedback, successFeedback, warningFeedback } from '@/lib/haptics';
import { LANDING_URL } from '@/lib/landing-url';
import {
  POLL_SHEET,
  POLL_TIMEOUT_MS,
  PollError,
  castPollVote,
  pollQueryKey,
  pollQueryOptions,
  voteFailureMessage,
  type Poll,
} from '@/lib/poll';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/** Le jeton de la session, rafraîchi par `supabase-js` s'il a expiré ; `null` sans session. */
async function pollToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Le sondage de la semaine du compte, partagé par le bandeau, la carte et la feuille. */
export function usePoll() {
  const viewerId = useSession((s) => s.user?.id ?? null);
  return useQuery(pollQueryOptions(fetch, LANDING_URL, viewerId, pollToken));
}

/**
 * Le même, tenu à jour tant que La table est là, avec l'heure qu'il est pour lui :
 * relu au retour sur La table (après la feuille, un article, « Garder mon compte »)
 * et au retour de l'app au premier plan, pas à la première montée, que la requête
 * fait déjà ; un rendu de plus à sa date de fin, pour qu'il s'en aille (D12 du 38).
 */
export function useLivePoll() {
  const poll = usePoll();
  const { refetch } = poll;
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (mounted.current) void refetch();
      mounted.current = true;
    }, [refetch]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  const [now, setNow] = useState(() => Date.now());
  const endsAt = poll.data?.endsAt ?? null;
  useEffect(() => {
    setNow(Date.now());
    if (!endsAt) return;
    const wait = Date.parse(endsAt) - Date.now();
    if (wait <= 0 || wait > 2 ** 31 - 1) return;
    const timer = setTimeout(() => setNow(Date.now()), wait + 50);
    return () => clearTimeout(timer);
  }, [endsAt, poll.dataUpdatedAt]);
  return { poll, now };
}

/**
 * Voter, ou changer de réponse (D6 du 38) : retour haptique, toast, et le sondage
 * relu si la landing le dit clos. `changing` : le compte a voté et veut changer.
 */
export function usePollVote(poll: Poll | null | undefined, refetch: () => unknown) {
  const viewerId = useSession((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const vote = async (optionId: string) => {
    if (!poll || busy) return;
    if (poll.myVote === optionId) {
      setChanging(false);
      return;
    }
    selectionFeedback();
    setBusy(optionId);
    const changed = poll.myVote !== null;
    try {
      const token = await pollToken();
      if (!token) throw new PollError(0);
      const next = await withAbortTimeout(
        (signal) => castPollVote(fetch, LANDING_URL, token, { pollId: poll.id, optionId }, signal),
        POLL_TIMEOUT_MS,
      );
      queryClient.setQueryData<Poll | null>(pollQueryKey(viewerId), next);
      setChanging(false);
      successFeedback();
      showToast(changed ? POLL_SHEET.changed : POLL_SHEET.saved, { variant: 'success' });
    } catch (e) {
      warningFeedback();
      if (!(e instanceof PollError) || e.code !== 'closed') console.warn('[sondage] vote', e);
      showToast(voteFailureMessage(e), { variant: 'danger' });
      if (e instanceof PollError && e.code === 'closed') void refetch();
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const change = () => {
    selectionFeedback();
    setChanging(true);
  };
  return { vote, busy, changing, change };
}
