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
  weight: '400 700',
  variable: '--font-fredoka',
  display: 'swap',
});

const jetbrains = localFont({
  src: '../../../../packages/brand/assets/fonts/google/jetbrains-mono-latin.woff2',
  weight: '400 600',
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Bento Pop · Admin',
    template: '%s · Admin',
  },
  description: 'Backoffice de bento-pop.com — pilotage agenda, sondages, équipe, liens.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1a1a1a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${extenda.variable} ${fredoka.variable} ${jetbrains.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
