import { compareArticles, type FeedArticle } from './articles';
import { compareEpisodes, timeOf, type FeedEpisode } from './episodes';
import type { FeedBento } from './feed';

/**
 * « La table » mêle deux sources : les bentos, paginés par curseur depuis la
 * base mobile, et les contenus du site, lus d'un bloc sur la landing : les
 * épisodes (chantier 19, D1 et D2) et les articles du blog (chantier 36).
 * Chacun à sa date, parmi les bentos, sans épinglage.
 *
 * Pur, pour être testé dans node : l'écran lui passe les bentos déjà chargés,
 * dans l'ordre du fil, les contenus du site, et `complete`, vrai quand il n'y
 * a plus de page de bentos à venir.
 */

/** Un contenu du site : un épisode (`show`, `podcast`) ou un article (`article`). */
export type SiteContent = FeedEpisode | FeedArticle;

export type FeedItem =
  | { type: 'bento'; key: string; bento: FeedBento }
  | { type: 'episode'; key: string; episode: FeedEpisode }
  | { type: 'article'; key: string; article: FeedArticle };

/** À date égale : l'émission, le podcast, puis l'article. */
const KIND_ORDER: Record<SiteContent['kind'], number> = { show: 0, podcast: 1, article: 2 };

/**
 * Du plus récent au plus ancien, un ordre total : entre épisodes, celui des
 * épisodes ; entre articles, celui des articles ; sinon, à date égale,
 * l'épisode d'abord.
 */
export function compareSiteContents(a: SiteContent, b: SiteContent): number {
  if (a.kind === 'article' && b.kind === 'article') return compareArticles(a, b);
  if (a.kind !== 'article' && b.kind !== 'article') return compareEpisodes(a, b);
  return b.publishedAtMs - a.publishedAtMs || KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
}

const siteItem = (content: SiteContent): FeedItem =>
  content.kind === 'article'
    ? { type: 'article', key: content.key, article: content }
    : { type: 'episode', key: content.key, episode: content };

/**
 * Place chaque contenu du site avant le premier bento plus ancien que lui ; à
 * date égale, le contenu d'abord (§5.1 de la spec du 19).
 *
 * Un contenu plus ancien que le dernier bento chargé **attend la page
 * suivante** : le placer tout de suite au bout le ferait sauter plus haut au
 * chargement de la page, sous le doigt. Quand le fil est complet, les
 * contenus restants s'ajoutent à la fin, de janvier à avril pour les épisodes
 * d'avant le premier bento. Ainsi, la liste d'une page est toujours le début
 * de la liste de la page suivante : rien ne bouge en défilant.
 *
 * Une date de bento illisible ne retient aucun contenu devant lui : ils
 * attendent le bento suivant, ou le bout du fil.
 */
export function interleaveFeed(
  bentos: readonly FeedBento[],
  site: readonly SiteContent[],
  complete: boolean,
): FeedItem[] {
  const sorted = [...site].sort(compareSiteContents);
  const items: FeedItem[] = [];
  let next = 0;

  for (const bento of bentos) {
    const time = timeOf(bento.publishedAt);
    while (next < sorted.length && !Number.isNaN(time) && sorted[next]!.publishedAtMs >= time) {
      items.push(siteItem(sorted[next]!));
      next += 1;
    }
    items.push({ type: 'bento', key: `bento:${bento.bentoId}`, bento });
  }

  if (complete) {
    for (; next < sorted.length; next += 1) items.push(siteItem(sorted[next]!));
  }
  return items;
}
