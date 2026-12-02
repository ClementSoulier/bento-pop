import { withAbortTimeout } from './abort-timeout';
import { frenchSpacing, parseArticleDoc, type ArticleBlock } from './article-doc';
import {
  EPISODES_STALE_MS,
  EPISODES_TIMEOUT_MS,
  parseEpisode,
  parseUrl,
  timeOf,
  type FeedEpisode,
} from './episodes';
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
    title: frenchSpacing(r.title.trim()),
    excerpt: typeof r.excerpt === 'string' ? frenchSpacing(r.excerpt.trim()) : '',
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

/**
 * « 4 min », la durée de lecture de la carte et de l'écran, le nombre collé à
 * son unité par une insécable (D28) : sans elle, « 1 » restait seul en bout de
 * ligne au Pixel à 200 % (lot 4 du 36).
 */
export function readingTimeLabel(minutes: number): string {
  return `${minutes}\u00a0min`;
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

/* ------------------------------------------------------------------------ */
/* L'article entier (lot 3)                                                  */
/* ------------------------------------------------------------------------ */

/** Le pseudo (`name`, « Dark Hifus ») et le rôle (`nick`, « Le Captain »). */
export type ArticleAuthor = { name: string; nick: string };

/** L'article de `/api/blog/<slug>` : la carte, ses auteurs, son corps, ses épisodes. */
export type FullArticle = FeedArticle & {
  /** Dans l'ordre du back-office ; vide, l'article est signé « Bento Pop ». */
  authors: ArticleAuthor[];
  /** Le corps revalidé (D5), bloc par bloc. */
  body: ArticleBlock[];
  /** Les épisodes liés, dans l'ordre du back-office, chacun vérifié comme ceux du fil. */
  episodes: FeedEpisode[];
};

export const articleQueryKey = (slug: string) => ['article', slug] as const;

/**
 * Un article pèse plus qu'une liste : 10 s avant l'erreur et « Réessayer »,
 * le double du fil, qui ne fait qu'attendre ses épisodes.
 */
export const ARTICLE_TIMEOUT_MS = 10_000;

/**
 * La réponse de la route, `{ article }`, vérifiée comme la liste ; un auteur
 * sans nom ou un épisode invalide écarté seul. `null` si l'article lui-même
 * est illisible : l'écran le traite comme un article retiré.
 */
export function parseFullArticle(body: unknown, landingUrl: string): FullArticle | null {
  const raw =
    body && typeof body === 'object' ? (body as { article?: unknown }).article : undefined;
  const summary = parseArticle(raw);
  if (!summary) return null;
  const r = raw as Record<string, unknown>;

  const authors = (Array.isArray(r.authors) ? r.authors : []).flatMap((a): ArticleAuthor[] => {
    const author = a && typeof a === 'object' ? (a as Record<string, unknown>) : {};
    return nonEmpty(author.name)
      ? [
          {
            name: author.name.trim(),
            nick: typeof author.nick === 'string' ? author.nick.trim() : '',
          },
        ]
      : [];
  });
  const seen = new Set<string>();
  const episodes = (Array.isArray(r.episodes) ? r.episodes : []).flatMap((e): FeedEpisode[] => {
    const episode = parseEpisode(e, landingUrl);
    if (!episode || seen.has(episode.key)) return [];
    seen.add(episode.key);
    return [episode];
  });

  return { ...summary, authors, body: parseArticleDoc(r.content), episodes };
}

/**
 * Charge un article. `null` s'il n'est pas (ou plus) en ligne : la route
 * répond 404, ou l'adresse ne peut pas être celle d'un article, sans appel.
 * Lève sur toute autre erreur, que l'écran propose de réessayer.
 */
export async function loadArticle(
  fetchFn: typeof fetch,
  landingUrl: string,
  slug: string,
  signal?: AbortSignal,
): Promise<FullArticle | null> {
  if (!isArticleSlug(slug)) return null;
  const res = await fetchFn(`${landingUrl}/api/blog/${slug}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Article load failed: ${res.status}`);
  return parseFullArticle(await res.json(), landingUrl);
}

/** Options de `useQuery` pour l'écran de l'article : aucun réessai, l'écran a son bouton. */
export function articleQueryOptions(
  fetchFn: typeof fetch,
  landingUrl: string,
  slug: string,
  timeoutMs: number = ARTICLE_TIMEOUT_MS,
) {
  return {
    queryKey: articleQueryKey(slug),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<FullArticle | null> =>
      withAbortTimeout(
        (attempt) => loadArticle(fetchFn, landingUrl, slug, attempt),
        timeoutMs,
        signal,
      ),
    staleTime: ARTICLES_STALE_MS,
    retry: false,
  };
}

/** « Bento Pop », « Léa », « Léa et Thomas », « Léa, Thomas et Elda ». */
export function authorNames(authors: readonly ArticleAuthor[]): string {
  const names = authors.map((a) => a.name);
  if (names.length === 0) return 'Bento Pop';
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

const MONTHS_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const MONTHS_LONG = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/**
 * « 27 nov. 2026 », au jour de l'appareil ; « 27 novembre 2026 » en long,
 * pour le lecteur d'écran. Sans `Intl` : son support dépend de l'ICU de
 * Hermes, comme le dit `relative-date.ts`. Vide sur une date illisible.
 */
export function articleDateLabel(iso: string, long = false): string {
  const time = timeOf(iso);
  if (Number.isNaN(time)) return '';
  const date = new Date(time);
  const month = (long ? MONTHS_LONG : MONTHS_SHORT)[date.getMonth()]!;
  return `${date.getDate()} ${month} ${date.getFullYear()}`;
}

/** « Par Léa et Thomas · 27 nov. 2026 · 4 min », sous le titre de l'article. */
export function articleMetaLine(
  article: Pick<FullArticle, 'authors' | 'publishedAt' | 'readingMinutes'>,
): string {
  return [
    `Par ${authorNames(article.authors)}`,
    articleDateLabel(article.publishedAt),
    readingTimeLabel(article.readingMinutes),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** La même ligne pour le lecteur d'écran : « Par Léa et Thomas, le 27 novembre 2026, 4 minutes de lecture ». */
export function articleMetaAccessibilityLabel(
  article: Pick<FullArticle, 'authors' | 'publishedAt' | 'readingMinutes'>,
): string {
  const date = articleDateLabel(article.publishedAt, true);
  const minutes = article.readingMinutes;
  return [
    `Par ${authorNames(article.authors)}`,
    date ? `le ${date}` : '',
    `${minutes} minute${minutes > 1 ? 's' : ''} de lecture`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** L'adresse publique d'un article, celle que l'on partage (D14). */
export const ARTICLE_SITE = 'https://bento-pop.com';

export function articlePublicUrl(slug: string): string {
  return `${ARTICLE_SITE}/blog/${slug}`;
}

/**
 * Ce que reçoit `Share.share` : sur iOS, le titre et l'adresse à part, dont la
 * feuille tire l'aperçu du lien ; Android ne lit que `message`, le titre et
 * l'adresse y vont ensemble.
 */
export function articleShareContent(
  article: Pick<FeedArticle, 'title' | 'slug'>,
  os: string,
): { content: { title?: string; message: string; url?: string } } {
  const url = articlePublicUrl(article.slug);
  return os === 'ios'
    ? { content: { message: article.title, url } }
    : { content: { title: article.title, message: `${article.title}\n${url}` } };
}
