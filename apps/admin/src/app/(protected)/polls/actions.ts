'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { publishPollResults, resultsFailureMessage } from '@/lib/blog/poll-results';

const optionSchema = z.object({
  id: z.string().trim().min(1, 'ID requis').max(40),
  label: z.string().trim().min(1, 'Libellé requis').max(120),
});

const pollSchema = z.object({
  id: z.string().uuid().optional(),
  week_tag: z.string().trim().min(1, 'Tag requis').max(80),
  question: z.string().trim().min(1, 'Question requise').max(280),
  options: z.array(optionSchema).min(2, 'Au moins 2 options').max(8),
  ends_at: z.string().min(1, 'Date de clôture requise'),
});

export type PollFormPayload = z.infer<typeof pollSchema>;

export type ActionResult =
  | { ok: true; id?: string; /** Articles de résultats publiés à la clôture. */ articles?: string[] }
  /** `done` : le sondage est bien clos, seul l'article de résultats a échoué. */
  | { ok: false; error: string; done?: true };

function revalidate() {
  revalidatePath('/');
  revalidatePath('/polls');
}

export async function savePoll(input: PollFormPayload): Promise<ActionResult> {
  await requireAdmin();
  const parsed = pollSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides' };
  }
  // IDs d'options uniques
  const ids = new Set(parsed.data.options.map((o) => o.id));
  if (ids.size !== parsed.data.options.length) {
    return { ok: false, error: 'Les IDs d\'options doivent être uniques.' };
  }

  const supabase = await createServerClient();
  const row = {
    week_tag: parsed.data.week_tag,
    question: parsed.data.question,
    options: parsed.data.options,
    ends_at: parsed.data.ends_at,
  };

  const { data, error } = parsed.data.id
    ? await supabase.from('landing_vote_weeks').update(row as never).eq('id', parsed.data.id)
    : await supabase.from('landing_vote_weeks').insert(row as never).select('id').single();
  if (error) return { ok: false, error: error.message };
  revalidate();
  const id = parsed.data.id ?? (data as { id: string } | null)?.id;
  return { ok: true, id };
}

/**
 * Publie une semaine : la passe en is_current=true et démarque toutes les
 * autres. La contrainte unique partielle interdit deux semaines courantes
 * en simultané, on désactive donc d'abord les autres.
 */
export async function publishPoll(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerClient();
  // Le sondage en cours se clôt quand un autre le remplace : ses résultats partent
  // sur le blog comme à l'archivage (docs/BLOG.md D16).
  const { data: previous, error: prevErr } = await supabase
    .from('landing_vote_weeks')
    .select('id')
    .eq('is_current', true)
    .neq('id', id);
  if (prevErr) return { ok: false, error: prevErr.message };
  const { error: clearErr } = await supabase
    .from('landing_vote_weeks')
    .update({ is_current: false } as never)
    .eq('is_current', true);
  if (clearErr) return { ok: false, error: clearErr.message };
  const { error } = await supabase
    .from('landing_vote_weeks')
    .update({ is_current: true } as never)
    .eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return closeResults(supabase, ((previous ?? []) as Array<{ id: string }>).map((p) => p.id));
}

export async function archivePoll(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerClient();
  const { error } = await supabase
    .from('landing_vote_weeks')
    .update({ is_current: false } as never)
    .eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return closeResults(supabase, [id]);
}

/**
 * Publie l'article de résultats de chaque sondage qui vient de se clore. La clôture
 * est déjà faite : un échec ici est signalé sans être annulé.
 */
async function closeResults(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  weekIds: string[],
): Promise<ActionResult> {
  const failures: string[] = [];
  const articles: string[] = [];
  for (const weekId of weekIds) {
    const outcome = await publishPollResults(supabase, weekId);
    const failure = resultsFailureMessage(outcome);
    if (failure) failures.push(failure);
    if (outcome.status === 'published') articles.push(outcome.slug);
  }
  if (weekIds.length > 0) revalidatePath('/blog');
  return failures.length > 0
    ? { ok: false, error: failures.join('\n'), done: true }
    : { ok: true, articles };
}

export async function deletePoll(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  const { error } = await supabase.from('landing_vote_weeks').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidate();
  await logAdminAction(admin, {
    action: 'contenu.supprime',
    target: id,
    details: { type: 'sondage' },
  });
  return { ok: true };
}
