'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { giveCapsule } from '@/lib/capsules';
import { giveVignette, revokeCopy } from '@/lib/collection';
import {
  GIFT_REASONS,
  REVOKE_REASONS,
  composeCapsuleMotif,
  composeMotif,
} from '@/lib/collection-reasons';
import { setMemberCounted } from '@/lib/frequentation';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Les gestes de la fiche d'un compte sur sa collection, chantier 43 (§7.2) :
 * donner une vignette, retirer un exemplaire. Toujours avec un motif, écrit
 * au journal en clair. La base refuse un compte non gardé, une série pas
 * sortie, une légendaire.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const idSchema = z.string().uuid();

function refresh(userId: string) {
  revalidatePath(`/utilisateurs/${userId}`);
  revalidatePath('/collection');
  revalidatePath('/collection/suivi');
  revalidatePath('/collection/capsules');
}

/** Donne une vignette à un compte gardé ; rend l'exemplaire créé. */
export async function giveVignetteAction(
  userId: string,
  vignetteId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsedUser = idSchema.safeParse(userId);
  const parsedVignette = idSchema.safeParse(vignetteId);
  if (!parsedUser.success || !parsedVignette.success) return { ok: false, error: 'Don invalide.' };
  const motif = composeMotif(GIFT_REASONS, reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await giveVignette(mobile, parsedUser.data, parsedVignette.data);
  if (!res.ok) return res;
  refresh(parsedUser.data);
  await logAdminAction(admin, {
    action: 'collection.vignette_donnee',
    target: parsedUser.data,
    details: {
      vignette: res.value.vignette,
      serie: res.value.series,
      exemplaire: res.value.copyId,
      motif: motif.motif,
    },
  });
  return { ok: true, value: res.value.copyId };
}

/** Retire un exemplaire : sa ligne reste, il ne compte plus nulle part (D10). */
export async function revokeCopyAction(
  copyId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedCopy = idSchema.safeParse(copyId);
  if (!parsedCopy.success) return { ok: false, error: 'Exemplaire invalide.' };
  const motif = composeMotif(REVOKE_REASONS, reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await revokeCopy(mobile, parsedCopy.data);
  if (!res.ok) return res;
  refresh(res.value.userId);
  await logAdminAction(admin, {
    action: 'collection.exemplaire_retire',
    target: res.value.userId,
    details: { vignette: res.value.vignette, exemplaire: parsedCopy.data, motif: motif.motif },
  });
  return { ok: true, value: undefined };
}

/**
 * Offre une capsule à un compte gardé, chantier 44 (§7.4) : elle se tire
 * comme celle de la semaine (D16) et fait sa ligne dans Notifs. Le motif
 * reste dans la base et au journal ; le compte ne le voit pas.
 */
export async function giveCapsuleAction(
  userId: string,
  reasonId: string,
  detail: string,
): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsedUser = idSchema.safeParse(userId);
  if (!parsedUser.success) return { ok: false, error: 'Compte invalide.' };
  const motif = composeCapsuleMotif(reasonId, String(detail ?? ''));
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await giveCapsule(mobile, parsedUser.data, motif.motif);
  if (!res.ok) return res;
  refresh(parsedUser.data);
  await logAdminAction(admin, {
    action: 'collection.capsule_offerte',
    target: parsedUser.data,
    details: { capsule: res.value, motif: motif.motif },
  });
  return { ok: true, value: res.value };
}

/**
 * Compte ou non un membre dans la fréquentation, chantier 56 (D10). Éteindre
 * efface ses jours de visite. Rien n'entre au journal si rien n'a changé, sur
 * un double clic ou une fiche restée ouverte.
 */
export async function setMemberCountedAction(
  userId: string,
  counted: boolean,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ userId: idSchema, counted: z.boolean() }).safeParse({ userId, counted });
  if (!parsed.success) return { ok: false, error: 'Compte invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setMemberCounted(mobile, parsed.data.userId, parsed.data.counted);
  if (!res.ok) return res;
  revalidatePath(`/utilisateurs/${parsed.data.userId}`);
  revalidatePath('/utilisateurs');
  revalidatePath('/frequentation');
  if (res.changed) {
    await logAdminAction(admin, {
      action: 'compte.frequentation',
      target: parsed.data.userId,
      details: { compte: parsed.data.counted },
    });
  }
  return { ok: true, value: undefined };
}
