'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { clsx } from '@/lib/clsx';
import {
  LEVELS,
  STATUS_FILTERS,
  parseReserve,
  reserveQuery,
  type QuizTag,
  type ReserveFilters as Filters,
} from '@/lib/quiz';

/**
 * Les filtres de la réserve. Ils vivent dans l'adresse : un lien du rangement y
 * mène, et le bouton « précédent » les rend.
 */
export function ReserveFilters({
  filters,
  tags,
  works,
}: {
  filters: Filters;
  tags: readonly QuizTag[];
  works: readonly { id: string; title: string }[];
}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sent = useRef(filters.text);
  const [text, setText] = useState(filters.text);
  const [pending, startTransition] = useTransition();

  // L'adresse a changé sans nous (précédent, suivant) : le champ la suit.
  useEffect(() => {
    if (filters.text === sent.current) return;
    sent.current = filters.text;
    setText(filters.text);
  }, [filters.text]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  /** Tout changement repart de la première page, avec le texte en cours de frappe. */
  const go = (change: Partial<Filters>) => {
    if (timer.current) clearTimeout(timer.current);
    const next = { ...filters, text, ...change, page: 1 };
    next.text = next.text.trim();
    sent.current = next.text;
    startTransition(() => router.replace(`/quiz/reserve${reserveQuery(next)}`, { scroll: false }));
  };

  const onText = (value: string) => {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => go({ text: value }), 300);
  };

  const byKind = (kind: QuizTag['kind']) =>
    tags.filter((t) => t.kind === kind).map((t) => ({ value: t.key, label: t.label }));

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go({});
      }}
      className={clsx(
        'grid grid-cols-2 gap-2 transition-opacity md:grid-cols-3 2xl:grid-cols-6',
        pending && 'opacity-60',
      )}
    >
      <input
        type="search"
        aria-label="Chercher une question ou sa réponse"
        placeholder="Question ou réponse"
        className="admin-input max-md:col-span-2"
        value={text}
        maxLength={80}
        onChange={(e) => onText(e.target.value)}
      />
      <Select
        label="Rayon"
        all="Tous les rayons"
        value={filters.shelf}
        options={byKind('shelf')}
        onChange={(shelf) => go({ shelf })}
      />
      <Select
        label="Angle"
        all="Tous les angles"
        value={filters.angle}
        options={byKind('angle')}
        onChange={(angle) => go({ angle })}
      />
      <Select
        label="Œuvre"
        all="Toutes les œuvres"
        value={filters.work}
        options={works.map((w) => ({ value: w.id, label: w.title }))}
        onChange={(work) => go({ work })}
        className="max-md:col-span-2"
      />
      <Select
        label="Niveau"
        all="Tous les niveaux"
        value={filters.level ? String(filters.level) : ''}
        options={LEVELS.map((l) => ({ value: String(l.level), label: l.name }))}
        onChange={(niveau) => go({ level: parseReserve({ niveau }).level })}
      />
      <Select
        label="État"
        all="Tous les états"
        value={
          STATUS_FILTERS.find((s) => parseReserve({ etat: s.value }).status === filters.status)
            ?.value ?? ''
        }
        options={STATUS_FILTERS}
        onChange={(etat) => go({ status: parseReserve({ etat }).status })}
      />
    </form>
  );
}

function Select({
  label,
  all,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  all: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      className={clsx('admin-select min-w-0', className)}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
