import 'server-only';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { createMobileClient } from '@/lib/supabase/mobile';
import { createServerClient } from '@/lib/supabase/server';
import { loadReportedComments } from '@/lib/moderation/comments';
import { countToDecide } from '@/lib/quiz-data';

/** Ce qui attend l'équipe, rubrique par rubrique : les pastilles du menu et l'outil `accueil`. */
export async function loadMenuCounts() {
  const { userId } = await requireAdmin();
  const supabase = await createServerClient();
  const mobile = createMobileClient();

  const [
    eventsRes,
    pollsRes,
    showDraftsRes,
    podcastDraftsRes,
    blogDraftsRes,
    catalogueRes,
    shopOrdersRes,
    withdrawalsRes,
    reportsRes,
    commentReportsRes,
    quizToDecide,
    claudeRes,
  ] = await Promise.all([
    supabase
      .from('landing_events')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'soon'),
    supabase
      .from('landing_vote_weeks')
      .select('id', { count: 'exact', head: true })
      .eq('is_current', true),
    supabase
      .from('landing_show_episodes')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'draft'),
    supabase
      .from('landing_podcast_episodes')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'draft'),
    supabase
      .from('landing_blog_posts')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'draft'),
    mobile
      ? mobile.from('items').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      : Promise.resolve({ count: 0 } as { count: number | null }),
    supabase.from('shop_orders').select('id', { count: 'exact', head: true }).eq('status', 'paid'),
    supabase
      .from('shop_withdrawals')
      .select('id', { count: 'exact', head: true })
      .is('handled_at', null),
    mobile
      ? mobile.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      : Promise.resolve({ count: 0 } as { count: number | null }),
    mobile
      ? loadReportedComments(mobile).catch(() => new Map<string, string[]>())
      : Promise.resolve(new Map<string, string[]>()),
    mobile ? countToDecide(mobile) : Promise.resolve(0),
    // Les gestes préparés par Claude pour cette personne. Table absente : zéro.
    createAdminClient()
      ?.from('mcp_requests')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('kind', 'clic')
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()),
  ]);

  return {
    events: eventsRes.count ?? 0,
    polls: pollsRes.count ?? 0,
    emissions: showDraftsRes.count ?? 0,
    podcasts: podcastDraftsRes.count ?? 0,
    blog: blogDraftsRes.count ?? 0,
    catalogue: catalogueRes.count ?? 0,
    // Commandes à préparer et rétractations à traiter.
    boutique: (shopOrdersRes.count ?? 0) + (withdrawalsRes.count ?? 0),
    // Signalements en attente, et commentaires qu'ils visent.
    reports: reportsRes.count ?? 0,
    comments: commentReportsRes.size,
    // Les questions de quiz où Claude hésite, et celles que des membres signalent.
    quiz: quizToDecide,
    claude: claudeRes?.count ?? 0,
  };
}
