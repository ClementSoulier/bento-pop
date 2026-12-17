import { ACHIEVEMENT_TINT_HEX } from '@bento-pop/supabase-mobile/bento';
import { clsx } from '@/lib/clsx';
import { levelName, type QuizLevel, type QuizTag } from '@/lib/quiz';

/** Le niveau en piments, un à trois, comme dans l'app (58, D1). Le mot est lu à voix haute. */
export function Peppers({
  level,
  size = 16,
  silent = false,
}: {
  level: QuizLevel;
  size?: number;
  /** Le mot est déjà écrit à côté. */
  silent?: boolean;
}) {
  return (
    <span className="inline-flex shrink-0" title={silent ? undefined : levelName(level)}>
      {silent ? null : <span className="sr-only">{levelName(level)}</span>}
      {[1, 2, 3].map((n) => (
        <svg
          key={n}
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={n > level ? 'text-admin-border-strong' : undefined}
        >
          <path
            d="M9 11c-3 7 .5 16 14.5 17.5 2.2.2 3.2-1.3 1.2-2.4C18.5 22.5 18 17 19 12.5c.6-3.6-1.6-5.6-4.7-5.5C11.6 7 9.9 8.6 9 11Z"
            strokeWidth="2.4"
            className={n > level ? undefined : 'fill-bento-red'}
          />
          <path d="M14.5 7.2C15 4.5 16.6 3 19.5 3" strokeWidth="2.6" />
        </svg>
      ))}
    </span>
  );
}

/** Un dessin par thème, au trait du back-office. Une étiquette neuve prend un point. */
const DRAWINGS: Readonly<Record<string, React.ReactNode>> = {
  jeux_video: (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
      <path d="M8 10.5v4M6 12.5h4M15.5 11.2v.1M17.5 13.8v.1" />
    </>
  ),
  cinema: (
    <>
      <path d="M3.5 10.5h17V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z" />
      <path d="M3.5 10.5 3 7l17-3.5.6 3.5-17.1 3.5M8.5 6l2.5 3M14.5 4.7l2.5 3" />
    </>
  ),
  series_tele: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
      <path d="m8 3 4 4.5L16 3" />
    </>
  ),
  manga_anime: (
    <path d="m12 2.5 2 4.6 4.5-2.3-1.3 4.9 4.8 1.3-4.3 2.6 2.8 4.2-5-.4-.3 4.6-3.2-3.5-3.2 3.5-.3-4.6-5 .4 2.8-4.2L2 11l4.8-1.3-1.3-4.9L10 7.1z" />
  ),
  musique: (
    <>
      <path d="M9 17.5V5.5l11-2v12" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="17.5" cy="15.5" r="2.5" />
    </>
  ),
  livres_bd: (
    <path d="M12 6.5C10 4.8 7 4.3 3 4.5v14c4-.2 7 .3 9 2 2-1.7 5-2.2 9-2v-14c-4-.2-7 .3-9 2zm0 0v14" />
  ),
  internet: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9" />
    </>
  ),
  emojis: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14.5c1 1.5 2.4 2.2 4 2.2s3-.7 4-2.2M9 9.5v.1M15 9.5v.1" />
    </>
  ),
  resume: <path d="M4 6h16M4 10.5h16M4 15h16M4 19.5h8" />,
  qui_a_dit: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H12l-4.5 4v-4h-2A1.5 1.5 0 0 1 4 14.5z" />
      <path d="M9.5 8.5v2.5M14.5 8.5v2.5" />
    </>
  ),
  annees_80_90: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <circle cx="8" cy="11" r="1.8" />
      <circle cx="16" cy="11" r="1.8" />
      <path d="M7 19l1.2-3h7.6L17 19" />
    </>
  ),
  frissons: (
    <path d="M5 20.5V10a7 7 0 0 1 14 0v10.5L16.7 18l-2.4 2.5L12 18l-2.3 2.5L7.3 18zM9.5 10v.1M14.5 10v.1" />
  ),
  voix_francaises: (
    <>
      <rect x="9" y="2.5" width="6" height="11.5" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" />
    </>
  ),
  cosplay: (
    <>
      <path d="M3 8c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0 .5 5-1.5 8.5-5 8.5-2 0-3-1.5-4-1.5s-2 1.5-4 1.5C4.5 16.5 2.5 13 3 8z" />
      <path d="M7 11.3h2.5M14.5 11.3H17" />
    </>
  ),
};

type Mark = Pick<QuizTag, 'key' | 'tint'>;

/** La pastille d'un thème : sa couleur pour un rayon, sans couleur pour un angle. */
export function ThemeMark({
  tag,
  large,
  className,
}: {
  tag: Mark;
  /** En tête de page. */
  large?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={clsx(
        'grid shrink-0 place-items-center rounded-full border-[1.5px] border-admin-ink',
        large ? 'h-12 w-12' : 'h-8 w-8',
        className,
      )}
      style={tag.tint ? { background: ACHIEVEMENT_TINT_HEX[tag.tint] } : undefined}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={large ? 'h-6 w-6' : 'h-[17px] w-[17px]'}
      >
        {DRAWINGS[tag.key] ?? <circle cx="12" cy="12" r="3" />}
      </svg>
    </span>
  );
}
