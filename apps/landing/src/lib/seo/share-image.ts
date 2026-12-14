/**
 * L'image de marque, pour une page qui n'a pas la sienne (`app/opengraph-image.tsx`).
 *
 * À reposer dans chaque `openGraph` déclaré par une page : Next remplace
 * l'objet du layout en entier, image comprise. Sans elle, les podcasts, le
 * blog, les émissions et la boutique se partageaient sans image (recette du
 * 14 décembre 2026).
 */
export const SHARE_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'Bento Pop, le talk-show pop culture',
} as const;
