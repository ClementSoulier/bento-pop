import { PageShell } from '@/components/AppShell/PageShell';
import { PodcastsClient } from './PodcastsClient';
import { loadPodcastEpisodes } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PodcastsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { episodes, team } = await loadPodcastEpisodes();

  return (
    <PageShell
      crumbs={`Podcasts · ${episodes.length} fiche${episodes.length > 1 ? 's' : ''}`}
      title="Podcasts"
    >
      <PodcastsClient episodes={episodes} team={team} />
    </PageShell>
  );
}
