'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  activateAchievement,
  createAchievement,
  deactivateAchievement,
  deleteAchievement,
  reorderAchievement,
  setAchievementsEnabled,
  updateAchievement,
  type AchievementInput,
} from '@/lib/achievements';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Les gestes de la page « Succès (mobile) », chantier 42 (§7.1). Le projet
 * mobile s'écrit en service-role, ici seulement ; chaque geste réussi va au
 * journal. La validation fine vit dans `lib/achievements.ts`, testée.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const keySchema = z.string().regex(/^[a-z][a-z0-9_]{2,39}$/);

const inputSchema = z.object({
  counter: z.string(),
  threshold: z.union([z.number(), z.string()]),
  title: z.string(),
  rule: z.string(),
  reward: z.string(),
  tip: z.string(),
  pushTitle: z.string(),
  pushBody: z.string(),
  popy: z.string(),
  tint: z.string(),
});

function refresh(key?: string) {
  revalidatePath('/collection/succes');
  if (key) revalidatePath(`/collection/succes/${key}`);
}

/** Crée un succès, inactif : rien ne se montre avant l'activation (D7). */
export async function createAchievementAction(
  input: AchievementInput,
): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await createAchievement(mobile, parsed.data);
  if (!res.ok) return res;
  refresh(res.value);
  await logAdminAction(admin, {
    action: 'succes.cree',
    target: res.value,
    details: {
      titre: parsed.data.title.trim(),
      compteur: parsed.data.counter,
      seuil: String(parsed.data.threshold),
    },
  });
  return res;
}

/** Les textes, la Popy, la teinte ; le compteur et le seuil tant que personne ne l'a. */
export async function updateAchievementAction(
  key: string,
  input: AchievementInput,
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedKey = keySchema.safeParse(key);
  const parsed = inputSchema.safeParse(input);
  if (!parsedKey.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await updateAchievement(mobile, parsedKey.data, parsed.data);
  if (!res.ok) return res;
  refresh(parsedKey.data);
  if (res.value.changed.length > 0) {
    await logAdminAction(admin, {
      action: 'succes.modifie',
      target: parsedKey.data,
      details: { champs: res.value.changed },
    });
  }
  return { ok: true, value: res.value.changed.length };
}

/** Active et accorde à ceux qui le méritent déjà, sans push (D4) : rend leur nombre. */
export async function activateAchievementAction(key: string): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedKey = keySchema.safeParse(key);
  if (!parsedKey.success) return { ok: false, error: 'Clé invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await activateAchievement(mobile, parsedKey.data);
  if (!res.ok) return res;
  refresh(parsedKey.data);
  await logAdminAction(admin, {
    action: 'succes.active',
    target: parsedKey.data,
    details: { accordes: res.value },
  });
  return res;
}

/** Le retire de la liste à débloquer, sans le reprendre : rend le nombre qui le gardent. */
export async function deactivateAchievementAction(key: string): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedKey = keySchema.safeParse(key);
  if (!parsedKey.success) return { ok: false, error: 'Clé invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await deactivateAchievement(mobile, parsedKey.data);
  if (!res.ok) return res;
  refresh(parsedKey.data);
  await logAdminAction(admin, {
    action: 'succes.desactive',
    target: parsedKey.data,
    details: { gardent: res.value },
  });
  return res;
}

/** Un brouillon que personne n'a : il disparaît. */
export async function deleteAchievementAction(key: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedKey = keySchema.safeParse(key);
  if (!parsedKey.success) return { ok: false, error: 'Clé invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await deleteAchievement(mobile, parsedKey.data);
  if (!res.ok) return res;
  refresh();
  await logAdminAction(admin, {
    action: 'contenu.supprime',
    target: parsedKey.data,
    details: { type: 'succes', titre: res.value },
  });
  return { ok: true, value: undefined };
}

/** Un cran plus haut ou plus bas dans l'ordre de l'app et du site. */
export async function moveAchievementAction(
  key: string,
  direction: 'up' | 'down',
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedKey = keySchema.safeParse(key);
  const parsedDirection = z.enum(['up', 'down']).safeParse(direction);
  if (!parsedKey.success || !parsedDirection.success)
    return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await reorderAchievement(mobile, parsedKey.data, parsedDirection.data);
  if (!res.ok) return res;
  refresh();
  if (res.value > 0) {
    await logAdminAction(admin, {
      action: 'succes.ordre',
      target: parsedKey.data,
      details: { sens: parsedDirection.data === 'up' ? 'monte' : 'descend' },
    });
  }
  return res;
}

/**
 * L'interrupteur des succès (D10), jusqu'ici en SQL seulement. Éteint, l'app
 * et le site n'en montrent aucun et aucun push ne part ; ils continuent de se
 * poser en silence.
 */
export async function setAchievementsSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Valeur invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setAchievementsEnabled(mobile, parsed.data);
  if (!res.ok) return res;
  refresh();
  revalidatePath('/config/mobile');
  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['achievements_enabled'], valeur: parsed.data },
  });
  return { ok: true, value: undefined };
}
