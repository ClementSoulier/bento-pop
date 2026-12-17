'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import { moveTheme } from '@/lib/quiz-days';
import { themeNext, themeState, type QuizBoardTheme } from '@/lib/quiz-steps';
import { ThemeMark } from '../Marks';
import { NO_ANSWER, Notice, type NoticeContent } from '../Notice';
import { sortThemesAction } from './actions';

const TH = 'px-3 py-2.5 text-[12px] font-medium text-admin-muted';
const TD = 'px-3 py-2.5';

/** Les quatorze thèmes, dans l'ordre où l'app les montre. */
export function ThemesClient({ themes }: { themes: readonly QuizBoardTheme[] }) {
  // L'ordre voulu, montré tout de suite ; la base le confirme.
  const [order, setOrder] = useState<readonly string[] | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => setOrder(null), [themes]);

  const keys = order ?? themes.map((t) => t.key);
  const rows = keys.flatMap((key) => themes.find((t) => t.key === key) ?? []);

  const move = (key: string, by: -1 | 1) => {
    const next = moveTheme(keys, key, by);
    setOrder(next);
    setNotice(null);
    startTransition(async () => {
      const res = await sortThemesAction(next).catch(() => null);
      if (res?.ok) return;
      // Après un `await`, il le faut encore : le message paraît avec la liste remise.
      startTransition(() => {
        setOrder(null);
        setNotice({ ok: false, text: res?.error ?? NO_ANSWER });
      });
    });
  };

  return (
    <section aria-labelledby="themes" className="admin-card overflow-hidden">
      <h2 id="themes" className="sr-only">
        Les thèmes
      </h2>
      <Notice notice={notice} />
      <table className="w-full min-w-0 border-collapse text-[14px]">
        <thead>
          <tr className="border-b border-admin-border">
            <th scope="col" className={`${TH} text-left sm:pl-5`}>
              Thème
            </th>
            <th scope="col" className={`${TH} text-right max-md:hidden`}>
              En ligne
            </th>
            <th scope="col" className={`${TH} text-right max-md:hidden`}>
              Programmées
            </th>
            <th scope="col" className={`${TH} pl-6 text-left max-md:hidden`}>
              Prochaine sortie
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
          {rows.map((theme, i) => {
            const state = themeState(theme);
            return (
              <tr key={theme.key}>
                <th scope="row" className={`${TD} text-left font-normal sm:pl-5`}>
                  <span className="flex items-center gap-3">
                    <ThemeMark tag={theme} className="max-sm:hidden" />
                    <span className="min-w-0">
                      <Link
                        href={`/quiz/themes/${theme.key}`}
                        className="-my-1 inline-block break-words py-1 font-semibold underline-offset-2 hover:underline"
                      >
                        {theme.label}
                      </Link>
                      {/* Plus étroit, les trois colonnes deviennent une ligne. */}
                      <span className="mt-0.5 block text-[12px] text-admin-muted md:hidden">
                        {[
                          theme.online > 0 && `${theme.online} en ligne`,
                          theme.planned > 0 && plural(theme.planned, 'programmée', 'programmées'),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        {theme.online + theme.planned > 0 ? '. ' : null}
                        {themeNext(theme)}
                      </span>
                      {theme.missing > 0 ? (
                        <span className="mt-0.5 block text-[12px] font-semibold text-bento-red">
                          {plural(theme.missing, 'étape', 'étapes')} à compléter
                        </span>
                      ) : null}
                    </span>
                  </span>
                </th>
                <td className={`${TD} text-right max-md:hidden`}>
                  <Count n={theme.online} />
                </td>
                <td className={`${TD} text-right max-md:hidden`}>
                  <Count n={theme.planned} />
                </td>
                <td
                  className={clsx(
                    TD,
                    'whitespace-nowrap pl-6 max-md:hidden',
                    !theme.next_at && 'text-admin-muted',
                  )}
                >
                  {themeNext(theme)}
                </td>
                <td className={`${TD} max-sm:pr-4`}>
                  <span className={`admin-badge whitespace-nowrap ${state.badge}`}>
                    {state.label}
                  </span>
                </td>
                <td className={`${TD} whitespace-nowrap text-right max-sm:hidden sm:pr-4`}>
                  <Move
                    label={`Monter «\u00a0${theme.label}\u00a0»`}
                    disabled={pending || i === 0}
                    onClick={() => move(theme.key, -1)}
                  >
                    ↑
                  </Move>
                  <Move
                    label={`Descendre «\u00a0${theme.label}\u00a0»`}
                    disabled={pending || i === rows.length - 1}
                    onClick={() => move(theme.key, 1)}
                  >
                    ↓
                  </Move>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-admin-border px-4 py-3 text-[12.5px] text-admin-muted sm:hidden">
        L’ordre se change sur un écran plus large.
      </p>
    </section>
  );
}

const Count = ({ n }: { n: number }) => (
  <span className={clsx('tabular-nums', n === 0 && 'text-admin-muted')}>{n}</span>
);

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
