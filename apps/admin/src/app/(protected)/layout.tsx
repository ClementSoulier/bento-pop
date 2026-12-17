import { requireAdmin } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase/server';
import { createMobileClient } from '@/lib/supabase/mobile';
import { loadReportedComments } from '@/lib/moderation/comments';
import { countToDecide } from '@/lib/quiz-data';
import { NavDrawerProvider } from '@/components/AppShell/NavDrawer';
import { Sidebar } from '@/components/AppShell/Sidebar';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();

  // Charge les compteurs pour les badges sidebar (à venir / live / brouillons /
  // items à modérer côté catalogue mobile).
  const supabase = await createServerClient();
  const mobile = createMobileClient();

  const [eventsRes, pollsRes, showDraftsRes, podcastDraftsRes, blogDraftsRes, catalogueRes, shopOrdersRes, withdrawalsRes, reportsRes, commentReportsRes, quizToDecide] = await Promise.all([
    supabase.from('landing_events').select('id', { count: 'exact', head: true }).eq('status', 'soon'),
    supabase.from('landing_vote_weeks').select('id', { count: 'exact', head: true }).eq('is_current', true),
    supabase.from('landing_show_episodes').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    supabase.from('landing_podcast_episodes').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    supabase.from('landing_blog_posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    mobile
      ? mobile.from('items').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      : Promise.resolve({ count: 0 } as { count: number | null }),
    supabase.from('shop_orders').select('id', { count: 'exact', head: true }).eq('status', 'paid'),
    supabase.from('shop_withdrawals').select('id', { count: 'exact', head: true }).is('handled_at', null),
    mobile
      ? mobile.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      : Promise.resolve({ count: 0 } as { count: number | null }),
    mobile
      ? loadReportedComments(mobile).catch(() => new Map<string, string[]>())
      : Promise.resolve(new Map<string, string[]>()),
    mobile ? countToDecide(mobile) : Promise.resolve(0),
  ]);

  return (
    <NavDrawerProvider>
      <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr] print:block">
        <Sidebar
          user={{ email: session.email, role: session.role }}
          siteUrl={process.env.LANDING_URL || undefined}
          badges={{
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
          }}
        />
        <div className="flex min-w-0 flex-col">{children}</div>
      </div>
    </NavDrawerProvider>
  );
}
