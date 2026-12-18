'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { quizRefusal } from '@/lib/quiz';
import { WORK_ITEMS_MAX, WORK_NAME_MAX, coverOf, workProblem } from '@/lib/quiz-works';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Ranger des fiches du catalogue dans une œuvre, chantier 60 (§7). La base en compose
 * les étapes toute seule, et garde celles qu'on a jouées.
 */

type Refused = { ok: false; error: string };
export type WorkResult =
  | { ok: true; id: string; revision: number; steps: number; questions: number }
  | Refused;

const ODD: Refused = { ok: false, error: 'Cette œuvre a une forme inattendue.' };
const NO_CONFIG: Refused = { ok: false, error: 'Supabase mobile non configuré.' };

/** L'œuvre affichée n'est plus la bonne : la page la relit avec le message. */
function refused(error: { code?: string; message: string; details?: string | null }): Refused {
  revalidatePath('/quiz/oeuvres', 'layout');
  return { ok: false, error: quizRefusal(error).error };
}

const saveSchema = z.object({
  /** `null` : une œuvre neuve. */
  id: z.string().uuid().nullable(),
  /** Ce qu'on avait sous les yeux. */
  revision: z.number().int().nullable(),
  name: z.string().max(WORK_NAME_MAX * 4),
  items: z.array(z.string().uuid()).max(WORK_ITEMS_MAX),
  /** La fiche qui prête son image. */
  cover: z.string().uuid().nullable(),
});

export async function saveWorkAction(input: z.infer<typeof saveSchema>): Promise<WorkResult> {
  const admin = await requireAdmin();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const { id, revision, name, items } = parsed.data;
  const problem = workProblem(parsed.data);
  if (problem) return { ok: false, error: problem };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_work_save', {
    p_id: id,
    p_revision: revision,
    p_name: name,
    p_items: items,
    p_cover: coverOf(parsed.data),
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, {
    action: id ? 'quiz.oeuvre_modifiee' : 'quiz.oeuvre_creee',
    target: data.name,
    details: { id: data.id, fiches: data.items.length, etapes: data.steps.length },
  });
  revalidatePath('/quiz/oeuvres', 'layout');
  return {
    ok: true,
    id: data.id,
    revision: data.revision,
    steps: data.steps.length,
    questions: data.questions,
  };
}

const hideSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int(),
  hidden: z.boolean(),
});

/** Masquer une œuvre, ou la remontrer. Les parties jouées restent à leurs joueurs. */
export async function hideWorkAction(input: z.infer<typeof hideSchema>): Promise<WorkResult> {
  const admin = await requireAdmin();
  const parsed = hideSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_work_hide', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_hidden: parsed.data.hidden,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, {
    action: parsed.data.hidden ? 'quiz.oeuvre_masquee' : 'quiz.oeuvre_remontree',
    target: data.name,
    details: { id: data.id },
  });
  revalidatePath('/quiz/oeuvres', 'layout');
  return {
    ok: true,
    id: data.id,
    revision: data.revision,
    steps: data.steps.length,
    questions: data.questions,
  };
}
