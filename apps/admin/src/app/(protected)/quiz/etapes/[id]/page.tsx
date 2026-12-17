import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadStep } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, StepsSoon } from '../../QuizShell';
import { StepClient } from './StepClient';

export const dynamic = 'force-dynamic';

/** Construire une étape et la programmer. Chantier 65, §5.3. */
export default async function StepPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  let step;
  try {
    step = await loadStep(mobile, id);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="themes" figures={figures}>
        <StepsSoon />
      </QuizShell>
    );
  }
  if (!step) notFound();

  return (
    <QuizShell current="themes" figures={figures}>
      <StepClient step={step} now={new Date().toISOString()} />
    </QuizShell>
  );
}
