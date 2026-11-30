'use client';

import Link from 'next/link';
import { cartCount } from '@/lib/shop/cart';
import { useCart, useIsClient } from '@/lib/shop/cart-store';
import { clsx } from '@/lib/clsx';

export function BagIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M5.5 7.5h13l1 13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z" />
      <path d="M9 10.5V6.5a3 3 0 0 1 6 0v4" />
    </svg>
  );
}

/** Le bouton « Panier » des pages de la boutique, avec le nombre d'articles. */
export function CartButton({ className }: { className?: string }) {
  const { cart } = useCart();
  const isClient = useIsClient();
  const count = isClient ? cartCount(cart) : 0;
  return (
    <Link
      href="/boutique/panier"
      className={clsx(
        'inline-flex items-center gap-2 rounded-full border-[3px] border-bento-ink bg-bento-cream px-4 pt-2 pb-1.5',
        'font-bold uppercase tracking-[0.08em] text-[13px] text-bento-ink shadow-stamp',
        'transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-stamp-lg',
        'active:translate-y-0.5 active:shadow-[0_2px_0_var(--bento-ink)]',
        className,
      )}
      aria-label={count > 0 ? `Panier, ${count} article${count > 1 ? 's' : ''}` : 'Panier, vide'}
    >
      <BagIcon className="h-[18px] w-[18px]" />
      Panier
      {count > 0 ? (
        <span className="grid min-w-[22px] place-items-center rounded-full border-[2px] border-bento-ink bg-bento-yellow px-1 pt-px font-mono text-[11px] leading-[18px]">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
