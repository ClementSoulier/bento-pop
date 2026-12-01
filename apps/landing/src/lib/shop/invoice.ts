/**
 * La facture de la boutique et ses avoirs (docs/BOUTIQUE.md, D25) : un seul
 * rendu HTML, aux styles en ligne, qui sert à la fois au mail envoyé au
 * paiement (le mail est le support durable de la facture) et à la page
 * imprimable `/boutique/facture/<jeton>`. Rien ici ne touche au réseau.
 *
 * Les prix sont saisis TTC (D15) : le total HT et la TVA à 20 % viennent de la
 * commande (`vat_cents`, calculé par la base sur le total) ; le prix unitaire
 * HT de chaque ligne, mention obligatoire, est arrondi au centime.
 */
import { SHOP_LEGAL, WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from '../../content/shop-legal';
import type { ShopMail } from './mail';
import { formatEuros, formatEventDate } from './pricing';

export type InvoiceItem = { product_name: string; variant_label: string; unit_price_cents: number; quantity: number };
export type InvoiceCreditNote = { number: string; amount_cents: number; vat_cents: number; created_at: string };
export type InvoiceAddress = {
  name?: string | null;
  line1?: string | null;
  line2?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country?: string | null;
};

export type InvoiceOrder = {
  number: string;
  invoice_number: string;
  invoiced_at: string;
  paid_at: string | null;
  delivery: 'shipping' | 'pickup';
  name: string | null;
  email: string | null;
  shipping_address: InvoiceAddress | null;
  /** Nom et adresse de facturation (D28) ; vide sur une commande d'avant le correctif. */
  billing_address: InvoiceAddress | null;
  pickup_snapshot: { title: string; date: string; place: string; stand: string } | null;
  shipping_cents: number;
  total_cents: number;
  vat_cents: number;
  items: InvoiceItem[];
  credit_notes: InvoiceCreditNote[];
};

export const VAT_RATE_LABEL = '20 %';

/**
 * La catégorie de l'opération, mention obligatoire depuis le 1er septembre
 * 2026 (réforme de la facturation électronique) : la boutique ne vend que des
 * biens, le port en est l'accessoire.
 */
export const OPERATION_CATEGORY = 'Catégorie de l’opération : livraison de biens';

/** Le hors-taxe d'un prix TTC à 20 %, arrondi au centime. */
export function htCents(ttcCents: number): number {
  return Math.round(ttcCents / 1.2);
}

const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
/** « 30 novembre 2026 », et « 1er décembre 2026 » pour le premier du mois. */
export const formatInvoiceDate = (iso: string) => DAY.format(new Date(iso)).replace(/^1 /, '1er ');

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function addressLines(address: InvoiceAddress | null): string[] {
  if (!address) return [];
  const city = [str(address.postal_code), str(address.city)].filter(Boolean).join(' ');
  return [str(address.line1), str(address.line2), city, str(address.country) === 'FR' ? 'France' : str(address.country)].filter(
    Boolean,
  );
}

export function itemLabel(item: Pick<InvoiceItem, 'product_name' | 'variant_label'>): string {
  return item.variant_label === 'Taille unique' ? item.product_name : `${item.product_name} (${item.variant_label})`;
}

/** Les lignes de la facture, port compris pour un envoi. */
export function invoiceLines(order: InvoiceOrder): Array<{ label: string; quantity: number; unitTtc: number }> {
  const lines = order.items.map((i) => ({ label: itemLabel(i), quantity: i.quantity, unitTtc: i.unit_price_cents }));
  if (order.delivery === 'shipping') {
    lines.push({
      label: order.shipping_cents === 0 ? 'Envoi en France métropolitaine (offert)' : 'Envoi en France métropolitaine (La Poste)',
      quantity: 1,
      unitTtc: order.shipping_cents,
    });
  }
  return lines;
}

/**
 * Le client de la facture (D28) : le nom et l'adresse de facturation donnés à
 * Stripe, puis l'adresse mail. Une commande d'avant le correctif n'a que le nom.
 */
export function clientLines(order: InvoiceOrder): string[] {
  const name = str(order.billing_address?.name) || str(order.name);
  return [name, ...addressLines(order.billing_address), str(order.email)].filter(Boolean);
}

export function deliveryText(order: InvoiceOrder): string[] {
  if (order.delivery === 'pickup') {
    const p = order.pickup_snapshot;
    return p
      ? ['Retrait sur un événement', p.title, formatEventDate(p.date), [p.place, p.stand].filter(Boolean).join(', ')]
      : ['Retrait sur un événement'];
  }
  return ['Livraison', str(order.shipping_address?.name) || str(order.name), ...addressLines(order.shipping_address)].filter(
    Boolean,
  );
}

const SELLER_LINES = [
  `${SHOP_LEGAL.seller.name} (${SHOP_LEGAL.seller.brand})`,
  `SAS au capital de ${SHOP_LEGAL.seller.capital}`,
  SHOP_LEGAL.seller.address,
  SHOP_LEGAL.seller.rcs,
  `TVA intracommunautaire ${SHOP_LEGAL.seller.vat}`,
  SHOP_LEGAL.seller.email,
];

const cell = 'padding:6px 8px;border-bottom:1px solid #d9d2bd;vertical-align:top';
const num = `${cell};text-align:right;white-space:nowrap`;

/** La facture et ses avoirs, en HTML aux styles en ligne (mail et page). */
export function invoiceBodyHtml(order: InvoiceOrder, siteUrl: string): string {
  const site = siteUrl.replace(/\/+$/, '');
  const lines = invoiceLines(order);
  const buyer = clientLines(order);
  const totalHt = order.total_cents - order.vat_cents;
  const block = (title: string, rows: string[]) =>
    `<td style="width:50%;padding:0 12px 0 0;vertical-align:top;font-size:14px;line-height:1.5"><div style="font-weight:bold;text-transform:uppercase;font-size:11px;letter-spacing:1px;color:#555;margin-bottom:4px">${escape(title)}</div>${rows.map(escape).join('<br>')}</td>`;

  const creditNotes = order.credit_notes
    .map((note) => {
      const ht = note.amount_cents - note.vat_cents;
      return `<div style="margin-top:28px;padding-top:18px;border-top:3px solid #0a0a0a">
<h2 style="margin:0 0 4px;font-size:20px">Avoir ${escape(note.number)}</h2>
<p style="margin:0 0 12px;font-size:14px">Du ${escape(formatInvoiceDate(note.created_at))}, sur la facture ${escape(order.invoice_number)} (commande ${escape(order.number)}).<br>${escape(OPERATION_CATEGORY)}.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px">
<tr><td style="${cell}">Remboursement</td><td style="${num}">HT ${escape(formatEuros(ht))}</td><td style="${num}">TVA ${VAT_RATE_LABEL} ${escape(formatEuros(note.vat_cents))}</td><td style="${num};font-weight:bold">TTC ${escape(formatEuros(note.amount_cents))}</td></tr>
</table></div>`;
    })
    .join('\n');

  return `<div style="font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<h1 style="margin:0 0 4px;font-size:26px">Facture ${escape(order.invoice_number)}</h1>
<p style="margin:0 0 18px;font-size:14px">Du ${escape(formatInvoiceDate(order.invoiced_at))} · commande ${escape(order.number)}${
    order.paid_at ? `, payée le ${escape(formatInvoiceDate(order.paid_at))} par carte` : ''
  }<br>${escape(OPERATION_CATEGORY)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 18px"><tr>
${block('Vendeur', SELLER_LINES)}
${block('Client', [...buyer, ...(buyer.length > 0 ? [''] : []), ...deliveryText(order)])}
</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px">
<tr style="background:#0a0a0a;color:#fbf3de"><th style="${cell};text-align:left">Désignation</th><th style="${num}">Qté</th><th style="${num}">Prix unit. HT</th><th style="${num}">TVA</th><th style="${num}">Prix unit. TTC</th><th style="${num}">Total TTC</th></tr>
${lines
  .map(
    (l) =>
      `<tr><td style="${cell}">${escape(l.label)}</td><td style="${num}">${l.quantity}</td><td style="${num}">${escape(formatEuros(htCents(l.unitTtc)))}</td><td style="${num}">${VAT_RATE_LABEL}</td><td style="${num}">${escape(formatEuros(l.unitTtc))}</td><td style="${num}">${escape(formatEuros(l.unitTtc * l.quantity))}</td></tr>`,
  )
  .join('\n')}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px 0 0 auto;font-size:14px">
<tr><td style="padding:3px 16px 3px 0">Total HT</td><td style="text-align:right">${escape(formatEuros(totalHt))}</td></tr>
<tr><td style="padding:3px 16px 3px 0">TVA ${VAT_RATE_LABEL}</td><td style="text-align:right">${escape(formatEuros(order.vat_cents))}</td></tr>
<tr><td style="padding:3px 16px 3px 0;font-weight:bold">Total TTC</td><td style="text-align:right;font-weight:bold">${escape(formatEuros(order.total_cents))}</td></tr>
<tr><td style="padding:3px 16px 3px 0">Payé</td><td style="text-align:right">${escape(formatEuros(order.total_cents))}</td></tr>
</table>
${creditNotes}
<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#444">Vente régie par les conditions générales de vente : <a href="${escape(site)}/cgv" style="color:#0a0a0a">${escape(site)}/cgv</a>. Rétractation dans les 14 jours : <a href="${escape(site + WITHDRAWAL_PATH)}" style="color:#0a0a0a">${escape(WITHDRAWAL_LINK_LABEL)}</a>.</p>
</div>`;
}

/** La page imprimable, document HTML complet. */
export function invoicePageHtml(order: InvoiceOrder, siteUrl: string): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Facture ${escape(order.invoice_number)} · Bento Pop</title>
<style>
body{margin:0;padding:32px 16px;background:#fbbf24}
main{max-width:820px;margin:0 auto;background:#fff;border:4px solid #0a0a0a;border-radius:18px;padding:32px}
.aide{max-width:820px;margin:0 auto 16px;font:14px Helvetica,Arial,sans-serif;color:#0a0a0a}
@media print{body{background:#fff;padding:0}main{border:0;border-radius:0;padding:0}.aide{display:none}}
</style></head>
<body><p class="aide">Pour l’enregistrer en PDF : Imprimer, puis « Enregistrer au format PDF ».</p><main>
${invoiceBodyHtml(order, siteUrl)}
</main></body></html>`;
}

function greeting(name: string | null): string {
  const first = str(name).split(/\s+/)[0];
  return first ? `Bonjour ${first},` : 'Bonjour,';
}

/** Le mail du paiement : « merci », la facture complète, son lien imprimable. */
export function invoiceMail(order: InvoiceOrder, { siteUrl, invoiceUrl }: { siteUrl: string; invoiceUrl: string }): ShopMail {
  const subject = `Merci pour ta commande ${order.number} · facture ${order.invoice_number}`;
  const next =
    order.delivery === 'pickup'
      ? 'On te prévient par mail quand elle est prête à retirer sur l’événement.'
      : 'On te prévient par mail dès qu’elle part, avec le numéro de suivi La Poste.';

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#fbbf24;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;margin:0 auto;background:#fbf3de;border:4px solid #0a0a0a;border-radius:22px">
<tr><td style="padding:24px 28px 8px;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Bento Pop · La boutique</td></tr>
<tr><td style="padding:0 28px 8px;font-size:16px;line-height:1.55">
<p style="margin:8px 0 12px">${escape(greeting(order.name))}</p>
<p style="margin:0 0 12px">Merci pour ta commande ! Le paiement est bien reçu. ${escape(next)}</p>
<p style="margin:0 0 18px">Voici ta facture. Tu peux aussi <a href="${escape(invoiceUrl)}" style="color:#e63946;font-weight:bold">l’ouvrir pour l’imprimer ou l’enregistrer en PDF</a>.</p>
</td></tr>
<tr><td style="padding:0 28px 24px"><div style="background:#fff;border:3px solid #0a0a0a;border-radius:14px;padding:20px">${invoiceBodyHtml(order, siteUrl)}</div>
<p style="margin:18px 0 0;font-size:14px;color:#444">Une question ? Réponds simplement à ce mail.<br>La team Bento Pop</p></td></tr>
</table></body></html>`;

  const totalHt = order.total_cents - order.vat_cents;
  const text = [
    greeting(order.name),
    '',
    `Merci pour ta commande ! Le paiement est bien reçu. ${next}`,
    '',
    `FACTURE ${order.invoice_number}`,
    `Du ${formatInvoiceDate(order.invoiced_at)}, commande ${order.number}`,
    OPERATION_CATEGORY,
    '',
    'Vendeur :',
    ...SELLER_LINES,
    '',
    'Client :',
    ...clientLines(order),
    '',
    ...deliveryText(order),
    '',
    ...invoiceLines(order).map(
      (l) =>
        `${l.quantity} × ${l.label} : ${formatEuros(htCents(l.unitTtc))} HT, ${formatEuros(l.unitTtc)} TTC l’unité, ${formatEuros(l.unitTtc * l.quantity)} TTC`,
    ),
    '',
    `Total HT : ${formatEuros(totalHt)}`,
    `TVA ${VAT_RATE_LABEL} : ${formatEuros(order.vat_cents)}`,
    `Total TTC : ${formatEuros(order.total_cents)} (payé)`,
    '',
    `Imprimer ou enregistrer ta facture : ${invoiceUrl}`,
    `Conditions générales de vente : ${siteUrl.replace(/\/+$/, '')}/cgv`,
    `${WITHDRAWAL_LINK_LABEL} : ${siteUrl.replace(/\/+$/, '')}${WITHDRAWAL_PATH}`,
    '',
    'Une question ? Réponds simplement à ce mail.',
    'La team Bento Pop',
  ].join('\n');

  return { subject, html, text };
}
