import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import '@bento-pop/ui/vignette.css';

/**
 * Gasoek One, la police d'affiche depuis le 1er décembre 2026, à la place
 * d'Extenda, que sa licence de bureau ne laissait pas servir (tâche 12 ter).
 * Police libre (OFL), sous-ensemble latin servi en local. `size-adjust` la rend à
 * 86,2 %, à la hauteur de capitales d'Extenda, pour laquelle les tailles sont
 * écrites ; une seule graisse, déclarée de 100 à 900, jamais épaissie.
 */
const gasoek = localFont({
  src: '../../../../packages/brand/assets/fonts/google/gasoek-one-latin.woff2',
  variable: '--font-gasoek',
  display: 'swap',
  weight: '100 900',
  declarations: [{ prop: 'size-adjust', value: '86.2%' }],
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

/**
 * Fredoka SemiCondensed, la police des noms de vignettes dans l'app : l'aperçu
 * de la collection la prend pour mesurer comme elle si un nom tient en deux
 * lignes (D9 du chantier 43). Le fichier de l'app, copié dans la marque.
 */
const fredokaSemiCondensed = localFont({
  src: '../../../../packages/brand/assets/fonts/google/fredoka-semicondensed-bold.ttf',
  weight: '700',
  variable: '--font-fredoka-sc',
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
      className={`${gasoek.variable} ${fredoka.variable} ${fredokaSemiCondensed.variable} ${jetbrains.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
