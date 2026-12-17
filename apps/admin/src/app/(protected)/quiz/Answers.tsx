import { clsx } from '@/lib/clsx';
import { levelName, type QuizContent, type QuizTag, type QuizWork } from '@/lib/quiz';

export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={clsx('h-3.5 w-3.5 shrink-0', className)}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Les quatre réponses, la bonne en tête. Elle porte une coche et les mots
 * « bonne réponse » : le vert seul ne se voit pas par tous (§4.3).
 */
export function Answers({ content }: { content: Pick<QuizContent, 'good' | 'wrong'> }) {
  const wrong = content.wrong.filter(Boolean);
  const missing = 3 - wrong.length;
  return (
    <ul className="flex flex-col gap-1.5 text-[14px]">
      <li
        className={clsx(
          'flex items-center gap-2 rounded-lg px-3 py-2',
          content.good ? 'bg-admin-green-soft font-semibold' : 'bg-admin-red-soft text-bento-red',
        )}
      >
        {content.good ? (
          <>
            <CheckIcon />
            <span className="min-w-0 flex-1 break-words">{content.good}</span>
            <span className="shrink-0 text-[11px] font-medium text-admin-ink-2">bonne réponse</span>
          </>
        ) : (
          'Pas encore de bonne réponse'
        )}
      </li>
      {wrong.map((answer, i) => (
        <li key={i} className="break-words rounded-lg bg-admin-bg px-3 py-2">
          {answer}
        </li>
      ))}
      {missing > 0 ? (
        <li className="rounded-lg border border-dashed border-admin-border-strong px-3 py-2 text-admin-muted">
          {missing === 1 ? 'Il manque une réponse' : `Il manque ${missing} réponses`}
        </li>
      ) : null}
    </ul>
  );
}

const CHIP = 'inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium';

/** Le rangement d'une question : rayons et angles, niveau, œuvres. */
export function Placement({
  content,
  tags,
  works,
}: {
  content: QuizContent;
  tags: readonly QuizTag[];
  works: readonly QuizWork[];
}) {
  const cited = content.items.flatMap((id) => works.find((w) => w.id === id) ?? []);
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Rangement">
      {tags
        .filter((t) => content.tags.includes(t.key))
        .map((t) => (
          <li key={t.key} className={clsx(CHIP, 'bg-admin-ink text-bento-cream')}>
            {t.label}
          </li>
        ))}
      <li
        className={clsx(
          CHIP,
          content.level ? 'bg-admin-ink text-bento-cream' : 'bg-admin-red-soft text-bento-red',
        )}
      >
        {content.level ? levelName(content.level) : 'Sans niveau'}
      </li>
      {cited.map((w) => (
        <li key={w.id} className={clsx(CHIP, 'border border-admin-border-strong')}>
          {w.title}
          {w.status === 'validated' ? null : (
            <span className="ml-1 text-bento-red">(pas au catalogue)</span>
          )}
        </li>
      ))}
      {cited.length === 0 ? (
        <li className={clsx(CHIP, 'border border-admin-border text-admin-muted')}>
          Aucune œuvre du catalogue
        </li>
      ) : null}
    </ul>
  );
}
