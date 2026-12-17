import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { PlusIcon, SettingsIcon } from '@/components/icons';
import { createServerClient } from '@/lib/supabase/server';
import { ProductsListClient } from './ProductsListClient';
import { loadShop } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ShopPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { products, isOpen, toPrepare } = await loadShop(await createServerClient());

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
