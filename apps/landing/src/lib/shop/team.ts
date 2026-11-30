/**
 * Les messages Discord de la boutique (docs/BOUTIQUE.md, D17), sur le webhook
 * `BOUTIQUE_DISCORD_WEBHOOK_URL` (runtime, facultatif) : jamais de nom ni
 * d'adresse, seulement le numéro, les articles, le montant et le mode.
 */
import type { PaidResult, RefundResult } from './webhook';
import { formatEuros } from './pricing';

export function paidMessage(result: PaidResult): string {
  const mode = result.delivery === 'pickup' ? `retrait à ${result.pickup_snapshot?.title ?? 'un événement'}` : 'envoi';
  const items = `${result.items} article${result.items > 1 ? 's' : ''}`;
  const base = `🛍️ Commande ${result.number} : ${items}, ${formatEuros(result.total_cents)}, ${mode}.`;
  return result.shortage
    ? `${base}\n⚠️ Payée après la remise en stock d’un panier abandonné : vérifier le stock avant de préparer.`
    : base;
}

export function refundMessage(result: RefundResult): string {
  return `💸 Remboursement ${result.number} : ${formatEuros(result.credit_note_cents)}, avoir ${result.credit_note_number}${
    result.full ? ' (commande remboursée en entier)' : ''
  }.`;
}
