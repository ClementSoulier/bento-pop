import Image from 'next/image';
import Link from 'next/link';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { getNav, getNavCta } from '@/content/nav';
import { BentoIcon, iconRegistry } from '@/components/icons';
import { appWebUrl } from '@/lib/bento/app-web';
import { clsx } from '@/lib/clsx';
import { NavLink } from './NavLink';
import { MobileNav } from './MobileNav';

const PILL =
  'hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-[3px] border-bento-ink px-4 pt-2 pb-1.5 font-bold uppercase tracking-[0.08em] text-[13px] shadow-stamp transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-stamp-lg active:translate-y-0.5 active:shadow-[0_2px_0_var(--bento-ink)] sm:inline-flex';

/**
 * Le menu de toutes les pages. « Mon Bento », à côté de « Voir l'émission », ouvre
 * l'app web (chantier 51) : il n'existe que si `APP_WEB_URL` est posée, et les liens
 * se serrent alors pour lui laisser la place dès 1280 px. Sans elle, rien ne bouge.
 */
export async function Nav() {
  const [links, cta] = await Promise.all([getNav(), getNavCta()]);
  const Icon = iconRegistry[cta.iconKey];
  const appUrl = appWebUrl();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 top-0 z-50 bg-bento-yellow border-b-[4px] border-bento-ink"
      style={{ boxShadow: '0 4px 0 var(--bento-ink), 0 6px 20px rgba(0,0,0,0.1)' }}
    >
      <div className={clsx(
          'mx-auto flex max-w-[1320px] items-center gap-3 px-5 py-3 md:px-7',
          !appUrl && 'md:gap-6',
        )}>
        <Link href="/" className="block w-[130px] shrink-0" aria-label="Bento Pop — accueil">
          <Image
            src={logo}
            alt="Bento Pop"
            priority
            className="w-full h-auto"
            style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.2))' }}
          />
        </Link>
        <div className={clsx('hidden flex-1 justify-center xl:flex', !appUrl && 'gap-1')}>
          {links.map((link) => (
            <NavLink key={link.id} href={link.href} compact={appUrl !== null}>
              {link.label}
            </NavLink>
          ))}
        </div>
        {appUrl ? (
          <a href={`${appUrl}/`} className={clsx(PILL, 'ml-auto bg-bento-cream text-bento-ink')}>
            <BentoIcon width={16} height={16} />
            Mon Bento
          </a>
        ) : null}
        <a
          href={cta.href}
          target="_blank"
          rel="noopener noreferrer"
          className={clsx(PILL, !appUrl && 'ml-auto', 'bg-bento-red text-bento-cream')}
        >
          <Icon width={16} height={16} aria-hidden />
          {cta.label}
        </a>
        <div className="ml-auto sm:ml-0">
          <MobileNav links={links} cta={cta} appUrl={appUrl} />
        </div>
      </div>
    </nav>
  );
}
