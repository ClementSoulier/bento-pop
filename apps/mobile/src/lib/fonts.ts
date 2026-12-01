import {
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka';

/**
 * Cartographie nom → asset font, chargée via `useFonts` côté `_layout.tsx`.
 *
 * - **Fredoka** : corps de texte, 4 graisses
 * - **Gasoek One** : la police d'affiche de la marque depuis le 1er décembre
 *   2026, à la place d'Extenda, que sa licence de bureau ne laissait pas
 *   embarquer (tâche 12 ter). Police libre (OFL), chargée depuis
 *   `@bento-pop/brand/assets/fonts/google/gasoek-one.ttf`, le fichier complet :
 *   son coréen sert aux initiales des vignettes. Rendue à 0,862 de la taille des
 *   styles, cf. `DISPLAY_CAP_MATCH`.
 * - **Fredoka SemiCondensed Bold** : les titres de cases du design system v2
 *   (chantier 30, D7), copiée du dossier de la refonte avec sa licence OFL.
 *   Chargée au lancement comme les autres : aucune build native.
 *
 * Bungee, les accents tout-caps d'avant le design, n'est plus chargé depuis que
 * son dernier emploi, `StampButton`, est parti (chantier 34, D11). Son paquet
 * reste en dépendance de développement : `bungee-metrics.test.ts` y relit la
 * table de largeurs que la page web et le back-office emploient encore.
 */
export const FONTS = {
  Fredoka: Fredoka_400Regular,
  'Fredoka-Medium': Fredoka_500Medium,
  'Fredoka-SemiBold': Fredoka_600SemiBold,
  'Fredoka-Bold': Fredoka_700Bold,
  GasoekOne: require('@bento-pop/brand/assets/fonts/google/gasoek-one.ttf'),
  'FredokaSemiCondensed-Bold': require('../../assets/fonts/FredokaSemiCondensed-Bold.ttf'),
};
