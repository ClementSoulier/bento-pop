/**
 * Les œuvres qui ont leur quiz, vues du back-office : les mots et les règles pures.
 * Chantier 60, §7 de `docs/UX-60-LE-QUIZ-D-UNE-OEUVRE.md`. La base compose les
 * étapes, les répare et revérifie tout (`20261223100000_le_quiz_d_une_oeuvre.sql`).
 */
import type {
  QuizWorkItemJson,
  QuizWorkJson,
  QuizWorksJson,
} from '@bento-pop/supabase-mobile/types';
import { plural } from './collection';
import type { QuizWork } from './quiz';
import { STEP_SIZE, playersText } from './quiz-steps';

export type { QuizWorkItemJson, QuizWorkJson, QuizWorksJson };
export type QuizWorkRow = QuizWorksJson['works'][number];
export type QuizWorkStep = QuizWorkJson['steps'][number];

export const WORK_NAME_MAX = 40;
export const WORK_ITEMS_MAX = 60;

/** « chez 12 membres », ou « dans aucun bento ». */
export const membersText = (members: number): string =>
  members > 0 ? `chez ${plural(members, 'membre', 'membres')}` : 'dans aucun bento';

// ─── La liste ────────────────────────────────────────────────────────────

/** Où en est une œuvre dans l'app. */
export function workState(work: Pick<QuizWorkRow, 'hidden_at' | 'steps'>): {
  badge: string;
  label: string;
} {
  if (work.hidden_at) return { badge: 'admin-badge-muted', label: 'Masquée' };
  if (work.steps === 0) return { badge: 'admin-badge-warn', label: 'Trop courte' };
  return { badge: 'admin-badge-success', label: 'Dans l’app' };
}

/** Ce qu'il manque à une œuvre sans étape ; `null` quand elle en a une. */
export function workShort(work: Pick<QuizWorkRow, 'questions' | 'steps'>): string | null {
  if (work.steps > 0) return null;
  const missing = STEP_SIZE - work.questions;
  // Huit questions et toujours aucune étape : elle est masquée, rien ne se compose.
  if (missing <= 0) return 'De quoi faire une étape';
  return missing > 1 ? `Il manque ${missing} questions` : 'Il manque une question';
}

/** « 33 œuvres dans l’app, 57 étapes. » */
export function worksSummary(works: readonly QuizWorkRow[]): string {
  const shown = works.filter((w) => !w.hidden_at && w.steps > 0);
  if (shown.length === 0) return 'Aucune œuvre à jouer pour l’instant.';
  const steps = shown.reduce((sum, w) => sum + w.steps, 0);
  const waiting = works.length - shown.length;
  return `${plural(shown.length, 'œuvre', 'œuvres')} à jouer, ${plural(steps, 'étape', 'étapes')}${
    waiting > 0 ? `, et ${plural(waiting, 'autre qui attend', 'autres qui attendent')}` : ''
  }.`;
}

/** Les joueurs d'une œuvre ou d'une étape ; rien tant qu'elle ne se joue pas. */
export const workPlayers = (work: QuizWorkRow): string | null =>
  work.steps === 0 && !work.played ? null : playersText(work);

/** Les fiches presque prêtes : celles qui ont déjà de quoi, puis les autres. */
export function splitAlmost(almost: readonly QuizWorkItemJson[]): {
  ready: QuizWorkItemJson[];
  short: QuizWorkItemJson[];
} {
  return {
    ready: almost.filter((i) => i.questions >= STEP_SIZE),
    short: almost.filter((i) => i.questions < STEP_SIZE),
  };
}

// ─── Une œuvre ───────────────────────────────────────────────────────────

/** Une fiche rangée, telle que le formulaire la montre. Ajoutée à l'instant, ses nombres manquent. */
export type WorkItem = {
  id: string;
  title: string;
  detail: string;
  image: string | null;
  validated: boolean;
  questions: number | null;
  members: number | null;
};

const isYear = (text: string, year: number | null) => year !== null && text === String(year);

/** « Série · Vince Gilligan · 2008 », sans répéter une année déjà en sous-titre. */
export function itemOf(item: QuizWorkItemJson, types: ReadonlyMap<string, string>): WorkItem {
  const year = item.year && !isYear(item.subtitle ?? '', item.year) ? String(item.year) : null;
  return {
    id: item.id,
    title: item.title,
    detail: [item.type && types.get(item.type), item.subtitle, year].filter(Boolean).join(' · '),
    image: item.image,
    validated: item.status === 'validated',
    questions: item.questions,
    members: item.members,
  };
}

/** Une fiche trouvée au catalogue, pas encore enregistrée. */
export const itemFound = (work: QuizWork): WorkItem => ({
  id: work.id,
  title: work.title,
  detail: work.detail,
  image: null,
  validated: work.status === 'validated',
  questions: null,
  members: null,
});

/** « 12 questions · chez 3 membres ». */
export const itemFigures = ({ questions, members }: WorkItem): string =>
  questions === null || members === null
    ? 'Ses questions se comptent à l’enregistrement'
    : `${plural(questions, 'question prête', 'questions prêtes')} · ${membersText(members)}`;

export type WorkForm = { name: string; items: readonly string[]; cover: string | null };

/** L'image choisie, ou la première fiche : ce que la base fait d'une image vide. */
export const coverOf = ({ items, cover }: Pick<WorkForm, 'items' | 'cover'>): string | null =>
  cover !== null && items.includes(cover) ? cover : (items[0] ?? null);

/** Ce qui empêche d'enregistrer ; `null` si tout va. */
export function workProblem({ name, items }: WorkForm): string | null {
  const length = name.trim().length;
  if (length === 0) return 'Donne un nom à l’œuvre.';
  if (length > WORK_NAME_MAX) return `Le nom tient en ${WORK_NAME_MAX} signes.`;
  if (items.length === 0) return 'Choisis au moins une fiche du catalogue.';
  return null;
}

/** Ce que l'enregistrement va faire aux étapes, quand les fiches changent. */
export function recomposeWarning(
  before: readonly string[],
  after: readonly string[],
  steps: readonly Pick<QuizWorkStep, 'step' | 'played'>[],
): string | null {
  const same = before.length === after.length && before.every((id) => after.includes(id));
  if (same || steps.length === 0) return null;
  const kept = Math.max(0, ...steps.filter((s) => s.played).map((s) => s.step));
  if (kept >= steps.length) return 'Ses étapes sont déjà jouées : elles ne bougent pas.';
  if (kept === 0) return 'Personne ne l’a jouée : ses étapes se referont avec ces fiches.';
  return kept === 1
    ? 'L’étape 1 est déjà jouée, elle ne bouge pas. Les suivantes se referont avec ces fiches.'
    : `Les étapes 1 à ${kept} sont déjà jouées, elles ne bougent pas. Les suivantes se referont avec ces fiches.`;
}

/** « 3 étapes, 27 questions, 3 encore libres. » */
export function workSummary(work: QuizWorkJson): string {
  const steps =
    work.steps.length > 0 ? plural(work.steps.length, 'étape', 'étapes') : 'Aucune étape';
  return `${steps}, ${plural(work.questions, 'question prête', 'questions prêtes')}.`;
}
