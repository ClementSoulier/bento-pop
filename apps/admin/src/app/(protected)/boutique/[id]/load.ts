import 'server-only';
import { EMPTY_PRODUCT_DOC, type ProductDoc } from '@/lib/shop/description';
import type { createServerClient } from '@/lib/supabase/server';
import type { EditableProduct } from './ProductEditor';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/**
 * Un article entier, pour l'écran et pour les outils de Claude. `error` dit qu'une partie
 * n'a pas pu être lue : l'enregistrer alors effacerait ses photos ou ses variantes.
 */
export async function loadProduct(
  supabase: Client,
  id: string,
): Promise<{ product: EditableProduct | null; error: string | null }> {
  const [productRes, imagesRes, variantsRes, ordersRes] = await Promise.all([
    supabase
      .from('shop_products')
      .select('id, slug, name, description, price_cents, status, seo_description')
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('shop_product_images')
      .select('url, alt, width, height')
      .eq('product_id', id)
      .order('display_order', { ascending: true }),
    supabase
      .from('shop_variants')
      .select('id, label, stock, archived')
      .eq('product_id', id)
      .order('display_order', { ascending: true }),
    supabase
      .from('shop_order_items')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', id),
  ]);
  const failed = [productRes, imagesRes, variantsRes, ordersRes].find((r) => r.error);
  const error = failed?.error?.message ?? null;
  // Le client typé du BO rend `never` pour ces tables : on nomme les formes lues.
  const row = productRes.data as unknown as
    | (Omit<EditableProduct, 'images' | 'variants' | 'ordered' | 'seo_description'> & {
        seo_description: string | null;
      })
    | null;
  if (!row) return { product: null, error };
  return {
    product: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: (row.description as ProductDoc | null) ?? EMPTY_PRODUCT_DOC,
      price_cents: row.price_cents,
      status: row.status,
      seo_description: row.seo_description ?? '',
      images: (imagesRes.data ?? []) as unknown as EditableProduct['images'],
      variants: (variantsRes.data ?? []) as unknown as EditableProduct['variants'],
      ordered: (ordersRes.count ?? 0) > 0,
    },
    error,
  };
}
