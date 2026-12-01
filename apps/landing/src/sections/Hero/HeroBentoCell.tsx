import type { HeroBentoCell as HeroBentoCellType } from '@/lib/content/schemas';
import popyFille from '@bento-pop/brand/assets/mascot/popy-fille.png';
import { clsx } from '@/lib/clsx';
import { TikTokFacade } from './TikTokFacade';

type HeroBentoCellProps = { cell: HeroBentoCellType };

const TONE_BG: Record<'jx' | 'pm' | 'dh' | 'cnv', string> = {
  jx: 'bg-[#ffe5a8]',
  pm: 'bg-[#fff0c7]',
  dh: 'bg-gradient-to-br from-[#2a3142] to-[#1a1f2e] text-white',
  cnv: 'bg-[#ffecc2]',
};

const cellBase =
  'relative overflow-hidden border-[4px] border-bento-ink rounded-[18px] shadow-[0_3px_0_var(--bento-ink)]';

export function HeroBentoCell({ cell }: HeroBentoCellProps) {
  if (cell.kind === 'video') {
    if (cell.youtubeId) {
      return (
        <div
          className={clsx(cellBase, 'aspect-video bg-bento-ink')}
          style={{ gridArea: cell.gridArea }}
        >
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${cell.youtubeId}?rel=0&modestbranding=1`}
            title={cell.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            className="absolute inset-0 h-full w-full border-0"
          />
          <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-10 inline-block rounded-full bg-bento-ink px-2.5 pt-1 pb-0.5 text-[11px] font-bold uppercase tracking-[0.15em] text-bento-cream">
            {cell.episodeLabel}
          </span>
        </div>
      );
    }
    return (
      <a
        href={cell.href}
        target="_blank"
        rel="noopener noreferrer"
        className={clsx(
          cellBase,
          'group cursor-pointer transition-transform duration-200 hover:-rotate-1',
          'bg-gradient-to-br from-[#ff6b6b] to-[#c41e3a]',
        )}
        style={{ gridArea: cell.gridArea }}
      >
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,rgba(255,255,255,0.3),transparent_60%)]" />
        <div
          className="absolute left-3.5 right-3.5 top-3.5 text-bento-cream font-bold text-[14px] leading-[1.2]"
          style={{ textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}
        >
          {cell.title}
        </div>
        <span
          className={clsx(
            'absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center',
            'rounded-full border-[5px] border-bento-ink bg-bento-cream',
            'shadow-[0_6px_0_var(--bento-ink)] transition-[transform,box-shadow] duration-150',
            'group-hover:translate-y-[-54%] group-hover:shadow-[0_10px_0_var(--bento-ink)]',
          )}
        >
          <span
            aria-hidden
            className="ml-1.5 h-0 w-0"
            style={{
              borderLeft: '24px solid var(--bento-ink)',
              borderTop: '16px solid transparent',
              borderBottom: '16px solid transparent',
            }}
          />
        </span>
        <span className="absolute bottom-3.5 left-3.5 inline-block rounded-full bg-bento-ink px-2.5 pt-1 pb-0.5 text-[11px] font-bold uppercase tracking-[0.15em] text-bento-cream">
          {cell.episodeLabel}
        </span>
      </a>
    );
  }

  if (cell.kind === 'popy') {
    return (
      <div
        className={clsx(cellBase, 'grid place-items-center bg-[#ffd98a]')}
        style={{ gridArea: cell.gridArea }}
      >
        <img
          src={cell.mascotPath}
          alt=""
          aria-hidden
          className="h-auto w-3/4"
          style={{ filter: 'drop-shadow(0 3px 0 rgba(0,0,0,0.15))' }}
        />
      </div>
    );
  }

  if (cell.kind === 'tiktok') {
    // Façade : TikTok ne se charge qu'au clic (cf. TikTokFacade).
    return (
      <div className={clsx(cellBase, 'bg-[#ffd98a]')} style={{ gridArea: cell.gridArea }}>
        <TikTokFacade videoId={cell.videoId} mascotSrc={popyFille.src} />
      </div>
    );
  }

  /**
   * Tag cell : photo plateau en plein cadre, sans texte par-dessus. Si pas de
   * photo → fallback avec le tint coloré et les libellés title/subtitle (cas
   * legacy / placeholder admin).
   */
  const hasPhoto = Boolean(cell.photoPath);
  return (
    <div
      className={clsx(cellBase, !hasPhoto && TONE_BG[cell.tone])}
      style={{ gridArea: cell.gridArea }}
      data-cell={cell.tone}
      title={`${cell.title} · ${cell.subtitle}`}
    >
      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cell.photoPath}
          alt={`${cell.title} · ${cell.subtitle}`}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div
          className={clsx(
            'absolute bottom-2 left-2.5 right-2.5 z-[1] font-bold uppercase tracking-[0.08em]',
            cell.tone === 'dh' ? 'text-bento-cream' : 'text-bento-ink',
          )}
        >
          <strong className="block text-[12px]">{cell.title}</strong>
          <span className="block text-[10px] font-medium opacity-80">{cell.subtitle}</span>
        </div>
      )}
    </div>
  );
}
