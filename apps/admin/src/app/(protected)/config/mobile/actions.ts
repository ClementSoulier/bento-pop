'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createMobileClient } from '@/lib/supabase/mobile';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';

const versionRegex = /^\d+\.\d+\.\d+$/;

const schema = z.object({
  maintenanceMode: z.boolean(),
  maintenanceTitle: z.string().trim().min(1, 'Titre requis').max(120, 'Titre trop long'),
  maintenanceMessage: z.string().trim().min(1, 'Message requis').max(500, 'Message trop long'),
  iosMinVersion: z.string().regex(versionRegex, 'Format X.Y.Z requis'),
  iosLatestVersion: z.string().regex(versionRegex, 'Format X.Y.Z requis'),
  androidMinVersion: z
    .string()
    .regex(versionRegex, 'Format X.Y.Z requis')
    .nullable()
    .or(z.literal('').transform(() => null)),
  androidLatestVersion: z
    .string()
    .regex(versionRegex, 'Format X.Y.Z requis')
    .nullable()
    .or(z.literal('').transform(() => null)),
});

export type MobileConfigPayload = z.input<typeof schema>;

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Met à jour la config mobile (`app_config` sur le projet Supabase mobile).
 * Service-role : bypass RLS, admin gate fait via `requireAdmin()` côté BO.
 */
export async function updateMobileConfig(input: MobileConfigPayload): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides' };
  }
  const mobile = createMobileClient();
  if (!mobile) {
    return { ok: false, error: 'Projet mobile non configuré côté BO.' };
  }
  const values = {
    maintenance_mode: parsed.data.maintenanceMode,
    maintenance_title: parsed.data.maintenanceTitle,
    maintenance_message: parsed.data.maintenanceMessage,
    ios_min_version: parsed.data.iosMinVersion,
    ios_latest_version: parsed.data.iosLatestVersion,
    android_min_version: parsed.data.androidMinVersion,
    android_latest_version: parsed.data.androidLatestVersion,
  };
  // Lu avant l'écriture pour que le journal nomme les clés vraiment changées.
  // Une lecture ratée n'empêche rien : toutes les clés passent alors pour changées.
  const { data: before } = await mobile
    .from('app_config')
    .select(
      'maintenance_mode, maintenance_title, maintenance_message, ios_min_version, ios_latest_version, android_min_version, android_latest_version',
    )
    .eq('id', 1)
    .maybeSingle();
  const { error } = await mobile.from('app_config').update(values).eq('id', 1);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/config/mobile');
  const cles = (Object.keys(values) as Array<keyof typeof values>).filter(
    (key) => !before || before[key] !== values[key],
  );
  await logAdminAction(admin, { action: 'reglages.app', details: { cles } });
  return { ok: true };
}

/** Allume ou éteint les quiz dans l'app, chantier 58 (D19). */
export async function setQuizSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Réglage inconnu.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Projet mobile non configuré côté BO.' };

  const { error } = await mobile
    .from('app_config')
    .update({ quiz_enabled: parsed.data })
    .eq('id', 1);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['quiz_enabled'], valeur: parsed.data },
  });
  revalidatePath('/config/mobile');
  revalidatePath('/quiz', 'layout');
  return { ok: true };
}

/** Allume ou éteint la série dans l'app, chantier 59 (§6). La base protège la journée. */
export async function setStreakSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Réglage inconnu.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Projet mobile non configuré côté BO.' };

  const { error } = await mobile
    .from('app_config')
    .update({ streak_enabled: parsed.data })
    .eq('id', 1);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['streak_enabled'], valeur: parsed.data },
  });
  revalidatePath('/config/mobile');
  revalidatePath('/quiz', 'layout');
  return { ok: true };
}

/** Allume ou éteint le quiz d'une œuvre et celui d'un bento, chantier 60 (D14). */
export async function setQuizWorksSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Réglage inconnu.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Projet mobile non configuré côté BO.' };

  const { error } = await mobile
    .from('app_config')
    .update({ quiz_works_enabled: parsed.data })
    .eq('id', 1);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['quiz_works_enabled'], valeur: parsed.data },
  });
  revalidatePath('/config/mobile');
  revalidatePath('/quiz', 'layout');
  return { ok: true };
}
