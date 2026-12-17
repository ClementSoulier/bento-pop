/**
 * Les étapes des thèmes, vues du back-office : les mots et les règles pures.
 * Chantier 65, §5 de `docs/UX-65-LES-ETAPES-DES-QUIZ.md`. La base numérote,
 * répare et revérifie tout (`20261220100000_les_etapes_des_quiz.sql`).
 */
import type {
  QuizBoardJson,
  QuizStepChoicesJson,
  QuizStepJson,
  QuizStepMove,
  QuizThemeJson,
} from '@bento-pop/supabase-mobile/types';
import { instantOfParisInput, parisDay, parisInputOf } from './codes';
import { plural } from './collection';
import { dayDate, dayTitle } from './quiz-days';

export type { QuizBoardJson, QuizStepJson, QuizStepMove, QuizThemeJson };
export type QuizBoardTheme = QuizBoardJson['themes'][number];
export type QuizRelease = QuizBoardJson['releases'][number];
export type QuizThemeStep = QuizThemeJson['levels'][number]['steps'][number];
export type QuizStepQuestion = QuizStepJson['questions'][number];
export type QuizStepChoice = QuizStepChoicesJson['questions'][number];

export const STEP_SIZE = 8;
/** Un thème s'ouvre avec trois étapes (58, D6). */
export const MIN_STEPS = 3;
export const STEP_NAME_MAX = 40;

const NUMBERS = ['Zéro', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit'];

// ─── Les dates, à l'heure de Paris ───────────────────────────────────────

/** « Jeudi 7 janvier ». */
export const releaseDay = (iso: string): string => dayTitle(parisDay(new Date(iso)));

/** « Jeudi 7 janvier, 18 h », « …, 18 h 30 ». */
export function releaseMoment(iso: string): string {
  const [hour = '', minute = ''] = parisInputOf(new Date(iso)).slice(11).split(':');
  return `${releaseDay(iso)}, ${Number(hour)} h${minute === '00' ? '' : ` ${minute}`}`;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Les deux champs d'un formulaire, « 2027-01-07 » et « 18:00 ». */
export type ReleaseFields = { day: string; time: string };

export function fieldsOf(iso: string): ReleaseFields {
  const value = parisInputOf(new Date(iso));
  return { day: value.slice(0, 10), time: value.slice(11) };
}

/** L'instant choisi ; `null` tant que les champs n'en disent pas un. */
export const instantOf = ({ day, time }: ReleaseFields): string | null =>
  instantOfParisInput(`${day}T${time}`)?.toISOString() ?? null;

const THURSDAY = 4;

/** Le prochain jeudi à 18 h après maintenant et après toutes ces sorties (D12). */
export function nextRelease(after: readonly string[], now: Date): ReleaseFields {
  const from = new Date(Math.max(now.getTime(), ...after.map((iso) => new Date(iso).getTime())));
  // Midi en temps universel : le même jour partout, heure d'été comprise.
  const day = new Date(`${parisDay(from)}T12:00:00Z`);
  const time = '18:00';
  for (;;) {
    const fields = { day: day.toISOString().slice(0, 10), time };
    const at = instantOf(fields);
    if (day.getUTCDay() === THURSDAY && at && new Date(at) > from) return fields;
    day.setUTCDate(day.getUTCDate() + 1);
  }
}

// ─── La liste des thèmes ─────────────────────────────────────────────────

/** « Ouvert », « Ouvre le 14 janvier », « Fermé ». */
export function themeState({ open, opens_at }: { open: boolean; opens_at: string | null }) {
  if (open) return { badge: 'admin-badge-success', label: 'Ouvert' };
  if (opens_at) {
    const day = parisDay(new Date(opens_at));
    return { badge: 'admin-badge-info', label: `Ouvre le ${dayDate(day, day)}` };
  }
  return { badge: 'admin-badge-muted', label: 'Fermé' };
}

/** « le jeudi 14 janvier, 18 h », au milieu d'une phrase. */
export const onMoment = (iso: string): string => `le ${lower(releaseMoment(iso))}`;

/** La prochaine sortie d'un thème, ou ce qui lui manque pour en avoir une. */
export function themeNext(theme: QuizBoardTheme): string {
  if (theme.next_at) return releaseDay(theme.next_at);
  if (theme.open) return 'Rien de prévu';
  if (theme.complete >= MIN_STEPS) return 'Prêt à ouvrir';
  if (theme.complete === 0) return 'Aucune étape prête';
  return `${plural(theme.complete, 'étape prête', 'étapes prêtes')}, il en faut ${MIN_STEPS}`;
}

/** « 9 étapes en ligne, 5 programmées, 1 brouillon. » */
export function themeSummary(theme: QuizThemeJson): string {
  const states = theme.levels.flatMap((l) => l.steps.map((s) => s.state));
  const count = (state: QuizThemeStep['state']) => states.filter((s) => s === state).length;
  const parts = [
    { n: count('online'), one: 'en ligne', many: 'en ligne' },
    { n: count('planned'), one: 'programmée', many: 'programmées' },
    { n: count('opening'), one: 'prête', many: 'prêtes' },
  ].filter((p) => p.n > 0);
  const [first, ...rest] = parts;
  const drafts = count('draft');
  const words = [
    ...(first
      ? [`${plural(first.n, 'étape', 'étapes')} ${first.n > 1 ? first.many : first.one}`]
      : []),
    ...rest.map((p) => `${p.n} ${p.n > 1 ? p.many : p.one}`),
    ...(drafts > 0 ? [plural(drafts, 'brouillon', 'brouillons')] : []),
  ];
  return words.length > 0 ? `${words.join(', ')}.` : 'Aucune étape pour l’instant.';
}

// ─── Ce qui arrive ───────────────────────────────────────────────────────

export type ReleaseWeek = {
  /** Le lundi de la semaine, pour la clé. */
  monday: string;
  /** « Jeudi 7 janvier », ou « Semaine du 8 février » quand rien ne sort. */
  title: string;
  releases: QuizRelease[];
};

function mondayOf(day: string): Date {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date;
}

/**
 * Semaine par semaine, de la première sortie à la dernière. Une semaine vide
 * garde sa place : c'est le trou qu'on cherche. Deux jours dans la même semaine
 * font deux colonnes.
 */
export function releaseWeeks(releases: readonly QuizRelease[]): ReleaseWeek[] {
  const days = [...new Set(releases.map((r) => parisDay(new Date(r.at))))].sort();
  const weeks: ReleaseWeek[] = [];
  let expected: Date | null = null;
  for (const day of days) {
    const monday = mondayOf(day);
    while (expected && expected < monday) {
      const empty = expected.toISOString().slice(0, 10);
      weeks.push({ monday: empty, title: `Semaine du ${dayDate(empty, day)}`, releases: [] });
      expected.setUTCDate(expected.getUTCDate() + 7);
    }
    weeks.push({
      monday: monday.toISOString().slice(0, 10),
      title: dayTitle(day),
      releases: releases.filter((r) => parisDay(new Date(r.at)) === day),
    });
    expected = new Date(monday);
    expected.setUTCDate(expected.getUTCDate() + 7);
  }
  return weeks;
}

/** Sous quatre semaines d'avance, il est temps de construire la suite (§5.1). */
const SHORT = 4;

export function aheadSentence(
  releases: readonly QuizRelease[],
  now: Date,
): { text: string; short: boolean } {
  const last = releases.at(-1);
  if (!last)
    return { text: 'Rien de programmé\u00a0: les joueurs ont tout devant eux.', short: true };
  // Les semaines entières : trois et demie ne font pas quatre.
  const weeks = Math.floor((new Date(last.at).getTime() - now.getTime()) / (7 * 86_400_000));
  const ahead = weeks < 1 ? 'Moins d’une semaine' : plural(weeks, 'semaine', 'semaines');
  return {
    text: `${ahead} d’avance, jusqu’au ${lower(releaseDay(last.at))}.`,
    short: weeks < SHORT,
  };
}

/** Le titre d'une sortie, « Cinéma, étape 4 », et sa ligne de détail. */
export function releaseText(r: QuizRelease): { title: string; detail: string | null } {
  if (r.id === null) {
    const steps = r.steps ?? 0;
    // Une étape d'ouverture redevenue brouillon ne repousse pas le thème : le dire.
    const short = steps < MIN_STEPS ? ', il en faudrait trois' : '';
    return {
      title: r.theme.label,
      detail: `Le thème ouvre, avec ${plural(steps, 'étape', 'étapes')}${short}`,
    };
  }
  return { title: `${r.theme.label}, étape ${r.step}`, detail: r.name };
}

// ─── Une étape dans la colonne de son niveau ─────────────────────────────

export const STEP_BADGES: Record<QuizThemeStep['state'], { badge: string; label: string }> = {
  online: { badge: 'admin-badge-success', label: 'En ligne' },
  planned: { badge: 'admin-badge-info', label: 'Programmée' },
  opening: { badge: 'admin-badge-info', label: 'Prête' },
  draft: { badge: 'admin-badge-muted', label: 'Brouillon' },
};

/** Son nom, sinon « Étape 4 », sinon « Sans nom ». */
export const stepTitle = ({ name, step }: { name: string | null; step: number | null }): string =>
  name ?? (step === null ? 'Sans nom' : `Étape ${step}`);

/** « 12 joueurs, 6,9 sur 8 ». */
export function playersText({
  played,
  players,
  average,
}: Pick<QuizThemeStep, 'played' | 'players' | 'average'>): string {
  if (players === 0 || average === null) {
    return played ? 'Commencée, pas encore finie' : 'Pas encore jouée';
  }
  return `${plural(players, 'joueur', 'joueurs')}, ${average.toLocaleString('fr-FR')} sur ${STEP_SIZE}`;
}

export function stepDetail(step: QuizThemeStep, opensAt: string | null): string {
  if (step.state === 'draft') {
    return step.ready >= STEP_SIZE
      ? 'Complète, sans date'
      : `${plural(step.ready, 'question', 'questions')} sur ${STEP_SIZE}`;
  }
  if (step.state === 'online') return playersText(step);
  if (step.state === 'opening') return 'Attend l’ouverture du thème';
  // Sortie d'avance : c'est la date du thème qui compte.
  if (step.released_at && opensAt && step.released_at <= opensAt) return 'À l’ouverture du thème';
  return step.released_at ? releaseMoment(step.released_at) : '';
}

/** Ce qui mérite un coup d'œil sur une étape datée. */
export function stepAlert(step: QuizThemeStep): { urgent: boolean; text: string } | null {
  if (step.state === 'draft') return null;
  const missing = STEP_SIZE - step.ready;
  if (missing > 0) {
    return {
      urgent: true,
      text: `${missing > 1 ? `Il manque ${missing} questions` : 'Il manque une question'}, aucune libre pour la remplacer`,
    };
  }
  return step.repaired_at ? { urgent: false, text: 'Une question remplacée toute seule' } : null;
}

/** « 3 questions libres. Cinq nouvelles feraient une étape de plus. » */
export function freeSentence(free: number): string {
  const head =
    free === 0 ? 'Aucune question libre' : plural(free, 'question libre', 'questions libres');
  if (free >= STEP_SIZE) {
    return `${head}, de quoi faire ${plural(Math.floor(free / STEP_SIZE), 'étape', 'étapes')} de plus.`;
  }
  const needed = STEP_SIZE - free;
  return `${head}. ${NUMBERS[needed]} ${needed > 1 ? 'nouvelles feraient' : 'nouvelle ferait'} une étape de plus.`;
}

// ─── Construire une étape ────────────────────────────────────────────────

export type ReleaseChoice = 'draft' | 'date' | 'now';

/** Ce qui est choisi pour une étape, tel que la base l'a. */
export function releaseChoice(step: Pick<QuizStepJson, 'released_at'>, now: Date): ReleaseChoice {
  if (!step.released_at) return 'draft';
  return new Date(step.released_at) > now ? 'date' : 'now';
}

/** Le numéro qu'une étape prendrait en sortant à cet instant. */
export const rankAt = (others: readonly string[], at: string): number =>
  others.filter((o) => new Date(o) <= new Date(at)).length + 1;

/** La liste, une question déplacée d'un rang. La même au bout de la liste. */
export function moveQuestion(ids: readonly string[], id: string, by: -1 | 1): string[] {
  const next = [...ids];
  const from = next.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= next.length) return next;
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** « l’étape 6 », « l’étape 2 d’Emojis », « le brouillon « Les méchants » ». */
function placeName(
  place: Pick<NonNullable<QuizStepChoice['place']>, 'theme' | 'step' | 'name' | 'state'>,
  theme: string,
): string {
  const where = place.theme === theme ? '' : ` de «\u00a0${place.theme}\u00a0»`;
  if (place.step !== null) return `l’étape ${place.step}${where}`;
  return place.name ? `le brouillon «\u00a0${place.name}\u00a0»${where}` : `un brouillon${where}`;
}

const EFFECTS = {
  swap: 'Les deux questions s’échangeront.',
  refill: 'Une autre prendra sa place là-bas.',
  undate: 'Aucune ne peut l’y remplacer\u00a0: cette étape redeviendra un brouillon.',
  leave: 'Elle le quittera.',
} as const;

/** Où est une question, et ce que la prendre change (D16). */
export function placeSentence(
  { place }: Pick<QuizStepChoice, 'place'>,
  theme: string,
): { tone: 'free' | 'taken' | 'costly' | 'closed'; text: string } {
  if (!place) return { tone: 'free', text: 'Libre' };
  const name = placeName(place, theme);
  if (!place.effect) return { tone: 'closed', text: `Déjà en ligne dans ${name}` };
  const when = place.at
    ? `, le ${dayDate(parisDay(new Date(place.at)), parisDay(new Date(place.at)))}`
    : '';
  return {
    // Vider une étape datée n'est pas un détail : on le voit avant de cliquer.
    tone: place.effect === 'undate' ? 'costly' : 'taken',
    text: `${place.state === 'draft' ? 'Dans' : 'Prévue dans'} ${name}${when}. ${EFFECTS[place.effect]}`,
  };
}

/** Ce qu'un changement a bougé ailleurs, une phrase par étape. */
export function movedSentences(moved: readonly QuizStepMove[], theme: string): string[] {
  const steps = new Map<string, QuizStepMove[]>();
  for (const m of moved) steps.set(m.id, [...(steps.get(m.id) ?? []), m]);
  return [...steps.values()].map((moves) => {
    const name = placeName({ ...moves[0]!, state: 'planned' }, theme);
    const start = name.charAt(0).toUpperCase() + name.slice(1);
    const empty = moves.filter((m) => m.question === null).length;
    if (moves.some((m) => m.undated)) {
      return `${start} est redevenue un brouillon\u00a0: il lui manque ${empty > 1 ? `${empty} questions` : 'une question'}.`;
    }
    if (empty > 0) return `${start} a ${empty > 1 ? `${empty} places vides` : 'une place vide'}.`;
    return `${start} a reçu ${moves.length > 1 ? `${moves.length} autres questions` : 'une autre question'}.`;
  });
}

/**
 * Peut-on revenir en arrière ? Oui si rien n'a bougé ailleurs, ou si les étapes
 * n'ont fait qu'échanger : les mêmes questions feront le chemin inverse.
 */
export const canUndo = (before: readonly string[], moved: readonly QuizStepMove[]): boolean =>
  moved.every((m) => m.question !== null && before.includes(m.question));
