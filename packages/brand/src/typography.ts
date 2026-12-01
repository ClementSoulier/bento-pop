/**
 * Familles typographiques Bento Pop.
 *
 * - **Extenda 100 Yotta** : titre signature, gros impact (logo, CTA, reveal).
 *   Police custom OTF — chargée via `next/font/local` côté app, en pointant
 *   vers `@bento-pop/brand/assets/fonts/extenda-100-yotta.otf`.
 * - **Fredoka** : UI courante (boutons, étiquettes, corps de texte).
 * - **Bungee** : fallback display si Extenda Yotta n'est pas dispo.
 *
 * Fredoka, Bungee, Yuji Syuku et JetBrains Mono viennent de Google Fonts, mais
 * leurs fichiers sont copiés dans `assets/fonts/google/` et chargés par
 * `next/font/local` : aucun build ne télécharge de police (cf. le README).
 */

export const fontFamilies = {
  display: ['var(--font-extenda)', 'var(--font-bungee)', 'sans-serif'],
  body: ['var(--font-fredoka)', 'system-ui', 'sans-serif'],
} as const;

export const fontStacks = {
  display: fontFamilies.display.join(', '),
  body: fontFamilies.body.join(', '),
};
