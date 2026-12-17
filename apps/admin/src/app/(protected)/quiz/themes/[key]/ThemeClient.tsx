'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { clsx } from '@/lib/clsx';
import { levelName, reserveQuery, type QuizLevel } from '@/lib/quiz';
import {
  STEP_BADGES,
  freeSentence,
  onMoment,
  stepAlert,
  stepDetail,
  stepTitle,
  themeState,
  themeSummary,
  type QuizThemeJson,
  type QuizThemeStep,
} from '@/lib/quiz-steps';
import { Peppers, ThemeMark } from '../../Marks';
import { NO_ANSWER, Notice, type NoticeContent } from '../../Notice';
import { createStepAction } from '../../etapes/actions';
import { OpenDialog } from './OpenDialog';

/** Une colonne par niveau, ses étapes dans l'ordre de sortie. */
export function ThemeClient({ theme, now }: { theme: QuizThemeJson; now: string }) {
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [pending, startTransition] = useTransition();
  const state = themeState(theme);

  const build = (level: QuizLevel) =>
    startTransition(async () => {
      const res = await createStepAction({ theme: theme.key, level }).catch(() => null);
      if (res?.ok) return router.push(`/quiz/etapes/${res.id}`);
      startTransition(() => setNotice({ ok: false, text: res?.error ?? NO_ANSWER }));
    });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/quiz/themes"
        className="-my-1 self-start py-1 text-[13px] text-admin-muted hover:text-admin-ink"
      >
        <span aria-hidden>‹ </span>Les thèmes
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <ThemeMark tag={theme} large />
          <div className="min-w-0">
            <h2 className="break-words text-[22px] font-semibold leading-tight">{theme.label}</h2>
            <p className="text-[13px] text-admin-muted">
              {theme.opens_at && !theme.open ? `Ouvre ${onMoment(theme.opens_at)}. ` : null}
              {themeSummary(theme)}{' '}
              <Link
                href={`/quiz/reserve${reserveQuery({ [theme.kind]: theme.key, status: 'ready' })}`}
                className="underline underline-offset-2 hover:text-admin-ink"
              >
                Ses questions
              </Link>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`admin-badge ${state.badge}`}>{state.label}</span>
          <button
            type="button"
            className="admin-btn"
            onClick={() => {
              setNotice(null);
              setOpening(true);
            }}
          >
            {theme.open
              ? 'Fermer le thème'
              : theme.opens_at
                ? 'Changer l’ouverture'
                : 'Ouvrir le thème'}
          </button>
        </div>
      </header>

      <Notice notice={notice} className="rounded-xl" />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {theme.levels.map(({ level, steps, free }) => (
          <section key={level} aria-labelledby={`niveau-${level}`} className="admin-card p-4">
            <h3
              id={`niveau-${level}`}
              className="flex items-center gap-2.5 pb-2.5 text-[16px] font-semibold"
            >
              <Peppers level={level} silent />
              {levelName(level)}
            </h3>
            {steps.length > 0 ? (
              <ol className="divide-y divide-admin-border border-t border-admin-border">
                {steps.map((step) => (
                  <li key={step.id}>
                    <Step step={step} opensAt={theme.opens_at} />
                  </li>
                ))}
              </ol>
            ) : null}
            <button
              type="button"
              disabled={pending}
              onClick={() => build(level)}
              className="admin-btn mt-2 w-full"
            >
              Construire une étape
              <span className="sr-only">, {levelName(level)}</span>
            </button>
            <p className="mt-3 text-[12.5px] text-admin-muted">{freeSentence(free)}</p>
          </section>
        ))}
      </div>

      {opening ? (
        <OpenDialog
          theme={theme}
          now={now}
          onClose={() => setOpening(false)}
          onDone={(done) => {
            setOpening(false);
            setNotice(done);
          }}
        />
      ) : null}
    </div>
  );
}

function Step({ step, opensAt }: { step: QuizThemeStep; opensAt: string | null }) {
  const { badge, label } = STEP_BADGES[step.state];
  const alert = stepAlert(step);
  return (
    <Link
      href={`/quiz/etapes/${step.id}`}
      className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-3 -outline-offset-2 hover:bg-admin-surface-2"
    >
      <span
        aria-hidden
        className={clsx(
          'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums',
          step.state === 'online'
            ? 'bg-admin-ink text-bento-cream'
            : step.state === 'draft'
              ? 'bg-admin-bg text-admin-muted'
              : 'border-[1.5px] border-admin-ink',
        )}
      >
        {step.step ?? '·'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[14px] font-semibold">
          {step.name && step.step ? <span className="sr-only">Étape {step.step} : </span> : null}
          {stepTitle(step)}
        </span>
        <span className="block text-[12.5px] text-admin-muted">{stepDetail(step, opensAt)}</span>
        {alert ? (
          <span
            className={clsx(
              'block text-[12.5px]',
              alert.urgent ? 'font-semibold text-bento-red' : 'text-[#92580c]',
            )}
          >
            {alert.text}
          </span>
        ) : null}
      </span>
      <span className={`admin-badge ${badge}`}>{label}</span>
    </Link>
  );
}
