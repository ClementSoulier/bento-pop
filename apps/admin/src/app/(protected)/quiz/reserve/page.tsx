import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import {
  RESERVE_PAGE,
  STATUS_BADGES,
  STATUS_LABELS,
  hasFilters,
  parseReserve,
  reserveQuery,
  type QuizQuestion,
  type QuizTag,
} from '@/lib/quiz';
import { QuizNotMigrated, loadFigures, loadLevelGaps, loadReserve } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CheckIcon } from '../Answers';
import { Peppers } from '../Marks';
import { QuizShell, QuizUnavailable } from '../QuizShell';
import { LevelGaps } from './LevelGaps';
import { ReserveFilters } from './ReserveFilters';
import { Works } from './Works';

export const dynamic = 'force-dynamic';

/**
 * Toutes les questions : chercher, filtrer, ouvrir, en écrire une. Chantier 57, §4.1 ;
 * en tête, les niveaux qui ne collent pas aux réponses (58, §6) ; à la fin, les œuvres.
 */
export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const filters = parseReserve(await searchParams);
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let data;
  try {
    const [figures, found, gaps] = await Promise.all([
      loadFigures(mobile),
      loadReserve(mobile, filters),
      loadLevelGaps(mobile),
    ]);
    data = { figures, gaps, ...found };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  const { figures, gaps, questions, total } = data;
  const pages = Math.max(1, Math.ceil(total / RESERVE_PAGE));
  // Une œuvre filtrée reste dans la liste, même si elle n'a plus de question.
  const works = figures.works
    .filter((w) => w.ready + w.waiting > 0 || w.id === filters.work)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'));

  return (
    <QuizShell current="reserve" figures={figures}>
      <div className="flex flex-col gap-4">
        <LevelGaps gaps={gaps} />
        <ReserveFilters filters={filters} tags={figures.tags} works={works} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3 text-[13px] text-admin-muted">
            <p role="status">
              {plural(total, 'question', 'questions')}
              {hasFilters(filters) ? ' avec ces filtres' : ''}
            </p>
            {hasFilters(filters) ? (
              <Link
                href="/quiz/reserve"
                className="-my-1.5 py-1.5 font-medium underline underline-offset-2 hover:text-admin-ink"
              >
                Tout afficher
              </Link>
            ) : null}
          </div>
          <Link
            href={`/quiz/nouvelle${reserveQuery({ shelf: filters.shelf, angle: filters.angle })}`}
            className="admin-btn admin-btn-primary admin-btn-sm"
          >
            Écrire une question
          </Link>
        </div>
        {questions.length === 0 ? (
          <p className="admin-card p-6 text-[14px] text-admin-muted">
            {hasFilters(filters)
              ? 'Aucune question ne répond à ces filtres.'
              : 'La réserve est vide. Les questions d’Anjou Pop Corner y entrent avec la reprise, ou tu écris la première.'}
          </p>
        ) : (
          <ul className="admin-card divide-y divide-admin-border overflow-hidden">
            {questions.map((q) => (
              <li key={q.id}>
                <Row question={q} tags={figures.tags} query={reserveQuery(filters)} />
              </li>
            ))}
          </ul>
        )}
        {pages > 1 ? (
          <nav
            aria-label="Pages"
            className="flex items-center justify-center gap-3 text-[13px] tabular-nums"
          >
            <PageLink
              to={
                filters.page > 1
                  ? `/quiz/reserve${reserveQuery({ ...filters, page: filters.page - 1 })}`
                  : null
              }
            >
              Précédente
            </PageLink>
            <span>
              Page {filters.page} sur {pages}
            </span>
            <PageLink
              to={
                filters.page < pages
                  ? `/quiz/reserve${reserveQuery({ ...filters, page: filters.page + 1 })}`
                  : null
              }
            >
              Suivante
            </PageLink>
          </nav>
        ) : null}
        {/* Sous une recherche, elles n'auraient rien à voir avec ce qu'on lit. */}
        {hasFilters(filters) || filters.page > 1 ? null : <Works works={figures.works} />}
      </div>
    </QuizShell>
  );
}

function PageLink({ to, children }: { to: string | null; children: React.ReactNode }) {
  if (!to) return <span className="admin-btn admin-btn-sm opacity-40">{children}</span>;
  return (
    <Link href={to} className="admin-btn admin-btn-sm">
      {children}
    </Link>
  );
}

function Row({
  question,
  tags,
  query,
}: {
  question: QuizQuestion;
  tags: readonly QuizTag[];
  query: string;
}) {
  const { content, status } = question;
  const labels = [
    ...tags.filter((t) => content.tags.includes(t.key)).map((t) => t.label),
    ...question.works.map((w) => w.title),
  ];
  return (
    <Link
      href={`/quiz/${question.id}${query}`}
      className={clsx(
        'flex flex-col gap-x-5 gap-y-1.5 px-4 py-3 -outline-offset-2 hover:bg-admin-surface-2 sm:flex-row sm:items-center',
        status === 'discarded' && 'text-admin-muted',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[14px] font-semibold">
          {content.prompt}
          {content.emojis ? <span className="ml-2 font-normal">{content.emojis}</span> : null}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[13px]">
          {content.good ? (
            <>
              <CheckIcon className="text-admin-green" />
              <span className="sr-only">Bonne réponse :</span>
              <span className="min-w-0 break-words">{content.good}</span>
            </>
          ) : (
            <span className="text-bento-red">Sans bonne réponse</span>
          )}
        </span>
        {labels.length > 0 ? (
          <span className="mt-0.5 block text-[12px] text-admin-muted">{labels.join(' · ')}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-3 text-[12px] text-admin-muted">
        {content.level ? <Peppers level={content.level} size={14} /> : null}
        <span className={STATUS_BADGES[status]}>{STATUS_LABELS[status]}</span>
      </span>
    </Link>
  );
}
