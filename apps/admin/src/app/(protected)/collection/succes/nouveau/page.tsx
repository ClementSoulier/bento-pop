import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { CollectionTabs } from '../../CollectionTabs';
import { AchievementEditor } from '../AchievementEditor';

export const dynamic = 'force-dynamic';

/** Un succès neuf, chantier 42 (§7.1, D7) : créé inactif. */
export default async function NewAchievementPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  return (
    <PageShell
      crumbs="Collection · succès · nouveau"
      title="Nouveau succès"
      actions={
        <Link href="/collection/succes" className="admin-btn admin-btn-sm">
          ← Succès
        </Link>
      }
    >
      <CollectionTabs />
      <AchievementEditor />
    </PageShell>
  );
}
