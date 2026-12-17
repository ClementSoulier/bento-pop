import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadMissingSteps, loadToDecide } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { NothingLeft, QueueClient } from './QueueClient';
import { QuizUnavailable } from './QuizShell';

export const dynamic = 'force-dynamic';

/**
 * Les questions où Claude hésite et celles que des membres signalent, une par
 * une. Chantier 57, §4, et chantier 58, §6. `?question=` ouvre la file sur l'une
 * d'elles, depuis sa fiche. Au-dessus, les étapes à qui il manque une question (65).
 */
export default async function QuizPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;
  const asked = (await searchParams).question;
  try {
    const [figures, questions, missing] = await Promise.all([
      loadFigures(mobile),
      loadToDecide(mobile),
      loadMissingSteps(mobile),
    ]);
    return (
      <QueueClient
        mode="decide"
        figures={figures}
        questions={questions}
        total={questions.length}
        filter={
          missing > 0 ? (
            <p className="admin-card mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-[14px]">
              <span>
                <strong className="font-semibold text-bento-red">
                  {missing > 1
                    ? `${missing} étapes n’ont plus leurs huit questions.`
                    : 'Une étape n’a plus ses huit questions.'}
                </strong>{' '}
                Aucune question libre ne peut prendre la place.
              </span>
              <Link href="/quiz/themes" className="admin-btn admin-btn-sm">
                Voir les thèmes
              </Link>
            </p>
          ) : undefined
        }
        empty={<NothingLeft figures={figures} />}
        initialId={typeof asked === 'string' && isUuid(asked) ? asked : null}
      />
    );
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }
}
