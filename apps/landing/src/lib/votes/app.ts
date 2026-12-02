import type { VoteCounts, VoteOption } from '@/lib/content/schemas';
import type { createAdminClient } from '@/lib/supabase/admin';
import { OPTION_ID_MAX, isUuid, knownCounts, type VoteWeekRow } from './guard';

/**
 * Le Thermomètre depuis l'app Mon Bento Pop (docs/UX-38-SONDAGE-DE-LA-SEMAINE.md,
 * §6.2). La route `/api/thermometre/app` lit le sondage en cours et enregistre
 * le vote d'un compte gardé de l'app ; ce module en porte les règles.
 *
 * Les fonctions du haut sont pures et testées seules ; celles du bas lisent et
 * écrivent en service-role, la table des réponses n'ayant aucune policy pour
 * les visiteurs. Un vote de l'app est une ligne de la même table que ceux du
 * site, rattachée au compte de l'app au lieu du cookie (D8) : la vue des
 * résultats le compte sans rien changer.
 */

export type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

/** Le sondage tel que la base le rend. */
export type AppPollWeekRow = VoteWeekRow & {
  week_tag: string;
  question: string;
};

/** Le nombre de voix d'une réponse, rendu après le vote seulement (D7). */
export type AppPollResult = { id: string; votes: number };

/** Ce que l'app reçoit, en `GET` comme en réponse à un vote. */
export type AppPoll = {
  id: string;
  weekTag: string;
  question: string;
  options: VoteOption[];
  endsAt: string | null;
  /** En cours et avant sa date de fin : on peut voter (D12). */
  open: boolean;
  total: number;
  /** La réponse du compte, pour un compte gardé qui a voté ; sinon `null`. */
  myVote: string | null;
  /** Les voix de chaque réponse, seulement si le compte a voté ; sinon `null`. */
  results: AppPollResult[] | null;
};

export const WEEK_COLUMNS = 'id, week_tag, question, options, ends_at, is_current';

/** Les seules réponses bien formées : un identifiant et un libellé. */
export function cleanOptions(options: unknown): VoteOption[] {
  if (!Array.isArray(options)) return [];
  return options.filter(
    (option): option is VoteOption =>
      typeof option === 'object' &&
      option !== null &&
      typeof (option as VoteOption).id === 'string' &&
      (option as VoteOption).id.length > 0 &&
      (option as VoteOption).id.length <= OPTION_ID_MAX &&
      typeof (option as VoteOption).label === 'string',
  );
}

/** En cours et avant sa date de fin, comme `voteRefusal` le veut pour voter. */
export function isPollOpen(
  week: Pick<VoteWeekRow, 'is_current' | 'ends_at'>,
  now: Date = new Date(),
): boolean {
  if (!week.is_current) return false;
  return !week.ends_at || new Date(week.ends_at).getTime() > now.getTime();
}

/**
 * Le corps rendu à l'app. Les compteurs ne gardent que les réponses du
 * sondage ; les résultats ne viennent qu'avec le vote du compte, comme sur le
 * site (D7), clos ou non. Un vote pour une réponse retirée depuis ne compte
 * pas comme un vote.
 */
export function appPollBody(
  week: AppPollWeekRow,
  counts: VoteCounts,
  myVote: string | null,
  now: Date = new Date(),
): AppPoll {
  const options = cleanOptions(week.options);
  const known = knownCounts(counts, options);
  const vote = myVote && options.some((option) => option.id === myVote) ? myVote : null;
  return {
    id: week.id,
    weekTag: week.week_tag,
    question: week.question,
    options,
    endsAt: week.ends_at,
    open: isPollOpen(week, now),
    total: Object.values(known).reduce((sum, votes) => sum + votes, 0),
    myVote: vote,
    results: vote
      ? options.map((option) => ({ id: option.id, votes: known[option.id] ?? 0 }))
      : null,
  };
}

/** Le corps d'un vote, `{ weekId, optionId }`, ou `null` s'il est mal formé. */
export function parseVoteBody(body: unknown): { weekId: string; optionId: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { weekId, optionId } = body as Record<string, unknown>;
  if (!isUuid(weekId)) return null;
  if (typeof optionId !== 'string' || optionId.length === 0 || optionId.length > OPTION_ID_MAX) {
    return null;
  }
  return { weekId, optionId };
}

/** Le code HTTP d'un refus de `voteRefusal` : 409 pour un sondage clos, 400 sinon. */
export function refusalStatus(refusal: 'invalid' | 'closed'): 400 | 409 {
  return refusal === 'closed' ? 409 : 400;
}

// ---------------------------------------------------------------------------
// Lectures et écriture, en service-role.

type Read<T> = { ok: true; value: T } | { ok: false };

function failed(what: string, error: { code?: string; message: string }): { ok: false } {
  console.error(`[thermometre] app, ${what} refusée par la base : ${error.code} ${error.message}`);
  return { ok: false };
}

export async function readWeek(
  supabase: AdminClient,
  filter: { current: true } | { id: string },
): Promise<Read<AppPollWeekRow | null>> {
  const query = supabase.from('landing_vote_weeks').select(WEEK_COLUMNS);
  const { data, error } = await (
    'id' in filter ? query.eq('id', filter.id) : query.eq('is_current', true)
  ).maybeSingle();
  if (error) return failed('lecture du sondage', error);
  return { ok: true, value: (data as unknown as AppPollWeekRow | null) ?? null };
}

export async function readCounts(supabase: AdminClient, weekId: string): Promise<Read<VoteCounts>> {
  const { data, error } = await supabase
    .from('landing_vote_results')
    .select('option_id, votes')
    .eq('week_id', weekId);
  if (error) return failed('lecture des résultats', error);
  const rows = (data ?? []) as unknown as { option_id: string; votes: number }[];
  return { ok: true, value: Object.fromEntries(rows.map((r) => [r.option_id, Number(r.votes)])) };
}

export async function readMyVote(
  supabase: AdminClient,
  weekId: string,
  userId: string,
): Promise<Read<string | null>> {
  const { data, error } = await supabase
    .from('landing_vote_responses')
    .select('option_id')
    .eq('week_id', weekId)
    .eq('app_user_id', userId)
    .maybeSingle();
  if (error) return failed('lecture du vote', error);
  return { ok: true, value: data?.option_id ?? null };
}

/**
 * Crée ou remplace la réponse du compte (D11) : une ligne par compte et par
 * sondage, `voted_at` garde le premier vote, `updated_at` le dernier.
 */
export async function saveAppVote(
  supabase: AdminClient,
  vote: { weekId: string; optionId: string; userId: string },
  now: Date = new Date(),
): Promise<boolean> {
  const { error } = await supabase.from('landing_vote_responses').upsert(
    {
      week_id: vote.weekId,
      option_id: vote.optionId,
      app_user_id: vote.userId,
      updated_at: now.toISOString(),
    },
    { onConflict: 'week_id,app_user_id' },
  );
  if (error) {
    failed('écriture du vote', error);
    return false;
  }
  return true;
}
