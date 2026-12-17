import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { IllustrationsClient } from './IllustrationsClient';
import { loadSuggestionGroups } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * File de revue des illustrations proposées par le script
 * `catalog-images.mjs` (cf. apps/admin/scripts). Le script illustre tout
 * seul ce dont il est sûr (titre + type Wikidata + licence Commons qui
 * concordent) et dépose ici tout ce qui demande un arbitrage humain :
 * homonymes, catégories où l'image libre n'existe pas (films, séries),
 * descriptions Wikidata manquantes.
 *
 * Un item dont l'image est arrivée entre-temps (upload manuel, autre
 * suggestion) est masqué : ses suggestions restent en base mais n'ont plus
 * d'objet.
 */
export default async function IllustrationsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Catalogue · illustrations" title="Illustrations à trancher">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
          <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
        </div>
      </PageShell>
    );
  }

  const groups = await loadSuggestionGroups(mobile);
  if (groups.length === 0) {
    return (
      <PageShell crumbs="Catalogue · illustrations" title="Illustrations à trancher">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Aucune suggestion en attente. Lance{' '}
          <code>pnpm --filter @bento-pop/admin catalog:images -- --apply</code> pour en produire.
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      crumbs={`Catalogue · ${groups.length} items à illustrer`}
      title="Illustrations à trancher"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-[13px] text-admin-muted">
          Propositions Wikimedia Commons que le script n&apos;a pas osé poser tout seul. Une image
          acceptée est copiée dans le bucket <code>item-images</code> et créditée automatiquement.
        </p>
        <Link href="/catalogue?vue=images" className="admin-btn admin-btn-sm shrink-0">
          ← Items à illustrer
        </Link>
      </div>
      <IllustrationsClient groups={groups} />
    </PageShell>
  );
}
