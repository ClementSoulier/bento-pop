'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';
import { clsx } from '@/lib/clsx';
import {
  DOUBT_LABELS,
  EMPTY_CONTENT,
  ORIGIN_LABELS,
  STATUS_BADGES,
  STATUS_LABELS,
  reportsSentence,
  type QuizContent,
  type QuizQuestion,
  type QuizStatus,
  type QuizTag,
} from '@/lib/quiz';
import { saveQuestionAction } from './actions';
import { QuestionForm } from './QuestionForm';

type Saved = { id: string; revision: number; status: QuizStatus };

const DONE: Readonly<Record<QuizStatus, string>> = {
  ready: 'Enregistrée : la question est prête.',
  to_check: 'Enregistrée, à vérifier. Elle ne sort dans aucun quiz.',
  discarded: 'Écartée : elle ne sortira dans aucun quiz.',
  doubt: 'Enregistrée, à trancher.',
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Europe/Paris',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** Une question de la réserve, à corriger ou à écrire. Chantier 57, §4.1. */
export function QuestionEditor({
  question,
  tags,
  startTags = [],
  back,
  reviewer,
}: {
  /** `null` : une question neuve. */
  question: QuizQuestion | null;
  /** Qui l'a relue : « toi », ou l'adresse de son compte au back-office. */
  reviewer?: string;
  tags: readonly QuizTag[];
  /** Le rayon et l'angle que la réserve montrait, cochés d'avance. */
  startTags?: readonly string[];
  back: { href: string; label: string };
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<Saved | null>(
    question && { id: question.id, revision: question.revision, status: question.status },
  );
  const [start, setStart] = useState<QuizContent>(
    question?.content ?? { ...EMPTY_CONTENT, tags: [...startTags] },
  );
  const [round, setRound] = useState(0);
  const [message, setMessage] = useState<{ ok: boolean; text: string; stale?: true } | null>(null);
  const [lastTags, setLastTags] = useState<string[]>([...startTags]);
  const [pending, startTransition] = useTransition();

  // « Enregistrée » ne vaut plus dès qu'un champ change.
  const onDirty = useCallback((dirty: boolean) => {
    if (dirty) setMessage((cur) => (cur?.ok ? null : cur));
  }, []);

  const save = (status: QuizStatus, content: QuizContent | null) => {
    setMessage(null);
    startTransition(async () => {
      const res = await saveQuestionAction({
        id: saved?.id ?? null,
        revision: saved?.revision ?? null,
        status,
        content,
        label: (content ?? start).prompt.slice(0, 300),
        queue: null,
      }).catch(() => null);
      if (!res?.ok) {
        setMessage({
          ok: false,
          text: res?.error ?? 'Le back-office n’a pas répondu. Rien n’est perdu : recommence.',
          stale: res?.stale,
        });
        return;
      }
      setSaved({ id: res.id, revision: res.revision, status });
      if (content) {
        setStart(content);
        setLastTags(content.tags);
      }
      setMessage({ ok: true, text: DONE[status] });
    });
  };

  /** Le rangement reste : on écrit souvent plusieurs questions du même rayon. */
  const another = () => {
    setSaved(null);
    setStart({ ...EMPTY_CONTENT, tags: lastTags });
    setMessage(null);
    setRound((n) => n + 1);
  };

  const status = saved?.status ?? null;

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-admin-muted">
        <Link
          href={back.href}
          className="font-medium underline underline-offset-2 hover:text-admin-ink"
        >
          {back.label}
        </Link>
        {status ? <span className={STATUS_BADGES[status]}>{STATUS_LABELS[status]}</span> : null}
        {question ? (
          <span>
            {ORIGIN_LABELS[question.origin]}
            {question.checkedAt ? `, vérifiée le ${day(question.checkedAt)}` : ''}
            {question.review ? `, relue le ${day(question.review.at)} par ${reviewer}` : ''}
          </span>
        ) : null}
      </div>

      {question?.reports && saved?.revision === question.revision ? (
        <p className="rounded-xl bg-admin-yellow-soft px-4 py-3 text-[14px]">
          <strong className="font-semibold">{reportsSentence(question.reports)}</strong>{' '}
          <Link href={`/quiz?question=${question.id}`} className="underline underline-offset-2">
            {question.reports.notes.length > 0 ? 'Lire et trancher' : 'Trancher'}
          </Link>
        </p>
      ) : null}

      {question?.doubt && question.doubt.reason !== 'reported' && status === 'doubt' ? (
        <p className="rounded-xl bg-admin-yellow-soft px-4 py-3 text-[14px]">
          <strong className="font-semibold">{DOUBT_LABELS[question.doubt.reason]}.</strong>{' '}
          {question.doubt.note}{' '}
          <Link href={`/quiz?question=${question.id}`} className="underline underline-offset-2">
            Voir ce que Claude propose
          </Link>
        </p>
      ) : null}

      <div className="admin-card p-4 lg:p-5">
        <QuestionForm
          key={round}
          initial={start}
          works={question?.works ?? []}
          tags={tags}
          pending={pending}
          readyLabel={status === 'ready' ? 'Enregistrer' : 'Enregistrer, prête'}
          onSave={(content, next) => save(next, content)}
          onDirty={onDirty}
          message={
            message ? (
              <div
                className={clsx(
                  'flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]',
                  !message.ok && 'rounded-lg bg-admin-red-soft px-3 py-2 text-bento-red',
                )}
              >
                <p className="min-w-0 flex-1">
                  {message.text}
                  {message.stale ? ' Recharge la page pour voir sa version du moment.' : ''}
                </p>
                {message.stale ? (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="font-semibold underline underline-offset-2"
                  >
                    Recharger
                  </button>
                ) : null}
                {message.ok && !question ? (
                  <button
                    type="button"
                    onClick={another}
                    className="font-semibold underline underline-offset-2"
                  >
                    En écrire une autre
                  </button>
                ) : null}
                {message.ok ? (
                  <button
                    type="button"
                    onClick={() => router.push(back.href)}
                    className="font-semibold underline underline-offset-2"
                  >
                    {back.label}
                  </button>
                ) : null}
              </div>
            ) : null
          }
        >
          {(saveDraft) => (
            <>
              <button type="button" disabled={pending} onClick={saveDraft} className="admin-btn">
                {status === 'ready' || status === 'discarded'
                  ? 'Remettre à vérifier'
                  : 'Garder à vérifier'}
              </button>
              {saved && status !== 'discarded' ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => save('discarded', null)}
                  className="admin-btn admin-btn-danger"
                >
                  Écarter
                </button>
              ) : null}
            </>
          )}
        </QuestionForm>
      </div>
    </div>
  );
}
