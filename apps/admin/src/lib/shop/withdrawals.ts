/**
 * Les rétractations au BO (docs/BOUTIQUE.md, D21) : envoyées par l'acheteur
 * depuis « Renoncer au contrat ici » sur la landing, elles se lisent ici et se
 * marquent traitées une fois l'article revenu et le remboursement fait dans
 * Stripe. Fonctions pures, testables seules.
 */
import type { ShopOrderStatus, ShopWithdrawalScope } from '@bento-pop/supabase/types';

export type WithdrawalRow = {
  id: string;
  order_id: string | null;
  order_number: string;
  name: string;
  email: string;
  scope: ShopWithdrawalScope;
  items: string | null;
  submitted_at: string;
  ack_sent_at: string | null;
  ack_error: string | null;
  handled_at: string | null;
  shop_orders?: { number: string; status: ShopOrderStatus } | null;
};

export const WITHDRAWAL_SELECT =
  'id, order_id, order_number, name, email, scope, items, submitted_at, ack_sent_at, ack_error, handled_at';

export const WITHDRAWAL_VIEWS = [
  { value: 'a-traiter', label: 'À traiter' },
  { value: 'toutes', label: 'Toutes' },
] as const;

export type WithdrawalView = (typeof WITHDRAWAL_VIEWS)[number]['value'];

export function withdrawalView(value: string | undefined): WithdrawalView {
  return value === 'toutes' ? 'toutes' : 'a-traiter';
}

export function withdrawalScopeLabel(row: Pick<WithdrawalRow, 'scope' | 'items'>): string {
  return row.scope === 'all' ? 'Toute la commande' : `Une partie : ${row.items ?? ''}`;
}

const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' });
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Paris' });

/** « 30 nov. 2026 à 16:42:07 » : la date et l'heure qui font foi. */
export function formatWithdrawalDate(iso: string): string {
  const date = new Date(iso);
  return `${DAY.format(date)} à ${TIME.format(date)}`;
}

export type AckState = { tone: 'ok' | 'error' | 'muted'; text: string };

/** L'accusé de réception parti, en échec, ou pas encore noté. */
export function ackState(row: Pick<WithdrawalRow, 'ack_sent_at' | 'ack_error'>): AckState {
  if (row.ack_sent_at) return { tone: 'ok', text: `Accusé envoyé le ${formatWithdrawalDate(row.ack_sent_at)}` };
  if (row.ack_error) return { tone: 'error', text: `Accusé non parti : ${row.ack_error}` };
  return { tone: 'muted', text: 'Accusé non noté' };
}

/**
 * Le lien pour répondre à la main, depuis sa messagerie : quand l'accusé n'est
 * pas parti, ou que la commande reste à retrouver. Le corps reprend la
 * déclaration, sa date et son heure, comme l'accusé automatique.
 */
export function replyMailto(row: WithdrawalRow): string {
  const subject = `Ta rétractation (${row.order_number})`;
  const body = [
    `Bonjour ${row.name.split(/\s+/)[0] ?? ''},`,
    '',
    `Nous avons bien reçu ta rétractation, envoyée le ${formatWithdrawalDate(row.submitted_at)} (heure de Paris) :`,
    `Nom et prénom : ${row.name}`,
    `Commande : ${row.order_number}`,
    `Adresse email : ${row.email}`,
    `Rétractation : ${row.scope === 'all' ? 'toute la commande' : `une partie de la commande : ${row.items ?? ''}`}`,
    '',
  ].join('\n');
  return `mailto:${encodeURIComponent(row.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
