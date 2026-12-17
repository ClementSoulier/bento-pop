import 'server-only';
import { createServerClient } from '@/lib/supabase/server';
import type { PollOption, PollRow } from './PollsClient';

type WeekRow = {
  id: string;
  week_tag: string;
  question: string;
  options: PollOption[];
  ends_at: string;
  is_current: boolean;
};

type ResultRow = { week_id: string; option_id: string; votes: number };

/** Les sondages et leurs votes, pour l'écran et pour les outils de Claude. */
export async function loadPolls() {
  const supabase = await createServerClient();
  const [weeksRes, resultsRes] = await Promise.all([
    supabase
      .from('landing_vote_weeks')
      .select('id, week_tag, question, options, ends_at, is_current')
      .order('starts_at', { ascending: false }),
    supabase.from('landing_vote_results').select('week_id, option_id, votes'),
  ]);

  const weeks = (weeksRes.data ?? []) as unknown as WeekRow[];
  const results = (resultsRes.data ?? []) as unknown as ResultRow[];
  const totals = new Map<string, number>();
  for (const r of results) {
    totals.set(r.week_id, (totals.get(r.week_id) ?? 0) + (r.votes ?? 0));
  }

  const polls: PollRow[] = weeks.map((w) => ({
    id: w.id,
    week_tag: w.week_tag,
    question: w.question,
    options: w.options ?? [],
    ends_at: w.ends_at,
    is_current: w.is_current,
    total_votes: totals.get(w.id) ?? 0,
  }));

  return { polls, results, error: weeksRes.error ?? resultsRes.error };
}
