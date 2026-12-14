'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from '@/lib/clsx';

const TABS = [
  {
    href: '/collection',
    label: 'Séries',
    match: (p: string) => p === '/collection' || p.startsWith('/collection/series'),
  },
  {
    href: '/collection/succes',
    label: 'Succès',
    match: (p: string) => p.startsWith('/collection/succes'),
  },
  {
    href: '/collection/capsules',
    label: 'Capsules',
    match: (p: string) => p.startsWith('/collection/capsules'),
  },
  {
    href: '/collection/codes',
    label: 'Codes',
    match: (p: string) => p.startsWith('/collection/codes'),
  },
  {
    href: '/collection/evenements',
    label: 'Événements',
    match: (p: string) => p.startsWith('/collection/evenements'),
  },
  {
    href: '/collection/echanges',
    label: 'Échanges',
    match: (p: string) => p.startsWith('/collection/echanges'),
  },
  {
    href: '/collection/suivi',
    label: 'Suivi',
    match: (p: string) => p.startsWith('/collection/suivi'),
  },
] as const;

/**
 * Les onglets de la rubrique « Collection (mobile) », chantier 43 (§7.1) :
 * les séries, les succès du 42 (D17), les capsules du 44 (§7.1), les codes
 * du 45 (§7.1), les événements du 46 (§6), les échanges du 47 (§6), le suivi.
 */
export function CollectionTabs() {
  const pathname = usePathname();
  // Au téléphone la rangée défile : l'onglet de la page doit y être visible.
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);
  return (
    <nav aria-label="Collection" className="mb-6 flex gap-1 border-b border-admin-border [scrollbar-width:none] max-lg:overflow-x-auto max-lg:overflow-y-hidden">
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            ref={active ? current : undefined}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              '-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-[13px] font-semibold',
              active
                ? 'border-admin-ink text-admin-ink'
                : 'border-transparent text-admin-muted hover:text-admin-ink',
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
