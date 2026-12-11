import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import {
  CODE_STATE_LABELS,
  CodesNotMigrated,
  availableWords,
  loadCodesEnabled,
  loadEpisodeCases,
  loadEpisodeCode,
} from '@/lib/codes';
import { CollectionNotMigrated, loadCollectionEnabled } from '@/lib/collection';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../../CollectionTabs';
import { NotConfigured } from '../../Notices';
import { EpisodeCodeClient } from './EpisodeCodeClient';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La fiche d'un code d'épisode, chantier 45 (§7.2) : son suivi, sa fenêtre, sa coupure. */
export default async function EpisodeCodePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · codes" title="Code d’épisode">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const now = new Date();
  let data;
  try {
    const code = await loadEpisodeCode(mobile, id, now);
    if (!code) notFound();
    const editable = code.state === 'upcoming';
    const [collectionOn, codesOn, series, words] = await Promise.all([
      loadCollectionEnabled(mobile),
      loadCodesEnabled(mobile),
      editable ? loadEpisodeCases(mobile, now) : Promise.resolve([]),
      editable ? availableWords(mobile) : Promise.resolve([]),
    ]);
    data = { code, collectionOn, codesOn, series, words };
  } catch (error) {
    if (!(error instanceof CodesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · codes" title="Code d’épisode">
        <CollectionTabs />
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          La base de l’app ne connaît pas encore les codes : la migration{' '}
          <code className="font-mono">20261211100000_codes.sql</code> n’est pas jouée.
        </div>
      </PageShell>
    );
  }

  const { code, collectionOn, codesOn, series, words } = data;
  return (
    <PageShell
      crumbs={`Mobile · codes · ${CODE_STATE_LABELS[code.state]}`}
      title={code.word}
      actions={
        <Link href="/collection/codes" className="admin-btn admin-btn-sm">
          Tous les codes
        </Link>
      }
    >
      <CollectionTabs />
      <EpisodeCodeClient
        code={code}
        series={series}
        words={words}
        collectionOn={collectionOn}
        codesOn={codesOn}
      />
    </PageShell>
  );
}
