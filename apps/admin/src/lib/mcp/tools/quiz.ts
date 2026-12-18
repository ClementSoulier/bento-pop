import 'server-only';
import * as z from 'zod4';
import {
  reviewQuestionAction,
  saveQuestionAction,
  searchWorksAction,
  setQuestionLevelAction,
} from '@/app/(protected)/quiz/actions';
import {
  createStepAction,
  deleteStepAction,
  fillStepAction,
  nameStepAction,
  releaseStepAction,
  saveStepQuestionsAction,
  searchStepChoicesAction,
} from '@/app/(protected)/quiz/etapes/actions';
import { saveDayAction, searchChoicesAction } from '@/app/(protected)/quiz/jour/actions';
import { hideWorkAction, saveWorkAction } from '@/app/(protected)/quiz/oeuvres/actions';
import { protectDayAction } from '@/app/(protected)/quiz/series/actions';
import {
  setThemeOpenAction,
  shiftReleasesAction,
  sortThemesAction,
} from '@/app/(protected)/quiz/themes/actions';
import {
  ANSWER_MAX,
  DOUBT_LABELS,
  EMOJIS_MAX,
  EMPTY_CONTENT,
  NOTE_MAX,
  ORIGIN_LABELS,
  PROMPT_MAX,
  RESERVE_PAGE,
  SOURCES_MAX,
  STATUS_LABELS,
  levelName,
  payloadOf,
  problemsSentence,
  proposalKind,
  quizProblems,
  reportsSentence,
  withProposal,
  type QuizContent,
  type QuizLevel,
  type QuizQuestion,
  type QuizStatus,
  type QuizTag,
} from '@/lib/quiz';
import {
  QuizNotMigrated,
  loadBoard,
  loadDays,
  loadFigures,
  loadLevelGaps,
  loadQuestion,
  loadQuizEnabled,
  loadQuizWork,
  loadQuizWorks,
  loadQuizWorksEnabled,
  loadReserve,
  loadStep,
  loadTheme,
  loadToDecide,
  loadToReview,
  loadTypeLabels,
} from '@/lib/quiz-data';
import {
  choiceWarnings,
  dayDate,
  dayTitle,
  gapSentence,
  isDay,
  playedSentence,
} from '@/lib/quiz-days';
import {
  STEP_BADGES,
  STEP_NAME_MAX,
  STEP_SIZE,
  aheadSentence,
  freeSentence,
  movedSentences,
  onMoment,
  placeSentence,
  playersText,
  releaseText,
  stepAlert,
  stepDetail,
  stepTitle,
  themeNext,
  themeState,
  type QuizBoardJson,
  type QuizStepJson,
} from '@/lib/quiz-steps';
import {
  WORK_ITEMS_MAX,
  WORK_NAME_MAX,
  coverOf,
  itemFigures,
  itemOf,
  membersText,
  workPlayers,
  workShort,
  workState,
  worksSummary,
  type QuizWorkJson,
} from '@/lib/quiz-works';
import {
  PROTECT_REASON_MAX,
  loadStreakOverview,
  oldestProtectable,
  playedText,
  protectedReason,
  protectedSpan,
  remindersText,
} from '@/lib/streaks';
import { count, day, fields, fromParis, list, patch, quoted, when, yesNo } from '../format';
import { ToolError, check, defineTool, must, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { id, limit, mobileDb, needOne, plain } from './input';

/** Les quiz de l'app : la réserve de questions, les étapes des thèmes, le quiz du jour, la série. */

const LEVELS = { doux: 1, releve: 2, epice: 3 } as const;
type LevelKey = keyof typeof LEVELS;
const level = z.enum(Object.keys(LEVELS) as [LevelKey, ...LevelKey[]]);

const STATUSES = {
  a_verifier: 'to_check',
  a_trancher: 'doubt',
  prete: 'ready',
  ecartee: 'discarded',
} as const;
type StatusKey = keyof typeof STATUSES;

/** Le back-office peut être déployé avant la migration des quiz : le dire, sans parler de panne. */
async function read<T>(data: Promise<T>): Promise<T> {
  try {
    return await data;
  } catch (error) {
    if (error instanceof QuizNotMigrated) throw new ToolError(error.message);
    throw error;
  }
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const titleOf = (q: { prompt: string; emojis: string | null }) =>
  q.emojis ? `${quoted(q.prompt)} ${q.emojis}` : quoted(q.prompt);

/** Une étiquette par sa clé ou son nom : « cinema », « Cinéma ». */
function tagOf<T extends { key: string; label: string }>(tags: readonly T[], wanted: string): T {
  const found = tags.find((t) => t.key === wanted || plain(t.label) === plain(wanted));
  if (!found) {
    throw new ToolError(
      `Étiquette inconnue : ${quoted(wanted)}. Existantes : ${tags.map((t) => `${t.label} (${t.key})`).join(', ')}.`,
    );
  }
  return found;
}

async function questionOf(questionId: string): Promise<QuizQuestion> {
  const question = await read(loadQuestion(mobileDb(), questionId));
  if (!question) throw new ToolError(`Question introuvable : ${questionId}`);
  return question;
}

async function stepOf(stepId: string): Promise<QuizStepJson> {
  const step = await read(loadStep(mobileDb(), stepId));
  if (!step) throw new ToolError(`Étape introuvable : ${stepId}`);
  return step;
}

const labelsOf = (content: QuizContent, tags: readonly QuizTag[]) =>
  content.tags.map((key) => tags.find((t) => t.key === key)?.label ?? key).join(', ');

/** Le contenu d'une question, ligne par ligne. */
const contentText = (content: QuizContent, q: QuizQuestion, tags: readonly QuizTag[]) =>
  fields([
    ['Question', titleOf(content)],
    ['Bonne réponse', content.good ? quoted(content.good) : 'manquante'],
    ['Mauvaises réponses', content.wrong.map((w) => (w ? quoted(w) : 'manquante')).join(', ')],
    ['Phrase d’après', content.note && quoted(content.note)],
    ['Niveau', content.level ? levelName(content.level) : 'à choisir'],
    ['Rayons et angles', labelsOf(content, tags) || 'aucun'],
    [
      'Œuvres',
      content.items
        .map((i) => `${q.works.find((w) => w.id === i)?.title ?? '?'} (${i})`)
        .join(', '),
    ],
    ['Sources', content.sources.join(' , ') || 'aucune'],
  ]);

const PROPOSALS = {
  change: 'une autre version',
  keep: 'la garder telle quelle',
  discard: 'l’écarter',
  none: null,
} as const;

/** Une question en entier, avec ce qui la met en doute. */
function questionText(q: QuizQuestion, tags: readonly QuizTag[]): string {
  const kind = q.status === 'doubt' || q.reports ? proposalKind(q) : 'none';
  return [
    contentText(q.content, q, tags),
    fields([
      ['État', STATUS_LABELS[q.status]],
      ['Relue', q.review && `le ${when(q.review.at)}`],
      ['Origine', ORIGIN_LABELS[q.origin]],
      [
        'Doute',
        q.doubt &&
          `${DOUBT_LABELS[q.doubt.reason]}${q.doubt.note ? `, ${quoted(q.doubt.note)}` : ''}`,
      ],
      ['Signalements', q.reports && reportsSentence(q.reports)],
      ['Mots des membres', q.reports?.notes.map((n) => quoted(n)).join(', ')],
      ['Proposé', PROPOSALS[kind]],
      ['Identifiant', q.id],
    ]),
    ...(kind === 'change'
      ? [`Version proposée\n${contentText(withProposal(q.content, q.proposal), q, tags)}`]
      : []),
  ].join('\n');
}

// ------------------------------------------------------------------ lire

const quiz = defineTool({
  name: 'quiz',
  title: 'Voir où en sont les quiz',
  description:
    'Les quiz de l’app : allumés ou non, la réserve de questions en nombres, les thèmes et leurs étapes, ce qui arrive et jusqu’à quand, les niveaux à revoir, les rayons et les angles.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const db = mobileDb();
    const [enabled, figures, board, gaps] = await read(
      Promise.all([loadQuizEnabled(db), loadFigures(db), loadBoard(db), loadLevelGaps(db)]),
    );
    const { statuses, levels } = figures;
    const missing = board.themes.reduce((n, t) => n + t.missing, 0);
    return [
      fields([
        ['Quiz dans l’app', enabled ? 'allumés' : 'éteints, les membres ne les voient pas'],
        [
          'Questions prêtes',
          `${statuses.ready} (${levels[1]} doux, ${levels[2]} relevé, ${levels[3]} épicé), dont ${figures.to_review} que personne n’a relues`,
        ],
        ['À vérifier', statuses.to_check],
        [
          'À trancher',
          `${statuses.doubt} où Claude hésite, ${figures.reported} signalées par des membres`,
        ],
        ['Étapes à qui il manque une question', missing],
        ['Avance', aheadSentence(board.releases, new Date()).text],
      ]),
      `Thèmes, dans l’ordre de l’app\n${list(board.themes, (t) =>
        [
          `${t.label} (${t.key})`,
          themeState(t).label,
          `${t.online} en ligne, ${t.planned + t.opening} à venir, ${count(t.drafts, 'brouillon')}`,
          `ensuite : ${lower(themeNext(t))}`,
        ].join(' | '),
      )}`,
      `Ce qui arrive\n${list(
        board.releases,
        (r) => {
          const { title, detail } = releaseText(r);
          return [when(r.at), title, r.level && levelName(r.level), detail, r.id]
            .filter(Boolean)
            .join(' | ');
        },
        { max: 60, empty: 'Rien de programmé.' },
      )}`,
      `Niveaux qui ne collent pas aux réponses\n${list(
        gaps,
        (g) =>
          `${quoted(g.prompt)} | ${levelName(g.level)}, plutôt ${levelName(g.suggested)} | ${gapSentence(g)} | ${g.id}`,
        { empty: 'Aucun.' },
      )}`,
      `Rayons et angles, en questions prêtes\n${list(
        figures.tags,
        (t) =>
          `${t.label} (${t.key}) | ${t.kind === 'shelf' ? 'rayon' : 'angle'} | ${t.ready} prêtes, ${t.waiting} en attente, ${t.to_review} à relire`,
      )}`,
    ].join('\n\n');
  },
});

const questionsQuiz = defineTool({
  name: 'questions_quiz',
  title: 'Voir les questions des quiz',
  description:
    'Les questions de la réserve. Avec id : une question en entier. Files : a_trancher (où Claude hésite, ou signalées par des membres) et a_relire, en entier ; reserve, en une ligne chacune, avec les filtres.',
  level: 'read',
  input: z.strictObject({
    id: id('d’une question').optional(),
    file: z.enum(['a_trancher', 'a_relire', 'reserve']).default('reserve'),
    recherche: z
      .string()
      .trim()
      .max(80)
      .optional()
      .describe('Réserve : dans la question, la bonne réponse et les emojis'),
    rayon: z
      .string()
      .trim()
      .max(60)
      .optional()
      .describe('Cinéma, Musique… Sert aussi pour a_relire'),
    angle: z.string().trim().max(60).optional().describe('Emojis, Cosplay…'),
    niveau: level.optional(),
    statut: z.enum(Object.keys(STATUSES) as [StatusKey, ...StatusKey[]]).optional(),
    oeuvre: id('d’une fiche du catalogue').optional(),
    page: z
      .number()
      .int()
      .min(1)
      .max(999)
      .default(1)
      .describe(`Réserve : ${RESERVE_PAGE} par page`),
    limite: limit(10, 40),
  }),
  async run(
    { id: questionId, file, recherche, rayon, angle, niveau, statut, oeuvre, page, limite },
    { admin },
  ) {
    const db = mobileDb();
    const { tags } = await read(loadFigures(db));
    if (questionId) return questionText(await questionOf(questionId), tags);
    const key = (wanted: string | undefined, kind: QuizTag['kind']) =>
      wanted
        ? tagOf(
            tags.filter((t) => t.kind === kind),
            wanted,
          ).key
        : '';

    if (file === 'reserve') {
      const { questions, total } = await read(
        loadReserve(db, {
          text: recherche ?? '',
          shelf: key(rayon, 'shelf'),
          angle: key(angle, 'angle'),
          work: oeuvre ?? '',
          level: niveau ? LEVELS[niveau] : null,
          status: statut ? STATUSES[statut] : null,
          page,
        }),
      );
      const pages = Math.max(1, Math.ceil(total / RESERVE_PAGE));
      return `${count(total, 'question')}, page ${page} sur ${pages}\n${list(
        questions,
        ({ content, status, ...q }) =>
          [
            titleOf(content),
            `réponse ${content.good ? quoted(content.good) : 'manquante'}`,
            content.level && levelName(content.level),
            STATUS_LABELS[status],
            labelsOf(content, tags),
            q.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucune question.' },
      )}`;
    }
    if (recherche || angle || niveau || statut || oeuvre || page > 1) {
      throw new ToolError('Ces filtres ne servent que dans la réserve : file reserve.');
    }
    if (file === 'a_trancher' && rayon)
      throw new ToolError('Le rayon ne sert que pour a_relire et la réserve.');
    const questions = await read(
      file === 'a_trancher'
        ? loadToDecide(db)
        : loadToReview(db, admin.userId, key(rayon, 'shelf') || null),
    );
    return questions.length === 0
      ? `Plus aucune question ${file === 'a_trancher' ? 'à trancher' : 'à relire'}.`
      : [
          `${count(Math.min(questions.length, limite), 'question')} sur ${questions.length}${file === 'a_relire' ? ' dans ce paquet' : ''}`,
          ...questions.slice(0, limite).map((q) => questionText(q, tags)),
        ].join('\n\n');
  },
});

const etapesQuiz = defineTool({
  name: 'etapes_quiz',
  title: 'Voir les étapes d’un thème de quiz',
  description:
    'Avec theme : ses étapes par niveau, leur sortie, leurs joueurs, et les questions encore libres. Avec etape : ses huit questions, dans l’ordre.',
  level: 'read',
  input: z.strictObject({
    theme: z.string().trim().min(1).max(60).optional().describe('Nom ou clé du thème'),
    etape: id('de l’étape').optional(),
  }),
  async run({ theme: wanted, etape }) {
    if (etape) return stepText(await stepOf(etape));
    if (!wanted) throw new ToolError('Donne theme, ou etape.');
    const db = mobileDb();
    const theme = await read(loadTheme(db, tagOf((await read(loadBoard(db))).themes, wanted).key));
    if (!theme) throw new ToolError(`Thème introuvable : ${quoted(wanted)}`);
    return [
      `${theme.label} (${theme.key}) : ${lower(themeState(theme).label)}`,
      ...theme.levels.map(
        (l) =>
          `${levelName(l.level)}\n${list(
            l.steps,
            (s) =>
              [
                stepTitle(s) + (s.name && s.step ? ` (étape ${s.step})` : ''),
                STEP_BADGES[s.state].label,
                stepDetail(s, theme.opens_at),
                stepAlert(s)?.text,
                s.id,
              ]
                .filter(Boolean)
                .join(' | '),
            { empty: 'Aucune étape.', max: 100 },
          )}\n${freeSentence(l.free)}`,
      ),
    ].join('\n\n');
  },
});

/** Une étape et ses questions, dans l'ordre où elles se jouent. */
function stepText(step: QuizStepJson): string {
  return [
    fields([
      [
        'Étape',
        `${step.theme.label}, ${levelName(step.level)}, ${stepTitle(step)}${step.name && step.step ? ` (étape ${step.step})` : ''}`,
      ],
      ['État', STEP_BADGES[step.state].label],
      ['Sortie', step.released_at ? when(step.released_at) : 'pas de date'],
      ['Commencée par un membre', yesNo(step.played)],
      ['Identifiant', step.id],
    ]),
    `Questions, ${step.questions.length} sur ${STEP_SIZE}\n${list(
      step.questions,
      (q) =>
        [
          titleOf(q),
          `réponse ${quoted(q.good)}`,
          q.level !== step.level && levelName(q.level),
          q.status !== 'ready' && `PAS PRÊTE : ${STATUS_LABELS[q.status]}`,
          !q.on_theme && 'n’est plus de ce thème',
          q.id,
        ]
          .filter(Boolean)
          .join(' | '),
      { empty: 'Aucune.' },
    )}`,
  ].join('\n\n');
}

async function workOf(wanted: string): Promise<QuizWorkJson> {
  const db = mobileDb();
  const { works } = await read(loadQuizWorks(db));
  const found = works.find((w) => w.id === wanted || plain(w.name) === plain(wanted));
  const work = found && (await read(loadQuizWork(db, found.id)));
  if (!work) {
    throw new ToolError(
      `Œuvre introuvable : ${quoted(wanted)}. oeuvres_quiz sans rien les liste toutes.`,
    );
  }
  return work;
}

const oeuvresQuiz = defineTool({
  name: 'oeuvres_quiz',
  title: 'Voir les œuvres qui ont leur quiz',
  description:
    'Sans rien : toutes les œuvres (Breaking Bad, Harry Potter…), leurs étapes, leurs joueurs, et les fiches du catalogue qui ont presque de quoi en faire une. Avec oeuvre : ses fiches et ses étapes, question par question.',
  level: 'read',
  input: z.strictObject({
    oeuvre: z.string().trim().min(1).max(60).optional().describe('Nom ou identifiant'),
  }),
  async run({ oeuvre }) {
    if (oeuvre) return workText(await workOf(oeuvre));
    const db = mobileDb();
    const [{ works, almost }, enabled, types] = await read(
      Promise.all([loadQuizWorks(db), loadQuizWorksEnabled(db), loadTypeLabels(db)]),
    );
    return [
      `Dans l’app : ${enabled ? 'allumés' : 'éteints, les membres ne les voient pas'}\n${worksSummary(works)}`,
      `Œuvres\n${list(
        works,
        (w) =>
          [
            w.name,
            workState(w).label,
            `${count(w.steps, 'étape')}, ${count(w.questions, 'question prête', 'questions prêtes')}`,
            workShort(w),
            `${count(w.items, 'fiche')}, ${membersText(w.members)}`,
            workPlayers(w),
            w.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucune.', max: 200 },
      )}`,
      `Fiches qui ont des questions et ne sont dans aucune œuvre\n${list(
        almost.map((i) => itemOf(i, types)),
        (i) => [i.title, i.detail, itemFigures(i), i.id].filter(Boolean).join(' | '),
        { empty: 'Aucune.' },
      )}`,
    ].join('\n\n');
  },
});

/** Une œuvre, ses fiches et ses étapes. */
async function workText(work: QuizWorkJson): Promise<string> {
  const types = await read(loadTypeLabels(mobileDb()));
  const cover = coverOf({ items: work.items.map((i) => i.id), cover: work.cover });
  return [
    fields([
      ['Œuvre', work.name],
      ['État', workState({ hidden_at: work.hidden_at, steps: work.steps.length }).label],
      ['Questions', `${work.questions} prêtes. ${freeSentence(work.free)}`],
      ['Joueurs', work.steps.length > 0 ? playersText(work) : null],
      ['Identifiant', work.id],
    ]),
    `Fiches\n${list(
      work.items,
      (raw) => {
        const item = itemOf(raw, types);
        return [
          item.title,
          item.detail,
          itemFigures(item),
          item.id === cover && 'prête son image',
          !item.validated && 'n’est plus au catalogue',
          item.id,
        ]
          .filter(Boolean)
          .join(' | ');
      },
      { empty: 'Aucune.' },
    )}`,
    ...work.steps.map(
      (s) =>
        `Étape ${s.step} | ${playersText(s)}\n${list(s.questions, (q) =>
          [
            titleOf(q),
            `réponse ${quoted(q.good)}`,
            levelName(q.level),
            q.status !== 'ready' && `PAS PRÊTE : ${STATUS_LABELS[q.status]}`,
            q.id,
          ]
            .filter(Boolean)
            .join(' | '),
        )}`,
    ),
  ].join('\n\n');
}

async function dayOf(wanted: string) {
  const days = await read(loadDays(mobileDb()));
  const found = days.find((d) => d.day === wanted);
  if (!found) {
    throw new ToolError(
      `Pas de quiz pour ${wanted}. Jours connus : ${days.map((d) => d.day).join(', ') || 'aucun'}.`,
    );
  }
  return found;
}

const quizDuJour = defineTool({
  name: 'quiz_du_jour',
  title: 'Voir les quiz du jour',
  description: 'Le quiz d’aujourd’hui et des six jours qui viennent, avec leurs huit questions.',
  level: 'read',
  input: z.strictObject({ jour: z.string().refine(isDay, '2026-12-21 attendu').optional() }),
  async run({ jour }) {
    const db = mobileDb();
    const days = jour ? [await dayOf(jour)] : await read(loadDays(db));
    if (days.length === 0) return 'Il faut au moins huit questions prêtes pour composer un quiz.';
    const { tags } = await read(loadFigures(db));
    return days
      .map((d) =>
        [
          `${dayTitle(d.day)} (${d.day}) : ${d.is_today ? playedSentence(d) : d.composed_by ? 'choisi par l’équipe' : 'composé tout seul'}`,
          list(d.questions, (q) =>
            [
              titleOf(q),
              `réponse ${quoted(q.good)}`,
              levelName(q.level),
              tags.find((t) => t.key === q.shelf)?.label,
              q.status !== 'ready' && `PAS PRÊTE : ${STATUS_LABELS[q.status]}`,
              q.last_day && `déjà sortie le ${dayDate(q.last_day, d.day)}`,
              q.id,
            ]
              .filter(Boolean)
              .join(' | '),
          ),
        ].join('\n'),
      )
      .join('\n\n');
  },
});

const choixQuiz = defineTool({
  name: 'choix_quiz',
  title: 'Chercher une question pour un quiz',
  description:
    'Les questions prêtes qui peuvent prendre une place, dans une étape ou dans le quiz d’un jour à venir, et ce que les prendre change ailleurs.',
  level: 'read',
  input: z.strictObject({
    etape: id('de l’étape').optional(),
    jour: z.string().refine(isDay, '2026-12-21 attendu').optional(),
    remplace: id('de la question à remplacer, obligatoire pour un jour').optional(),
    recherche: z
      .string()
      .trim()
      .max(80)
      .default('')
      .describe('Dans la question, la réponse ou l’œuvre'),
    niveau: level.optional(),
    rayon: z.string().trim().max(60).optional().describe('Pour un jour seulement'),
  }),
  covers: [
    'quiz/etapes/actions.ts#searchStepChoicesAction',
    'quiz/jour/actions.ts#searchChoicesAction',
  ],
  async run({ etape, jour, remplace, recherche, niveau, rayon }) {
    const wanted = niveau ? LEVELS[niveau] : null;
    if (etape) {
      const step = await stepOf(etape);
      const found = check(
        await searchStepChoicesAction({
          id: etape,
          out: remplace ?? null,
          level: wanted ?? step.level,
          text: recherche,
        }),
      );
      return `${count(found.total, 'question')} du thème ${step.theme.label}\n${list(
        found.questions,
        (q) =>
          [
            titleOf(q),
            `réponse ${quoted(q.good)}`,
            levelName(q.level),
            placeSentence(q, step.theme.label).text,
            q.twin && 'même réponse qu’une autre de l’étape',
            q.daily && `dans le quiz du ${dayDate(q.daily, q.daily)}`,
            q.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { total: found.total, empty: 'Aucune question.' },
      )}`;
    }
    if (!jour || !remplace) throw new ToolError('Donne etape, ou jour et remplace.');
    const tag = rayon ? tagOf((await read(loadFigures(mobileDb()))).tags, rayon).key : '';
    const found = check(
      await searchChoicesAction({ day: jour, out: remplace, tag, level: wanted, text: recherche }),
    );
    return `${count(found.total, 'question')} pour le ${dayTitle(jour).toLowerCase()}\n${list(
      found.questions,
      (q) =>
        [
          titleOf(q),
          `réponse ${quoted(q.good)}`,
          levelName(q.level),
          ...choiceWarnings(q, jour),
          q.id,
        ].join(' | '),
      { total: found.total, empty: 'Aucune question.' },
    )}`;
  },
});

const seriesQuiz = defineTool({
  name: 'series_quiz',
  title: 'Voir les séries de jours',
  description:
    'Les séries de jours de l’app en totaux, le rappel du soir et les journées protégées.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const o = await streaks();
    return [
      fields([
        [
          'La série',
          o.open
            ? 'compte en ce moment'
            : 'ne compte pas : il lui faut les quiz et son propre interrupteur',
        ],
        ['Trois jours ou plus', o.three],
        ['Sept jours ou plus', o.seven],
        ['Trente jours ou plus', o.thirty],
        ['La plus longue', `${count(o.longest, 'jour')}, record ${o.best}`],
        ['Arrêtées à trois jours, compte pas gardé', o.waiting],
        ['Jokers servis hier', o.jokers_yesterday],
        ['Rappel du soir accepté', count(o.reminders_on, 'membre')],
      ]),
      playedText(o),
      remindersText(o),
      `Journées protégées\n${list(o.protected, (p) => `${protectedSpan(p, o.today)} : ${quoted(protectedReason(p))}`, { empty: 'Aucune.' })}`,
    ]
      .filter(Boolean)
      .join('\n');
  },
});

async function streaks() {
  const overview = await loadStreakOverview(mobileDb());
  if (!overview) throw new ToolError('La base de l’app n’a pas encore les séries.');
  return overview;
}

// ------------------------------------------------------------------ les questions

const answer = z.string().trim().max(200);

/** Des fiches du catalogue, par leur identifiant ou leur titre exact. */
async function worksOf(wanted: readonly string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const work of wanted) {
    if (z.guid().safeParse(work).success) {
      ids.push(work);
      continue;
    }
    const { works } = check(await searchWorksAction(work));
    const same = works.filter((w) => plain(w.title) === plain(work));
    if (same.length !== 1) {
      throw new ToolError(
        `${same.length ? 'Plusieurs fiches portent ce titre' : 'Aucune fiche à ce titre exact'} : ${quoted(work)}. ${works.length ? `Donne l’identifiant : ${works.map((w) => `${w.title}, ${w.detail} (${w.id})`).join(' ; ')}.` : 'Cherche-la avec catalogue.'}`,
      );
    }
    ids.push(same[0]!.id);
  }
  return ids;
}

const enregistrerQuestion = defineTool({
  name: 'enregistrer_question',
  title: 'Écrire ou corriger une question de quiz',
  description:
    'Ajoute une question à la réserve, ou change les champs donnés si id est fourni. Prête, elle peut sortir dans le quiz du jour et les étapes : il lui faut quatre réponses, un niveau, un rayon et une source vérifiée.',
  level: 'write',
  input: z.strictObject({
    id: id('de la question à corriger').optional(),
    question: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .optional()
      .describe(`${PROMPT_MAX} signes au plus une fois prête`),
    emojis: z.string().trim().max(400).optional().describe(`${EMOJIS_MAX} signes au plus`),
    bonne: answer
      .optional()
      .describe(`La bonne réponse, ${ANSWER_MAX} signes au plus une fois prête`),
    mauvaises: z.array(answer).length(3).optional().describe('Les trois autres réponses'),
    phrase: z
      .string()
      .trim()
      .max(300)
      .optional()
      .describe(`Montrée après la réponse, ${NOTE_MAX} signes au plus une fois prête`),
    niveau: level
      .optional()
      .describe(
        'doux : un curieux trouve ; releve : il faut l’avoir vu ; epice : il faut l’avoir aimé',
      ),
    etiquettes: z
      .array(z.string().trim().min(1).max(60))
      .max(14)
      .optional()
      .describe('Rayons et angles, par leur nom, la liste complète'),
    oeuvres: z
      .array(z.string().trim().min(1).max(120))
      .max(20)
      .optional()
      .describe('Fiches du catalogue, par identifiant ou titre exact, la liste complète'),
    sources: z
      .array(z.string().trim().max(2000))
      .max(SOURCES_MAX)
      .optional()
      .describe('Pages https:// où la réponse a été vérifiée, la liste complète'),
    statut: z
      .enum(['prete', 'a_verifier'])
      .optional()
      .describe('a_verifier par défaut pour une nouvelle question'),
  }),
  covers: ['quiz/actions.ts#saveQuestionAction', 'quiz/actions.ts#searchWorksAction'],
  async run({ id: questionId, statut, ...args }) {
    if (questionId) needOne({ statut, ...args });
    const { tags } = await read(loadFigures(mobileDb()));
    const before = questionId ? await questionOf(questionId) : null;
    const content = patch(before?.content ?? EMPTY_CONTENT, {
      prompt: args.question,
      emojis: args.emojis,
      good: args.bonne,
      wrong: args.mauvaises as QuizContent['wrong'] | undefined,
      note: args.phrase,
      level: args.niveau && LEVELS[args.niveau],
      tags: args.etiquettes?.map((t) => tagOf(tags, t).key),
      items: args.oeuvres && (await worksOf(args.oeuvres)),
      sources: args.sources,
    });
    const status: QuizStatus = statut ? STATUSES[statut] : (before?.status ?? 'to_check');
    if (status === 'doubt') {
      throw new ToolError(
        'Cette question est à trancher : dis avec statut si elle est prête ou à vérifier.',
      );
    }
    const shelves = new Set(tags.filter((t) => t.kind === 'shelf').map((t) => t.key));
    const problems = problemsSentence(quizProblems(content, status === 'ready', shelves));
    if (problems) throw new ToolError(`Rien n’est enregistré. ${problems}`);
    if (
      before &&
      before.status === status &&
      JSON.stringify(payloadOf(content)) === JSON.stringify(payloadOf(before.content))
    ) {
      return { text: 'Rien n’a changé : la question avait déjà ces valeurs.', unchanged: true };
    }
    const saved = must(
      await saveQuestionAction({
        id: before?.id ?? null,
        revision: before?.revision ?? null,
        status: status as Exclude<QuizStatus, 'doubt'>,
        content,
        label: content.prompt.slice(0, 300),
        queue: null,
      }),
    );
    return {
      text: `Question ${before ? 'corrigée' : 'ajoutée'}, ${lower(STATUS_LABELS[status])}.\n${questionText(await questionOf(saved.id), tags)}`,
      target: content.prompt.slice(0, 300),
      details: { id: saved.id },
    };
  },
});

const GESTURES = ['accepter', 'garder', 'ecarter', 'a_verifier', 'relue', 'niveau'] as const;

const trancherQuestions = defineTool({
  name: 'trancher_questions',
  title: 'Trancher, relire ou reclasser des questions',
  description:
    'Décide pour des questions de la réserve, une par une. accepter : ce que Claude proposait lors de sa vérification ; garder : telle quelle, prête ; ecarter : ne sort plus ; a_verifier ; relue : une question prête, lue par la personne et bonne ; niveau : seul le niveau change. Suit la décision de la personne, jamais la tienne.',
  level: 'write',
  input: z.strictObject({
    questions: z
      .array(
        z.strictObject({
          id: id('de la question'),
          geste: z.enum(GESTURES),
          niveau: level.optional(),
        }),
      )
      .min(1)
      .max(40),
  }),
  covers: ['quiz/actions.ts#reviewQuestionAction', 'quiz/actions.ts#setQuestionLevelAction'],
  async run({ questions: given }) {
    for (const g of given) {
      if ((g.geste === 'niveau') !== (g.niveau !== undefined)) {
        throw new ToolError('niveau se donne avec le geste niveau, et seulement avec lui.');
      }
    }
    const done: string[] = [];
    const failed: string[] = [];
    for (const { id: questionId, geste, niveau } of given) {
      const q = await questionOf(questionId).catch((error: unknown) => {
        if (error instanceof ToolError) return null;
        throw error;
      });
      const name = q ? titleOf(q.content) : questionId;
      const result = q
        ? await decide(q, geste, niveau)
        : ({ ok: false, error: 'introuvable' } as const);
      if (!result.ok) failed.push(`${name} : ${result.error}`);
      else done.push(`${name} : ${must(result).what}`);
    }
    if (done.length === 0) throw new ToolError(`Rien n’est fait.\n${list(failed, (f) => f)}`);
    return {
      text: [
        list(done, (d) => d),
        ...(failed.length ? ['Pas faites', list(failed, (f) => f)] : []),
      ].join('\n'),
      target: count(done.length, 'question'),
      details: { faites: done.length, refusees: failed.length },
    };
  },
});

type Decided = { ok: true; what: string } | { ok: false; error: string };

/** Les mêmes décisions que les files « À trancher » et « À relire » de l'écran. */
async function decide(
  q: QuizQuestion,
  geste: (typeof GESTURES)[number],
  niveau: LevelKey | undefined,
): Promise<Decided> {
  const target = { id: q.id, revision: q.revision };
  const label = q.content.prompt.slice(0, 300);
  if (geste === 'niveau') {
    const next = LEVELS[niveau!];
    if (q.content.level === next) return { ok: false, error: `déjà ${lower(levelName(next))}` };
    const res = await setQuestionLevelAction({ ...target, level: next, label });
    return res.ok ? { ok: true, what: `niveau ${lower(levelName(next))}` } : res;
  }
  if (geste === 'relue') {
    if (q.status !== 'ready') return { ok: false, error: 'seule une question prête se relit' };
    if (q.review && !q.reports) return { ok: false, error: 'déjà relue' };
    const res = await reviewQuestionAction({ ...target, reviewed: true });
    return res.ok ? { ok: true, what: 'relue' } : res;
  }
  const kind = proposalKind(q);
  if (geste === 'accepter' && kind === 'none')
    return { ok: false, error: 'rien n’est proposé pour elle' };
  const status =
    geste === 'ecarter' || (geste === 'accepter' && kind === 'discard')
      ? 'discarded'
      : geste === 'a_verifier'
        ? 'to_check'
        : 'ready';
  if (q.status === status && !q.reports)
    return { ok: false, error: `déjà ${lower(STATUS_LABELS[status])}` };
  // « Garder » reprend aussi le niveau ou la source trouvés en la vérifiant.
  const proposed = geste === 'accepter' || kind === 'keep';
  const res = await saveQuestionAction({
    ...target,
    status,
    content: status !== 'ready' ? null : proposed ? withProposal(q.content, q.proposal) : q.content,
    label,
    queue: q.status === 'doubt' || q.reports ? 'decide' : null,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    what: status === 'ready' ? 'prête' : status === 'discarded' ? 'écartée' : 'remise à vérifier',
  };
}

// ------------------------------------------------------------------ les étapes et les thèmes

const DRAFT = 'brouillon';
const NOW = 'maintenant';

const enregistrerEtape = defineTool({
  name: 'enregistrer_etape_quiz',
  title: 'Construire ou programmer une étape de quiz',
  description:
    'Crée une étape d’un thème (theme et niveau), ou change celle de id : questions, nom, sortie. Une étape sort avec huit questions prêtes, le jeudi à 18 h d’habitude. Prendre une question d’une étape à venir la change là-bas : choix_quiz le dit avant.',
  level: 'write',
  input: z.strictObject({
    id: id('de l’étape à changer').optional(),
    theme: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .optional()
      .describe('Pour une nouvelle étape, nom ou clé'),
    niveau: level.optional().describe('Pour une nouvelle étape'),
    questions: z
      .array(z.guid())
      .max(STEP_SIZE)
      .optional()
      .describe('La liste complète, dans l’ordre où elles se jouent'),
    completer: z
      .boolean()
      .default(false)
      .describe('Remplir les places vides avec des questions libres'),
    nom: z
      .string()
      .trim()
      .max(STEP_NAME_MAX)
      .optional()
      .describe('Facultatif, vide pour revenir au numéro'),
    sortie: z
      .string()
      .trim()
      .max(20)
      .optional()
      .describe(`${DRAFT}, ${NOW}, ou une date en heure de Paris, 2027-01-07T18:00`),
  }),
  covers: [
    'quiz/etapes/actions.ts#createStepAction',
    'quiz/etapes/actions.ts#saveStepQuestionsAction',
    'quiz/etapes/actions.ts#fillStepAction',
    'quiz/etapes/actions.ts#nameStepAction',
    'quiz/etapes/actions.ts#releaseStepAction',
  ],
  async run({ id: stepId, theme: wanted, niveau, questions, completer, nom, sortie }) {
    const release =
      sortie === undefined
        ? null
        : sortie === DRAFT
          ? ({ when: 'draft' } as const)
          : sortie === NOW
            ? ({ when: 'now' } as const)
            : ({ when: 'date', at: fromParis(sortie) } as const);
    if (questions && new Set(questions).size !== questions.length) {
      throw new ToolError('Une question est donnée deux fois.');
    }
    if (stepId) {
      if (wanted || niveau)
        throw new ToolError('Le thème et le niveau d’une étape ne changent pas.');
      if (!completer) needOne({ questions, nom, sortie });
    }

    let current: string;
    if (stepId) current = (await stepOf(stepId)).id;
    else {
      if (!wanted || !niveau) throw new ToolError('Une nouvelle étape demande theme et niveau.');
      const { key } = tagOf((await read(loadBoard(mobileDb()))).themes, wanted);
      current = must(await createStepAction({ theme: key, level: LEVELS[niveau] as QuizLevel })).id;
    }
    const before = await stepOf(current);
    let { revision } = before;
    const said: string[] = [];
    const ids = before.questions.map((q) => q.id);
    if (questions && questions.join() !== ids.join()) {
      const res = must(await saveStepQuestionsAction({ id: current, revision, questions }));
      revision = res.revision;
      said.push(
        `Questions changées, ${questions.length} sur ${STEP_SIZE}.`,
        ...movedSentences(res.moved, before.theme.label),
      );
    }
    if (completer && (questions ?? ids).length < STEP_SIZE) {
      const res = must(await fillStepAction({ id: current, revision }));
      revision = res.revision;
      said.push(
        res.filled
          ? `${count(res.filled, 'question ajoutée', 'questions ajoutées')}.`
          : 'Aucune question libre pour les places vides.',
      );
    }
    if (nom !== undefined && nom !== (before.name ?? '')) {
      revision = must(await nameStepAction({ id: current, revision, name: nom })).revision;
      said.push(nom ? `Nommée ${quoted(nom)}.` : 'Nom retiré.');
    }
    const sameDate =
      release?.when === 'date' &&
      before.released_at !== null &&
      Date.parse(release.at) === Date.parse(before.released_at);
    if (release && !sameDate && !(release.when === 'draft' && !before.released_at)) {
      must(await releaseStepAction({ id: current, revision, ...release }));
      said.push(
        release.when === 'draft'
          ? 'Redevenue un brouillon.'
          : release.when === 'now'
            ? 'En ligne maintenant.'
            : `Sort ${onMoment(release.at)}.`,
      );
    }
    if (stepId && said.length === 0) {
      return { text: 'Rien n’a changé : l’étape était déjà comme ça.', unchanged: true };
    }
    const after = await stepOf(current);
    return {
      text: [stepId ? 'Étape changée.' : 'Étape créée.', ...said, '', stepText(after)].join('\n'),
      target: `${after.theme.label}, ${levelName(after.level)}, ${stepTitle(after)}`,
      details: { etape: current },
    };
  },
});

const enregistrerOeuvre = defineTool({
  name: 'enregistrer_oeuvre_quiz',
  title: 'Ranger des fiches dans une œuvre de quiz',
  description:
    'Crée une œuvre qui a son quiz, ou change celle de oeuvre : nom, fiches du catalogue, image, visible ou masquée. Réunis les fiches d’un même univers : un livre et son film. Les étapes se font toutes seules, huit questions à la fois ; celles qu’on a jouées ne bougent plus.',
  level: 'write',
  input: z.strictObject({
    oeuvre: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .optional()
      .describe('Nom ou identifiant de l’œuvre à changer. Absent : une nouvelle'),
    nom: z.string().trim().min(1).max(WORK_NAME_MAX).optional().describe('Son nom dans l’app'),
    fiches: z
      .array(z.guid())
      .min(1)
      .max(WORK_ITEMS_MAX)
      .optional()
      .describe('La liste complète des fiches du catalogue, trouvées avec catalogue'),
    image: id('de la fiche qui prête son image').optional(),
    masquee: z.boolean().optional().describe('true : elle quitte l’app. false : elle y revient'),
  }),
  covers: ['quiz/oeuvres/actions.ts#saveWorkAction', 'quiz/oeuvres/actions.ts#hideWorkAction'],
  async run({ oeuvre, nom, fiches, image, masquee }) {
    const before = oeuvre ? await workOf(oeuvre) : null;
    if (before) needOne({ nom, fiches, image, masquee });
    else if (!nom || !fiches) throw new ToolError('Une nouvelle œuvre demande nom et fiches.');

    const held = before?.items.map((i) => i.id) ?? [];
    const items = fiches ?? held;
    if (new Set(items).size !== items.length) {
      throw new ToolError('Une fiche est donnée deux fois.');
    }
    if (image && !items.includes(image)) {
      throw new ToolError('L’image vient d’une des fiches de l’œuvre.');
    }
    const name = nom ?? before?.name ?? '';
    const cover = coverOf({ items, cover: image ?? before?.cover ?? null });
    const sameItems = held.length === items.length && items.every((i) => held.includes(i));
    const said: string[] = [];
    let current = before && { id: before.id, revision: before.revision };
    if (
      !before ||
      name !== before.name ||
      !sameItems ||
      cover !== coverOf({ items: held, cover: before.cover })
    ) {
      current = must(
        await saveWorkAction({
          id: before?.id ?? null,
          revision: before?.revision ?? null,
          name,
          items,
          cover,
        }),
      );
      said.push(before ? 'Œuvre changée.' : 'Œuvre créée.');
    }
    if (current && masquee !== undefined && masquee !== Boolean(before?.hidden_at)) {
      must(await hideWorkAction({ ...current, hidden: masquee }));
      said.push(masquee ? 'Elle a quitté l’app.' : 'Elle est de retour dans l’app.');
    }
    if (!current || said.length === 0) {
      return { text: 'Rien n’a changé : l’œuvre était déjà comme ça.', unchanged: true };
    }
    return {
      text: [...said, '', await workText(await workOf(current.id))].join('\n'),
      target: name,
      details: { oeuvre: current.id },
    };
  },
});

const reglerThemes = defineTool({
  name: 'regler_themes_quiz',
  title: 'Ouvrir, fermer ou ranger les thèmes de quiz',
  description:
    'Ouvre un thème, tout de suite ou à une date, ou le ferme (il quitte l’app aussitôt) ; range les thèmes ; ou décale d’une semaine tout ce qui n’est pas encore sorti. Un thème s’ouvre avec trois étapes.',
  level: 'write',
  input: z.strictObject({
    theme: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .optional()
      .describe('Nom ou clé du thème à ouvrir ou fermer'),
    ouverture: z
      .string()
      .trim()
      .max(20)
      .optional()
      .describe(`${NOW}, ferme, ou une date en heure de Paris, 2027-01-07T18:00`),
    ordre: z
      .array(z.string().trim().min(1).max(60))
      .min(1)
      .max(60)
      .optional()
      .describe('Thèmes à mettre en tête, dans cet ordre. Les autres suivent'),
    decaler: z.enum(['une_semaine_plus_tard', 'une_semaine_plus_tot']).optional(),
  }),
  covers: [
    'quiz/themes/actions.ts#setThemeOpenAction',
    'quiz/themes/actions.ts#sortThemesAction',
    'quiz/themes/actions.ts#shiftReleasesAction',
  ],
  async run({ theme, ouverture, ordre, decaler }) {
    needOne({ theme, ouverture, ordre, decaler });
    if ((theme === undefined) !== (ouverture === undefined)) {
      throw new ToolError('theme et ouverture vont ensemble.');
    }
    const { themes } = await read(loadBoard(mobileDb()));
    const opened = theme ? tagOf(themes, theme) : null;
    const at =
      ouverture && ouverture !== NOW && ouverture !== 'ferme' ? fromParis(ouverture) : null;
    const first = ordre ? [...new Set(ordre.map((t) => tagOf(themes, t).key))] : null;
    const keys = themes.map((t) => t.key);
    const next = first && [...first, ...keys.filter((k) => !first.includes(k))];

    const said: string[] = [];
    if (opened && !sameOpening(opened, ouverture!, at)) {
      must(
        await setThemeOpenAction(
          at
            ? { theme: opened.key, when: 'date', at }
            : { theme: opened.key, when: ouverture === NOW ? 'now' : 'closed' },
        ),
      );
      said.push(
        `${opened.label} ${at ? `ouvre ${onMoment(at)}` : ouverture === NOW ? 'est ouvert' : 'est fermé'}.`,
      );
    }
    if (next && next.join() !== keys.join()) {
      must(await sortThemesAction(next));
      said.push(
        `Nouvel ordre : ${next.map((k) => themes.find((t) => t.key === k)!.label).join(', ')}.`,
      );
    }
    if (decaler) {
      const weeks = decaler === 'une_semaine_plus_tard' ? 1 : -1;
      const { moved } = must(await shiftReleasesAction(weeks));
      said.push(
        `${count(moved, 'sortie décalée', 'sorties décalées')} d’une semaine, ${weeks > 0 ? 'plus tard' : 'plus tôt'}.`,
      );
    }
    if (said.length === 0)
      return { text: 'Rien n’a changé : les thèmes étaient déjà comme ça.', unchanged: true };
    return { text: said.join('\n'), target: opened?.label ?? 'Thèmes' };
  },
});

function sameOpening(
  theme: QuizBoardJson['themes'][number],
  ouverture: string,
  at: string | null,
): boolean {
  if (ouverture === NOW) return theme.open;
  if (!at) return !theme.open && theme.opens_at === null;
  return theme.opens_at !== null && Date.parse(theme.opens_at) === Date.parse(at);
}

const choisirQuizDuJour = defineTool({
  name: 'choisir_quiz_du_jour',
  title: 'Choisir le quiz d’un jour à venir',
  description:
    'Remplace des questions du quiz d’un jour à venir, en choisit les huit, ou le laisse se recomposer tout seul. Celui d’aujourd’hui ne change plus.',
  level: 'write',
  input: z.strictObject({
    jour: z.string().refine(isDay, '2026-12-21 attendu'),
    remplacer: z
      .array(z.strictObject({ enlever: z.guid(), mettre: z.guid() }))
      .min(1)
      .max(8)
      .optional()
      .describe('Une question à la place d’une autre ; choix_quiz en propose'),
    questions: z.array(z.guid()).length(8).optional().describe('Les huit, dans l’ordre'),
    recomposer: z.boolean().default(false),
  }),
  covers: ['quiz/jour/actions.ts#saveDayAction'],
  async run({ jour, remplacer, questions, recomposer }) {
    if (
      [remplacer, questions, recomposer || undefined].filter((v) => v !== undefined).length !== 1
    ) {
      throw new ToolError('Donne remplacer, questions ou recomposer : un seul des trois.');
    }
    const before = await dayOf(jour);
    if (before.is_today)
      throw new ToolError('Le quiz d’aujourd’hui est commencé : il ne se change plus.');
    const ids = before.questions.map((q) => q.id);
    const unknown = remplacer?.filter((r) => !ids.includes(r.enlever)) ?? [];
    if (unknown.length)
      throw new ToolError(`Pas dans ce quiz : ${unknown.map((r) => r.enlever).join(', ')}`);
    const next =
      questions ??
      (remplacer ? ids.map((q) => remplacer.find((r) => r.enlever === q)?.mettre ?? q) : null);
    if (next && new Set(next).size !== next.length)
      throw new ToolError('Une question y serait deux fois.');
    if (next?.join() === ids.join())
      return { text: 'Rien n’a changé : c’était déjà ce quiz.', unchanged: true };
    must(await saveDayAction({ day: jour, revision: before.revision, questions: next }));
    const after = await dayOf(jour);
    return {
      text: `Quiz du ${dayTitle(jour).toLowerCase()} ${next ? 'choisi' : 'recomposé'}\n${list(after.questions, (q) => `${titleOf(q)} | réponse ${quoted(q.good)} | ${levelName(q.level)}`)}`,
      target: jour,
    };
  },
});

const protegerJournee = defineTool({
  name: 'proteger_journee',
  title: 'Protéger une journée de la série',
  description:
    'Après une panne de l’app : ce jour-là ne coûte de série à personne, et chacun retrouve la sienne et son joker.',
  level: 'yes',
  input: z.strictObject({
    jour: z.string().refine(isDay, '2026-12-21 attendu'),
    raison: z.string().trim().min(1).max(PROTECT_REASON_MAX).describe('Gardée au back-office'),
  }),
  covers: ['quiz/series/actions.ts#protectDayAction'],
  async preview({ jour, raison }) {
    const { today, protected: spans } = await streaks();
    const oldest = oldestProtectable(today);
    if (jour > today || jour < oldest) {
      throw new ToolError(`Choisis aujourd’hui ou un jour passé, pas avant le ${day(oldest)}.`);
    }
    if (spans.some((p) => p.first_day <= jour && jour <= (p.last_day ?? today))) {
      throw new ToolError('Cette journée est déjà protégée. series_quiz les montre toutes.');
    }
    return {
      title: `Protéger le ${dayTitle(jour).toLowerCase()}`,
      lines: [
        [
          'Effet',
          'ce jour-là ne casse la série de personne, et les jokers qu’il a pris sont rendus',
        ],
        ['Raison, gardée au back-office', quoted(raison)],
      ],
      warning: 'Une protection ne se retire pas.',
    };
  },
  async run({ jour, raison }) {
    must(await protectDayAction({ day: jour, reason: raison }));
    return { text: `${dayTitle(jour)} est protégé.`, target: jour };
  },
});

export const QUIZ_TOOLS: readonly ToolDef[] = [
  quiz,
  questionsQuiz,
  etapesQuiz,
  oeuvresQuiz,
  quizDuJour,
  choixQuiz,
  seriesQuiz,
  enregistrerQuestion,
  trancherQuestions,
  enregistrerEtape,
  enregistrerOeuvre,
  reglerThemes,
  choisirQuizDuJour,
  protegerJournee,
];

export const QUIZ_DELETIONS: Record<string, Deletion> = {
  etape_quiz: {
    label: 'une étape de quiz que personne n’a jouée',
    covers: ['quiz/etapes/actions.ts#deleteStepAction'],
    async preview(stepId) {
      const step = await stepOf(stepId);
      if (step.played)
        throw new ToolError('Quelqu’un a déjà joué cette étape : elle garde sa place.');
      return {
        title: `Retirer l’étape ${stepTitle(step)} du thème ${step.theme.label}`,
        lines: [
          ['Niveau', levelName(step.level)],
          ['État', STEP_BADGES[step.state].label],
          ['Sortie', step.released_at ? when(step.released_at) : 'pas de date'],
          ['Questions, de nouveau libres', String(step.questions.length)],
        ],
        warning: step.released_at
          ? 'Les étapes suivantes de ce niveau avancent d’un numéro.'
          : undefined,
      };
    },
    async run(stepId) {
      const step = await stepOf(stepId);
      must(await deleteStepAction({ id: stepId, revision: step.revision }));
      return {
        text: `Étape retirée : ${step.theme.label}, ${levelName(step.level)}, ${stepTitle(step)}. Ses questions sont libres.`,
        target: stepTitle(step),
      };
    },
  },
};
