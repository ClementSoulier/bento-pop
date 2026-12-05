import { isArticleSlug } from './articles';
import { parseUrl } from './episodes';
import { PSEUDO_REGEX } from './pseudo-match';
import { SLUG_REGEX } from './public-bento';

/**
 * Où mène un lien d'article (chantier 36, §5.4 et D7) : dans l'app quand
 * l'app a l'écran, sinon sur le site ou dans l'app qui sait l'ouvrir.
 *
 * | Lien | Ouvre |
 * |---|---|
 * | `/u/<pseudo>`, `/u/<pseudo>/<bento>` | la page du compte, le bento nommé |
 * | `/blog/<slug>` | l'article dans l'app |
 * | `#<ancre>` | l'intertitre de l'article |
 * | `/emissions/<slug>` | la vidéo YouTube de l'émission si l'app la connaît, sinon la page du site |
 * | `/podcasts/<slug>` | l'écran du podcast quand l'app sait le lire (chantier 37), sinon la page du site |
 * | `/#thermometre`, `/?…#thermometre` | la feuille du sondage de la semaine (chantier 38) |
 * | tout autre chemin du site, `/blog/categorie/…` compris | la page du site |
 * | `http(s)`, `mailto:` | le navigateur, l'app de mail, l'app qui reconnaît l'adresse |
 *
 * Une adresse absolue vers bento-pop.com est d'abord ramenée à son chemin,
 * comme le fait le site (`safeLink`). Les pages du site s'ouvrent sur la
 * landing de la build, `bento-pop.com` en production, celle du banc en
 * recette.
 *
 * Pur, pour être testé dans node.
 */

export type ArticleLinkTarget =
  | { kind: 'account'; pseudo: string; slug: string | null }
  | { kind: 'article'; slug: string }
  | { kind: 'anchor'; anchor: string }
  | { kind: 'poll' }
  | { kind: 'podcast'; slug: string }
  | { kind: 'open'; url: string };

export type ArticleLinkContext = {
  /** L'origine de la landing, `LANDING_URL`. */
  landingUrl: string;
  /** L'adresse YouTube d'une émission, si l'app la connaît (épisodes liés, épisodes du fil). */
  showUrl?: (slug: string) => string | null;
  /** L'app lit les podcasts : son module audio est là (D32 du 37). */
  podcastsInApp?: boolean;
};

const SITE_HOSTS = new Set(['bento-pop.com', 'www.bento-pop.com']);

function decode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Les segments du chemin, sans la requête ni l'ancre, décodés. */
function segmentsOf(path: string): string[] {
  const pathname = path.split('#')[0]!.split('?')[0]!;
  return pathname
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => decode(segment) ?? '');
}

function sitePathTarget(path: string, context: ArticleLinkContext): ArticleLinkTarget {
  const site: ArticleLinkTarget = { kind: 'open', url: `${context.landingUrl}${path}` };
  const [section, first, second, ...more] = segmentsOf(path);
  if (more.length > 0) return site;
  // Le Thermomètre de l'accueil : la feuille du sondage de la semaine (chantier 38).
  if (section === undefined && path.split('#')[1] === 'thermometre') return { kind: 'poll' };

  if (section === 'u' && first && PSEUDO_REGEX.test(first)) {
    if (second === undefined) return { kind: 'account', pseudo: first, slug: null };
    if (SLUG_REGEX.test(second)) return { kind: 'account', pseudo: first, slug: second };
    return site;
  }
  if (section === 'blog' && second === undefined && first !== 'categorie' && isArticleSlug(first)) {
    return { kind: 'article', slug: first };
  }
  if (section === 'emissions' && first && second === undefined) {
    const youtube = context.showUrl?.(first) ?? null;
    if (youtube) return { kind: 'open', url: youtube };
  }
  if (section === 'podcasts' && second === undefined && isArticleSlug(first)) {
    return context.podcastsInApp ? { kind: 'podcast', slug: first } : site;
  }
  return site;
}

/** La cible d'un lien d'article, ou `null` pour un lien que l'app ne suit pas. */
export function articleLinkTarget(
  href: string,
  context: ArticleLinkContext,
): ArticleLinkTarget | null {
  if (href.startsWith('#')) {
    const anchor = decode(href.slice(1));
    return anchor ? { kind: 'anchor', anchor } : null;
  }
  if (/^mailto:\S+$/i.test(href)) return { kind: 'open', url: href };
  if (href.startsWith('/') && !href.startsWith('//')) return sitePathTarget(href, context);

  const url = parseUrl(href);
  if (!url) return null;
  if (SITE_HOSTS.has(url.host)) {
    // Le chemin, la requête et l'ancre, sans l'origine.
    const rest = href.replace(/^https?:\/\/[^/?#]+/i, '');
    return sitePathTarget(rest.startsWith('/') ? rest : `/${rest}`, context);
  }
  return { kind: 'open', url: href };
}
