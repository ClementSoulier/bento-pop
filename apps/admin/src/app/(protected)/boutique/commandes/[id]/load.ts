import 'server-only';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import type { PickupSnapshot } from '@/lib/shop/orders';
import { WITHDRAWAL_SELECT, type WithdrawalRow } from '@/lib/shop/withdrawals';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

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

/** Une commande, ses rétractations et ses avoirs, pour l'écran et pour les outils de Claude. */
export async function loadOrder(supabase: Client, id: string) {
  const [{ data }, withdrawalsRes, creditNotesRes] = await Promise.all([
    supabase
      .from('shop_orders')
      .select(
        'id, number, status, delivery, pickup_event_id, pickup_snapshot, email, name, phone, shipping_address, billing_address, subtotal_cents, shipping_cents, total_cents, vat_cents, refunded_cents, stripe_payment_intent_id, terms_accepted_at, tracking_number, paid_at, shipped_at, ready_at, handed_at, mail_sent_at, mail_error, invoice_number, invoice_token, invoiced_at, invoice_mail_sent_at, invoice_mail_error, shop_order_items(id, product_id, product_name, variant_label, unit_price_cents, quantity)',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('shop_withdrawals')
      .select(WITHDRAWAL_SELECT)
      .eq('order_id', id)
      .order('submitted_at', { ascending: false }),
    supabase
      .from('shop_credit_notes')
      .select('number, amount_cents, created_at')
      .eq('order_id', id)
      .order('number'),
  ]);
  return {
    order: data as unknown as OrderDetail | null,
    withdrawals: (withdrawalsRes.data ?? []) as unknown as WithdrawalRow[],
    creditNotes: (creditNotesRes.data ?? []) as unknown as Array<{
      number: string;
      amount_cents: number;
      created_at: string;
    }>,
  };
}
