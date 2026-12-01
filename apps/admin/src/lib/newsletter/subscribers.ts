/**
 * La liste de la newsletter au back-office (docs/NEWSLETTER.md) : provenance
 * lisible, et export CSV pour l'outil d'envoi. Seuls les inscrits confirmés y
 * figurent (D9) : une demande en attente n'est pas encore inscrite.
 */

export type SubscriberRow = {
  id: string;
  email: string;
  source: string;
  /** Date de la confirmation, donc de l'inscription. */
  confirmed_at: string;
};

/**
 * Le plafond du plan gratuit de Resend Marketing, et le seuil d'alerte
 * (docs/NEWSLETTER-ENVOI.md, D12) : au-delà de 1 000 contacts, l'envoi passe
 * au plan payant ou change d'outil.
 */
export const FREE_PLAN_CONTACTS = 1000;
export const FREE_PLAN_ALERT = 800;

const SOURCE_LABELS: Record<string, string> = {
  home: 'Accueil',
  footer: 'Pied de page',
  app: 'App',
  landing: 'Landing',
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

/** Une cellule CSV : entre guillemets dès qu'elle contient un séparateur. */
function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Le CSV de la liste : l'adresse d'abord, comme l'attendent les outils
 * d'envoi (Brevo, Mailchimp…), puis la date d'inscription, c'est-à-dire de la
 * confirmation (ISO 8601, UTC), et la provenance. Séparateur virgule, fins de
 * ligne CRLF (RFC 4180).
 */
export function subscribersCsv(rows: readonly SubscriberRow[]): string {
  const lines = [
    'email,inscrit_le,provenance',
    ...rows.map((r) =>
      [r.email, new Date(r.confirmed_at).toISOString(), sourceLabel(r.source)]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/** Filtre sur l'adresse, sans tenir compte de la casse ni des espaces autour. */
export function filterSubscribers(rows: readonly SubscriberRow[], query: string): SubscriberRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...rows];
  return rows.filter((r) => r.email.toLowerCase().includes(q));
}
