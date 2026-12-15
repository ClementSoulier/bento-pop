'use client';

/**
 * Vue « Tout le catalogue » : tous les items, tous statuts, avec vignette,
 * filtres (type, statut, provenance, présentation, sans image, dans un bento), tri et
 * pagination. Les brouillons s'y valident aussi par lot.
 */
import { useMemo, useState } from 'react';
import type { ItemSource } from '@/lib/catalogue-insights';
import type { ItemStatus } from '@/lib/catalogue-types';
import type { AboutState } from '@/lib/item-about';
import { validateDraftsAction } from '../actions';
import {
  FilterChip,
  ItemLink,
  ItemThumb,
  SOURCE_LABELS,
  SourceTag,
  StatusBadge,
  shortDate,
  statusLabel,
  typeOptionLabel,
  useRunner,
  type HubItem,
  type TypeOption,
} from './shared';

type SortKey = 'title' | 'type' | 'year' | 'status' | 'bentos' | 'created';
type Sort = { key: SortKey; dir: 'asc' | 'desc' };

const PAGE = 50;
const STATUSES: ItemStatus[] = ['validated', 'pending', 'draft', 'rejected', 'merged'];

/** Ce que dit le filtre d'une présentation (chantier 53). */
const ABOUT_LABELS: Record<AboutState, string> = {
  team: 'À écrire par l’équipe',
  todo: 'À la prochaine passe',
  written: 'Présentation écrite',
  none: 'Rien à en dire',
};

function sortValue(it: HubItem, key: SortKey): string | number {
  switch (key) {
    case 'title':
      return it.title.toLowerCase();
    case 'type':
      return it.typeLabel.toLowerCase();
    case 'year':
      return it.year ?? 0;
    case 'status':
      return it.status;
    case 'bentos':
      return it.bentoCount;
    case 'created':
      return it.createdAt;
  }
}

export type TableFilters = { type: string; status: ItemStatus | 'all' };

export function TableView({
  items,
  types,
  initial,
}: {
  items: HubItem[];
  types: TypeOption[];
  initial: TableFilters;
}) {
  const { pending, run } = useRunner();
  const [type, setType] = useState(initial.type);
  const [status, setStatus] = useState<ItemStatus | 'all'>(initial.status);
  const [source, setSource] = useState<ItemSource | 'all'>('all');
  const [about, setAbout] = useState<AboutState | 'all'>('all');
  const [noImage, setNoImage] = useState(false);
  const [inBento, setInBento] = useState(false);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'created', dir: 'desc' });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter(
      (it) =>
        (type === 'all' || it.typeKey === type) &&
        (status === 'all' ? it.status !== 'merged' : it.status === status) &&
        (source === 'all' || it.source === source) &&
        (about === 'all' || it.aboutState === about) &&
        (!noImage || !it.imageUrl) &&
        (!inBento || it.bentoCount > 0) &&
        (!query ||
          it.title.toLowerCase().includes(query) ||
          (it.subtitle ?? '').toLowerCase().includes(query)),
    );
  }, [items, type, status, source, about, noImage, inBento, q]);

  const sorted = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const va = sortValue(a, sort.key);
        const vb = sortValue(b, sort.key);
        const r =
          typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb), 'fr');
        return sort.dir === 'asc' ? r : -r;
      }),
    [filtered, sort],
  );

  const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = sorted.slice(current * PAGE, (current + 1) * PAGE);
  const draftIds = sorted.filter((it) => it.status === 'draft').map((it) => it.id);
  const chosen = draftIds.filter((id) => selected.has(id));

  // Tout changement de filtre ramène à la première page.
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(0);
    };
  const onSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'bentos' || key === 'created' ? 'desc' : 'asc' },
    );
  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="admin-card overflow-hidden">
      <header className="flex flex-col gap-3 border-b border-admin-border bg-admin-surface-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="admin-input h-9 w-[260px] py-0 text-[13px]"
            placeholder="Filtrer par titre ou sous-titre"
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            aria-label="Filtrer par titre ou sous-titre"
          />
          <select
            className="admin-select h-9 w-[210px] py-0 text-[13px]"
            value={status}
            onChange={(e) => reset(setStatus)(e.target.value as ItemStatus | 'all')}
            aria-label="Statut"
          >
            <option value="all">Tous statuts (hors fusionnés)</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
          <select
            className="admin-select h-9 w-[170px] py-0 text-[13px]"
            value={source}
            onChange={(e) => reset(setSource)(e.target.value as ItemSource | 'all')}
            aria-label="Provenance"
          >
            <option value="all">Toutes provenances</option>
            {(Object.keys(SOURCE_LABELS) as ItemSource[]).map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="admin-select h-9 w-[210px] py-0 text-[13px]"
            value={about}
            onChange={(e) => reset(setAbout)(e.target.value as AboutState | 'all')}
            aria-label="Présentation"
          >
            <option value="all">Toutes présentations</option>
            {(Object.keys(ABOUT_LABELS) as AboutState[]).map((s) => (
              <option key={s} value={s}>
                {ABOUT_LABELS[s]}
              </option>
            ))}
          </select>
          <FilterChip active={noImage} onClick={() => reset(setNoImage)(!noImage)}>
            Sans image
          </FilterChip>
          <FilterChip active={inBento} onClick={() => reset(setInBento)(!inBento)}>
            Dans un bento
          </FilterChip>
          <span className="ml-auto text-[13px] text-admin-muted">
            <strong className="text-admin-ink">{filtered.length}</strong> item
            {filtered.length > 1 ? 's' : ''}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip active={type === 'all'} onClick={() => reset(setType)('all')}>
            Tous types
          </FilterChip>
          {types.map((t) => (
            <FilterChip key={t.key} active={type === t.key} onClick={() => reset(setType)(t.key)}>
              {typeOptionLabel(t)}
            </FilterChip>
          ))}
        </div>
        {draftIds.length > 0 ? (
          <div className="flex items-center gap-2 text-[12px]">
            <span className="text-admin-muted">
              {draftIds.length} brouillon{draftIds.length > 1 ? 's' : ''} dans ce filtre :
            </span>
            <button
              type="button"
              onClick={() =>
                setSelected(new Set(chosen.length === draftIds.length ? [] : draftIds))
              }
              className="admin-btn admin-btn-sm"
            >
              {chosen.length === draftIds.length ? 'Tout décocher' : 'Tout cocher'}
            </button>
            <button
              type="button"
              disabled={pending || chosen.length === 0}
              onClick={() =>
                run(
                  async () => {
                    const res = await validateDraftsAction({ itemIds: chosen });
                    return res.ok ? { ok: true as const } : res;
                  },
                  `${chosen.length} brouillon${chosen.length > 1 ? 's' : ''} validé${chosen.length > 1 ? 's' : ''}.`,
                  () => setSelected(new Set()),
                )
              }
              className="admin-btn admin-btn-sm admin-btn-accent"
            >
              Valider la sélection ({chosen.length})
            </button>
          </div>
        ) : null}
      </header>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-admin-muted">
          Aucun item pour ces filtres.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-admin-border text-left text-[12px] text-admin-muted">
                <th className="w-8 py-2 pl-4" aria-label="Sélection" />
                <Th label="Titre" k="title" sort={sort} onSort={onSort} />
                <Th label="Type" k="type" sort={sort} onSort={onSort} />
                <Th label="Année" k="year" sort={sort} onSort={onSort} />
                <Th label="Statut" k="status" sort={sort} onSort={onSort} />
                <th className="px-2 py-2 font-medium">Provenance</th>
                <Th label="Bentos" k="bentos" sort={sort} onSort={onSort} />
                <Th label="Ajouté le" k="created" sort={sort} onSort={onSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {rows.map((it) => (
                <tr key={it.id} className="hover:bg-admin-surface-2">
                  <td className="w-8 py-2 pl-4">
                    {it.status === 'draft' ? (
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-bento-ink"
                        checked={selected.has(it.id)}
                        onChange={() => toggle(it.id)}
                        aria-label={`Sélectionner ${it.title}`}
                      />
                    ) : null}
                  </td>
                  <td className="max-w-[420px] px-2 py-1.5">
                    <div className="flex items-center gap-3">
                      <ItemThumb item={it} size="xs" />
                      <div className="flex min-w-0 flex-col">
                        <ItemLink item={it} className="truncate" />
                        {it.subtitle ? (
                          <span className="truncate text-[12px] text-admin-muted">
                            {it.subtitle}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-admin-ink-2">{it.typeLabel}</td>
                  <td className="px-2 py-1.5 font-mono text-[12px] text-admin-muted">
                    {it.year ?? ''}
                  </td>
                  <td className="px-2 py-1.5">
                    <StatusBadge status={it.status} />
                  </td>
                  <td className="px-2 py-1.5">
                    <SourceTag source={it.source} />
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono text-[12px]">
                    {it.bentoCount > 0 ? (
                      <strong>{it.bentoCount}</strong>
                    ) : (
                      <span className="text-admin-muted-2">0</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 pr-4 text-[12px] text-admin-muted">
                    {shortDate(it.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <footer className="flex items-center justify-between border-t border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
          <span>
            {current * PAGE + 1} à {Math.min((current + 1) * PAGE, sorted.length)} sur{' '}
            {sorted.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              className="admin-btn admin-btn-sm"
            >
              ← Précédents
            </button>
            <span>
              page {current + 1} / {pages}
            </span>
            <button
              type="button"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
              className="admin-btn admin-btn-sm"
            >
              Suivants →
            </button>
          </div>
        </footer>
      ) : null}
    </section>
  );
}

function Th({
  label,
  k,
  sort,
  onSort,
}: {
  label: string;
  k: SortKey;
  sort: Sort;
  onSort: (k: SortKey) => void;
}) {
  const active = sort.key === k;
  return (
    <th
      className="px-2 py-2 font-medium"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className={`inline-flex items-center gap-1 hover:text-admin-ink ${active ? 'text-admin-ink' : ''}`}
      >
        {label}
        <span className={active ? '' : 'opacity-30'} aria-hidden>
          {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  );
}
