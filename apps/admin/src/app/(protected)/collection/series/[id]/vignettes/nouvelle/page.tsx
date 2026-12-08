import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { SERIES_SIZE_MAX } from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { CollectionTabs } from '../../../../CollectionTabs';
import { loadSeriesPage } from '../load';
import { VignetteEditor } from '../VignetteEditor';

export const dynamic = 'force-dynamic';

/**
 * Une case de plus, au bout de la boîte (§7.1). Seulement en brouillon, et
 * jusqu'à neuf : la base le refuse ensuite, la page le dit avant.
 */
export default async function NewVignettePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const loaded = await loadSeriesPage(id);
  if (!loaded.ok) return loaded.page;
  const { series, vignettes } = loaded;

  const back = (
    <Link href={`/collection/series/${series.id}`} className="admin-btn admin-btn-sm">
      Retour à la série
    </Link>
  );
  const refusal =
    series.status !== 'draft'
      ? 'Sortie, une série ne gagne plus de case : sa boîte est la même pour tout le monde.'
      : vignettes.length >= SERIES_SIZE_MAX
        ? `Elle a déjà ses ${SERIES_SIZE_MAX} cases, le plus qu’une boîte en contient.`
        : null;

  return (
    <PageShell
      crumbs={`Collection · ${series.name} · case ${vignettes.length + 1}`}
      title="Nouvelle vignette"
      actions={back}
    >
      <CollectionTabs />
      {refusal ? (
        <p className="admin-card max-w-[720px] px-4 py-3 text-[13px]">{refusal}</p>
      ) : (
        <VignetteEditor series={series} vignettes={vignettes} />
      )}
    </PageShell>
  );
}
