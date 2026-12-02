import { withAbortTimeout } from './abort-timeout';
import { EPISODES_STALE_MS, EPISODES_TIMEOUT_MS, parseUrl, timeOf } from './episodes';
import { relativeDate } from './relative-date';

/**
 * Les articles du blog de bento-pop.com dans « La table ». Chantier 36, lot 2.
 *
 * Ils viennent de la landing, `GET /api/blog`, et jamais de sa base (D10),
 * comme les épisodes du 19. L'app n'en garde que ce qu'elle peut afficher : un
 * article dont un champ manque est écarté, seul, jamais la liste ; une
 * couverture qui n'est pas en https est oubliée, la carte prend l'aplat jaune
 * (D12). Et la landing en panne laisse le fil sans article, sans message :
 * c'est à l'écran de traiter l'erreur levée ici comme une liste vide.
 *
 * Tout ici est pur, `fetch`, l'heure et l'adresse de la landing injectés,
 * pour être testé dans node. L'adresse réelle vient de `landing-url.ts`.
 */

export type ArticleCategory = { slug: string; name: string };

export type FeedArticle = {
  /** Clé de liste, distincte de celles des bentos et des épisodes : `article:<id>`. */
  key: string;
  /** Ce qui le distingue d'un épisode dans les contenus du site (`feed-merge.ts`). */
  kind: 'article';
  id: string;
  slug: string;
  title: string;
  /** Le chapô, vide s'il n'y en a pas. */
  excerpt: string;
  /** Toujours en `https`, ou `null` : la carte prend alors l'aplat jaune. */
  coverUrl: string | null;
  coverAlt: string;
  category: ArticleCategory | null;
  /** Telle que la landing la rend : ISO 8601 en UTC, à la milliseconde. */
  publishedAt: string;
  /** La même, en millisecondes, pour la fusion avec les bentos. */
  publishedAtMs: number;
  readingMinutes: number;
};

export const ARTICLES_QUERY_KEY = ['articles'] as const;

/** Le délai et la fraîcheur des épisodes : les deux viennent de la même landing. */
export const ARTICLES_TIMEOUT_MS = EPISODES_TIMEOUT_MS;
export const ARTICLES_STALE_MS = EPISODES_STALE_MS;

/** Le motif des adresses d'articles du back-office. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** Une adresse d'article que la landing peut servir. */
export function isArticleSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200 && SLUG_PATTERN.test(value);
}

/** Une adresse d'image en `https`, la seule que l'app charge, ou `null`. */
export function httpsImageUrl(raw: unknown): string | null {
  if (!nonEmpty(raw)) return null;
  return parseUrl(raw)?.protocol === 'https' ? raw : null;
}

function parseCategory(raw: unknown): ArticleCategory | null {
  if (!raw || typeof raw !== 'object') return null;
  const { slug, name } = raw as Record<string, unknown>;
  return nonEmpty(slug) && nonEmpty(name) ? { slug, name: name.trim() } : null;
}

/** Au moins une minute, en entier. */
function readingMinutesOf(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(1, Math.round(raw)) : 1;
}

/** Un article de la liste, vérifié champ par champ, ou `null`. */
export function parseArticle(raw: unknown): FeedArticle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!nonEmpty(r.id) || !isArticleSlug(r.slug) || !nonEmpty(r.title) || !nonEmpty(r.publishedAt))
    return null;
  const publishedAtMs = timeOf(r.publishedAt);
  if (Number.isNaN(publishedAtMs)) return null;

  return {
    key: `article:${r.id}`,
    kind: 'article',
    id: r.id,
    slug: r.slug,
    title: r.title.trim(),
    excerpt: typeof r.excerpt === 'string' ? r.excerpt.trim() : '',
    coverUrl: httpsImageUrl(r.coverUrl),
    coverAlt: typeof r.coverAlt === 'string' ? r.coverAlt.trim() : '',
    category: parseCategory(r.category),
    publishedAt: r.publishedAt,
    publishedAtMs,
    readingMinutes: readingMinutesOf(r.readingMinutes),
  };
}

/** Du plus récent au plus ancien ; à date égale, l'identifiant. */
export function compareArticles(a: FeedArticle, b: FeedArticle): number {
  return b.publishedAtMs - a.publishedAtMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** La réponse de la route : les articles valides, sans doublon, dans l'ordre. */
export function parseArticles(body: unknown): FeedArticle[] {
  const list =
    body && typeof body === 'object' ? (body as { articles?: unknown }).articles : undefined;
  if (!Array.isArray(list)) return [];
  const byKey = new Map<string, FeedArticle>();
  for (const raw of list) {
    const article = parseArticle(raw);
    if (article && !byKey.has(article.key)) byKey.set(article.key, article);
  }
  return [...byKey.values()].sort(compareArticles);
}

/** Charge les articles. Lève sur un statut d'erreur : React Query garde la valeur d'avant. */
export async function loadArticles(
  fetchFn: typeof fetch,
  landingUrl: string,
  signal?: AbortSignal,
): Promise<FeedArticle[]> {
  const res = await fetchFn(`${landingUrl}/api/blog`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`Articles load failed: ${res.status}`);
  return parseArticles(await res.json());
}

/**
 * Options de `useQuery`, celles des épisodes : 5 minutes de fraîcheur, aucun
 * réessai, une panne se lit comme « pas d'article ». Le délai est un
 * paramètre pour les tests.
 */
export function articlesQueryOptions(
  fetchFn: typeof fetch,
  landingUrl: string,
  timeoutMs: number = ARTICLES_TIMEOUT_MS,
) {
  return {
    queryKey: ARTICLES_QUERY_KEY,
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<FeedArticle[]> =>
      withAbortTimeout((attempt) => loadArticles(fetchFn, landingUrl, attempt), timeoutMs, signal),
    staleTime: ARTICLES_STALE_MS,
    retry: false,
  };
}

/** « 4 min », la durée de lecture de la carte et de l'écran. */
export function readingTimeLabel(minutes: number): string {
  return `${minutes} min`;
}

/** « Lire l'article · 4 min », le pied de la carte. */
export function articleActionLabel(article: Pick<FeedArticle, 'readingMinutes'>): string {
  return `Lire l’article · ${readingTimeLabel(article.readingMinutes)}`;
}

/**
 * L'auteur d'un article dans l'en-tête du post, comme celui d'un épisode
 * (D3 du 33) : le point médian sépare déjà l'auteur de la date en dessous.
 */
export const ARTICLE_AUTHOR = 'Bento Pop - Le blog';

/**
 * Le libellé de la carte, d'un seul élément (§5.1) : « Article du blog :
 * titre, Jeux vidéo, il y a 2 jours, 4 minutes de lecture ».
 */
export function articleAccessibilityLabel(article: FeedArticle, now?: number): string {
  const minutes = article.readingMinutes;
  return [
    `Article du blog : ${article.title}`,
    article.category?.name ?? '',
    relativeDate(article.publishedAt, now),
    `${minutes} minute${minutes > 1 ? 's' : ''} de lecture`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** L'indication d'accessibilité : l'article reste dans l'app. */
export const ARTICLE_OPEN_HINT = 'S’ouvre dans l’app.';
