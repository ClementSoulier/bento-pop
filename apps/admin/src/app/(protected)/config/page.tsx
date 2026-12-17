import { PageShell } from '@/components/AppShell/PageShell';
import { ConfigClient } from './ConfigClient';
import { loadSettings } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ConfigPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { settings } = await loadSettings();

  return (
    <PageShell crumbs="Paramètres globaux de la landing" title="Configuration">
      <ConfigClient settings={settings} />
    </PageShell>
  );
}
