/**
 * Les messages Discord de la boutique (docs/BOUTIQUE.md, D17), sur le webhook
 * `BOUTIQUE_DISCORD_WEBHOOK_URL` (runtime, facultatif) : jamais de nom ni
 * d'adresse, seulement le numéro, les articles, le montant et le mode.
 */
import type { AmountMismatch, PaidResult, RefundResult } from './webhook';
import { formatEuros } from './pricing';

export function paidMessage(result: PaidResult, mismatch: AmountMismatch | null = null): string {
  const mode = result.delivery === 'pickup' ? `retrait à ${result.pickup_snapshot?.title ?? 'un événement'}` : 'envoi';
  const items = `${result.items} article${result.items > 1 ? 's' : ''}`;
  const lines = [
    `🛍️ Commande ${result.number} : ${items}, ${formatEuros(result.total_cents)}, ${mode}.`,
  ];
  if (result.shortage) {
    lines.push(
      '⚠️ Payée après la remise en stock d’un panier abandonné : vérifier le stock avant de préparer.',
    );
  }
  if (mismatch) {
    const paid =
      mismatch.paidCents === null
        ? 'un montant inconnu'
        : mismatch.currency === 'eur'
          ? formatEuros(mismatch.paidCents)
          : `${mismatch.paidCents} centimes en ${(mismatch.currency ?? '?').toUpperCase()}`;
    lines.push(
      `⚠️ Stripe a encaissé ${paid} au lieu de ${formatEuros(result.total_cents)} : vérifier le paiement avant de préparer.`,
    );
  }
  return lines.join('\n');
}

export function refundMessage(result: RefundResult): string {
  return `💸 Remboursement ${result.number} : ${formatEuros(result.credit_note_cents)}, avoir ${result.credit_note_number}${
    result.full ? ' (commande remboursée en entier)' : ''
  }.`;
}
