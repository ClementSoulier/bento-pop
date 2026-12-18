import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshStreak } from '@/components/streak/streak-moments';
import { accountErrorMessage } from '@/lib/account';
import {
  QUIZ_QUERY_ROOT,
  QuizCallError,
  answerQuiz,
  reviewQuiz,
  startQuiz,
} from '@/lib/quiz-actions';
import {
  adoptRun,
  applyVerdict,
  currentQuestion,
  isBehind,
  nextStep,
  openGame,
  reopenGame,
  startAgain,
  type QuizGame,
  type QuizRefusal,
  type QuizWanted,
} from '@/lib/quiz-game';
import { useIsOffline } from '@/lib/use-is-offline';
import { NoAccountError, needAccount } from '@/state/need-account';
import { pendingAnswer, useQuizPending } from '@/state/quiz-pending';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/** Au-delà, la réponse touchée montre qu'elle cherche. */
const SLOW_MS = 700;
/** Sans réseau, l'app réessaie d'elle-même. */
const RETRY_MS = 5_000;

const CHANGED = 'La question a changé. La voici à jour.';
export const SERVER_TROUBLE = 'Ça coince de notre côté. Réessaie dans un instant.';

/**
 * L'envoi d'une réponse : partie, qui tarde, sans réseau, ou arrêtée par une panne du
 * serveur. `trying` : on a demandé un nouvel essai, le panneau reste en place.
 */
export type QuizSending = {
  answer: string;
  state: 'sent' | 'slow' | 'offline' | 'broken';
  trying?: boolean;
};

export type QuizGameStatus =
  | { kind: 'loading' }
  /** Les quiz en pause, une étape pas encore ouverte, plus de questions. */
  | { kind: 'refused'; refusal: QuizRefusal }
  /** Rien n'a pu commencer. */
  | { kind: 'failed'; message: string }
  /** Le captcha fermé : rien à dire, on retourne d'où l'on vient. */
  | { kind: 'left' }
  | { kind: 'playing'; game: QuizGame; sending: QuizSending | null };

/**
 * Une partie, du premier « Jouer » à la fin (chantier 58, §3.3 et §5.3).
 *
 * Rien ne se perd : la réponse touchée est gardée sur le téléphone avant de partir,
 * repart d'elle-même au retour du réseau, et la base ne la compte qu'une fois. Un
 * compte anonyme se crée au premier « Jouer » s'il n'y en a pas (D15).
 */
export function useQuizGame(wanted: QuizWanted) {
  const [status, setStatus] = useState<QuizGameStatus>({ kind: 'loading' });
  const client = useQueryClient();
  const offline = useIsOffline();
  const live = useRef(true);
  const busy = useRef(false);
  const touched = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // La page Quiz et les thèmes relisent leur avancée : à la fin, et en partant.
  const refreshHome = useCallback(() => {
    void client.invalidateQueries({ queryKey: [QUIZ_QUERY_ROOT, 'home'] });
    // Un quiz fini fait avancer la série (chantier 59).
    refreshStreak();
  }, [client]);

  const setGame = (game: QuizGame, sending: QuizSending | null = null) =>
    setStatus({ kind: 'playing', game, sending });

  /** Envoie la réponse, gardée d'abord. Rejouable : la base ne la compte qu'une fois. */
  const send = async (
    game: QuizGame,
    question: string,
    answer: string,
    /** Un nouvel essai : le panneau « Pas de connexion » ne doit pas clignoter. */
    again?: { state: 'offline' | 'broken'; asked: boolean },
  ) => {
    if (busy.current) return;
    busy.current = true;
    touched.current = true;
    clearTimeout(retry.current);
    useQuizPending.getState().keep({ run: game.run.id, question, answer });
    if (!again) setGame(game, { answer, state: 'sent' });
    else if (again.asked) setGame(game, { answer, state: again.state, trying: true });
    const slow = setTimeout(() => {
      if (live.current && !again) setGame(game, { answer, state: 'slow' });
    }, SLOW_MS);
    const settled = () => {
      clearTimeout(slow);
      busy.current = false;
    };
    try {
      const reply = await answerQuiz(supabase, { run: game.run.id, question, answer });
      settled();
      // Partie : même l'écran quitté, il n'y a plus rien à renvoyer.
      if (!('refusal' in reply)) useQuizPending.getState().drop();
      if (!live.current) return;
      if ('verdict' in reply) {
        setGame(applyVerdict(game, question, reply.verdict));
        if (reply.verdict.finished) refreshHome();
      } else if ('changed' in reply) {
        useToast.getState().show(CHANGED, { variant: 'neutral' });
        setGame(adoptRun(game, reply.changed));
      } else {
        // En pause, la réponse attend ; une partie disparue n'attend plus rien.
        if (reply.refusal !== 'quiz_closed') useQuizPending.getState().drop();
        setStatus({ kind: 'refused', refusal: reply.refusal });
      }
    } catch (e) {
      settled();
      if (!live.current) return;
      const reached = e instanceof QuizCallError && e.reached;
      if (reached) console.warn('[quiz] réponse', e);
      setGame(game, { answer, state: reached ? 'broken' : 'offline' });
      if (!reached) {
        retry.current = setTimeout(
          () => void send(game, question, answer, { state: 'offline', asked: false }),
          RETRY_MS,
        );
      }
    }
  };

  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus({ kind: 'loading' });
    try {
      await needAccount();
      const reply = await startQuiz(supabase, wanted);
      const waiting = await pendingAnswer();
      busy.current = false;
      if (!live.current) return;
      if ('refusal' in reply) {
        setStatus({ kind: 'refused', refusal: reply.refusal });
        return;
      }
      const { run } = reply;
      const resumed = waiting?.run === run.id ? reopenGame(run, waiting.question) : null;
      if (resumed && waiting) {
        void send(resumed, waiting.question, waiting.answer);
        return;
      }
      if (waiting?.run === run.id) useQuizPending.getState().drop();
      setGame(openGame(run));
    } catch (e) {
      busy.current = false;
      if (!live.current) return;
      if (e instanceof NoAccountError) {
        setStatus(
          e.reason ? { kind: 'failed', message: accountErrorMessage(e.reason) } : { kind: 'left' },
        );
        return;
      }
      const reached = e instanceof QuizCallError && e.reached;
      if (reached) console.warn('[quiz] partie', e);
      setStatus({
        kind: 'failed',
        message: reached
          ? SERVER_TROUBLE
          : 'On n’arrive pas à charger le quiz. Vérifie ta connexion et réessaie.',
      });
    }
  };

  useEffect(() => {
    live.current = true;
    void start();
    return () => {
      live.current = false;
      clearTimeout(retry.current);
      if (touched.current) refreshHome();
    };
    // Une partie par écran : une autre étape en monte un autre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playing = status.kind === 'playing' ? status : null;

  const resend = (asked: boolean) => {
    const sending = playing?.sending;
    if (!playing || (sending?.state !== 'offline' && sending?.state !== 'broken')) return;
    const question = currentQuestion(playing.game);
    if (question) {
      void send(playing.game, question.id, sending.answer, { state: sending.state, asked });
    }
  };
  // Le réseau revient : sans attendre le prochain essai.
  const resendNow = useRef(resend);
  resendNow.current = resend;
  useEffect(() => {
    if (!offline) resendNow.current(false);
  }, [offline]);

  return {
    status,
    start: () => void start(),
    resend: () => resend(true),
    /** Faux quand la réponse n'est pas prise : une autre part déjà. */
    answer: (answer: string): boolean => {
      if (!playing || playing.sending || playing.game.stage !== 'question') return false;
      const question = currentQuestion(playing.game);
      if (!question || busy.current) return false;
      void send(playing.game, question.id, answer);
      return true;
    },
    next: async () => {
      if (!playing || busy.current) return;
      const { game } = playing;
      if (game.stage === 'again') {
        setGame(startAgain(game));
        return;
      }
      if (game.stage !== 'verdict' || !game.verdict) return;
      if (!isBehind(game, game.verdict)) {
        setGame(nextStep(game));
        return;
      }
      // Le même compte a joué ailleurs : la base dit où l'on en est.
      busy.current = true;
      const reply = await reviewQuiz(supabase, game.run.id).catch(() => null);
      busy.current = false;
      if (live.current) setGame(reply && 'run' in reply ? openGame(reply.run) : nextStep(game));
    },
  };
}
