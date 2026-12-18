'use client';

import { useId, useState, useTransition } from 'react';
import type { QuizWork } from '@/lib/quiz';
import {
  WORK_NAME_MAX,
  coverOf,
  itemFigures,
  itemFound,
  recomposeWarning,
  workProblem,
  type QuizWorkStep,
  type WorkItem,
} from '@/lib/quiz-works';
import { CatalogueSearch } from '../CatalogueSearch';
import { NO_ANSWER, type NoticeContent } from '../Notice';
import { Cover } from './Cover';
import { saveWorkAction, type WorkResult } from './actions';

/** Une œuvre telle qu'elle est enregistrée ; `id` et `revision` nuls pour une neuve. */
export type WorkDraft = {
  id: string | null;
  revision: number | null;
  name: string;
  items: WorkItem[];
  cover: string | null;
};

/** Le nom d'une œuvre, ses fiches, et celle qui prête son image. Chantier 60, §7. */
export function WorkForm({
  work,
  steps,
  notify,
  onSaved,
}: {
  work: WorkDraft;
  steps: readonly Pick<QuizWorkStep, 'step' | 'played'>[];
  /** Affiché par la page : une œuvre changée entre-temps remonte ce formulaire. */
  notify: (notice: NoticeContent | null) => void;
  onSaved: (result: Extract<WorkResult, { ok: true }>, name: string) => void;
}) {
  const id = useId();
  const [name, setName] = useState(work.name);
  const [items, setItems] = useState(work.items);
  const [cover, setCover] = useState(work.cover);
  const [pending, startTransition] = useTransition();

  const form = { name, items: items.map((i) => i.id), cover };
  const before = work.items.map((i) => i.id);
  const image = coverOf(form);
  const warning = recomposeWarning(before, form.items, steps);
  const changed =
    work.id === null ||
    name.trim() !== work.name ||
    image !== coverOf({ items: before, cover: work.cover }) ||
    form.items.length !== before.length ||
    form.items.some((i) => !before.includes(i));

  const add = (found: QuizWork) =>
    setItems((cur) => (cur.some((i) => i.id === found.id) ? cur : [...cur, itemFound(found)]));

  const save = () => {
    const problem = workProblem(form);
    if (problem) return notify({ ok: false, text: problem });
    notify(null);
    startTransition(async () => {
      const res = await saveWorkAction({ id: work.id, revision: work.revision, ...form }).catch(
        () => null,
      );
      // Après un `await`, il le faut encore : le message paraît avec l'œuvre changée.
      startTransition(() => {
        if (res?.ok) return onSaved(res, name.trim());
        notify({ ok: false, text: res?.error ?? NO_ANSWER });
      });
    });
  };

  return (
    <form
      className="admin-card overflow-hidden"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-col gap-5 p-4 lg:p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-name`} className="text-[12px] font-medium">
            Son nom dans l’app
          </label>
          <input
            id={`${id}-name`}
            className="admin-input"
            value={name}
            maxLength={WORK_NAME_MAX}
            placeholder="Harry Potter"
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="text-[12px] font-medium">Ses fiches du catalogue</legend>
          <p className="text-[12.5px] text-admin-muted">
            Toutes celles qui en parlent : les films, le livre, le jeu. La fiche cochée prête son
            image à l’œuvre.
          </p>
          {items.length > 0 ? (
            <ul className="divide-y divide-admin-border border-y border-admin-border">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="radio"
                      name={`${id}-cover`}
                      checked={item.id === image}
                      onChange={() => setCover(item.id)}
                      className="h-4 w-4 shrink-0 accent-admin-ink"
                    />
                    <Cover src={item.image} />
                    <span className="min-w-0">
                      <span className="block break-words text-[14px] font-semibold">
                        {item.title}
                        <span className="sr-only">, prête son image</span>
                      </span>
                      <span className="block text-[12px] text-admin-muted">
                        {item.detail}
                        {item.validated ? null : (
                          <span className="text-bento-red"> · plus au catalogue</span>
                        )}
                      </span>
                      <span className="block text-[12px] text-admin-muted">
                        {itemFigures(item)}
                      </span>
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setItems((cur) => cur.filter((i) => i.id !== item.id))}
                    aria-label={`Retirer ${item.title}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[18px] leading-none text-admin-muted hover:bg-admin-bg hover:text-admin-ink"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-col gap-1.5 text-[12px]">
            <label htmlFor={`${id}-search`} className="font-medium">
              Ajouter une fiche
            </label>
            <CatalogueSearch id={`${id}-search`} chosen={form.items} onPick={add} />
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="min-w-0 flex-1 basis-[220px] text-[12.5px] text-[#92580c]">{warning}</p>
          <button
            type="submit"
            className="admin-btn admin-btn-primary max-sm:w-full"
            disabled={pending || !changed}
          >
            {work.id ? 'Enregistrer' : 'Créer l’œuvre'}
          </button>
        </div>
      </div>
    </form>
  );
}
