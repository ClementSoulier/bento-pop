import type { AlbumBox } from './collection';
import type {
  CatalogueSeries,
  CatalogueVignette,
  SeriesEvent,
} from '@bento-pop/supabase-mobile/bento';
import { calendarDayMonth, parisDayNumber } from './paris-time';

/**
 * Les événements dans l'app, chantier 46 (§4 de `docs/UX-46-EVENEMENTS.md`),
 * sans React ni réseau : où en est un salon, ses jours en toutes lettres, sa
 * carte dans l'album (e01) et ce que dit une case vide.
 */

const DAY_MS = 86_400_000;
const dayNumber = (date: string): number => Math.floor(Date.parse(date) / DAY_MS);

/** Avant, pendant ou après le salon, au jour de Paris. */
export type EventPhase = 'before' | 'live' | 'over';

export function eventPhase(
  event: Pick<SeriesEvent, 'startsOn' | 'endsOn'>,
  now: number,
): EventPhase {
  const today = parisDayNumber(now);
  if (today < dayNumber(event.startsOn)) return 'before';
  return today > dayNumber(event.endsOn) ? 'over' : 'live';
}

/** La pastille de la série (e01). */
export const EVENT_PHASE_LABELS: Readonly<Record<EventPhase, string>> = {
  before: 'À venir',
  live: 'En cours',
  over: 'Terminé',
};

const month = (date: string) => date.slice(0, 7);

/** « du 8 au 11 juillet », « du 30 juin au 3 juillet », « le 8 juillet ». */
export function eventDaysLabel(event: Pick<SeriesEvent, 'startsOn' | 'endsOn'>): string {
  const end = calendarDayMonth(event.endsOn) ?? '';
  if (event.startsOn === event.endsOn) return `le ${end}`;
  const start =
    month(event.startsOn) === month(event.endsOn)
      ? `${Number(event.startsOn.slice(8))}`
      : (calendarDayMonth(event.startsOn) ?? '');
  return `du ${start} au ${end}`;
}

/** « Du 8 au 11 juillet 2027 », à côté de la pastille (e01). */
export function eventDatesLine(event: Pick<SeriesEvent, 'startsOn' | 'endsOn'>): string {
  const days = `${eventDaysLabel(event)} ${event.endsOn.slice(0, 4)}`;
  return days.charAt(0).toUpperCase() + days.slice(1);
}

/** « Paris Nord Villepinte · Stand K120 », dessous. */
export function eventPlaceLine(event: Pick<SeriesEvent, 'place' | 'stand'>): string {
  return [event.place, event.stand].filter(Boolean).join(' · ');
}

/** « jusqu’au 11 juillet », sous la boîte du salon pendant ses jours (e01). */
export function eventUntilLabel(event: Pick<SeriesEvent, 'endsOn'>): string {
  return `jusqu’au ${calendarDayMonth(event.endsOn) ?? ''}`;
}

const COUNTS = ['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf'];

/** « Quatre légendaires numérotées. » ; rien sans légendaire. */
export function eventLegendaries(series: Pick<CatalogueSeries, 'vignettes'>): string | null {
  const n = series.vignettes.filter((v) => v.rarity === 'legendary').length;
  if (n === 0) return null;
  return `${COUNTS[n] ?? n} légendaire${n > 1 ? 's' : ''} numérotée${n > 1 ? 's' : ''}.`;
}

/** La carte du salon en tête de l'album, pendant ses jours (e01). */
export function eventCard(
  series: Pick<CatalogueSeries, 'vignettes'>,
  event: SeriesEvent,
): { title: string; body: string } {
  const where = `Au stand Bento Pop, ${eventDaysLabel(event)}.`;
  const what = eventLegendaries(series);
  return { title: `Exclusive ${event.name}`, body: what ? `${where} ${what}` : where };
}

/** Le salon d'une boîte s'il a lieu maintenant. */
export function liveEvent(box: Pick<AlbumBox, 'series'>, now: number): SeriesEvent | null {
  const { event } = box.series;
  return event && eventPhase(event, now) === 'live' ? event : null;
}

/** L'étagère : les boîtes des salons en cours d'abord, les autres dans leur ordre (e01). */
export function liveEventsFirst<T extends Pick<AlbumBox, 'series'>>(
  boxes: readonly T[],
  now: number,
): T[] {
  return [
    ...boxes.filter((b) => liveEvent(b, now) !== null),
    ...boxes.filter((b) => liveEvent(b, now) === null),
  ];
}

/**
 * « Comment l'obtenir » d'une légendaire de salon (e01) : son jour, et les
 * deux façons de la recevoir. Après son jour, au passé : l'échange (47) n'est
 * pas encore là pour prendre la suite.
 */
export function eventCaseHow(
  vignette: Pick<CatalogueVignette, 'event'>,
  event: SeriesEvent,
  now: number,
): string {
  const day = vignette.event?.day ?? null;
  const when = day ? `le ${calendarDayMonth(day) ?? ''}` : eventDaysLabel(event);
  const past = parisDayNumber(now) > dayNumber(day ?? event.endsOn);
  return past
    ? `Elle se donnait au stand Bento Pop de ${event.name}, ${when}.`
    : `Au stand Bento Pop de ${event.name}, ${when} : vise le QR de l’écran, ou demande une carte à l’équipe. Une par personne.`;
}
