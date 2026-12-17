'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { plural } from '@/lib/collection';
import { levelName } from '@/lib/quiz';
import { gapSentence, type QuizLevelGapJson } from '@/lib/quiz-days';
import { setQuestionLevelAction } from '../actions';
import { Peppers } from '../Marks';

const FIRST = 3;

/**
 * Les questions dont le niveau ne colle pas à ce que les membres trouvent. Chantier
 * 58, §6 : proposé, jamais fait tout seul. Rien à l'écran s'il n'y en a pas.
 */
export function LevelGaps({ gaps }: { gaps: readonly QuizLevelGapJson[] }) {
  const [all, setAll] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  if (gaps.length === 0 && !message) return null;

  const change = (gap: QuizLevelGapJson) => {
    setMessage(null);
    startTransition(async () => {
      const res = await setQuestionLevelAction({
        id: gap.id,
        revision: gap.revision,
        level: gap.suggested,
        label: gap.prompt.slice(0, 300),
      }).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec la liste changée.
      startTransition(() =>
        setMessage(
          res?.ok
            ? { ok: true, text: `« ${gap.prompt} » : ${levelName(gap.suggested).toLowerCase()}.` }
            : {
                ok: false,
                text: res?.error ?? 'Le back-office n’a pas répondu. Rien n’a changé : recommence.',
              },
        ),
      );
    });
  };

  return (
    <section aria-labelledby="niveaux" className="admin-card p-4">
      <h2 id="niveaux" className="text-[15px] font-semibold">
        {gaps.length > 0
          ? `${plural(gaps.length, 'question n’a', 'questions n’ont')} pas le bon niveau`
          : 'Tous les niveaux collent'}
      </h2>
      <p className="mt-0.5 text-[12.5px] text-admin-muted">
        D’après les premières réponses des membres, à partir de trente par question.
      </p>
      <p aria-live="polite" className="text-[13px]">
        {message ? (
          <span className={message.ok ? 'mt-2 block' : 'mt-2 block text-bento-red'}>
            {message.text}
          </span>
        ) : null}
      </p>
      <ul className="mt-1 divide-y divide-admin-border">
        {gaps.slice(0, all ? undefined : FIRST).map((gap) => (
          <li
            key={gap.id}
            className="flex flex-col gap-x-5 gap-y-2 py-2.5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <p className="break-words text-[14px] font-semibold">
                <Link href={`/quiz/${gap.id}`} className="underline-offset-2 hover:underline">
                  {gap.prompt}
                </Link>
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-admin-ink-2">
                <Peppers level={gap.level} size={14} silent />
                {levelName(gap.level)}, mais {gapSentence(gap)}
              </p>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => change(gap)}
              className="admin-btn admin-btn-sm shrink-0 self-start sm:self-auto"
            >
              <Peppers level={gap.suggested} size={14} silent />
              Passer en {levelName(gap.suggested).toLowerCase()}
              <span className="sr-only"> « {gap.prompt} »</span>
            </button>
          </li>
        ))}
      </ul>
      {gaps.length > FIRST ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-1 py-1 text-[13px] font-medium underline underline-offset-2"
        >
          {all ? 'Réduire' : `Voir les ${gaps.length}`}
        </button>
      ) : null}
    </section>
  );
}
