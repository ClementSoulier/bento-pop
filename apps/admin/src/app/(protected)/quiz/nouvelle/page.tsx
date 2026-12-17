import { requireAdmin } from '@/lib/auth';
import { parseReserve, reserveQuery } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuestionEditor } from '../QuestionEditor';
import { QuizShell, QuizUnavailable } from '../QuizShell';

export const dynamic = 'force-dynamic';

/** Écrire une question. Le rayon et l'angle filtrés dans la réserve sont déjà cochés. */
export default async function NewQuestionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const filters = parseReserve(await searchParams);
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  const known = new Set(figures.tags.map((t) => t.key));
  return (
    <QuizShell figures={figures}>
      <QuestionEditor
        question={null}
        tags={figures.tags}
        startTags={[filters.shelf, filters.angle].filter((key) => known.has(key))}
        back={{ href: `/quiz/reserve${reserveQuery(filters)}`, label: 'Retour à la réserve' }}
      />
    </QuizShell>
  );
}
