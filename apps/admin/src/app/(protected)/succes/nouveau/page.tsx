import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { AchievementEditor } from '../AchievementEditor';

export const dynamic = 'force-dynamic';

/** Un succès neuf, chantier 42 (§7.1, D7) : créé inactif. */
export default async function NewAchievementPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  return (
    <PageShell
      crumbs="Succès · nouveau"
      title="Nouveau succès"
      actions={
        <Link href="/succes" className="admin-btn admin-btn-sm">
          ← Succès
        </Link>
      }
    >
      <AchievementEditor />
    </PageShell>
  );
}
