'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { plural } from '@/lib/collection';
import { STATUS_BADGES, STATUS_LABELS, levelName } from '@/lib/quiz';
import { replaceIn } from '@/lib/quiz-days';
import {
  STEP_SIZE,
  canUndo,
  moveQuestion,
  movedSentences,
  playersText,
  onMoment,
  type QuizStepChoice,
  type QuizStepJson,
  type QuizStepQuestion,
} from '@/lib/quiz-steps';
import { CheckIcon } from '../../Answers';
import { Peppers, ThemeMark } from '../../Marks';
import { NO_ANSWER, Notice, type NoticeContent } from '../../Notice';
import { deleteStepAction, fillStepAction, saveStepQuestionsAction } from '../actions';
import { ChooseDialog } from './ChooseDialog';
import { NameForm, ReleaseForm } from './StepForms';

type StepNotice = NoticeContent & {
  /** Les questions d'avant, et la révision que le changement a donnée. */
  undo?: { revision: number; questions: string[] };
};

/** Les huit places à gauche, le nom et la sortie à droite. */
export function StepClient({ step, now }: { step: QuizStepJson; now: string }) {
  const router = useRouter();
  /** La place à remplir : une question à remplacer, ou la première vide. */
  const [choosing, setChoosing] = useState<{ out: QuizStepQuestion | null; rank: number } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<StepNotice | null>(null);
  const [pending, startTransition] = useTransition();

  const { theme } = step;
  const ids = step.questions.map((q) => q.id);
  const empty = STEP_SIZE - ids.length;
  const dated = step.released_at !== null;
  const ready = step.questions.filter((q) => q.status === 'ready').length;

  const save = (questions: string[], done: string, before: string[] = ids) =>
    startTransition(async () => {
      const res = await saveStepQuestionsAction({
        id: step.id,
        revision: step.revision,
        questions,
      }).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec l'étape changée.
      startTransition(() => {
        setChoosing(null);
        if (!res?.ok) return setNotice({ ok: false, text: res?.error ?? NO_ANSWER });
        setNotice({
          ok: true,
          text: [done, ...movedSentences(res.moved, theme.label)].join(' '),
          undo: canUndo(before, res.moved)
            ? { revision: res.revision, questions: before }
            : undefined,
        });
      });
    });

  const undo = ({ revision, questions }: NonNullable<StepNotice['undo']>) =>
    startTransition(async () => {
      const res = await saveStepQuestionsAction({ id: step.id, revision, questions }).catch(
        () => null,
      );
      startTransition(() =>
        setNotice(
          res?.ok
            ? { ok: true, text: 'Les questions d’avant sont revenues.' }
            : { ok: false, text: res?.error ?? NO_ANSWER },
        ),
      );
    });

  const fill = () =>
    startTransition(async () => {
      const res = await fillStepAction({ id: step.id, revision: step.revision }).catch(() => null);
      startTransition(() => {
        if (!res?.ok) return setNotice({ ok: false, text: res?.error ?? NO_ANSWER });
        if (res.filled === 0) {
          return setNotice({
            ok: false,
            text: 'Plus aucune question libre dans ce thème et ce niveau. «\u00a0Choisir une question\u00a0» montre aussi celles des étapes à venir.',
          });
        }
        setNotice({
          ok: true,
          text: `${plural(res.filled, 'question ajoutée', 'questions ajoutées')}${res.filled < empty ? `, il n’en restait pas plus de libres` : ''}.`,
          undo: { revision: res.revision, questions: ids },
        });
      });
    });

  const remove = () =>
    startTransition(async () => {
      const res = await deleteStepAction({ id: step.id, revision: step.revision }).catch(
        () => null,
      );
      if (res?.ok) return router.push(`/quiz/themes/${theme.key}`);
      startTransition(() => {
        setDeleting(false);
        setNotice({ ok: false, text: res?.error ?? NO_ANSWER });
      });
    });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/quiz/themes/${theme.key}`}
        className="-my-1 self-start py-1 text-[13px] text-admin-muted hover:text-admin-ink"
      >
        <span aria-hidden>‹ </span>
        {theme.label}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <ThemeMark tag={theme} large />
          <div className="min-w-0">
            <h2 className="break-words text-[22px] font-semibold leading-tight">
              {theme.label}, {step.step === null ? 'nouvelle étape' : `étape ${step.step}`}
            </h2>
            <p className="flex items-start gap-x-2 text-[13px] text-admin-muted">
              <span className="mt-px shrink-0">
                <Peppers level={step.level} silent />
              </span>
              <span className="min-w-0">
                {levelName(step.level)} · {stateSentence(step)}
              </span>
            </p>
          </div>
        </div>
        {step.played ? null : (
          <button
            type="button"
            className="admin-btn"
            disabled={pending}
            onClick={() => {
              setNotice(null);
              setDeleting(true);
            }}
          >
            {dated ? 'Supprimer l’étape' : 'Supprimer le brouillon'}
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section
          aria-labelledby="questions"
          aria-busy={pending}
          className="admin-card overflow-hidden"
        >
          <Notice
            notice={notice}
            onUndo={notice?.undo ? () => notice.undo && undo(notice.undo) : undefined}
            disabled={pending}
          />
          <div className="p-4 lg:p-5">
            <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 pb-3">
              <div className="min-w-0 max-w-[60ch]">
                <h3 id="questions" className="text-[18px] font-semibold">
                  {empty > 0
                    ? `${plural(ids.length, 'question', 'questions')} sur ${STEP_SIZE}`
                    : 'Huit questions'}
                </h3>
                <p className="text-[13px] text-admin-muted">
                  Le joueur les reçoit dans cet ordre. Les quatre réponses sont mélangées.
                  {dated
                    ? ' Datée, elle garde ses huit questions\u00a0: elles se changent, sans se retirer.'
                    : null}
                </p>
              </div>
              {empty > 0 ? (
                <button
                  type="button"
                  className="admin-btn max-sm:w-full"
                  disabled={pending}
                  onClick={fill}
                >
                  Compléter les places vides
                </button>
              ) : null}
            </header>

            <ol className="divide-y divide-admin-border border-t border-admin-border">
              {step.questions.map((q, i) => (
                <li key={q.id} className="flex items-start gap-3 py-3">
                  <Rank n={i + 1} />
                  <div className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1.5 md:flex-row md:items-center">
                    <Question question={q} step={step} />
                    <div className="flex shrink-0 items-center gap-x-3.5 text-[13px]">
                      <span className="-ml-2 flex md:ml-0">
                        <Arrow
                          label={`Monter la question ${i + 1}`}
                          disabled={pending || i === 0}
                          onClick={() =>
                            save(moveQuestion(ids, q.id, -1), `La question est passée ${i}e.`)
                          }
                        >
                          ↑
                        </Arrow>
                        <Arrow
                          label={`Descendre la question ${i + 1}`}
                          disabled={pending || i === ids.length - 1}
                          onClick={() =>
                            save(moveQuestion(ids, q.id, 1), `La question est passée ${i + 2}e.`)
                          }
                        >
                          ↓
                        </Arrow>
                      </span>
                      <Text
                        disabled={pending}
                        onClick={() => {
                          setNotice(null);
                          setChoosing({ out: q, rank: i + 1 });
                        }}
                      >
                        Changer<span className="sr-only"> la question {i + 1}</span>
                      </Text>
                      {dated ? null : (
                        <Text
                          disabled={pending}
                          onClick={() =>
                            save(
                              ids.filter((id) => id !== q.id),
                              'La question est retirée.',
                            )
                          }
                        >
                          Retirer<span className="sr-only"> la question {i + 1}</span>
                        </Text>
                      )}
                    </div>
                  </div>
                </li>
              ))}
              {Array.from({ length: empty }, (_, i) => ids.length + i + 1).map((rank) => (
                <li key={`vide-${rank}`} className="flex items-center gap-3 py-2.5">
                  <Rank n={rank} empty />
                  <span className="min-w-0 flex-1 text-[14px] text-admin-muted">Place libre</span>
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm"
                    disabled={pending}
                    onClick={() => {
                      setNotice(null);
                      setChoosing({ out: null, rank: ids.length + 1 });
                    }}
                  >
                    Choisir une question
                    <span className="sr-only"> pour la place {rank}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <NameForm step={step} onDone={setNotice} />
          <ReleaseForm step={step} ready={ready} now={now} onDone={setNotice} />
        </div>
      </div>

      {choosing ? (
        <ChooseDialog
          step={step}
          out={choosing.out}
          rank={choosing.rank}
          pending={pending}
          onClose={() => setChoosing(null)}
          onPick={(choice: QuizStepChoice) =>
            save(
              choosing.out ? replaceIn(ids, choosing.out.id, choice.id) : [...ids, choice.id],
              choosing.out
                ? `La question ${choosing.rank} est changée.`
                : `La question ${choosing.rank} est choisie.`,
            )
          }
        />
      ) : null}

      <Modal
        open={deleting}
        onOpenChange={setDeleting}
        crumbs={`${theme.label}, ${levelName(step.level).toLowerCase()}`}
        title={dated ? `Supprimer l’étape ${step.step} ?` : 'Supprimer ce brouillon ?'}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setDeleting(false)}
            >
              Revenir
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={remove}
            >
              Supprimer
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          {ids.length > 0
            ? `${ids.length > 1 ? 'Ses questions redeviennent libres' : 'Sa question redevient libre'} pour une autre étape. `
            : null}
          {dated
            ? 'Les étapes suivantes de ce niveau avancent d’un numéro.'
            : 'Le brouillon ne revient pas.'}
        </p>
      </Modal>
    </div>
  );
}

function stateSentence(step: QuizStepJson): string {
  switch (step.state) {
    case 'draft':
      return 'brouillon, enregistré à chaque changement';
    case 'online':
      return `en ligne, ${playersText(step).toLowerCase()}`;
    case 'opening':
      return 'prête, elle attend l’ouverture du thème';
    case 'planned':
      return step.at ? `sort ${onMoment(step.at)}` : 'programmée, thème fermé';
  }
}

function Question({ question: q, step }: { question: QuizStepQuestion; step: QuizStepJson }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="break-words text-[14px] font-semibold">
        <Link
          href={`/quiz/${q.id}?etape=${step.id}`}
          className="underline-offset-2 hover:underline"
        >
          {q.prompt}
        </Link>
        {q.emojis ? <span className="ml-2 whitespace-nowrap font-normal">{q.emojis}</span> : null}
      </p>
      <p className="mt-0.5 flex items-start gap-1.5 text-[13px] text-admin-ink-2">
        <CheckIcon className="mt-[3px] text-admin-green" />
        <span className="sr-only">Bonne réponse :</span>
        <span className="min-w-0 break-words">{q.good}</span>
      </p>
      {q.status === 'ready' ? null : (
        <p className="mt-1 text-[12.5px] text-bento-red">
          <span className={STATUS_BADGES[q.status]}>{STATUS_LABELS[q.status]}</span> Elle ne se joue
          pas&nbsp;: change-la.
        </p>
      )}
      {q.status === 'ready' && !q.on_theme ? (
        <p className="text-[12.5px] text-[#92580c]">
          Elle n’est plus rangée dans «&nbsp;{step.theme.label}&nbsp;».
        </p>
      ) : null}
      {q.level === step.level ? null : (
        <p className="text-[12.5px] text-[#92580c]">
          Niveau {levelName(q.level).toLowerCase()}, dans une étape{' '}
          {levelName(step.level).toLowerCase()}.
        </p>
      )}
    </div>
  );
}

const Rank = ({ n, empty }: { n: number; empty?: boolean }) => (
  <span
    aria-hidden
    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums ${
      empty ? 'border border-admin-border-strong text-admin-muted' : 'bg-admin-bg'
    }`}
  >
    {n}
  </span>
);

function Arrow({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-ghost admin-btn-sm !px-2.5"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Text({
  disabled,
  onClick,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="py-1.5 font-medium underline underline-offset-2 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
