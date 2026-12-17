'use client';

import { useEffect, useId, useRef, type ReactElement, type SVGProps } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import {
  ArticleIcon,
  BentoIcon,
  CalendarIcon,
  CatalogueIcon,
  ChartIcon,
  CloseIcon,
  CommentIcon,
  DashboardIcon,
  EyeIcon,
  FlagIcon,
  KeyIcon,
  LinkIcon,
  LogoutIcon,
  MailIcon,
  MicIcon,
  PlayIcon,
  PollIcon,
  PlugIcon,
  QuizIcon,
  SettingsIcon,
  ShopIcon,
  StickerIcon,
  UsersIcon,
} from '@/components/icons';
import { signOut } from '@/lib/auth-actions';
import { clsx } from '@/lib/clsx';
import { activeNavId, NAV_SECTIONS, type NavId, type NavItem, type NavSection } from './nav';
import { useNavDrawer } from './NavDrawer';

type SidebarProps = {
  user: { email: string; role: string };
  /** Ce qui attend l'équipe, par entrée du menu. Zéro ne s'affiche pas. */
  badges?: Partial<Record<NavId, number>>;
  /** L'adresse publique du site. */
  siteUrl?: string;
};

const ICONS: Record<NavId, (p: SVGProps<SVGSVGElement>) => ReactElement> = {
  dashboard: DashboardIcon,
  emissions: PlayIcon,
  podcasts: MicIcon,
  blog: ArticleIcon,
  events: CalendarIcon,
  polls: PollIcon,
  newsletter: MailIcon,
  boutique: ShopIcon,
  team: UsersIcon,
  links: LinkIcon,
  'config-site': SettingsIcon,
  users: UsersIcon,
  attendance: ChartIcon,
  bentos: BentoIcon,
  comments: CommentIcon,
  reports: FlagIcon,
  editions: CalendarIcon,
  catalogue: CatalogueIcon,
  quiz: QuizIcon,
  collection: StickerIcon,
  'config-app': SettingsIcon,
  accounts: KeyIcon,
  claude: PlugIcon,
  journal: ArticleIcon,
};

/** La pastille des deux produits, pour les repérer sans lire. */
const SECTION_DOTS: Partial<Record<NavSection['id'], string>> = {
  site: 'bg-bento-yellow',
  app: 'bg-bento-orange',
};

const LINK_CLASS =
  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors lg:py-1.5 lg:text-[13px]';
const LINK_IDLE = 'text-admin-ink-2 hover:bg-admin-bg hover:text-admin-ink';

/**
 * Le menu : une colonne fixe sur ordinateur, un tiroir sous 1 024 px, où la
 * colonne ne laissait que 150 px à la page sur un téléphone. Le tiroir se
 * referme de lui-même à l'arrivée sur une autre page.
 */
export function Sidebar(props: SidebarProps) {
  const pathname = usePathname();
  const { open, setOpen, buttonRef } = useNavDrawer();
  useEffect(() => setOpen(false), [pathname, setOpen]);
  // Une tablette tournée retrouve la colonne : un tiroir resté ouvert, devenu
  // invisible, bloquerait la page.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onChange = () => wide.matches && setOpen(false);
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [setOpen]);

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[240px] flex-col border-r border-admin-border bg-admin-surface px-4 py-5 lg:flex print:hidden">
        <SidebarBody {...props} pathname={pathname} />
      </aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-bento-ink/45 lg:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={() => buttonRef.current?.focus()}
            // Le lien de la page déjà ouverte ne change pas d'adresse : il referme aussi.
            onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(300px,85vw)] flex-col bg-admin-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 lg:hidden"
          >
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <SidebarBody
              {...props}
              pathname={pathname}
              close={
                <Dialog.Close
                  aria-label="Fermer le menu"
                  className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-admin-ink hover:bg-admin-bg"
                >
                  <CloseIcon className="h-5 w-5" />
                </Dialog.Close>
              }
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function SidebarBody({
  user,
  badges,
  siteUrl = 'https://bento-pop.com',
  pathname,
  close,
}: SidebarProps & { pathname: string; close?: ReactElement }) {
  const activeId = activeNavId(pathname);
  // La colonne reste dans la page, cachée, quand le tiroir est ouvert.
  const ids = useId();

  // Sur un écran bas, l'entrée ouverte peut être sous le pli.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  const initials =
    user.email
      .split('@')[0]
      ?.split(/[.\-_]/)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .slice(0, 2)
      .join('') || 'BP';

  return (
    <>
      <div className="mb-4 flex items-center gap-2.5 border-b border-admin-border pb-4">
        <Image src={logo} alt="Bento Pop" className="h-auto w-24" />
        <span className="ml-auto rounded bg-bento-yellow px-1.5 pt-0.5 pb-px font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-bento-ink">
          Admin
        </span>
        {close}
      </div>

      {/* Le menu défile seul : le logo et le compte restent en vue. */}
      <nav
        ref={navRef}
        aria-label="Menu principal"
        className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 pb-4"
      >
        {NAV_SECTIONS.map((section) => (
          <div
            key={section.id}
            role={section.label ? 'group' : undefined}
            aria-labelledby={section.label ? `${ids}-${section.id}` : undefined}
            className="flex flex-col gap-px"
          >
            {section.label ? (
              <div
                id={`${ids}-${section.id}`}
                className="mt-2 flex items-center gap-2 border-t border-admin-border px-3 pb-1 pt-3 text-[12px] font-bold text-admin-ink"
              >
                {SECTION_DOTS[section.id] ? (
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'h-2.5 w-2.5 rounded-full border border-bento-ink',
                      SECTION_DOTS[section.id],
                    )}
                  />
                ) : null}
                {section.label}
              </div>
            ) : null}
            {section.items.map((item) => (
              <NavLink
                key={item.id}
                item={item}
                active={item.id === activeId}
                badge={badges?.[item.id]}
              />
            ))}
            {section.id === 'site' ? (
              <a
                href={siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={clsx(LINK_CLASS, LINK_IDLE)}
              >
                <EyeIcon className="h-4 w-4 shrink-0" />
                <span>Voir le site ↗</span>
              </a>
            ) : null}
          </div>
        ))}
      </nav>

      <div className="border-t border-admin-border pt-4">
        <div className="flex items-center gap-2.5 rounded-lg p-2 hover:bg-admin-bg">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-admin-ink text-[11px] font-bold text-bento-yellow">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold leading-tight">{user.email}</div>
            <div className="font-mono text-[10px] text-admin-muted">{user.role}</div>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              title="Se déconnecter"
              className="grid h-11 w-11 place-items-center rounded-md text-admin-muted transition-colors hover:bg-admin-surface hover:text-admin-ink lg:h-8 lg:w-8"
            >
              <LogoutIcon />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

function NavLink({ item, active, badge }: { item: NavItem; active: boolean; badge?: number }) {
  const Icon = ICONS[item.id];
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        LINK_CLASS,
        active ? 'bg-admin-ink font-semibold text-bento-cream' : LINK_IDLE,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {badge ? (
        <span
          className={clsx(
            'rounded-full px-1.5 py-px font-mono text-[10px] font-semibold',
            active ? 'bg-bento-yellow text-admin-ink' : 'bg-admin-bg text-admin-muted',
          )}
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
