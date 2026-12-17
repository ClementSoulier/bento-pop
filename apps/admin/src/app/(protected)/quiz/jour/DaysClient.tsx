'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ACHIEVEMENT_TINT_HEX } from '@bento-pop/supabase-mobile/bento';
import { clsx } from '@/lib/clsx';
import { STATUS_BADGES, STATUS_LABELS, type QuizTag } from '@/lib/quiz';
import {
  dayDate,
  dayName,
  dayTitle,
  playedSentence,
  replaceIn,
  type QuizDayChoice,
  type QuizDayJson,
  type QuizDayQuestion,
} from '@/lib/quiz-days';
import { CheckIcon } from '../Answers';
import { Peppers, ThemeMark } from '../Marks';
import { saveDayAction } from './actions';
import { ReplaceDialog } from './ReplaceDialog';

type Notice = {
  ok: boolean;
  text: string;
  /** Les huit questions d'avant, et la révision que le changement a donnée. */
  undo?: { day: string; revision: number; questions: string[] };
};

const NO_ANSWER = 'Le back-office n’a pas répondu. Rien n’a changé : recommence.';

/** Les sept jours à gauche, le quiz choisi à droite. Chaque changement s'enregistre aussitôt. */
export function DaysClient({
  days,
  firstDay,
  tags,
  enabled,
}: {
  days: readonly QuizDayJson[];
  firstDay: string;
  tags: readonly QuizTag[];
  enabled: boolean;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [selected, setSelected] = useState(firstDay);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();

  const day = days.find((d) => d.day === selected) ?? days[0];

  // Au téléphone les jours défilent : celui qu'on lit reste en vue.
  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-current]');
    if (!list.current || !active) return;
    list.current.scrollLeft =
      active.offsetLeft - (list.current.clientWidth - active.offsetWidth) / 2;
  }, [selected]);

  if (!day) return null;
  const at = day.questions.findIndex((q) => q.id === replacing);
  const out = day.questions[at];

  const select = (next: string) => {
    setSelected(next);
    setNotice(null);
    // L'adresse suit, pour revenir ici depuis la fiche d'une question.
    window.history.replaceState(null, '', `/quiz/jour?jour=${next}`);
  };

  const save = (questions: string[] | null, done: string) => {
    if (pending) return;
    const before = day.questions.map((q) => q.id);
    startTransition(async () => {
      const res = await saveDayAction({
        day: day.day,
        revision: day.revision,
        questions,
      }).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec le quiz changé.
      startTransition(() => {
        setReplacing(null);
        setNotice(
          res?.ok
            ? {
                ok: true,
                text: done,
                undo: { day: day.day, revision: res.revision, questions: before },
              }
            : { ok: false, text: res?.error ?? NO_ANSWER },
        );
      });
    });
  };

  const undo = (back: NonNullable<Notice['undo']>) => {
    if (pending) return;
    startTransition(async () => {
      const res = await saveDayAction(back).catch(() => null);
      startTransition(() =>
        setNotice(
          res?.ok
            ? { ok: true, text: 'Le quiz d’avant est revenu.' }
            : { ok: false, text: res?.error ?? NO_ANSWER },
        ),
      );
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-[290px_1fr]">
      <nav aria-label="Les sept jours" className="min-w-0 xl:sticky xl:top-[92px]">
        <ul
          ref={list}
          className="admin-card relative flex overflow-x-auto p-1.5 xl:flex-col xl:overflow-visible"
        >
          {days.map((d) => (
            <li key={d.day} className="shrink-0">
              <button
                type="button"
                onClick={() => select(d.day)}
                aria-current={d.day === day.day ? 'true' : undefined}
                className={clsx(
                  'flex w-full flex-col gap-0.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-left -outline-offset-2',
                  d.day === day.day ? 'bg-admin-yellow-soft' : 'hover:bg-admin-surface-2',
                )}
              >
                <span className="text-[14px] font-semibold">{dayName(d.day)}</span>
                <span className="text-[12px] text-admin-muted">{stateOf(d)}</span>
                <span aria-hidden className="mt-1.5 flex gap-1">
                  {d.questions.map((q) => (
                    <Dot key={q.id} tag={tagOf(tags, q.shelf)} />
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section
        aria-labelledby="jour-choisi"
        aria-busy={pending}
        className={clsx(
          'admin-card min-w-0 p-4 transition-opacity lg:p-5',
          pending && 'opacity-60',
        )}
      >
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 max-w-[70ch]">
            <h2 id="jour-choisi" className="text-[19px] font-semibold">
              {dayTitle(day.day)}
            </h2>
            {day.is_today ? (
              <>
                {enabled || day.started > 0 ? (
                  <p className="mt-0.5 text-[14px]">{playedSentence(day)}</p>
                ) : null}
                <p className="mt-1 text-[13px] text-admin-muted">
                  Il ne se change plus : des membres l’ont peut-être déjà fini. Si une question est
                  fausse, ouvre-la et écarte-la. Une autre prend sa place pour ceux qui n’y sont pas
                  encore arrivés.
                </p>
              </>
            ) : (
              <p className="mt-0.5 text-[13px] text-admin-muted">
                {day.composed_by
                  ? 'Choisi par l’équipe. Il sort ce jour-là à minuit.'
                  : 'Composé tout seul. Il sort ce jour-là à minuit, même si personne n’y touche.'}
              </p>
            )}
          </div>
          {day.is_today ? null : (
            <button
              type="button"
              disabled={pending}
              onClick={() => save(null, 'Huit autres questions.')}
              className="admin-btn max-sm:w-full"
            >
              Remplacer tout le quiz
            </button>
          )}
        </header>

        <div aria-live="polite">
          {notice ? (
            <div
              className={clsx(
                'mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-2.5 text-[13px]',
                notice.ok ? 'bg-admin-green-soft' : 'bg-admin-red-soft text-bento-red',
              )}
            >
              <p className="min-w-0 flex-1">{notice.text}</p>
              {notice.undo ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => notice.undo && undo(notice.undo)}
                  className="-my-1 py-1 font-semibold underline underline-offset-2 disabled:opacity-50"
                >
                  Annuler
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <ol className="mt-2 divide-y divide-admin-border">
          {day.questions.map((q) => (
            <li key={q.id} className="flex items-center gap-3 py-3 sm:gap-4">
              <ThemeMark tag={tagOf(tags, q.shelf)} className="max-sm:self-start" />
              <Question day={day} question={q} shelf={tagOf(tags, q.shelf).label} />
              {day.is_today ? (
                <Link href={hrefOf(q, day)} className="admin-btn admin-btn-sm shrink-0">
                  Ouvrir
                  <span className="sr-only"> « {q.prompt} »</span>
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setNotice(null);
                    setReplacing(q.id);
                  }}
                  className="admin-btn admin-btn-sm shrink-0"
                >
                  Changer
                  <span className="sr-only"> « {q.prompt} »</span>
                </button>
              )}
            </li>
          ))}
        </ol>
      </section>

      {out ? (
        <ReplaceDialog
          key={out.id}
          day={day.day}
          question={out}
          rank={at + 1}
          tags={tags}
          pending={pending}
          onClose={() => setReplacing(null)}
          onPick={(choice: QuizDayChoice) =>
            save(
              replaceIn(
                day.questions.map((q) => q.id),
                out.id,
                choice.id,
              ),
              `La question ${at + 1} est changée.`,
            )
          }
        />
      ) : null}
    </div>
  );
}

const stateOf = (day: QuizDayJson) =>
  day.is_today ? 'Aujourd’hui' : day.composed_by ? 'Choisi par l’équipe' : 'Composé tout seul';

const hrefOf = (q: QuizDayQuestion, day: QuizDayJson) => `/quiz/${q.id}?jour=${day.day}`;

type Tag = Pick<QuizTag, 'key' | 'tint' | 'label'>;

/** Le rayon montré ; une clé inconnue reste sans couleur plutôt que de casser la page. */
const tagOf = (tags: readonly QuizTag[], key: string): Tag =>
  tags.find((t) => t.key === key) ?? { key, tint: null, label: '' };

function Dot({ tag }: { tag: Tag }) {
  return (
    <span
      className="h-3.5 w-3.5 rounded-[4px] border-[1.5px] border-admin-ink"
      style={tag.tint ? { background: ACHIEVEMENT_TINT_HEX[tag.tint] } : undefined}
    />
  );
}

function Question({
  day,
  question: q,
  shelf,
}: {
  day: QuizDayJson;
  question: QuizDayQuestion;
  shelf: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="break-words text-[14px] font-semibold">
          <span className="sr-only">{shelf} : </span>
          <Link href={hrefOf(q, day)} className="underline-offset-2 hover:underline">
            {q.prompt}
          </Link>
          {q.emojis ? <span className="ml-2 font-normal">{q.emojis}</span> : null}
        </p>
        <p className="mt-0.5 flex items-start gap-1.5 text-[13px] text-admin-ink-2">
          <CheckIcon className="mt-[3px] text-admin-green" />
          <span className="sr-only">Bonne réponse :</span>
          <span className="min-w-0 break-words">{q.good}</span>
        </p>
        {q.last_day ? (
          <p className="text-[12px] text-admin-muted">
            Déjà sortie le {dayDate(q.last_day, day.day)}
          </p>
        ) : null}
        {q.status === 'ready' ? null : (
          <p className="mt-1">
            <span className={STATUS_BADGES[q.status]}>{STATUS_LABELS[q.status]}</span>
          </p>
        )}
      </div>
      <Peppers level={q.level} />
    </div>
  );
}
