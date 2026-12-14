import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import { PageShell } from '@/components/AppShell/PageShell';
import { StatusBadge } from '@/components/StatusBadge';
import { createServerClient } from '@/lib/supabase/server';
import { formatEuros } from '@/lib/shop/money';
import { ORDER_BADGE } from '@/lib/shop/order-badges';
import {
  ORDER_STATUS_LABELS,
  addressLines,
  formatPickupDate,
  laPosteTrackingUrl,
  stripePaymentUrl,
  type PickupSnapshot,
} from '@/lib/shop/orders';
import {
  WITHDRAWAL_SELECT,
  ackState,
  formatWithdrawalDate,
  replyMailto,
  withdrawalScopeLabel,
  type WithdrawalRow,
} from '@/lib/shop/withdrawals';
import { WithdrawalHandledButton } from '@/components/shop/WithdrawalHandledButton';
import { invoiceMailState, invoiceMailto, invoiceUrl, landingUrl } from '@/lib/shop/invoices';
import { OrderActions } from './OrderActions';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OrderDetail = {
  id: string;
  number: string;
  status: ShopOrderStatus;
  delivery: ShopDelivery;
  pickup_event_id: string | null;
  pickup_snapshot: PickupSnapshot | null;
  email: string | null;
  name: string | null;
  phone: string | null;
  shipping_address: unknown;
  billing_address: unknown;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  vat_cents: number;
  refunded_cents: number;
  stripe_payment_intent_id: string | null;
  terms_accepted_at: string | null;
  tracking_number: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  ready_at: string | null;
  handed_at: string | null;
  mail_sent_at: string | null;
  mail_error: string | null;
  invoice_number: string | null;
  invoice_token: string | null;
  invoiced_at: string | null;
  invoice_mail_sent_at: string | null;
  invoice_mail_error: string | null;
  shop_order_items: Array<{
    id: string;
    product_id: string | null;
    product_name: string;
    variant_label: string;
    unit_price_cents: number;
    quantity: number;
  }>;
};

const DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});
const when = (iso: string | null) => (iso ? DATE.format(new Date(iso)) : null);

type Params = Promise<{ id: string }>;

export default async function ShopOrderPage({ params }: { params: Params }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createServerClient();
  const [{ data }, withdrawalsRes, creditNotesRes] = await Promise.all([
    supabase
      .from('shop_orders')
      .select(
        'id, number, status, delivery, pickup_event_id, pickup_snapshot, email, name, phone, shipping_address, billing_address, subtotal_cents, shipping_cents, total_cents, vat_cents, refunded_cents, stripe_payment_intent_id, terms_accepted_at, tracking_number, paid_at, shipped_at, ready_at, handed_at, mail_sent_at, mail_error, invoice_number, invoice_token, invoiced_at, invoice_mail_sent_at, invoice_mail_error, shop_order_items(id, product_id, product_name, variant_label, unit_price_cents, quantity)',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('shop_withdrawals').select(WITHDRAWAL_SELECT).eq('order_id', id).order('submitted_at', { ascending: false }),
    supabase.from('shop_credit_notes').select('number, amount_cents, created_at').eq('order_id', id).order('number'),
  ]);
  const order = data as unknown as OrderDetail | null;
  const withdrawals = (withdrawalsRes.data ?? []) as unknown as WithdrawalRow[];
  const creditNotes = (creditNotesRes.data ?? []) as unknown as Array<{ number: string; amount_cents: number; created_at: string }>;
  if (!order) notFound();

  const stripe = stripePaymentUrl(order.stripe_payment_intent_id);
  const invoiceLink = order.invoice_token ? invoiceUrl(landingUrl(), order.invoice_token) : null;
  const invoiceMail = invoiceMailState(order);
  const address = addressLines(order.shipping_address);
  const billing = addressLines(order.billing_address);
  const steps = [
    { label: 'Payée', at: order.paid_at },
    { label: 'Expédiée', at: order.shipped_at },
    { label: 'Prête au retrait', at: order.ready_at },
    { label: 'Remise', at: order.handed_at },
  ].filter((s) => s.at);

  return (
    <PageShell
      crumbs={`Boutique · commandes · ${order.number}`}
      title={`Commande ${order.number}`}
      actions={
        <Link href="/boutique/commandes" className="admin-btn">
          Toutes les commandes
        </Link>
      }
    >
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <Panel title="Articles">
            <table className="w-full min-w-0 text-left text-[13px]">
              <thead>
                <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="pb-2">Article</th>
                  <th className="pb-2">Taille</th>
                  <th className="pb-2 text-right">Qté</th>
                  <th className="pb-2 text-right">Prix</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.shop_order_items.map((item) => (
                  <tr key={item.id} className="border-t border-admin-border">
                    <td className="py-2 font-medium">
                      {item.product_id ? (
                        <Link href={`/boutique/${item.product_id}`} className="hover:underline">
                          {item.product_name}
                        </Link>
                      ) : (
                        item.product_name
                      )}
                    </td>
                    <td className="py-2">{item.variant_label}</td>
                    <td className="py-2 text-right font-mono">{item.quantity}</td>
                    <td className="py-2 text-right font-mono">{formatEuros(item.unit_price_cents)}</td>
                    <td className="py-2 text-right font-mono">{formatEuros(item.unit_price_cents * item.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-4 ml-auto max-w-[300px] space-y-1 text-[13px]">
              <Line label="Articles" value={formatEuros(order.subtotal_cents)} />
              <Line
                label={order.delivery === 'pickup' ? 'Retrait' : 'Envoi'}
                value={order.shipping_cents === 0 ? 'Offert' : formatEuros(order.shipping_cents)}
              />
              <Line label="Total TTC" value={formatEuros(order.total_cents)} strong />
              <Line label="dont TVA (20 %)" value={formatEuros(order.vat_cents)} muted />
              {order.refunded_cents > 0 ? (
                <Line label="Remboursé" value={`− ${formatEuros(order.refunded_cents)}`} danger />
              ) : null}
            </dl>
          </Panel>

          <Panel title={order.delivery === 'pickup' ? 'Retrait' : 'Envoi'}>
            {order.delivery === 'pickup' ? (
              order.pickup_snapshot ? (
                <div className="text-[13px] leading-[1.6]">
                  <div className="font-semibold">{order.pickup_snapshot.title}</div>
                  <div>{formatPickupDate(order.pickup_snapshot.date)}</div>
                  <div>{order.pickup_snapshot.place}</div>
                  {order.pickup_snapshot.stand ? <div>{order.pickup_snapshot.stand}</div> : null}
                  {order.pickup_event_id ? (
                    <Link href={`/boutique/retraits/${order.pickup_event_id}`} className="mt-2 inline-block underline">
                      Liste des colis de cet événement
                    </Link>
                  ) : (
                    <p className="mt-2 text-bento-red">L’événement a été supprimé de l’agenda : à recontacter.</p>
                  )}
                </div>
              ) : (
                <p className="text-[13px] text-admin-muted">Événement inconnu.</p>
              )
            ) : address.length > 0 ? (
              <address className="text-[13px] not-italic leading-[1.6]">
                {address.map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </address>
            ) : (
              <p className="text-[13px] text-admin-muted">Pas d’adresse reçue.</p>
            )}
            {order.tracking_number ? (
              <p className="mt-3 text-[13px]">
                Suivi : <span className="font-mono">{order.tracking_number}</span> ·{' '}
                <a href={laPosteTrackingUrl(order.tracking_number)} target="_blank" rel="noopener noreferrer" className="underline">
                  La Poste
                </a>
              </p>
            ) : null}
          </Panel>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-[88px]">
          {withdrawals.length > 0 ? (
            <Panel title="Rétractation">
              <div className="space-y-4">
                {withdrawals.map((w) => {
                  const ack = ackState(w);
                  return (
                    <div key={w.id} className="space-y-1 text-[13px]">
                      <div className={w.handled_at ? 'font-semibold' : 'font-semibold text-bento-red'}>
                        {w.handled_at ? 'Traitée' : 'À traiter'} · envoyée le {formatWithdrawalDate(w.submitted_at)}
                      </div>
                      <div className="break-words">{withdrawalScopeLabel(w)}</div>
                      <div className="text-admin-muted">
                        Par {w.name} ·{' '}
                        <a href={replyMailto(w)} className="underline">
                          {w.email}
                        </a>
                      </div>
                      <div className={ack.tone === 'error' ? 'font-semibold text-bento-red' : 'text-admin-muted'}>{ack.text}</div>
                      <div className="pt-1">
                        <WithdrawalHandledButton id={w.id} handled={Boolean(w.handled_at)} />
                      </div>
                    </div>
                  );
                })}
                <p className="text-[11px] text-admin-muted">
                  Rembourser dans Stripe sous 14 jours (articles et port payé), au plus tard quand l’article est revenu ou
                  que l’acheteur prouve son envoi. Puis corriger le stock si l’article revient.
                </p>
              </div>
            </Panel>
          ) : null}
          <Panel title="Étape">
            <div className="mb-3">
              <StatusBadge status={ORDER_BADGE[order.status]} label={ORDER_STATUS_LABELS[order.status]} />
            </div>
            <OrderActions
              id={order.id}
              status={order.status}
              delivery={order.delivery}
              mailSentAt={order.mail_sent_at}
              mailError={order.mail_error}
              hasEmail={Boolean(order.email)}
            />
            {steps.length > 0 ? (
              <ul className="mt-4 space-y-1 border-t border-admin-border pt-3 text-[12px] text-admin-muted">
                {steps.map((s) => (
                  <li key={s.label}>
                    {s.label} : {when(s.at)}
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>

          <Panel title="Acheteur">
            <div className="space-y-1 text-[13px]">
              <div className="font-semibold">{order.name || 'Sans nom'}</div>
              {order.email ? (
                <a href={`mailto:${order.email}?subject=${encodeURIComponent(`Ta commande ${order.number}`)}`} className="block underline">
                  {order.email}
                </a>
              ) : null}
              {order.phone ? <div className="font-mono">{order.phone}</div> : null}
              {billing.length > 0 ? (
                <address className="pt-2 not-italic leading-[1.6]">
                  <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">Facturation</div>
                  {billing.map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </address>
              ) : null}
            </div>
          </Panel>

          <Panel title="Paiement">
            <div className="space-y-1 text-[13px]">
              <div>Payée {when(order.paid_at) ? `le ${when(order.paid_at)}` : '·'}</div>
              <div className="text-admin-muted">
                {order.terms_accepted_at ? `CGV acceptées le ${when(order.terms_accepted_at)}` : 'Acceptation des CGV non reçue'}
              </div>
              {stripe ? (
                <a href={stripe} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-sm mt-2">
                  Voir dans Stripe
                </a>
              ) : null}
              <p className="pt-1 text-[11px] text-admin-muted">
                Un remboursement se fait dans Stripe ; la commande le note toute seule. Le stock, lui, se corrige à la main
                si l’article revient.
              </p>
            </div>
          </Panel>

          {order.invoice_number ? (
            <Panel title="Facture">
              <div className="space-y-1 text-[13px]">
                <div>
                  <span className="font-mono font-semibold">{order.invoice_number}</span>
                  {order.invoiced_at ? <span className="text-admin-muted"> · {when(order.invoiced_at)}</span> : null}
                </div>
                <div className={invoiceMail.tone === 'error' ? 'font-semibold text-bento-red' : 'text-admin-muted'}>
                  {invoiceMail.text}
                </div>
                {creditNotes.map((note) => (
                  <div key={note.number}>
                    Avoir <span className="font-mono">{note.number}</span> · {formatEuros(note.amount_cents)} · {when(note.created_at)}
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-2">
                  {invoiceLink ? (
                    <a href={invoiceLink} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-sm">
                      Voir la facture{creditNotes.length > 0 ? ' et les avoirs' : ''}
                    </a>
                  ) : null}
                  {invoiceLink && order.email && !order.invoice_mail_sent_at ? (
                    <a
                      href={invoiceMailto({
                        email: order.email,
                        name: order.name,
                        number: order.number,
                        invoice_number: order.invoice_number,
                        url: invoiceLink,
                      })}
                      className="admin-btn admin-btn-sm"
                    >
                      L’envoyer à la main
                    </a>
                  ) : null}
                </div>
              </div>
            </Panel>
          ) : null}
        </aside>
      </div>
    </PageShell>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="admin-card p-4">
      <h2 className="mb-3 border-b border-admin-border pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Line({
  label,
  value,
  strong,
  muted,
  danger,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
  danger?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-4 ${strong ? 'border-t border-admin-border pt-1 font-semibold' : ''} ${
        muted ? 'text-[11px] text-admin-muted' : ''
      } ${danger ? 'text-bento-red' : ''}`}
    >
      <dt>{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
