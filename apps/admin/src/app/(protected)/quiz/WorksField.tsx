'use client';

import { useId, useState } from 'react';
import type { QuizWork } from '@/lib/quiz';
import { CatalogueSearch } from './CatalogueSearch';

/**
 * Les œuvres dont parle une question : des fiches du catalogue, jamais un mot
 * tapé (D9). C'est ce lien qui donne un quiz Breaking Bad à qui l'a dans son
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
  // Les titres des œuvres ajoutées ici, que la question ne connaissait pas.
  const [added, setAdded] = useState<QuizWork[]>([]);
  const works = chosen.flatMap((c) => [...known, ...added].find((w) => w.id === c) ?? []);

  const add = (work: QuizWork) => {
    setAdded((cur) => [...cur, work]);
    if (!chosen.includes(work.id)) onChange([...chosen, work.id]);
  };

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
      <CatalogueSearch id={id} chosen={chosen} onPick={add} />
    </div>
  );
}
