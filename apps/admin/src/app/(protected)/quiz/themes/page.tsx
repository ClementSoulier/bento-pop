import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { plural } from '@/lib/collection';
import { WORK_QUIZ_SIZE, reserveQuery, type QuizFigures } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadQuizEnabled, loadThemes } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CheckIcon } from '../Answers';
import { QuizShell, QuizUnavailable, QuizzesOff, QuizzesSoon } from '../QuizShell';
import { ThemesClient } from './ThemesClient';

export const dynamic = 'force-dynamic';

const TH = 'px-4 py-2 text-[12px] font-medium text-admin-muted';
const NUM = 'px-4 py-2.5 text-right tabular-nums';

/**
 * Ouvrir, fermer et ranger les thèmes, avec ce que la réserve leur permet ; puis
 * ce qui manque avant que le quiz d'une œuvre s'ouvre. Chantier 58, §6.
 */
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

  let quizzes = null;
  try {
    const [themes, enabled] = await Promise.all([loadThemes(mobile), loadQuizEnabled(mobile)]);
    quizzes = { themes, enabled };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
  }

  return (
    <QuizShell current="themes" figures={figures}>
      <div className="flex flex-col gap-[18px]">
        {quizzes && !quizzes.enabled ? <QuizzesOff /> : null}
        {quizzes ? <ThemesClient themes={quizzes.themes} /> : <QuizzesSoon />}
        <Works works={figures.works} />
      </div>
    </QuizShell>
  );
}

function Works({ works }: { works: QuizFigures['works'] }) {
  return (
    <section className="admin-card overflow-hidden pb-1">
      <header className="px-4 pb-1 pt-3.5">
        <h2 className="text-[16px] font-semibold">Les œuvres</h2>
        <p className="text-[12.5px] text-admin-muted">
          Celles qui ont une question, et les trente plus mises dans les bentos. À {WORK_QUIZ_SIZE}{' '}
          questions prêtes, une œuvre peut avoir son quiz.
        </p>
      </header>
      {works.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-admin-muted">Aucune œuvre pour l’instant.</p>
      ) : (
        <table className="w-full min-w-0 border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-admin-border">
              <th scope="col" className={`${TH} text-left`}>
                Œuvre
              </th>
              <th scope="col" className={`${TH} text-right`}>
                Prêtes
              </th>
              <th scope="col" className={`${TH} text-right`}>
                En attente
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-admin-border">
            {works.map((w) => (
              <tr key={w.id}>
                <th scope="row" className="px-4 py-2.5 text-left font-normal">
                  <Link
                    href={`/quiz/reserve${reserveQuery({ work: w.id })}`}
                    className="-my-1 inline-block break-words py-1 font-semibold underline-offset-2 hover:underline"
                  >
                    {w.title}
                  </Link>
                  <span className="block text-[12px] text-admin-muted">
                    {w.type_label} ·{' '}
                    {w.members > 0
                      ? `chez ${plural(w.members, 'membre', 'membres')}`
                      : 'dans aucun bento'}
                    {w.status === 'validated' ? null : (
                      <span className="text-bento-red">
                        {' '}
                        ·{' '}
                        {w.status === 'rejected'
                          ? 'refusée au catalogue'
                          : 'pas encore au catalogue'}
                      </span>
                    )}
                  </span>
                </th>
                <td className={`${NUM} whitespace-nowrap`}>
                  {w.ready >= WORK_QUIZ_SIZE ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckIcon className="text-admin-green" />
                      {w.ready}
                      <span className="sr-only">, assez pour son quiz</span>
                    </span>
                  ) : (
                    <>
                      <strong className="font-semibold">{w.ready}</strong> sur {WORK_QUIZ_SIZE}
                    </>
                  )}
                </td>
                <td className={`${NUM} text-admin-muted`}>{w.waiting}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
