/**
 * Familles typographiques Bento Pop.
 *
 * - **Gasoek One** : titre signature, gros impact (logo, CTA, reveal), depuis le
 *   1er décembre 2026, à la place d'Extenda 100 Yotta, que sa licence de bureau
 *   ne laissait ni embarquer ni servir. Police libre (OFL), `assets/fonts/google/` :
 *   `gasoek-one-latin.woff2` pour le web, `gasoek-one.ttf` pour l'app et les
 *   aperçus de lien. Rendue à 86,2 % de la taille demandée, la hauteur de
 *   capitales d'Extenda (`GASOEK_CAP_MATCH`).
 * - **Fredoka** : UI courante (boutons, étiquettes, corps de texte).
 * - **Bungee** : fallback display si Gasoek One n'est pas dispo.
 *
 * Gasoek One, Fredoka, Bungee, Yuji Syuku et JetBrains Mono viennent de Google Fonts, mais
 * leurs fichiers sont copiés dans `assets/fonts/google/` et chargés par
 * `next/font/local` : aucun build ne télécharge de police (cf. le README).
 */

export const fontFamilies = {
  display: ['var(--font-gasoek)', 'var(--font-bungee)', 'sans-serif'],
  body: ['var(--font-fredoka)', 'system-ui', 'sans-serif'],
} as const;

export const fontStacks = {
  display: fontFamilies.display.join(', '),
  body: fontFamilies.body.join(', '),
};
