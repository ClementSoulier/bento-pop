'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { isDay } from '@/lib/quiz-days';
import { PROTECT_REASON_MAX, protectError } from '@/lib/streaks';
import { createMobileClient } from '@/lib/supabase/mobile';

/** Protéger une journée après une panne, chantier 59 (D4, §6). */

const schema = z.object({
  day: z.string().refine(isDay),
  reason: z.string().trim().min(1).max(PROTECT_REASON_MAX),
});

export async function protectDayAction(
  input: z.infer<typeof schema>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Il faut une journée et une raison.' };
  const mobile = createMobileClient();
  if (!mobile) return { ok: false, error: 'Supabase mobile non configuré.' };

  const { data, error } = await mobile.rpc('admin_protect_day', {
    p_day: parsed.data.day,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: error.message };
  if ('error' in data) return { ok: false, error: protectError(data.error) };

  await logAdminAction(admin, {
    action: 'quiz.journee_protegee',
    target: parsed.data.day,
    details: { raison: parsed.data.reason },
  });
  revalidatePath('/quiz/series');
  return { ok: true };
}
