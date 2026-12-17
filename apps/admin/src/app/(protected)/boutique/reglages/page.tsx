import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import { ShopSettingsClient, type ShopSettingsRow } from './ShopSettingsClient';
import { loadShopSettings } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const FALLBACK: ShopSettingsRow = {
  is_open: false,
  shipping_fee_cents: 0,
  free_shipping_from_cents: null,
  shipping_delay_label: 'Expédié sous 5 jours ouvrés',
  pickup_cutoff_days: 3,
};

export default async function ShopSettingsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { settings, pickupEvents } = await loadShopSettings(await createServerClient());

  return (
    <PageShell
      crumbs="Boutique · réglages"
      title="Réglages de la boutique"
      actions={
        <Link href="/boutique" className="admin-btn">
          Articles
        </Link>
      }
    >
      <ShopSettingsClient settings={settings ?? FALLBACK} pickupEvents={pickupEvents} />
    </PageShell>
  );
}
