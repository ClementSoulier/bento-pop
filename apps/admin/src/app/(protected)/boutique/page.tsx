import Link from 'next/link';
import type { ShopProductStatus } from '@bento-pop/supabase/types';
import { PageShell } from '@/components/AppShell/PageShell';
import { PlusIcon, SettingsIcon } from '@/components/icons';
import { visibleStock } from '@/lib/shop/catalog';
import { createServerClient } from '@/lib/supabase/server';
import { ProductsListClient, type ProductListRow } from './ProductsListClient';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ShopPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const supabase = await createServerClient();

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
  type ProductRow = { id: string; slug: string; name: string; price_cents: number; status: ShopProductStatus };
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

  return (
    <PageShell
      crumbs={`Boutique · ${products.length} article${products.length > 1 ? 's' : ''}`}
      title="Boutique"
      actions={
        <>
          <Link href="/boutique/commandes" className="admin-btn">
            Commandes
            {toPrepare > 0 ? (
              <span className="rounded-full bg-bento-yellow px-1.5 py-px font-mono text-[10px] font-semibold text-admin-ink">
                {toPrepare} à préparer
              </span>
            ) : null}
          </Link>
          <Link href="/boutique/reglages" className="admin-btn">
            <SettingsIcon />
            Réglages
          </Link>
          <Link href="/boutique/nouveau" className="admin-btn admin-btn-primary">
            <PlusIcon />
            Nouvel article
          </Link>
        </>
      }
    >
      {!isOpen ? (
        <div className="mb-5 rounded-admin-input border border-admin-border bg-admin-surface-2 px-4 py-3 text-[13px]">
          <strong>La boutique est fermée.</strong> Les articles en ligne restent visibles sur le site, mais
          personne ne peut payer.{' '}
          <Link href="/boutique/reglages" className="underline">
            L’ouvrir dans les réglages
          </Link>
        </div>
      ) : null}
      <ProductsListClient products={products} landingUrl={process.env.LANDING_URL ?? null} />
    </PageShell>
  );
}
