import { PageShell } from '@/components/AppShell/PageShell';
import { EmissionsClient, type EpisodeCodeBrief } from './EmissionsClient';
import { loadShowEpisodes } from './load';
import { loadCodesByEpisode } from '@/lib/codes';
import { createMobileClient } from '@/lib/supabase/mobile';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function EmissionsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { episodes, team } = await loadShowEpisodes();

  // Chantier 45 (§7.3) : le code de vignette de chaque épisode, s'il y en a.
  // La base de l'app peut manquer ou ne pas connaître les codes : l'éditeur
  // n'en parle alors pas.
  let codes: Record<string, EpisodeCodeBrief> | null = null;
  const mobile = createMobileClient();
  if (mobile) {
    try {
      codes = {};
      for (const [episodeId, c] of await loadCodesByEpisode(mobile)) {
        codes[episodeId] = {
          id: c.id,
          word: c.word,
          state: c.state,
          opensAt: c.opensAt,
          endsAt: c.endsAt,
        };
      }
    } catch {
      codes = null;
    }
  }

  return (
    <PageShell
      crumbs={`Émissions · ${episodes.length} fiche${episodes.length > 1 ? 's' : ''}`}
      title="Émissions YouTube"
    >
      <EmissionsClient episodes={episodes} team={team} codes={codes} />
    </PageShell>
  );
}
