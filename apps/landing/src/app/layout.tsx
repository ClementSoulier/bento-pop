import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { JsonLd } from '@/components/JsonLd';
import { organizationSchema, websiteSchema } from '@/lib/seo/structured-data';

/**
 * Gasoek One, la police d'affiche depuis le 1er décembre 2026, à la place
 * d'Extenda, que sa licence de bureau ne laissait pas servir sur le site
 * (tâche 12 ter). Police libre (SIL Open Font License 1.1), son sous-ensemble
 * latin servi en local comme les polices Google ci-dessous.
 *
 * Les tailles du site sont écrites pour Extenda : `size-adjust` rend Gasoek One
 * à 86,2 %, où ses capitales prennent la hauteur de celles d'Extenda, 0,664 em
 * (`GASOEK_CAP_MATCH`). Une seule graisse, déclarée de 100 à 900 : le site la
 * demande en 900, qu'aucun navigateur n'épaissit alors.
 */
const gasoek = localFont({
  src: '../../../../packages/brand/assets/fonts/google/gasoek-one-latin.woff2',
  variable: '--font-gasoek',
  display: 'swap',
  weight: '100 900',
  declarations: [{ prop: 'size-adjust', value: '86.2%' }],
});

/**
 * Gasoek One pour les titres des cases du bento public, avec les métriques
 * verticales d'Extenda, que les réglages de `.bento-tile-title` supposent
 * (place des accents, rognage de la 3e ligne) : ascendante, descendante et
 * interligne de 1521, 527 et 872 sur 2048. `size-adjust` agit aussi sur ces
 * valeurs, mesuré dans Chrome le 1er décembre 2026 : elles sont donc divisées
 * par 0,862, pour retomber à l'écran sur celles d'Extenda. Imposées, elles
 * valent aussi sous Windows, où les navigateurs liraient sinon `usWinAscent`.
 *
 * Même fichier que `gasoek`, donc même adresse une fois construit : un seul
 * téléchargement.
 */
const gasoekTitre = localFont({
  src: '../../../../packages/brand/assets/fonts/google/gasoek-one-latin.woff2',
  variable: '--font-gasoek-titre',
  display: 'swap',
  weight: '100 900',
  declarations: [
    { prop: 'size-adjust', value: '86.2%' },
    { prop: 'ascent-override', value: '86.157%' },
    { prop: 'descent-override', value: '29.852%' },
    { prop: 'line-gap-override', value: '49.395%' },
  ],
});

/**
 * Les polices Google sont servies depuis `packages/brand/assets/fonts/google/` :
 * les fichiers latins que Google Fonts servait à `next/font/google` (polices
 * variables, un seul fichier pour toutes les graisses), copiés le 01/12/2026
 * pour que le build ne télécharge plus rien (la CI tombait quand Google ne
 * répondait pas). Licence OFL à côté de chaque fichier.
 */
const fredoka = localFont({
  src: '../../../../packages/brand/assets/fonts/google/fredoka-latin.woff2',
  weight: '400 700',
  variable: '--font-fredoka',
  display: 'swap',
});

const bungee = localFont({
  src: '../../../../packages/brand/assets/fonts/google/bungee-latin.woff2',
  weight: '400',
  variable: '--font-bungee',
  display: 'swap',
});

// Police à empattements : repli calé sur Times New Roman, comme le faisait `next/font/google`.
const yujiSyuku = localFont({
  src: '../../../../packages/brand/assets/fonts/google/yuji-syuku-latin.woff2',
  weight: '400',
  variable: '--font-yuji-syuku',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

// `||` (et pas `??`) pour traiter aussi la chaîne vide comme « non défini » :
// au build Docker, un ARG non transmis devient une ENV "" et casserait `new URL("")`.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Bento Pop — Talk-show pop culture sur YouTube',
    template: '%s · Bento Pop',
  },
  description:
    'Bento Pop, le talk-show pop culture français animé par Dark Hifus. Émission YouTube hebdo (jeudi 18h) et podcast : cinéma, gaming, mangas et débats de société, en live depuis les plus grandes conventions.',
  applicationName: 'Bento Pop',
  generator: 'Next.js',
  category: 'entertainment',
  keywords: [
    'Bento Pop',
    'bento pop',
    'talk-show pop culture',
    'talk show pop culture',
    'émission pop culture',
    'émission YouTube',
    'talk-show YouTube',
    'talk show YouTube',
    'podcast pop culture',
    'pop culture France',
    'Dark Hifus',
    'cinéma',
    'gaming',
    'mangas',
    'animes',
    'webtoon',
    'K-culture',
    'conventions',
    'Japan Expo',
    'Paris Manga',
    'Comic Con',
  ],
  authors: [{ name: 'Bento Pop' }, { name: 'Dark Hifus' }],
  creator: 'Bento Pop',
  publisher: 'Liventure SAS',
  alternates: {
    canonical: '/',
    // Déclare le flux du podcast sur toutes les pages : c'est ainsi que les applis
    // d'écoute et les annuaires le trouvent à partir de l'adresse du site.
    types: { 'application/rss+xml': [{ url: '/feed.xml', title: 'Bento Pop! — le podcast' }] },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Bento Pop',
    title: 'Bento Pop — Talk-show pop culture sur YouTube',
    description:
      'Le talk-show pop culture français : cinéma, gaming, mangas et débats de société. Dark Hifus et sa bande, en live depuis les plus grandes conventions. Tous les jeudis 18h sur YouTube.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bento Pop — Talk-show pop culture sur YouTube',
    description:
      'Talk-show pop culture FR · Cinéma, gaming, mangas, débats société · Live conventions · Jeudi 18h sur YouTube.',
    site: '@bentopop',
    creator: '@bentopop',
  },
  // PWA — ajoute les meta `apple-mobile-web-app-*` pour l'installation iOS
  // (Android lit directement le manifest pour ces réglages).
  appleWebApp: {
    capable: true,
    title: 'Bento Pop',
    statusBarStyle: 'default',
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fbbf24',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${gasoek.variable} ${gasoekTitre.variable} ${fredoka.variable} ${bungee.variable} ${yujiSyuku.variable}`}
    >
      <body suppressHydrationWarning>
        <a href="#main" className="skip-link">
          Aller au contenu
        </a>
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
        {children}
      </body>
    </html>
  );
}
