import 'server-only';
import { createServerClient } from '@/lib/supabase/server';
import type { MemberRow } from './TeamClient';

/** L'équipe affichée sur le site, pour l'écran et pour les outils de Claude. */
export async function loadTeam() {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from('landing_team')
    .select(
      'id, name, nick, bio, initials, photo_kind, photo_from, photo_to, photo_url, rotation, display_order, instagram_url, youtube_url, twitch_url, x_url, website_url',
    )
    .order('display_order', { ascending: true });
  return { members: (error ? [] : (data ?? [])) as unknown as MemberRow[], error };
}
