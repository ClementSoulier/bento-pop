import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const extenda = localFont({
  src: '../../../../packages/brand/assets/fonts/extenda-100-yotta.otf',
  variable: '--font-extenda',
  display: 'swap',
  weight: '900',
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
  weight: '500 700',
  variable: '--font-fredoka',
  display: 'swap',
});

const bungee = localFont({
  src: '../../../../packages/brand/assets/fonts/google/bungee-latin.woff2',
  weight: '400',
  variable: '--font-bungee',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Bento Pop · Quiz',
  description: 'Tirage au sort de jeu sur la boîte bento Bento Pop.',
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
      className={`${extenda.variable} ${fredoka.variable} ${bungee.variable}`}
    >
      {/*
        suppressHydrationWarning : certaines extensions navigateur (ColorZilla,
        Grammarly, Compose, …) injectent des attributs (`cz-shortcut-listen`,
        `data-new-gr-c-s-check-loaded`, …) sur <body> avant l'hydratation.
        Le DOM ne correspond plus au HTML serveur — React loggue un warning
        sans rien casser. On le fait taire localement, ciblé sur <body>.
      */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
