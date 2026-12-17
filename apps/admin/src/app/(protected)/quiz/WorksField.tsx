'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { QuizWork } from '@/lib/quiz';
import { searchWorksAction } from './actions';

/**
 * Les œuvres dont parle une question : des fiches du catalogue, jamais un mot
 * tapé (D9). C'est ce lien qui donnera un quiz Breaking Bad à qui l'a dans son
 * bento.
 */
export function WorksField({
  chosen,
  known,
  onChange,
}: {
  chosen: readonly string[];
  known: readonly QuizWork[];
  onChange: (ids: string[]) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<QuizWork[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Les titres des œuvres ajoutées ici, que la question ne connaissait pas.
  const [added, setAdded] = useState<QuizWork[]>([]);
  const works = chosen.flatMap((c) => [...known, ...added].find((w) => w.id === c) ?? []);

  useEffect(() => {
    const call = ++latest.current;
    setError(null);
    if (query.trim().length < 2) {
      setFound(null);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await searchWorksAction(query).catch(() => null);
      // Une réponse en retard n'écrase pas la dernière recherche.
      if (call !== latest.current) return;
      if (res?.ok) setFound(res.works);
      else setError(res?.error ?? 'La recherche n’a pas répondu.');
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const add = (work: QuizWork) => {
    setAdded((cur) => [...cur, work]);
    if (!chosen.includes(work.id)) onChange([...chosen, work.id]);
    setQuery('');
    input.current?.focus();
  };

  const proposals = found?.filter((w) => !chosen.includes(w.id)) ?? null;

  return (
    <div className="flex flex-col gap-1.5 text-[12px]">
      <label htmlFor={id} className="font-medium">
        Les œuvres dont elle parle, facultatives
      </label>
      {works.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {works.map((w) => (
            <li
              key={w.id}
              className="flex items-center gap-1 rounded-full border border-admin-border-strong bg-admin-surface py-0.5 pl-3 pr-1 text-[12.5px]"
            >
              {w.title}
              {w.status === 'validated' ? null : (
                <span className="text-bento-red">(pas au catalogue)</span>
              )}
              <button
                type="button"
                onClick={() => onChange(chosen.filter((c) => c !== w.id))}
                aria-label={`Retirer ${w.title}`}
                className="grid h-7 w-7 place-items-center rounded-full text-[16px] leading-none text-admin-muted hover:bg-admin-bg hover:text-admin-ink"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        className="admin-input"
        placeholder="Chercher au catalogue"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          // Entrée prend la première trouvée, sans envoyer tout le formulaire.
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (proposals?.[0]) add(proposals[0]);
        }}
      />
      <div aria-live="polite">
        {error ? <p className="text-bento-red">{error}</p> : null}
        {proposals && !error ? (
          proposals.length === 0 ? (
            <p className="text-admin-muted">
              {found?.length
                ? 'Elle est déjà ajoutée.'
                : 'Rien à ce nom parmi les œuvres validées du catalogue.'}
            </p>
          ) : (
            <ul className="admin-card divide-y divide-admin-border overflow-hidden">
              {proposals.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => add(w)}
                    className="flex w-full flex-col px-3.5 py-2 text-left -outline-offset-2 hover:bg-admin-surface-2"
                  >
                    <span className="text-[13px] font-semibold">{w.title}</span>
                    <span className="text-admin-muted">{w.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </div>
  );
}
