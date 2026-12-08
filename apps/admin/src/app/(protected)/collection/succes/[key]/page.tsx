import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { ACHIEVEMENT_KEY_PATTERN, loadAchievement } from '@/lib/achievements';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../CollectionTabs';
import { AchievementEditor } from '../AchievementEditor';

export const dynamic = 'force-dynamic';

/** La fiche d'un succès, chantier 42 (§7.1). */
export default async function AchievementPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ cree?: string }>;
}) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { key } = await params;
  const { cree } = await searchParams;
  if (!ACHIEVEMENT_KEY_PATTERN.test(key)) notFound();
  const mobile = createMobileClient();
  if (!mobile) notFound();
  const row = await loadAchievement(mobile, key);
  if (!row) notFound();

  return (
    <PageShell
      crumbs={`Collection · succès · ${row.key}`}
      title={row.title}
      actions={
        <Link href="/collection/succes" className="admin-btn admin-btn-sm">
          ← Succès
        </Link>
      }
    >
      <CollectionTabs />
      <AchievementEditor row={row} created={cree === '1'} />
    </PageShell>
  );
}
