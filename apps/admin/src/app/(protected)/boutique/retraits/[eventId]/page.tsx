import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ShopOrderStatus } from '@bento-pop/supabase/types';
import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import { formatEuros } from '@/lib/shop/money';
import { ORDER_STATUS_LABELS, formatPickupDate } from '@/lib/shop/orders';
import { HandButton, PrintButton } from './PickupControls';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = Promise<{ eventId: string }>;

type Row = {
  id: string;
  number: string;
  status: ShopOrderStatus;
  name: string | null;
  phone: string | null;
  total_cents: number;
  shop_order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
};

/**
 * Les colis à remettre sur un événement (docs/BOUTIQUE.md §6) : une liste à
 * imprimer avant de partir, avec une case « remis » à cocher au stylo, ou à
 * tenir sur le téléphone avec le bouton « Remise ».
 */
export default async function PickupListPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { eventId } = await params;
  if (!UUID.test(eventId)) notFound();
  const supabase = await createServerClient();
  const [eventRes, ordersRes] = await Promise.all([
    supabase.from('landing_events').select('id, title, date, place, stand').eq('id', eventId).maybeSingle(),
    supabase
      .from('shop_orders')
      .select('id, number, status, name, phone, total_cents, shop_order_items(product_name, variant_label, quantity)')
      .eq('pickup_event_id', eventId)
      .in('status', ['paid', 'ready', 'handed'])
      .order('name', { ascending: true }),
  ]);
  const event = eventRes.data as unknown as { title: string; date: string; place: string; stand: string } | null;
  if (!event) notFound();
  const rows = (ordersRes.data ?? []) as unknown as Row[];
  const toPrepare = rows.filter((r) => r.status === 'paid').length;
  const handed = rows.filter((r) => r.status === 'handed').length;

  return (
    <PageShell
      crumbs="Boutique · retraits"
      title={`Colis · ${event.title}`}
      actions={
        <>
          <Link href={`/boutique/commandes?vue=toutes&evenement=${eventId}`} className="admin-btn">
            Commandes
          </Link>
          <PrintButton />
        </>
      }
    >
      <header className="mb-5">
        <h2 className="font-display text-[24px] leading-tight">{event.title}</h2>
        <p className="text-[13px] text-admin-muted">
          {formatPickupDate(event.date)} · {event.place}
          {event.stand ? ` · ${event.stand}` : ''}
        </p>
        <p className="mt-2 text-[13px]">
          {rows.length} colis · {handed} remis
          {toPrepare > 0 ? (
            <span className="ml-2 font-semibold text-bento-red print:hidden">
              {toPrepare} encore à préparer (pas de mail « prête au retrait » envoyé)
            </span>
          ) : null}
        </p>
      </header>

      <div className="admin-card overflow-hidden print:border-0 print:shadow-none">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-admin-border bg-admin-surface-2 print:bg-transparent">
            <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="px-4 py-2.5">Remis</th>
              <th className="px-4 py-2.5">N°</th>
              <th className="px-4 py-2.5">Nom</th>
              <th className="px-4 py-2.5">Articles</th>
              <th className="px-4 py-2.5">Total</th>
              <th className="px-4 py-2.5 print:hidden">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-admin-muted">
                  Aucun colis pour cet événement.
                </td>
              </tr>
            ) : (
              rows.map((o) => (
                <tr key={o.id} className="break-inside-avoid border-b border-admin-border align-top last:border-b-0">
                  <td className="px-4 py-3">
                    <span
                      aria-hidden
                      className="inline-grid h-5 w-5 place-items-center rounded border-2 border-admin-ink font-bold leading-none"
                    >
                      {o.status === 'handed' ? '✓' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold">
                    <Link href={`/boutique/commandes/${o.id}`} className="hover:underline">
                      {o.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{o.name || 'Sans nom'}</div>
                    {o.phone ? <div className="font-mono text-[11px] text-admin-muted">{o.phone}</div> : null}
                  </td>
                  <td className="px-4 py-3">
                    <ul>
                      {o.shop_order_items.map((item, i) => (
                        <li key={i}>
                          {item.quantity} × {item.product_name}
                          {item.variant_label === 'Taille unique' ? '' : ` (${item.variant_label})`}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-3 font-mono">{formatEuros(o.total_cents)}</td>
                  <td className="px-4 py-3 print:hidden">
                    <div className="text-[12px]">{ORDER_STATUS_LABELS[o.status]}</div>
                    {o.status === 'ready' ? <HandButton id={o.id} /> : null}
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
