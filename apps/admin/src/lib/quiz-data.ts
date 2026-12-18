/**
 * Les lectures des quiz : la réserve de questions (57), puis les jours, les
 * thèmes et les signalements (58). Les règles sont dans `quiz.ts` et
 * `quiz-days.ts` ; l'écriture passe par les actions des pages.
 */
import 'server-only';
import type { QuizReportsJson } from '@bento-pop/supabase-mobile/types';
import { readAll } from './catalogue-types';
import type { MobileClient } from './collection';
import {
  RESERVE_PAGE,
  REVIEW_BATCH,
  contentOf,
  ownOrder,
  searchPattern,
  type QuizFigures,
  type QuizQuestion,
  type QuizWork,
  type ReserveFilters,
  type SearchableWork,
} from './quiz';
import type { QuizDayJson, QuizLevelGapJson } from './quiz-days';
import type { QuizBoardJson, QuizStepJson, QuizThemeJson } from './quiz-steps';
import type { QuizWorkJson, QuizWorksJson } from './quiz-works';

/**
 * Le back-office est déployé avant ses deux migrations,
 * `20261217100000_quiz_reserve.sql` et `20261218100000_les_quiz.sql`.
 */
export class QuizNotMigrated extends Error {
  constructor() {
    super('La migration des quiz n’est pas encore jouée sur cette base.');
  }
}

type BaseError = { code?: string; message: string };

/** Fonction, table ou colonne inconnue de la base : `PGRST202`, `PGRST205`, `42P01`, `42703`. */
const MISSING = new Set(['PGRST202', 'PGRST205', '42P01', '42703']);
const isMissing = (error: BaseError) => !!error.code && MISSING.has(error.code);

function fail(what: string, error: BaseError): never {
  if (isMissing(error)) throw new QuizNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

// ─── Les signalements et les nombres ─────────────────────────────────────

/** Ceux qui attendent une décision. Aucun tant que les quiz ne sont pas en base. */
export async function loadReports(db: MobileClient): Promise<QuizReportsJson[]> {
  const { data, error } = await db.rpc('admin_quiz_reports', {});
  if (error && !isMissing(error)) fail('Lecture des signalements', error);
  return data ?? [];
}

/** Signalées une fois, encore en service : à trancher aussi (58, D14). */
const inService = (reports: readonly QuizReportsJson[]) =>
  reports.filter((r) => r.status === 'ready').map((r) => r.question_id);

export async function loadFigures(db: MobileClient): Promise<QuizFigures> {
  const [{ data, error }, reports] = await Promise.all([
    db.rpc('admin_quiz_figures', {}),
    loadReports(db),
  ]);
  if (error) fail('Lecture des nombres du quiz', error);
  return { ...data, reported: inService(reports).length };
}

/** La pastille du menu : 0 tant que rien n'est en service, jamais d'erreur. */
export async function countToDecide(db: MobileClient): Promise<number> {
  const [doubts, reports] = await Promise.all([
    db.from('quiz_questions').select('id', { count: 'exact', head: true }).eq('status', 'doubt'),
    db.rpc('admin_quiz_reports', {}),
  ]);
  return (doubts.count ?? 0) + inService(reports.data ?? []).length;
}

// ─── Les questions ───────────────────────────────────────────────────────

const ITEM = 'id, title, subtitle, year, status, item_types(label_fr)';

const COLUMNS = `id, revision, status, prompt, emojis, good, wrong, note, level, sources, doubt_reason,
  doubt_note, proposal, checked_at, reviewed_at, reviewed_by, origin, quiz_question_tags(tag_key), quiz_question_items(items(${ITEM}))`;

type ItemRow = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  status: QuizWork['status'];
  item_types: { label_fr: string } | null;
};

type QuestionRow = {
  id: string;
  revision: number;
  status: QuizQuestion['status'];
  doubt_reason: NonNullable<QuizQuestion['doubt']>['reason'] | null;
  doubt_note: string | null;
  proposal: Record<string, unknown> | null;
  checked_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  origin: QuizQuestion['origin'];
  quiz_question_tags: { tag_key: string }[];
  quiz_question_items: { items: ItemRow }[];
} & Record<string, unknown>;

/** « Série · Vince Gilligan · 2008 », sans répéter une année déjà en sous-titre. */
function workOf(row: ItemRow): QuizWork {
  const year = row.year && row.subtitle !== String(row.year) ? String(row.year) : null;
  return {
    id: row.id,
    title: row.title,
    detail: [row.item_types?.label_fr, row.subtitle, year].filter(Boolean).join(' · '),
    status: row.status,
  };
}

function questionOf(row: QuestionRow): QuizQuestion {
  const works = row.quiz_question_items.map((l) => workOf(l.items));
  return {
    id: row.id,
    revision: row.revision,
    status: row.status,
    content: contentOf({
      ...row,
      tags: row.quiz_question_tags.map((t) => t.tag_key),
      items: works.map((w) => w.id),
    }),
    works,
    doubt: row.doubt_reason ? { reason: row.doubt_reason, note: row.doubt_note } : null,
    proposal: row.proposal,
    checkedAt: row.checked_at,
    review:
      row.reviewed_at && row.reviewed_by ? { at: row.reviewed_at, by: row.reviewed_by } : null,
    origin: row.origin,
    reports: null,
  };
}

const withReports = (question: QuizQuestion, reports: readonly QuizReportsJson[]): QuizQuestion => {
  const found = reports.find((r) => r.question_id === question.id);
  if (!found) return question;
  const { count, reasons, notes } = found;
  return { ...question, reports: { count, reasons, notes } };
};

/** Les titres des œuvres que seule la proposition cite. */
async function withProposedWorks(
  db: MobileClient,
  questions: QuizQuestion[],
): Promise<QuizQuestion[]> {
  const proposed = (q: QuizQuestion) => (q.proposal ? contentOf(q.proposal).items : []);
  const missing = [
    ...new Set(
      questions.flatMap((q) => proposed(q).filter((id) => !q.works.some((w) => w.id === id))),
    ),
  ];
  if (missing.length === 0) return questions;
  const { data, error } = await db
    .from('items')
    .select(ITEM)
    .in('id', missing.slice(0, 200))
    .returns<ItemRow[]>();
  if (error) fail('Lecture des œuvres proposées', error);
  const found = new Map(data.map((row) => [row.id, workOf(row)]));
  return questions.map((q) => ({
    ...q,
    works: [...q.works, ...proposed(q).flatMap((id) => found.get(id) ?? [])],
  }));
}

/**
 * « À trancher » : les questions signalées d'abord, la plus signalée en tête,
 * même encore en service ; puis celles où Claude hésite, la plus anciennement
 * vérifiée d'abord. Mille au plus, ce que rend l'API.
 */
export async function loadToDecide(db: MobileClient): Promise<QuizQuestion[]> {
  const read = () => db.from('quiz_questions').select(COLUMNS);
  const doubting = read()
    .eq('status', 'doubt')
    .order('checked_at')
    .order('id')
    .limit(1000)
    .returns<QuestionRow[]>();
  const reports = await loadReports(db);
  const flagged = inService(reports).slice(0, 200);
  const [doubts, reported] = await Promise.all([
    doubting,
    flagged.length > 0
      ? read().in('id', flagged).eq('status', 'ready').returns<QuestionRow[]>()
      : null,
  ]);
  if (doubts.error) fail('Lecture des questions à trancher', doubts.error);
  if (reported?.error) fail('Lecture des questions signalées', reported.error);

  const order = new Map(reports.map((r, i) => [r.question_id, i]));
  const rank = (q: QuizQuestion) => order.get(q.id) ?? Infinity;
  const questions = [...(reported?.data ?? []), ...doubts.data]
    .map((row) => withReports(questionOf(row), reports))
    // Un tri stable : sans signalement, l'ordre de la base reste.
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
  return withProposedWorks(db, questions);
}

/**
 * Les prochaines questions prêtes que personne n'a relues, dans l'ordre de cette
 * personne. D'abord les identifiants, puis un paquet de questions entières.
 */
export async function loadToReview(
  db: MobileClient,
  person: string,
  shelf: string | null,
): Promise<QuizQuestion[]> {
  let ids = db
    .from('quiz_questions')
    .select(shelf ? 'id, quiz_question_tags!inner(tag_key)' : 'id')
    .eq('status', 'ready')
    .is('reviewed_at', null);
  if (shelf) ids = ids.eq('quiz_question_tags.tag_key', shelf);
  const unread = await ids.order('id').limit(1000).returns<{ id: string }[]>();
  if (unread.error) fail('Lecture des questions à relire', unread.error);
  const batch = ownOrder(
    unread.data.map((q) => q.id),
    person,
  ).slice(0, REVIEW_BATCH);
  if (batch.length === 0) return [];

  const [{ data, error }, reports] = await Promise.all([
    db
      .from('quiz_questions')
      .select(COLUMNS)
      .in('id', batch)
      // Relue par une autre personne entre les deux lectures : elle ne revient pas.
      .eq('status', 'ready')
      .is('reviewed_at', null)
      .returns<QuestionRow[]>(),
    // « Ça me va » règle un signalement : qui relit doit l'avoir vu.
    loadReports(db),
  ]);
  if (error) fail('Lecture des questions à relire', error);
  const found = new Map(data.map((row) => [row.id, withReports(questionOf(row), reports)]));
  return batch.flatMap((id) => found.get(id) ?? []);
}

export async function loadQuestion(db: MobileClient, id: string): Promise<QuizQuestion | null> {
  const [{ data, error }, reports] = await Promise.all([
    db.from('quiz_questions').select(COLUMNS).eq('id', id).returns<QuestionRow[]>(),
    loadReports(db),
  ]);
  if (error) fail('Lecture de la question', error);
  return data[0] ? withReports(questionOf(data[0]), reports) : null;
}

/** Une page de la réserve, les dernières touchées d'abord, et le total trouvé. */
export async function loadReserve(
  db: MobileClient,
  filters: ReserveFilters,
): Promise<{ questions: QuizQuestion[]; total: number }> {
  // Un filtre par étiquette passe par sa propre jointure : celle des colonnes
  // rend ainsi toutes les étiquettes de la question, pas la seule cherchée.
  const joins = [
    filters.shelf && 'by_shelf:quiz_question_tags!inner(tag_key)',
    filters.angle && 'by_angle:quiz_question_tags!inner(tag_key)',
    filters.work && 'by_work:quiz_question_items!inner(item_id)',
  ].filter(Boolean);
  let query = db.from('quiz_questions').select([COLUMNS, ...joins].join(', '), { count: 'exact' });
  if (filters.shelf) query = query.eq('by_shelf.tag_key', filters.shelf);
  if (filters.angle) query = query.eq('by_angle.tag_key', filters.angle);
  if (filters.work) query = query.eq('by_work.item_id', filters.work);
  if (filters.level) query = query.eq('level', filters.level);
  if (filters.status) query = query.eq('status', filters.status);
  const pattern = searchPattern(filters.text);
  if (pattern) query = query.like('search', pattern);

  const from = (filters.page - 1) * RESERVE_PAGE;
  const { data, error, count } = await query
    .order('updated_at', { ascending: false })
    .order('id')
    .range(from, from + RESERVE_PAGE - 1)
    .returns<QuestionRow[]>();
  // Une page au-delà de la dernière : `PGRST103`, la réserve a raccourci.
  if (error?.code === 'PGRST103') return { questions: [], total: 0 };
  if (error) fail('Lecture de la réserve', error);
  return { questions: data.map(questionOf), total: count ?? 0 };
}

// ─── Les jours, le vrai niveau, l'interrupteur (58), les thèmes (65) ─────

/** Aujourd'hui et les six jours qui viennent ; la base compose ce qui manque. */
export async function loadDays(db: MobileClient): Promise<QuizDayJson[]> {
  const { data, error } = await db.rpc('admin_quiz_days', {});
  if (error) fail('Lecture des quiz du jour', error);
  return data;
}

/** Les thèmes et ce qui arrive ; la base répare les étapes au passage. */
export async function loadBoard(db: MobileClient): Promise<QuizBoardJson> {
  const { data, error } = await db.rpc('admin_quiz_board', {});
  if (error) fail('Lecture des thèmes', error);
  return data;
}

export async function loadTheme(db: MobileClient, key: string): Promise<QuizThemeJson | null> {
  const { data, error } = await db.rpc('admin_quiz_theme', { p_key: key });
  if (error) fail('Lecture du thème', error);
  return data;
}

export async function loadStep(db: MobileClient, id: string): Promise<QuizStepJson | null> {
  const { data, error } = await db.rpc('admin_quiz_step', { p_id: id });
  if (error) fail('Lecture de l’étape', error);
  return data;
}

/** Les étapes à qui il manque une question ; aucune avant le chantier 65. */
export async function loadMissingSteps(db: MobileClient): Promise<number> {
  const { data, error } = await db.rpc('admin_quiz_board', {});
  if (error && !isMissing(error)) fail('Lecture des étapes', error);
  return (data?.themes ?? []).reduce((sum, t) => sum + t.missing, 0);
}

/** Les niveaux qui ne collent pas aux réponses. Aucun tant que personne ne joue. */
export async function loadLevelGaps(db: MobileClient): Promise<QuizLevelGapJson[]> {
  const { data, error } = await db.rpc('admin_quiz_levels', {});
  if (error && !isMissing(error)) fail('Lecture des vrais niveaux', error);
  return data ?? [];
}

/** L'interrupteur des quiz ; `null` si la base ne l'a pas encore (58, D19). */
export async function loadQuizEnabled(db: MobileClient): Promise<boolean | null> {
  const { data, error } = await db
    .from('app_config')
    .select('quiz_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error && !isMissing(error)) fail('Lecture de l’interrupteur des quiz', error);
  return data?.quiz_enabled ?? null;
}

// ─── Les œuvres qui ont leur quiz (60) ───────────────────────────────────

export async function loadQuizWorks(db: MobileClient): Promise<QuizWorksJson> {
  const { data, error } = await db.rpc('admin_quiz_works', {});
  if (error) fail('Lecture des œuvres', error);
  return data;
}

export async function loadQuizWork(db: MobileClient, id: string): Promise<QuizWorkJson | null> {
  const { data, error } = await db.rpc('admin_quiz_work', { p_id: id });
  if (error) fail('Lecture de l’œuvre', error);
  return data;
}

/** Le nom de chaque sorte de fiche : « film » s'écrit « Film ». */
export async function loadTypeLabels(db: MobileClient): Promise<Map<string, string>> {
  const { data, error } = await db.from('item_types').select('key, label_fr');
  if (error) fail('Lecture des types de fiche', error);
  return new Map(data.map((t) => [t.key, t.label_fr]));
}

/** L'interrupteur des œuvres ; `null` si la base ne l'a pas encore (60, D14). */
export async function loadQuizWorksEnabled(db: MobileClient): Promise<boolean | null> {
  const { data, error } = await db
    .from('app_config')
    .select('quiz_works_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error && !isMissing(error)) fail('Lecture de l’interrupteur des œuvres', error);
  return data?.quiz_works_enabled ?? null;
}

// ─── Les œuvres du catalogue ─────────────────────────────────────────────

/** Ni les lieux, ni les plats, ni les activités : ce ne sont pas des œuvres. */
const NOT_WORKS = ['place', 'dish', 'activity'];

type WorkRow = ItemRow & { item_aliases: { alias: string }[] };

/** Les fiches validées qu'une question peut citer, avec leurs autres noms. */
export async function loadSearchableWorks(db: MobileClient): Promise<SearchableWork[]> {
  const rows = await readAll((from, to) =>
    db
      .from('items')
      .select(
        'id, title, subtitle, year, status, item_types!inner(label_fr, key), item_aliases(alias)',
      )
      .eq('status', 'validated')
      .not('item_types.key', 'in', `(${NOT_WORKS.join(',')})`)
      .order('id')
      .range(from, to)
      .returns<WorkRow[]>(),
  );
  return rows.map((row) => ({ ...workOf(row), aliases: row.item_aliases.map((a) => a.alias) }));
}
