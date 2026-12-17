'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { quizRefusal } from '@/lib/quiz';
import { createMobileClient } from '@/lib/supabase/mobile';

/** Ouvrir, fermer et ranger les thèmes, chantier 58 (§6). */

export type ThemeResult = { ok: true } | { ok: false; error: string };

const key = z.string().regex(/^[a-z][a-z0-9_]{2,29}$/);

export async function setThemeOpenAction(theme: string, open: boolean): Promise<ThemeResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ theme: key, open: z.boolean() }).safeParse({ theme, open });
  if (!parsed.success) return { ok: false, error: 'Ce thème n’existe pas.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { error } = await mobile.rpc('admin_quiz_theme_save', {
    p_key: parsed.data.theme,
    p_open: parsed.data.open,
  });
  if (error) return { ok: false, error: quizRefusal(error).error };

  await logAdminAction(admin, {
    action: parsed.data.open ? 'quiz.theme_ouvert' : 'quiz.theme_ferme',
    target: parsed.data.theme,
  });
  revalidatePath('/quiz/themes');
  return { ok: true };
}

/** `keys` : tous les thèmes, dans le nouvel ordre. */
export async function sortThemesAction(keys: string[]): Promise<ThemeResult> {
  const admin = await requireAdmin();
  const parsed = z.array(key).min(1).max(60).safeParse(keys);
  if (!parsed.success) return { ok: false, error: 'La liste a une forme inattendue.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { error } = await mobile.rpc('admin_quiz_themes_sort', { p_keys: parsed.data });
  if (error) return { ok: false, error: quizRefusal(error).error };

  await logAdminAction(admin, { action: 'quiz.themes_ranges', details: { ordre: parsed.data } });
  revalidatePath('/quiz/themes');
  return { ok: true };
}
