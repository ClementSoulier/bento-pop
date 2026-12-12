import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { parseCommentQuery } from '@/lib/moderation/comment-list';
import { loadComments, loadReportedComments } from '@/lib/moderation/comments';
import { purgeModeration } from '@/lib/moderation/store';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CommentsClient } from './CommentsClient';

export const dynamic = 'force-dynamic';

/**
 * Les commentaires de l'app, du plus récent au plus ancien, tous bentos
 * confondus : les parcourir et les modérer sans attendre un signalement.
 * Longtemps un onglet de la Modération (chantier 22, §5.7), qui garde les
 * signalements. Les gestes sont les siens (`reports/actions.ts`).
 */
export default async function CommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filtre?: string; q?: string; nombre?: string }>;
}) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const query = parseCommentQuery(await searchParams);

  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="App · commentaires" title="Commentaires">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
          <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
        </div>
      </PageShell>
    );
  }

  // Comme à l'ouverture de la modération : les masqués de plus d'un an (D20).
  await purgeModeration(mobile).catch((e) => console.error('[commentaires] purge', e));

  let loaded: Awaited<ReturnType<typeof loadComments>>;
  let reportedCount: number;
  try {
    const reported = await loadReportedComments(mobile);
    reportedCount = reported.size;
    loaded = await loadComments(mobile, query, reported);
  } catch (e) {
    console.error('[commentaires] lecture', e);
    return (
      <PageShell crumbs="App · commentaires" title="Commentaires">
        <div className="admin-card border-bento-red p-6 text-[14px] text-bento-red" role="alert">
          Les commentaires n&apos;ont pas pu être lus. Recharge la page ; si l&apos;erreur
          persiste, elle est dans les journaux du serveur.
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      crumbs={`App · ${reportedCount} signalé${reportedCount > 1 ? 's' : ''} en attente`}
      title="Commentaires"
    >
      <CommentsClient
        // Une nouvelle recherche repart d'un champ à jour.
        key={`${query.filter}:${query.search}`}
        rows={loaded.rows}
        hasMore={loaded.hasMore}
        query={query}
        reportedCount={reportedCount}
      />
    </PageShell>
  );
}
