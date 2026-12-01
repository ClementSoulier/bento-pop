'use client';

/**
 * Vue « Fusions probables » : les items d'un même type au titre identique ou
 * voisin, côte à côte. On choisit l'item gardé (le plus utilisé est proposé),
 * puis on fusionne, ou on écarte la paire si ce sont deux œuvres distinctes.
 *
 * Une paire écartée l'est sur ce navigateur seulement (`localStorage`) : le
 * catalogue n'a pas encore de table pour s'en souvenir.
 */
import { useEffect, useMemo, useState } from 'react';
import { mergeItems, validateItem } from '../actions';
import {
  BentoCount,
  EmptyState,
  FilterChip,
  ItemLink,
  ItemThumb,
  ShowMore,
  SourceTag,
  StatusBadge,
  TypeTag,
  metaLine,
  shortDate,
  useReveal,
  useRunner,
  type HubItem,
} from './shared';
import { SectionTitle } from './ReviewView';

export type MergeRef = { kind: 'exact' | 'proche'; score: number; ids: string[] };

const IGNORED_KEY = 'bo-catalogue:fusions-ecartees';
const STEP = 20;

export const pairKey = (ids: readonly string[]) => [...ids].sort().join('+');

/** Les paires écartées sur ce navigateur, lues après le montage (pas de `localStorage` côté serveur). */
export function useIgnoredMerges() {
  const [ignored, setIgnored] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    try {
      setIgnored(new Set(JSON.parse(window.localStorage.getItem(IGNORED_KEY) ?? '[]') as string[]));
    } catch {
      setIgnored(new Set());
    }
  }, []);
  const ignore = (key: string) => {
    const next = new Set(ignored).add(key);
    window.localStorage.setItem(IGNORED_KEY, JSON.stringify([...next]));
    setIgnored(next);
  };
  const restore = () => {
    window.localStorage.removeItem(IGNORED_KEY);
    setIgnored(new Set());
  };
  return { ignored, ignore, restore };
}

export function MergeView({
  merges,
  byId,
  ignored,
  ignore,
  restore,
}: {
  merges: MergeRef[];
  byId: ReadonlyMap<string, HubItem>;
} & ReturnType<typeof useIgnoredMerges>) {
  const [kind, setKind] = useState<'all' | 'exact' | 'proche'>('all');

  const groups = useMemo(
    () =>
      merges.flatMap((m) => {
        const items = m.ids.map((id) => byId.get(id)).filter((i): i is HubItem => Boolean(i));
        return items.length > 1 ? [{ ...m, items, key: pairKey(m.ids) }] : [];
      }),
    [merges, byId],
  );
  const live = groups.filter((g) => !ignored.has(g.key));
  const shown = live.filter((g) => kind === 'all' || g.kind === kind);
  const { visible, rest, more } = useReveal(shown, STEP);

  const hiddenCount = groups.length - live.length;

  if (live.length === 0) {
    return (
      <EmptyState title="Aucune fusion probable.">
        On cherche, dans chaque type, les titres identiques ou très proches, en écartant les
        homonymes : années, numéros de volet ou sous-titres différents.
        {hiddenCount > 0 ? (
          <>
            {' '}
            <button type="button" onClick={restore} className="underline">
              Réafficher les {hiddenCount} paires écartées
            </button>
          </>
        ) : null}
      </EmptyState>
    );
  }

  const exact = live.filter((g) => g.kind === 'exact').length;
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle
        title="Fusions probables"
        count={live.length}
        hint="Même type, titre identique ou très proche. Les homonymes (années, numéros de volet ou sous-titres différents) sont déjà écartés. L’item le plus utilisé est proposé comme celui à garder."
      />
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip active={kind === 'all'} onClick={() => setKind('all')} count={live.length}>
          Toutes
        </FilterChip>
        <FilterChip active={kind === 'exact'} onClick={() => setKind('exact')} count={exact}>
          Même titre
        </FilterChip>
        <FilterChip
          active={kind === 'proche'}
          onClick={() => setKind('proche')}
          count={live.length - exact}
        >
          Titre proche
        </FilterChip>
        {hiddenCount > 0 ? (
          <button
            type="button"
            onClick={restore}
            className="ml-auto text-[12px] text-admin-muted underline"
          >
            {hiddenCount} paire{hiddenCount > 1 ? 's' : ''} écartée{hiddenCount > 1 ? 's' : ''} sur
            ce navigateur : réafficher
          </button>
        ) : null}
      </div>
      {visible.map((g) => (
        <MergeCard
          key={g.key}
          kind={g.kind}
          score={g.score}
          items={g.items}
          onIgnore={() => ignore(g.key)}
        />
      ))}
      <ShowMore rest={rest} step={STEP} onClick={more} />
    </section>
  );
}

function MergeCard({
  kind,
  score,
  items,
  onIgnore,
}: {
  kind: 'exact' | 'proche';
  score: number;
  items: HubItem[];
  onIgnore: () => void;
}) {
  const { pending, run } = useRunner();
  const [keeperId, setKeeperId] = useState(items[0]!.id);
  const keeper = items.find((i) => i.id === keeperId) ?? items[0]!;
  const losers = items.filter((i) => i.id !== keeper.id);
  const moved = losers.reduce((n, i) => n + i.bentoCount, 0);

  const merge = () =>
    run(async () => {
      const res = await mergeItems({ canonicalId: keeper.id, loserIds: losers.map((l) => l.id) });
      if (!res.ok) return res;
      // Garder une proposition plutôt que l'item validé : elle prend sa place, donc son statut.
      if (keeper.status !== 'validated' && items.some((i) => i.status === 'validated')) {
        return validateItem({ itemId: keeper.id });
      }
      return res;
    }, `Fusionné dans « ${keeper.title} ».`);

  return (
    <article className="admin-card flex flex-col gap-3 p-4">
      <header className="flex items-center gap-2 text-[12px] text-admin-muted">
        <TypeTag label={items[0]!.typeLabel} />
        <span
          className={`admin-badge ${kind === 'exact' ? 'admin-badge-live' : 'admin-badge-info'}`}
          title="Similarité des titres, sur leurs trigrammes"
        >
          {kind === 'exact' ? 'Même titre' : `Titre proche à ${Math.round(score * 100)} %`}
        </span>
      </header>
      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
        <legend className="sr-only">Item à garder</legend>
        {items.map((i) => {
          const kept = i.id === keeper.id;
          return (
            <label
              key={i.id}
              className={`flex cursor-pointer gap-3 rounded-lg border-2 p-3 transition ${
                kept
                  ? 'border-bento-ink bg-admin-yellow-soft/50 shadow-[0_3px_0_#0a0a0a]'
                  : 'border-admin-border hover:border-admin-border-strong'
              }`}
            >
              <ItemThumb item={i} size="lg" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2 text-[12px] font-semibold">
                  <input
                    type="radio"
                    name={`keeper-${items.map((x) => x.id).join('-')}`}
                    checked={kept}
                    onChange={() => setKeeperId(i.id)}
                    className="accent-bento-ink"
                  />
                  {kept ? 'Gardé' : 'Fusionné dedans'}
                </span>
                <ItemLink item={i} className="text-[15px] leading-snug" />
                {metaLine(i) ? (
                  <span className="text-[12px] text-admin-muted">{metaLine(i)}</span>
                ) : null}
                <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                  <StatusBadge status={i.status} />
                  <SourceTag source={i.source} />
                </span>
                <span className="text-[11px] text-admin-muted">
                  <BentoCount count={i.bentoCount} /> · ajouté le {shortDate(i.createdAt)}
                  {i.imageUrl ? '' : ' · sans image'}
                </span>
              </div>
            </label>
          );
        })}
      </fieldset>
      <footer className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-admin-muted">
          {moved > 0
            ? `${moved} case${moved > 1 ? 's' : ''} de bento passer${moved > 1 ? 'ont' : 'a'} sur « ${keeper.title} ». `
            : ''}
          Les autres titres deviennent des alias ; l’image, l’année et le sous-titre manquants sont
          repris.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onIgnore}
            disabled={pending}
            className="admin-btn admin-btn-sm admin-btn-ghost"
          >
            Pas un doublon
          </button>
          <button
            type="button"
            onClick={merge}
            disabled={pending}
            className="admin-btn admin-btn-sm admin-btn-primary"
          >
            {pending ? 'Fusion…' : `Garder « ${keeper.title} » et fusionner`}
          </button>
        </div>
      </footer>
    </article>
  );
}
