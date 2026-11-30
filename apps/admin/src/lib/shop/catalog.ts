/**
 * Petites règles du catalogue de la boutique, partagées par les écrans du BO.
 */
import type { ShopProductStatus } from '@bento-pop/supabase/types';

export const SHOP_BUCKET = 'shop-media';

export const PRODUCT_STATUS_LABELS: Record<ShopProductStatus, string> = {
  draft: 'Brouillon',
  published: 'En ligne',
  archived: 'Archivé',
};

/** Stock vendable d'une fiche : la somme de ses variantes visibles. */
export function visibleStock(variants: ReadonlyArray<{ stock: number; archived: boolean }>): number {
  return variants.reduce((sum, v) => (v.archived ? sum : sum + v.stock), 0);
}

/**
 * Chemin d'un fichier du bucket depuis son adresse publique Supabase
 * (`…/storage/v1/object/public/shop-media/products/<uuid>.webp`), ou `null`
 * pour une adresse d'ailleurs : on n'efface jamais ce qu'on n'a pas déposé.
 */
export function storagePathFromPublicUrl(url: string, bucket: string = SHOP_BUCKET): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const at = url.indexOf(marker);
  if (at < 0) return null;
  const path = decodeURIComponent(url.slice(at + marker.length).split(/[?#]/)[0] ?? '');
  return path && !path.includes('..') ? path : null;
}

type SupabaseLikeError = { code?: string | null; message: string; details?: string | null };

/** Un refus de la base, dit en français pour le formulaire d'une fiche. */
export function shopSaveErrorMessage(error: SupabaseLikeError): string {
  if (error.code === 'BPST1') {
    const which = error.details ? `« ${error.details} »` : 'certaines variantes';
    return `Le stock de ${which} a changé pendant que la fiche était ouverte (une commande, sans doute). Recharge la page pour repartir du stock à jour, puis refais ta modification.`;
  }
  if (error.code === '23505') {
    if (error.message.includes('shop_products_slug_key')) return 'Ce slug est déjà pris par un autre article.';
    if (error.message.includes('shop_variants_label_unique')) {
      return 'Deux variantes visibles portent le même libellé.';
    }
  }
  if (error.code === '42501') return 'Action réservée aux admins.';
  return error.message;
}
