/**
 * Les épisodes que l'app range dans « La table », servis par `/api/episodes`.
 * Chantier 19.
 *
 * L'app ne lit pas la base de la landing : la date de publication n'y est
 * appliquée que par le code de la landing, pas par la RLS, et la lire de
 * l'app montrerait les épisodes programmés avant leur sortie. Elle passe donc
 * par cette route, qui ne rend que ce qu'elle affiche (D11) : ni invités, ni
 * animateurs, ni œuvres citées.
 *
 * Depuis le chantier 37, un podcast porte en plus de quoi être écouté dans
 * l'app : son fichier, sa pochette, sa description et ses chapitres. Les
 * versions d'avant ignorent ces champs (D13 du 37).
 *
 * Tout ici est pur, l'heure et l'adresse du site comprises, pour être testé
 * sans réseau. Un épisode sans date ou programmé est écarté, seul, jamais la
 * liste (D6). Un épisode que sa plateforme n'a pas encore repris garde sa
 * place, et s'ouvre sur sa page du site (D13).
 */
import { youtubeThumbnail } from './episodes';
import { isOptimizableImage } from './images';
import { isRealEpisodeId } from './podcast-player';
import { isAudioPlatform, resolveAudioPlatform, type AudioPlatform } from './podcast-platform';

/** Où mène le tap. `site` : la page de l'épisode sur bento-pop.com (D13). */
export type ApiEpisodePlatform = 'youtube' | AudioPlatform | 'site';

export type ApiEpisode = {
  id: string;
  kind: 'show' | 'podcast';
  slug: string;
  title: string;
  /** ISO 8601 en UTC, à la milliseconde. */
  publishedAt: string;
  season: number;
  episodeNumber: number | null;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  platform: ApiEpisodePlatform;
  /** L'adresse qu'ouvre le tap : la vidéo, la page de l'épisode sur sa plateforme, ou sur le site. */
  openUrl: string;
} & Partial<ApiPodcastAudio>;

/** Ce qu'un podcast, et lui seul, porte pour être écouté dans l'app (chantier 37, §6). */
export type ApiPodcastAudio = {
  /** Le fichier, en `https`. La page du site le joue aux mêmes conditions (D30 du 37). */
  audioUrl: string | null;
  /** La pochette carrée, réduite par l'optimiseur du site quand il l'accepte (D31 et D43 du 37). */
  coverUrl: string | null;
  /** Du texte brut, celui de la page du site (D29 du 37). Vide sans description. */
  description: string;
  chapters: ApiChapter[];
};

export type ApiChapter = { label: string; startSeconds: number };

/** Les colonnes lues pour une émission, et rien de plus. */
export const SHOW_API_SELECT =
  'id, slug, title, youtube_id, thumbnail_url, duration_seconds, published_at, season, episode_number';

/** Les colonnes lues pour un podcast, et rien de plus. */
export const PODCAST_API_SELECT =
  'id, slug, title, spotify_episode_id, audio_platform, audio_show_id, thumbnail_url, duration_seconds, published_at, season, episode_number, audio_url, audio_image_url, description, audio_description, chapters';

export type ShowEpisodeRow = {
  id: string;
  slug: string;
  title: string;
  youtube_id: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  published_at: string | null;
  season: number;
  episode_number: number | null;
};

export type PodcastEpisodeRow = {
  id: string;
  slug: string;
  title: string;
  spotify_episode_id: string | null;
  audio_platform: string | null;
  audio_show_id: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  published_at: string | null;
  season: number;
  episode_number: number | null;
  audio_url: string | null;
  audio_image_url: string | null;
  description: string | null;
  audio_description: string | null;
  /** `[{label, start_seconds}]`, en JSON : relu entrée par entrée. */
  chapters: unknown;
};

export type EpisodeRows = {
  shows: ShowEpisodeRow[];
  podcasts: PodcastEpisodeRow[];
  /** La pochette de l'émission, pour un podcast qui n'a pas la sienne. */
  podcastCoverUrl?: string | null;
};

/**
 * Un identifiant de vidéo YouTube : onze caractères, lettres, chiffres, `-`
 * et `_`. « A_REMPLACER », le marqueur des fiches dont on ne connaît pas
 * encore l'identifiant, en a justement onze : il est écarté à part.
 */
function isRealYoutubeId(id: string): boolean {
  return /^[A-Za-z0-9_-]{11}$/.test(id) && id !== 'A_REMPLACER' && !id.startsWith('TODO_');
}

/**
 * La date de publication, ramenée à l'ISO en UTC, ou `null` si elle manque,
 * ne se lit pas, ou n'est pas encore passée. La base écarte déjà les épisodes
 * programmés ; refaire le test ici ne coûte rien et ne dépend plus d'elle.
 */
export function publishedAtOf(raw: string | null, now: number): string | null {
  if (!raw) return null;
  const time = Date.parse(raw);
  if (Number.isNaN(time) || time > now) return null;
  return new Date(time).toISOString();
}

/** Une durée exploitable, ou `null` : la carte n'affiche alors aucune durée. */
function durationOf(seconds: number | null): number | null {
  return seconds != null && Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null;
}

/** Une vignette en `https`, la seule que l'app chargera, ou `null`. */
export function httpsUrl(raw: string | null): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

/**
 * La largeur demandée à l'optimiseur, dans `deviceSizes` de `next.config.ts` :
 * la carte du fil fait 1 026 pixels de large sur un iPhone 17 Pro (D43 du 37).
 */
const COVER_WIDTH = 1080;

/**
 * La pochette, par l'optimiseur du site quand il sert son hôte : 91 Ko au plus
 * mesurés, au lieu de 431 Ko à 3,3 Mo. Sinon brute, en `https`, ou `null`.
 */
export function coverUrlOf(raw: string | null | undefined, siteUrl: string): string | null {
  const url = httpsUrl(raw ?? null);
  if (!url || !isOptimizableImage(url)) return url;
  const site = siteUrl.replace(/\/$/, '');
  return `${site}/_next/image?url=${encodeURIComponent(url)}&w=${COVER_WIDTH}&q=75`;
}

/** Au-delà, la description est coupée : la plus longue en fait 2 390 (3 décembre 2026). */
const DESCRIPTION_LIMIT = 4000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Le texte d'une description en HTML : celle qu'on donne aux plateformes. */
export function textOfHtml(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|([a-z]+));/gi, (whole, code?: string, name?: string) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? whole;
      const point = Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** La description de la page, sinon celle des plateformes sans ses balises (D29 du 37). */
export function descriptionOf(page: string | null, platforms: string | null): string {
  const text = page?.replace(/\r\n?/g, '\n').trim() || textOfHtml(platforms ?? '');
  if (text.length <= DESCRIPTION_LIMIT) return text;
  return `${text.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
}

/** Les chapitres lisibles, dans l'ordre, et dans l'épisode quand sa durée est connue. */
export function chaptersOf(raw: unknown, durationSeconds: number | null): ApiChapter[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry: unknown): ApiChapter[] => {
      const { label, start_seconds: start } = (entry ?? {}) as Record<string, unknown>;
      if (typeof label !== 'string' || !label.trim()) return [];
      if (typeof start !== 'number' || !Number.isFinite(start) || start < 0) return [];
      if (durationSeconds != null && start >= durationSeconds) return [];
      return [{ label: label.trim(), startSeconds: start }];
    })
    .sort((a, b) => a.startSeconds - b.startSeconds);
}

/** La page d'un épisode sur le site, qui le lit même sans plateforme. */
function sitePage(siteUrl: string, kind: ApiEpisode['kind'], slug: string): string {
  return `${siteUrl.replace(/\/$/, '')}/${kind === 'show' ? 'emissions' : 'podcasts'}/${encodeURIComponent(slug)}`;
}

export function showToApiEpisode(
  row: ShowEpisodeRow,
  now: number,
  siteUrl: string,
): ApiEpisode | null {
  const publishedAt = publishedAtOf(row.published_at, now);
  if (!publishedAt) return null;
  const youtubeId = row.youtube_id?.trim() ?? '';
  const known = isRealYoutubeId(youtubeId);
  return {
    id: row.id,
    kind: 'show',
    slug: row.slug,
    title: row.title,
    publishedAt,
    season: row.season,
    episodeNumber: row.episode_number,
    durationSeconds: durationOf(row.duration_seconds),
    // La vignette saisie au back-office, sinon celle de YouTube, comme la
    // carte d'épisode du site.
    thumbnailUrl: httpsUrl(row.thumbnail_url) ?? (known ? youtubeThumbnail(youtubeId, 'hq') : null),
    ...(known
      ? { platform: 'youtube' as const, openUrl: `https://www.youtube.com/watch?v=${youtubeId}` }
      : { platform: 'site' as const, openUrl: sitePage(siteUrl, 'show', row.slug) }),
  };
}

export function podcastToApiEpisode(
  row: PodcastEpisodeRow,
  now: number,
  siteUrl: string,
  podcastCoverUrl: string | null = null,
): ApiEpisode | null {
  const publishedAt = publishedAtOf(row.published_at, now);
  if (!publishedAt) return null;
  const episodeId = row.spotify_episode_id?.trim() ?? '';
  // Même défaut que la page du podcast, `mapPodcastRow` : Spotify.
  const platform: AudioPlatform = isAudioPlatform(row.audio_platform)
    ? row.audio_platform
    : 'spotify';
  const showId = row.audio_show_id?.trim() ?? '';
  const durationSeconds = durationOf(row.duration_seconds);
  // La règle de la page du podcast, `isRealEpisodeId` ; Apple Podcasts ne
  // retrouve en plus un épisode que par son émission.
  const known =
    isRealEpisodeId(platform, episodeId) && (platform !== 'apple' || /^\d+$/.test(showId));
  return {
    id: row.id,
    kind: 'podcast',
    slug: row.slug,
    title: row.title,
    publishedAt,
    season: row.season,
    episodeNumber: row.episode_number,
    durationSeconds,
    thumbnailUrl: httpsUrl(row.thumbnail_url),
    ...(known
      ? { platform, openUrl: resolveAudioPlatform({ platform, episodeId, showId }).pageUrl }
      : { platform: 'site' as const, openUrl: sitePage(siteUrl, 'podcast', row.slug) }),
    audioUrl: httpsUrl(row.audio_url),
    coverUrl: coverUrlOf(httpsUrl(row.audio_image_url) ?? podcastCoverUrl, siteUrl),
    description: descriptionOf(row.description, row.audio_description),
    chapters: chaptersOf(row.chapters, durationSeconds),
  };
}

/**
 * Émissions et podcasts mêlés, du plus récent au plus ancien. À date égale,
 * l'émission d'abord, puis l'identifiant : un ordre total, que l'app retrouve
 * d'un appel à l'autre.
 */
export function toApiEpisodes(rows: EpisodeRows, now: number, siteUrl: string): ApiEpisode[] {
  const episodes = [
    ...rows.shows.map((row) => showToApiEpisode(row, now, siteUrl)),
    ...rows.podcasts.map((row) =>
      podcastToApiEpisode(row, now, siteUrl, rows.podcastCoverUrl ?? null),
    ),
  ].filter((episode): episode is ApiEpisode => episode !== null);

  return episodes.sort(
    (a, b) =>
      b.publishedAt.localeCompare(a.publishedAt) ||
      (a.kind === b.kind ? 0 : a.kind === 'show' ? -1 : 1) ||
      a.id.localeCompare(b.id),
  );
}
