import type { IconName } from '@/design/icons';

/**
 * Les quiz, chantiers 58 et 65 (`docs/UX-58-LES-QUIZ.md`,
 * `docs/UX-65-LES-ETAPES-DES-QUIZ.md`) : ce qui se décide sans réseau ni écran.
 * Pur, testé sous `node:test`.
 *
 * Les règles vivent dans la base (`20261220100000_les_etapes_des_quiz.sql`) : les
 * étapes sorties, celles qui arrivent, lesquelles sont finies, quel jour on joue.
 * Ce module en fait des cartes et des phrases.
 */

// ─── La page Quiz telle que la base la rend (`quiz_home`) ──────────────────

/** Le quiz du jour et où l'on en est. `run` est vide tant qu'on n'a pas commencé. */
export type QuizDaily = {
  /** Le jour du quiz, `2026-12-16`, heure de Paris. */
  day: string;
  run: string | null;
  answered: number;
  total: number;
  finished: boolean;
  score: number | null;
};

export type QuizTagKind = 'shelf' | 'angle';

/** Un piment : 1 doux, 2 relevé, 3 épicé (D1). */
export type QuizHeat = 1 | 2 | 3;

export type QuizLevel = {
  level: QuizHeat;
  steps: number;
  done: number;
  /** Le meilleur score de chaque étape finie, dans l'ordre. */
  best: { score: number; total: number }[];
  /** Les étapes commencées et pas finies, neuves ou rejouées. */
  started: { step: number; answered: number }[];
  /** Le nom de chaque étape, dans l'ordre ; `null` quand elle n'en a pas (65-D3). */
  names: (string | null)[];
  /** La prochaine, avec son jour (65-D4) ; `null` quand rien n'est programmé. */
  soon: { step: number; name: string | null; day: string } | null;
  /** L'étape à jouer vient de sortir (65-D14). */
  fresh: boolean;
};

export type QuizTag = {
  key: string;
  kind: QuizTagKind;
  label: string;
  /** La teinte d'un rayon ; vide pour un angle, en noir. */
  tint: QuizTint | null;
};

export type QuizTheme = QuizTag & {
  steps: number;
  done: number;
  lastAt: string | null;
  lastLevel: QuizHeat | null;
  levels: QuizLevel[];
  /** Une étape sortie depuis moins de sept jours, qu'on n'a pas commencée (65-D14). */
  fresh: boolean;
};

/** Le prochain thème, encore fermé, et le jour où il ouvre. */
export type QuizNext = QuizTag & { day: string | null };

export type QuizHome =
  | { open: false }
  | { open: true; daily: QuizDaily; themes: QuizTheme[]; next: QuizNext | null };

/** Les sept teintes du garde-manger, une par rayon. */
export const QUIZ_TINTS = ['yolk', 'ume', 'shiso', 'sakura', 'ramune', 'wasabi', 'thon'] as const;
export type QuizTint = (typeof QUIZ_TINTS)[number];

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const rowsOf = (value: unknown): Row[] => (Array.isArray(value) ? value.filter(isRow) : []);
const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
const heat = (value: unknown): QuizHeat | null =>
  value === 1 || value === 2 || value === 3 ? value : null;
/** Un jour écrit par la base, `2027-01-07`. */
const dayOf = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

function parseTag(row: Row): QuizTag | null {
  const key = text(row.key);
  const label = text(row.label);
  if (!key || !label) return null;
  const tint = QUIZ_TINTS.find((t) => t === row.tint) ?? null;
  return { key, label, kind: row.kind === 'shelf' ? 'shelf' : 'angle', tint };
}

function parseLevel(row: Row): QuizLevel | null {
  const level = heat(row.level);
  const steps = count(row.steps);
  // Un niveau sans huit questions n'a pas d'étape : il ne se montre pas (D4).
  if (!level || steps === 0) return null;
  return {
    level,
    steps,
    done: Math.min(count(row.done), steps),
    best: rowsOf(row.best).map((b) => ({ score: count(b.score), total: count(b.total) })),
    started: rowsOf(row.started).flatMap((s) => {
      const step = count(s.step);
      return step > 0 ? [{ step, answered: count(s.answered) }] : [];
    }),
    names: Array.isArray(row.names) ? row.names.map(text) : [],
    soon: parseSoon(row.soon, steps),
    fresh: row.fresh === true,
  };
}

/** Une étape annoncée suit celles qui sont sorties ; sinon, elle ne s'annonce pas. */
function parseSoon(raw: unknown, steps: number): QuizLevel['soon'] {
  if (!isRow(raw)) return null;
  const day = dayOf(raw.day);
  const step = count(raw.step);
  return day && step > steps ? { step, name: text(raw.name), day } : null;
}

function parseTheme(row: Row): QuizTheme | null {
  const tag = parseTag(row);
  const levels = rowsOf(row.levels).flatMap((l) => parseLevel(l) ?? []);
  if (!tag || levels.length === 0) return null;
  return {
    ...tag,
    levels,
    steps: levels.reduce((sum, l) => sum + l.steps, 0),
    done: levels.reduce((sum, l) => sum + l.done, 0),
    lastAt: text(row.last_at),
    lastLevel: heat(row.last_level),
    fresh: row.fresh === true,
  };
}

function parseNext(row: Row): QuizNext | null {
  const tag = parseTag(row);
  return tag && { ...tag, day: dayOf(row.day) };
}

/**
 * La réponse de `quiz_home`, contrôlée : un thème ou un niveau illisible manque, il
 * ne casse pas la page. `null` quand la réponse n'est pas celle qu'on attend : une
 * panne, qui se dit comme telle.
 */
export function parseQuizHome(raw: unknown): QuizHome | null {
  if (!isRow(raw)) return null;
  if (raw.open === false) return { open: false };
  const daily = isRow(raw.daily) ? raw.daily : null;
  const day = dayOf(daily?.day);
  if (raw.open !== true || !daily || !day) return null;
  const finished = daily.finished === true;
  return {
    open: true,
    daily: {
      day,
      run: text(daily.run),
      answered: count(daily.answered),
      total: count(daily.total) || QUIZ_LENGTH,
      finished,
      score: finished ? count(daily.score) : null,
    },
    themes: rowsOf(raw.themes).flatMap((t) => parseTheme(t) ?? []),
    next: isRow(raw.next) ? parseNext(raw.next) : null,
  };
}

/** Huit questions, une partie de deux minutes. */
export const QUIZ_LENGTH = 8;

// ─── Le quiz du jour ───────────────────────────────────────────────────────

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/**
 * « Mercredi 16 décembre », « Vendredi 1er janvier ». Le jour vient de la base,
 * à l'heure de Paris : il se lit tel quel, sans l'heure du téléphone, qui
 * l'aurait décalé d'un jour ailleurs.
 */
export function quizDayTitle(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? '';
  return `${weekday} ${quizMonthDay(day)}`.trim();
}

/** « 16 décembre », « 1er janvier » : le jour sans son nom, pour le message partagé. */
export function quizMonthDay(day: string): string {
  const [, month = 1, date = 1] = day.split('-').map(Number);
  return `${date === 1 ? '1er' : date} ${MONTHS[month - 1] ?? ''}`.trim();
}

const lower = (words: string) => `${words.charAt(0).toLowerCase()}${words.slice(1)}`;

/** « le jeudi 7 janvier », au milieu d'une phrase : le mois ne passe pas seul à la ligne. */
export const onQuizDay = (day: string): string =>
  `le ${lower(quizDayTitle(day)).replace(/ (\S+)$/, '\u00a0$1')}`;

export type DailyCard =
  | { state: 'new'; message: string; action: string }
  | { state: 'started'; message: string; action: string; answered: number; total: number }
  | { state: 'done'; result: string; message: string };

/** La carte du quiz du jour : « Jouer », « Reprendre », ou « Fini : 7 sur 8 » (D9, D13). */
export function dailyCard(daily: QuizDaily): DailyCard {
  if (daily.finished) {
    return {
      state: 'done',
      result: `Fini : ${daily.score ?? 0} sur ${daily.total}`,
      message: 'Le prochain arrive à minuit.',
    };
  }
  if (daily.run) {
    return {
      state: 'started',
      message: resumeMessage(daily.answered, daily.total),
      action: 'Reprendre',
      answered: Math.min(daily.answered, daily.total),
      total: daily.total,
    };
  }
  return {
    state: 'new',
    message: `${daily.total} questions, 2 minutes. Les mêmes pour tout le monde.`,
    action: 'Jouer',
  };
}

/**
 * Où l'on en est, en une phrase. Toutes les réponses données sans avoir fini, il
 * reste les ratées à rattraper (R5).
 */
function resumeMessage(answered: number, total: number): string {
  if (answered >= total) return 'Plus que tes ratées à rattraper. Tes réponses sont gardées.';
  return `Tu en es à la question ${answered + 1}. Tes réponses sont gardées.`;
}

// ─── Les thèmes ────────────────────────────────────────────────────────────

/** L'icône d'un thème : les sept rayons, puis les angles. Une clé neuve prend l'ampoule. */
const THEME_ICONS: Record<string, IconName> = {
  jeux_video: 'game-controller',
  cinema: 'film-slate',
  series_tele: 'television-simple',
  manga_anime: 'sword',
  musique: 'music-notes',
  livres_bd: 'book-open',
  internet: 'globe',
  emojis: 'smiley-wink',
  resume: 'chat-circle',
  qui_a_dit: 'quotes',
  annees_80_90: 'cassette-tape',
  frissons: 'ghost',
  voix_francaises: 'microphone',
  cosplay: 'mask-happy',
};

export function quizThemeIcon(key: string): IconName {
  return THEME_ICONS[key] ?? 'lightbulb';
}

/**
 * Les sept rayons, dans l'ordre de la réserve : ceux de la carte du quiz du jour, et
 * l'étiquette de chaque question.
 */
export const QUIZ_SHELVES: readonly { key: string; label: string; tint: QuizTint }[] = [
  { key: 'jeux_video', label: 'Jeux vidéo', tint: 'yolk' },
  { key: 'cinema', label: 'Cinéma', tint: 'ume' },
  { key: 'series_tele', label: 'Séries et télé', tint: 'shiso' },
  { key: 'manga_anime', label: 'Manga et animé', tint: 'sakura' },
  { key: 'musique', label: 'Musique', tint: 'ramune' },
  { key: 'livres_bd', label: 'Livres et BD', tint: 'wasabi' },
  { key: 'internet', label: 'Internet', tint: 'thon' },
];

/** Le rayon d'une question ; un rayon que cette version ne connaît pas reste en noir. */
export function quizShelf(key: string | null): { label: string; tint: QuizTint | null } {
  return QUIZ_SHELVES.find((s) => s.key === key) ?? { label: 'Quiz', tint: null };
}

/**
 * Celui qu'on a joué en dernier d'abord, les autres dans l'ordre de l'équipe. Un
 * seul remonte : toute la grille qui se rangerait à chaque partie perdrait ses
 * repères.
 */
export function homeThemes(themes: readonly QuizTheme[]): QuizTheme[] {
  const last = themes.reduce<QuizTheme | null>(
    (best, t) => (t.lastAt && (!best?.lastAt || t.lastAt > best.lastAt) ? t : best),
    null,
  );
  return last ? [last, ...themes.filter((t) => t !== last)] : [...themes];
}

const steps = (n: number) => `${n} étape${n > 1 ? 's' : ''}`;

/** « 16 étapes », puis « 1 étape finie sur 16 », « 4 étapes finies sur 24 ». */
export function themeProgress({ done, steps: total }: Pick<QuizTheme, 'done' | 'steps'>): string {
  if (done === 0) return steps(total);
  return `${steps(done)} ${done > 1 ? 'finies' : 'finie'} sur ${total}`;
}

/** Sous le prochain thème : son jour, s'il en a un (65). */
export function nextThemeMessage({ day }: Pick<QuizNext, 'day'>): string {
  return day ? `Ouvre ${onQuizDay(day)}.` : 'Le prochain thème ouvre bientôt.';
}

// ─── Un thème ──────────────────────────────────────────────────────────────

export const HEAT_LABELS: Record<QuizHeat, string> = { 1: 'Doux', 2: 'Relevé', 3: 'Épicé' };

/** Sous un piment : « 4 étapes » tant qu'on n'y a rien fini, puis « 3 sur 10 ». */
export function levelProgress({ done, steps: total }: Pick<QuizLevel, 'done' | 'steps'>): string {
  return done === 0 ? steps(total) : `${done} sur ${total}`;
}

/** Ce que dit un piment au lecteur d'écran : « Relevé, 1 étape finie sur 10 ». */
export function levelLabel(level: QuizLevel): string {
  return `${HEAT_LABELS[level.level]}, ${themeProgress(level)}`;
}

/**
 * Le piment à montrer en entrant dans un thème (§4) : celui qu'on y a choisi la
 * dernière fois, sinon celui qu'on y a joué, sinon le dernier choisi ailleurs,
 * sinon le plus doux. Un piment que le thème n'a plus ne compte pas.
 */
export function openingLevel(
  theme: Pick<QuizTheme, 'levels' | 'lastLevel'>,
  chosenHere: QuizHeat | undefined,
  chosenLast: QuizHeat | undefined,
): QuizLevel | null {
  for (const wanted of [chosenHere, theme.lastLevel, chosenLast]) {
    const level = theme.levels.find((l) => l.level === wanted);
    if (level) return level;
  }
  return theme.levels[0] ?? null;
}

export type QuizStep = {
  step: number;
  /** Le nom donné par l'équipe, qui prend la place d'« Étape 4 » (65-D3). */
  name: string | null;
  /** Le score, ce qui reste, ou le jour où elle arrive. */
  detail: string;
  /** Finie, à jouer, encore fermée, ou pas encore sortie. */
  state: 'done' | 'open' | 'locked' | 'soon';
  /** « Jouer », « Reprendre », « Rejouer » ; rien sur une étape fermée. */
  action: string | null;
};

/**
 * Le chemin d'un niveau : les étapes finies avec leur meilleur score, celle qui
 * s'ouvre, les fermées, et au bout la prochaine, avec son jour (65-D4). Elles
 * s'ouvrent dans l'ordre, et finir suffit (D5).
 */
export function quizSteps({
  level,
  steps: total,
  done,
  best,
  started,
  names,
  soon,
}: QuizLevel): QuizStep[] {
  const path = Array.from({ length: total }, (_, index): QuizStep => {
    const step = index + 1;
    const name = names[index] ?? null;
    if (step > done + 1) {
      return { step, name, detail: `Après l’étape ${step - 1}`, state: 'locked', action: null };
    }
    const open = started.find((s) => s.step === step);
    const resume = open ? resumeDetail(open.answered) : null;
    if (step <= done) {
      const top = best[index];
      const score = top ? `${top.score} sur ${top.total}` : 'Finie';
      return {
        step,
        name,
        detail: resume ?? score,
        state: 'done',
        action: resume ? 'Reprendre' : 'Rejouer',
      };
    }
    const fresh =
      level === 3 && step === 1
        ? `${QUIZ_LENGTH} questions, pour qui connaît par cœur`
        : `${QUIZ_LENGTH} questions`;
    return {
      step,
      name,
      detail: resume ?? fresh,
      state: 'open',
      action: resume ? 'Reprendre' : 'Jouer',
    };
  });
  if (!soon) return path;
  const { step, name, day } = soon;
  return [...path, { step, name, detail: quizDayTitle(day), state: 'soon', action: null }];
}

function resumeDetail(answered: number): string {
  return answered >= QUIZ_LENGTH
    ? 'Tes ratées à rattraper'
    : `Tu en es à la question ${answered + 1}`;
}

/** Ses deux lignes : « Étape 4 », « 8 questions », ou son nom, et « Étape 4, 8 questions ». */
export function stepLines({ step, name, detail }: QuizStep): { title: string; detail: string } {
  if (!name) return { title: `Étape ${step}`, detail };
  return { title: name, detail: `Étape ${step}, ${lower(detail)}` };
}

/**
 * Une étape lue d'un trait : « Étape 2, finie, 7 sur 8 », « Étape 5, fermée, après
 * l'étape 4 », « Étape 6, arrive le jeudi 4 février ».
 */
export function stepLabel({ step, name, detail, state }: QuizStep): string {
  const title = name ? `${name}, étape ${step}` : `Étape ${step}`;
  if (state === 'locked') return `${title}, fermée, ${lower(detail)}`;
  if (state === 'soon') return `${title}, arrive le ${lower(detail)}`;
  return state === 'done' ? `${title}, finie, ${detail}` : `${title}, ${detail}`;
}
