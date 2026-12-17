'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import { LEVELS, levelName, type QuizLevel, type QuizTag } from '@/lib/quiz';
import {
  choiceWarnings,
  dayTitle,
  type QuizDayChoice,
  type QuizDayChoices,
  type QuizDayQuestion,
} from '@/lib/quiz-days';
import { CheckIcon } from '../Answers';
import { Peppers } from '../Marks';
import { searchChoicesAction } from './actions';

/**
 * De quoi remplacer une question : le même rayon et le même niveau d'abord, pour
 * garder l'équilibre du quiz. Toucher une question la choisit.
 */
export function ReplaceDialog({
  day,
  question,
  rank,
  tags,
  pending,
  onClose,
  onPick,
}: {
  day: string;
  question: QuizDayQuestion;
  rank: number;
  tags: readonly QuizTag[];
  pending: boolean;
  onClose: () => void;
  onPick: (choice: QuizDayChoice) => void;
}) {
  const [tag, setTag] = useState(question.shelf);
  const [level, setLevel] = useState<QuizLevel | null>(question.level);
  const [text, setText] = useState('');
  const [found, setFound] = useState<QuizDayChoices | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(true);
  const asked = useRef(0);

  useEffect(() => {
    // Seule la dernière recherche s'affiche, dans quelque ordre qu'elles répondent.
    const turn = ++asked.current;
    setSearching(true);
    const timer = setTimeout(
      async () => {
        const res = await searchChoicesAction({ day, out: question.id, tag, level, text }).catch(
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
  }, [day, question.id, tag, level, text]);

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs={dayTitle(day)}
      title={`Changer la question ${rank}`}
      footer={
        <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
          Revenir
        </button>
      }
    >
      <p className="text-[14px]">
        <span className="text-admin-muted">À la place de :</span>{' '}
        <strong className="font-semibold">{question.prompt}</strong>
        {question.emojis ? ` ${question.emojis}` : null}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <input
          type="search"
          aria-label="Chercher une question ou sa réponse"
          placeholder="Question ou réponse"
          className="admin-input col-span-2"
          value={text}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          aria-label="Rayon ou angle"
          className="admin-select min-w-0"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">Tous les rayons</option>
          {(['shelf', 'angle'] as const).map((kind) => (
            <optgroup key={kind} label={kind === 'shelf' ? 'Rayons' : 'Angles'}>
              {tags
                .filter((t) => t.kind === kind)
                .map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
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
                <button
                  type="button"
                  disabled={pending || searching}
                  onClick={() => onPick(choice)}
                  className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left -outline-offset-2 hover:bg-admin-yellow-soft"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[14px] font-semibold">
                      {choice.prompt}
                      {choice.emojis ? (
                        <span className="ml-2 font-normal">{choice.emojis}</span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 flex items-start gap-1.5 text-[13px] text-admin-ink-2">
                      <CheckIcon className="mt-[3px] text-admin-green" />
                      <span className="sr-only">Bonne réponse :</span>
                      <span className="min-w-0 break-words">{choice.good}</span>
                    </span>
                    {choiceWarnings(choice, day).map((warning) => (
                      <span key={warning} className="mt-0.5 block text-[12px] text-bento-red">
                        {warning}
                      </span>
                    ))}
                  </span>
                  <span className="mt-0.5">
                    <Peppers level={choice.level} size={14} silent={choice.level === level} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {found?.total === 0 && !error ? (
          <p className="mt-2 text-[14px]">
            Aucune question prête{level ? ` au niveau ${levelName(level).toLowerCase()}` : ''}.
            Essaie un autre rayon ou un autre niveau.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

const countText = ({ total, questions }: QuizDayChoices) =>
  total > questions.length
    ? `${plural(total, 'question', 'questions')}, les ${questions.length} premières`
    : plural(total, 'question', 'questions');
