import 'server-only';
import { createServerClient } from '@/lib/supabase/server';
import type { CtaRow, HeroTiktokRow, LinkRow } from './LinksClient';

const HERO_TIKTOK_FALLBACK: HeroTiktokRow = {
  tiktokUrl: '',
  enabled: false,
};

/** Les liens, les boutons et le TikTok du site, pour l'écran et pour les outils de Claude. */
export async function loadLinks() {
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

  const ht = heroTiktokRes.data as unknown as {
    tiktok_url: string | null;
    enabled: boolean;
  } | null;
  const heroTiktok: HeroTiktokRow = ht
    ? { tiktokUrl: ht.tiktok_url ?? '', enabled: ht.enabled }
    : HERO_TIKTOK_FALLBACK;

  return { links, ctas, heroTiktok, error: linksRes.error ?? ctasRes.error ?? heroTiktokRes.error };
}
