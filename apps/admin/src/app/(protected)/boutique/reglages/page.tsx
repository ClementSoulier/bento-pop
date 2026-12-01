import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import { ShopSettingsClient, type ShopSettingsRow } from './ShopSettingsClient';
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
  const supabase = await createServerClient();
  const [settingsRes, eventsRes] = await Promise.all([
    supabase
      .from('shop_settings')
      .select('is_open, shipping_fee_cents, free_shipping_from_cents, shipping_delay_label, pickup_cutoff_days')
      .eq('id', 'singleton')
      .maybeSingle(),
    supabase
      .from('landing_events')
      .select('id', { count: 'exact', head: true })
      .eq('shop_pickup', true)
      // Aujourd'hui à Paris, au format YYYY-MM-DD.
      .gte('date', new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())),
  ]);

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
      <ShopSettingsClient
        settings={(settingsRes.data as unknown as ShopSettingsRow | null) ?? FALLBACK}
        pickupEvents={eventsRes.count ?? 0}
      />
    </PageShell>
  );
}
