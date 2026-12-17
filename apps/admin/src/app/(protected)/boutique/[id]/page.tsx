import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import { ProductEditor, type EditableProduct } from './ProductEditor';
import { loadProduct } from './load';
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
    const loaded = await loadProduct(await createServerClient(), id);
    // Une lecture incomplète n'ouvre pas l'éditeur : enregistrer effacerait ce qui manque.
    if (loaded.error) throw new Error(`Lecture de l’article : ${loaded.error}`);
    product = loaded.product;
    if (!product) notFound();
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
