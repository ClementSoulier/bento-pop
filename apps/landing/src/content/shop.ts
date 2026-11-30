import 'server-only';
import { cache } from 'react';
import { createAnonServerClient } from '@/lib/supabase/server';
import {
  mapImages,
  mapProduct,
  mapSummary,
  type DbImage,
  type DbProductRow,
  type ShopProduct,
  type ShopProductSummary,
} from '@/lib/shop/catalog';
import { firstPickupDate } from '@/lib/shop/pricing';

/**
 * Chargeurs de la boutique (docs/BOUTIQUE.md). Lecture anonyme : la RLS ne
 * rend que les fiches publiées, leurs photos et leurs variantes visibles, et
 * jamais une commande. Les pages sont rendues à chaque requête (D19), pour que
 * le stock affiché soit juste.
 *
 * Sans base joignable, la boutique paraît vide et fermée, jamais cassée.
 */

export type ShopSettings = {
  isOpen: boolean;
  shippingFeeCents: number;
  freeShippingFromCents: number | null;
  shippingDelayLabel: string;
  pickupCutoffDays: number;
};

export type PickupEvent = { id: string; title: string; date: string; place: string; stand: string };

const CLOSED: ShopSettings = {
  isOpen: false,
  shippingFeeCents: 0,
  freeShippingFromCents: null,
  shippingDelayLabel: '',
  pickupCutoffDays: 3,
};

export const PRODUCT_SUMMARY_SELECT =
  'id, slug, name, price_cents, shop_product_images(url, alt, width, height, display_order), shop_variants(id, label, stock, display_order)';
export const PRODUCT_SELECT = `${PRODUCT_SUMMARY_SELECT}, description, seo_description, updated_at`;
export const SETTINGS_SELECT =
  'is_open, shipping_fee_cents, free_shipping_from_cents, shipping_delay_label, pickup_cutoff_days';
export const PICKUP_SELECT = 'id, title, date, place, stand';
export const CART_SELECT =
  'id, label, stock, shop_products!inner(id, slug, name, price_cents, shop_product_images(url, alt, width, height, display_order))';

export const getShopSettings = cache(async (): Promise<ShopSettings> => {
  const supabase = createAnonServerClient();
  if (!supabase) return CLOSED;
  const { data, error } = await supabase
    .from('shop_settings')
    .select(SETTINGS_SELECT)
    .eq('id', 'singleton')
    .maybeSingle();
  const row = data as unknown as {
    is_open: boolean;
    shipping_fee_cents: number;
    free_shipping_from_cents: number | null;
    shipping_delay_label: string;
    pickup_cutoff_days: number;
  } | null;
  if (error || !row) return CLOSED;
  return {
    isOpen: row.is_open,
    shippingFeeCents: row.shipping_fee_cents,
    freeShippingFromCents: row.free_shipping_from_cents,
    shippingDelayLabel: row.shipping_delay_label,
    pickupCutoffDays: row.pickup_cutoff_days,
  };
});

export const getShopProducts = cache(async (): Promise<ShopProductSummary[]> => {
  const supabase = createAnonServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('shop_products')
    .select(PRODUCT_SUMMARY_SELECT)
    .eq('status', 'published')
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });
  if (error || !data) return [];
  return (data as unknown as DbProductRow[]).map(mapSummary);
});

export const getShopProductBySlug = cache(async (slug: string): Promise<ShopProduct | null> => {
  const supabase = createAnonServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('shop_products')
    .select(PRODUCT_SELECT)
    .eq('status', 'published')
    .eq('slug', slug)
    .maybeSingle();
  if (error || !data) return null;
  return mapProduct(data as unknown as DbProductRow);
});

/** Le lien « Boutique » de la nav n'apparaît qu'avec au moins un article en ligne (D18). */
export const hasPublishedProducts = cache(async (): Promise<boolean> => {
  const supabase = createAnonServerClient();
  if (!supabase) return false;
  const { data, error } = await supabase.from('shop_products').select('id').eq('status', 'published').limit(1);
  return !error && Array.isArray(data) && data.length > 0;
});

/** Les événements où retirer une commande, au moins N jours plus tard (D9). */
export const getPickupEvents = cache(async (cutoffDays: number): Promise<PickupEvent[]> => {
  const supabase = createAnonServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('landing_events')
    .select(PICKUP_SELECT)
    .eq('shop_pickup', true)
    .gte('date', firstPickupDate(cutoffDays))
    .order('date', { ascending: true });
  if (error || !data) return [];
  return data as unknown as PickupEvent[];
});

export type CartVariant = {
  variantId: string;
  productId: string;
  slug: string;
  productName: string;
  variantLabel: string;
  unitPriceCents: number;
  stock: number;
  image: { url: string; alt: string } | null;
};

/**
 * Les variantes d'un panier, telles que la base les connaît maintenant. Une
 * variante absente du résultat n'est plus en vente (masquée, fiche retirée).
 */
export async function getCartVariants(variantIds: string[]): Promise<CartVariant[] | null> {
  if (variantIds.length === 0) return [];
  const supabase = createAnonServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from('shop_variants').select(CART_SELECT).in('id', variantIds);
  if (error || !data) return null;
  type Row = {
    id: string;
    label: string;
    stock: number;
    shop_products: {
      id: string;
      slug: string;
      name: string;
      price_cents: number;
      shop_product_images: DbImage[] | null;
    } | null;
  };
  return (data as unknown as Row[]).flatMap((row) => {
    const product = row.shop_products;
    if (!product) return [];
    const cover = mapImages(product.shop_product_images)[0];
    return [
      {
        variantId: row.id,
        productId: product.id,
        slug: product.slug,
        productName: product.name,
        variantLabel: row.label,
        unitPriceCents: product.price_cents,
        stock: Math.max(0, row.stock),
        image: cover ? { url: cover.url, alt: cover.alt } : null,
      },
    ];
  });
}
