import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadDays, loadFigures, loadQuizEnabled } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, QuizzesOff, QuizzesSoon } from '../QuizShell';
import { DaysClient } from './DaysClient';

export const dynamic = 'force-dynamic';

/**
 * Le quiz d'aujourd'hui et des six jours qui viennent : les lire, changer une
 * question, en choisir huit. Chantier 58, §6. `?jour=` ouvre l'un d'eux.
 */
export default async function QuizDaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
    const [days, enabled] = await Promise.all([loadDays(mobile), loadQuizEnabled(mobile)]);
    data = { days, enabled };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="day" figures={figures}>
        <QuizzesSoon />
      </QuizShell>
    );
  }

  const { days, enabled } = data;
  const asked = (await searchParams).jour;
  const first = days.find((d) => d.day === asked) ?? days[0];
  return (
    <QuizShell current="day" figures={figures}>
      <div className="flex flex-col gap-4">
        {enabled ? null : <QuizzesOff />}
        {first ? (
          <DaysClient days={days} firstDay={first.day} tags={figures.tags} enabled={!!enabled} />
        ) : (
          <p className="admin-card p-6 text-[14px] text-admin-muted">
            Il faut au moins huit questions prêtes pour composer un quiz.
          </p>
        )}
      </div>
    </QuizShell>
  );
}
