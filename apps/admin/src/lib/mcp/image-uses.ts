/**
 * Les images que Claude peut faire déposer, aux formats exacts des écrans (chantier 66,
 * §6). Sans import : la page de dépôt s'en sert dans le navigateur.
 */
export type ImageUse = {
  label: string;
  bucket: 'vignettes' | 'episode-media' | 'blog-media' | 'shop-media' | 'team-photos';
  prefix: string;
  /** Largeur sur hauteur ; `null` : l'image garde ses proportions. */
  aspect: number | null;
  width: number;
  format: 'webp' | 'png' | 'jpeg';
  /** Un vrai détourage est exigé. */
  transparent?: boolean;
};

export const IMAGE_USES = {
  couverture_boite: {
    label: 'Couverture de boîte, 4:5',
    bucket: 'vignettes',
    prefix: 'boites/',
    aspect: 4 / 5,
    width: 900,
    format: 'webp',
  },
  vignette_detouree: {
    label: 'Vignette détourée, PNG transparent, 50:54',
    bucket: 'vignettes',
    prefix: 'detourees/',
    aspect: 50 / 54,
    width: 800,
    format: 'webp',
    transparent: true,
  },
  vignette_photo: {
    label: 'Vignette photo pleine, 5:7',
    bucket: 'vignettes',
    prefix: 'photos/',
    aspect: 5 / 7,
    width: 800,
    format: 'webp',
  },
  vignette_image: {
    label: 'Vignette image large, 16:9',
    bucket: 'vignettes',
    prefix: 'images/',
    aspect: 16 / 9,
    width: 960,
    format: 'webp',
  },
  logo_salon: {
    label: 'Logo de salon, 3:1',
    bucket: 'vignettes',
    prefix: 'salons/',
    aspect: 3,
    width: 600,
    format: 'png',
  },
  couverture_article: {
    label: 'Couverture d’article, 16:9',
    bucket: 'blog-media',
    prefix: 'covers/',
    aspect: 16 / 9,
    width: 1600,
    format: 'webp',
  },
  image_article: {
    label: 'Image dans un article',
    bucket: 'blog-media',
    prefix: 'images/',
    aspect: null,
    width: 1600,
    format: 'webp',
  },
  miniature_emission: {
    label: 'Miniature d’émission, 16:9',
    bucket: 'episode-media',
    prefix: 'show-thumbnails/',
    aspect: 16 / 9,
    width: 1280,
    format: 'webp',
  },
  miniature_podcast: {
    label: 'Miniature de podcast, 16:9',
    bucket: 'episode-media',
    prefix: 'podcast-thumbnails/',
    aspect: 16 / 9,
    width: 1280,
    format: 'webp',
  },
  image_audio: {
    label: 'Pochette audio, carrée',
    bucket: 'episode-media',
    prefix: 'podcast-audio/',
    aspect: 1,
    width: 1600,
    format: 'jpeg',
  },
  photo_invite: {
    label: 'Photo d’un invité, carrée',
    bucket: 'episode-media',
    prefix: 'guests/',
    aspect: 1,
    width: 600,
    format: 'webp',
  },
  oeuvre_citee: {
    label: 'Œuvre citée dans un épisode, carrée',
    bucket: 'episode-media',
    prefix: 'mentions/',
    aspect: 1,
    width: 600,
    format: 'webp',
  },
  photo_equipe: {
    label: 'Photo d’un membre de l’équipe, carrée',
    bucket: 'team-photos',
    prefix: '',
    aspect: 1,
    width: 800,
    format: 'jpeg',
  },
  photo_produit: {
    label: 'Photo d’article de la boutique, carrée',
    bucket: 'shop-media',
    prefix: 'products/',
    aspect: 1,
    width: 1600,
    format: 'webp',
  },
  fiche_catalogue: {
    label: 'Image d’une fiche du catalogue',
    bucket: 'episode-media',
    prefix: 'claude/',
    aspect: null,
    width: 1200,
    format: 'webp',
  },
} as const satisfies Record<string, ImageUse>;

export type ImageUseId = keyof typeof IMAGE_USES;
export const IMAGE_USE_IDS = Object.keys(IMAGE_USES) as [ImageUseId, ...ImageUseId[]];
export const imageUse = (id: string): ImageUse | null =>
  Object.prototype.hasOwnProperty.call(IMAGE_USES, id) ? IMAGE_USES[id as ImageUseId] : null;
