'use server';

import { revalidatePath } from 'next/cache';
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { createResend, resendErrorMessage } from '@/lib/newsletter/resend';
import { createServerClient } from '@/lib/supabase/server';
import { readyMail, shippedMail, SHOP_MAIL_FROM, SHOP_MAIL_REPLY_TO, type OrderMailData } from '@/lib/shop/order-mail';
import { normalizeTracking, stepSendsMail, undoTarget, type PickupSnapshot } from '@/lib/shop/orders';

/**
 * Les étapes d'une commande au BO (docs/BOUTIQUE.md, D12 et D13). Chaque
 * passage est une écriture conditionnelle sur le statut attendu : deux clics,
 * deux onglets ou deux admins à la fois ne font passer la commande qu'une fois,
 * et n'envoient qu'un mail. La garde de la base (`shop_orders_guard`) refuse
 * de toute façon un passage interdit.
 *
 * Le mail part après le changement de statut. S'il échoue, la commande garde
 * son nouveau statut, l'erreur est notée sur la commande, et le BO propose
 * « Renvoyer le mail ».
 */

export type MailOutcome = 'sent' | 'failed' | 'none';
export type StepResult = { ok: true; mail: MailOutcome; mailError?: string } | { ok: false; error: string };

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

type OrderForMail = {
  id: string;
  number: string;
  status: ShopOrderStatus;
  delivery: ShopDelivery;
  email: string | null;
  name: string | null;
  total_cents: number;
  tracking_number: string | null;
  pickup_snapshot: PickupSnapshot | null;
  shop_order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
};

const CHANGED = 'La commande a changé entre-temps (un autre onglet, un autre admin ?). Recharge la page.';

function revalidateOrder(id: string) {
  revalidatePath('/boutique/commandes');
  revalidatePath(`/boutique/commandes/${id}`);
}

/** Passe une commande d'un statut attendu à un autre ; `false` si elle n'y était plus. */
async function move(
  supabase: Supabase,
  id: string,
  from: ShopOrderStatus,
  to: ShopOrderStatus,
  extra: { tracking_number?: string } = {},
): Promise<boolean> {
  const { data, error } = await supabase
    .from('shop_orders')
    .update({ status: to, ...extra } as never)
    .eq('id', id)
    .eq('status', from)
    .select('id');
  if (error) throw new Error(error.message);
  return Array.isArray(data) && data.length > 0;
}

/** Le numéro de la commande pour le journal, lu après coup ; à défaut, son identifiant. */
async function orderLabel(supabase: Supabase, id: string): Promise<string> {
  const { data } = await supabase.from('shop_orders').select('number').eq('id', id).maybeSingle();
  return (data as unknown as { number: string | null } | null)?.number || id;
}

/** Envoie le mail de l'étape où se trouve la commande, et note le résultat sur elle. */
async function sendStepMail(supabase: Supabase, id: string): Promise<{ mail: MailOutcome; mailError?: string }> {
  const { data } = await supabase
    .from('shop_orders')
    .select(
      'id, number, status, delivery, email, name, total_cents, tracking_number, pickup_snapshot, shop_order_items(product_name, variant_label, quantity)',
    )
    .eq('id', id)
    .maybeSingle();
  const order = data as unknown as OrderForMail | null;
  if (!order || !stepSendsMail(order.status)) return { mail: 'none' };

  const record = async (patch: { mail_sent_at: string | null; mail_error: string | null }) => {
    await supabase.from('shop_orders').update(patch as never).eq('id', id).eq('status', order.status);
  };

  const apiKey = process.env.RESEND_BOUTIQUE_API_KEY?.trim();
  if (!apiKey || !order.email) {
    const mailError = !apiKey ? 'RESEND_BOUTIQUE_API_KEY manquante sur le back-office.' : 'Commande sans adresse mail.';
    await record({ mail_sent_at: null, mail_error: mailError });
    return { mail: 'failed', mailError };
  }

  const landing = (process.env.LANDING_URL || 'https://bento-pop.com').replace(/\/$/, '');
  const mailData: OrderMailData = {
    number: order.number,
    name: order.name,
    items: order.shop_order_items.map((i) => ({
      productName: i.product_name,
      variantLabel: i.variant_label,
      quantity: i.quantity,
    })),
    totalCents: order.total_cents,
    trackingNumber: order.tracking_number,
    pickup: order.pickup_snapshot,
    shopUrl: `${landing}/boutique`,
  };
  const mail = order.status === 'shipped' ? shippedMail(mailData) : readyMail(mailData);

  try {
    const resend = createResend({ apiKey, baseUrl: process.env.RESEND_API_URL?.trim() });
    await resend.sendEmail({
      from: SHOP_MAIL_FROM,
      to: [order.email],
      reply_to: SHOP_MAIL_REPLY_TO,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    await record({ mail_sent_at: new Date().toISOString(), mail_error: null });
    return { mail: 'sent' };
  } catch (e) {
    // Jamais d'adresse dans le message : il finit aussi dans les journaux.
    const mailError = resendErrorMessage(e).slice(0, 500);
    console.warn(`[boutique] mail de la commande ${order.number} non parti :`, mailError);
    await record({ mail_sent_at: null, mail_error: mailError });
    return { mail: 'failed', mailError };
  }
}

/** « Marquer expédiée » : le numéro de suivi, puis le mail. */
export async function shipOrder(id: string, trackingInput: string): Promise<StepResult> {
  const admin = await requireAdmin();
  const tracking = normalizeTracking(trackingInput);
  if (!tracking) {
    return { ok: false, error: 'Numéro de suivi illisible : les 13 à 15 lettres et chiffres sous le code-barres.' };
  }
  const supabase = await createServerClient();
  try {
    if (!(await move(supabase, id, 'paid', 'shipped', { tracking_number: tracking }))) return { ok: false, error: CHANGED };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const mail = await sendStepMail(supabase, id);
  revalidateOrder(id);
  await logAdminAction(admin, {
    action: 'commande.expediee',
    target: await orderLabel(supabase, id),
    details: { mail: mail.mail },
  });
  return { ok: true, ...mail };
}

/** « Prête au retrait » : la commande est emballée pour l'événement, puis le mail. */
export async function markReady(id: string): Promise<StepResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  try {
    if (!(await move(supabase, id, 'paid', 'ready'))) return { ok: false, error: CHANGED };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const mail = await sendStepMail(supabase, id);
  revalidateOrder(id);
  await logAdminAction(admin, {
    action: 'commande.prete',
    target: await orderLabel(supabase, id),
    details: { mail: mail.mail },
  });
  return { ok: true, ...mail };
}

/** « Remise » : l'acheteur est reparti avec, sur l'événement. Pas de mail. */
export async function markHanded(id: string): Promise<StepResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  try {
    if (!(await move(supabase, id, 'ready', 'handed'))) return { ok: false, error: CHANGED };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidateOrder(id);
  await logAdminAction(admin, {
    action: 'commande.remise',
    target: await orderLabel(supabase, id),
  });
  return { ok: true, mail: 'none' };
}

/** Revenir d'un cran sur un clic de trop. Un mail déjà parti ne se rattrape pas. */
export async function undoOrderStep(id: string, from: ShopOrderStatus): Promise<StepResult> {
  const admin = await requireAdmin();
  const to = undoTarget(from);
  if (!to) return { ok: false, error: 'Rien à annuler pour cette commande.' };
  const supabase = await createServerClient();
  try {
    if (!(await move(supabase, id, from, to))) return { ok: false, error: CHANGED };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidateOrder(id);
  await logAdminAction(admin, {
    action: 'commande.etape_annulee',
    target: await orderLabel(supabase, id),
    details: { de: from, vers: to },
  });
  return { ok: true, mail: 'none' };
}

/** « Renvoyer le mail » de l'étape en cours, après un échec ou à la demande de l'acheteur. */
export async function resendOrderMail(id: string): Promise<StepResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  const mail = await sendStepMail(supabase, id);
  if (mail.mail === 'none') return { ok: false, error: 'Aucun mail à envoyer à cette étape.' };
  revalidateOrder(id);
  await logAdminAction(admin, {
    action: 'commande.mail_renvoye',
    target: await orderLabel(supabase, id),
    details: { mail: mail.mail },
  });
  return { ok: true, ...mail };
}
