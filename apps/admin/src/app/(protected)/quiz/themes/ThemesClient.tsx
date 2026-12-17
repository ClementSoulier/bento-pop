'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { clsx } from '@/lib/clsx';
import { LEVELS, reserveQuery } from '@/lib/quiz';
import { MIN_STEPS, STEP_SIZE, moveTheme, type QuizThemeJson } from '@/lib/quiz-days';
import { Peppers, ThemeMark } from '../Marks';
import { setThemeOpenAction, sortThemesAction, type ThemeResult } from './actions';

const TH = 'px-3 py-2.5 text-[12px] font-medium text-admin-muted';
const TD = 'px-3 py-2.5';

/** Les quatorze thèmes, dans l'ordre où l'app les montre. */
export function ThemesClient({ themes }: { themes: readonly QuizThemeJson[] }) {
  // L'ordre voulu, montré tout de suite ; la base le confirme.
  const [order, setOrder] = useState<readonly string[] | null>(null);
  const [closing, setClosing] = useState<QuizThemeJson | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => setOrder(null), [themes]);

  const keys = order ?? themes.map((t) => t.key);
  const rows = keys.flatMap((key) => themes.find((t) => t.key === key) ?? []);

  const run = (action: () => Promise<ThemeResult>, done: string | null) => {
    setNotice(null);
    startTransition(async () => {
      const res = await action().catch(() => null);
      // Après un `await`, il le faut encore : le message paraît avec la liste changée.
      startTransition(() => {
        setClosing(null);
        if (res?.ok) {
          if (done) setNotice({ ok: true, text: done });
          return;
        }
        setOrder(null);
        setNotice({
          ok: false,
          text: res?.error ?? 'Le back-office n’a pas répondu. Rien n’a changé : recommence.',
        });
      });
    });
  };

  const move = (key: string, by: -1 | 1) => {
    const next = moveTheme(keys, key, by);
    setOrder(next);
    run(() => sortThemesAction(next), null);
  };

  const open = (theme: QuizThemeJson) =>
    run(() => setThemeOpenAction(theme.key, true), `« ${theme.label} » est ouvert.`);

  return (
    <section aria-labelledby="themes" className="admin-card overflow-hidden">
      <h2 id="themes" className="sr-only">
        Les thèmes
      </h2>
      <div aria-live="polite">
        {notice ? (
          <p
            className={clsx(
              'px-4 py-2.5 text-[13px]',
              notice.ok ? 'bg-admin-green-soft' : 'bg-admin-red-soft text-bento-red',
            )}
          >
            {notice.text}
          </p>
        ) : null}
      </div>

      <table className="w-full min-w-0 border-collapse text-[14px]">
        <thead>
          <tr className="border-b border-admin-border">
            <th scope="col" className={`${TH} text-left sm:pl-5`}>
              Thème
            </th>
            {LEVELS.map(({ level, name }) => (
              <th key={level} scope="col" className={`${TH} text-right max-lg:hidden`}>
                <span className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                  <Peppers level={level} size={14} silent />
                  {name}
                </span>
              </th>
            ))}
            <th scope="col" className={`${TH} text-right`}>
              Étapes
            </th>
            <th scope="col" className={`${TH} text-left max-sm:pr-4`}>
              Dans l’app
            </th>
            <th scope="col" className={`${TH} text-right max-sm:hidden sm:pr-5`}>
              Ordre
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-admin-border">
          {rows.map((theme, i) => (
            <tr key={theme.key}>
              <th scope="row" className={`${TD} text-left font-normal sm:pl-5`}>
                <span className="flex items-center gap-3">
                  <ThemeMark tag={theme} className="max-sm:hidden" />
                  <span className="min-w-0">
                    <Link
                      href={`/quiz/reserve${reserveQuery({ [theme.kind]: theme.key, status: 'ready' })}`}
                      className="-my-1 inline-block break-words py-1 font-semibold underline-offset-2 hover:underline"
                    >
                      {theme.label}
                    </Link>
                    {/* Plus étroit, les trois colonnes deviennent une ligne. */}
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-admin-muted lg:hidden">
                      {theme.levels.map((l) => (
                        <span key={l.level} className="inline-flex items-center gap-1">
                          <Peppers level={l.level} size={11} />
                          <Count n={l.questions} />
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
              </th>
              {theme.levels.map((l) => (
                <td key={l.level} className={`${TD} text-right tabular-nums max-lg:hidden`}>
                  <Count n={l.questions} />
                </td>
              ))}
              <td className={`${TD} text-right font-semibold tabular-nums`}>{theme.steps}</td>
              <td className={`${TD} max-sm:pr-4`}>
                <State
                  theme={theme}
                  pending={pending}
                  onOpen={() => open(theme)}
                  onClose={() => {
                    setNotice(null);
                    setClosing(theme);
                  }}
                />
              </td>
              <td className={`${TD} whitespace-nowrap text-right max-sm:hidden sm:pr-4`}>
                <Move
                  label={`Monter « ${theme.label} »`}
                  disabled={pending || i === 0}
                  onClick={() => move(theme.key, -1)}
                >
                  ↑
                </Move>
                <Move
                  label={`Descendre « ${theme.label} »`}
                  disabled={pending || i === rows.length - 1}
                  onClick={() => move(theme.key, 1)}
                >
                  ↓
                </Move>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="border-t border-admin-border bg-admin-surface-2 px-4 py-3 text-[12.5px] text-admin-muted sm:px-5">
        Une étape pour {STEP_SIZE} questions prêtes, dix au plus par niveau. Un thème s’ouvre à
        partir de {MIN_STEPS} étapes. Le compte suit la réserve tout seul.
        <span className="sm:hidden"> L’ordre se change sur un écran plus large.</span>
      </p>

      <Modal
        open={closing !== null}
        onOpenChange={(value) => (value ? null : setClosing(null))}
        crumbs="Quiz · thèmes"
        title={`Fermer « ${closing?.label ?? ''} » ?`}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setClosing(null)}
            >
              Revenir
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={() =>
                closing &&
                run(() => setThemeOpenAction(closing.key, false), `« ${closing.label} » est fermé.`)
              }
            >
              Fermer le thème
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          Il quitte l’onglet Quiz de l’app. L’avancée de chacun est gardée : elle revient si tu le
          rouvres.
        </p>
      </Modal>
    </section>
  );
}

/** Le nombre de questions ; en rouge, trop peu pour une seule étape. */
function Count({ n }: { n: number }) {
  return (
    <span className={clsx('tabular-nums', n < STEP_SIZE && 'font-semibold text-bento-red')}>
      {n.toLocaleString('fr-FR')}
    </span>
  );
}

function State({
  theme,
  pending,
  onOpen,
  onClose,
}: {
  theme: QuizThemeJson;
  pending: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  if (theme.open) {
    return (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="admin-badge admin-badge-success">Ouvert</span>
        <button
          type="button"
          disabled={pending}
          onClick={onClose}
          className="-my-1 py-1 text-[12.5px] text-admin-muted underline underline-offset-2 hover:text-admin-ink disabled:opacity-50"
        >
          Fermer
          <span className="sr-only"> « {theme.label} »</span>
        </button>
      </span>
    );
  }
  if (theme.steps < MIN_STEPS) {
    return <span className="text-[12.5px] text-admin-muted">Pas encore assez de questions</span>;
  }
  return (
    <button type="button" disabled={pending} onClick={onOpen} className="admin-btn admin-btn-sm">
      Ouvrir
      <span className="sr-only"> « {theme.label} »</span>
    </button>
  );
}

function Move({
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
      className="admin-btn admin-btn-ghost admin-btn-sm"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      {children}
    </button>
  );
}
