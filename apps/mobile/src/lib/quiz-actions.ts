import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/supabase/types';
import { withAbortTimeout } from './abort-timeout';
import { isMissingFunction } from './achievement-actions';
import { parseQuizHome, type QuizHeat, type QuizHome } from './quiz';
import {
  parseQuizRun,
  parseQuizVerdict,
  quizRefusal,
  type QuizRefusal,
  type QuizReportCode,
  type QuizRun,
  type QuizVerdict,
} from './quiz-game';

/**
 * Les appels des quiz, chantier 58 (§5.2 de `docs/UX-58-LES-QUIZ.md`). Le client
 * est passé en argument, comme dans `collection-actions.ts`, pour être rejoué
 * contre la base locale.
 */

export type QuizClient = SupabaseClient<Database>;

/** Racine des clés React Query des quiz, pour les invalider d'un coup. */
export const QUIZ_QUERY_ROOT = 'quiz';

/** La page Quiz, par compte : un autre compte sur le téléphone a son avancée. */
export const quizHomeKey = (userId: string | null) =>
  [QUIZ_QUERY_ROOT, 'home', userId ?? 'personne'] as const;

/**
 * Le quiz du jour et les thèmes, avec son avancée. Répond même sans compte (D15).
 * Une fonction absente vaut des quiz éteints : la base n'est pas encore migrée.
 * Une réponse qu'on ne sait pas lire est une panne, et se dit comme telle.
 */
export async function fetchQuizHome(client: QuizClient): Promise<QuizHome> {
  const { data, error } = await client.rpc('quiz_home');
  if (error) {
    if (isMissingFunction(error)) return { open: false };
    throw new Error(error.message);
  }
  const home = parseQuizHome(data);
  if (!home) throw new Error('quiz_home_unreadable');
  return home;
}

// ─── Jouer ─────────────────────────────────────────────────────────────────

/** Au-delà, on n'attend plus : la réponse est gardée et repart (D13). */
const CALL_TIMEOUT_MS = 8_000;

/** La partie voulue : le quiz du jour, ou une étape d'un thème à un piment donné. */
export type QuizWanted =
  | { kind: 'daily' }
  | { kind: 'theme'; theme: string; level: QuizHeat; step: number };

/**
 * Un appel qui n'a pas abouti. `reached` : le serveur a répondu, mais mal ; sinon
 * c'est le réseau, et l'écran ne dit pas la même chose.
 */
export class QuizCallError extends Error {
  constructor(
    message: string,
    readonly reached: boolean,
  ) {
    super(message);
    this.name = 'QuizCallError';
  }
}

type Reply = { data: unknown; error: { message: string } | null; status: number };

async function call(run: (signal: AbortSignal) => PromiseLike<Reply>): Promise<unknown> {
  let reply: Reply;
  try {
    reply = await withAbortTimeout(async (signal) => run(signal), CALL_TIMEOUT_MS);
  } catch (e) {
    throw new QuizCallError(e instanceof Error ? e.message : 'quiz_call', false);
  }
  if (reply.error) throw new QuizCallError(reply.error.message, reply.status >= 400);
  return reply.data;
}

const unreadable = () => new QuizCallError('quiz_unreadable', true);

export type QuizRunReply = { run: QuizRun } | { refusal: QuizRefusal };

function readRun(data: unknown): QuizRunReply {
  const refusal = quizRefusal(data);
  if (refusal) return { refusal };
  const run = parseQuizRun(data);
  if (!run) throw unreadable();
  return { run };
}

/** Une partie neuve, ou celle qu'on avait laissée. La redemander ne change rien. */
export async function startQuiz(client: QuizClient, wanted: QuizWanted): Promise<QuizRunReply> {
  const args =
    wanted.kind === 'daily'
      ? { p_kind: 'daily' as const }
      : {
          p_kind: 'theme' as const,
          p_theme: wanted.theme,
          p_level: wanted.level,
          p_step: wanted.step,
        };
  return readRun(await call((signal) => client.rpc('quiz_start', args).abortSignal(signal)));
}

/** Une de ses parties et ses réponses, pour les revoir. */
export async function reviewQuiz(client: QuizClient, run: string): Promise<QuizRunReply> {
  return readRun(
    await call((signal) => client.rpc('quiz_review', { p_run: run }).abortSignal(signal)),
  );
}

export type QuizAnswerReply =
  | { verdict: QuizVerdict }
  /** La question a changé pendant qu'on la lisait : rien n'est compté (§5.3). */
  | { changed: QuizRun }
  | { refusal: QuizRefusal };

/**
 * Corrige une réponse (D12). La même, envoyée deux fois après une coupure, rend le
 * même verdict et ne compte qu'une fois : la renvoyer est sans risque.
 */
export async function answerQuiz(
  client: QuizClient,
  { run, question, answer }: { run: string; question: string; answer: string },
): Promise<QuizAnswerReply> {
  const data = await call((signal) =>
    client
      .rpc('quiz_answer', { p_run: run, p_question: question, p_answer: answer })
      .abortSignal(signal),
  );
  const refusal = quizRefusal(data);
  if (refusal) return { refusal };
  const verdict = parseQuizVerdict(data);
  if (verdict) return { verdict };
  const changed = parseQuizRun(data);
  if (!changed) throw unreadable();
  return { changed };
}

/** Signale une question (D14). Le refus, ou rien quand c'est fait. */
export async function reportQuiz(
  client: QuizClient,
  { question, reason, note }: { question: string; reason: QuizReportCode; note: string },
): Promise<QuizRefusal | null> {
  const data = await call((signal) =>
    client
      .rpc('quiz_report', {
        p_question: question,
        p_reason: reason,
        p_note: note.trim() || null,
      })
      .abortSignal(signal),
  );
  return quizRefusal(data);
}

/** Une partie à revoir, par compte et par partie. */
export const quizRunKey = (userId: string | null, run: string) =>
  [QUIZ_QUERY_ROOT, 'run', userId ?? 'personne', run] as const;
