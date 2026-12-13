import {
  isAchievementPopy,
  optimizedImageUrl,
  type AlbumBox,
} from '@bento-pop/supabase-mobile/bento';
import { toCoreVignette, type BoxItem } from '@bento-pop/ui/vignette';
import { popyImage } from '@/lib/bento/popy';

/**
 * Ce que le dessin des vignettes (`@bento-pop/ui/vignette`) demande au site,
 * chantier 48 : ses images passées par l'optimiseur (D8 du 43) et ses Popys.
 */

/** Une image de la base, à `pixels` de large ; rien pour une adresse qui n'est pas la sienne. */
export function optimizedVignetteImage(raw: string | null, pixels: number): string | null {
  return raw && /^https:\/\//.test(raw) ? optimizedImageUrl('', raw, pixels) : null;
}

/** Le fichier d'une Popy, la contente pour une humeur inconnue. */
export function vignettePopySrc(mood: string): string {
  return popyImage(isAchievementPopy(mood) ? mood : 'content').src;
}

/**
 * Les cases d'une boîte, au dessin du design : ni doubles ni « Nouvelle »
 * (une page publique, comme l'image partagée de w02).
 */
export function boxItems(box: AlbumBox, imagePixels: number): BoxItem[] {
  return box.cases.map((c) => ({
    ...toCoreVignette(
      { ...c.vignette, imageUrl: optimizedVignetteImage(c.vignette.imageUrl, imagePixels) },
      box.series,
      c.serial,
    ),
    empty: c.copies === 0,
  }));
}
