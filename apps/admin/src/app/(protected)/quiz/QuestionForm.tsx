'use client';

import { useEffect, useRef, useState } from 'react';
import { clsx } from '@/lib/clsx';
import {
  ANSWER_MAX,
  EMOJIS_MAX,
  LEVELS,
  NOTE_MAX,
  PROMPT_MAX,
  quizProblems,
  type QuizContent,
  type QuizTag,
  type QuizWork,
} from '@/lib/quiz';
import { TextField } from '../collection/Field';
import { WorksField } from './WorksField';

const LABEL = 'text-[12px] font-medium';

/**
 * Les champs d'une question, pour la corriger depuis la file comme depuis la
 * réserve. Chaque refus s'écrit sous son champ, et le premier fautif prend le
 * curseur (§4.2) : rien ne part tant qu'il en reste un.
 */
export function QuestionForm({
  initial,
  works,
  tags,
  pending,
  readyLabel,
  onSave,
  onDirty,
  message,
  children,
}: {
  initial: QuizContent;
  /** Les œuvres déjà citées, pour leurs titres. */
  works: readonly QuizWork[];
  tags: readonly QuizTag[];
  pending: boolean;
  /** Le bouton principal : il enregistre la question comme prête. */
  readyLabel: string;
  onSave: (content: QuizContent, status: 'ready' | 'to_check') => void;
  /** Prévient qu'une correction n'est pas enregistrée, ou ne l'est plus. */
  onDirty?: (dirty: boolean) => void;
  /** Ce qu'a donné l'enregistrement, au-dessus des boutons : là où l'on regarde. */
  message?: React.ReactNode;
  /** Les autres boutons, à la suite. `saveDraft` enregistre sans la dire prête. */
  children: (saveDraft: () => void) => React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [content, setContent] = useState(initial);
  // Rien n'est rouge avant le premier essai ; ensuite, un champ corrigé s'éteint.
  const [attempt, setAttempt] = useState<{ ready: boolean; count: number } | null>(null);
  const shelves = new Set(tags.filter((t) => t.kind === 'shelf').map((t) => t.key));
  const problems = attempt ? quizProblems(content, attempt.ready, shelves) : {};

  useEffect(() => {
    if (!attempt) return;
    form.current?.querySelector<HTMLElement>('[data-faulty] :is(input, textarea)')?.focus();
  }, [attempt]);

  // Une page fermée ou rechargée perdrait la saisie : le navigateur le dit.
  const dirty = JSON.stringify(content) !== JSON.stringify(initial);
  useEffect(() => {
    onDirty?.(dirty);
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, onDirty]);

  const set = (change: Partial<QuizContent>) => setContent((cur) => ({ ...cur, ...change }));
  const setWrong = (at: 0 | 1 | 2, value: string) =>
    setContent((cur) => {
      const wrong: QuizContent['wrong'] = [...cur.wrong];
      wrong[at] = value;
      return { ...cur, wrong };
    });
  const toggleTag = (key: string) =>
    setContent((cur) => ({
      ...cur,
      tags: cur.tags.includes(key) ? cur.tags.filter((t) => t !== key) : [...cur.tags, key],
    }));

  const save = (status: 'ready' | 'to_check') => {
    const ready = status === 'ready';
    if (Object.keys(quizProblems(content, ready, shelves)).length > 0) {
      setAttempt((cur) => ({ ready, count: (cur?.count ?? 0) + 1 }));
      return;
    }
    setAttempt(null);
    onSave(content, status);
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) save('ready');
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_200px]">
        <Faulty when={problems.prompt}>
          <TextField
            label="La question"
            value={content.prompt}
            max={PROMPT_MAX}
            rows={2}
            error={problems.prompt}
            onChange={(prompt) => set({ prompt })}
          />
        </Faulty>
        <Faulty when={problems.emojis}>
          <TextField
            label="Emojis, montrés en grand"
            hint="Facultatif, hors de la question."
            value={content.emojis}
            max={EMOJIS_MAX}
            error={problems.emojis}
            onChange={(emojis) => set({ emojis })}
          />
        </Faulty>
      </div>

      <fieldset className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
        <legend className="mb-2 text-[13px] font-semibold">Les quatre réponses</legend>
        <Faulty when={problems.good} className="rounded-lg bg-admin-green-soft p-3 sm:col-span-3">
          <TextField
            label="La bonne réponse"
            value={content.good}
            max={ANSWER_MAX}
            error={problems.good}
            onChange={(good) => set({ good })}
          />
        </Faulty>
        {([0, 1, 2] as const).map((at) => (
          <Faulty key={at} when={problems[`wrong${at}`]}>
            <TextField
              label={`Mauvaise réponse ${at + 1}`}
              value={content.wrong[at]}
              max={ANSWER_MAX}
              error={problems[`wrong${at}`]}
              onChange={(value) => setWrong(at, value)}
            />
          </Faulty>
        ))}
      </fieldset>

      <Faulty when={problems.note}>
        <TextField
          label="La phrase d’après, facultative"
          hint="Ce qu’on apprend une fois la réponse donnée."
          value={content.note}
          max={NOTE_MAX}
          rows={2}
          error={problems.note}
          onChange={(note) => set({ note })}
        />
      </Faulty>

      <Faulty when={problems.tags}>
        <Choices
          legend="Les rayons, un au moins"
          options={tags
            .filter((t) => t.kind === 'shelf')
            .map((t) => ({
              key: t.key,
              label: t.label,
              checked: content.tags.includes(t.key),
              onChange: () => toggleTag(t.key),
            }))}
          error={problems.tags}
        />
      </Faulty>
      <Choices
        legend="Les angles, facultatifs"
        options={tags
          .filter((t) => t.kind === 'angle')
          .map((t) => ({
            key: t.key,
            label: t.label,
            checked: content.tags.includes(t.key),
            onChange: () => toggleTag(t.key),
          }))}
      />
      <Faulty when={problems.level}>
        <Choices
          legend="Le niveau"
          radio="niveau"
          options={LEVELS.map(({ level, name, label }) => ({
            key: String(level),
            label: `${name}, ${label}`,
            checked: content.level === level,
            onChange: () => set({ level }),
          }))}
          error={problems.level}
        />
      </Faulty>

      <WorksField chosen={content.items} known={works} onChange={(items) => set({ items })} />

      <Faulty when={problems.sources}>
        <label className={clsx(LABEL, 'flex flex-col gap-1.5')}>
          Les sources, une adresse par ligne
          <textarea
            className="admin-textarea !min-h-[64px] font-normal"
            rows={2}
            inputMode="url"
            spellCheck={false}
            placeholder="https://fr.wikipedia.org/wiki/…"
            value={content.sources.join('\n')}
            aria-invalid={!!problems.sources}
            onChange={(e) => set({ sources: e.target.value.split('\n') })}
          />
          {problems.sources ? (
            <span className="font-normal text-bento-red">{problems.sources}</span>
          ) : null}
          <span className="font-normal text-admin-muted">
            La page où la réponse a été vérifiée. Les membres ne la voient pas.
          </span>
        </label>
      </Faulty>

      <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-wrap items-center gap-2 rounded-b-[12px] border-t border-admin-border bg-admin-surface px-4 py-3 lg:-mx-5 lg:-mb-5 lg:px-5">
        <div aria-live="polite" className="basis-full empty:-mb-2">
          {message}
        </div>
        <button type="submit" disabled={pending} className="admin-btn admin-btn-primary">
          {readyLabel}
        </button>
        {children(() => save('to_check'))}
        {attempt && Object.keys(problems).length > 0 ? (
          <p role="alert" className="text-[12.5px] text-bento-red">
            {Object.keys(problems).length > 1
              ? `${Object.keys(problems).length} champs sont à revoir.`
              : 'Un champ est à revoir.'}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** Marque un champ refusé, pour que le curseur y aille. */
function Faulty({
  when,
  className,
  children,
}: {
  when: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div data-faulty={when ? '' : undefined} className={className}>
      {children}
    </div>
  );
}

type Option = { key: string; label: string; checked: boolean; onChange: () => void };

/** Des pastilles à cocher : cases pour les rayons et les angles, boutons radio pour le niveau. */
function Choices({
  legend,
  options,
  radio,
  error,
}: {
  legend: string;
  options: Option[];
  /** Le nom du groupe, pour un choix unique. */
  radio?: string;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className={clsx(LABEL, 'mb-1.5')}>{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.key} className="cursor-pointer">
            <input
              type={radio ? 'radio' : 'checkbox'}
              name={radio}
              checked={o.checked}
              onChange={o.onChange}
              className="peer sr-only"
            />
            <span className="flex items-center rounded-full border border-admin-border-strong bg-admin-surface px-3 py-1.5 text-[12.5px] hover:border-admin-ink peer-checked:border-admin-ink peer-checked:bg-admin-ink peer-checked:text-bento-cream peer-focus-visible:ring-2 peer-focus-visible:ring-admin-ink peer-focus-visible:ring-offset-2 max-lg:py-2">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="mt-1.5 text-[12px] text-bento-red">{error}</p> : null}
    </fieldset>
  );
}
