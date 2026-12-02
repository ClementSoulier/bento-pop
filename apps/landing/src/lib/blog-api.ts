/**
 * Les articles du blog que l'app range dans « La table » et dessine elle-même,
 * servis par `/api/blog` et `/api/blog/<slug>`. Chantier 36, cf.
 * `docs/UX-36-ARTICLES-LA-TABLE.md` §6.
 *
 * L'app ne lit pas la base du site, et ne doit pas la connaître (D10) : elle
 * passe par ces deux routes, sur le modèle de `/api/episodes`. La liste ne
 * rend que ce que la carte du fil affiche ; l'article rend en plus ses
 * auteurs, son document et ses épisodes liés.
 *
 * Le document est rendu tel que rangé : l'app le revalide à son tour, nœud
 * par nœud (D5). Seules les adresses d'images de la route passent au crible,
 * en `https` ou rien, comme les vignettes des épisodes.
 *
 * Tout ici est pur, l'heure et l'adresse du site comprises, pour être testé
 * sans réseau. Un article sans date ou programmé est écarté, seul, jamais la
 * liste : l'app ne saurait pas le ranger dans le fil (D19).
 */
import { asBlogDoc, type BlogDoc } from './blog/document';
import {
  PODCAST_API_SELECT,
  SHOW_API_SELECT,
  httpsUrl,
  podcastToApiEpisode,
  publishedAtOf,
  showToApiEpisode,
  type ApiEpisode,
  type PodcastEpisodeRow,
  type ShowEpisodeRow,
} from './episodes-api';

/** Le fil remonte deux à trois mois ; au-delà, le site (D11). */
export const BLOG_API_LIMIT = 30;

export type ApiArticleCategory = { slug: string; name: string };

/** Ce que la carte du fil affiche, et de quoi la ranger à sa date. */
export type ApiArticleSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** En `https`, ou `null` : la carte prend alors l'aplat jaune (D12). */
  coverUrl: string | null;
  coverAlt: string;
  category: ApiArticleCategory | null;
  /** ISO 8601 en UTC, à la milliseconde. */
  publishedAt: string;
  readingMinutes: number;
};

/** Le pseudo (`name`, « Dark Hifus ») et le rôle (`nick`, « Le Captain »). */
export type ApiArticleAuthor = { name: string; nick: string };

export type ApiArticle = ApiArticleSummary & {
  /** Dans l'ordre du back-office ; vide, l'app signe « Par Bento Pop ». */
  authors: ApiArticleAuthor[];
  content: BlogDoc;
  /** Les épisodes liés et visibles, au format de `/api/episodes`. */
  episodes: ApiEpisode[];
};

const CATEGORY_EMBED = 'landing_blog_categories(slug, name)';

/** Les colonnes lues pour la liste, et rien de plus. */
export const BLOG_API_SUMMARY_SELECT = `id, slug, title, excerpt, cover_url, cover_alt, published_at, reading_minutes, ${CATEGORY_EMBED}`;

/**
 * Les colonnes lues pour un article. Les épisodes liés portent leur statut :
 * la base les renvoie brouillons compris, c'est à la route de les écarter,
 * comme la page de l'article (`mapPost`).
 */
export const BLOG_API_POST_SELECT = `${BLOG_API_SUMMARY_SELECT}, content, landing_blog_post_authors(display_order, landing_team(name, nick)), landing_blog_post_episodes(display_order, landing_show_episodes(${SHOW_API_SELECT}, status), landing_podcast_episodes(${PODCAST_API_SELECT}, status))`;

type DbCategory = { slug: string; name: string };
type DbAuthor = { name: string; nick: string | null };
type EpisodeStatus = { status: string };

export type BlogSummaryRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  published_at: string | null;
  reading_minutes: number | null;
  landing_blog_categories: DbCategory | DbCategory[] | null;
};

export type BlogPostRow = BlogSummaryRow & {
  content: unknown;
  landing_blog_post_authors: Array<{
    display_order: number;
    landing_team: DbAuthor | DbAuthor[] | null;
  }> | null;
  landing_blog_post_episodes: Array<{
    display_order: number;
    landing_show_episodes: (ShowEpisodeRow & EpisodeStatus) | Array<ShowEpisodeRow & EpisodeStatus> | null;
    landing_podcast_episodes:
      | (PodcastEpisodeRow & EpisodeStatus)
      | Array<PodcastEpisodeRow & EpisodeStatus>
      | null;
  }> | null;
};

/** Le motif des adresses d'articles du back-office (`SLUG_PATTERN`). */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Une adresse d'article que la base peut connaître. Une autre répond 404
 * sans interroger la base.
 */
export function isBlogSlug(value: string): boolean {
  return value.length <= 200 && SLUG_PATTERN.test(value);
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

const byDisplayOrder = (a: { display_order: number }, b: { display_order: number }) =>
  a.display_order - b.display_order;

export function toApiArticleSummary(row: BlogSummaryRow, now: number): ApiArticleSummary | null {
  const publishedAt = publishedAtOf(row.published_at, now);
  if (!publishedAt) return null;
  const category = one(row.landing_blog_categories);
  const minutes = row.reading_minutes;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? '',
    coverUrl: httpsUrl(row.cover_url),
    coverAlt: row.cover_alt ?? '',
    category: category ? { slug: category.slug, name: category.name } : null,
    publishedAt,
    readingMinutes:
      minutes != null && Number.isFinite(minutes) ? Math.max(1, Math.round(minutes)) : 1,
  };
}

/**
 * Du plus récent au plus ancien. À date égale, l'identifiant : un ordre
 * total, que l'app retrouve d'un appel à l'autre.
 */
export function toApiArticleSummaries(rows: BlogSummaryRow[], now: number): ApiArticleSummary[] {
  return rows
    .map((row) => toApiArticleSummary(row, now))
    .filter((article): article is ApiArticleSummary => article !== null)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id))
    .slice(0, BLOG_API_LIMIT);
}

export function toApiArticle(row: BlogPostRow, now: number, siteUrl: string): ApiArticle | null {
  const summary = toApiArticleSummary(row, now);
  if (!summary) return null;

  const authors = (row.landing_blog_post_authors ?? [])
    .slice()
    .sort(byDisplayOrder)
    .flatMap((link): ApiArticleAuthor[] => {
      const member = one(link.landing_team);
      return member ? [{ name: member.name, nick: member.nick ?? '' }] : [];
    });

  // Un épisode lié en brouillon n'est jamais montré, et un épisode programmé
  // attend sa date, comme sur la page de l'article et dans `/api/episodes`.
  const episodes = (row.landing_blog_post_episodes ?? [])
    .slice()
    .sort(byDisplayOrder)
    .flatMap((link): ApiEpisode[] => {
      const show = one(link.landing_show_episodes);
      const podcast = one(link.landing_podcast_episodes);
      const episode =
        show?.status === 'published'
          ? showToApiEpisode(show, now, siteUrl)
          : podcast?.status === 'published'
            ? podcastToApiEpisode(podcast, now, siteUrl)
            : null;
      return episode ? [episode] : [];
    });

  return { ...summary, authors, content: asBlogDoc(row.content), episodes };
}
