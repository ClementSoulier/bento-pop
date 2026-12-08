import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import {
  CollectionNotMigrated,
  effectiveStatus,
  loadCollectionEnabled,
  loadSeriesList,
} from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from './CollectionTabs';
import { NotMigrated, NotConfigured } from './Notices';
import { SeriesListClient } from './SeriesListClient';

export const dynamic = 'force-dynamic';

/**
 * La collection de l'app mobile, chantier 43 (§7.1 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`) : l'interrupteur en tête (D16), puis les
 * séries dans l'ordre de l'album, leurs chiffres et l'entrée vers leur fiche.
 */
export default async function CollectionPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Collection">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  let data;
  try {
    const [list, enabled] = await Promise.all([
      loadSeriesList(mobile),
      loadCollectionEnabled(mobile),
    ]);
    data = { ...list, enabled };
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
    return (
      <PageShell crumbs="Mobile · collection" title="Collection">
        <CollectionTabs />
        <NotMigrated />
      </PageShell>
    );
  }

  const released = data.rows.filter((r) => {
    const st = effectiveStatus(r);
    return st === 'published' || st === 'retired';
  }).length;

  return (
    <PageShell
      crumbs={`Mobile · ${data.rows.length} série${data.rows.length > 1 ? 's' : ''} · ${released} sortie${released > 1 ? 's' : ''}`}
      title="Collection"
      actions={
        <Link
          href="/collection/series/nouvelle"
          className="admin-btn admin-btn-primary admin-btn-sm"
        >
          Nouvelle série
        </Link>
      }
    >
      <CollectionTabs />
      <SeriesListClient rows={data.rows} keptMembers={data.keptMembers} enabled={data.enabled} />
    </PageShell>
  );
}
