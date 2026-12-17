import { PageShell } from '@/components/AppShell/PageShell';
import { STATUS_LABELS, type ItemStatus } from '@/lib/catalogue-types';
import { createMobileClient } from '@/lib/supabase/mobile';
import { requireAdmin } from '@/lib/auth';
import { CatalogueHub, type HubView } from './CatalogueHub';
import { loadCatalogue } from './load';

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

  const { data, types } = await loadCatalogue(mobile);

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
      crumbs={`Catalogue · ${data.pendingIds.length} proposition${data.pendingIds.length > 1 ? 's' : ''} en attente`}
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
