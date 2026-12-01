'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { VoteCounts } from '@/lib/content/schemas';
import { clientAddress } from '@/lib/bento/visits';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { ensureAnonId } from './anon-id';
import { isUuid, knownCounts, voteRefusal, type VoteWeekRow } from './guard';
import { createAdminClient } from '@/lib/supabase/admin';

export type CastVoteResult =
  | { ok: true; counts: VoteCounts; alreadyVoted: boolean }
  | { ok: false; reason: 'no_supabase' | 'server_error' | 'invalid' | 'closed' | 'rate_limited' };

/**
 * Dix votes par adresse IP et par quart d'heure : de quoi laisser voter une
 * famille derrière la même box, pas de quoi remplir le sondage par un script
 * qui changerait de cookie à chaque appel.
 */
const limiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });

/**
 * Enregistre le vote anonyme de l'utilisateur courant.
 *
 * - L'action écrit en clé de service : elle vérifie elle-même la semaine
 *   (courante, ouverte) et l'option (l'une des siennes), cf. `voteRefusal`.
 * - L'anti-double-vote est porté par la contrainte unique (week_id, anon_id).
 *   Une seconde tentative est silencieuse côté API mais signalée à l'UI via
 *   `alreadyVoted = true` (pour qu'elle reste sur l'affichage "voté").
 * - On renvoie les compteurs frais des seules options de la semaine pour
 *   synchroniser le client (qui peut avoir une vue optimiste périmée).
 */
export async function castVote(weekId: string, optionId: string): Promise<CastVoteResult> {
  if (!isUuid(weekId) || typeof optionId !== 'string') return { ok: false, reason: 'invalid' };

  if (!limiter.take(clientAddress(await headers()) ?? 'inconnu')) {
    return { ok: false, reason: 'rate_limited' };
  }

  const supabase = createAdminClient();
  if (!supabase) return { ok: false, reason: 'no_supabase' };

  const { data: weekData, error: weekError } = await supabase
    .from('landing_vote_weeks')
    .select('id, is_current, ends_at, options')
    .eq('id', weekId)
    .maybeSingle();
  if (weekError) return { ok: false, reason: 'server_error' };
  const week = weekData as unknown as VoteWeekRow | null;
  const refusal = voteRefusal(week, optionId);
  if (refusal || !week) return { ok: false, reason: refusal ?? 'invalid' };

  const anonId = await ensureAnonId();

  const { error: insertError } = await supabase
    .from('landing_vote_responses')
    .insert({ week_id: weekId, option_id: optionId, anon_id: anonId });

  // 23505 = unique violation (a déjà voté cette semaine). On le traite comme
  // un succès idempotent.
  const alreadyVoted = insertError?.code === '23505';
  if (insertError && !alreadyVoted) {
    return { ok: false, reason: 'server_error' };
  }

  const { data, error: countsError } = await supabase
    .from('landing_vote_results')
    .select('option_id, votes')
    .eq('week_id', weekId);

  if (countsError || !data) {
    return { ok: false, reason: 'server_error' };
  }

  // Revalidate la page d'accueil pour que le SSR voit les nouveaux totaux à
  // la prochaine visite (compteurs cohérents partout).
  revalidatePath('/');

  return {
    ok: true,
    counts: knownCounts(
      Object.fromEntries(data.map((r) => [r.option_id, r.votes])),
      week.options ?? [],
    ),
    alreadyVoted,
  };
}
