'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import type { MobileClient } from '@/lib/collection';
import {
  matchWorks,
  payloadOf,
  problemsSentence,
  quizProblems,
  quizRefusal,
  type QuizRefusal,
  type QuizWork,
} from '@/lib/quiz';
import { loadSearchableWorks } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Les gestes d'écriture de la réserve, chantier 57 (§4) : créer, corriger,
 * trancher, écarter, remettre, et noter une relecture ; chantier 58 (§6) : changer
 * un niveau qui ne colle pas. La base refuse d'écrire par-dessus une question qui
 * a changé depuis qu'on l'a lue.
 */

const contentSchema = z.object({
  prompt: z.string().max(1000),
  emojis: z.string().max(400),
  good: z.string().max(1000),
  wrong: z.tuple([z.string().max(1000), z.string().max(1000), z.string().max(1000)]),
  note: z.string().max(1000),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  sources: z.array(z.string().max(2000)).max(20),
  tags: z.array(z.string().max(30)).max(40),
  items: z.array(z.string().uuid()).max(20),
});

const saveSchema = z.object({
  /** `null` : une question neuve. */
  id: z.string().uuid().nullable(),
  revision: z.number().int().nullable(),
  status: z.enum(['to_check', 'doubt', 'ready', 'discarded']),
  /** `null` : l'état seul change. */
  content: contentSchema.nullable(),
  /** Remettre une question à trancher, par « Annuler » : avec son doute d'origine. */
  doubt: z
    .object({
      reason: z.enum([
        'two_answers',
        'not_found',
        'sources_disagree',
        'may_change',
        'sensitive',
        'reported',
      ]),
      note: z.string().max(500).nullable(),
      proposal: z.record(z.unknown()).nullable(),
    })
    .optional(),
  /** Pour le journal : la question, sans sa réponse. */
  label: z.string().max(300),
  /** Remettre une question à relire, par « Annuler » : elle redevient prête, sans lecteur. */
  unread: z.boolean().optional(),
  /** Vient d'une file, « À trancher » ou « À relire », qui tient sa liste elle-même. */
  queue: z.enum(['decide', 'review']).nullable(),
  /** « Annuler » sur une question signalée : ses signalements attendent de nouveau. */
  reopen: z.boolean().optional(),
});

export type SaveQuestionInput = z.infer<typeof saveSchema>;

export type SaveQuestionResult =
  | { ok: true; id: string; revision: number }
  | ({ ok: false } & QuizRefusal);

export async function saveQuestionAction(input: SaveQuestionInput): Promise<SaveQuestionResult> {
  const admin = await requireAdmin();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Cette question a une forme inattendue.' };
  const { id, revision, status, content, doubt, label, unread, queue, reopen } = parsed.data;
  if (content) {
    const problems = problemsSentence(quizProblems(content, status === 'ready'));
    if (problems) return { ok: false, error: problems };
  }
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_quiz_save', {
    p_id: id,
    p_revision: revision,
    p_status: status,
    p_content: content && {
      ...payloadOf(content),
      // Qui l'enregistre prête l'a lue : elle n'attend plus de relecture (D21).
      ...(status === 'ready' && !unread && { reviewed_by: admin.userId }),
      ...(doubt && {
        doubt_reason: doubt.reason,
        doubt_note: doubt.note,
        proposal: doubt.proposal,
      }),
    },
  });
  if (error) return { ok: false, ...quizRefusal(error) };
  const reopened = !reopen || (await reopenReports(mobile, data.id));

  await logAdminAction(admin, {
    action:
      id === null
        ? 'quiz.question_creee'
        : status === 'discarded'
          ? 'quiz.question_ecartee'
          : queue === 'decide' && status === 'ready'
            ? 'quiz.question_tranchee'
            : 'quiz.question_modifiee',
    target: label,
    details: { id: data.id, etat: data.status },
  });
  // La file avance sans attendre : elle relit la base une fois au calme.
  if (!queue) revalidatePath('/quiz', 'layout');
  return reopened ? { ok: true, id: data.id, revision: data.revision } : NOT_REOPENED;
}

const NOT_REOPENED: SaveQuestionResult = {
  ok: false,
  stale: true,
  error: 'La question est remise, mais pas ses signalements. Recharge la page.',
};

async function reopenReports(mobile: MobileClient, id: string): Promise<boolean> {
  const { error } = await mobile.rpc('admin_quiz_reports_reopen', { p_question: id });
  if (error) console.error('[quiz] signalements non remis :', error.message);
  return !error;
}

const reviewSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int(),
  /** `false` : « Annuler », elle redevient à relire. */
  reviewed: z.boolean(),
  /** « Annuler » sur une question signalée : ses signalements attendent de nouveau. */
  reopen: z.boolean().optional(),
});

/**
 * « Ça me va » : la question reste telle quelle, on note qui l'a relue. Rien au
 * journal : la question porte déjà le nom et la date, et mille relectures en
 * chasseraient les actions sensibles, dont il ne montre que les dernières.
 */
export async function reviewQuestionAction(
  input: z.infer<typeof reviewSchema>,
): Promise<SaveQuestionResult> {
  const admin = await requireAdmin();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Cette question a une forme inattendue.' };
  const { id, revision, reviewed, reopen } = parsed.data;
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_quiz_review', {
    p_id: id,
    p_revision: revision,
    p_reviewer: reviewed ? admin.userId : null,
  });
  if (error) return { ok: false, ...quizRefusal(error) };
  if (reopen && !(await reopenReports(mobile, data.id))) return NOT_REOPENED;

  return { ok: true, id: data.id, revision: data.revision };
}

const levelSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Pour le journal : la question, sans sa réponse. */
  label: z.string().max(300),
});

/** Le niveau seul : ni la relecture ni les signalements en attente ne bougent (58, §6). */
export async function setQuestionLevelAction(
  input: z.infer<typeof levelSchema>,
): Promise<SaveQuestionResult> {
  const admin = await requireAdmin();
  const parsed = levelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Ce niveau n’existe pas.' };
  const { id, revision, level, label } = parsed.data;
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_quiz_set_level', {
    p_id: id,
    p_revision: revision,
    p_level: level,
  });
  if (error) return { ok: false, ...quizRefusal(error) };

  await logAdminAction(admin, {
    action: 'quiz.niveau_change',
    target: label,
    details: { id: data.id, niveau: level },
  });
  revalidatePath('/quiz', 'layout');
  return { ok: true, id: data.id, revision: data.revision };
}

/** Les fiches du catalogue qui répondent à une recherche, sans accents ni casse. */
export async function searchWorksAction(
  query: string,
): Promise<{ ok: true; works: QuizWork[] } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.string().max(80).safeParse(query);
  if (!parsed.success) return { ok: false, error: 'Recherche trop longue.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };
  const works = matchWorks(await loadSearchableWorks(mobile), parsed.data);
  return {
    ok: true,
    works: works.map(({ id, title, detail, status }) => ({ id, title, detail, status })),
  };
}
