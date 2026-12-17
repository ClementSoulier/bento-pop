import { PageShell } from '@/components/AppShell/PageShell';
import { LinksClient } from './LinksClient';
import { loadLinks } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LinksPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { links, ctas, heroTiktok } = await loadLinks();

  return (
    <PageShell crumbs="Vidéo · TikTok · réseaux · contact · boutons" title="Liens & CTAs">
      <LinksClient
        links={links}
        ctas={ctas}
        heroTiktok={heroTiktok}
      />
    </PageShell>
  );
}
