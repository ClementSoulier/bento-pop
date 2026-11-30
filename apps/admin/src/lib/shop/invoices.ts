/**
 * La facture d'une commande au BO (docs/BOUTIQUE.md, D25) : elle est rendue
 * et envoyée par la landing au paiement ; le BO l'ouvre par son lien public et
 * dit si le mail est parti. Fonctions pures, testables seules.
 */

export type InvoiceMailState = { tone: 'ok' | 'error' | 'muted'; text: string };

const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

export function landingUrl(env: Partial<Record<string, string | undefined>> = process.env): string {
  return (env.LANDING_URL || 'https://bento-pop.com').replace(/\/+$/, '');
}

export function invoiceUrl(landing: string, token: string): string {
  return `${landing.replace(/\/+$/, '')}/boutique/facture/${token}`;
}

export function invoiceMailState(row: { invoice_mail_sent_at: string | null; invoice_mail_error: string | null }): InvoiceMailState {
  if (row.invoice_mail_sent_at) {
    return { tone: 'ok', text: `Facture envoyée le ${DATE_TIME.format(new Date(row.invoice_mail_sent_at))}` };
  }
  if (row.invoice_mail_error) return { tone: 'error', text: `Facture non partie : ${row.invoice_mail_error}` };
  return { tone: 'muted', text: 'Envoi de la facture non noté' };
}

/** Pour l'envoyer à la main depuis sa messagerie quand le mail n'est pas parti. */
export function invoiceMailto(o: { email: string; name: string | null; number: string; invoice_number: string; url: string }): string {
  const first = o.name?.trim().split(/\s+/)[0];
  const subject = `Ta facture ${o.invoice_number} (commande ${o.number})`;
  const body = [
    first ? `Bonjour ${first},` : 'Bonjour,',
    '',
    `Voici ta facture ${o.invoice_number} pour la commande ${o.number} : ${o.url}`,
    'Tu peux l’imprimer ou l’enregistrer en PDF depuis ton navigateur.',
    '',
    'La team Bento Pop',
  ].join('\n');
  return `mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
