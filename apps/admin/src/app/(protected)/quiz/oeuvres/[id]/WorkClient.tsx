'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { plural } from '@/lib/collection';
import { STATUS_LABELS } from '@/lib/quiz';
import { freeSentence, playersText } from '@/lib/quiz-steps';
import {
  coverOf,
  workState,
  workSummary,
  type QuizWorkJson,
  type QuizWorkStep,
  type WorkItem,
} from '@/lib/quiz-works';
import { Peppers } from '../../Marks';
import { NO_ANSWER, Notice, type NoticeContent } from '../../Notice';
import { Cover } from '../Cover';
import { WorkForm } from '../WorkForm';
import { hideWorkAction } from '../actions';

/** Ce qu'on règle à gauche, ce que la base en fait à droite. */
export function WorkClient({ work, items }: { work: QuizWorkJson; items: WorkItem[] }) {
  const [hiding, setHiding] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [pending, startTransition] = useTransition();

  const hidden = work.hidden_at !== null;
  const state = workState({ hidden_at: work.hidden_at, steps: work.steps.length });
  const cover = coverOf({ items: items.map((i) => i.id), cover: work.cover });

  const hide = () =>
    startTransition(async () => {
      const res = await hideWorkAction({
        id: work.id,
        revision: work.revision,
        hidden: !hidden,
      }).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec l'œuvre changée.
      startTransition(() => {
        setHiding(false);
        setNotice(
          res?.ok
            ? {
                ok: true,
                text: hidden
                  ? `«\u00a0${work.name}\u00a0» est de retour dans l’app.`
                  : `«\u00a0${work.name}\u00a0» a quitté l’app.`,
              }
            : { ok: false, text: res?.error ?? NO_ANSWER },
        );
      });
    });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/quiz/oeuvres"
        className="-my-1 self-start py-1 text-[13px] text-admin-muted hover:text-admin-ink"
      >
        <span aria-hidden>‹ </span>Les œuvres
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <Cover src={items.find((i) => i.id === cover)?.image ?? null} large />
          <div className="min-w-0">
            <h2 className="break-words text-[22px] font-semibold leading-tight">{work.name}</h2>
            <p className="text-[13px] text-admin-muted">
              {workSummary(work)}
              {work.steps.length > 0 || work.played ? ` ${playersText(work)}.` : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`admin-badge ${state.badge}`}>{state.label}</span>
          <button
            type="button"
            className="admin-btn"
            disabled={pending}
            onClick={() => {
              setNotice(null);
              if (hidden) hide();
              else setHiding(true);
            }}
          >
            {hidden ? 'Remontrer dans l’app' : 'Masquer dans l’app'}
          </button>
        </div>
      </header>

      <Notice notice={notice} className="rounded-xl" />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <WorkForm
          // Enregistrée ou relue : le formulaire repart de ce que la base a.
          key={work.revision}
          work={{ id: work.id, revision: work.revision, name: work.name, items, cover: work.cover }}
          steps={work.steps}
          notify={setNotice}
          onSaved={({ steps, questions }) =>
            setNotice({
              ok: true,
              text: `Enregistrée : ${steps > 0 ? plural(steps, 'étape', 'étapes') : 'aucune étape'}, ${plural(questions, 'question prête', 'questions prêtes')}.`,
            })
          }
        />

        <section aria-labelledby="etapes" className="admin-card p-4 lg:p-5">
          <h3 id="etapes" className="text-[18px] font-semibold">
            Ses étapes
          </h3>
          <p className="max-w-[60ch] pb-3 text-[13px] text-admin-muted">
            La base les fait toute seule, des plus faciles aux plus dures. Une question écartée est
            remplacée, et chaque nuit une étape de plus se fait s’il y a de quoi.
          </p>
          {work.steps.length > 0 ? (
            <ol className="divide-y divide-admin-border border-y border-admin-border">
              {work.steps.map((step) => (
                <li key={step.id}>
                  <Step step={step} />
                </li>
              ))}
            </ol>
          ) : null}
          <p className="mt-3 text-[12.5px] text-admin-muted">
            {hidden ? 'Masquée, elle ne gagne plus d’étape. ' : null}
            {freeSentence(work.free)}
          </p>
        </section>
      </div>

      <Modal
        open={hiding}
        onOpenChange={setHiding}
        crumbs="Quiz · œuvres"
        title={`Masquer «\u00a0${work.name}\u00a0» ?`}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setHiding(false)}
            >
              Revenir
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={hide}
            >
              Masquer dans l’app
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          Son quiz quitte l’onglet Quiz et les cases des bentos. Ses questions restent dans la
          réserve, et chacun garde ses étapes finies : elles reviennent si tu la remontres.
        </p>
      </Modal>
    </div>
  );
}

/** Une étape et ses huit questions, repliées. */
function Step({ step }: { step: QuizWorkStep }) {
  return (
    <details className="group py-2.5">
      <summary className="-mx-2 flex cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-1 hover:bg-admin-surface-2 [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-admin-ink text-[13px] font-semibold tabular-nums text-bento-cream"
        >
          {step.step}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">Étape {step.step}</span>
          <span className="block text-[12.5px] text-admin-muted">{playersText(step)}</span>
          {step.repaired_at ? (
            <span className="block text-[12.5px] text-[#92580c]">
              Une question remplacée toute seule
            </span>
          ) : null}
        </span>
        <span
          aria-hidden
          className="text-[18px] leading-none text-admin-muted transition-transform group-open:rotate-90"
        >
          ›
        </span>
      </summary>
      <ol className="mt-2 flex flex-col gap-2 pl-11">
        {step.questions.map((q) => (
          <li key={q.id} className="flex items-start gap-2.5 text-[13px]">
            <span className="mt-0.5">
              <Peppers level={q.level} size={13} />
            </span>
            <span className="min-w-0">
              <Link
                href={`/quiz/${q.id}`}
                className="break-words underline-offset-2 hover:underline"
              >
                {q.prompt}
                {q.emojis ? ` ${q.emojis}` : null}
              </Link>
              <span className="block text-[12px] text-admin-muted">
                {q.good}
                {q.status === 'ready' ? null : (
                  <span className="text-bento-red"> · {STATUS_LABELS[q.status]}</span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
