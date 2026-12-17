import type { AchievementLookup } from './achievements';

/**
 * La série, chantier 59 (`docs/UX-59-LA-SERIE.md`) : ce qui se décide sans réseau ni
 * écran. Pur, testé sous `node:test`.
 *
 * Les règles vivent dans la base (`streak_run`) : combien de jours, quels jokers,
 * quelles boîtes. Ce module en fait une boîte, des phrases et un calendrier.
 */

// ─── La série telle que la base la rend (`my_streak`) ──────────────────────

/** La série d'un membre. Les jours sont ceux de Paris, `2026-12-21`. */
export type Streak = {
  /** Le compte est gardé : le 4e jour peut compter (D1). */
  kept: boolean;
  visible: boolean;
  today: string;
  streak: number;
  best: number;
  jokers: number;
  /** Le 3e jour a donné sa capsule et son joker, une fois pour toutes. */
  rewarded: boolean;
  /** Arrêtée à trois jours, le temps que le compte soit gardé. */
  waiting: boolean;
  lastDay: string | null;
  /** Ce qui a fait la dernière journée : la partie, ou l'édition. */
  last: { source: 'quiz' | 'edition'; run: string | null } | null;
  /** Ce que la dernière journée a apporté. */
  jokerWon: boolean;
  record: boolean;
  /** Les jokers partis ces sept derniers jours, dans l'ordre. */
  spent: string[];
  /** La série qui vient de s'arrêter, tant qu'aucune autre n'a commencé. */
  ended: number | null;
};

export type StreakReply =
  | { open: false }
  /** Pas de pseudo : pas de série, une invitation (D6). */
  | { open: true; member: false }
  | ({ open: true; member: true } & Streak);

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
const day = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
const days = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((d) => day(d) ?? []) : [];

/** La réponse de `my_streak`, contrôlée ; `null` quand elle n'est pas celle qu'on attend. */
export function parseStreak(raw: unknown): StreakReply | null {
  if (!isRow(raw)) return null;
  if (raw.open === false) return { open: false };
  if (raw.open !== true) return null;
  if (raw.member === false) return { open: true, member: false };
  const today = day(raw.today);
  if (raw.member !== true || !today) return null;
  const last = isRow(raw.last) ? raw.last : null;
  const ended = isRow(raw.ended) ? count(raw.ended.streak) : 0;
  return {
    open: true,
    member: true,
    kept: raw.kept === true,
    visible: raw.visible !== false,
    today,
    streak: count(raw.streak),
    best: count(raw.best),
    jokers: count(raw.jokers),
    rewarded: raw.rewarded === true,
    waiting: raw.waiting === true,
    lastDay: day(raw.last_day),
    last: last
      ? {
          source: last.source === 'edition' ? 'edition' : 'quiz',
          run: typeof last.run === 'string' ? last.run : null,
        }
      : null,
    jokerWon: raw.joker_won === true,
    record: raw.record === true,
    spent: days(raw.spent),
    ended: ended > 0 ? ended : null,
  };
}

/** La journée est gagnée. */
export const playedToday = (s: Pick<Streak, 'lastDay' | 'today'>): boolean =>
  s.lastDay !== null && s.lastDay >= s.today;

/** Un quiz ferait avancer la boîte : le point de l'onglet Quiz (R33). */
export const streakWaitsForPlay = (s: Streak): boolean => !s.waiting && !playedToday(s);

// ─── La boîte de sept cases (R34) ──────────────────────────────────────────

export const BOX = 7;

export type StreakCell = {
  /** Le vrai numéro du jour : la deuxième boîte va de 8 à 14. */
  day: number;
  state: 'done' | 'today' | 'locked' | 'empty';
};

export type StreakBox = {
  cells: StreakCell[];
  done: number;
  /** « 4 bouchées sur 7 dans la boîte ». */
  label: string;
};

/**
 * La boîte en cours. Pleine, elle reste devant jusqu'au lendemain ; la suivante
 * s'ouvre quand un nouveau jour est à jouer.
 */
export function streakBox({
  streak,
  played,
  waiting = false,
}: {
  streak: number;
  played: boolean;
  waiting?: boolean;
}): StreakBox {
  const full = streak > 0 && streak % BOX === 0 && played;
  const done = full ? BOX : streak % BOX;
  const before = streak - done;
  const next = waiting ? 'locked' : 'today';
  const cells = Array.from({ length: BOX }, (_, index): StreakCell => {
    const here = index + 1;
    const state = here <= done ? 'done' : here === done + 1 && !played ? next : 'empty';
    return { day: before + here, state };
  });
  return { cells, done, label: `${plural(done, 'bouchée')} sur ${BOX} dans la boîte` };
}

// ─── La carte de l'onglet Quiz (§4.1) ──────────────────────────────────────

export type StreakCard = {
  title: string;
  message: string;
  box: StreakBox;
  /** Nul tant qu'aucun joker n'a pu être gagné. */
  jokers: number | null;
  /** « Garder mon compte », « Composer mon bento ». */
  action: { kind: 'keep' | 'compose'; label: string } | null;
};

const FIRST_BOX = 'Ta première boîte';
const NEW_BOX = 'Une nouvelle boîte';

const howTo = (capsules: boolean) =>
  capsules
    ? 'Un quiz fini par jour, une bouchée de plus. La septième case cache une capsule.'
    : 'Un quiz fini par jour, une bouchée de plus. Sept jours de suite, et la boîte est pleine.';

/** Sans pseudo : la première boîte, et de quoi la commencer une fois un quiz fini (D6). */
export function guestCard(finishedToday: boolean, capsules: boolean): StreakCard {
  const box = streakBox({ streak: 0, played: false });
  if (!finishedToday) {
    return { title: FIRST_BOX, message: howTo(capsules), box, jokers: null, action: null };
  }
  return {
    title: FIRST_BOX,
    message: 'Publie ton premier bento aujourd’hui, et ton quiz en devient la première bouchée.',
    box,
    jokers: null,
    action: { kind: 'compose', label: 'Composer mon bento' },
  };
}

export function streakCard(s: Streak, capsules: boolean): StreakCard {
  const played = playedToday(s);
  const box = streakBox({ streak: s.streak, played, waiting: s.waiting });
  const jokers = s.rewarded ? s.jokers : null;
  const base = { box, jokers, action: null };
  if (s.waiting) {
    return {
      ...base,
      title: streakTitle(s.streak),
      message: `Ta série t’attend ici. Garde ton compte pour passer au ${ordinal(s.streak + 1)} jour.`,
      action: { kind: 'keep', label: 'Garder mon compte' },
    };
  }
  if (s.streak > 0) {
    return {
      ...base,
      title: streakTitle(s.streak),
      message: played
        ? 'C’est gagné pour aujourd’hui. À\u00a0demain\u00a0!'
        : 'Un quiz aujourd’hui et la boîte avance.',
    };
  }
  // Une série de un ou deux jours qui s'arrête n'est pas un événement.
  if (s.ended !== null && s.ended >= 3) {
    return {
      ...base,
      title: NEW_BOX,
      message: `Ta série de ${s.ended} jours s’est arrêtée. Ton record reste${capsules ? ', tes capsules aussi' : ''}.`,
    };
  }
  return { ...base, title: s.best > 0 ? NEW_BOX : FIRST_BOX, message: howTo(capsules) };
}

/** « 1 joker », « Aucun joker ». */
export const jokersLabel = (n: number): string => (n === 0 ? 'Aucun joker' : plural(n, 'joker'));

/** « 4 jours de série ». */
export const streakTitle = (n: number): string => `${plural(n, 'jour')} de série`;

// ─── La pastille de Compose (§4.5) ─────────────────────────────────────────

export type StreakBadge = { text: string; done: boolean; label: string };

export function streakBadge(s: Streak): StreakBadge {
  const played = playedToday(s);
  if (s.streak === 0) return { text: 'Jouer', done: false, label: 'Jouer aux quiz' };
  const state = s.waiting
    ? 'elle t’attend'
    : played
      ? 'c’est gagné pour aujourd’hui'
      : 'un quiz aujourd’hui et la boîte avance';
  return { text: String(s.streak), done: played, label: `${streakTitle(s.streak)}, ${state}` };
}

// ─── L'écran « Ta série », après un quiz (§4.2) ────────────────────────────

/** Ce que l'app montre d'autre que la série : sans lui, elle n'en parle pas (D11). */
export type StreakGifts = {
  /** Les capsules sont ouvertes. */
  capsules: boolean;
  /** Les succès du catalogue ; `null`, ils sont éteints ou pas encore lus. */
  achievements: AchievementLookup | null;
};

/** Les succès de la série (D9), et le jour qui les donne. */
export const STREAK_ACHIEVEMENTS = [
  { key: 'streak_seven', at: 7 },
  { key: 'streak_thirty', at: 30 },
  { key: 'streak_hundred', at: 100 },
] as const;

export type StreakGain = {
  kind: 'capsule' | 'joker' | 'achievement';
  title: string;
  detail: string | null;
};

export type StreakStory = {
  /** « Boîte pleine\u00a0! », en gras, et la suite. */
  lead: string | null;
  text: string | null;
  gains: StreakGain[];
  /** Une capsule vient d'arriver : « Ouvrir ma capsule ». */
  capsule: boolean;
  /** Les succès dits ici : ils ne s'annoncent pas une seconde fois. */
  achievements: string[];
};

/** La série vient d'avancer avec cette partie : la seule qui se fête (D7). */
export const isStreakRun = (reply: StreakReply | null, run: string): reply is StreakMember =>
  reply?.open === true && reply.member && reply.last?.run === run && reply.streak > 0;
type StreakMember = Extract<StreakReply, { member: true }>;

const JOKER_DETAIL = 'Il garde ta série le jour où tu oublies.';
const CAPSULE_DETAIL = 'Elle t’attend dans Collection.';
export const FIRST_CAPSULE = 'Ta première capsule';

/**
 * Ce que dit l'écran après la bouchée du jour. Au 7e, le succès est dit dans la même
 * phrase que la boîte : une seule annonce.
 */
export function streakStory(s: Streak, { capsules, achievements }: StreakGifts): StreakStory {
  const n = s.streak;
  if (s.waiting) {
    return {
      lead: n === 3 ? 'Trois jours\u00a0!' : `${streakTitle(n)}.`,
      text: `Garde ton compte pour que demain compte, et ${capsules ? 'ta première capsule' : 'ton premier joker'} arrive.`,
      gains: [],
      capsule: false,
      achievements: [],
    };
  }
  const won = s.record ? STREAK_ACHIEVEMENTS.find((a) => a.at === n) : undefined;
  const achievement = won ? (achievements?.(won.key) ?? null) : null;
  const first = n === 3 && s.jokerWon;
  const full = n % BOX === 0;
  const gains: StreakGain[] = [];
  if (first && capsules) {
    gains.push({ kind: 'capsule', title: FIRST_CAPSULE, detail: CAPSULE_DETAIL });
  }
  if (first) gains.push({ kind: 'joker', title: 'Un joker', detail: JOKER_DETAIL });
  else if (s.jokerWon) gains.push(anotherJoker(n, s.jokers));
  if (achievement && !full) {
    gains.push({
      kind: 'achievement',
      title: achievement.title,
      detail: capsules ? 'Un succès, et sa capsule.' : 'Un succès de plus.',
    });
  }
  const capsule = capsules && (first || full || achievement !== null);
  const story = { gains, capsule, achievements: achievement ? [achievement.key] : [] };
  if (full) {
    const title = achievement ? `le succès «\u00a0${achievement.title}\u00a0»` : null;
    return {
      ...story,
      lead: 'Boîte pleine\u00a0!',
      text: capsules
        ? `Elle te donne une capsule${title ? `, et ${title}` : ''}.`
        : title
          ? `Elle te donne ${title}.`
          : 'Demain, tu en commences une autre.',
    };
  }
  if (gains.length > 0) return { ...story, lead: null, text: null };
  if (n === 1) {
    return { ...story, lead: 'Première bouchée\u00a0!', text: 'Reviens demain pour la deuxième.' };
  }
  // La première capsule vient au 3e jour, les autres avec une boîte pleine.
  const firstAhead = !s.rewarded && n < 3;
  const left = firstAhead ? 3 - n : BOX - (n % BOX);
  return {
    ...story,
    lead: `Plus ${left === 1 ? 'qu’un' : `que ${number(left)}`} jour${left > 1 ? 's' : ''}`,
    text: capsules
      ? `avant ta ${firstAhead ? 'première ' : ''}capsule.`
      : firstAhead
        ? 'avant ton premier joker.'
        : 'et la boîte est pleine.',
  };
}

function anotherJoker(n: number, jokers: number): StreakGain {
  return {
    kind: 'joker',
    title: 'Un joker de plus',
    detail:
      jokers >= 3
        ? 'Tu en as trois, le maximum.'
        : `Tu en as ${number(jokers)}. Le prochain arrive au ${ordinal(n + 15)} jour.`,
  };
}

/** Ce que l'on gagne à garder son compte au 3e jour (D1). */
export function keepGains(capsules: boolean): StreakGain[] {
  const joker: StreakGain = {
    kind: 'joker',
    title: 'Un joker, pour le jour où tu oublies',
    detail: null,
  };
  return capsules ? [{ kind: 'capsule', title: FIRST_CAPSULE, detail: null }, joker] : [joker];
}

/**
 * Le message court après une publication (§4.2), quand c'est elle qui a fait la journée :
 * « 5 jours de série : “Le Bento du Nouvel An” compte pour aujourd'hui. » `null` sinon.
 */
export function publishToast(reply: StreakReply, edition: string | null): string | null {
  if (!reply.open || !reply.member || reply.streak === 0 || !playedToday(reply)) return null;
  if (edition && reply.last?.source === 'edition') {
    return `${streakTitle(reply.streak)} : « ${edition} » compte pour aujourd’hui.`;
  }
  // Le quiz fini avant d'avoir un pseudo vient de devenir le premier jour (D6).
  if (!edition && reply.last?.source === 'quiz' && reply.best === 1) {
    return 'Ton quiz d’aujourd’hui est la première bouchée de ta série.';
  }
  return null;
}

/** Les capsules que la série vient de donner, la plus récente d'abord. Au 7e jour, c'est celle du succès (R10). */
export function streakCapsules<
  C extends { origin: string; achievementKey: string | null; grantedAt: string },
>(capsules: readonly C[], now: number): C[] {
  return capsules
    .filter(
      (c) =>
        (c.origin === 'streak' || c.achievementKey?.startsWith('streak_')) &&
        now - Date.parse(c.grantedAt) < 86_400_000,
    )
    .sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));
}

// ─── « Ton joker a servi hier » (§4.3) ─────────────────────────────────────

/**
 * Le lendemain d'un oubli, dit une fois : `day` sert à ne pas le redire. Une fois
 * rejoué, la nouvelle est passée.
 */
export function jokerNotice(s: Streak): { day: string; title: string; message: string } | null {
  const used = s.spent.filter((d) => s.lastDay === null || d > s.lastDay);
  const last = used.at(-1);
  if (!last) return null;
  const left =
    s.jokers > 0
      ? `Il t’en reste ${number(s.jokers)}.`
      : `Prochain joker au ${ordinal(nextFifteen(s.streak))} jour.`;
  return {
    day: last,
    title:
      used.length > 1
        ? `${capital(number(used.length))} jokers ont servi`
        : last === dayBefore(s.today)
          ? 'Ton joker a servi hier'
          : 'Ton joker a servi',
    message: `Tu n’as pas joué, et ta série est restée à ${plural(s.streak, 'jour').replace(' ', '\u00a0')}. ${left}`,
  };
}

// ─── « Ma série » (§4.4) ───────────────────────────────────────────────────

export type StreakAhead = { kind: StreakGain['kind']; title: string; when: string };

const nextFifteen = (n: number) => n - (n % 15) + 15;

/** Les prochaines récompenses, la plus proche d'abord. */
export function streakAhead(s: Streak, { capsules, achievements }: StreakGifts): StreakAhead[] {
  if (s.waiting) return [];
  const n = s.streak;
  const rows: { kind: StreakGain['kind']; title: string; at: number }[] = [];
  const firstGift = !s.rewarded;
  if (capsules) {
    rows.push({
      kind: 'capsule',
      title: firstGift ? FIRST_CAPSULE : 'Une capsule',
      at: firstGift ? 3 : n - (n % BOX) + BOX,
    });
  }
  if (s.jokers < 3)
    rows.push({ kind: 'joker', title: 'Un joker', at: firstGift ? 3 : nextFifteen(n) });
  const next = STREAK_ACHIEVEMENTS.find((a) => a.at > s.best);
  const achievement = next ? achievements?.(next.key) : null;
  if (next && achievement)
    rows.push({ kind: 'achievement', title: achievement.title, at: next.at });
  // Aujourd'hui compte encore, s'il reste à jouer.
  const toCome = playedToday(s) ? 0 : 1;
  return rows
    .sort((a, b) => a.at - b.at)
    .map(({ kind, title, at }) => ({ kind, title, when: inDays(at - n - toCome) }));
}

function inDays(n: number): string {
  if (n <= 0) return 'aujourd’hui';
  return n === 1 ? 'demain' : `dans ${n} jours`;
}

const dayBefore = (date: string): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** Un mois tel que `my_streak_month` le rend. */
export type StreakMonth = {
  /** Le premier du mois. */
  month: string;
  /** Le premier jour joué : rien à voir avant. */
  since: string | null;
  played: string[];
  jokers: string[];
  protected: string[];
};

export function parseStreakMonth(raw: unknown): StreakMonth | null {
  if (!isRow(raw) || raw.open !== true) return null;
  const month = day(raw.month);
  if (!month) return null;
  return {
    month,
    since: day(raw.since),
    played: days(raw.played),
    jokers: days(raw.jokers),
    protected: days(raw.protected),
  };
}

export type CalendarCell = {
  day: number;
  state: 'played' | 'joker' | 'protected' | 'none' | 'future';
  label: string;
};

export type StreakCalendar = {
  /** « Décembre », et l'année si ce n'est pas celle d'aujourd'hui. */
  title: string;
  /** « 14 jours joués ». */
  total: string;
  /** Les cases vides avant le premier, le lundi d'abord. */
  lead: number;
  cells: CalendarCell[];
  /** Le mois d'avant, d'après ; `null` : il n'y a rien à y voir. */
  previous: string | null;
  next: string | null;
};

const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
] as const;

const CELL_WORDS: Record<CalendarCell['state'], string> = {
  played: 'joué',
  joker: 'joker',
  protected: 'journée protégée',
  none: 'pas joué',
  future: 'à venir',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Le premier du mois, décalé de `months`. */
export function monthStart(date: string, months = 0): string {
  const [year = 2026, month = 1] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1 + months, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
}

export function streakCalendar(data: StreakMonth, today: string): StreakCalendar {
  const [year = 2026, month = 1] = data.month.split('-').map(Number);
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const name = MONTHS[month - 1] ?? '';
  const cells = Array.from({ length }, (_, index): CalendarCell => {
    const date = `${data.month.slice(0, 8)}${pad(index + 1)}`;
    const state = data.played.includes(date)
      ? 'played'
      : data.jokers.includes(date)
        ? 'joker'
        : date > today
          ? 'future'
          : data.protected.includes(date)
            ? 'protected'
            : 'none';
    const label = `${index === 0 ? '1er' : index + 1} ${name.toLowerCase()}, ${CELL_WORDS[state]}`;
    return { day: index + 1, state, label };
  });
  const played = data.played.length;
  return {
    title: today.startsWith(String(year)) ? name : `${name} ${year}`,
    total:
      played === 0 ? 'Aucun jour joué' : `${plural(played, 'jour')} joué${played > 1 ? 's' : ''}`,
    lead: (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7,
    cells,
    previous: data.since && data.since < data.month ? monthStart(data.month, -1) : null,
    next: data.month < monthStart(today) ? monthStart(data.month, 1) : null,
  };
}

/** Les règles, en trois phrases. */
export const STREAK_RULES = [
  {
    icon: 'check',
    lead: 'Un jour compte',
    text: 'quand tu finis un quiz, ou quand tu publies le bento de l’édition en cours.',
  },
  {
    icon: 'ticket',
    lead: 'Un joker garde ta série',
    text: 'quand tu sautes un jour. Tu en gagnes un tous les 15 jours, trois au plus.',
  },
  {
    icon: 'clock',
    lead: 'La journée va de minuit à minuit,',
    text: 'heure de Paris.',
  },
] as const;

// ─── Le profil (D8) ────────────────────────────────────────────────────────

export type AccountStreak = { streak: number; best: number };

/** La réponse de `account_streak` ; `null` : rien à montrer. */
export function parseAccountStreak(raw: unknown): AccountStreak | null {
  const row: unknown = Array.isArray(raw) ? raw[0] : raw;
  if (!isRow(row)) return null;
  const streak = count(row.streak);
  const best = count(row.best);
  return best >= 3 ? { streak, best } : null;
}

/** « 23 jours de série », « Son record : 31 jours ». Jamais « 0 jour de série ». */
export function profileStreak(
  { streak, best }: AccountStreak,
  mine: boolean,
): { title: string; detail: string | null } {
  const whose = mine ? 'Ton' : 'Son';
  if (streak === 0) return { title: `Record : ${plural(best, 'jour')} de série`, detail: null };
  return {
    title: streakTitle(streak),
    detail:
      streak >= best
        ? `C’est ${whose.toLowerCase()} record`
        : `${whose} record : ${plural(best, 'jour')}`,
  };
}

// ─── Les mots ──────────────────────────────────────────────────────────────

const NUMBERS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept'];
const number = (n: number) => NUMBERS[n] ?? String(n);
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`);
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
