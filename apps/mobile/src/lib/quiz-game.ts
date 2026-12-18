import {
  HEAT_LABELS,
  onQuizDay,
  quizMonthDay,
  type QuizHeat,
  type QuizLevel,
  type QuizTheme,
} from './quiz';

/**
 * Une partie de quiz, chantier 58 (§3.3 de `docs/UX-58-LES-QUIZ.md`) : où l'on en
 * est, ce qui vient ensuite, et ce qui se dit. Pur, testé sous `node:test`.
 *
 * La base tire les questions et corrige (D3, D12). Ici, rien ne sait la bonne
 * réponse avant elle : une question la porte seulement une fois répondue.
 */

// ─── Ce que rend la base (`quiz_start`, `quiz_answer`, `quiz_review`) ──────

export type QuizQuestion = {
  id: string;
  prompt: string;
  emojis: string | null;
  /** La clé de son rayon, pour sa couleur ; celui du thème quand le thème en est un. */
  shelf: string | null;
  /** Les quatre réponses, mélangées par la base, dans le même ordre toute la partie. */
  choices: string[];
  /** La première réponse donnée, et si elle était juste : c'est elle qui compte (D16). */
  picked: string | null;
  right: boolean | null;
  /** Ratée, puis rattrapée, ou retirée de la réserve entre-temps. */
  fixed: boolean;
  good: string | null;
  note: string | null;
};

export type QuizRun = {
  id: string;
  /** `work` : une étape d'une œuvre ; `bento` : huit questions sur ses cases (60). */
  kind: 'daily' | 'theme' | 'work' | 'bento';
  day: string | null;
  theme: string | null;
  level: QuizHeat | null;
  step: number | null;
  /** Le nom de l'étape, quand elle en a un (65). */
  name: string | null;
  work: { id: string; name: string } | null;
  /** De qui est le bento ; nul quand il a été supprimé depuis. */
  bento: { id: string; mine: boolean; pseudo: string | null } | null;
  finished: boolean;
  score: number | null;
  questions: QuizQuestion[];
};

/** Les refus attendus, rendus en clair par la base (§5.2). */
export const QUIZ_REFUSALS = [
  'quiz_closed',
  'quiz_step_locked',
  'quiz_theme_closed',
  'quiz_work_closed',
  'quiz_bento_closed',
  'quiz_empty',
  'quiz_run_not_found',
  'quiz_report_unseen',
  'quiz_report_too_many',
] as const;
export type QuizRefusal = (typeof QUIZ_REFUSALS)[number];

/** Le verdict d'une réponse. `again` : les ratées qui restent à rattraper. */
export type QuizVerdict = {
  counted: 'first' | 'again' | 'already';
  right: boolean;
  picked: string | null;
  good: string;
  note: string | null;
  unanswered: number;
  again: string[];
  finished: boolean;
  score: number | null;
};

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((v) => text(v) ?? []) : [];
const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;

/** Le refus d'une réponse de la base, quand c'en est un. */
export function quizRefusal(raw: unknown): QuizRefusal | null {
  const error = isRow(raw) ? raw.error : null;
  return QUIZ_REFUSALS.find((refusal) => refusal === error) ?? null;
}

function parseQuestion(row: unknown): QuizQuestion | null {
  if (!isRow(row)) return null;
  const id = text(row.id);
  const prompt = text(row.prompt);
  const choices = texts(row.choices);
  if (!id || !prompt || choices.length < 2) return null;
  const right = typeof row.right === 'boolean' ? row.right : null;
  return {
    id,
    prompt,
    choices,
    right,
    emojis: text(row.emojis),
    shelf: text(row.shelf),
    picked: text(row.picked),
    fixed: row.fixed === true,
    good: right === null ? null : text(row.good),
    note: right === null ? null : text(row.note),
  };
}

const RUN_KINDS = ['daily', 'theme', 'work', 'bento'] as const;

function parseWork(raw: unknown): QuizRun['work'] {
  if (!isRow(raw)) return null;
  const id = text(raw.id);
  const name = text(raw.name);
  return id && name ? { id, name } : null;
}

function parseBento(raw: unknown): QuizRun['bento'] {
  if (!isRow(raw)) return null;
  const id = text(raw.id);
  return id ? { id, mine: raw.mine === true, pseudo: text(raw.pseudo) } : null;
}

/** Une partie, contrôlée. Une seule question illisible, et elle ne se joue pas. */
export function parseQuizRun(raw: unknown): QuizRun | null {
  const run = isRow(raw) ? raw.run : null;
  if (!isRow(run) || !Array.isArray(run.questions)) return null;
  const id = text(run.id);
  const questions = run.questions.map(parseQuestion);
  if (!id || questions.length === 0 || questions.includes(null)) return null;
  const level = run.level;
  return {
    id,
    kind: RUN_KINDS.find((kind) => kind === run.kind) ?? 'theme',
    day: text(run.day),
    theme: text(run.theme),
    level: level === 1 || level === 2 || level === 3 ? level : null,
    step: whole(run.step),
    name: text(run.name),
    work: parseWork(run.work),
    bento: parseBento(run.bento),
    finished: run.finished === true,
    score: whole(run.score),
    questions: questions as QuizQuestion[],
  };
}

export function parseQuizVerdict(raw: unknown): QuizVerdict | null {
  if (!isRow(raw)) return null;
  const { counted } = raw;
  const good = text(raw.good);
  if (counted !== 'first' && counted !== 'again' && counted !== 'already') return null;
  if (!good || typeof raw.right !== 'boolean') return null;
  return {
    counted,
    good,
    right: raw.right,
    picked: text(raw.picked),
    note: text(raw.note),
    unanswered: whole(raw.unanswered) ?? 0,
    again: texts(raw.again),
    finished: raw.finished === true,
    score: whole(raw.score),
  };
}

// ─── La partie ─────────────────────────────────────────────────────────────

/**
 * Où l'on en est. Un premier tour des questions, puis autant de tours qu'il en
 * faut pour les ratées (D16). `again` les annonce entre deux tours.
 */
export type QuizGame = {
  run: QuizRun;
  /** Les questions du tour, dans l'ordre, et celle où l'on en est. */
  round: { kind: 'first' | 'again'; ids: string[]; at: number };
  stage: 'question' | 'verdict' | 'again' | 'done';
  /** Le verdict à l'écran, celui de la question en cours. */
  verdict: QuizVerdict | null;
};

const unanswered = (run: QuizRun) => run.questions.filter((q) => q.right === null);
const missed = (run: QuizRun) => run.questions.filter((q) => q.right === false && !q.fixed);

/**
 * La partie telle que la base la rend, neuve ou laissée en route : à la première
 * question sans réponse, aux ratées s'il ne reste qu'elles, ou à la fin.
 */
export function openGame(run: QuizRun): QuizGame {
  const ids = run.questions.map((q) => q.id);
  const at = run.questions.findIndex((q) => q.right === null);
  const left = missed(run);
  if (!run.finished && at >= 0) {
    return { run, round: { kind: 'first', ids, at }, stage: 'question', verdict: null };
  }
  const again = { kind: 'again' as const, ids: left.map((q) => q.id), at: 0 };
  return {
    run,
    round: again,
    stage: run.finished || left.length === 0 ? 'done' : 'again',
    verdict: null,
  };
}

/**
 * La même, avec une réponse touchée dont on n'a pas vu le bilan, l'app fermée avant le
 * retour du réseau : on se retrouve devant sa question, réponse choisie (§5.3). Déjà
 * reçue par la base, elle n'y est pas recomptée, et son bilan revient quand même. Nulle
 * quand elle n'attend plus rien.
 */
export function reopenGame(run: QuizRun, question: string): QuizGame | null {
  const asked = run.questions.find((q) => q.id === question);
  if (!asked || run.finished) return null;
  const over = unanswered(run).length === 0;
  if (over && asked.right === false) {
    // Une ratée ne se rattrape qu'une fois toutes les questions vues.
    const ids = missed(run).map((q) => q.id);
    if (!ids.includes(question)) return null;
    const round = { kind: 'again' as const, ids, at: ids.indexOf(question) };
    return { run, round, stage: 'question', verdict: null };
  }
  const ids = run.questions.map((q) => q.id);
  const round = { kind: 'first' as const, ids, at: ids.indexOf(question) };
  return { run, round, stage: 'question', verdict: null };
}

/** La question à l'écran ; aucune entre deux tours et à la fin. */
export function currentQuestion(game: QuizGame): QuizQuestion | null {
  if (game.stage !== 'question' && game.stage !== 'verdict') return null;
  const id = game.round.ids[game.round.at];
  return game.run.questions.find((q) => q.id === id) ?? null;
}

/** Le verdict arrive : la question se remplit, le bilan se montre. */
export function applyVerdict(game: QuizGame, id: string, verdict: QuizVerdict): QuizGame {
  const first = game.round.kind === 'first';
  const questions = game.run.questions.map((q) => {
    const answered = q.id !== id ? q : { ...q, good: verdict.good, note: verdict.note };
    const next =
      q.id === id && first
        ? { ...answered, picked: verdict.picked, right: verdict.right }
        : answered;
    // Ce qui reste à rattraper se lit dans la base : une ratée retirée n'y est plus.
    return next.right === false ? { ...next, fixed: !verdict.again.includes(next.id) } : next;
  });
  return {
    ...game,
    run: {
      ...game.run,
      questions,
      finished: verdict.finished,
      score: verdict.score ?? game.run.score,
    },
    stage: 'verdict',
    verdict,
  };
}

/**
 * La base en sait plus que cet écran : le même compte a répondu sur un autre
 * téléphone. La partie est à relire avant la suite (§5.3).
 */
export function isBehind(game: QuizGame, verdict: QuizVerdict): boolean {
  return unanswered(game.run).length !== verdict.unanswered;
}

/** Après le verdict : la suivante, les ratées à rattraper, ou la fin. */
export function nextStep(game: QuizGame): QuizGame {
  const { run, round } = game;
  const at = round.ids.findIndex(
    (id, index) =>
      index > round.at &&
      (round.kind === 'again'
        ? missed(run).some((q) => q.id === id)
        : unanswered(run).some((q) => q.id === id)),
  );
  if (!run.finished && at >= 0) {
    return { run, round: { ...round, at }, stage: 'question', verdict: null };
  }
  return openGame(run);
}

/** « La rejouer » : le tour des ratées commence. */
export function startAgain(game: QuizGame): QuizGame {
  return { ...game, stage: 'question', verdict: null };
}

/**
 * La question a changé pendant qu'on la lisait (§5.3) : la partie reprend avec sa
 * nouvelle version, à la même place.
 */
export function adoptRun(game: QuizGame, run: QuizRun): QuizGame {
  const id = game.round.ids[game.round.at];
  if (game.round.kind === 'again' && missed(run).some((q) => q.id === id)) {
    return { ...game, run, stage: 'question', verdict: null };
  }
  return openGame(run);
}

/** La barre du haut : la question en cours, sur combien, et combien de faites. */
export function gameProgress({ round, stage }: QuizGame): {
  at: number;
  total: number;
  done: number;
} {
  return {
    at: round.at + 1,
    total: round.ids.length,
    done: round.at + (stage === 'verdict' ? 1 : 0),
  };
}

// ─── Ce qui se dit ─────────────────────────────────────────────────────────

const NUMBERS = ['aucune', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];
const number = (n: number) => NUMBERS[n] ?? String(n);
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
const several = (n: number) => (n > 1 ? 's' : '');

/** Une réponse qui ne suit pas « C'était » : « Des ballons », « Dans l'espace », « Sauver sa sœur ». */
const AFTER_COLON =
  /^(?:(?:une?|des?|du|les?|la|ceux|celles?|celui|ils?|elles?|on|en|à|aux?|dans|avec|sans|pour|par|sur|sous|chez|son|sa|ses|leurs?|parce|quand)\s|[ldn][’']|\p{L}+(?:er|ir|re)\s(?:une?|des?|du|les?|la|son|sa|ses|l[’'])\s?)/iu;

/** « Bien vu ! », « C'était Tsugumi Ohba », ou « Réponse : Des ballons ». */
export function verdictTitle({ right, good }: Pick<QuizVerdict, 'right' | 'good'>): string {
  if (right) return 'Bien vu\u00a0!';
  return AFTER_COLON.test(good) ? `Réponse : ${good}` : `C’était ${good}`;
}

/** Le bouton du bilan : ce qui vient après. */
export function nextLabel(game: QuizGame): string {
  const next = nextStep(game);
  if (next.stage === 'question') return 'Question suivante';
  return next.stage === 'again' ? 'Continuer' : 'Voir mon score';
}

/** L'annonce des ratées : combien, et qu'on les rejoue. */
export function againMessage(game: QuizGame): { title: string; message: string; action: string } {
  const n = game.round.ids.length;
  return {
    title: `${capital(number(n))} question${several(n)} à\u00a0rattraper`,
    message: `On ${n > 1 ? 'les' : 'la'} rejoue, puis ton quiz est fini.`,
    action: `${n > 1 ? 'Les' : 'La'} rejouer`,
  };
}

export type QuizResult = {
  title: string;
  score: number;
  total: number;
  /** Une case par question, dans l'ordre : du premier coup, ou rattrapée. */
  cases: boolean[];
  /** « Sept du premier coup, une rattrapée. » */
  line: string;
};

/** La fin d'une partie. Le score est celui du premier coup (D16). */
export function quizResult(run: QuizRun): QuizResult {
  const cases = run.questions.map((q) => q.right === true);
  const score = run.score ?? cases.filter(Boolean).length;
  const total = cases.length;
  const perfect = score === total;
  return {
    title: resultTitle(run, perfect),
    score,
    total,
    cases,
    line: resultLine(score, total),
  };
}

function resultTitle(run: QuizRun, perfect: boolean): string {
  if (run.kind === 'daily') return 'Quiz du jour fini\u00a0!';
  if (run.kind === 'bento') {
    return `${bentoQuizName(run.bento)}${perfect ? ', sans faute\u00a0!' : ', fini\u00a0!'}`;
  }
  const step = `tape ${run.step ?? 1}${perfect ? ', sans faute\u00a0!' : ' finie\u00a0!'}`;
  return run.work ? `${run.work.name}, é${step}` : `É${step}`;
}

/** « Le quiz de ton bento », « Le quiz de @lea », et sans lui, « Le quiz du bento ». */
function bentoQuizName(bento: QuizRun['bento']): string {
  if (bento?.mine) return 'Le quiz de ton bento';
  return bento?.pseudo ? `Le quiz de @${bento.pseudo}` : 'Le quiz du bento';
}

function resultLine(score: number, total: number): string {
  if (score === total) return 'Sans une seule erreur. Chapeau.';
  const caught = total - score;
  if (score === 0) return 'Aucune du premier coup, mais toutes rattrapées.';
  return `${capital(number(score))} du premier coup, ${number(caught)} rattrapée${several(caught)}.`;
}

/**
 * Le message de « Partager mon score » (D11) : un onigiri par bonne réponse, des
 * baguettes pour une rattrapée, et l'adresse. Aucune réponse. Seulement pour le
 * quiz du jour, le seul que tout le monde a en commun.
 */
export function shareMessage(run: QuizRun): string | null {
  if (run.kind !== 'daily' || !run.day) return null;
  const { score, total, cases } = quizResult(run);
  return [
    `Quiz Bento Pop du ${quizMonthDay(run.day)}`,
    `${score} sur ${total}`,
    cases.map((right) => (right ? '🍙' : '🥢')).join(''),
    'bento-pop.com/quiz',
  ].join('\n');
}

export type StepEnd = {
  /** « Cinéma, doux. L'étape 5 est ouverte. » Une étape nommée dit son nom à la place. */
  message: string;
  /** L'étape à enchaîner, au même piment ou au suivant ; rien quand tout est fini. */
  next: { label: string; level: QuizHeat; step: number } | null;
};

/**
 * La fin d'une étape : ce qu'elle ouvre, ou le jour où la suite arrive (65-D4).
 * L'avancée lue avant la partie ne la compte pas encore, d'où `step`, qu'on vient
 * de finir.
 */
export function stepEnd(
  theme: Pick<QuizTheme, 'label' | 'levels'>,
  { level: heat, step, name }: { level: QuizHeat; step: number; name: string | null },
  score: number,
): StepEnd {
  const doneOf = (l: QuizLevel) => (l.level === heat ? Math.max(l.done, step) : l.done);
  const here = theme.levels.find((l) => l.level === heat);
  const place = name ?? `${theme.label}, ${HEAT_LABELS[heat].toLowerCase()}`;
  // Un nom peut finir par « ! » : pas de point de plus.
  const where = /[.!?…]$/.test(place) ? place : `${place}.`;
  if (!here) return { message: where, next: null };
  const open = doneOf(here) + 1;
  // Une étape rejouée : le meilleur score reste (D5).
  const best = here.best[step - 1];
  const kept =
    best && best.score > score ? `Ton meilleur score reste ${best.score} sur ${best.total}.` : null;
  if (open <= here.steps) {
    const opened =
      step === open - 1 ? `L’étape ${open} est ouverte.` : `Tu en es à l’étape ${open}.`;
    return {
      message: `${where} ${kept ?? opened}`,
      next: { label: `Étape ${open}`, level: heat, step: open },
    };
  }
  const last = here.soon
    ? `La suite arrive ${onQuizDay(here.soon.day)}.`
    : 'Toutes les étapes sont finies.';
  const hotter = theme.levels.find((l) => l.level > heat && l.done < l.steps);
  return {
    message: `${where} ${kept ?? last}`,
    next: hotter
      ? {
          label: `Passer au niveau ${HEAT_LABELS[hotter.level].toLowerCase()}`,
          level: hotter.level,
          step: hotter.done + 1,
        }
      : null,
  };
}

/** Les réponses à revoir : les ratées d'abord, puis les autres, dans l'ordre (§4). */
export function reviewQuestions(run: QuizRun): QuizQuestion[] {
  const answered = run.questions.filter((q) => q.right !== null);
  return [...answered.filter((q) => !q.right), ...answered.filter((q) => q.right)];
}

/** Ce que dit un refus à qui voulait jouer. `retry` quand un nouvel essai peut marcher. */
export function refusalMessage(refusal: QuizRefusal): {
  title?: string;
  message: string;
  retry: boolean;
} {
  switch (refusal) {
    case 'quiz_closed':
      return {
        title: 'Les quiz font une pause',
        message: 'Tes réponses sont gardées. Reviens bientôt.',
        retry: false,
      };
    case 'quiz_step_locked':
      return { message: 'Cette étape n’est pas encore ouverte.', retry: false };
    case 'quiz_theme_closed':
      return { message: 'Ce thème n’est pas ouvert.', retry: false };
    case 'quiz_work_closed':
      return { message: 'Cette œuvre n’a pas de quiz pour le moment.', retry: false };
    case 'quiz_bento_closed':
      return { message: 'Ce bento n’a pas de quiz pour le moment.', retry: false };
    case 'quiz_run_not_found':
      return { message: 'On ne retrouve plus cette partie.', retry: true };
    default:
      return {
        title: 'On manque de questions',
        message: 'L’équipe en prépare d’autres. Reviens bientôt.',
        retry: false,
      };
  }
}

// ─── L'écran de la question ────────────────────────────────────────────────

/**
 * Au-delà, une réponse, ou un seul de ses mots, ne tient plus dans une demi-largeur :
 * les quatre passent en liste.
 */
const LONG = { answer: 28, word: 13 };
/** Au-delà, les quatre prennent une taille en dessous. */
const MEDIUM = { answer: 22, word: 11 };

export function answerLayout(choices: readonly string[]): 'grid' | 'grid-small' | 'list' {
  const longest = (texts: readonly string[]) => Math.max(0, ...texts.map((t) => [...t].length));
  const answer = longest(choices);
  const word = longest(choices.flatMap((c) => c.split(/\s+/)));
  if (answer > LONG.answer || word > LONG.word) return 'list';
  return answer > MEDIUM.answer || word > MEDIUM.word ? 'grid-small' : 'grid';
}

/**
 * Une réponse trop large pour sa case, coupée là où ses deux lignes se valent : « Les
 * Dents / de la mer », pas « Les Dents de la / mer ». `width`, sa largeur sur une
 * ligne ; telle quelle quand elle tient, ou quand deux lignes ne suffisent pas.
 */
export function balancedAnswer(answer: string, width: number, room: number): string {
  if (width <= room || room <= 0) return answer;
  const sign = width / answer.length;
  let best: { at: number; longest: number } | null = null;
  for (let at = answer.indexOf(' '); at > 0; at = answer.indexOf(' ', at + 1)) {
    const longest = Math.max(at, answer.length - at - 1);
    if (!best || longest < best.longest) best = { at, longest };
  }
  // Une marge d'un signe : les lettres n'ont pas toutes la même largeur.
  if (!best || (best.longest + 1) * sign > room) return answer;
  return `${answer.slice(0, best.at)}\n${answer.slice(best.at + 1)}`;
}

/** Le trait d'union d'un verbe et de son pronom : « a-t-il », « est-ce ». */
const INVERSION = /-(?=(?:t-)?(?:ils?|elles?|on|ce|je|tu|nous|vous)(?!\p{L}))/giu;

/**
 * Une question dont « a-t-il » ne se coupe pas en bout de ligne, et n'y laisse pas
 * « il ? » tout seul. Pour l'œil seulement : le signe ajouté ne se voit pas, et le
 * lecteur d'écran garde la question telle quelle.
 */
export const gluedPrompt = (prompt: string): string => prompt.replace(INVERSION, '-\u2060');

/**
 * De combien faire défiler la question quand le bilan monte, pour que le bento reste
 * en vue au-dessus de lui : « le bento remonte sur un petit téléphone » (§4). S'il est
 * trop grand, en texte agrandi, c'est la bonne réponse qui le reste.
 */
export function verdictScroll({
  frame,
  panel,
  top,
  height,
  good,
}: {
  /** La hauteur de ce qui défile, et celle du bilan posé dessus. */
  frame: number;
  panel: number;
  /** Où commence le bento, et sa hauteur. */
  top: number;
  height: number;
  /** La bonne réponse, dans le bento. */
  good: { top: number; bottom: number };
}): number {
  const air = 16;
  const whole = top + height + air - (frame - panel);
  // L'air y suffit : quelques points ne valent pas un mouvement.
  if (whole <= air / 2) return 0;
  return Math.round(Math.max(0, Math.min(whole, top + good.top - air / 2)));
}

/** Combien de dessins dans une suite d'emojis : un drapeau, une teinte de peau n'en font pas deux. */
export function emojiCount(emojis: string): number {
  let count = 0;
  let joined = false;
  let flag = false;
  for (const char of emojis) {
    const code = char.codePointAt(0) ?? 0;
    const regional = code >= 0x1f1e6 && code <= 0x1f1ff;
    if (code === 0x200d) {
      joined = true;
      continue;
    }
    const attached =
      code === 0xfe0f ||
      code === 0x20e3 ||
      (code >= 0x1f3fb && code <= 0x1f3ff) ||
      (code >= 0xe0020 && code <= 0xe007f) ||
      char.trim() === '';
    if (attached) continue;
    if (joined) joined = false;
    else if (regional && flag) {
      flag = false;
      continue;
    } else count += 1;
    flag = regional;
  }
  return count;
}

/** Ce qu'une réponse dit au lecteur d'écran : « Sega, réponse 2 sur 4 », puis son sort. */
export function answerLabel(
  answer: string,
  index: number,
  total: number,
  state: 'idle' | 'sent' | 'right' | 'wrong' | 'off',
): string {
  const place = `${answer}, réponse ${index + 1} sur ${total}`;
  if (state === 'sent') return `${place}, ta réponse`;
  if (state === 'right') return `${place}, la bonne réponse`;
  return state === 'wrong' ? `${place}, ta réponse, fausse` : place;
}

/** La partie voulue : le quiz du jour, une étape d'un thème ou d'une œuvre, un bento. */
export type QuizWanted =
  | { kind: 'daily' }
  | { kind: 'theme'; theme: string; level: QuizHeat; step: number }
  | { kind: 'work'; work: string; step: number }
  | { kind: 'bento'; bento: string };

type Param = string | string[] | undefined;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const uuidOf = (param: Param) => (typeof param === 'string' && UUID.test(param) ? param : null);

/**
 * La partie demandée par l'adresse : sans thème, ni œuvre, ni bento, le quiz du jour.
 * Un niveau ou une étape illisibles ouvrent les premiers ; la base refuse ce qui n'est
 * pas ouvert.
 */
export function wantedQuiz(params: {
  theme?: Param;
  level?: Param;
  step?: Param;
  work?: Param;
  bento?: Param;
}): QuizWanted {
  const { theme } = params;
  const asked = Number(params.step);
  const step = Number.isInteger(asked) && asked > 0 ? asked : 1;
  const work = uuidOf(params.work);
  if (work) return { kind: 'work', work, step };
  const bento = uuidOf(params.bento);
  if (bento) return { kind: 'bento', bento };
  if (typeof theme !== 'string' || !theme) return { kind: 'daily' };
  const level = Number(params.level);
  return { kind: 'theme', theme, level: level === 2 || level === 3 ? level : 1, step };
}

// ─── Signaler ──────────────────────────────────────────────────────────────

/** Les quatre motifs (D14), sous leur nom dans la base. */
export const QUIZ_REPORT_REASONS = [
  { code: 'wrong_answer', label: 'La bonne réponse est fausse' },
  { code: 'two_answers', label: 'Une autre réponse est juste aussi' },
  { code: 'unclear', label: 'La question est mal écrite' },
  { code: 'other', label: 'Autre chose' },
] as const;
export type QuizReportCode = (typeof QUIZ_REPORT_REASONS)[number]['code'];

/** La longueur que garde la base. */
export const QUIZ_REPORT_NOTE_MAX = 300;

export function reportRefusalMessage(refusal: QuizRefusal): string {
  return refusal === 'quiz_report_too_many'
    ? 'Tu as déjà beaucoup signalé aujourd’hui. Reviens demain.'
    : 'Réponds d’abord à la question, tu pourras la signaler ensuite.';
}
