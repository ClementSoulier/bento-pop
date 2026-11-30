/**
 * Les mails de la boutique à l'acheteur (docs/BOUTIQUE.md, D12) : « ta commande
 * est partie » et « ta commande t'attend ». Le reçu de paiement, lui, vient de
 * Stripe. Fonctions pures : l'envoi passe par le client Resend du BO.
 *
 * Expéditeur sur `news.bento-pop.com`, le seul domaine libre du plan gratuit de
 * Resend ; les réponses vont à `contact@bento-pop.com`.
 */
import { formatEuros } from './money';
import { formatPickupDate, laPosteTrackingUrl, type PickupSnapshot } from './orders';

export const SHOP_MAIL_FROM = 'Bento Pop <boutique@news.bento-pop.com>';
export const SHOP_MAIL_REPLY_TO = 'contact@bento-pop.com';

export type OrderMailItem = { productName: string; variantLabel: string; quantity: number };

export type OrderMailData = {
  number: string;
  name: string | null;
  items: OrderMailItem[];
  totalCents: number;
  trackingNumber?: string | null;
  pickup?: PickupSnapshot | null;
  /** Adresse de la boutique sur la landing, pour le lien de bas de mail. */
  shopUrl: string;
};

export type OrderMail = { subject: string; html: string; text: string };

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Le prénom s'il y en a un, pour « Bonjour Ada », sinon « Bonjour ». */
function greeting(name: string | null): string {
  const first = name?.trim().split(/\s+/)[0];
  return first ? `Bonjour ${first},` : 'Bonjour,';
}

/** La fonctionnalité de rétractation de la landing (D21), rappelée dans chaque mail. */
const withdrawalUrl = (data: OrderMailData) => `${data.shopUrl.replace(/\/+$/, '')}/retractation`;

const itemLine = (item: OrderMailItem) =>
  `${item.quantity} × ${item.productName}${item.variantLabel === 'Taille unique' ? '' : ` (${item.variantLabel})`}`;

function layout(title: string, bodyHtml: string, data: OrderMailData): string {
  const items = data.items.map((item) => `<li style="margin:0 0 4px">${escape(itemLine(item))}</li>`).join('');
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:#fbbf24;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fbf3de;border:4px solid #0a0a0a;border-radius:22px">
<tr><td style="padding:24px 28px 8px;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Bento Pop · La boutique</td></tr>
<tr><td style="padding:0 28px 24px;font-size:16px;line-height:1.55">
<h1 style="margin:8px 0 16px;font-size:24px;line-height:1.2">${escape(title)}</h1>
<p style="margin:0 0 14px">${escape(greeting(data.name))}</p>
${bodyHtml}
<p style="margin:18px 0 6px;font-weight:bold">Commande ${escape(data.number)}</p>
<ul style="margin:0 0 10px;padding-left:20px">${items}</ul>
<p style="margin:0 0 18px">Total payé : ${escape(formatEuros(data.totalCents))}</p>
<p style="margin:0 0 14px;font-size:14px;color:#444">Changé d’avis ? Tu as 14 jours après l’avoir reçue pour y renoncer : <a href="${escape(withdrawalUrl(data))}" style="color:#e63946">Renoncer au contrat ici</a>.</p>
<p style="margin:0;font-size:14px;color:#444">Une question ? Réponds simplement à ce mail.<br>La team Bento Pop · <a href="${escape(data.shopUrl)}" style="color:#e63946">la boutique</a></p>
</td></tr></table></body></html>`;
}

function textFooter(data: OrderMailData): string {
  return [
    '',
    `Commande ${data.number}`,
    ...data.items.map((item) => `- ${itemLine(item)}`),
    `Total payé : ${formatEuros(data.totalCents)}`,
    '',
    'Changé d’avis ? Tu as 14 jours après l’avoir reçue pour y renoncer.',
    `Renoncer au contrat ici : ${withdrawalUrl(data)}`,
    '',
    'Une question ? Réponds simplement à ce mail.',
    `La team Bento Pop · ${data.shopUrl}`,
  ].join('\n');
}

/** « Ta commande BP-0042 est partie », avec le numéro de suivi La Poste. */
export function shippedMail(data: OrderMailData): OrderMail {
  const tracking = data.trackingNumber?.trim() || null;
  const title = 'Ta commande est partie !';
  const trackingHtml = tracking
    ? `<p style="margin:0 0 14px">Elle voyage avec La Poste. Ton numéro de suivi : <strong>${escape(tracking)}</strong><br><a href="${escape(laPosteTrackingUrl(tracking))}" style="color:#e63946;font-weight:bold">Suivre le colis sur laposte.fr</a></p>`
    : '<p style="margin:0 0 14px">Elle voyage avec La Poste et arrive d’ici quelques jours.</p>';
  return {
    subject: `Ta commande ${data.number} est partie`,
    html: layout(title, `<p style="margin:0 0 14px">Bonne nouvelle : on vient de poster ta commande.</p>${trackingHtml}`, data),
    text: [
      greeting(data.name),
      '',
      'Bonne nouvelle : on vient de poster ta commande.',
      tracking
        ? `Elle voyage avec La Poste. Ton numéro de suivi : ${tracking}\nSuivre le colis : ${laPosteTrackingUrl(tracking)}`
        : 'Elle voyage avec La Poste et arrive d’ici quelques jours.',
      textFooter(data),
    ].join('\n'),
  };
}

/** « Ta commande BP-0042 t'attend à <événement> », avec la date, le lieu et le stand. */
export function readyMail(data: OrderMailData): OrderMail {
  const pickup = data.pickup;
  const where = pickup
    ? [pickup.title, formatPickupDate(pickup.date), pickup.place, pickup.stand].filter(Boolean)
    : ['l’événement choisi'];
  const title = 'Ta commande t’attend !';
  return {
    subject: pickup ? `Ta commande ${data.number} t’attend à ${pickup.title}` : `Ta commande ${data.number} est prête`,
    html: layout(
      title,
      `<p style="margin:0 0 14px">Ta commande est prête, on te la remet sur place :</p>
<p style="margin:0 0 14px;padding:12px 14px;border:3px solid #0a0a0a;border-radius:14px;background:#fff8e6"><strong>${where.map(escape).join('<br>')}</strong></p>
<p style="margin:0 0 14px">Présente ce mail, ou donne simplement ton numéro de commande <strong>${escape(data.number)}</strong>, au stand Bento Pop.</p>`,
      data,
    ),
    text: [
      greeting(data.name),
      '',
      'Ta commande est prête, on te la remet sur place :',
      ...where,
      '',
      `Présente ce mail, ou donne simplement ton numéro de commande ${data.number}, au stand Bento Pop.`,
      textFooter(data),
    ].join('\n'),
  };
}
