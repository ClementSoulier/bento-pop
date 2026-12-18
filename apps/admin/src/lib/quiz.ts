/**
 * Les règles d'une question de quiz : ses plafonds, ses quatre réponses, ses
 * états, ses signalements, et la file de celles à trancher. Chantier 57, §3 et §4
 * de `docs/UX-57-RESERVE-DE-QUESTIONS.md` ; chantier 58, §6 de
 * `docs/UX-58-LES-QUIZ.md`. Les jours et les thèmes sont dans `quiz-days.ts`.
 *
 * Pur, sans client ni import à l'exécution : la page du back-office et le script
 * de la passe appliquent les mêmes règles. La base les revérifie toutes
 * (`20261217100000_quiz_reserve.sql`). Les lectures sont dans `quiz-data.ts`.
 */
import type {
  ItemStatus,
  QuizContentJson,
  QuizDoubtReason,
  QuizFiguresJson,
  QuizLevel,
  QuizReportReason,
  QuizReportsJson,
  QuizStatus,
} from '@bento-pop/supabase-mobile/types';

export type { QuizContentJson, QuizDoubtReason, QuizFiguresJson, QuizLevel, QuizStatus };

// ─── Les limites (D2, D13, R29) ──────────────────────────────────────────

export const PROMPT_MAX = 120;
export const ANSWER_MAX = 40;
export const NOTE_MAX = 160;
export const EMOJIS_MAX = 60;
export const SOURCES_MAX = 5;
/** Le quiz d'une œuvre s'ouvre à partir de là. */
export const WORK_QUIZ_SIZE = 8;

/** Ce que la base accepte d'une question pas encore prête. */
const DRAFT_MAX = { prompt: 300, good: 200, note: 300 } as const;
const PROMPT_MIN = 5;

// ─── Les mots ────────────────────────────────────────────────────────────

export const STATUS_LABELS: Readonly<Record<QuizStatus, string>> = {
  to_check: 'À vérifier',
  doubt: 'À trancher',
  ready: 'Prête',
  discarded: 'Écartée',
};

export const STATUS_BADGES: Readonly<Record<QuizStatus, string>> = {
  to_check: 'admin-badge admin-badge-info',
  doubt: 'admin-badge admin-badge-warn',
  ready: 'admin-badge admin-badge-success',
  discarded: 'admin-badge admin-badge-muted',
};

export const DOUBT_LABELS: Readonly<Record<QuizDoubtReason, string>> = {
  two_answers: 'Deux réponses défendables',
  not_found: 'Introuvable',
  sources_disagree: 'Les sources se contredisent',
  may_change: 'La réponse peut changer',
  sensitive: 'Sujet délicat',
  reported: 'Signalée par des membres',
};

/** `name` : le mot de l'app (58, D1). `label` : comment choisir, en écrivant. */
export const LEVELS: readonly { level: QuizLevel; name: string; label: string }[] = [
  { level: 1, name: 'Doux', label: 'un curieux trouve' },
  { level: 2, name: 'Relevé', label: 'il faut l’avoir vu' },
  { level: 3, name: 'Épicé', label: 'il faut l’avoir aimé' },
];

export const levelName = (level: QuizLevel): string =>
  LEVELS.find((l) => l.level === level)?.name ?? '';

/** Les motifs, avec les mots que le membre a lus. */
const REPORT_LABELS: Readonly<Record<QuizReportReason, string>> = {
  wrong_answer: 'la bonne réponse est fausse',
  two_answers: 'une autre réponse est juste aussi',
  unclear: 'la question est mal écrite',
  other: 'autre chose',
};

export const ORIGIN_LABELS = {
  apc: 'Vient d’Anjou Pop Corner',
  pass: 'Écrite par Claude',
  team: 'Écrite par l’équipe',
} as const;

// ─── Comparer et ranger un texte ─────────────────────────────────────────

/** Sans casse ni accents : la même forme que `quiz_norm` dans la base. */
export function quizNorm(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’ʼ]/g, "'")
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Les signes, comme `char_length` dans la base : un emoji simple en vaut un. */
export function signs(text: string): number {
  return Array.from(text).length;
}

/**
 * Le texte prêt à ranger : une ligne, et les espaces insécables du français,
 * pour qu'un point d'interrogation ne passe pas seul à la ligne sur un téléphone.
 */
export function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/« ?/g, '« ')
    .replace(/ ?»/g, ' »')
    .replace(/ ([:;?!])/g, ' $1');
}

// ─── Une question ────────────────────────────────────────────────────────

/** Une fiche du catalogue dont parle une question. */
export type QuizWork = {
  id: string;
  title: string;
  /** « Série · Vince Gilligan · 2008 ». */
  detail: string;
  status: ItemStatus;
};

/** Tout ce qui s'écrit d'une question. Les trois autres réponses gardent leur place, même vides. */
export type QuizContent = {
  prompt: string;
  emojis: string;
  good: string;
  wrong: [string, string, string];
  note: string;
  level: QuizLevel | null;
  sources: string[];
  tags: string[];
  items: string[];
};

export type QuizQuestion = {
  id: string;
  /** Ce qu'on avait sous les yeux : la base refuse d'écrire par-dessus une autre. */
  revision: number;
  status: QuizStatus;
  content: QuizContent;
  /** Les fiches citées par la question et par la proposition, pour leurs titres. */
  works: QuizWork[];
  doubt: { reason: QuizDoubtReason; note: string | null } | null;
  proposal: Record<string, unknown> | null;
  checkedAt: string | null;
  /** Relue par quelqu'un de l'équipe : son compte au back-office, et quand (D21). */
  review: { at: string; by: string } | null;
  origin: keyof typeof ORIGIN_LABELS;
  /** Les signalements qui attendent, sans aucun nom (58, §6). */
  reports: QuizReports | null;
};

export type QuizReports = Pick<QuizReportsJson, 'count' | 'reasons' | 'notes'>;

/** « Signalée par 2 membres : la bonne réponse est fausse (2) ». */
export function reportsSentence({ count, reasons }: QuizReports): string {
  const given = (Object.keys(REPORT_LABELS) as QuizReportReason[])
    .map((reason) => ({ reason, times: reasons[reason] ?? 0 }))
    .filter((r) => r.times > 0)
    .sort((a, b) => b.times - a.times)
    .map(({ reason, times }) =>
      times > 1 ? `${REPORT_LABELS[reason]} (${times})` : REPORT_LABELS[reason],
    );
  const who = count > 1 ? `${count} membres` : 'un membre';
  return `Signalée par ${who}${given.length > 0 ? ` : ${given.join(', ')}` : ''}.`;
}

export const EMPTY_CONTENT: QuizContent = {
  prompt: '',
  emojis: '',
  good: '',
  wrong: ['', '', ''],
  note: '',
  level: null,
  sources: [],
  tags: [],
  items: [],
};

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
const threeOf = (value: unknown): [string, string, string] => {
  const [a = '', b = '', c = ''] = texts(value);
  return [a, b, c];
};
const levelOf = (value: unknown): QuizLevel | null =>
  value === 1 || value === 2 || value === 3 ? value : null;

/** Une ligne de la base, ou un bout de proposition, en contenu. */
export function contentOf(row: Record<string, unknown>): QuizContent {
  return {
    prompt: text(row.prompt),
    emojis: text(row.emojis),
    good: text(row.good),
    wrong: threeOf(row.wrong),
    note: text(row.note),
    level: levelOf(row.level),
    sources: texts(row.sources),
    tags: texts(row.tags),
    items: texts(row.items),
  };
}

/** La question telle que Claude la propose : ce qu'il a changé, sur ce qui existe. */
export function withProposal(
  content: QuizContent,
  proposal: Record<string, unknown> | null,
): QuizContent {
  if (!proposal) return content;
  const proposed = contentOf(proposal);
  const merged = { ...content };
  for (const key of Object.keys(proposed) as (keyof QuizContent)[]) {
    if (key in proposal) Object.assign(merged, { [key]: proposed[key] });
  }
  return merged;
}

/**
 * Ce que Claude propose : une autre version, la garder telle quelle (un sujet
 * délicat, mais une question juste), ou l'écarter. `none` : ce sont des membres
 * qui l'ont signalée, il ne propose rien.
 */
export type ProposalKind = 'change' | 'keep' | 'discard' | 'none';

export function proposalKind(
  question: Pick<QuizQuestion, 'content' | 'proposal' | 'doubt'>,
): ProposalKind {
  if (!question.proposal) {
    return question.doubt && question.doubt.reason !== 'reported' ? 'discard' : 'none';
  }
  const words = ({ prompt, emojis, good, wrong, note }: QuizContent) =>
    JSON.stringify([prompt, emojis, good, wrong, note]);
  const proposed = withProposal(question.content, question.proposal);
  return words(proposed) === words(question.content) ? 'keep' : 'change';
}

/** Prêt à envoyer : textes rangés, cases vides retirées. */
export function payloadOf(content: QuizContent): QuizContentJson {
  const orNull = (value: string) => tidy(value) || null;
  return {
    prompt: tidy(content.prompt),
    emojis: orNull(content.emojis),
    good: orNull(content.good),
    wrong: content.wrong.map(tidy).filter(Boolean),
    note: orNull(content.note),
    level: content.level,
    sources: content.sources.map((s) => s.trim()).filter(Boolean),
    tags: [...new Set(content.tags)],
    items: [...new Set(content.items)],
  };
}

// ─── Ce qui ne va pas ────────────────────────────────────────────────────

export type QuizField =
  | 'prompt'
  | 'emojis'
  | 'good'
  | 'wrong0'
  | 'wrong1'
  | 'wrong2'
  | 'note'
  | 'level'
  | 'tags'
  | 'sources';

export type QuizProblems = Partial<Record<QuizField, string>>;

/** Dans l'ordre de l'écran, pour aller au premier champ fautif. */
export const FIELD_LABELS: Readonly<Record<QuizField, string>> = {
  prompt: 'La question',
  emojis: 'Les emojis',
  good: 'La bonne réponse',
  wrong0: 'La première mauvaise réponse',
  wrong1: 'La deuxième mauvaise réponse',
  wrong2: 'La troisième mauvaise réponse',
  note: 'La phrase d’après',
  level: 'Le niveau',
  tags: 'Les rayons',
  sources: 'Les sources',
};

const SOURCE = /^https:\/\/[^\s]+$/;
const tooLong = (max: number, count: number) => `${count} signes, pour ${max} au plus.`;

/**
 * Ce qui empêche d'enregistrer, champ par champ. Une question prête passe toutes
 * les règles ; une question à vérifier peut être incomplète ou trop longue.
 *
 * `shelves` : les clés des rayons. Absent, la base seule vérifie le rangement.
 */
export function quizProblems(
  content: QuizContent,
  ready: boolean,
  shelves?: ReadonlySet<string>,
): QuizProblems {
  const problems: QuizProblems = {};
  const prompt = signs(tidy(content.prompt));
  const promptMax = ready ? PROMPT_MAX : DRAFT_MAX.prompt;
  if (prompt === 0) problems.prompt = 'À remplir.';
  else if (prompt < PROMPT_MIN) problems.prompt = 'Trop courte pour être une question.';
  else if (prompt > promptMax) problems.prompt = tooLong(promptMax, prompt);

  const emojis = signs(tidy(content.emojis));
  if (emojis > EMOJIS_MAX) problems.emojis = tooLong(EMOJIS_MAX, emojis);

  const noteMax = ready ? NOTE_MAX : DRAFT_MAX.note;
  const note = signs(tidy(content.note));
  if (note > noteMax) problems.note = tooLong(noteMax, note);

  const answers: [QuizField, string][] = [
    ['good', tidy(content.good)],
    ['wrong0', tidy(content.wrong[0])],
    ['wrong1', tidy(content.wrong[1])],
    ['wrong2', tidy(content.wrong[2])],
  ];
  const answerMax = ready ? ANSWER_MAX : DRAFT_MAX.good;
  const seen = new Map<string, QuizField>();
  for (const [field, answer] of answers) {
    if (!answer) {
      if (ready) problems[field] = 'À remplir.';
      continue;
    }
    if (signs(answer) > answerMax) problems[field] = tooLong(answerMax, signs(answer));
    if (!ready) continue;
    const twin = seen.get(quizNorm(answer));
    if (twin) {
      problems[field] =
        twin === 'good' ? 'C’est aussi la bonne réponse.' : 'Cette réponse est déjà donnée.';
    } else {
      seen.set(quizNorm(answer), field);
    }
  }

  const sources = content.sources.map((s) => s.trim()).filter(Boolean);
  if (sources.some((s) => !SOURCE.test(s))) {
    problems.sources = 'Une adresse par ligne, qui commence par https://';
  } else if (sources.length > SOURCES_MAX) {
    problems.sources = `${SOURCES_MAX} sources au plus.`;
  } else if (ready && sources.length === 0) {
    problems.sources = 'Il faut la page où la réponse a été vérifiée.';
  }

  if (ready && content.level === null) problems.level = 'Choisis un niveau.';
  if (ready && shelves && !content.tags.some((t) => shelves.has(t))) {
    problems.tags = 'Choisis au moins un rayon.';
  }
  return problems;
}

/** Les problèmes d'une proposition, en une phrase : elle n'a pas de champs à l'écran. */
export function problemsSentence(problems: QuizProblems): string | null {
  const found = (Object.keys(FIELD_LABELS) as QuizField[]).flatMap((field) => {
    const problem = problems[field];
    return problem ? [`${FIELD_LABELS[field]} : ${problem.replace(/[.\s]+$/, '')}`] : [];
  });
  return found.length > 0 ? `${found.join(' ; ')}.` : null;
}

// ─── Les refus de la base ────────────────────────────────────────────────

export type QuizRefusal = {
  error: string;
  /** Quelqu'un d'autre est passé : la question à l'écran n'est plus la bonne. */
  stale?: true;
};

const REFUSALS: readonly [string, string][] = [
  ['quiz_shelf_missing', 'Choisis au moins un rayon.'],
  ['quiz_ready_answers', 'Il faut quatre réponses différentes, de 40 signes au plus.'],
  ['quiz_ready_texts', 'La question ou la phrase d’après est trop longue.'],
  ['quiz_ready_checked', 'Il faut un niveau et une source avant de la dire prête.'],
  ['quiz_review_is_ready', 'Seule une question prête se relit. Recharge la page.'],
  ['quiz_sources_are_links', 'Une source est une adresse complète, en https://, cinq au plus.'],
  ['quiz_questions_once', 'Cette question est déjà dans la réserve, avec la même réponse.'],
  ['quiz_question_tags_tag_key_fkey', 'Un rayon ou un angle n’existe plus. Recharge la page.'],
  ['quiz_question_items_item_id_fkey', 'Une œuvre n’est plus au catalogue. Recharge la page.'],
  [
    'quiz_day_changed',
    'Le quiz de ce jour vient de changer. Le voici tel qu’il est, rien n’a été écrasé.',
  ],
  ['quiz_day_started', 'Ce quiz est commencé : il ne se change plus.'],
  ['quiz_day_needs_eight', 'Une de ces questions n’est plus prête. Choisis-en une autre.'],
  [
    'quiz_theme_too_short',
    'Il faut trois étapes programmées au plus tard ce jour-là pour ouvrir un thème.',
  ],
  ['quiz_theme_past', 'Cette date est passée. Choisis-en une à venir, ou « Maintenant ».'],
  ['quiz_theme_unknown', 'Ce thème n’existe plus. Recharge la page.'],
  ['quiz_themes_incomplete', 'La liste des thèmes a changé. Recharge la page.'],
  [
    'quiz_step_changed',
    'Cette étape vient de changer. La voici telle qu’elle est, rien n’a été écrasé.',
  ],
  ['quiz_step_unknown', 'Cette étape n’existe plus.'],
  ['quiz_step_played', 'Quelqu’un a déjà joué cette étape : elle garde sa place.'],
  ['quiz_step_needs_eight', 'Une étape sort avec huit questions prêtes.'],
  ['quiz_step_past', 'Une étape ne sort pas dans le passé : choisis une date à venir.'],
  ['quiz_step_question_off', 'Une de ces questions n’est plus prête, ou plus de ce thème.'],
  ['quiz_question_online', 'Cette question est déjà en ligne dans une autre étape.'],
  ['quiz_step_name', 'Le nom tient en 40 signes.'],
  [
    'quiz_work_changed',
    'Cette œuvre vient de changer. La voici telle qu’elle est, rien n’a été écrasé.',
  ],
  ['quiz_work_unknown', 'Cette œuvre n’existe plus.'],
  ['quiz_work_empty', 'Choisis au moins une fiche du catalogue.'],
  ['quiz_work_item_unknown', 'Une de ces fiches n’est plus au catalogue. Recharge la page.'],
  ['quiz_work_cover_outside', 'L’image vient d’une des fiches de l’œuvre.'],
  ['quiz_works_name', 'Une œuvre porte déjà ce nom.'],
  ['quiz_work_name', 'Donne-lui un nom, de 40 signes au plus.'],
];

export function quizRefusal(error: {
  code?: string;
  message: string;
  details?: string | null;
}): QuizRefusal {
  if (error.message.includes('quiz_question_changed')) {
    return {
      stale: true,
      error: 'Quelqu’un d’autre vient de s’occuper de cette question. Rien n’a été écrasé.',
    };
  }
  if (error.message.includes('quiz_question_not_found')) {
    return { stale: true, error: 'Cette question n’existe plus.' };
  }
  if (error.message.includes('quiz_work_item_taken')) {
    const other = error.details ? `«\u00a0${error.details}\u00a0»` : 'une autre œuvre';
    return { error: `Une de ces fiches est déjà rangée dans ${other}. Retire-la là-bas d’abord.` };
  }
  const known = REFUSALS.find(([name]) => error.message.includes(name));
  return { error: known?.[1] ?? `La base a refusé : ${error.message}` };
}

// ─── Les files, à trancher et à relire ───────────────────────────────────────────────

/** Ce qui s'est passé à l'écran depuis la dernière lecture de la base. */
export type QueueChanges = {
  /** Les tranchées, et la révision qu'elles avaient. */
  decided: ReadonlyMap<string, number>;
  /** Les remises par « Annuler », avec leur révision neuve. */
  restored: ReadonlyMap<string, QuizQuestion>;
};

export const NO_CHANGES: QueueChanges = { decided: new Map(), restored: new Map() };

/**
 * La file à l'écran : celle de la base, moins ce qu'on vient de trancher, plus
 * ce qu'on vient de remettre. La révision départage : une question revenue
 * depuis (signalée de nouveau, par exemple) s'affiche.
 */
export function queueOf(
  fromBase: readonly QuizQuestion[],
  { decided, restored }: QueueChanges,
): QuizQuestion[] {
  const known = new Set(fromBase.map((q) => q.id));
  const newest = fromBase.map((q) => {
    const back = restored.get(q.id);
    return back && back.revision > q.revision ? back : q;
  });
  const back = [...restored.values()].filter((q) => !known.has(q.id));
  return [...back, ...newest].filter((q) => {
    const at = decided.get(q.id);
    return at === undefined || q.revision > at;
  });
}

/** Celle qui vient après : la suivante, ou la précédente au bout de la file. */
export function nextInQueue(queue: readonly QuizQuestion[], id: string): string | null {
  const at = queue.findIndex((q) => q.id === id);
  if (at < 0) return queue[0]?.id ?? null;
  return (queue[at + 1] ?? queue[at - 1])?.id ?? null;
}

/** Les questions à relire arrivent par paquets : la page reste légère avec mille d'entre elles. */
export const REVIEW_BATCH = 40;

/**
 * Un ordre propre à chacun, toujours le même pour lui : deux personnes qui
 * relisent en même temps ne tombent pas sur les mêmes questions.
 */
export function ownOrder(ids: readonly string[], person: string): string[] {
  const rank = (id: string) => {
    let hash = 2166136261;
    for (const c of `${id}${person}`) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    return hash >>> 0;
  };
  return ids
    .map((id) => ({ id, rank: rank(id) }))
    .sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1))
    .map(({ id }) => id);
}

// ─── La réserve : ses filtres dans l'adresse ─────────────────────────────

export const RESERVE_PAGE = 50;

const STATUS_SLUGS: Readonly<Record<QuizStatus, string>> = {
  to_check: 'a-verifier',
  doubt: 'a-trancher',
  ready: 'prete',
  discarded: 'ecartee',
};

export const STATUS_FILTERS = (Object.keys(STATUS_SLUGS) as QuizStatus[]).map((status) => ({
  value: STATUS_SLUGS[status],
  label: STATUS_LABELS[status],
}));

export type ReserveFilters = {
  text: string;
  shelf: string;
  angle: string;
  work: string;
  level: QuizLevel | null;
  status: QuizStatus | null;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const KEY = /^[a-z][a-z0-9_]{2,29}$/;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID.test(value);

/** Le rayon choisi dans « À relire », s'il existe encore. */
export function shelfAsked(value: string | string[] | undefined, tags: readonly QuizTag[]) {
  return tags.find((t) => t.kind === 'shelf' && t.key === value) ?? null;
}

/** Une valeur inconnue ou abîmée ne filtre rien. */
export function parseReserve(params: Params): ReserveFilters {
  const one = (name: string) => {
    const value = params[name];
    return ((Array.isArray(value) ? value[0] : value) ?? '').trim();
  };
  const matching = (value: string, pattern: RegExp) => (pattern.test(value) ? value : '');
  const page = Number(one('page'));
  return {
    text: one('texte').slice(0, 80),
    shelf: matching(one('rayon'), KEY),
    angle: matching(one('angle'), KEY),
    work: matching(one('oeuvre'), UUID),
    level: levelOf(Number(one('niveau'))),
    status:
      (Object.keys(STATUS_SLUGS) as QuizStatus[]).find((s) => STATUS_SLUGS[s] === one('etat')) ??
      null,
    page: Number.isInteger(page) && page > 1 && page < 1000 ? page : 1,
  };
}

/** Les filtres en fin d'adresse, `?` compris ; vide s'il n'y en a pas. */
export function reserveQuery(filters: Partial<ReserveFilters>): string {
  const query = new URLSearchParams();
  if (filters.text) query.set('texte', filters.text);
  if (filters.shelf) query.set('rayon', filters.shelf);
  if (filters.angle) query.set('angle', filters.angle);
  if (filters.work) query.set('oeuvre', filters.work);
  if (filters.level) query.set('niveau', String(filters.level));
  if (filters.status) query.set('etat', STATUS_SLUGS[filters.status]);
  if (filters.page && filters.page > 1) query.set('page', String(filters.page));
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const hasFilters = (f: ReserveFilters): boolean => reserveQuery({ ...f, page: 1 }) !== '';

/** La recherche telle que la base la compare, ses jokers neutralisés. */
export function searchPattern(query: string): string | null {
  const plain = quizNorm(query).replace(/\*/g, ' ').replace(/\s+/g, ' ').trim();
  return plain ? `%${plain.replace(/[\\%_]/g, '\\$&')}%` : null;
}

// ─── Les œuvres et les rayons ────────────────────────────────────────────

/** Une fiche du catalogue et les autres noms sous lesquels on la cherche. */
export type SearchableWork = QuizWork & { aliases: string[] };

/** Les œuvres qui répondent à une recherche, celles qui commencent ainsi d'abord. */
export function matchWorks(
  works: readonly SearchableWork[],
  query: string,
  limit = 8,
): SearchableWork[] {
  const q = quizNorm(query);
  if (q.length < 2) return [];
  const rank = (work: SearchableWork): number => {
    const title = quizNorm(work.title);
    if (title === q) return 0;
    if (title.startsWith(q)) return 1;
    if (title.includes(q)) return 2;
    return work.aliases.some((a) => quizNorm(a).includes(q)) ? 3 : Infinity;
  };
  return works
    .map((work) => ({ work, rank: rank(work) }))
    .filter((r) => r.rank < Infinity)
    .sort((a, b) => a.rank - b.rank || a.work.title.localeCompare(b.work.title, 'fr'))
    .slice(0, limit)
    .map((r) => r.work);
}

export type QuizTag = QuizFiguresJson['tags'][number];

/** Les totaux de la page, et les questions signalées encore en service. */
export type QuizFigures = QuizFiguresJson & { reported: number };

/** Ce qui attend dans « À trancher ». */
export const toDecide = (figures: QuizFigures): number => figures.statuses.doubt + figures.reported;

/** Les rayons les moins fournis en questions prêtes, pour savoir où écrire. */
export function thinnestShelves(tags: readonly QuizTag[], count = 3): QuizTag[] {
  return tags
    .filter((t) => t.kind === 'shelf')
    .sort((a, b) => a.ready - b.ready || a.position - b.position)
    .slice(0, count);
}

/** « fr.wikipedia.org », pour nommer un lien sans l'écrire en entier. */
export function sourceName(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?#].*$/, '');
}
