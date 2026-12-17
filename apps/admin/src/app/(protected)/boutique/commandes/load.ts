import 'server-only';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import type { OrderView, PickupSnapshot } from '@/lib/shop/orders';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

export type OrderRow = {
  id: string;
  number: string;
  status: ShopOrderStatus;
  delivery: ShopDelivery;
  name: string | null;
  email: string | null;
  total_cents: number;
  paid_at: string | null;
  pickup_event_id: string | null;
  pickup_snapshot: PickupSnapshot | null;
  mail_error: string | null;
  shop_order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
};

/**
 * Une vue des commandes payées, pour l'écran et pour les outils de Claude : les lignes,
 * tous les statuts (de quoi compter chaque vue), les retraits à préparer par événement et
 * les rétractations à traiter, rattachées ou non à une commande (D21).
 */
export async function loadOrders(supabase: Client, view: OrderView, eventId: string | null) {
  let query = supabase
    .from('shop_orders')
    .select(
      'id, number, status, delivery, name, email, total_cents, paid_at, pickup_event_id, pickup_snapshot, mail_error, shop_order_items(product_name, variant_label, quantity)',
    )
    .in('status', [...view.statuses])
    .order('paid_at', { ascending: view.value === 'a-preparer' });
  if (eventId) query = query.eq('pickup_event_id', eventId);

  const [ordersRes, countsRes, pickupsRes, withdrawalsRes] = await Promise.all([
    query,
    supabase
      .from('shop_orders')
      .select('status')
      .in('status', ['paid', 'shipped', 'ready', 'handed', 'refunded']),
    supabase
      .from('shop_orders')
      .select('pickup_event_id, pickup_snapshot')
      .eq('delivery', 'pickup')
      .in('status', ['paid', 'ready'])
      .not('pickup_event_id', 'is', null),
    supabase.from('shop_withdrawals').select('order_id').is('handled_at', null),
  ]);
  const openWithdrawals = (withdrawalsRes.data ?? []) as unknown as Array<{
    order_id: string | null;
  }>;
  const statuses = ((countsRes.data ?? []) as unknown as Array<{ status: ShopOrderStatus }>).map(
    (r) => r.status,
  );

  const pickups = new Map<string, { title: string; date: string; count: number }>();
  for (const r of (pickupsRes.data ?? []) as unknown as Array<{
    pickup_event_id: string;
    pickup_snapshot: PickupSnapshot | null;
  }>) {
    const entry = pickups.get(r.pickup_event_id) ?? {
      title: r.pickup_snapshot?.title ?? 'Événement',
      date: r.pickup_snapshot?.date ?? '',
      count: 0,
    };
    entry.count += 1;
    pickups.set(r.pickup_event_id, entry);
  }

  return {
    rows: (ordersRes.data ?? []) as unknown as OrderRow[],
    error: ordersRes.error?.message ?? null,
    statuses,
    pickups,
    openWithdrawals,
    withdrawnOrders: new Set(openWithdrawals.map((w) => w.order_id).filter(Boolean)),
  };
}
