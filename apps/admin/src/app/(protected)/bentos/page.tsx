import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { BentosClient } from './BentosClient';
import { loadPublishedBentos } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Page admin pour gérer les bentos publiés sur l'app mobile.
 *
 * Source de données : projet Supabase mobile (via service-role).
 * Pas de jointure SQL avec auth.users car cross-schema sensible — on fait
 * deux queries séparées (bentos + users) et on assemble côté serveur.
 */
export default async function BentosPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Bentos mobile" title="Bentos">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Le projet Supabase <strong>mobile</strong> n&apos;est pas configuré. Renseigne{' '}
          <code className="font-mono">MOBILE_SUPABASE_URL</code> et{' '}
          <code className="font-mono">MOBILE_SUPABASE_SERVICE_ROLE_KEY</code> dans{' '}
          <code className="font-mono">apps/admin/.env</code>.
        </div>
      </PageShell>
    );
  }

  const rows = await loadPublishedBentos(mobile);
  const featuredCount = rows.filter((r) => r.isFeatured).length;

  return (
    <PageShell
      crumbs={`Bentos mobile · ${rows.length} publié${rows.length > 1 ? 's' : ''} · ${featuredCount} featured`}
      title="Bentos"
    >
      <BentosClient rows={rows} />
    </PageShell>
  );
}
