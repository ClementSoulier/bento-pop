'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { quizRefusal, searchPattern } from '@/lib/quiz';
import { isDay, type QuizDayChoices } from '@/lib/quiz-days';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Choisir le quiz d'un jour qui vient, chantier 58 (§6). La base refuse celui
 * d'aujourd'hui, et d'écrire par-dessus un quiz qui a changé entre-temps.
 */

const day = z.string().refine(isDay);

const saveSchema = z.object({
  day,
  /** Ce qu'on avait sous les yeux. */
  revision: z.number().int(),
  /** `null` : le recomposer tout seul. */
  questions: z.array(z.string().uuid()).length(8).nullable(),
});

export type SaveDayResult = { ok: true; revision: number } | { ok: false; error: string };

export async function saveDayAction(input: z.infer<typeof saveSchema>): Promise<SaveDayResult> {
  const admin = await requireAdmin();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Ce quiz a une forme inattendue.' };
  const { questions, revision } = parsed.data;
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_quiz_day_save', {
    p_day: parsed.data.day,
    p_revision: revision,
    p_questions: questions,
    p_by: admin.userId,
  });
  // Le quiz affiché n'est plus le bon : la page le relit avec le message.
  if (error) {
    revalidatePath('/quiz/jour');
    return { ok: false, error: quizRefusal(error).error };
  }

  await logAdminAction(admin, {
    action: questions ? 'quiz.jour_choisi' : 'quiz.jour_recompose',
    target: data.day,
  });
  revalidatePath('/quiz/jour');
  return { ok: true, revision: data.revision };
}

const searchSchema = z.object({
  day,
  /** La question à remplacer. */
  out: z.string().uuid(),
  tag: z.string().max(30),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  text: z.string().max(80),
});

/** Les questions prêtes qui peuvent prendre une place, les plus fraîches d'abord. */
export async function searchChoicesAction(
  input: z.infer<typeof searchSchema>,
): Promise<({ ok: true } & QuizDayChoices) | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Cette recherche a une forme inattendue.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_quiz_day_search', {
    p_day: parsed.data.day,
    p_out: parsed.data.out,
    p_tag: parsed.data.tag || null,
    p_level: parsed.data.level,
    p_pattern: searchPattern(parsed.data.text),
  });
  if (error) return { ok: false, error: quizRefusal(error).error };
  return { ok: true, ...data };
}
