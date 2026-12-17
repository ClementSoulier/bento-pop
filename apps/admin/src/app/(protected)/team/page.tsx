import { PageShell } from '@/components/AppShell/PageShell';
import { TeamClient } from './TeamClient';
import { loadTeam } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { members } = await loadTeam();

  return (
    <PageShell crumbs={`Membres · ${members.length} fiche${members.length > 1 ? 's' : ''}`} title="La Team">
      <TeamClient members={members} />
    </PageShell>
  );
}
