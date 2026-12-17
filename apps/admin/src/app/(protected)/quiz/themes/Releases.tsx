'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import { aheadSentence, releaseText, releaseWeeks, type QuizRelease } from '@/lib/quiz-steps';
import { Peppers, ThemeMark } from '../Marks';
import { NO_ANSWER, Notice, type NoticeContent } from '../Notice';
import { shiftReleasesAction } from './actions';

/** Un mois se lit d'un coup d'œil ; le reste se déplie. */
const SHOWN = 4;

/** « Ce qui arrive » : étapes et thèmes, semaine par semaine. Chantier 65, §5.1. */
export function Releases({
  releases,
  now,
}: {
  releases: readonly QuizRelease[];
  /** L'heure du serveur, pour que la page et le navigateur écrivent la même phrase. */
  now: string;
}) {
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<(NoticeContent & { undo?: true }) | null>(null);
  const [pending, startTransition] = useTransition();

  const weeks = releaseWeeks(releases);
  const ahead = aheadSentence(releases, new Date(now));
  const hidden = weeks.length - SHOWN;

  const shift = (by: 1 | -1) =>
    startTransition(async () => {
      const res = await shiftReleasesAction(by).catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec les dates changées.
      startTransition(() => {
        setAsking(false);
        if (!res?.ok) return setNotice({ ok: false, text: res?.error ?? NO_ANSWER });
        setNotice(
          by === 1
            ? {
                ok: true,
                undo: true,
                text: `${plural(res.moved, 'sortie décalée', 'sorties décalées')} d’une semaine.`,
              }
            : { ok: true, text: 'Les dates d’avant sont revenues.' },
        );
      });
    });

  return (
    <section aria-labelledby="sorties" aria-busy={pending} className="admin-card overflow-hidden">
      <Notice
        notice={notice}
        onUndo={notice?.undo ? () => shift(-1) : undefined}
        disabled={pending}
      />
      <div className="p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="sorties" className="text-[17px] font-semibold">
              Ce qui arrive
            </h2>
            <p
              className={clsx(
                'text-[13px]',
                ahead.short ? 'font-semibold text-bento-red' : 'text-admin-muted',
              )}
            >
              {ahead.text}
              {ahead.short && releases.length > 0 ? ' Il est temps de construire la suite.' : null}
            </p>
          </div>
          {releases.length > 0 ? (
            <button
              type="button"
              className="admin-btn max-sm:w-full"
              disabled={pending}
              onClick={() => {
                setNotice(null);
                setAsking(true);
              }}
            >
              Tout décaler d’une semaine
            </button>
          ) : null}
        </header>

        {weeks.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 gap-x-3.5 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
            {(all ? weeks : weeks.slice(0, SHOWN)).map((week) => (
              <li key={`${week.monday} ${week.title}`} className="min-w-0">
                <h3
                  className={clsx(
                    'border-t-2 pt-2.5 text-[14px] font-semibold',
                    week.releases.length > 0
                      ? 'border-admin-ink'
                      : 'border-dashed border-admin-border-strong text-admin-muted',
                  )}
                >
                  {week.title}
                </h3>
                {week.releases.length > 0 ? (
                  <ul className="divide-y divide-admin-border">
                    {week.releases.map((r) => (
                      <li key={r.id ?? r.theme.key}>
                        <Release release={r} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-2.5 text-[13px] text-admin-muted">Rien ne sort.</p>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        {hidden > 0 ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="-mb-1 mt-3 py-1 text-[13px] font-medium underline underline-offset-2"
          >
            {all
              ? 'Replier'
              : `Voir ${hidden > 1 ? `les ${hidden} semaines suivantes` : 'la semaine suivante'}`}
          </button>
        ) : null}
      </div>

      <Modal
        open={asking}
        onOpenChange={setAsking}
        crumbs="Quiz · ce qui arrive"
        title="Tout décaler d’une semaine ?"
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setAsking(false)}
            >
              Revenir
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-btn-sm"
              disabled={pending}
              onClick={() => shift(1)}
            >
              Tout décaler
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          Chaque étape et chaque thème de cette liste sort sept jours plus tard, à la même heure. Ce
          qui est déjà en ligne ne bouge pas.
        </p>
      </Modal>
    </section>
  );
}

function Release({ release: r }: { release: QuizRelease }) {
  const { title, detail } = releaseText(r);
  return (
    <Link
      href={r.id ? `/quiz/etapes/${r.id}` : `/quiz/themes/${r.theme.key}`}
      className="-mx-2 flex items-start gap-2.5 rounded-lg px-2 py-2.5 -outline-offset-2 hover:bg-admin-surface-2"
    >
      <ThemeMark tag={r.theme} />
      <span className="min-w-0 flex-1 text-[13px]">
        <span className="block break-words font-semibold">{title}</span>
        {detail ? <span className="block break-words text-admin-muted">{detail}</span> : null}
        {r.missing ? (
          <span className="block font-semibold text-bento-red">
            {r.missing > 1 ? `Il manque ${r.missing} questions` : 'Il manque une question'}
          </span>
        ) : null}
      </span>
      {r.level ? (
        <span className="mt-0.5">
          <Peppers level={r.level} size={14} />
        </span>
      ) : null}
    </Link>
  );
}
