import 'server-only';
import { createServerClient } from '@/lib/supabase/server';

/**
 * Les épisodes du site (« Émissions », `landing_show_episodes`), pour choisir
 * celui d'un code (§7.2). Les deux bases sont séparées : le code recopie
 * l'identifiant, la saison, le numéro et le titre (D5, D25).
 */
export type SiteEpisodeOption = {
  id: string;
  number: number | null;
  season: number;
  title: string;
  publishedAt: string | null;
  published: boolean;
};

type Row = {
  id: string;
  title: string;
  episode_number: number | null;
  season: number;
  published_at: string | null;
  status: 'draft' | 'published';
};

const COLUMNS = 'id, title, episode_number, season, published_at, status';

const option = (r: Row): SiteEpisodeOption => ({
  id: r.id,
  number: r.episode_number,
  season: r.season,
  title: r.title,
  publishedAt: r.published_at,
  published: r.status === 'published',
});

/** Tous les épisodes, les plus récents d'abord ; `null` si le site ne répond pas. */
export async function loadSiteEpisodes(): Promise<SiteEpisodeOption[] | null> {
  const site = await createServerClient();
  const { data, error } = await site
    .from('landing_show_episodes')
    .select(COLUMNS)
    .order('published_at', { ascending: false, nullsFirst: true })
    .order('episode_number', { ascending: false, nullsFirst: false });
  if (error) return null;
  return ((data ?? []) as unknown as Row[]).map(option);
}

/** Un épisode, relu côté serveur au moment d'écrire le code. */
export async function loadSiteEpisode(id: string): Promise<SiteEpisodeOption | null> {
  const site = await createServerClient();
  const { data, error } = await site
    .from('landing_show_episodes')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return option(data as unknown as Row);
}
