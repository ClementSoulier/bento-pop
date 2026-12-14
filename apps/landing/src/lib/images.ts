/**
 * Allowlist des hôtes dont les images passent par l'optimiseur `next/image`.
 *
 * ⚠️ Doit rester synchronisée avec `images.remotePatterns` dans
 * `next.config.ts`. La duplication est volontaire : le loader de config Next
 * ne résout pas l'alias `@/`, et un import relatif depuis `next.config.ts`
 * fragiliserait le build pour trois lignes.
 *
 * Toute URL hors allowlist (ex. `cover_url` d'une mention, saisi librement
 * dans le BO) retombe sur un `<img>` classique dans `SmartImage`, sinon
 * `next/image` throw en runtime et casse la page entière.
 */

/**
 * Les chemins acceptés sur chaque hôte, comme les `pathname` de
 * `images.remotePatterns` : l'optimiseur ne va chercher que des images, pas
 * n'importe quelle page d'un hôte connu.
 */
const STORAGE_PATHS = ['/storage/v1/object/public/'] as const;

/** Miniatures YouTube (`youtubeThumbnail()` dans `lib/episodes.ts`). */
const YOUTUBE_IMAGE_PATHS: Record<string, readonly string[]> = {
  'i.ytimg.com': ['/vi/', '/vi_webp/'],
  'img.youtube.com': ['/vi/'],
};

/**
 * Illustrations du catalogue mobile (`items.image_url`), affichées par la
 * page publique `/u/[pseudo]`. Les items récents sont hébergés sur le
 * Storage du projet mobile, mais les items historiques pointent encore
 * vers les APIs externes d'origine. Relevé de production du 11 septembre
 * 2026 : 82 affiches TMDb, 5 photos Wikimedia, 1 pochette MusicBrainz.
 * Depuis la relecture du catalogue du 1er décembre 2026, les chansons
 * portent la pochette de Deezer et les artistes sans photo libre leur photo
 * Deezer, servies par son CDN comme les affiches le sont par TMDb.
 */
const CATALOG_IMAGE_PATHS: Record<string, readonly string[]> = {
  'image.tmdb.org': ['/t/p/'],
  'upload.wikimedia.org': ['/wikipedia/'],
  'coverartarchive.org': ['/release/', '/release-group/'],
  'cdn-images.dzcdn.net': ['/images/cover/', '/images/artist/'],
  // Jaquettes Steam des jeux vidéo et couvertures Open Library des livres
  // (enrichissement du catalogue, décembre 2026).
  'shared.akamai.steamstatic.com': ['/store_item_assets/steam/apps/'],
  'covers.openlibrary.org': ['/b/id/'],
  // Jeux absents de Steam : vitrines officielles (Nintendo eShop, App Store,
  // playstation.com) et sites des éditeurs.
  'www.nintendo.com': ['/eu/media/images/'],
  'is1-ssl.mzstatic.com': ['/image/thumb/'],
  'image.api.playstation.com': ['/vulcan/'],
  'blz-contentstack-images.akamaized.net': ['/v3/assets/'],
  'cmsassets.rgpub.io': ['/sanity/images/'],
  'www.rockstargames.com': ['/VI/_next/static/media/'],
};

function hostnameOf(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return null;
  }
}

/**
 * Storage du projet Supabase landing (photos d'équipe, miniatures d'épisodes)
 * et du projet mobile (illustrations du catalogue `items`, affichées par
 * `/u/[pseudo]`). Deux `project-ref` distincts, donc deux hostnames.
 *
 * Les deux `process.env.NEXT_PUBLIC_*` sont lus en accès direct à la
 * propriété, et pas via une variable ou une boucle : c'est ce qui permet à
 * Next d'inliner la valeur au build dans le bundle client.
 */
const OPTIMIZABLE_PATHS: ReadonlyMap<string, readonly string[]> = new Map([
  ...[
    hostnameOf(process.env.NEXT_PUBLIC_SUPABASE_URL),
    hostnameOf(process.env.NEXT_PUBLIC_MOBILE_SUPABASE_URL),
  ]
    .filter((host): host is string => Boolean(host))
    .map((host): [string, readonly string[]] => [host, STORAGE_PATHS]),
  ...Object.entries(YOUTUBE_IMAGE_PATHS),
  ...Object.entries(CATALOG_IMAGE_PATHS),
]);

/**
 * `true` si l'URL peut être servie par l'optimiseur Next (asset local, ou
 * hôte connu sur un chemin d'images), `false` s'il faut retomber sur un `<img>` brut.
 */
export function isOptimizableImage(src: string): boolean {
  // Assets locaux (`/_next/static/media/…` issus des imports du package brand)
  // et fichiers de `public/` : pas de remotePattern nécessaire.
  if (src.startsWith('/')) return true;
  try {
    const url = new URL(src);
    // `remotePatterns` n'accepte que le https : une adresse http d'un hôte connu ferait
    // lever `next/image` et tomber toute la page. Elle passe donc par le `<img>` brut.
    if (url.protocol !== 'https:') return false;
    const paths = OPTIMIZABLE_PATHS.get(url.hostname);
    return Boolean(paths?.some((prefix) => url.pathname.startsWith(prefix)));
  } catch {
    return false;
  }
}
