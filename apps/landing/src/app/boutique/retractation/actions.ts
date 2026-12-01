'use server';

import { headers } from 'next/headers';
import { after } from 'next/server';
import { clientAddress } from '@/lib/bento/visits';
import { postToDiscord } from '@/lib/newsletter/discord';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendShopMail } from '@/lib/shop/mail';
import {
  parseWithdrawal,
  withdrawalAckMail,
  withdrawalDiscordMessage,
  type WithdrawalField,
  type WithdrawalPageReceipt,
  type WithdrawalReceipt,
} from '@/lib/shop/withdrawal';
import type { ShopRecordWithdrawalResult } from '@bento-pop/supabase/types';

/**
 * « Confirmer la rétractation » (docs/BOUTIQUE.md, D21).
 *
 * La déclaration s'enregistre en service-role (`shop_record_withdrawal`), puis
 * l'accusé de réception part tout de suite par Resend, même quand la commande
 * n'est pas retrouvée : la loi le demande pour toute déclaration envoyée par
 * la fonctionnalité. S'il ne part pas, la page le dit et l'équipe le voit au
 * BO. Discord est prévenu après la réponse, sans nom ni adresse
 * (`BOUTIQUE_DISCORD_WEBHOOK_URL`, runtime, facultative).
 */

export type WithdrawalResult =
  | { status: 'done'; receipt: WithdrawalPageReceipt; ackSent: boolean }
  | { status: 'invalid'; errors: Partial<Record<WithdrawalField, string>> }
  | { status: 'error'; reason: 'rate_limited' | 'unavailable' };

/** Cinq déclarations par adresse IP et par quart d'heure : l'accusé est un mail. */
const limiter = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com').replace(/\/$/, '');
}

export async function submitWithdrawal(formData: FormData): Promise<WithdrawalResult> {
  const parsed = parseWithdrawal(formData);
  if (!parsed.ok) return { status: 'invalid', errors: parsed.errors };
  const input = parsed.value;

  if (!limiter.take(clientAddress(await headers()) ?? 'inconnu')) {
    return { status: 'error', reason: 'rate_limited' };
  }

  const supabase = createAdminClient();
  if (!supabase) return { status: 'error', reason: 'unavailable' };

  const { data, error } = await supabase.rpc('shop_record_withdrawal', {
    p_order_number: input.orderNumber,
    p_name: input.name,
    p_email: input.email,
    p_scope: input.scope,
    p_items: input.items,
  });
  if (error || !data) {
    console.error(
      `[boutique] rétractation refusée par la base : ${error?.code ?? '?'} ${error?.message ?? ''}`,
    );
    return { status: 'error', reason: 'unavailable' };
  }
  const recorded = data as ShopRecordWithdrawalResult;
  const receipt: WithdrawalReceipt = {
    ...input,
    orderNumber: recorded.order_number,
    submittedAt: recorded.submitted_at,
    matched: recorded.matched,
  };

  const sent = await sendShopMail(input.email, withdrawalAckMail(receipt, siteUrl()), {
    idempotencyKey: `retractation-${recorded.id}`,
  });
  const { error: ackError } = await supabase
    .from('shop_withdrawals')
    .update(
      sent.ok ? { ack_sent_at: new Date().toISOString() } : { ack_error: sent.error.slice(0, 500) },
    )
    .eq('id', recorded.id);
  if (ackError)
    console.error(`[boutique] état de l’accusé non noté : ${ackError.code} ${ackError.message}`);
  if (!sent.ok) console.error(`[boutique] accusé de rétractation non parti : ${sent.error}`);

  after(() =>
    postToDiscord(process.env.BOUTIQUE_DISCORD_WEBHOOK_URL, withdrawalDiscordMessage(receipt)),
  );

  // Le rapprochement avec une commande ne repart pas vers le navigateur.
  const { matched: _matched, ...pageReceipt } = receipt;
  return { status: 'done', receipt: pageReceipt, ackSent: sent.ok };
}
