'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { quizRefusal } from '@/lib/quiz';
import { createMobileClient } from '@/lib/supabase/mobile';

/** Ouvrir, programmer, fermer et ranger les thèmes ; décaler les sorties. 58 et 65, §5. */

export type ThemeResult = { ok: true } | { ok: false; error: string };

const key = z.string().regex(/^[a-z][a-z0-9_]{2,29}$/);
const NO_CONFIG = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const openSchema = z.discriminatedUnion('when', [
  z.object({ theme: key, when: z.enum(['now', 'closed']) }),
  z.object({ theme: key, when: z.literal('date'), at: z.string().datetime() }),
]);

export async function setThemeOpenAction(input: z.infer<typeof openSchema>): Promise<ThemeResult> {
  const admin = await requireAdmin();
  const parsed = openSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Choisis une date et une heure.' };
  const { theme, when } = parsed.data;
  const at = parsed.data.when === 'date' ? parsed.data.at : null;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { error } = await mobile.rpc('admin_quiz_theme_open', {
    p_key: theme,
    p_when: when,
    p_at: at,
  });
  if (error) return { ok: false, error: quizRefusal(error).error };

  await logAdminAction(admin, {
    action:
      when === 'now'
        ? 'quiz.theme_ouvert'
        : when === 'date'
          ? 'quiz.theme_programme'
          : 'quiz.theme_ferme',
    target: theme,
    ...(at && { details: { ouverture: at } }),
  });
  revalidatePath('/quiz/themes', 'layout');
  return { ok: true };
}

/** `keys` : tous les thèmes, dans le nouvel ordre. */
export async function sortThemesAction(keys: string[]): Promise<ThemeResult> {
  const admin = await requireAdmin();
  const parsed = z.array(key).min(1).max(60).safeParse(keys);
  if (!parsed.success) return { ok: false, error: 'La liste a une forme inattendue.' };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { error } = await mobile.rpc('admin_quiz_themes_sort', { p_keys: parsed.data });
  if (error) return { ok: false, error: quizRefusal(error).error };

  await logAdminAction(admin, { action: 'quiz.themes_ranges', details: { ordre: parsed.data } });
  revalidatePath('/quiz/themes');
  return { ok: true };
}

/** Décale d'une semaine tout ce qui n'est pas sorti, étapes et thèmes. */
export async function shiftReleasesAction(
  weeks: 1 | -1,
): Promise<{ ok: true; moved: number } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const parsed = z.union([z.literal(1), z.literal(-1)]).safeParse(weeks);
  if (!parsed.success) return { ok: false, error: 'Ce décalage n’est pas prévu.' };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_releases_shift', {
    p_weeks: parsed.data,
    p_by: admin.userId,
  });
  if (error) {
    return {
      ok: false,
      error: error.message.includes('quiz_step_past')
        ? 'Une de ces sorties tomberait dans le passé. Rien n’a bougé.'
        : quizRefusal(error).error,
    };
  }

  await logAdminAction(admin, {
    action: 'quiz.sorties_decalees',
    details: { semaines: parsed.data, sorties: data },
  });
  revalidatePath('/quiz/themes', 'layout');
  return { ok: true, moved: data };
}
