import type { ReactNode } from 'react';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { vignetteHTML } from '@bento-pop/ui/vignette';
import '@bento-pop/ui/vignette.css';
import { StampLink } from '@/components/StampButton';
import { popyImage } from '@/lib/bento/popy';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/bento/stores';
import type { StoreChoice } from '@/lib/vignette/page';
import { fredokaSemiCondensed } from './font';
import styles from './AppInvite.module.css';

/**
 * Ce que partagent les deux pages d'un lien lu sans l'app : celle d'une
 * vignette (chantier 48, w03) et celle d'un échange (chantier 47, §5). Le dos
 * d'une vignette, les étapes numérotées, les boutons des stores.
 */

/** Le dos d'une vignette anonyme (D1 du 48) : ni série ni rareté, le logo. */
const BACK_HTML = () =>
  vignetteHTML(
    {
      kind: 'popy',
      mood: 'content',
      name: 'Une vignette',
      series: 'Mon Bento Pop',
      rarity: 'courante',
      tint: 'yolk',
    },
    {
      side: 'dos',
      width: 150,
      hidden: true,
      static: true,
      popySrc: () => popyImage('content').src,
      logoSrc: logo.src,
    },
  );

export function AnonymousBack() {
  return (
    <div
      aria-hidden
      className={`${fredokaSemiCondensed.variable} mbp-scope ${styles.back}`}
      dangerouslySetInnerHTML={{ __html: BACK_HTML() }}
    />
  );
}

export function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3">
      <span
        aria-hidden
        className="flex h-9 w-9 items-center justify-center rounded-full bg-bento-ink text-[16px] font-extrabold text-bento-yellow"
      >
        {number}
      </span>
      <div className="min-w-0 pt-1">
        <h2 className="text-[19px] font-extrabold leading-[1.2] text-bento-ink">
          <span className="sr-only">{`Étape ${number} : `}</span>
          {title}
        </h2>
        <div className="mt-2 text-[16px] leading-[1.45] text-bento-ink">{children}</div>
      </div>
    </li>
  );
}

/** Le store du téléphone, ou les deux (D42 de la roadmap). */
export function StoreButtons({ stores }: { stores: StoreChoice }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {stores !== 'android' ? (
        <StampLink href={APP_STORE_URL} variant="primary" target="_blank" rel="noopener noreferrer">
          Sur l&apos;App Store
        </StampLink>
      ) : null}
      {stores !== 'ios' ? (
        <StampLink href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          Sur Google Play
        </StampLink>
      ) : null}
    </div>
  );
}
