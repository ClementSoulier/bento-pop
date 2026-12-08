import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { CollectionNotMigrated, SERIES_KIND_LABELS, loadSeries } from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../CollectionTabs';
import { NotConfigured, NotMigrated } from '../../Notices';
import { SeriesClient } from './SeriesClient';

export const dynamic = 'force-dynamic';

/**
 * La fiche d'une série (§7.1) : ses champs, ses gestes, ses cases dans leur
 * ordre, l'aperçu de sa boîte.
 */
export default async function SeriesPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Collection · série" title="Série">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }
  let data;
  try {
    data = await loadSeries(mobile, id);
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
    return (
      <PageShell crumbs="Collection · série" title="Série">
        <CollectionTabs />
        <NotMigrated />
      </PageShell>
    );
  }
  if (!data) notFound();

  return (
    <PageShell
      crumbs={`Collection · ${SERIES_KIND_LABELS[data.series.kind]} · ${data.vignettes.length} vignette${data.vignettes.length > 1 ? 's' : ''}`}
      title={data.series.name}
      actions={
        <Link href="/collection" className="admin-btn admin-btn-sm">
          Retour aux séries
        </Link>
      }
    >
      <CollectionTabs />
      <SeriesClient series={data.series} vignettes={data.vignettes} />
    </PageShell>
  );
}
