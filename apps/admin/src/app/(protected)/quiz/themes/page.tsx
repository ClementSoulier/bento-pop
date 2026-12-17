import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadBoard, loadFigures, loadQuizEnabled } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, QuizzesOff, StepsSoon } from '../QuizShell';
import { Releases } from './Releases';
import { ThemesClient } from './ThemesClient';

export const dynamic = 'force-dynamic';

/** Les thèmes, où en sont leurs étapes, et ce qui arrive. Chantier 65, §5.1. */
export default async function ThemesPage() {
  await requireAdmin();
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
    const [board, enabled] = await Promise.all([loadBoard(mobile), loadQuizEnabled(mobile)]);
    data = { board, enabled };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="themes" figures={figures}>
        <StepsSoon />
      </QuizShell>
    );
  }

  return (
    <QuizShell current="themes" figures={figures}>
      <div className="flex flex-col gap-[18px]">
        {data.enabled ? null : <QuizzesOff />}
        <ThemesClient themes={data.board.themes} />
        <Releases releases={data.board.releases} now={new Date().toISOString()} />
      </div>
    </QuizShell>
  );
}
