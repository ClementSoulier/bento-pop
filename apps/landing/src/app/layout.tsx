import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { JsonLd } from '@/components/JsonLd';
import { organizationSchema, websiteSchema } from '@/lib/seo/structured-data';

const extenda = localFont({
  src: '../../../../packages/brand/assets/fonts/extenda-100-yotta.otf',
  variable: '--font-extenda',
  display: 'swap',
  weight: '900',
});

/**
 * Extenda pour les titres des cases du bento public, métriques verticales
 * imposées : celles de sa table `hhea`, que macOS, iOS et Android lisent déjà.
 * Sous Windows, les navigateurs lisent `usWinAscent` et `usWinDescent`, 2293 et
 * 627, qui descendent la ligne de base de 0,164 em ; le rognage d'un titre
 * coupé y entamerait le pied des lettres. Cf. `.bento-tile-title`.
 *
 * Même fichier que `extenda`, donc même adresse une fois construit : un seul
 * téléchargement.
 */
const extendaTitre = localFont({
  src: '../../../../packages/brand/assets/fonts/extenda-100-yotta.otf',
  variable: '--font-extenda-titre',
  display: 'swap',
  weight: '900',
  // 1521, 527 et 872 unités sur 2048, valeurs exactes.
  declarations: [
    { prop: 'ascent-override', value: '74.267578125%' },
    { prop: 'descent-override', value: '25.732421875%' },
    { prop: 'line-gap-override', value: '42.578125%' },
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
      className={`${extenda.variable} ${extendaTitre.variable} ${fredoka.variable} ${bungee.variable} ${yujiSyuku.variable}`}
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
