import Link from 'next/link';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import { PageShell } from '@/components/AppShell/PageShell';
import { StatusBadge } from '@/components/StatusBadge';
import { createServerClient } from '@/lib/supabase/server';
import { formatEuros } from '@/lib/shop/money';
import { ORDER_BADGE } from '@/lib/shop/order-badges';
import { ORDER_STATUS_LABELS, ORDER_VIEWS, deliveryLabel, orderView, type PickupSnapshot } from '@/lib/shop/orders';
import { clsx } from '@/lib/clsx';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type Row = {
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
  shop_order_items: Array<{ quantity: number }>;
};

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

type SearchParams = Promise<{ vue?: string; evenement?: string }>;

/**
 * Les commandes payées (docs/BOUTIQUE.md §6). Les paniers en cours de paiement
 * et les paniers abandonnés n'y figurent pas : ce ne sont pas des commandes.
 * « À préparer » se lit de la plus ancienne à la plus récente.
 */
export default async function ShopOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const params = await searchParams;
  const view = orderView(params.vue);
  const eventId = params.evenement && /^[0-9a-f-]{36}$/i.test(params.evenement) ? params.evenement : null;
  const supabase = await createServerClient();

  let query = supabase
    .from('shop_orders')
    .select(
      'id, number, status, delivery, name, email, total_cents, paid_at, pickup_event_id, pickup_snapshot, mail_error, shop_order_items(quantity)',
    )
    .in('status', [...view.statuses])
    .order('paid_at', { ascending: view.value === 'a-preparer' });
  if (eventId) query = query.eq('pickup_event_id', eventId);

  const [ordersRes, countsRes, pickupsRes, withdrawalsRes] = await Promise.all([
    query,
    supabase.from('shop_orders').select('status').in('status', ['paid', 'shipped', 'ready', 'handed', 'refunded']),
    supabase
      .from('shop_orders')
      .select('pickup_event_id, pickup_snapshot')
      .eq('delivery', 'pickup')
      .in('status', ['paid', 'ready'])
      .not('pickup_event_id', 'is', null),
    // Les rétractations à traiter (D21), rattachées ou non à une commande.
    supabase.from('shop_withdrawals').select('order_id').is('handled_at', null),
  ]);
  const openWithdrawals = (withdrawalsRes.data ?? []) as unknown as Array<{ order_id: string | null }>;
  const withdrawnOrders = new Set(openWithdrawals.map((w) => w.order_id).filter(Boolean));

  const rows = (ordersRes.data ?? []) as unknown as Row[];
  const statuses = ((countsRes.data ?? []) as unknown as Array<{ status: ShopOrderStatus }>).map((r) => r.status);
  const countOf = (list: readonly ShopOrderStatus[]) => statuses.filter((s) => list.includes(s)).length;

  // Les événements qui ont des colis à remettre, pour la liste imprimable.
  const pickups = new Map<string, { title: string; date: string; count: number }>();
  for (const r of (pickupsRes.data ?? []) as unknown as Array<{ pickup_event_id: string; pickup_snapshot: PickupSnapshot | null }>) {
    const entry = pickups.get(r.pickup_event_id) ?? {
      title: r.pickup_snapshot?.title ?? 'Événement',
      date: r.pickup_snapshot?.date ?? '',
      count: 0,
    };
    entry.count += 1;
    pickups.set(r.pickup_event_id, entry);
  }

  const href = (vue: string) => `/boutique/commandes?vue=${vue}${eventId ? `&evenement=${eventId}` : ''}`;

  return (
    <PageShell
      crumbs={`Boutique · ${countOf(['paid'])} commande${countOf(['paid']) > 1 ? 's' : ''} à préparer`}
      title="Commandes"
      actions={
        <>
          <Link
            href="/boutique/retractations"
            className={clsx('admin-btn', openWithdrawals.length > 0 && 'border-bento-red text-bento-red')}
          >
            Rétractations
            {openWithdrawals.length > 0 ? (
              <span className="ml-1 font-mono text-[10px]">{openWithdrawals.length} à traiter</span>
            ) : null}
          </Link>
          <Link href="/boutique" className="admin-btn">
            Articles
          </Link>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ORDER_VIEWS.map((v) => (
          <Link
            key={v.value}
            href={href(v.value)}
            className={clsx('admin-btn admin-btn-sm', view.value === v.value && 'admin-btn-primary')}
            aria-current={view.value === v.value ? 'page' : undefined}
          >
            {v.label}
            <span className="ml-1 font-mono text-[10px] opacity-70">{countOf(v.statuses)}</span>
          </Link>
        ))}
      </div>

      {pickups.size > 0 ? (
        <div className="mb-5 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="font-mono uppercase tracking-[0.12em] text-admin-muted">Retraits à préparer :</span>
          {[...pickups].map(([id, e]) => (
            <Link key={id} href={`/boutique/retraits/${id}`} className="admin-btn admin-btn-sm">
              {e.title} · {e.count} colis
            </Link>
          ))}
          {eventId ? (
            <Link href={`/boutique/commandes?vue=${view.value}`} className="underline">
              Toutes les livraisons
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="admin-card overflow-hidden">
        <table className="w-full text-left">
          <thead className="border-b border-admin-border bg-admin-surface-2">
            <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="px-4 py-2.5">N°</th>
              <th className="px-4 py-2.5">Payée le</th>
              <th className="px-4 py-2.5">Acheteur</th>
              <th className="px-4 py-2.5">Livraison</th>
              <th className="px-4 py-2.5">Articles</th>
              <th className="px-4 py-2.5">Total</th>
              <th className="px-4 py-2.5">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-[13px] text-admin-muted">
                  {view.value === 'a-preparer' ? 'Rien à préparer pour l’instant.' : 'Aucune commande dans cette vue.'}
                </td>
              </tr>
            ) : (
              rows.map((o) => (
                <tr key={o.id} className="border-b border-admin-border last:border-b-0 hover:bg-admin-bg/40">
                  <td className="px-4 py-3">
                    <Link href={`/boutique/commandes/${o.id}`} className="font-mono text-[13px] font-semibold hover:underline">
                      {o.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-admin-muted">
                    {o.paid_at ? DATE.format(new Date(o.paid_at)) : '·'}
                  </td>
                  <td className="px-4 py-3 text-[13px]">
                    <div className="font-medium">{o.name || 'Sans nom'}</div>
                    <div className="text-[11px] text-admin-muted">{o.email}</div>
                  </td>
                  <td className="px-4 py-3 text-[12px]">{deliveryLabel(o.delivery, o.pickup_snapshot)}</td>
                  <td className="px-4 py-3 font-mono text-[12px]">
                    {o.shop_order_items.reduce((sum, i) => sum + i.quantity, 0)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px]">{formatEuros(o.total_cents)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ORDER_BADGE[o.status]} label={ORDER_STATUS_LABELS[o.status]} />
                    {o.mail_error ? (
                      <div className="mt-1 text-[11px] font-semibold text-bento-red">Mail non parti</div>
                    ) : null}
                    {withdrawnOrders.has(o.id) ? (
                      <div className="mt-1 text-[11px] font-semibold text-bento-red">Rétractation à traiter</div>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
