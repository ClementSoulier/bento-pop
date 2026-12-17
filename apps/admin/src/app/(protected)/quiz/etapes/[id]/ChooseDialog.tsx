'use client';

import { useEffect, useRef, useState } from 'react';
import type { QuizStepChoicesJson } from '@bento-pop/supabase-mobile/types';
import { Modal } from '@/components/Modal';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import { LEVELS, levelName, type QuizLevel } from '@/lib/quiz';
import { dayDate } from '@/lib/quiz-days';
import {
  placeSentence,
  type QuizStepChoice,
  type QuizStepJson,
  type QuizStepQuestion,
} from '@/lib/quiz-steps';
import { CheckIcon } from '../../Answers';
import { Peppers } from '../../Marks';
import { searchStepChoicesAction } from '../actions';

const TONES = {
  free: 'text-admin-green',
  taken: 'text-[#92580c]',
  costly: 'text-bento-red',
  closed: 'text-admin-muted',
} as const;

/**
 * Les questions du thème, par énoncé, réponse ou œuvre. Chacune dit si elle est
 * libre, et ce que la prendre changerait ailleurs (D16).
 */
export function ChooseDialog({
  step,
  out,
  rank,
  pending,
  onClose,
  onPick,
}: {
  step: QuizStepJson;
  /** La question à remplacer ; `null` pour une place vide. */
  out: QuizStepQuestion | null;
  rank: number;
  pending: boolean;
  onClose: () => void;
  onPick: (choice: QuizStepChoice) => void;
}) {
  const [level, setLevel] = useState<QuizLevel | null>(step.level);
  const [text, setText] = useState('');
  const [found, setFound] = useState<QuizStepChoicesJson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(true);
  const asked = useRef(0);
  const outId = out?.id ?? null;

  useEffect(() => {
    // Seule la dernière recherche s'affiche, dans quelque ordre qu'elles répondent.
    const turn = ++asked.current;
    setSearching(true);
    const timer = setTimeout(
      async () => {
        const res = await searchStepChoicesAction({ id: step.id, out: outId, level, text }).catch(
          () => null,
        );
        if (turn !== asked.current) return;
        setSearching(false);
        setError(res?.ok ? null : (res?.error ?? 'Le back-office n’a pas répondu. Recommence.'));
        if (res?.ok) setFound(res);
      },
      text ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [step.id, outId, level, text]);

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs={`${step.theme.label}, ${levelName(step.level).toLowerCase()}`}
      title={out ? `Changer la question ${rank}` : `Choisir la question ${rank}`}
      footer={
        <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
          Revenir
        </button>
      }
    >
      {out ? (
        <p className="mb-4 text-[14px]">
          <span className="text-admin-muted">À la place de :</span>{' '}
          <strong className="font-semibold">{out.prompt}</strong>
          {out.emojis ? ` ${out.emojis}` : null}
        </p>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-[1fr_190px]">
        <input
          type="search"
          aria-label="Chercher une question, sa réponse ou une œuvre"
          placeholder="Question, réponse ou œuvre"
          className="admin-input min-w-0"
          value={text}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          aria-label="Niveau"
          className="admin-select min-w-0"
          value={level ?? ''}
          onChange={(e) => {
            const value = Number(e.target.value);
            setLevel(LEVELS.find((l) => l.level === value)?.level ?? null);
          }}
        >
          <option value="">Tous les niveaux</option>
          {LEVELS.map((l) => (
            <option key={l.level} value={l.level}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {/* Une hauteur fixe : la fenêtre ne saute pas d'une recherche à l'autre. */}
      <div className="min-h-[46vh]">
        <p role="status" className="mt-3 text-[12.5px] text-admin-muted">
          {error ? null : !found ? 'Recherche…' : countText(found)}
        </p>
        {error ? (
          <p role="alert" className="mt-1 text-[13px] text-bento-red">
            {error}
          </p>
        ) : null}

        {found ? (
          <ul
            aria-busy={searching}
            className={clsx(
              '-mx-3 mt-1 divide-y divide-admin-border transition-opacity',
              searching && 'opacity-60',
            )}
          >
            {found.questions.map((choice) => (
              <li key={choice.id}>
                <Choice
                  choice={choice}
                  step={step}
                  disabled={pending || searching}
                  onPick={() => onPick(choice)}
                />
              </li>
            ))}
          </ul>
        ) : null}
        {found?.total === 0 && !error ? (
          <p className="mt-2 text-[14px]">
            {text
              ? 'Rien ne répond à cette recherche dans ce thème.'
              : 'Aucune autre question prête dans ce thème et ce niveau.'}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function Choice({
  choice,
  step,
  disabled,
  onPick,
}: {
  choice: QuizStepChoice;
  step: QuizStepJson;
  disabled: boolean;
  onPick: () => void;
}) {
  const place = placeSentence(choice, step.theme.label);
  const closed = place.tone === 'closed';
  return (
    <button
      type="button"
      disabled={disabled || closed}
      onClick={onPick}
      className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left -outline-offset-2 enabled:hover:bg-admin-yellow-soft"
    >
      <span className="min-w-0 flex-1">
        <span
          className={clsx('block break-words text-[14px] font-semibold', closed && 'opacity-60')}
        >
          {choice.prompt}
          {choice.emojis ? (
            <span className="ml-2 whitespace-nowrap font-normal">{choice.emojis}</span>
          ) : null}
        </span>
        <span
          className={clsx(
            'mt-0.5 flex items-start gap-1.5 text-[13px] text-admin-ink-2',
            closed && 'opacity-60',
          )}
        >
          <CheckIcon className="mt-[3px] text-admin-green" />
          <span className="sr-only">Bonne réponse :</span>
          <span className="min-w-0 break-words">{choice.good}</span>
        </span>
        <span className={clsx('mt-0.5 block text-[12.5px]', TONES[place.tone])}>{place.text}</span>
        {choice.twin && !closed ? (
          <span className="block text-[12.5px] text-bento-red">
            Même réponse qu’une autre de cette étape
          </span>
        ) : null}
        {choice.daily && !closed ? (
          <span className="block text-[12.5px] text-admin-muted">
            Aussi dans le quiz du {dayDate(choice.daily, choice.daily)}
          </span>
        ) : null}
      </span>
      <span className="mt-0.5">
        <Peppers level={choice.level} size={14} silent={choice.level === step.level} />
      </span>
    </button>
  );
}

const countText = ({ total, questions }: QuizStepChoicesJson) =>
  total > questions.length
    ? `${plural(total, 'question', 'questions')}, les ${questions.length} premières`
    : plural(total, 'question', 'questions');
