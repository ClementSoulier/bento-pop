import { clsx } from '@/lib/clsx';

type SliderArrowProps = {
  dir: -1 | 1;
  disabled: boolean;
  onClick: () => void;
  /** Nom lu par les lecteurs d'écran, ex. « Dates suivantes ». */
  label: string;
  /** Fond de la section : l'ombre « stamp » est jaune sur l'encre, encre sur le clair. */
  tone?: 'dark' | 'light';
};

/** Flèche ronde des carrousels de la home. */
export function SliderArrow({ dir, disabled, onClick, label, tone = 'dark' }: SliderArrowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={clsx(
        'inline-flex h-[52px] w-[52px] items-center justify-center rounded-full',
        'border-[3px] border-bento-ink text-bento-ink',
        'transition-[transform,box-shadow,opacity] duration-100',
        'enabled:hover:-translate-y-0.5 enabled:active:translate-y-0.5',
        'disabled:cursor-default disabled:opacity-40',
        tone === 'dark'
          ? 'bg-bento-cream shadow-[0_4px_0_var(--bento-yellow)] enabled:hover:shadow-[0_8px_0_var(--bento-yellow)] enabled:active:shadow-[0_2px_0_var(--bento-yellow)]'
          : 'bg-white shadow-[0_4px_0_var(--bento-ink)] enabled:hover:shadow-[0_8px_0_var(--bento-ink)] enabled:active:shadow-[0_2px_0_var(--bento-ink)]',
      )}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
          stroke="currentColor"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
