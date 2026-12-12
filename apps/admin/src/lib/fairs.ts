/**
 * Les salons des séries d'événement, côté back-office. Chantier 46, §6 de
 * `docs/UX-46-EVENEMENTS.md`.
 *
 * Depuis la migration `20261212200000_evenements.sql`, une série d'événement
 * a son salon : un nom, un lieu, des jours, une légendaire par jour (D32) et
 * un écran de stand au QR tournant. La base numérote, refuse et fige ; le
 * back-office remplit la fiche, répartit les stocks, ouvre l'écran et suit
 * ce qui part.
 *
 * Deux moitiés, comme `codes.ts`. Les fonctions pures d'abord, testées par
 * `fairs.test.ts`, que les formulaires du navigateur lisent aussi. Les accès
 * à la base ensuite, qui prennent leur client en paramètre pour être rejoués
 * contre le Supabase local par `scripts/check-fairs-bo.ts`.
 */
import type { CoreVignette } from '@bento-pop/ui/vignette';
import { parisDay } from './codes';
import {
  SERIES_STATUS_LABELS,
  charCount,
  dbError,
  effectiveStatus,
  frenchList,
  isReleased,
  loadSeriesOfKind,
  toCoreVignette,
  type Checked,
  type Done,
  type MobileClient,
} from './collection';

// ─── Les jours ───────────────────────────────────────────────────────────

/** 18 signes : la largeur du verso d'une carte imprimée (e05). */
export const FAIR_NAME_MAX = 18;
export const FAIR_PLACE_MAX = 60;
/** Un salon dure neuf jours au plus. */
export const FAIR_DAYS_MAX = 9;
export const FAIR_TOTAL_MAX = 9999;
/** Le tirage proposé : 200 exemplaires, dont 50 cartes (151 à 200, D33). */
export const FAIR_DEFAULT_STOCK = { total: 200, cards: 50 } as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function dayTime(day: string): number | null {
  if (!DAY.test(day)) return null;
  const at = Date.parse(`${day}T12:00:00Z`);
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== day) return null;
  return at;
}

/** Le jour d'après, `n` jours plus loin. */
export function addDays(day: string, n: number): string {
  const at = dayTime(day);
  return at === null ? day : new Date(at + n * 86_400_000).toISOString().slice(0, 10);
}

/** Les jours d'un salon, du premier au dernier ; vide si les dates ne tiennent pas. */
export function fairDays(startsOn: string, endsOn: string): string[] {
  const from = dayTime(startsOn);
  const to = dayTime(endsOn);
  if (from === null || to === null || to < from) return [];
  const count = Math.round((to - from) / 86_400_000) + 1;
  return count > FAIR_DAYS_MAX ? [] : Array.from({ length: count }, (_, i) => addDays(startsOn, i));
}

const SHORT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const LONG = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** « jeu. 8 juil. » */
export function dayLabel(day: string): string {
  const at = dayTime(day);
  return at === null ? day : SHORT.format(new Date(at));
}

/** « du 8 juillet 2027 au 11 juillet 2027 », ou « le 8 juillet 2027 ». */
export function fairDatesLabel(startsOn: string, endsOn: string): string {
  const long = (day: string) => {
    const at = dayTime(day);
    return at === null ? day : LONG.format(new Date(at));
  };
  return startsOn === endsOn ? `le ${long(startsOn)}` : `du ${long(startsOn)} au ${long(endsOn)}`;
}

export type FairPhase = 'before' | 'during' | 'after';

/** Où en est un salon, au jour de Paris. */
export function fairPhase(fair: { startsOn: string; endsOn: string }, now: Date): FairPhase {
  const today = parisDay(now);
  return today < fair.startsOn ? 'before' : today > fair.endsOn ? 'after' : 'during';
}

// ─── L'agenda ────────────────────────────────────────────────────────────

/** Une ligne de l'agenda du site : un jour, un titre. */
export type AgendaRow = {
  id: string;
  date: string;
  title: string;
  place: string;
  stand: string | null;
};

/** Un événement de l'agenda, ses jours qui se suivent réunis. */
export type AgendaChoice = {
  id: string;
  title: string;
  place: string;
  stand: string;
  startsOn: string;
  endsOn: string;
};

/**
 * Les événements à proposer pour remplir la fiche : l'agenda a une ligne par
 * date, et un salon y prend une ligne ou plusieurs du même titre. Celles qui
 * se suivent n'en font qu'un. Le plus récent d'abord.
 */
export function agendaChoices(rows: readonly AgendaRow[]): AgendaChoice[] {
  const key = (title: string) => title.trim().toLocaleLowerCase('fr-FR');
  const out: AgendaChoice[] = [];
  for (const row of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    if (dayTime(row.date) === null) continue;
    const run = out.find(
      (c) => key(c.title) === key(row.title) && row.date <= addDays(c.endsOn, 1),
    );
    if (run) {
      run.endsOn = row.date > run.endsOn ? row.date : run.endsOn;
      continue;
    }
    out.push({
      id: row.id,
      title: row.title.trim(),
      place: row.place.trim(),
      stand: row.stand?.trim() ?? '',
      startsOn: row.date,
      endsOn: row.date,
    });
  }
  return out.reverse();
}

// ─── La fiche et les stocks ──────────────────────────────────────────────

/** Les stocks d'une légendaire, tels que l'équipe les tape. */
export type FairDayForm = {
  vignetteId: string;
  /** Vide : elle n'a pas encore son jour. */
  day: string;
  total: string;
  cards: string;
};

export type FairForm = {
  agendaId: string;
  name: string;
  place: string;
  stand: string;
  startsOn: string;
  endsOn: string;
  logoUrl: string;
  days: FairDayForm[];
};

export type FairValues = {
  agendaId: string | null;
  name: string;
  place: string;
  stand: string | null;
  startsOn: string;
  endsOn: string;
  logoUrl: string | null;
  days: { vignetteId: string; day: string; total: number; cards: number }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

function whole(text: string): number | null {
  return /^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : null;
}

/**
 * Vérifie la fiche et ses stocks avant de les écrire ; la base revérifie
 * tout, et fige ce qui est parti. `names` dit de quelle légendaire on parle.
 */
export function validateFair(
  form: FairForm,
  names: ReadonlyMap<string, string>,
): Checked<FairValues> {
  const no = (error: string) => ({ ok: false, error }) as const;
  const name = clean(form.name);
  if (!name) return no('Le nom du salon manque.');
  if (charCount(name) > FAIR_NAME_MAX) {
    return no(`Le nom tient en ${FAIR_NAME_MAX} signes : il est imprimé au dos des cartes.`);
  }
  const place = clean(form.place);
  if (!place) return no('Le lieu manque.');
  if (charCount(place) > FAIR_PLACE_MAX) return no(`Le lieu tient en ${FAIR_PLACE_MAX} signes.`);
  const stand = clean(form.stand);
  if (charCount(stand) > FAIR_PLACE_MAX) return no(`Le stand tient en ${FAIR_PLACE_MAX} signes.`);
  if (dayTime(form.startsOn) === null) return no('Le premier jour n’est pas une date.');
  if (dayTime(form.endsOn) === null) return no('Le dernier jour n’est pas une date.');
  if (form.endsOn < form.startsOn) return no('Le dernier jour tombe avant le premier.');
  const open = fairDays(form.startsOn, form.endsOn);
  if (open.length === 0) return no(`Un salon dure ${FAIR_DAYS_MAX} jours au plus.`);
  if (form.logoUrl && !/^https?:\/\//.test(form.logoUrl)) return no('Le logo n’est pas une image.');

  const days: FairValues['days'] = [];
  for (const row of form.days) {
    if (!row.day) continue;
    const who = names.get(row.vignetteId);
    if (who === undefined) return no('Une légendaire a disparu de la série : recharge la page.');
    if (!open.includes(row.day)) return no(`${who} : son jour n’est pas un jour du salon.`);
    const same = days.find((d) => d.day === row.day);
    if (same) {
      return no(
        `${names.get(same.vignetteId)} et ${who} ont le même jour : une seule légendaire par jour.`,
      );
    }
    const total = whole(row.total);
    if (total === null || total < 1) return no(`${who} : le tirage est un nombre entre 1 et 9999.`);
    const cards = whole(row.cards || '0');
    if (cards === null) return no(`${who} : le nombre de cartes n’en est pas un.`);
    if (cards > total) return no(`${who} : plus de cartes que d’exemplaires.`);
    days.push({ vignetteId: row.vignetteId, day: row.day, total, cards });
  }

  return {
    ok: true,
    value: {
      agendaId: UUID.test(form.agendaId) ? form.agendaId : null,
      name,
      place,
      stand: stand || null,
      startsOn: form.startsOn,
      endsOn: form.endsOn,
      logoUrl: form.logoUrl || null,
      days,
    },
  };
}

/** « 1 à 150 au QR, 151 à 200 en cartes » (D33). */
export function stockSplit(total: number, cards: number): string {
  if (total < 1 || cards > total) return '';
  const qr = total - cards;
  if (cards === 0) return `1 à ${total} au QR`;
  if (qr === 0) return `1 à ${total} en cartes`;
  return `1 à ${qr} au QR, ${qr + 1} à ${total} en cartes`;
}

/**
 * Les jours proposés aux légendaires qui n'en ont pas : les jours encore
 * libres, dans l'ordre de la boîte, avec le tirage habituel. Les autres ne
 * bougent pas.
 */
export function fillDays(
  days: readonly FairDayForm[],
  startsOn: string,
  endsOn: string,
): FairDayForm[] {
  const free = fairDays(startsOn, endsOn).filter((d) => !days.some((r) => r.day === d));
  return days.map((row) => {
    if (row.day) return row;
    const day = free.shift();
    return day === undefined
      ? row
      : {
          ...row,
          day,
          total: row.total || String(FAIR_DEFAULT_STOCK.total),
          cards: row.cards || String(FAIR_DEFAULT_STOCK.cards),
        };
  });
}

/**
 * Décale toute la fiche quand le premier jour change : le dernier suit, et
 * chaque légendaire garde sa place dans le salon.
 */
export function shiftFair(form: FairForm, startsOn: string): FairForm {
  const from = dayTime(form.startsOn);
  const to = dayTime(startsOn);
  if (from === null || to === null) return { ...form, startsOn };
  const n = Math.round((to - from) / 86_400_000);
  const move = (day: string) => (dayTime(day) === null ? day : addDays(day, n));
  return {
    ...form,
    startsOn,
    endsOn: move(form.endsOn),
    days: form.days.map((d) => ({ ...d, day: move(d.day) })),
  };
}

// ─── L'écran du stand ────────────────────────────────────────────────────

export type StandState = 'off' | 'live' | 'paused' | 'stopped';

export const STAND_STATE_LABELS: Record<StandState, string> = {
  off: 'pas encore ouvert',
  live: 'ouvert',
  paused: 'en pause',
  stopped: 'arrêté',
};

export const STAND_STATE_BADGES: Record<StandState, string> = {
  off: 'admin-badge admin-badge-muted',
  live: 'admin-badge admin-badge-success',
  paused: 'admin-badge admin-badge-warn',
  stopped: 'admin-badge admin-badge-muted',
};

/** Les gestes de l'écran, selon son état : le premier est celui qu'on attend. */
export function standGestures(state: StandState): { to: StandState; label: string }[] {
  switch (state) {
    case 'off':
      return [{ to: 'live', label: 'Ouvrir l’écran' }];
    case 'live':
      return [
        { to: 'paused', label: 'Mettre en pause' },
        { to: 'stopped', label: 'Arrêter' },
      ];
    case 'paused':
      return [
        { to: 'live', label: 'Reprendre' },
        { to: 'stopped', label: 'Arrêter' },
      ];
    case 'stopped':
      return [{ to: 'live', label: 'Rouvrir l’écran' }];
  }
}

/** Le lien de l'écran : celui du site, jamais d'un autre. */
export function standLink(siteUrl: string, key: string): string {
  return `${siteUrl.replace(/\/+$/, '')}/stand/${key}`;
}

/**
 * Ce qui empêcherait l'écran de donner quoi que ce soit, dit avant le matin
 * du salon. Une liste vide : tout est prêt.
 */
export function fairWarnings(input: {
  collectionOn: boolean;
  codesOn: boolean;
  released: boolean;
  statusLabel: string;
  legendaries: readonly { name: string; day: string | null }[];
  openDays: readonly string[];
}): string[] {
  const out: string[] = [];
  if (!input.collectionOn) {
    out.push('La collection est éteinte : ni le QR ni les cartes ne marchent tant qu’elle l’est.');
  } else if (!input.codesOn) {
    out.push('Les codes sont éteints : ni le QR ni les cartes ne marchent tant qu’ils le sont.');
  }
  if (!input.released) {
    out.push(
      `La série n’est pas sortie (${input.statusLabel.toLowerCase()}) : l’écran reste en pause et les cartes répondent comme un code inconnu.`,
    );
  }
  if (input.legendaries.length === 0) {
    out.push('La série n’a pas encore de légendaire.');
    return out;
  }
  const without = input.legendaries.filter((l) => l.day === null).map((l) => l.name);
  if (without.length > 0) {
    out.push(
      `${frenchList(without)} ${without.length > 1 ? 'n’ont' : 'n’a'} pas de jour : ${
        without.length > 1 ? 'personne ne pourra les obtenir' : 'personne ne pourra l’obtenir'
      }.`,
    );
  }
  const taken = new Set(input.legendaries.map((l) => l.day));
  const empty = input.openDays.filter((d) => !taken.has(d));
  if (empty.length > 0) {
    out.push(
      `Aucune vignette ${
        empty.length > 1 ? 'ces jours-là' : 'ce jour-là'
      }, l’écran y restera en pause : ${frenchList(empty.map(dayLabel))}`,
    );
  }
  return out;
}

// ─── La base ─────────────────────────────────────────────────────────────

export class FairsNotMigrated extends Error {
  constructor() {
    super('La migration des événements n’est pas encore jouée sur cette base.');
  }
}

/** Ce que répond une base sans la migration du 46. Le back-office peut passer avant elle. */
const BEFORE_46_CODES = new Set(['42703', '42P01', 'PGRST205', 'PGRST202', 'PGRST204', '42883']);

export const FAIRS_NOT_MIGRATED =
  'La base de l’app ne connaît pas encore les événements : la migration 20261212200000_evenements.sql n’est pas jouée.';

export function fairsFail(what: string, error: { code?: string; message: string }): never {
  if (error.code !== undefined && BEFORE_46_CODES.has(error.code)) throw new FairsNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

const SENTENCE =
  /^(?:vignette_events|vignette_event_days|vignette_card_lots|vignette_codes|vignettes) : (.+)$/;

/** Les refus de la base sur les salons, en phrases, sans le nom de la table. */
export function fairsError(error: { message: string; code?: string }): string {
  if (error.code !== undefined && BEFORE_46_CODES.has(error.code)) return FAIRS_NOT_MIGRATED;
  if (error.code === '23505' && error.message.includes('one_per_day')) {
    return 'Deux légendaires ont le même jour : une seule par jour.';
  }
  if (error.code === '23514' && error.message.includes('vignette_events_dates')) {
    return `Un salon dure ${FAIR_DAYS_MAX} jours au plus, et finit après avoir commencé.`;
  }
  const m = error.message.match(SENTENCE);
  if (m?.[1]) return m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.';
  return dbError(error);
}

/** Une légendaire d'un salon, son jour, son tirage et ce qui en est parti. */
export type FairLegendary = {
  id: string;
  name: string;
  number: number;
  core: CoreVignette;
  day: string | null;
  total: number;
  cards: number;
  /** Donnés par le QR du stand. */
  qrGiven: number;
  lotId: string | null;
  lotCreatedAt: string | null;
  lotCreatedBy: string | null;
  lotCutAt: string | null;
  cardsUsed: number;
  cardsWaiting: number;
  cardsCut: number;
  lastGivenAt: string | null;
  /** Des numéros sont partis ou imprimés : son jour et son tirage ne changent plus (E6). */
  frozen: boolean;
};

export type Fair = {
  seriesId: string;
  seriesName: string;
  seriesSize: number;
  released: boolean;
  statusLabel: string;
  /** Absent : la fiche n'est pas encore remplie. */
  sheet: {
    agendaId: string | null;
    name: string;
    place: string;
    stand: string | null;
    startsOn: string;
    endsOn: string;
    logoUrl: string | null;
    standState: StandState;
    standKey: string;
  } | null;
  legendaries: FairLegendary[];
};

/** Les séries d'événement et leur salon, la plus récente d'abord. */
export async function loadFairs(db: MobileClient, now: Date = new Date()): Promise<Fair[]> {
  const [boxes, sheets] = await Promise.all([
    loadSeriesOfKind(db, 'event'),
    db
      .from('vignette_events')
      .select(
        'series_id, agenda_id, name, place, stand, starts_on, ends_on, logo_url, stand_state, stand_key',
      ),
  ]);
  if (sheets.error) fairsFail('lecture des salons', sheets.error);
  const bySeries = new Map((sheets.data ?? []).map((e) => [e.series_id, e]));
  const fairs = await Promise.all(
    boxes.map(async ({ series, vignettes }): Promise<Fair> => {
      const sheet = bySeries.get(series.id);
      const stats = sheet ? await db.rpc('admin_event_stats', { p_series: series.id }) : null;
      if (stats?.error) fairsFail('lecture du suivi d’un salon', stats.error);
      const rows = new Map((stats?.data ?? []).map((r) => [r.vignette_id, r]));
      return {
        seriesId: series.id,
        seriesName: series.name,
        seriesSize: vignettes.length,
        released: isReleased(series, now),
        statusLabel: SERIES_STATUS_LABELS[effectiveStatus(series, now)],
        sheet: sheet
          ? {
              agendaId: sheet.agenda_id,
              name: sheet.name,
              place: sheet.place,
              stand: sheet.stand,
              startsOn: sheet.starts_on,
              endsOn: sheet.ends_on,
              logoUrl: sheet.logo_url,
              standState: sheet.stand_state,
              standKey: sheet.stand_key,
            }
          : null,
        legendaries: vignettes
          .filter((v) => v.rarity === 'legendary')
          .map((v) => {
            const r = rows.get(v.id);
            return {
              id: v.id,
              name: v.name,
              number: v.number,
              core: toCoreVignette(v, { name: series.name, size: vignettes.length }),
              day: r?.day ?? null,
              total: r?.total ?? 0,
              cards: r?.cards ?? 0,
              qrGiven: r?.qr_given ?? 0,
              lotId: r?.lot_id ?? null,
              lotCreatedAt: r?.lot_created_at ?? null,
              lotCreatedBy: r?.lot_created_by ?? null,
              lotCutAt: r?.lot_cut_at ?? null,
              cardsUsed: r?.cards_used ?? 0,
              cardsWaiting: r?.cards_waiting ?? 0,
              cardsCut: r?.cards_cut ?? 0,
              lastGivenAt: r?.last_given_at ?? null,
              frozen: r !== undefined && (r.qr_given > 0 || r.lot_id !== null),
            };
          }),
      };
    }),
  );
  // Sans fiche d'abord : elles attendent l'équipe. Puis le salon le plus récent.
  return fairs.sort((a, b) =>
    (b.sheet?.startsOn ?? '9999').localeCompare(a.sheet?.startsOn ?? '9999'),
  );
}

export async function loadFair(
  db: MobileClient,
  seriesId: string,
  now: Date = new Date(),
): Promise<Fair | null> {
  return (await loadFairs(db, now)).find((f) => f.seriesId === seriesId) ?? null;
}

/** La fiche et tous les jours, ensemble ou pas du tout. */
export async function saveFair(
  db: MobileClient,
  seriesId: string,
  values: FairValues,
): Promise<Done> {
  const { error } = await db.rpc('admin_save_event', {
    p_series: seriesId,
    p_agenda: values.agendaId,
    p_name: values.name,
    p_place: values.place,
    p_stand: values.stand,
    p_starts_on: values.startsOn,
    p_ends_on: values.endsOn,
    p_logo_url: values.logoUrl,
    p_days: values.days.map((d) => ({
      vignette_id: d.vignetteId,
      day: d.day,
      total: d.total,
      cards: d.cards,
    })),
  });
  return error ? { ok: false, error: fairsError(error) } : { ok: true, value: undefined };
}

export async function setStandState(
  db: MobileClient,
  seriesId: string,
  state: StandState,
): Promise<Done> {
  const { error } = await db.rpc('admin_set_stand_state', { p_series: seriesId, p_state: state });
  return error ? { ok: false, error: fairsError(error) } : { ok: true, value: undefined };
}

/** Un nouveau lien : l'ancien ne montre plus rien, et ses QR ne valent plus. */
export async function rotateStand(db: MobileClient, seriesId: string): Promise<Done> {
  const { error } = await db.rpc('admin_rotate_stand', { p_series: seriesId });
  return error ? { ok: false, error: fairsError(error) } : { ok: true, value: undefined };
}

/** La fiche telle que le formulaire la montre. */
export function fairFormOf(fair: Fair): FairForm {
  const s = fair.sheet;
  return {
    agendaId: s?.agendaId ?? '',
    name: s?.name ?? '',
    place: s?.place ?? '',
    stand: s?.stand ?? '',
    startsOn: s?.startsOn ?? '',
    endsOn: s?.endsOn ?? '',
    logoUrl: s?.logoUrl ?? '',
    days: fair.legendaries.map((l) => ({
      vignetteId: l.id,
      day: l.day ?? '',
      total: l.day ? String(l.total) : '',
      cards: l.day ? String(l.cards) : '',
    })),
  };
}
