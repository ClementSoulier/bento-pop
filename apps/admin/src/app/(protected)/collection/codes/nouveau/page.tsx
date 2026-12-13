import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import {
  CodesNotMigrated,
  availableWords,
  defaultLastDay,
  loadCodesByEpisode,
  loadCodesEnabled,
  loadEpisodeCases,
  parisInputOf,
  proposedOpening,
} from '@/lib/codes';
import { CollectionNotMigrated, loadCollectionEnabled } from '@/lib/collection';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../CollectionTabs';
import { NotConfigured } from '../../Notices';
import { loadSiteEpisodes } from '../episodes';
import { NewEpisodeCodeForm } from './NewEpisodeCodeForm';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * « Nouveau code d'épisode », chantier 45 (§7.2). Depuis « Émissions »,
 * `?episode=<id>` arrive avec l'épisode choisi (§7.3).
 */
export default async function NewEpisodeCodePage({
  searchParams,
}: {
  searchParams: Promise<{ episode?: string }>;
}) {
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · codes" title="Nouveau code d’épisode">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const { episode } = await searchParams;
  const now = new Date();
  let data;
  try {
    const [collectionOn, codesOn, series, byEpisode, words, episodes] = await Promise.all([
      loadCollectionEnabled(mobile),
      loadCodesEnabled(mobile),
      loadEpisodeCases(mobile, now),
      loadCodesByEpisode(mobile, now),
      availableWords(mobile),
      loadSiteEpisodes(),
    ]);
    data = { collectionOn, codesOn, series, byEpisode, words, episodes };
  } catch (error) {
    if (!(error instanceof CodesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · codes" title="Nouveau code d’épisode">
        <CollectionTabs />
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          La base de l’app ne connaît pas encore les codes : la migration{' '}
          <code className="font-mono">20261211100000_codes.sql</code> n’est pas jouée.
        </div>
      </PageShell>
    );
  }

  const { collectionOn, codesOn, series, byEpisode, words, episodes } = data;
  const liveByEpisode: Record<string, string> = {};
  for (const [id, c] of byEpisode) {
    if (c.state !== 'cut') liveByEpisode[id] = c.word;
  }
  const chosen =
    episode && UUID.test(episode) && !liveByEpisode[episode]
      ? (episodes?.find((e) => e.id === episode) ?? null)
      : null;
  const opensAt = proposedOpening(chosen?.publishedAt ?? null, now);

  return (
    <PageShell crumbs="Mobile · codes" title="Nouveau code d’épisode">
      <CollectionTabs />
      <NewEpisodeCodeForm
        episodes={episodes}
        liveByEpisode={liveByEpisode}
        series={series}
        words={words}
        initial={{
          episodeId: chosen?.id ?? '',
          opening: parisInputOf(opensAt),
          lastDay: defaultLastDay(opensAt),
        }}
        collectionOn={collectionOn}
        codesOn={codesOn}
      />
    </PageShell>
  );
}
