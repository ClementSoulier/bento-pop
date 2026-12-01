import { PageShell } from '@/components/AppShell/PageShell';
import { createServerClient } from '@/lib/supabase/server';
import { TeamClient, type MemberRow } from './TeamClient';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from('landing_team')
    .select(
      'id, name, nick, bio, initials, photo_kind, photo_from, photo_to, photo_url, rotation, display_order, instagram_url, youtube_url, twitch_url, x_url, website_url',
    )
    .order('display_order', { ascending: true });

  const members = (error ? [] : (data ?? [])) as unknown as MemberRow[];

  return (
    <PageShell crumbs={`Membres · ${members.length} fiche${members.length > 1 ? 's' : ''}`} title="La Team">
      <TeamClient members={members} />
    </PageShell>
  );
}
