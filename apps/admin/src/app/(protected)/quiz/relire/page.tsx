import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { clsx } from '@/lib/clsx';
import { shelfAsked, type QuizFigures } from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadToReview } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { AllRead, QueueClient } from '../QueueClient';
import { QuizUnavailable } from '../QuizShell';

export const dynamic = 'force-dynamic';

/**
 * Les questions prêtes que personne de l'équipe n'a relues, une par une. Chantier
 * 57, D21 : facultatif, et à plusieurs. `?rayon=` pour que chacun prenne le sien.
 */
export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;
  const asked = (await searchParams).rayon;
  try {
    const figures = await loadFigures(mobile);
    const shelf = shelfAsked(asked, figures.tags);
    const questions = await loadToReview(mobile, admin.userId, shelf?.key ?? null);
    return (
      <QueueClient
        // Un autre rayon, une autre file : rien de la précédente ne reste.
        key={shelf?.key ?? 'tous'}
        mode="review"
        figures={figures}
        questions={questions}
        total={shelf ? shelf.to_review : figures.to_review}
        filter={<Shelves figures={figures} current={shelf?.key ?? null} />}
        intro="Claude les a vérifiées, elles peuvent déjà sortir dans un quiz. Regarde si elles sont claires, justes et amusantes. Une seule relecture suffit."
        empty={<AllRead shelf={shelf?.label ?? null} />}
      />
    );
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }
}

/** « Tous », puis les rayons où il reste à relire. */
function Shelves({ figures, current }: { figures: QuizFigures; current: string | null }) {
  const shelves = figures.tags.filter(
    (t) => t.kind === 'shelf' && (t.to_review > 0 || t.key === current),
  );
  if (shelves.length === 0) return null;
  const chips = [
    { key: null, label: 'Tous', count: figures.to_review, href: '/quiz/relire' },
    ...shelves.map((t) => ({
      key: t.key,
      label: t.label,
      count: t.to_review,
      href: `/quiz/relire?rayon=${t.key}`,
    })),
  ];
  return (
    // Au téléphone, une seule ligne qui défile jusqu'aux bords de l'écran.
    <nav
      aria-label="Rayons"
      className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:px-0"
    >
      {chips.map((chip) => (
        <Link
          key={chip.label}
          href={chip.href}
          aria-current={chip.key === current ? 'page' : undefined}
          className={clsx(
            'admin-btn admin-btn-sm shrink-0',
            chip.key === current && 'admin-btn-primary',
          )}
        >
          {chip.label}
          <span className="font-normal tabular-nums opacity-70">
            {chip.count.toLocaleString('fr-FR')}
          </span>
        </Link>
      ))}
    </nav>
  );
}
