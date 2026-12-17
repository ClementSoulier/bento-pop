import 'server-only';
import type { ShopProductStatus } from '@bento-pop/supabase/types';
import { visibleStock } from '@/lib/shop/catalog';
import type { createServerClient } from '@/lib/supabase/server';
import type { ProductListRow } from './ProductsListClient';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Les articles dans l'ordre de la boutique, pour l'écran et pour les outils de Claude. */
export async function loadShop(
  supabase: Client,
): Promise<{ products: ProductListRow[]; isOpen: boolean; toPrepare: number }> {
  const [productsRes, variantsRes, imagesRes, settingsRes, toPrepareRes] = await Promise.all([
    supabase
      .from('shop_products')
      .select('id, slug, name, price_cents, status, display_order')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('shop_variants').select('product_id, stock, archived'),
    supabase
      .from('shop_product_images')
      .select('product_id, url, display_order')
      .order('display_order', { ascending: true }),
    supabase.from('shop_settings').select('is_open').eq('id', 'singleton').maybeSingle(),
    supabase.from('shop_orders').select('id', { count: 'exact', head: true }).eq('status', 'paid'),
  ]);
  const toPrepare = toPrepareRes.count ?? 0;

  // Le client typé du BO rend `never` pour ces tables (cf. les autres pages) : on nomme les formes lues.
  type ProductRow = {
    id: string;
    slug: string;
    name: string;
    price_cents: number;
    status: ShopProductStatus;
  };
  type VariantRow = { product_id: string; stock: number; archived: boolean };
  type ImageRow = { product_id: string; url: string };
  const productRows = (productsRes.data ?? []) as unknown as ProductRow[];
  const variantRows = (variantsRes.data ?? []) as unknown as VariantRow[];
  const imageRows = (imagesRes.data ?? []) as unknown as ImageRow[];

  const variantsByProduct = new Map<string, Array<{ stock: number; archived: boolean }>>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.product_id) ?? [];
    list.push(v);
    variantsByProduct.set(v.product_id, list);
  }
  const coverByProduct = new Map<string, string>();
  for (const img of imageRows) {
    if (!coverByProduct.has(img.product_id)) coverByProduct.set(img.product_id, img.url);
  }

  const products: ProductListRow[] = productRows.map((p) => {
    const variants = variantsByProduct.get(p.id) ?? [];
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      price_cents: p.price_cents,
      status: p.status,
      cover_url: coverByProduct.get(p.id) ?? null,
      stock: visibleStock(variants),
      visible_variants: variants.filter((v) => !v.archived).length,
    };
  });
  const isOpen = (settingsRes.data as unknown as { is_open: boolean } | null)?.is_open ?? false;
  return { products, isOpen, toPrepare };
}
