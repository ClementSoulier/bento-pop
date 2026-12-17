/**
 * Le quiz du jour et les thèmes, vus du back-office : les mots et les règles
 * pures. Chantier 58, §6 de `docs/UX-58-LES-QUIZ.md`. La base compose, compte les
 * étapes et revérifie tout (`20261218100000_les_quiz.sql`).
 */
import type {
  QuizDayChoicesJson,
  QuizDayJson,
  QuizLevelGapJson,
  QuizThemeJson,
} from '@bento-pop/supabase-mobile/types';

export type { QuizDayJson, QuizLevelGapJson, QuizThemeJson };
export type QuizDayQuestion = QuizDayJson['questions'][number];
export type QuizDayChoices = QuizDayChoicesJson;
export type QuizDayChoice = QuizDayChoicesJson['questions'][number];

/** Un niveau a une étape par huit questions, et un thème s'ouvre à trois étapes (D6). */
export const STEP_SIZE = 8;
export const MIN_STEPS = 3;

// ─── Les jours ───────────────────────────────────────────────────────────

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** `null` si ce n'est pas un jour : l'adresse peut contenir n'importe quoi. */
function dateOf(day: string): Date | null {
  if (!DAY.test(day)) return null;
  // Midi en temps universel : le même jour partout, heure d'été comprise.
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && dateOf(value) !== null;

function written(day: string, options: Intl.DateTimeFormatOptions): string {
  const text = dateOf(day)?.toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options });
  // « 1er janvier » : le français n'écrit en lettres que le premier du mois.
  return text?.replace(/\b1(?= |$)/, '1er') ?? day;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** « Mercredi 16 ». */
export const dayName = (day: string): string =>
  capital(written(day, { weekday: 'long', day: 'numeric' }));

/** « Mercredi 16 décembre ». */
export const dayTitle = (day: string): string =>
  capital(written(day, { weekday: 'long', day: 'numeric', month: 'long' }));

/** « 3 décembre », avec l'année si ce n'est pas celle de `from`. */
export const dayDate = (day: string, from: string): string =>
  written(day, {
    day: 'numeric',
    month: 'long',
    ...(day.slice(0, 4) !== from.slice(0, 4) && { year: 'numeric' }),
  });

/** Où en est le quiz d'aujourd'hui. */
export function playedSentence({
  started,
  finished,
  average,
}: Pick<QuizDayJson, 'started' | 'finished' | 'average'>): string {
  if (started === 0) return 'En cours : personne ne l’a encore commencé.';
  const others = started - finished;
  if (finished === 0 || average === null) {
    return `En cours : ${others > 1 ? `${others} membres l’ont commencé` : 'un membre l’a commencé'}, personne ne l’a encore fini.`;
  }
  const done =
    finished > 1 ? `${finished.toLocaleString('fr-FR')} membres l’ont fini` : 'un membre l’a fini';
  return `En cours : ${done}, ${average.toLocaleString('fr-FR')} sur 8${finished > 1 ? ' en moyenne' : ''}.`;
}

/**
 * Ce qu'il faut savoir avant de choisir une question pour ce jour-là : la
 * composition automatique ne l'aurait pas prise.
 */
export function choiceWarnings(choice: QuizDayChoice, day: string): string[] {
  const warnings: string[] = [];
  if (choice.recent) {
    if (choice.next_day) warnings.push(`Déjà prévue le ${dayDate(choice.next_day, day)}`);
    else if (choice.last_day) warnings.push(`Sortie le ${dayDate(choice.last_day, day)}`);
  }
  if (choice.twin) warnings.push('Même œuvre ou même réponse qu’une autre de ce quiz');
  return warnings;
}

/** Les huit questions, l'une remplacée à sa place. */
export const replaceIn = (ids: readonly string[], out: string, by: string): string[] =>
  ids.map((id) => (id === out ? by : id));

// ─── Les thèmes ──────────────────────────────────────────────────────────

/** La liste, un thème déplacé d'un rang. La même au bout de la liste. */
export function moveTheme(keys: readonly string[], key: string, by: -1 | 1): string[] {
  const next = [...keys];
  const from = next.indexOf(key);
  const to = from + by;
  if (from < 0 || to < 0 || to >= next.length) return next;
  next.splice(from, 1);
  next.splice(to, 0, key);
  return next;
}

// ─── Le vrai niveau ──────────────────────────────────────────────────────

/** « 12 sur 40 trouvent du premier coup ». */
export const gapSentence = ({ asked, got_right }: QuizLevelGapJson): string =>
  `${got_right.toLocaleString('fr-FR')} sur ${asked.toLocaleString('fr-FR')} ${got_right > 1 ? 'trouvent' : 'trouve'} du premier coup`;
