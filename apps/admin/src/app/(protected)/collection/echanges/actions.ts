'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import {
  TRADE_BAN_REASONS,
  TRADE_UNBAN_REASONS,
  VOID_TRADE_REASONS,
  composeMotif,
} from '@/lib/collection-reasons';
import { createMobileClient } from '@/lib/supabase/mobile';
import { loadTrade, setTradeBan, setTradesEnabled, voidTrade } from '@/lib/trades';

/**
 * Les gestes de l'onglet Échanges et de la fiche d'un compte, chantier 47
 * (§6) : l'interrupteur, annuler un échange fait, couper ou rendre l'échange
 * d'un compte. La base décide ; chaque geste réussi va au journal, avec son
 * motif.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const idSchema = z.string().uuid();

function refresh(...userIds: (string | null)[]) {
  revalidatePath('/collection/echanges');
  revalidatePath('/collection/suivi');
  for (const id of userIds) if (id) revalidatePath(`/utilisateurs/${id}`);
}

/** L'interrupteur des échanges (T4) : éteint à la naissance, sans effet collection éteinte. */
export async function setTradesSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Valeur invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setTradesEnabled(mobile, parsed.data);
  if (!res.ok) return res;
  refresh();
  revalidatePath('/config/mobile');
  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['trades_enabled'], valeur: parsed.data },
  });
  return { ok: true, value: undefined };
}

/** Annule un échange fait : chaque exemplaire revient à son propriétaire. */
export async function voidTradeAction(
  tradeId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = idSchema.safeParse(tradeId);
  if (!parsed.success) return { ok: false, error: 'Échange invalide.' };
  const motif = composeMotif(VOID_TRADE_REASONS, reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const trade = await loadTrade(mobile, parsed.data);
  if (!trade) return { ok: false, error: 'Cet échange n’existe plus.' };
  const res = await voidTrade(mobile, trade.id, motif.motif, admin.email);
  if (!res.ok) return res;
  refresh(trade.from.id, trade.to.id);
  await logAdminAction(admin, {
    action: 'collection.echange_annule',
    target: trade.id,
    details: {
      de: trade.from.id,
      a: trade.to.id,
      donnee: trade.give?.name ?? null,
      recue: trade.get?.name ?? null,
      motif: motif.motif,
    },
  });
  return { ok: true, value: undefined };
}

/** Coupe l'échange d'un compte : ses propositions en cours se ferment. */
export async function suspendTradesAction(
  userId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = idSchema.safeParse(userId);
  if (!parsed.success) return { ok: false, error: 'Compte invalide.' };
  const motif = composeMotif(TRADE_BAN_REASONS, reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setTradeBan(mobile, parsed.data, true, motif.motif, admin.email);
  if (!res.ok) return res;
  refresh(parsed.data);
  await logAdminAction(admin, {
    action: 'collection.echange_coupe',
    target: parsed.data,
    details: { motif: motif.motif },
  });
  return { ok: true, value: undefined };
}

/** Rend l'échange à un compte. */
export async function restoreTradesAction(
  userId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = idSchema.safeParse(userId);
  if (!parsed.success) return { ok: false, error: 'Compte invalide.' };
  const motif = composeMotif(TRADE_UNBAN_REASONS, reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setTradeBan(mobile, parsed.data, false, motif.motif, admin.email);
  if (!res.ok) return res;
  refresh(parsed.data);
  await logAdminAction(admin, {
    action: 'collection.echange_rendu',
    target: parsed.data,
    details: { motif: motif.motif },
  });
  return { ok: true, value: undefined };
}
