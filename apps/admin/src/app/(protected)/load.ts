import 'server-only';
import { parisDay } from '@/lib/codes';
import { addDays } from '@/lib/frequentation';
import { createServerClient } from '@/lib/supabase/server';

/** Ce que montre l'accueil, pour l'écran et pour l'outil de Claude. */
export async function loadDashboard() {
  const supabase = await createServerClient();
  const today = parisDay(new Date());

  // Listings limités pour la home (plus de détails dans /events et /polls).
  const [
    eventsRes,
    pollsRes,
    voteResults,
    subscribersRes,
    linksRes,
    showEpisodesRes,
    podcastEpisodesRes,
  ] = await Promise.all([
    supabase
      .from('landing_events')
      .select('id, date, title, status', { count: 'exact' })
      // À partir d'aujourd'hui, ou en cours : un salon dure quelques jours, une semaine au plus.
      .or(`date.gte.${today},and(status.eq.live,date.gte.${addDays(today, -7)})`)
      .neq('status', 'done')
      .order('date', { ascending: true })
      .limit(5),
    supabase
      .from('landing_vote_weeks')
      .select('id, week_tag, question, is_current, ends_at')
      .order('starts_at', { ascending: false })
      .limit(5),
    supabase.from('landing_vote_results').select('option_id, votes'),
    // Les inscrits confirmés seulement (docs/NEWSLETTER.md, D9).
    supabase
      .from('landing_newsletter_subscribers')
      .select('id', { count: 'exact', head: true })
      .not('confirmed_at', 'is', null),
    supabase.from('landing_links').select('id, enabled', { count: 'exact' }),
    supabase
      .from('landing_show_episodes')
      .select('id, slug, title, season, episode_number, status, published_at')
      .order('season', { ascending: false })
      .order('episode_number', { ascending: false, nullsFirst: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(5),
    supabase
      .from('landing_podcast_episodes')
      .select('id, slug, title, season, episode_number, status, published_at')
      .order('season', { ascending: false })
      .order('episode_number', { ascending: false, nullsFirst: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(5),
  ]);

  const totalVotes = (voteResults.data ?? []).reduce(
    (sum, r) => sum + ((r as unknown as { votes: number }).votes ?? 0),
    0,
  );
  const linksTotal = linksRes.count ?? 0;
  const linksEnabled = (linksRes.data ?? []).filter(
    (l) => (l as unknown as { enabled: boolean }).enabled,
  ).length;

  return {
    events: (eventsRes.data ?? []) as unknown as UpcomingEvent[],
    upcoming: eventsRes.count ?? 0,
    polls: (pollsRes.data ?? []) as unknown as RecentPoll[],
    totalVotes,
    subscribers: subscribersRes.count ?? 0,
    linksTotal,
    linksEnabled,
    showEpisodes: showEpisodesRes.data ?? [],
    podcastEpisodes: podcastEpisodesRes.data ?? [],
  };
}

type UpcomingEvent = { id: string; date: string; title: string; status: 'live' | 'soon' | 'done' };
type RecentPoll = { id: string; week_tag: string; question: string; is_current: boolean };
