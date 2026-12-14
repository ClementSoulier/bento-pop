import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Hôte d'un projet Supabase, extrait de son URL pour éviter de le hardcoder.
 * Les `NEXT_PUBLIC_*` sont disponibles au build (cf. les ARG du Dockerfile).
 * Sans elles, les images Storage retombent sur un `<img>` brut via
 * `SmartImage` plutôt que de faire échouer le build.
 */
function hostnameOf(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return null;
  }
}

/**
 * ⚠️ Doit rester synchronisé avec l'allowlist de `src/lib/images.ts`.
 *
 * Deux projets Supabase : le projet landing (photos d'équipe, miniatures
 * d'épisodes) et le projet mobile (illustrations du catalogue `items`,
 * affichées par la page publique `/u/[pseudo]`). Deux `project-ref`, donc
 * deux hostnames distincts.
 *
 * Les trois hôtes tiers ci-dessous sont ceux réellement présents dans le
 * catalogue mobile en production (relevé du 11 septembre 2026, sur 205
 * items illustrés) :
 *
 *   ggjgktbcqumfxrixcdyx.supabase.co  117   bucket `item-images` (catalogue maison)
 *   image.tmdb.org                     82   affiches TMDb (items historiques)
 *   upload.wikimedia.org                5   photos Wikimedia Commons
 *   coverartarchive.org                 1   pochettes MusicBrainz
 *
 * S'y ajoute depuis la relecture du 1er décembre 2026 `cdn-images.dzcdn.net` :
 * pochettes des chansons et photos des artistes sans photo libre, servies
 * par le CDN de Deezer comme les affiches le sont par TMDb. Depuis
 * l'enrichissement du même mois : `shared.akamai.steamstatic.com` (jaquettes
 * des jeux vidéo) et `covers.openlibrary.org` (couvertures des livres), puis,
 * pour les jeux absents de Steam, les vitrines officielles : Nintendo eShop,
 * App Store, playstation.com, Blizzard, Riot et Rockstar.
 *
 * Les items historiques pointent encore vers les APIs externes ; le
 * rapatriement vers le Storage est progressif. Sans ces hôtes, les trois
 * quarts des illustrations contourneraient l'optimiseur (cf. le fallback
 * `<img>` de `SmartImage`) et seraient téléchargées en taille d'origine
 * par chaque visiteur, directement chez les tiers.
 *
 * Ce sont des hostnames fixes, sans joker : pas de proxy d'images ouvert.
 */
const storageHosts = [
  hostnameOf(process.env.NEXT_PUBLIC_SUPABASE_URL),
  hostnameOf(process.env.NEXT_PUBLIC_MOBILE_SUPABASE_URL),
].filter((host): host is string => Boolean(host));

/**
 * Chaque hôte, limité à ses chemins d'images (comme `lib/images.ts`) :
 * l'optimiseur ne va chercher que des images, pas n'importe quelle page d'un
 * hôte connu.
 */
const imagePatterns: Array<{ hostname: string; pathname: string }> = [
  ...storageHosts.map((hostname) => ({ hostname, pathname: '/storage/v1/object/public/**' })),
  { hostname: 'i.ytimg.com', pathname: '/vi/**' },
  { hostname: 'i.ytimg.com', pathname: '/vi_webp/**' },
  { hostname: 'img.youtube.com', pathname: '/vi/**' },
  { hostname: 'image.tmdb.org', pathname: '/t/p/**' },
  { hostname: 'upload.wikimedia.org', pathname: '/wikipedia/**' },
  { hostname: 'coverartarchive.org', pathname: '/release/**' },
  { hostname: 'coverartarchive.org', pathname: '/release-group/**' },
  { hostname: 'cdn-images.dzcdn.net', pathname: '/images/cover/**' },
  { hostname: 'cdn-images.dzcdn.net', pathname: '/images/artist/**' },
  { hostname: 'shared.akamai.steamstatic.com', pathname: '/store_item_assets/steam/apps/**' },
  { hostname: 'covers.openlibrary.org', pathname: '/b/id/**' },
  { hostname: 'www.nintendo.com', pathname: '/eu/media/images/**' },
  { hostname: 'is1-ssl.mzstatic.com', pathname: '/image/thumb/**' },
  { hostname: 'image.api.playstation.com', pathname: '/vulcan/**' },
  { hostname: 'blz-contentstack-images.akamaized.net', pathname: '/v3/assets/**' },
  { hostname: 'cmsassets.rgpub.io', pathname: '/sanity/images/**' },
  { hostname: 'www.rockstargames.com', pathname: '/VI/_next/static/media/**' },
];

/**
 * Politique de contenu complète, d'abord en observation (`Report-Only`) : le
 * navigateur signale dans sa console ce qu'elle aurait bloqué, sans rien
 * bloquer. À passer en `Content-Security-Policy` une fois la console propre
 * en production. Les lecteurs intégrés (YouTube, Spotify, TikTok) sont les
 * seuls cadres permis ; le paiement Stripe est une navigation, pas un cadre.
 */
const contentSecurityPolicyReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  'frame-src https://www.youtube-nocookie.com https://open.spotify.com https://www.tiktok.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // `upgrade-insecure-requests` n'a d'effet qu'appliqué : à ajouter au passage en `Content-Security-Policy`.
].join('; ');

/**
 * En-têtes de sécurité de toutes les réponses. Ce qui ne peut rien casser est
 * appliqué tout de suite : HTTPS imposé, pas d'affichage dans le cadre d'un
 * autre site, pas de devinette de type, référent réduit à l'origine ailleurs.
 */
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), usb=(), payment=()',
  },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  },
  // En développement, Next évalue du code à la volée : l'observation n'y dirait rien d'utile.
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicyReportOnly }]
    : []),
];

const nextConfig: NextConfig = {
  // Pas d'en-tête `X-Powered-By: Next.js`.
  poweredByHeader: false,

  // Permet à Next d'importer les modules TS et les assets statiques (PNG/JPG)
  // depuis les packages workspace `@bento-pop/*`.
  //
  // `supabase-mobile` y figure depuis qu'on en importe des *valeurs* et plus
  // seulement des types (palettes, catégories, hash partagés avec l'app, cf.
  // `@bento-pop/supabase-mobile/bento`) : le package expose du TypeScript
  // brut, que Next doit compiler.
  transpilePackages: ['@bento-pop/brand', '@bento-pop/ui', '@bento-pop/supabase-mobile'],

  // En monorepo Turborepo, on remonte le tracing au root pour que les
  // packages workspace (@bento-pop/*) soient inclus dans le bundle de Vercel.
  outputFileTracingRoot: path.join(process.cwd(), '../..'),

  // La police d'affiche, Gasoek One, est lue au runtime par l'image Open Graph de
  // `/u/[pseudo]` : satori a besoin du tampon, et on lit sa table `cmap`
  // pour savoir quels glyphes elle couvre. Un `readFile` n'est pas
  // détectable par le traceur de fichiers, il faut donc la déclarer, sinon
  // elle manque à l'exécution dans la sortie standalone.
  outputFileTracingIncludes: {
    '/u/[pseudo]/opengraph-image': ['../../packages/brand/assets/fonts/google/gasoek-one.ttf'],
    '/u/[pseudo]/twitter-image': ['../../packages/brand/assets/fonts/google/gasoek-one.ttf'],
    // L'aperçu d'une boîte partagée (chantier 48) : ses deux polices et ses Popys.
    '/boite/[pseudo]/[serie]/opengraph-image': [
      '../../packages/brand/assets/fonts/google/gasoek-one.ttf',
      '../../packages/brand/assets/fonts/google/fredoka-semicondensed-bold.ttf',
      '../../packages/brand/assets/mascot/popy-*.png',
    ],
    '/boite/[pseudo]/[serie]/twitter-image': [
      '../../packages/brand/assets/fonts/google/gasoek-one.ttf',
      '../../packages/brand/assets/fonts/google/fredoka-semicondensed-bold.ttf',
      '../../packages/brand/assets/mascot/popy-*.png',
    ],
  },

  // Bundle minimal pour Docker / Coolify : génère .next/standalone avec
  // uniquement les deps réellement utilisées (server.js + node_modules pruné).
  output: 'standalone',

  // Le harnais de tests d'intégration (`e2e/`) doit construire l'app avec
  // ses propres variables d'environnement, sans écraser le `.next` du
  // développeur ni celui de l'étape de build de la CI.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  reactStrictMode: true,

  /**
   * Optimisation d'images. L'enjeu principal n'est pas le poids des pages
   * mais l'egress Supabase : sans ça, chaque visiteur télécharge les photos
   * d'équipe et les miniatures d'épisodes directement depuis le Storage, en
   * taille d'origine. Ici le serveur Next les récupère une fois, les
   * redimensionne et les sert depuis son cache disque.
   */
  images: {
    remotePatterns: imagePatterns.map(({ hostname, pathname }) => ({
      protocol: 'https' as const,
      hostname,
      pathname,
    })),

    /**
     * Une seule qualité, celle de `next/image` par défaut : sinon chaque
     * valeur de `q` (1 à 100) ferait une variante de plus à calculer et à
     * garder en cache.
     */
    qualities: [75],

    /** Une source de plus de 15 Mo n'est pas une illustration : refusée (50 Mo par défaut). */
    maximumResponseBody: 15_000_000,

    /** Cache disque des variantes plafonné à 2 Go (la moitié du disque libre par défaut). */
    maximumDiskCacheSize: 2_000_000_000,

    /**
     * 1 an. Durée de rétention des variantes optimisées ET `max-age` renvoyé
     * au navigateur. Sans surcharge, Next retombe à 60 s : il retéléphonerait
     * à Supabase toutes les minutes par image, soit pire que la situation
     * d'origine.
     *
     * Sans risque : côté source, les chemins Storage sont soit en UUID, soit
     * versionnés par un `?v={timestamp}` régénéré à chaque remplacement. Une
     * URL donnée ne change jamais de contenu.
     */
    minimumCacheTTL: 31_536_000,

    /**
     * On plafonne à 1920 : les originaux font 600 à 800 px de large, générer
     * des variantes 2048/3840 ne ferait qu'upscaler et brûler du CPU sur un
     * VPS 4 vCores partagé avec le reste de la stack.
     */
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],

    /**
     * WebP seul, sans AVIF : l'encodage AVIF coûte plusieurs secondes de CPU
     * par variante. À reconsidérer si le VPS grossit.
     */
    formats: ['image/webp'],
  },

  // Redirige toute requête arrivant sur le sous-domaine `www` vers le
  // domaine canonique sans `www`. Évite le contenu dupliqué côté SEO et
  // résout le signalement GSC "Exclue par balise noindex" sur
  // http://www.bento-pop.com/ (qui pointait avant sur la page parking OVH).
  // Prérequis : Coolify doit accepter le host `www.bento-pop.com` et
  // provisionner son cert SSL — sinon les requêtes ne touchent jamais Next.js.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.bento-pop.com' }],
        destination: 'https://bento-pop.com/:path*',
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Les en-têtes de la configuration l'emportent sur ceux d'une route : la
      // facture, dont l'adresse vaut accès, redit ici qu'elle n'envoie aucun
      // référent (cf. `boutique/facture/[token]/route.ts`).
      {
        source: '/boutique/facture/:token',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      // L'écran d'un stand : qui a l'adresse a le QR (chantier 46).
      {
        source: '/stand/:path*',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      // Le lien de confirmation de la newsletter porte son jeton dans l'adresse.
      {
        source: '/newsletter/confirmer',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
    ];
  },
};

export default nextConfig;
