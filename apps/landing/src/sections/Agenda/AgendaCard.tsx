import type { AgendaEvent } from '@/lib/content/schemas';
import { PinIcon } from '@/components/icons';
import { formatAgendaDate } from '@/lib/format/date';
import { clsx } from '@/lib/clsx';

type AgendaCardProps = { event: AgendaEvent };

// Fonds opaques : la pastille chevauche le contour de la carte, un fond
// translucide le laisserait voir au travers.
const STATUS_CLASSES: Record<AgendaEvent['status'], string> = {
  live: 'bg-bento-red text-bento-cream',
  soon: 'bg-bento-cream text-bento-ink',
  done: 'bg-white text-bento-ink',
};

/**
 * Une date de l'agenda, en carte « billet » : la date en talon, un pointillé,
 * puis le salon. Posée dans la piste d'`AgendaSlider`, d'où le `<li>`.
 */
export function AgendaCard({ event }: AgendaCardProps) {
  const { day, month, year } = formatAgendaDate(event.date);
  const isPast = event.status === 'done';
  const isLive = event.status === 'live';
  // Le BO laisse souvent le stand vide tant qu'il n'est pas attribué : pas de
  // pastille noire vide dans ce cas.
  const stand = event.stand.trim();
  return (
    // Marges `auto` aux deux bouts : elles centrent les cartes quand elles
    // tiennent toutes à l'écran, et tombent à zéro dès que la piste déborde.
    <li className="flex w-[clamp(248px,78vw,296px)] shrink-0 snap-start first:ml-auto last:mr-auto">
      <article
        className={clsx(
          'relative flex w-full flex-col',
          'rounded-[18px] border-[3px] border-bento-ink',
          'shadow-stamp-lg transition-[transform,box-shadow] duration-150',
          'hover:-translate-y-0.5 hover:shadow-[0_7px_0_var(--bento-ink)]',
          // L'un ou l'autre, jamais les deux : sans tailwind-merge, `bg-white`
          // l'emportait dans la feuille générée et le direct restait blanc.
          isLive ? 'bg-bento-yellow' : 'bg-white',
          isPast && 'opacity-55',
        )}
      >
        <div
          className={clsx(
            'absolute -top-3.5 right-4 rotate-[4deg]',
            'rounded-full border-2 border-bento-ink px-3 pt-1.5 pb-1',
            'text-[11px] font-bold uppercase tracking-[0.15em]',
            STATUS_CLASSES[event.status],
          )}
        >
          {event.statusLabel}
        </div>
        {/* Mois en ink et non en rouge : le rouge sur blanc (~3.7:1) ou sur
            jaune (~2.3:1, carte « en direct ») échoue pour du texte normal.
            C'est la pastille de statut qui porte l'accent rouge. */}
        <time
          dateTime={event.date}
          aria-label={`${day} ${month} ${year}`}
          className="flex items-end gap-2.5 border-b-[3px] border-dashed border-bento-ink px-5 pt-6 pb-3.5"
        >
          <span className="font-display block text-[48px] leading-[0.8]">{day}</span>
          <span className="block">
            <span className="block text-[12px] font-bold uppercase leading-tight tracking-[0.2em] text-bento-ink">
              {month}
            </span>
            <span className="block text-[11px] font-medium leading-tight opacity-60">{year}</span>
          </span>
        </time>
        <div className="flex flex-1 flex-col items-start px-5 pt-4 pb-5">
          <h3 className="font-display-sm mb-2 text-[22px] leading-[1.05]">{event.title}</h3>
          <div className="flex items-start gap-1.5 text-[13px] font-semibold leading-snug text-bento-ink/70">
            <PinIcon width={14} height={14} aria-hidden className="mt-0.5 shrink-0" />
            {event.place}
          </div>
          {stand ? (
            <div className="mt-auto pt-4">
              <div className="rounded-md bg-bento-ink px-3 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-[0.15em] text-bento-cream">
                {stand}
              </div>
            </div>
          ) : null}
        </div>
      </article>
    </li>
  );
}
