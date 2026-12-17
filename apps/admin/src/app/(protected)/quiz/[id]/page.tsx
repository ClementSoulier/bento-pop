import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { isUuid, parseReserve, reserveQuery } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadQuestion } from '@/lib/quiz-data';
import { isDay } from '@/lib/quiz-days';
import { createAdminClient } from '@/lib/supabase/admin';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuestionEditor } from '../QuestionEditor';
import { QuizShell, QuizUnavailable } from '../QuizShell';

export const dynamic = 'force-dynamic';

/**
 * Une question de la réserve. Les filtres de la liste suivent dans l'adresse, pour
 * y revenir ; `?jour=`, depuis le quiz d'un jour ; `?etape=`, depuis une étape.
 */
export default async function QuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let data;
  try {
    const [figures, question] = await Promise.all([loadFigures(mobile), loadQuestion(mobile, id)]);
    data = { figures, question };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }
  if (!data.question) notFound();
  const by = data.question.review?.by;
  const query = await searchParams;

  return (
    <QuizShell figures={data.figures}>
      <QuestionEditor
        question={data.question}
        tags={data.figures.tags}
        reviewer={by && (by === admin.userId ? 'toi' : await accountName(by))}
        back={
          isDay(query.jour)
            ? { href: `/quiz/jour?jour=${query.jour}`, label: 'Retour au quiz du jour' }
            : typeof query.etape === 'string' && isUuid(query.etape)
              ? { href: `/quiz/etapes/${query.etape}`, label: 'Retour à l’étape' }
              : {
                  href: `/quiz/reserve${reserveQuery(parseReserve(query))}`,
                  label: 'Retour à la réserve',
                }
        }
      />
    </QuizShell>
  );
}

/** L'adresse du compte qui a relu : la base de l'app n'en garde que l'identifiant. */
async function accountName(id: string): Promise<string> {
  const found = await createAdminClient()?.auth.admin.getUserById(id);
  return found?.data.user?.email ?? 'un ancien compte';
}
