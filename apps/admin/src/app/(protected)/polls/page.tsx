import { PageShell } from '@/components/AppShell/PageShell';
import { PollsClient } from './PollsClient';
import { loadPolls } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PollsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { polls } = await loadPolls();

  return (
    <PageShell crumbs="Thermomètre Pop Culture" title="Sondages">
      <PollsClient polls={polls} />
    </PageShell>
  );
}
