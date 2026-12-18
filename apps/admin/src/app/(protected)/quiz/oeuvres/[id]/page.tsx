import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadFigures, loadQuizWork, loadTypeLabels } from '@/lib/quiz-data';
import { itemOf } from '@/lib/quiz-works';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, WorksSoon } from '../../QuizShell';
import { WorkClient } from './WorkClient';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Une œuvre : ses fiches, son image, et les étapes que la base en a faites. Chantier 60, §7. */
export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  let data;
  try {
    const [work, types] = await Promise.all([loadQuizWork(mobile, id), loadTypeLabels(mobile)]);
    data = { work, types };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="works" figures={figures}>
        <WorksSoon />
      </QuizShell>
    );
  }
  const { work, types } = data;
  if (!work) notFound();

  return (
    <QuizShell current="works" figures={figures}>
      <WorkClient work={work} items={work.items.map((i) => itemOf(i, types))} />
    </QuizShell>
  );
}
