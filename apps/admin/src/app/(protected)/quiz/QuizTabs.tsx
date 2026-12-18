'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { clsx } from '@/lib/clsx';

export type QuizTab = 'decide' | 'review' | 'reserve' | 'day' | 'themes' | 'works' | 'streaks';

/** Les sept onglets. Au téléphone ils défilent, et celui qu'on lit reste en vue. */
export function QuizTabs({
  current,
  toDecide,
  toReview,
  total,
}: {
  current?: QuizTab;
  toDecide: number;
  toReview: number;
  total: number;
}) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (!nav.current || !active) return;
    // À la main : `scrollIntoView` ferait aussi bouger la page.
    nav.current.scrollLeft = active.offsetLeft - (nav.current.clientWidth - active.offsetWidth) / 2;
  }, [current]);

  const tabs: { id: QuizTab; href: string; label: string; count?: number }[] = [
    { id: 'decide', href: '/quiz', label: 'À trancher', count: toDecide },
    { id: 'review', href: '/quiz/relire', label: 'À relire', count: toReview },
    { id: 'reserve', href: '/quiz/reserve', label: 'La réserve', count: total },
    { id: 'day', href: '/quiz/jour', label: 'Quiz du jour' },
    { id: 'themes', href: '/quiz/themes', label: 'Thèmes' },
    { id: 'works', href: '/quiz/oeuvres', label: 'Œuvres' },
    { id: 'streaks', href: '/quiz/series', label: 'Séries' },
  ];
  return (
    <nav
      ref={nav}
      aria-label="Quiz"
      // Au téléphone, toute une ligne : à côté du titre, ils le couperaient.
      className="relative flex overflow-x-auto overflow-y-hidden rounded-lg border border-admin-border-strong text-[12px] font-semibold max-sm:w-screen max-sm:max-w-full"
    >
      {tabs.map((tab) => {
        const active = tab.id === current;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'whitespace-nowrap px-3 py-[7px] text-center -outline-offset-2 max-lg:py-[9px] max-sm:flex-auto',
              active
                ? 'bg-admin-ink text-bento-cream'
                : 'bg-admin-surface hover:bg-admin-surface-2',
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span
                className={clsx(
                  'ml-1.5 tabular-nums',
                  // Le total ne demande rien à personne : il cède la place aux deux files.
                  tab.id === 'reserve' && 'max-sm:hidden',
                  active ? 'text-bento-cream/75' : 'text-admin-muted',
                )}
              >
                {tab.count.toLocaleString('fr-FR')}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
