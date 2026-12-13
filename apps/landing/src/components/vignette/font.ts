import localFont from 'next/font/local';

/**
 * Fredoka SemiCondensed, la police des noms sur les vignettes, comme dans
 * l'app et au back-office (`--font-fredoka-sc`, que lit
 * `@bento-pop/ui/vignette.css`). Pas préchargée : le dessin tient avec
 * Fredoka en attendant.
 */
export const fredokaSemiCondensed = localFont({
  src: '../../../../../packages/brand/assets/fonts/google/fredoka-semicondensed-bold.ttf',
  weight: '700',
  variable: '--font-fredoka-sc',
  display: 'swap',
  preload: false,
});
