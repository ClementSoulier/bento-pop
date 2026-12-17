import 'server-only';
import type { ShopOrderStatus } from '@bento-pop/supabase/types';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

export type PickupRow = {
  id: string;
  number: string;
  status: ShopOrderStatus;
  name: string | null;
  phone: string | null;
  total_cents: number;
  shop_order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
};

/** Les colis à remettre sur un événement, pour l'écran et pour les outils de Claude. */
export async function loadPickups(supabase: Client, eventId: string) {
  const [eventRes, ordersRes] = await Promise.all([
    supabase
      .from('landing_events')
      .select('id, title, date, place, stand')
      .eq('id', eventId)
      .maybeSingle(),
    supabase
      .from('shop_orders')
      .select(
        'id, number, status, name, phone, total_cents, shop_order_items(product_name, variant_label, quantity)',
      )
      .eq('pickup_event_id', eventId)
      .in('status', ['paid', 'ready', 'handed'])
      .order('name', { ascending: true }),
  ]);
  return {
    event: eventRes.data as unknown as {
      title: string;
      date: string;
      place: string;
      stand: string;
    } | null,
    rows: (ordersRes.data ?? []) as unknown as PickupRow[],
  };
}
