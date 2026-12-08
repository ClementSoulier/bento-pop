import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import {
  CollectionNotMigrated,
  loadSeries,
  type SeriesRow,
  type VignetteRow,
} from '@/lib/collection';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../../CollectionTabs';
import { NotConfigured, NotMigrated } from '../../../Notices';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * La série d'une fiche de vignette, ou la page qui dit pourquoi elle ne se
 * lit pas (Supabase mobile absent, migration pas jouée). Une adresse qui ne
 * nomme pas une série donne un 404. Elle vérifie l'accès elle-même, comme
 * tout ce qui lit le projet mobile en clé de service.
 */
export async function loadSeriesPage(
  id: string,
): Promise<
  { ok: true; series: SeriesRow; vignettes: VignetteRow[] } | { ok: false; page: ReactElement }
> {
  await requireAdmin();
  if (!UUID.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) {
    return {
      ok: false,
      page: (
        <PageShell crumbs="Collection · vignette" title="Vignette">
          <CollectionTabs />
          <NotConfigured />
        </PageShell>
      ),
    };
  }
  try {
    const data = await loadSeries(mobile, id);
    if (!data) notFound();
    return { ok: true, ...data };
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
    return {
      ok: false,
      page: (
        <PageShell crumbs="Collection · vignette" title="Vignette">
          <CollectionTabs />
          <NotMigrated />
        </PageShell>
      ),
    };
  }
}

export function isUuid(id: string): boolean {
  return UUID.test(id);
}
