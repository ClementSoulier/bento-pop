import { cache } from 'react';
import { createAnonServerClient } from '@/lib/supabase/server';
import { isAudioPlatform, type AudioPlatform } from '@/lib/podcast-platform';
import {
  PODCAST_API_SELECT,
  SHOW_API_SELECT,
  type EpisodeRows,
  type PodcastEpisodeRow,
  type ShowEpisodeRow,
} from '@/lib/episodes-api';

export type EpisodeGuest = {
  name: string;
  role?: string;
  photo_url?: string;
};

export type EpisodeMentionType = 'game' | 'movie' | 'series' | 'book' | 'other';

export type EpisodeMention = {
  type: EpisodeMentionType;
  title: string;
  url?: string;
  cover_url?: string;
};

export type EpisodeChapter = {
  label: string;
  start_seconds: number;
};

export type EpisodeHostPhoto =
  | { kind: 'image'; url: string; initials: string }
  | { kind: 'gradient'; from: string; to: string; initials: string };

export type EpisodeHost = {
  id: string;
  name: string;
  nick: string;
  initials: string;
  photo: EpisodeHostPhoto;
};

export type ShowEpisode = {
  id: string;
  slug: string;
  title: string;
  description: string;
  youtubeId: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  publishedAt: string | null;
  season: number;
  episodeNumber: number | null;
  displayOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
  guests: EpisodeGuest[];
  mentions: EpisodeMention[];
  chapters: EpisodeChapter[];
  hosts: EpisodeHost[];
};

export type PodcastEpisode = Omit<ShowEpisode, 'youtubeId'> & {
  /** Identifiant de l'épisode sur `audioPlatform`. */
  audioEpisodeId: string;
  audioPlatform: AudioPlatform;
  /** Id de l'émission — seul Apple Podcasts en a besoin. */
  audioShowId: string;
  /** Notre propre fichier, celui du flux RSS : vide tant qu'il n'est pas déposé. */
  audioUrl: string;
  /** Image carrée des applis d'écoute, reprise par le lecteur. */
  audioImageUrl: string;
};

const SHOW_SELECT =
  'id, slug, title, description, youtube_id, thumbnail_url, duration_seconds, published_at, season, episode_number, display_order, seo_title, seo_description, guests, mentions, chapters, landing_show_episode_hosts(display_order, landing_team(id, name, nick, initials, photo_kind, photo_from, photo_to, photo_url))';

const PODCAST_SELECT =
  'id, slug, title, description, spotify_episode_id, audio_platform, audio_show_id, audio_url, audio_image_url, thumbnail_url, duration_seconds, published_at, season, episode_number, display_order, seo_title, seo_description, guests, mentions, chapters, landing_podcast_episode_hosts(display_order, landing_team(id, name, nick, initials, photo_kind, photo_from, photo_to, photo_url))';

export type DbTeamMember = {
  id: string;
  name: string;
  nick: string;
  initials: string;
  photo_kind: 'gradient' | 'image';
  photo_from: string | null;
  photo_to: string | null;
  photo_url: string | null;
};

type DbHostJoin<K extends string> = Record<
  K,
  Array<{
    display_order: number;
    landing_team: DbTeamMember | DbTeamMember[] | null;
  }>
>;

type DbShowRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  youtube_id: string;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  published_at: string | null;
  season: number;
  episode_number: number | null;
  display_order: number;
  seo_title: string | null;
  seo_description: string | null;
  guests: EpisodeGuest[] | null;
  mentions: EpisodeMention[] | null;
  chapters: EpisodeChapter[] | null;
} & DbHostJoin<'landing_show_episode_hosts'>;

type DbPodcastRow = Omit<DbShowRow, 'youtube_id' | 'landing_show_episode_hosts'> & {
  spotify_episode_id: string;
  audio_platform: string | null;
  audio_show_id: string | null;
  audio_url: string | null;
  audio_image_url: string | null;
} & DbHostJoin<'landing_podcast_episode_hosts'>;

export function mapHosts(
  rows: Array<{ display_order: number; landing_team: DbTeamMember | DbTeamMember[] | null }>,
): EpisodeHost[] {
  return rows
    .slice()
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((r) => {
      const t = r.landing_team;
      if (!t) return [];
      // PostgREST renvoie un objet (FK 1-1) ou un tableau selon le contexte ; on couvre les deux.
      const list = Array.isArray(t) ? t : [t];
      return list.map((m): EpisodeHost => {
        const photo: EpisodeHostPhoto =
          m.photo_kind === 'image' && m.photo_url
            ? { kind: 'image', url: m.photo_url, initials: m.initials }
            : {
                kind: 'gradient',
                from: m.photo_from ?? '#2a3142',
                to: m.photo_to ?? '#4a5266',
                initials: m.initials,
              };
        return { id: m.id, name: m.name, nick: m.nick, initials: m.initials, photo };
      });
    });
}

function mapShowRow(r: DbShowRow): ShowEpisode {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description ?? '',
    youtubeId: r.youtube_id,
    thumbnailUrl: r.thumbnail_url,
    durationSeconds: r.duration_seconds,
    publishedAt: r.published_at,
    season: r.season,
    episodeNumber: r.episode_number,
    displayOrder: r.display_order,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    guests: r.guests ?? [],
    mentions: r.mentions ?? [],
    chapters: r.chapters ?? [],
    hosts: mapHosts(r.landing_show_episode_hosts ?? []),
  };
}

function mapPodcastRow(r: DbPodcastRow): PodcastEpisode {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description ?? '',
    audioEpisodeId: r.spotify_episode_id,
    audioPlatform: isAudioPlatform(r.audio_platform) ? r.audio_platform : 'spotify',
    audioShowId: r.audio_show_id ?? '',
    audioUrl: r.audio_url ?? '',
    audioImageUrl: r.audio_image_url ?? '',
    thumbnailUrl: r.thumbnail_url,
    durationSeconds: r.duration_seconds,
    publishedAt: r.published_at,
    season: r.season,
    episodeNumber: r.episode_number,
    displayOrder: r.display_order,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    guests: r.guests ?? [],
    mentions: r.mentions ?? [],
    chapters: r.chapters ?? [],
    hosts: mapHosts(r.landing_podcast_episode_hosts ?? []),
  };
}

/**
 * Filtre PostgREST `.or(...)` de visibilité publique : un épisode `published`
 * n'apparaît que si sa date de publication est absente ou déjà passée. Régler
 * `published_at` dans le futur revient donc à programmer la mise en ligne.
 *
 * Calculé à l'appel : les pages listes sont `force-dynamic` (réévalué à chaque
 * requête) ; les pages détail sont en ISR (réévalué à chaque revalidation).
 */
function publicVisibilityFilter(): string {
  return `published_at.is.null,published_at.lte.${new Date().toISOString()}`;
}

// ============================================================
// Loaders : émissions YouTube
// ============================================================

export const getShowEpisodes = cache(async (): Promise<ShowEpisode[]> => {
  const supabase = createAnonServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('landing_show_episodes')
    .select(SHOW_SELECT)
    .eq('status', 'published')
    .or(publicVisibilityFilter())
    .order('season', { ascending: false })
    .order('episode_number', { ascending: false, nullsFirst: false })
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error || !data) return [];
  return (data as unknown as DbShowRow[]).map(mapShowRow);
});

export const getShowEpisodeBySlug = cache(async (slug: string): Promise<ShowEpisode | null> => {
  const supabase = createAnonServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('landing_show_episodes')
    .select(SHOW_SELECT)
    .eq('status', 'published')
    .or(publicVisibilityFilter())
    .eq('slug', slug)
    .maybeSingle();

  if (error || !data) return null;
  return mapShowRow(data as unknown as DbShowRow);
});

// ============================================================
// Loaders : podcasts (Spotify / Deezer / Apple Podcasts)
// ============================================================

export const getPodcastEpisodes = cache(async (): Promise<PodcastEpisode[]> => {
  const supabase = createAnonServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('landing_podcast_episodes')
    .select(PODCAST_SELECT)
    .eq('status', 'published')
    .or(publicVisibilityFilter())
    .order('season', { ascending: false })
    .order('episode_number', { ascending: false, nullsFirst: false })
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error || !data) return [];
  return (data as unknown as DbPodcastRow[]).map(mapPodcastRow);
});

export const getPodcastEpisodeBySlug = cache(
  async (slug: string): Promise<PodcastEpisode | null> => {
    const supabase = createAnonServerClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('landing_podcast_episodes')
      .select(PODCAST_SELECT)
      .eq('status', 'published')
      .or(publicVisibilityFilter())
      .eq('slug', slug)
      .maybeSingle();

    if (error || !data) return null;
    return mapPodcastRow(data as unknown as DbPodcastRow);
  },
);

/**
 * Dernier épisode YouTube disponible, pour la vidéo du bento de la home.
 *
 * « Disponible » = mêmes règles de visibilité que le catalogue, donc un
 * épisode programmé n'apparaît qu'à son heure. Le plus récent par date de
 * publication ; à date égale ou absente, l'ordre du catalogue départage.
 * Sélection légère : ni invités ni animateurs, le bento n'en affiche rien.
 */
export type LatestShowEpisode = Pick<
  ShowEpisode,
  'slug' | 'title' | 'youtubeId' | 'durationSeconds' | 'season' | 'episodeNumber'
>;

export const getLatestShowEpisode = cache(async (): Promise<LatestShowEpisode | null> => {
  const supabase = createAnonServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('landing_show_episodes')
    .select('slug, title, youtube_id, duration_seconds, season, episode_number')
    .eq('status', 'published')
    .or(publicVisibilityFilter())
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('season', { ascending: false })
    .order('episode_number', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as unknown as Pick<
    DbShowRow,
    'slug' | 'title' | 'youtube_id' | 'duration_seconds' | 'season' | 'episode_number'
  >;
  return {
    slug: row.slug,
    title: row.title,
    youtubeId: row.youtube_id,
    durationSeconds: row.duration_seconds,
    season: row.season,
    episodeNumber: row.episode_number,
  };
});

/**
 * La pochette de l'émission, pour un podcast sans la sienne : tous en ont une au
 * 3 décembre 2026, elle n'est donc lue qu'au besoin. Illisible, l'épisode s'en
 * passe : la route répond quand même.
 */
async function getPodcastCoverUrl(
  supabase: NonNullable<ReturnType<typeof createAnonServerClient>>,
): Promise<string | null> {
  const { data } = await supabase
    .from('landing_podcast_settings')
    .select('image_url')
    .limit(1)
    .maybeSingle<{ image_url: string | null }>();
  return data?.image_url ?? null;
}

/**
 * Les épisodes que l'app range dans « La table », pour `/api/episodes`.
 * Chantier 19.
 *
 * Mêmes règles de visibilité que le catalogue, sélection légère : les seules
 * colonnes de la carte du fil et, pour un podcast, de son lecteur (chantier
 * 37). **`null` quand la base ne répond pas**, là où
 * les chargeurs du catalogue rendent une liste vide : la route doit dire 503,
 * pas « aucun épisode », qu'un cache garderait une minute pour une vérité.
 */
export async function getApiEpisodeRows(): Promise<EpisodeRows | null> {
  const supabase = createAnonServerClient();
  if (!supabase) return null;

  const visibility = publicVisibilityFilter();
  const [shows, podcasts] = await Promise.all([
    supabase
      .from('landing_show_episodes')
      .select(SHOW_API_SELECT)
      .eq('status', 'published')
      .or(visibility)
      .order('published_at', { ascending: false, nullsFirst: false }),
    supabase
      .from('landing_podcast_episodes')
      .select(PODCAST_API_SELECT)
      .eq('status', 'published')
      .or(visibility)
      .order('published_at', { ascending: false, nullsFirst: false }),
  ]);

  if (shows.error || podcasts.error || !shows.data || !podcasts.data) return null;
  const podcastRows = podcasts.data as unknown as PodcastEpisodeRow[];
  return {
    shows: shows.data as unknown as ShowEpisodeRow[],
    podcasts: podcastRows,
    podcastCoverUrl: podcastRows.some((row) => !row.audio_image_url)
      ? await getPodcastCoverUrl(supabase)
      : null,
  };
}
