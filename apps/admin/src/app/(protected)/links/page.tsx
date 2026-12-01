import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import {
  LinksClient,
  type CtaRow,
  type HeroTiktokRow,
  type LinkRow,
} from './LinksClient';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const HERO_TIKTOK_FALLBACK: HeroTiktokRow = {
  tiktokUrl: '',
  enabled: false,
};

export default async function LinksPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const supabase = await createServerClient();
  const [linksRes, ctasRes, heroTiktokRes] = await Promise.all([
    supabase
      .from('landing_links')
      .select('id, kind, name, url, enabled, surfaces, display_order')
      .order('display_order', { ascending: true }),
    supabase.from('landing_ctas').select('slot, label, url'),
    supabase
      .from('landing_hero_tiktok')
      .select('tiktok_url, enabled')
      .eq('id', 'singleton')
      .maybeSingle(),
  ]);

  const links = (linksRes.data ?? []) as unknown as LinkRow[];
  const ctas = (ctasRes.data ?? []) as unknown as CtaRow[];
  ctas.sort((a) => (a.slot === 'primary' ? -1 : 1));

  const ht = heroTiktokRes.data as unknown as
    | { tiktok_url: string | null; enabled: boolean }
    | null;
  const heroTiktok: HeroTiktokRow = ht
    ? { tiktokUrl: ht.tiktok_url ?? '', enabled: ht.enabled }
    : HERO_TIKTOK_FALLBACK;

  return (
    <PageShell crumbs="Vidéo · TikTok · réseaux · contact · boutons" title="Liens & CTAs">
      <LinksClient
        links={links}
        ctas={ctas}
        heroTiktok={heroTiktok}
      />
    </PageShell>
  );
}
