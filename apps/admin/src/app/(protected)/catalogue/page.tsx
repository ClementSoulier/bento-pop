import { PageShell } from '@/components/AppShell/PageShell';
import {
  findMergeSuggestions,
  imagePriority,
  lookalikesFor,
  recentByDay,
  sourceOf,
} from '@/lib/catalogue-insights';
import { readAll, STATUS_LABELS, type ItemStatus } from '@/lib/catalogue-types';
import { aboutState } from '@/lib/item-about';
import { createMobileClient } from '@/lib/supabase/mobile';
import { requireAdmin } from '@/lib/auth';
import { CatalogueHub, type HubData, type HubView } from './CatalogueHub';
import type { HubItem, TypeOption } from './hub/shared';

type SearchParams = Promise<{ vue?: string; type?: string; statut?: string }>;

export const dynamic = 'force-dynamic';

const VIEWS: readonly HubView[] = ['valider', 'fusions', 'images', 'nouveautes', 'tout'];

/**
 * Centre de tri du catalogue (cf. docs/MON-BENTO-POP-CATALOG.md §14). Une
 * seule lecture des items et de leur usage dans les bentos nourrit toutes les
 * files : propositions et brouillons à valider, fusions probables, items à
 * illustrer, nouveautés, et le tableau complet.
 *
 * `?vue=` ouvre une file ; `?type=book&statut=draft` (liens de l'écran Types)
 * ouvre le tableau filtré.
 */
export default async function CataloguePage({ searchParams }: { searchParams: SearchParams }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { vue, type: typeParam, statut: statusParam } = await searchParams;
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Catalogue mobile" title="Catalogue">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
          <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
        </div>
      </PageShell>
    );
  }

  // Types, actifs ou non : on amorce un type avant de l'activer.
  const { data: typeRows } = await mobile
    .from('item_types')
    .select('id, key, label_fr, is_active, display_order')
    .order('display_order');
  const typeById = new Map((typeRows ?? []).map((t) => [t.id, t]));
  const types: TypeOption[] = (typeRows ?? []).map((t) => ({
    id: t.id,
    key: t.key,
    label: t.label_fr,
    active: t.is_active,
  }));

  // Tout le catalogue, par pages : Supabase coupe une réponse à 1 000 lignes
  // sans le dire.
  const [rawItems, bentoItems, suggestions] = await Promise.all([
    readAll((from, to) =>
      mobile
        .from('items')
        .select(
          'id, title, subtitle, year, image_url, type_id, status, created_at, external_source, external_id, submitted_by, submitted_at, about, about_checked_at',
        )
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      mobile
        .from('bento_items')
        .select('item_id')
        .order('bento_id')
        .order('category_id')
        .range(from, to),
    ),
    readAll((from, to) =>
      mobile
        .from('item_image_suggestions')
        .select('item_id')
        .eq('status', 'pending')
        .order('id')
        .range(from, to),
    ),
  ]);

  const bentoCount = new Map<string, number>();
  for (const bi of bentoItems) bentoCount.set(bi.item_id, (bentoCount.get(bi.item_id) ?? 0) + 1);
  const suggestionCount = new Map<string, number>();
  for (const s of suggestions)
    suggestionCount.set(s.item_id, (suggestionCount.get(s.item_id) ?? 0) + 1);

  // Auteurs des propositions. L'auteur est le compte, pas le profil
  // (chantier 17, D13) : on propose avant d'avoir un pseudo.
  const authorIds = [
    ...new Set(
      rawItems
        .filter((i) => i.status === 'pending' && i.submitted_by)
        .map((i) => i.submitted_by as string),
    ),
  ];
  const { data: authors } = authorIds.length
    ? await mobile.from('users').select('id, pseudo').in('id', authorIds)
    : { data: [] as { id: string; pseudo: string }[] };
  const pseudoById = new Map((authors ?? []).map((u) => [u.id, u.pseudo]));

  const items: HubItem[] = rawItems.map((i) => ({
    id: i.id,
    title: i.title,
    subtitle: i.subtitle ?? null,
    year: i.year ?? null,
    typeId: i.type_id,
    typeKey: typeById.get(i.type_id)?.key ?? null,
    typeLabel: typeById.get(i.type_id)?.label_fr ?? '?',
    status: i.status as ItemStatus,
    imageUrl: i.image_url ?? null,
    createdAt: i.created_at,
    submittedAt: i.submitted_at ?? null,
    bentoCount: bentoCount.get(i.id) ?? 0,
    source: sourceOf(i.external_source ?? null, i.external_id ?? null),
    author: i.submitted_by ? { pseudo: pseudoById.get(i.submitted_by) ?? null } : null,
    suggestionCount: suggestionCount.get(i.id) ?? 0,
    aboutState: aboutState({
      title: i.title,
      subtitle: i.subtitle,
      typeKey: typeById.get(i.type_id)?.key ?? '',
      about: i.about,
      aboutCheckedAt: i.about_checked_at,
    }),
  }));

  // Les files.
  const now = new Date();
  const pending = items
    .filter((i) => i.status === 'pending')
    .sort((a, b) => (a.submittedAt ?? a.createdAt).localeCompare(b.submittedAt ?? b.createdAt));
  const drafts = items.filter((i) => i.status === 'draft');
  const lookalikes: HubData['lookalikes'] = {};
  for (const item of [...pending, ...drafts]) {
    const hits = lookalikesFor(item, items);
    if (hits.length > 0) {
      lookalikes[item.id] = hits.map((h) => ({
        id: h.item.id,
        score: h.score,
        warning: h.warning,
        likely: h.likely,
      }));
    }
  }
  const recent = recentByDay(
    items.filter((i) => i.status !== 'merged'),
    now,
    7,
  );

  const data: HubData = {
    items,
    pendingIds: pending.map((i) => i.id),
    draftIds: drafts.map((i) => i.id),
    imageIds: imagePriority(items).map((i) => i.id),
    merges: findMergeSuggestions(items).map((m) => ({
      kind: m.kind,
      score: m.score,
      ids: m.items.map((i) => i.id),
    })),
    lookalikes,
    recentCount: recent.reduce((n, g) => n + g.items.length, 0),
    todayCount: recent.find((g) => g.label === "Aujourd'hui")?.items.length ?? 0,
    // Comme /catalogue/illustrations : un item déjà illustré, refusé ou fusionné
    // n'a plus de suggestion à trancher.
    suggestionTotal: items.filter(
      (i) =>
        i.suggestionCount > 0 && !i.imageUrl && i.status !== 'merged' && i.status !== 'rejected',
    ).length,
    nowIso: now.toISOString(),
  };

  const filtersAsked = typeParam !== undefined || statusParam !== undefined;
  const initialView: HubView = VIEWS.includes(vue as HubView)
    ? (vue as HubView)
    : filtersAsked
      ? 'tout'
      : data.pendingIds.length + data.draftIds.length > 0
        ? 'valider'
        : data.merges.length > 0
          ? 'fusions'
          : data.imageIds.length > 0
            ? 'images'
            : 'nouveautes';

  return (
    <PageShell
      crumbs={`Catalogue · ${pending.length} proposition${pending.length > 1 ? 's' : ''} en attente`}
      title="Catalogue"
    >
      <CatalogueHub
        data={data}
        types={types}
        initialView={initialView}
        initialFilters={{
          type: types.some((t) => t.key === typeParam) ? (typeParam ?? 'all') : 'all',
          status: statusParam && statusParam in STATUS_LABELS ? (statusParam as ItemStatus) : 'all',
        }}
      />
    </PageShell>
  );
}
