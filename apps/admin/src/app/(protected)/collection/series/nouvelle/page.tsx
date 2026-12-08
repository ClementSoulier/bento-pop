import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { CollectionTabs } from '../../CollectionTabs';
import { SeriesForm } from '../SeriesForm';

export const dynamic = 'force-dynamic';

/** Une série neuve, en brouillon (§7.1). Ses vignettes s'ajoutent ensuite. */
export default async function NewSeriesPage() {
  await requireAdmin();
  return (
    <PageShell
      crumbs="Collection · nouvelle série"
      title="Nouvelle série"
      actions={
        <Link href="/collection" className="admin-btn admin-btn-sm">
          Retour aux séries
        </Link>
      }
    >
      <CollectionTabs />
      <div className="max-w-[720px]">
        <SeriesForm
          initial={{ name: '', intro: '', kind: 'permanent', tint: 'yolk', coverUrl: '' }}
        />
      </div>
    </PageShell>
  );
}
