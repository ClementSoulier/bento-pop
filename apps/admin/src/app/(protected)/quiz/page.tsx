import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadToDecide } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { NothingLeft, QueueClient } from './QueueClient';
import { QuizUnavailable } from './QuizShell';

export const dynamic = 'force-dynamic';

/**
 * Les questions où Claude hésite et celles que des membres signalent, une par
 * une. Chantier 57, §4, et chantier 58, §6. `?question=` ouvre la file sur l'une
 * d'elles, depuis sa fiche.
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
    const [figures, questions] = await Promise.all([loadFigures(mobile), loadToDecide(mobile)]);
    return (
      <QueueClient
        mode="decide"
        figures={figures}
        questions={questions}
        total={questions.length}
        empty={<NothingLeft figures={figures} />}
        initialId={typeof asked === 'string' && isUuid(asked) ? asked : null}
      />
    );
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }
}
