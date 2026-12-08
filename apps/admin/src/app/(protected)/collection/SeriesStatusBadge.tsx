import { SERIES_STATUS_LABELS, effectiveStatus } from '@/lib/collection';
import type { VignetteSeriesStatus } from '@bento-pop/supabase-mobile/types';

const PARIS_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});
const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** « 12 janv. 2027 à 18:00 », à l'heure de Paris. */
export function parisDateTime(iso: string): string {
  const d = new Date(iso);
  return `${PARIS_DATE.format(d)} à ${PARIS_TIME.format(d)}`;
}

const TONE: Record<VignetteSeriesStatus, string> = {
  draft: 'admin-badge-muted',
  scheduled: 'admin-badge-info',
  published: 'admin-badge-success',
  retired: 'admin-badge-warn',
};

/**
 * Le statut d'une série : une série programmée dont l'heure est passée est
 * sortie (D7), sans que personne ne touche au back-office.
 */
export function SeriesStatusBadge({
  series,
}: {
  series: { status: VignetteSeriesStatus; publishAt: string | null };
}) {
  const st = effectiveStatus(series);
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <span className={`admin-badge ${TONE[st]}`}>{SERIES_STATUS_LABELS[st].toLowerCase()}</span>
      {st === 'scheduled' && series.publishAt ? (
        <span className="text-[11px] text-admin-muted">le {parisDateTime(series.publishAt)}</span>
      ) : null}
      {series.status === 'scheduled' && st === 'published' && series.publishAt ? (
        <span className="text-[11px] text-admin-muted">
          programmée, sortie le {parisDateTime(series.publishAt)}
        </span>
      ) : null}
    </span>
  );
}
