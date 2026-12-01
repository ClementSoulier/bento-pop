'use client';

/**
 * Vue « À illustrer » : les items validés sans image, ceux que des bentos
 * portent déjà en tête (ils s'affichent sans visuel dans l'app), puis les
 * plus récents. Recherche Commons en ligne, ou renvoi vers la file des
 * suggestions du script quand il en a déposé.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  EmptyState,
  FilterChip,
  ImageSearchPanel,
  ItemLink,
  ItemThumb,
  ShowMore,
  TypeTag,
  metaLine,
  relativeTime,
  useReveal,
  type HubItem,
} from './shared';
import { SectionTitle } from './ReviewView';

const STEP = 30;

export function ImagesView({
  items,
  suggestionTotal,
  nowIso,
}: {
  items: HubItem[];
  suggestionTotal: number;
  nowIso: string;
}) {
  const [type, setType] = useState<string>('all');
  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) counts.set(i.typeLabel, (counts.get(i.typeLabel) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const filtered = type === 'all' ? items : items.filter((i) => i.typeLabel === type);
  const used = filtered.filter((i) => i.bentoCount > 0);
  const unused = filtered.filter((i) => i.bentoCount === 0);

  if (items.length === 0) {
    return (
      <EmptyState title="Tout le catalogue validé a une image.">
        Un item validé sans image apparaîtra ici, en tête s’il est déjà dans des bentos.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {suggestionTotal > 0 ? (
        <Link
          href="/catalogue/illustrations"
          className="admin-card flex items-center justify-between gap-3 border-admin-blue/40 bg-admin-blue-soft/40 px-4 py-3 text-[13px] hover:border-admin-blue"
        >
          <span>
            Le script a proposé des images pour <strong>{suggestionTotal}</strong> item
            {suggestionTotal > 1 ? 's' : ''} : il reste à choisir.
          </span>
          <span className="font-semibold">Trancher les suggestions →</span>
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip active={type === 'all'} onClick={() => setType('all')} count={items.length}>
          Tous types
        </FilterChip>
        {types.map(([label, count]) => (
          <FilterChip
            key={label}
            active={type === label}
            onClick={() => setType(label)}
            count={count}
          >
            {label}
          </FilterChip>
        ))}
      </div>
      <Group
        key={`used-${type}`}
        title="Déjà dans des bentos"
        hint="Ils s’affichent sans visuel dans l’app : à illustrer d’abord."
        items={used}
        nowIso={nowIso}
      />
      <Group
        key={`unused-${type}`}
        title="Pas encore dans un bento"
        hint="Du plus récent au plus ancien."
        items={unused}
        nowIso={nowIso}
      />
    </div>
  );
}

function Group({
  title,
  hint,
  items,
  nowIso,
}: {
  title: string;
  hint: string;
  items: HubItem[];
  nowIso: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const { visible, rest, more } = useReveal(items, STEP);
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle title={title} count={items.length} hint={hint} />
      <div className="admin-card divide-y divide-admin-border overflow-hidden">
        {visible.map((i) => (
          <div key={i.id} className="flex flex-col gap-2 px-4 py-2.5">
            <div className="flex items-center gap-3">
              <ItemThumb item={i} size="xs" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px]">
                  <ItemLink item={i} />
                  {metaLine(i) ? <span className="text-admin-muted"> · {metaLine(i)}</span> : null}
                </span>
                <span className="flex items-center gap-2 text-[11px] text-admin-muted">
                  <TypeTag label={i.typeLabel} />
                  <span>validé, ajouté {relativeTime(i.createdAt, nowIso)}</span>
                </span>
              </div>
              {i.bentoCount > 0 ? (
                <span className="rounded-full bg-admin-yellow-soft px-2.5 py-1 text-[12px] font-bold text-admin-ink">
                  {i.bentoCount} bento{i.bentoCount > 1 ? 's' : ''}
                </span>
              ) : null}
              {i.suggestionCount > 0 ? (
                <Link
                  href="/catalogue/illustrations"
                  className="admin-badge admin-badge-info hover:underline"
                >
                  {i.suggestionCount} image{i.suggestionCount > 1 ? 's' : ''} proposée
                  {i.suggestionCount > 1 ? 's' : ''}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen((cur) => (cur === i.id ? null : i.id))}
                className={`admin-btn admin-btn-sm ${open === i.id ? '' : 'admin-btn-accent'}`}
              >
                {open === i.id ? 'Fermer' : 'Chercher une image'}
              </button>
            </div>
            {open === i.id ? <ImageSearchPanel itemId={i.id} onDone={() => setOpen(null)} /> : null}
          </div>
        ))}
      </div>
      <ShowMore rest={rest} step={STEP} onClick={more} />
    </section>
  );
}
