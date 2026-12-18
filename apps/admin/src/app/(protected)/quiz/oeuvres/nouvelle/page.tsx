import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadFigures, loadQuizWorks, loadTypeLabels } from '@/lib/quiz-data';
import { itemOf } from '@/lib/quiz-works';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, WorksSoon } from '../../QuizShell';
import { NewWork } from './NewWork';

export const dynamic = 'force-dynamic';

/** Ranger des fiches dans une œuvre neuve. `?fiche=` : celle qu'on vient de choisir. */
export default async function NewWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ fiche?: string | string[] }>;
}) {
  await requireAdmin();
  const { fiche } = await searchParams;
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  let first;
  try {
    const [{ almost }, types] = await Promise.all([loadQuizWorks(mobile), loadTypeLabels(mobile)]);
    const found = almost.find((i) => i.id === fiche);
    first = found ? itemOf(found, types) : null;
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="works" figures={figures}>
        <WorksSoon />
      </QuizShell>
    );
  }

  return (
    <QuizShell current="works" figures={figures}>
      <div className="flex max-w-[760px] flex-col gap-4">
        <Link
          href="/quiz/oeuvres"
          className="-my-1 self-start py-1 text-[13px] text-admin-muted hover:text-admin-ink"
        >
          <span aria-hidden>‹ </span>Les œuvres
        </Link>
        <h2 className="text-[22px] font-semibold leading-tight">Une nouvelle œuvre</h2>
        <NewWork key={first?.id ?? 'vide'} first={first} />
      </div>
    </QuizShell>
  );
}
