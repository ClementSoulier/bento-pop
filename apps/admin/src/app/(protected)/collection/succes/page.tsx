import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { loadAchievements, loadAchievementsEnabled } from '@/lib/achievements';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../CollectionTabs';
import { AchievementsClient } from './AchievementsClient';

export const dynamic = 'force-dynamic';

/**
 * Les succès de l'app mobile, chantier 42 (§7.1 de
 * `docs/UX-42-SUCCES-VISIBLES.md`) : l'interrupteur, la liste dans l'ordre de
 * l'app, et l'entrée vers la fiche de chacun. L'onglet Succès de la rubrique
 * « Collection (mobile) » depuis le chantier 43 (D17).
 */
export default async function AchievementsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · succès" title="Succès">
        <CollectionTabs />
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
          <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
        </div>
      </PageShell>
    );
  }

  const [rows, enabled] = await Promise.all([
    loadAchievements(mobile),
    loadAchievementsEnabled(mobile),
  ]);
  const active = rows.filter((r) => r.active).length;

  return (
    <PageShell
      crumbs={`Mobile · ${rows.length} succès · ${active} actif${active > 1 ? 's' : ''}`}
      title="Succès"
      actions={
        <Link
          href="/collection/succes/nouveau"
          className="admin-btn admin-btn-primary admin-btn-sm"
        >
          Nouveau succès
        </Link>
      }
    >
      <CollectionTabs />
      <AchievementsClient rows={rows} enabled={enabled} />
    </PageShell>
  );
}
