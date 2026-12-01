'use server';

import { revalidatePath } from 'next/cache';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HandledResult = { ok: true } | { ok: false; error: string };

/**
 * Marque une rétractation traitée (article revenu, remboursement fait dans
 * Stripe), ou la rouvre. Écriture conditionnelle : un second onglet resté
 * ouvert ne la retourne pas dans l'autre sens sans le dire. La base ne laisse
 * le BO toucher qu'à `handled_at` : la déclaration ne se réécrit pas.
 */
export async function setWithdrawalHandled(id: string, handled: boolean): Promise<HandledResult> {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { ok: false, error: 'Rétractation inconnue.' };
  const supabase = await createServerClient();
  const base = supabase
    .from('shop_withdrawals')
    .update({ handled_at: handled ? new Date().toISOString() : null } as never)
    .eq('id', id);
  const { data, error } = await (handled ? base.is('handled_at', null) : base.not('handled_at', 'is', null)).select(
    'order_id',
  );
  if (error) return { ok: false, error: error.message };
  const rows = (data ?? []) as unknown as Array<{ order_id: string | null }>;
  if (rows.length === 0) {
    return { ok: false, error: 'La rétractation a changé entre-temps (un autre onglet ?). Recharge la page.' };
  }
  revalidatePath('/boutique/retractations');
  revalidatePath('/boutique/commandes');
  const orderId = rows[0]?.order_id;
  if (orderId) revalidatePath(`/boutique/commandes/${orderId}`);
  // Une seule action pour les deux sens : `traitee` dit si elle est traitée ou rouverte.
  await logAdminAction(admin, {
    action: 'retractation.traitee',
    target: id,
    details: { traitee: handled, commande: orderId ?? null },
  });
  return { ok: true };
}
