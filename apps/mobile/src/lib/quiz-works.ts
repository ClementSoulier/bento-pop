import { QUIZ_LENGTH, quizSteps, themeProgress, type QuizLevel, type QuizStep } from './quiz';

/**
 * Le quiz d'une œuvre et celui d'un bento, chantier 60
 * (`docs/UX-60-LE-QUIZ-D-UNE-OEUVRE.md`) : ce qui se décide sans réseau ni écran.
 * Pur, testé sous `node:test`.
 *
 * Les règles vivent dans la base (`20261221100000_le_quiz_d_une_oeuvre.sql`) : les
 * fiches réunies sous une œuvre, ses étapes, les bentos qui ont de quoi faire un quiz.
 */

export type QuizWork = {
  id: string;
  name: string;
  /** La clé de son rayon, pour sa couleur ; `null` sur une œuvre sans rayon connu. */
  shelf: string | null;
  image: string | null;
  /** Ses fiches du catalogue : toucher l'une d'elles dans un bento mène à ce quiz. */
  items: string[];
  /** Combien de membres l'ont dans un bento publié. */
  members: number;
  /** Dans un de ses bentos à soi, publié ou non. */
  mine: boolean;
  steps: number;
  done: number;
  best: { score: number; total: number }[];
  started: { step: number; answered: number }[];
  lastAt: string | null;
};

/** Huit questions sur les cases d'un bento. `answered` : où l'on en est, `null` sans partie. */
export type QuizBento = { bento: string; works: number; total: number; answered: number | null };

export type QuizWorks =
  | { open: false }
  | { open: true; works: QuizWork[]; bento: QuizBento | null };

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const rowsOf = (value: unknown): Row[] => (Array.isArray(value) ? value.filter(isRow) : []);
const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;

function parseWork(row: Row): QuizWork | null {
  const id = text(row.id);
  const name = text(row.name);
  const steps = count(row.steps);
  if (!id || !name || steps === 0) return null;
  return {
    id,
    name,
    steps,
    shelf: text(row.shelf),
    image: text(row.image),
    items: Array.isArray(row.items) ? row.items.flatMap((i) => text(i) ?? []) : [],
    members: count(row.members),
    mine: row.mine === true,
    done: Math.min(count(row.done), steps),
    best: rowsOf(row.best).map((b) => ({ score: count(b.score), total: count(b.total) })),
    started: rowsOf(row.started).flatMap((s) => {
      const step = count(s.step);
      return step > 0 ? [{ step, answered: count(s.answered) }] : [];
    }),
    lastAt: text(row.last_at),
  };
}

export function parseQuizBento(raw: unknown): QuizBento | null {
  if (!isRow(raw)) return null;
  const bento = text(raw.bento);
  const works = count(raw.works);
  if (!bento || works === 0) return null;
  return {
    bento,
    works,
    total: count(raw.total) || QUIZ_LENGTH,
    answered: typeof raw.answered === 'number' ? count(raw.answered) : null,
  };
}

/**
 * La réponse de `quiz_works_home`, contrôlée : une œuvre illisible manque, elle ne
 * casse pas la page. `null` quand la réponse n'est pas celle qu'on attend.
 */
export function parseQuizWorks(raw: unknown): QuizWorks | null {
  if (!isRow(raw)) return null;
  if (raw.open === false) return { open: false };
  if (raw.open !== true || !Array.isArray(raw.works)) return null;
  return {
    open: true,
    works: rowsOf(raw.works).flatMap((w) => parseWork(w) ?? []),
    bento: parseQuizBento(raw.bento),
  };
}

// ─── Ce que l'onglet en montre ─────────────────────────────────────────────

/** Les siennes, au plus. Un bento principal et quelques éditions n'en font guère plus. */
const MINE_SHOWN = 12;
/** Sans œuvre à soi : les plus mises dans les bentos. */
const OTHERS_SHOWN = 8;

/** Celle qu'on joue, puis celles à commencer, puis les finies ; la dernière jouée d'abord. */
function byInterest(works: readonly QuizWork[]): QuizWork[] {
  const rank = (w: QuizWork) => (w.done >= w.steps ? 2 : w.lastAt ? 0 : 1);
  // L'ordre de la base, les plus mises d'abord, départage : le tri le garde.
  return [...works].sort(
    (a, b) => rank(a) - rank(b) || (b.lastAt ?? '').localeCompare(a.lastAt ?? ''),
  );
}

export type QuizWorksShelf = {
  title: string;
  message: string;
  /** Le mélange de son bento, en tête. */
  bento: QuizBento | null;
  works: QuizWork[];
};

/**
 * La rangée de l'onglet Quiz (D4) : le mélange de son bento, puis ses œuvres à soi.
 * Avec moins de deux cartes à soi, la rangée se complète des œuvres les plus mises, et
 * ne s'appelle plus « Ton bento ». Rien quand aucune œuvre n'a de quiz.
 */
export function worksShelf(home: QuizWorks): QuizWorksShelf | null {
  if (!home.open || home.works.length === 0) return null;
  const mine = byInterest(home.works.filter((w) => w.mine));
  const { bento } = home;
  if (mine.length + (bento ? 1 : 0) >= 2) {
    return {
      title: 'Ton bento en quiz',
      message: 'Tu les as mis dans ton bento. Alors, tu connais ?',
      bento,
      works: mine.slice(0, MINE_SHOWN),
    };
  }
  const others = byInterest(home.works.filter((w) => !w.mine));
  return {
    title: 'Les œuvres',
    message: 'Un quiz par œuvre, étape par étape.',
    bento,
    works: [...mine, ...others].slice(0, OTHERS_SHOWN),
  };
}

/** La suivante, une étape finie et plus rien à ouvrir : une des siennes d'abord. */
export function nextWork(home: QuizWorks, done: string): QuizWork | null {
  if (!home.open) return null;
  const left = home.works.filter((w) => w.id !== done && w.done < w.steps);
  return byInterest(left.filter((w) => w.mine))[0] ?? byInterest(left)[0] ?? null;
}

/** L'œuvre d'une fiche, quand elle a un quiz. */
export function workOfItem(home: QuizWorks | null, item: string | undefined): QuizWork | null {
  if (!home?.open || !item) return null;
  return home.works.find((w) => w.items.includes(item)) ?? null;
}

// ─── La page de toutes les œuvres ──────────────────────────────────────────

/**
 * Les puces de « Toutes les œuvres » : les rayons qui en ont au moins une, dans l'ordre
 * de `shelves`. Aucune quand il n'y en a qu'un : il n'y aurait rien à choisir.
 */
export function shelfFilters<T extends { key: string }>(
  works: readonly QuizWork[],
  shelves: readonly T[],
): T[] {
  const present = shelves.filter((s) => works.some((w) => w.shelf === s.key));
  return present.length > 1 ? present : [];
}

// ─── Ce qui se dit ─────────────────────────────────────────────────────────

/** « 3 étapes », puis « 1 étape finie sur 3 ». */
export const workProgress = (work: Pick<QuizWork, 'done' | 'steps'>): string => themeProgress(work);

/** En tête de sa page : où l'on en est, et combien l'ont mise dans leur bento. */
export function workHeadline(work: QuizWork): string {
  const progress = workProgress(work);
  return work.members > 1 ? `${progress} · chez ${work.members} membres` : progress;
}

/** Son chemin : celui d'un niveau de thème, sans nom d'étape ni prochaine sortie. */
export function workSteps({ steps, done, best, started }: QuizWork): QuizStep[] {
  const level: QuizLevel = {
    level: 1,
    steps,
    done,
    best,
    started,
    names: [],
    soon: null,
    fresh: false,
  };
  return quizSteps(level);
}

/** Sous « Le quiz Breaking Bad », sur la fiche d'une case. */
export function workInvite(work: Pick<QuizWork, 'done' | 'steps'>): string {
  if (work.done > 0) return workProgress(work);
  return `${work.steps} étape${work.steps > 1 ? 's' : ''} de ${QUIZ_LENGTH} questions`;
}

/** « 8 questions, 5 œuvres », puis « Question 4 sur 8 », puis ses ratées. */
export function bentoInvite({ answered, total, works }: QuizBento): string {
  if (answered === null) return `${total} questions, ${works} œuvres`;
  return answered >= total ? 'Tes ratées à rattraper' : `Question ${answered + 1} sur ${total}`;
}

export type WorkEnd = {
  /** « Six du premier coup, deux rattrapées. L'étape 3 est ouverte. » */
  message: string;
  /** L'étape à enchaîner ; rien quand l'œuvre est finie. */
  next: number | null;
};

/**
 * La fin d'une étape d'une œuvre. L'avancée lue avant la partie ne la compte pas
 * encore, d'où `step`, qu'on vient de finir.
 */
export function workEnd(
  work: Pick<QuizWork, 'steps' | 'done' | 'best'> | undefined,
  step: number,
  score: number,
  line: string,
): WorkEnd {
  if (!work) return { message: line, next: null };
  const open = Math.max(work.done, step) + 1;
  const best = work.best[step - 1];
  if (best && best.score > score) {
    return {
      message: `${line} Ton meilleur score reste ${best.score} sur ${best.total}.`,
      next: open <= work.steps ? open : null,
    };
  }
  if (open > work.steps) {
    const all = work.steps > 1 ? 'Toutes ses étapes sont finies.' : 'C’était sa seule étape.';
    return { message: `${line} ${all}`, next: null };
  }
  const opened = step === open - 1 ? `L’étape ${open} est ouverte.` : `Tu en es à l’étape ${open}.`;
  return { message: `${line} ${opened}`, next: open };
}
