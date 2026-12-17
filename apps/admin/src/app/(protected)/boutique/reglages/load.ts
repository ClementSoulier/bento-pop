import 'server-only';
import type { createServerClient } from '@/lib/supabase/server';
import type { ShopSettingsRow } from './ShopSettingsClient';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Les réglages de la boutique, `null` s'ils n'ont pas pu être lus, et les retraits à venir. */
export async function loadShopSettings(
  supabase: Client,
): Promise<{ settings: ShopSettingsRow | null; pickupEvents: number }> {
  const [settingsRes, eventsRes] = await Promise.all([
    supabase
      .from('shop_settings')
      .select(
        'is_open, shipping_fee_cents, free_shipping_from_cents, shipping_delay_label, pickup_cutoff_days',
      )
      .eq('id', 'singleton')
      .maybeSingle(),
    supabase
      .from('landing_events')
      .select('id', { count: 'exact', head: true })
      .eq('shop_pickup', true)
      // Aujourd'hui à Paris, au format YYYY-MM-DD.
      .gte(
        'date',
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()),
      ),
  ]);
  return {
    settings: settingsRes.data as unknown as ShopSettingsRow | null,
    pickupEvents: eventsRes.count ?? 0,
  };
}
