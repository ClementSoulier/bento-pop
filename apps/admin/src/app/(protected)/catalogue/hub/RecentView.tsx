'use client';

/**
 * Vue « Nouveautés » : ce qui est entré au catalogue ces derniers jours, jour
 * par jour, avec sa provenance (joueur, équipe, liste de départ, import) et
 * son statut.
 */
import { useMemo, useState } from 'react';
import { recentByDay, type ItemSource } from '@/lib/catalogue-insights';
import {
  BentoCount,
  EmptyState,
  FilterChip,
  ItemLink,
  ItemThumb,
  SOURCE_LABELS,
  SourceTag,
  StatusBadge,
  TypeTag,
  metaLine,
  type HubItem,
} from './shared';

const PERIODS = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
] as const;
const PER_DAY = 40;

export function RecentView({ items, nowIso }: { items: HubItem[]; nowIso: string }) {
  const [days, setDays] = useState<number>(7);
  const [source, setSource] = useState<ItemSource | 'all'>('all');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const inPeriod = useMemo(
    () =>
      recentByDay(
        items.filter((i) => i.status !== 'merged'),
        new Date(nowIso),
        days,
      ).flatMap((g) => g.items),
    [items, nowIso, days],
  );
  const sources = useMemo(() => {
    const counts = new Map<ItemSource, number>();
    for (const i of inPeriod) counts.set(i.source, (counts.get(i.source) ?? 0) + 1);
    return counts;
  }, [inPeriod]);
  const groups = useMemo(
    () =>
      recentByDay(
        inPeriod.filter((i) => source === 'all' || i.source === source),
        new Date(nowIso),
        days,
      ),
    [inPeriod, source, nowIso, days],
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <FilterChip key={p.days} active={days === p.days} onClick={() => setDays(p.days)}>
            {p.label}
          </FilterChip>
        ))}
        <span className="mx-1 h-5 w-px bg-admin-border" aria-hidden />
        <FilterChip
          active={source === 'all'}
          onClick={() => setSource('all')}
          count={inPeriod.length}
        >
          Toutes provenances
        </FilterChip>
        {(Object.keys(SOURCE_LABELS) as ItemSource[])
          .filter((s) => sources.has(s))
          .map((s) => (
            <FilterChip
              key={s}
              active={source === s}
              onClick={() => setSource(s)}
              count={sources.get(s)}
            >
              {SOURCE_LABELS[s]}
            </FilterChip>
          ))}
      </div>

      {groups.length === 0 ? (
        <EmptyState title={`Rien de neuf depuis ${days} jours.`}>
          Les propositions des joueurs, les items saisis par l’équipe et les listes de départ
          apparaissent ici, jour par jour.
        </EmptyState>
      ) : (
        groups.map((g) => {
          const open = expanded.has(g.key);
          const list = open ? g.items : g.items.slice(0, PER_DAY);
          return (
            <section key={g.key} className="flex flex-col gap-2">
              <h2 className="text-[15px] font-bold first-letter:uppercase">
                {g.label} <span className="font-semibold text-admin-muted">{g.items.length}</span>
              </h2>
              <div className="admin-card divide-y divide-admin-border overflow-hidden">
                {list.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="w-11 shrink-0 font-mono text-[11px] text-admin-muted">
                      {new Date(i.createdAt).toLocaleTimeString('fr-FR', {
                        timeZone: 'Europe/Paris',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <ItemThumb item={i} size="xs" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[14px]">
                        <ItemLink item={i} />
                        {metaLine(i) ? (
                          <span className="text-admin-muted"> · {metaLine(i)}</span>
                        ) : null}
                      </span>
                      <span className="flex items-center gap-2 text-[11px]">
                        <TypeTag label={i.typeLabel} />
                        <BentoCount count={i.bentoCount} />
                      </span>
                    </div>
                    <SourceTag source={i.source} />
                    <StatusBadge status={i.status} />
                  </div>
                ))}
              </div>
              {g.items.length > PER_DAY && !open ? (
                <button
                  type="button"
                  onClick={() => setExpanded((cur) => new Set(cur).add(g.key))}
                  className="admin-btn admin-btn-sm self-center"
                >
                  Voir les {g.items.length - PER_DAY} autres de ce jour
                </button>
              ) : null}
            </section>
          );
        })
      )}
    </div>
  );
}
