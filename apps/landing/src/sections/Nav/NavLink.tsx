import Link from 'next/link';
import { clsx } from '@/lib/clsx';

type NavLinkProps = {
  href: string;
  /** Plus serré, quand « Mon Bento » prend sa place dans le menu. */
  compact?: boolean;
  children: React.ReactNode;
};

export function NavLink({ href, compact = false, children }: NavLinkProps) {
  return (
    <Link
      href={href}
      className={clsx(
        'whitespace-nowrap rounded-full py-2 font-bold uppercase text-[13px] transition-colors hover:bg-bento-ink/10',
        compact ? 'px-2 tracking-[0.03em]' : 'px-3.5 tracking-[0.1em]',
      )}
    >
      {children}
    </Link>
  );
}
