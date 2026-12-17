'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { QuizStepChoicesJson } from '@bento-pop/supabase-mobile/types';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { quizRefusal, searchPattern } from '@/lib/quiz';
import { STEP_NAME_MAX, STEP_SIZE, type QuizStepMove } from '@/lib/quiz-steps';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Construire une étape et la programmer, chantier 65 (§5.3). Chaque changement
 * s'enregistre aussitôt ; la base refuse d'écrire par-dessus une étape qui a changé
 * entre-temps, et garde la place de celles qu'on a jouées.
 */

type Refused = { ok: false; error: string };
export type StepResult = { ok: true; revision: number } | Refused;

const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const base = {
  id: z.string().uuid(),
  /** Ce qu'on avait sous les yeux. */ revision: z.number().int(),
};
const ODD: Refused = { ok: false, error: 'Cette étape a une forme inattendue.' };
const NO_CONFIG: Refused = { ok: false, error: 'Supabase mobile non configuré.' };

/** L'étape affichée n'est plus la bonne : la page la relit avec le message. */
function refused(error: { code?: string; message: string }): Refused {
  revalidatePath('/quiz/etapes', 'layout');
  return { ok: false, error: quizRefusal(error).error };
}

const changed = () => {
  revalidatePath('/quiz/etapes', 'layout');
  revalidatePath('/quiz/themes', 'layout');
};

const createSchema = z.object({ theme: z.string().max(30), level });

/** Un brouillon vide. */
export async function createStepAction(
  input: z.infer<typeof createSchema>,
): Promise<{ ok: true; id: string } | Refused> {
  const admin = await requireAdmin();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_create', {
    p_theme: parsed.data.theme,
    p_level: parsed.data.level,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, {
    action: 'quiz.etape_creee',
    target: data.id,
    details: { theme: parsed.data.theme, niveau: parsed.data.level },
  });
  changed();
  return { ok: true, id: data.id };
}

const questionsSchema = z.object({
  ...base,
  questions: z.array(z.string().uuid()).max(STEP_SIZE),
});

/** `moved` : ce que ce changement a bougé dans d'autres étapes (D16). */
export async function saveStepQuestionsAction(
  input: z.infer<typeof questionsSchema>,
): Promise<{ ok: true; revision: number; moved: QuizStepMove[] } | Refused> {
  const admin = await requireAdmin();
  const parsed = questionsSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_questions', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_questions: parsed.data.questions,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  const elsewhere = data.moved.map((m) => m.id);
  await logAdminAction(admin, {
    action: 'quiz.etape_questions',
    target: parsed.data.id,
    ...(elsewhere.length > 0 && { details: { ailleurs: elsewhere } }),
  });
  changed();
  return { ok: true, revision: data.step.revision, moved: data.moved };
}

const stepSchema = z.object(base);

/** Remplit les places vides avec des questions libres. */
export async function fillStepAction(
  input: z.infer<typeof stepSchema>,
): Promise<{ ok: true; revision: number; filled: number } | Refused> {
  const admin = await requireAdmin();
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_fill', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  if (data.filled > 0) {
    await logAdminAction(admin, {
      action: 'quiz.etape_questions',
      target: parsed.data.id,
      details: { ajoutees: data.filled },
    });
    changed();
  }
  return { ok: true, revision: data.step.revision, filled: data.filled };
}

const nameSchema = z.object({ ...base, name: z.string().max(STEP_NAME_MAX * 2) });

export async function nameStepAction(input: z.infer<typeof nameSchema>): Promise<StepResult> {
  const admin = await requireAdmin();
  const parsed = nameSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: `Le nom tient en ${STEP_NAME_MAX} signes.` };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_name', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_name: parsed.data.name,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, {
    action: 'quiz.etape_nommee',
    target: parsed.data.id,
    details: { nom: data.name ?? undefined },
  });
  changed();
  return { ok: true, revision: data.revision };
}

const releaseSchema = z.discriminatedUnion('when', [
  z.object({ ...base, when: z.enum(['draft', 'now']) }),
  z.object({ ...base, when: z.literal('date'), at: z.string().datetime() }),
]);

export async function releaseStepAction(input: z.infer<typeof releaseSchema>): Promise<StepResult> {
  const admin = await requireAdmin();
  const parsed = releaseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Choisis une date et une heure.' };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_release', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_when: parsed.data.when,
    p_at: parsed.data.when === 'date' ? parsed.data.at : null,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, {
    action: 'quiz.etape_programmee',
    target: parsed.data.id,
    details: { sortie: data.released_at ?? 'brouillon' },
  });
  changed();
  return { ok: true, revision: data.revision };
}

/** Ses questions redeviennent libres. */
export async function deleteStepAction(
  input: z.infer<typeof stepSchema>,
): Promise<{ ok: true } | Refused> {
  const admin = await requireAdmin();
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return ODD;
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { error } = await mobile.rpc('admin_quiz_step_delete', {
    p_id: parsed.data.id,
    p_revision: parsed.data.revision,
    p_by: admin.userId,
  });
  if (error) return refused(error);

  await logAdminAction(admin, { action: 'quiz.etape_supprimee', target: parsed.data.id });
  // Pas la page de l'étape : elle n'existe plus, et on la quitte.
  revalidatePath('/quiz/themes', 'layout');
  return { ok: true };
}

const searchSchema = z.object({
  id: z.string().uuid(),
  /** La question à remplacer ; `null` pour une place vide. */
  out: z.string().uuid().nullable(),
  level: level.nullable(),
  text: z.string().max(80),
});

/** Les questions du thème : les libres, celles d'une étape à venir, celles déjà en ligne. */
export async function searchStepChoicesAction(
  input: z.infer<typeof searchSchema>,
): Promise<({ ok: true } & QuizStepChoicesJson) | Refused> {
  await requireAdmin();
  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Cette recherche a une forme inattendue.' };
  const mobile = createMobileClient();
  if (!mobile) return NO_CONFIG;

  const { data, error } = await mobile.rpc('admin_quiz_step_search', {
    p_id: parsed.data.id,
    p_out: parsed.data.out,
    p_level: parsed.data.level,
    p_pattern: searchPattern(parsed.data.text),
  });
  if (error) return { ok: false, error: quizRefusal(error).error };
  return { ok: true, ...data };
}
