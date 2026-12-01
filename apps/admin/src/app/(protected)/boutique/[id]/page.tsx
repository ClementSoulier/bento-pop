import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { EMPTY_PRODUCT_DOC, type ProductDoc } from '@/lib/shop/description';
import { createServerClient } from '@/lib/supabase/server';
import { ProductEditor, type EditableProduct } from './ProductEditor';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = Promise<{ id: string }>;

export default async function ShopProductPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { id } = await params;
  const isNew = id === 'nouveau';
  if (!isNew && !UUID.test(id)) notFound();

  let product: EditableProduct | null = null;
  if (!isNew) {
    const supabase = await createServerClient();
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
      supabase.from('shop_order_items').select('id', { count: 'exact', head: true }).eq('product_id', id),
    ]);
    // Le client typé du BO rend `never` pour ces tables : on nomme les formes lues.
    const row = productRes.data as unknown as Omit<EditableProduct, 'images' | 'variants' | 'ordered' | 'seo_description'> & {
      seo_description: string | null;
    } | null;
    if (!row) notFound();
    product = {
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
    };
  }

  return (
    <PageShell
      crumbs={isNew ? 'Boutique · nouvel article' : `Boutique · ${product?.slug ?? ''}`}
      title={isNew ? 'Nouvel article' : (product?.name ?? 'Article')}
    >
      <ProductEditor key={product?.id ?? 'nouveau'} product={product} landingUrl={process.env.LANDING_URL ?? null} />
    </PageShell>
  );
}
