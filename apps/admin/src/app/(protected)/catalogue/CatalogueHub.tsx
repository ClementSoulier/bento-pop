'use client';

/**
 * Centre de tri du catalogue : une carte chiffrée par file de travail (à
 * valider, fusions probables, à illustrer, nouveautés, tout le catalogue),
 * qui sert d'onglet. La vue ouverte vit dans l'URL (`?vue=`), sans recharger
 * la page.
 *
 * Cf. docs/MON-BENTO-POP-CATALOG.md §14.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';
import { createDraftItem } from './[id]/actions';
import { searchAnyItems, type AnyItemMatch } from './actions';
import { ImagesView } from './hub/ImagesView';
import { MergeView, pairKey, useIgnoredMerges, type MergeRef } from './hub/MergeView';
import { RecentView } from './hub/RecentView';
import { ReviewView } from './hub/ReviewView';
import {
  FeedbackProvider,
  statusLabel,
  typeOptionLabel,
  useFeedback,
  type HubItem,
  type LookalikeRef,
  type TypeOption,
} from './hub/shared';
import { TableView, type TableFilters } from './hub/TableView';

export type HubView = 'valider' | 'fusions' | 'images' | 'nouveautes' | 'tout';

export type HubData = {
  items: HubItem[];
  pendingIds: string[];
  draftIds: string[];
  imageIds: string[];
  merges: MergeRef[];
  lookalikes: Record<string, LookalikeRef[]>;
  recentCount: number;
  todayCount: number;
  suggestionTotal: number;
  nowIso: string;
};

type Props = {
  data: HubData;
  types: TypeOption[];
  initialView: HubView;
  initialFilters: TableFilters;
};

export function CatalogueHub(props: Props) {
  return (
    <FeedbackProvider>
      <Hub {...props} />
    </FeedbackProvider>
  );
}

function Hub({ data, types, initialView, initialFilters }: Props) {
  const [view, setView] = useState<HubView>(initialView);
  const byId = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data.items]);
  const pick = (ids: string[]) =>
    ids.map((id) => byId.get(id)).filter((i): i is HubItem => Boolean(i));
  const pending = pick(data.pendingIds);
  const drafts = pick(data.draftIds);
  const toIllustrate = pick(data.imageIds);
  const illustratedInBentos = toIllustrate.filter((i) => i.bentoCount > 0).length;
  const validated = data.items.filter((i) => i.status === 'validated').length;
  const mergeState = useIgnoredMerges();
  const merges = data.merges.filter((m) => !mergeState.ignored.has(pairKey(m.ids)));

  const open = (next: HubView) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set('vue', next);
    if (next !== 'tout') {
      url.searchParams.delete('type');
      url.searchParams.delete('statut');
    }
    window.history.replaceState(null, '', url.toString());
  };

  const cards: QueueCardProps[] = [
    {
      view: 'valider',
      label: 'À valider',
      count: pending.length + drafts.length,
      accent: 'bg-bento-red',
      detail:
        pending.length + drafts.length === 0
          ? 'Rien en attente'
          : [plural(pending.length, 'proposition'), plural(drafts.length, 'brouillon')]
              .filter(Boolean)
              .join(' · '),
      urgent: pending.length > 0,
    },
    {
      view: 'fusions',
      label: 'Fusions probables',
      count: merges.length,
      accent: 'bg-admin-purple',
      detail:
        merges.length === 0
          ? 'Aucun doublon repéré'
          : `${merges.filter((m) => m.kind === 'exact').length} au même titre`,
    },
    {
      view: 'images',
      label: 'À illustrer',
      count: toIllustrate.length,
      accent: 'bg-admin-blue',
      detail:
        toIllustrate.length === 0
          ? 'Tout est illustré'
          : [
              `${illustratedInBentos} dans des bentos`,
              data.suggestionTotal ? `${data.suggestionTotal} avec suggestions` : '',
            ]
              .filter(Boolean)
              .join(' · '),
    },
    {
      view: 'nouveautes',
      label: 'Nouveautés',
      count: data.recentCount,
      accent: 'bg-admin-green',
      detail: data.todayCount > 0 ? `${data.todayCount} aujourd’hui · sur 7 jours` : 'sur 7 jours',
    },
    {
      view: 'tout',
      label: 'Tout le catalogue',
      count: validated,
      accent: 'bg-bento-ink',
      detail: `validés, sur ${data.items.filter((i) => i.status !== 'merged').length} items`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Toolbar types={types} />
      <div
        role="tablist"
        aria-label="Files du catalogue"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"
      >
        {cards.map((c) => (
          <QueueCard key={c.view} {...c} active={view === c.view} onOpen={() => open(c.view)} />
        ))}
      </div>
      <div role="tabpanel" id={`vue-${view}`} aria-labelledby={`onglet-${view}`}>
        {view === 'valider' ? (
          <ReviewView
            pending={pending}
            drafts={drafts}
            lookalikes={data.lookalikes}
            byId={byId}
            nowIso={data.nowIso}
          />
        ) : view === 'fusions' ? (
          <MergeView merges={data.merges} byId={byId} {...mergeState} />
        ) : view === 'images' ? (
          <ImagesView
            items={toIllustrate}
            suggestionTotal={data.suggestionTotal}
            nowIso={data.nowIso}
          />
        ) : view === 'nouveautes' ? (
          <RecentView items={data.items} nowIso={data.nowIso} />
        ) : (
          <TableView items={data.items} types={types} initial={initialFilters} />
        )}
      </div>
    </div>
  );
}

function plural(n: number, word: string): string {
  if (n === 0) return '';
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

// ─── Cartes des files ──────────────────────────────────────────────────

type QueueCardProps = {
  view: HubView;
  label: string;
  count: number;
  detail: string;
  accent: string;
  urgent?: boolean;
};

function QueueCard({
  view,
  label,
  count,
  detail,
  accent,
  urgent,
  active,
  onOpen,
}: QueueCardProps & { active: boolean; onOpen: () => void }) {
  const done = count === 0 && view !== 'tout' && view !== 'nouveautes';
  return (
    <button
      type="button"
      role="tab"
      id={`onglet-${view}`}
      aria-selected={active}
      aria-controls={`vue-${view}`}
      onClick={onOpen}
      className={`flex flex-col items-start gap-1 rounded-xl border-2 bg-white px-4 py-3 text-left transition ${
        active
          ? 'border-bento-ink shadow-[0_4px_0_#0a0a0a]'
          : 'border-admin-border hover:-translate-y-0.5 hover:border-admin-border-strong'
      }`}
    >
      <span className="flex items-center gap-2 text-[13px] font-semibold text-admin-ink-2">
        <span
          className={`h-2.5 w-2.5 rounded-full ${done ? 'bg-admin-muted-2' : accent}`}
          aria-hidden
        />
        {label}
        {urgent ? <span className="admin-badge admin-badge-live">à traiter</span> : null}
      </span>
      <span
        className={`text-[32px] font-bold leading-none tracking-tight ${done ? 'text-admin-muted-2' : 'text-admin-ink'}`}
      >
        {count.toLocaleString('fr-FR')}
      </span>
      <span className="text-[12px] text-admin-muted">{done ? `✓ ${detail}` : detail}</span>
    </button>
  );
}

// ─── Recherche et création ─────────────────────────────────────────────

function Toolbar({ types }: { types: TypeOption[] }) {
  const { report } = useFeedback();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<AnyItemMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onQueryChange = (q: string) => {
    setQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (q.trim().length < 2) {
        setMatches([]);
        return;
      }
      setSearching(true);
      const res = await searchAnyItems({ q });
      setSearching(false);
      if (!res.ok) {
        report(res.error, 'error');
        return;
      }
      setMatches(res.matches);
    }, 250);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <input
            className="admin-input w-full"
            placeholder="Chercher un item, quel que soit son statut"
            aria-label="Chercher un item"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMatches([]);
                setQuery('');
              }
            }}
          />
          {searching ? (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-admin-muted">
              …
            </span>
          ) : null}
          {matches.length > 0 ? (
            <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 divide-y divide-admin-border overflow-auto rounded-lg border border-admin-border bg-white shadow-admin-modal">
              {matches.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/catalogue/${m.id}`}
                    className="flex items-center gap-3 px-3 py-2 text-[13px] hover:bg-admin-surface-2"
                    onClick={() => {
                      setMatches([]);
                      setQuery('');
                    }}
                  >
                    <span className="flex-1 truncate font-semibold">{m.title}</span>
                    <span className="text-[12px] text-admin-muted">{m.typeLabel}</span>
                    <span className="w-[84px] text-right text-[12px] text-admin-muted">
                      {statusLabel(m.status)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <Link href="/catalogue/types" className="admin-btn">
          Types
        </Link>
        <button
          type="button"
          onClick={() => setShowNew((s) => !s)}
          className="admin-btn admin-btn-primary"
        >
          {showNew ? 'Annuler' : '+ Nouvel item'}
        </button>
      </div>
      {showNew ? <NewDraftForm types={types} onDone={() => setShowNew(false)} /> : null}
    </div>
  );
}

function NewDraftForm({ types, onDone }: { types: TypeOption[]; onDone: () => void }) {
  const router = useRouter();
  const { report } = useFeedback();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState('');
  const [typeKey, setTypeKey] = useState<string>(
    types.find((t) => t.active)?.key ?? types[0]?.key ?? '',
  );

  const onSubmit = () => {
    if (title.trim().length < 1 || typeKey === '') return;
    startTransition(async () => {
      try {
        // createDraftItem redirige vers la fiche du brouillon créé.
        await createDraftItem({ typeKey, title: title.trim() });
        router.refresh();
        onDone();
      } catch (e) {
        report((e as Error).message, 'error');
      }
    });
  };

  return (
    <div className="admin-card flex items-center gap-3 px-4 py-3">
      <select
        className="admin-select w-[180px]"
        value={typeKey}
        onChange={(e) => setTypeKey(e.target.value)}
        aria-label="Type du nouvel item"
      >
        {types.map((t) => (
          <option key={t.key} value={t.key}>
            {typeOptionLabel(t)}
          </option>
        ))}
      </select>
      <input
        className="admin-input flex-1"
        placeholder="Titre de l’item"
        aria-label="Titre du nouvel item"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSubmit();
        }}
        maxLength={200}
        autoFocus
      />
      <button
        type="button"
        onClick={onSubmit}
        disabled={pending || title.trim().length === 0}
        className="admin-btn admin-btn-primary"
      >
        {pending ? 'Création…' : 'Créer le brouillon'}
      </button>
    </div>
  );
}
