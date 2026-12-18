'use client';

import { useEffect, useRef, useState } from 'react';
import type { QuizWork } from '@/lib/quiz';
import { searchWorksAction } from './actions';

/** Chercher une œuvre au catalogue et l'ajouter : jamais un mot tapé (57, D9). */
export function CatalogueSearch({
  id,
  chosen,
  onPick,
}: {
  /** Celui du champ, pour son étiquette. */
  id: string;
  /** Déjà choisies : elles ne sont pas reproposées. */
  chosen: readonly string[];
  onPick: (work: QuizWork) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<QuizWork[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    onPick(work);
    setQuery('');
    input.current?.focus();
  };

  const proposals = found?.filter((w) => !chosen.includes(w.id)) ?? null;

  return (
    <>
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
    </>
  );
}
