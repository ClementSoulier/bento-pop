import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { CollectionTabs } from '../../../../CollectionTabs';
import { isUuid, loadSeriesPage } from '../load';
import { VignetteEditor } from '../VignetteEditor';

export const dynamic = 'force-dynamic';

/** La fiche d'une case (§7.1) : ses champs et son aperçu en direct. */
export default async function VignettePage({
  params,
}: {
  params: Promise<{ id: string; vid: string }>;
}) {
  await requireAdmin();
  const { id, vid } = await params;
  if (!isUuid(vid)) notFound();
  const loaded = await loadSeriesPage(id);
  if (!loaded.ok) return loaded.page;
  const { series, vignettes } = loaded;
  const vignette = vignettes.find((v) => v.id === vid);
  if (!vignette) notFound();

  const copies =
    vignette.copies > 0
      ? ` · ${vignette.copies.toLocaleString('fr-FR')} exemplaire${vignette.copies > 1 ? 's' : ''}`
      : '';

  return (
    <PageShell
      crumbs={`Collection · ${series.name} · case ${vignette.number} sur ${vignettes.length}${copies}`}
      title={vignette.name}
      actions={
        <Link href={`/collection/series/${series.id}`} className="admin-btn admin-btn-sm">
          Retour à la série
        </Link>
      }
    >
      <CollectionTabs />
      <VignetteEditor key={vignette.id} series={series} vignettes={vignettes} vignette={vignette} />
    </PageShell>
  );
}
