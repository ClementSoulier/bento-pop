import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import {
  CollectionNotMigrated,
  SERIES_KIND_LABELS,
  effectiveStatus,
  loadCollectionEnabled,
  loadSeries,
} from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { collectionSeriesText } from '@/lib/push/content';
import { seriesAudience } from '@/lib/push/pipeline';
import { createPushRuntime } from '@/lib/push/runtime';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../CollectionTabs';
import { NotConfigured, NotMigrated } from '../../Notices';
import { SeriesClient } from './SeriesClient';

export const dynamic = 'force-dynamic';

/**
 * La fiche d'une série (§7.1) : ses champs, ses gestes, ses cases dans leur
 * ordre, l'aperçu de sa boîte. Chantier 44 (§7.2) : « Dans les capsules » et
 * l'annonce par push, avec son texte et les appareils qu'elle toucherait.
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
  let collectionOn = false;
  try {
    const [loaded, on] = await Promise.all([loadSeries(mobile, id), loadCollectionEnabled(mobile)]);
    data = loaded;
    collectionOn = on;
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

  // Les appareils qu'une annonce toucherait, compté seulement quand elle
  // reste possible, à la publication ou après : la lecture parcourt les
  // appareils qui acceptent les nouveautés.
  let audience: number | null = null;
  const status = effectiveStatus(data.series);
  if (collectionOn && status !== 'retired' && data.series.announcedAt === null) {
    const runtime = createPushRuntime();
    if (runtime) {
      try {
        audience = (await seriesAudience(runtime, new Date())).length;
      } catch {
        audience = null;
      }
    }
  }
  const announce = {
    text: collectionSeriesText(data.series.name, data.series.inCapsules),
    collectionOn,
    audience,
  };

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
      <SeriesClient series={data.series} vignettes={data.vignettes} announce={announce} />
    </PageShell>
  );
}
