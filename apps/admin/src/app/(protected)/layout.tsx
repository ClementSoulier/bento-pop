import { requireAdmin } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase/server';
import { createMobileClient } from '@/lib/supabase/mobile';
import { Sidebar } from '@/components/AppShell/Sidebar';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();

  // Charge les compteurs pour les badges sidebar (à venir / live / brouillons /
  // items à modérer côté catalogue mobile).
  const supabase = await createServerClient();
  const mobile = createMobileClient();

  const [eventsRes, pollsRes, showDraftsRes, podcastDraftsRes, blogDraftsRes, catalogueRes, shopOrdersRes, withdrawalsRes] = await Promise.all([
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
  ]);

  return (
    <div className="grid min-h-screen grid-cols-[240px_1fr] print:block">
      <Sidebar
        user={{ email: session.email, role: session.role }}
        badges={{
          events: eventsRes.count ?? 0,
          polls: pollsRes.count ?? 0,
          emissions: showDraftsRes.count ?? 0,
          podcasts: podcastDraftsRes.count ?? 0,
          blog: blogDraftsRes.count ?? 0,
          catalogue: catalogueRes.count ?? 0,
          // Commandes à préparer et rétractations à traiter.
          boutique: (shopOrdersRes.count ?? 0) + (withdrawalsRes.count ?? 0),
        }}
      />
      <div className="flex min-w-0 flex-col">{children}</div>
    </div>
  );
}
