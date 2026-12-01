import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { invoiceMail, type InvoiceOrder } from './invoice';
import { sendShopMail } from './mail';

/**
 * Lire une facture en base et l'envoyer (docs/BOUTIQUE.md, D25), en
 * service-role : la page publique de la facture ne s'ouvre que par son jeton.
 */

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const SELECT =
  'id, number, invoice_number, invoice_token, invoiced_at, paid_at, delivery, name, email, shipping_address, billing_address, pickup_snapshot, shipping_cents, total_cents, vat_cents, shop_order_items(product_name, variant_label, unit_price_cents, quantity, created_at), shop_credit_notes(number, amount_cents, vat_cents, created_at)';

type Row = Omit<InvoiceOrder, 'items' | 'credit_notes'> & {
  id: string;
  invoice_token: string;
  shop_order_items: Array<InvoiceOrder['items'][number] & { created_at: string }>;
  shop_credit_notes: InvoiceOrder['credit_notes'];
};

export type LoadedInvoice = { id: string; token: string; order: InvoiceOrder };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadInvoice(supabase: Admin, by: { orderId: string } | { token: string }): Promise<LoadedInvoice | null> {
  const value = 'orderId' in by ? by.orderId : by.token;
  if (!UUID.test(value)) return null;
  const { data, error } = await supabase
    .from('shop_orders')
    .select(SELECT)
    .eq('orderId' in by ? 'id' : 'invoice_token', value)
    .not('invoice_number', 'is', null)
    .maybeSingle();
  if (error) throw new Error(`facture illisible : ${error.code} ${error.message}`);
  const row = data as unknown as Row | null;
  if (!row || !row.invoice_number || !row.invoiced_at) return null;
  const { id, invoice_token, shop_order_items, shop_credit_notes, ...rest } = row;
  return {
    id,
    token: invoice_token,
    order: {
      ...rest,
      items: [...shop_order_items].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      credit_notes: [...shop_credit_notes].sort((a, b) => a.number.localeCompare(b.number)),
    },
  };
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com').replace(/\/$/, '');
}

export const invoiceUrl = (token: string) => `${siteUrl()}/boutique/facture/${token}`;

/** Envoie la facture d'une commande payée et note le résultat sur elle. */
export async function sendInvoiceMail(supabase: Admin, orderId: string): Promise<void> {
  const invoice = await loadInvoice(supabase, { orderId });
  if (!invoice || !invoice.order.email) {
    console.error('[boutique] facture introuvable ou sans adresse après le paiement.');
    return;
  }
  const mail = invoiceMail(invoice.order, { siteUrl: siteUrl(), invoiceUrl: invoiceUrl(invoice.token) });
  const sent = await sendShopMail(invoice.order.email, mail, { idempotencyKey: `facture-${invoice.order.invoice_number}` });
  const { error } = await supabase
    .from('shop_orders')
    .update(
      sent.ok
        ? { invoice_mail_sent_at: new Date().toISOString(), invoice_mail_error: null }
        : { invoice_mail_error: sent.error.slice(0, 500) },
    )
    .eq('id', orderId);
  if (error) console.error(`[boutique] envoi de la facture non noté : ${error.code} ${error.message}`);
  if (!sent.ok) console.error(`[boutique] facture ${invoice.order.invoice_number} non partie : ${sent.error}`);
}
