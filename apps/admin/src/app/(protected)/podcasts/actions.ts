'use server';

import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { datetimeLocalToIso } from '@/lib/episodes/format';
import { podcastEpisodeSchema, type PodcastEpisodePayload } from '@/lib/episodes/schemas';
import { revalidateLanding } from '@/lib/revalidate-landing';

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

function revalidateAdmin() {
  revalidatePath('/');
  revalidatePath('/podcasts');
}

async function revalidateLandingPodcast(slug: string) {
  // Le flux du podcast est purgé aussi : il est servi avec un cache court, mais une
  // correction doit se voir tout de suite chez les plateformes qui viennent de le lire.
  await revalidateLanding([`/podcasts/${slug}`, '/sitemap.xml', '/feed.xml']);
}

export async function savePodcastEpisode(input: PodcastEpisodePayload): Promise<ActionResult> {
  await requireAdmin();
  const parsed = podcastEpisodeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides' };
  }
  const data = parsed.data;
  const supabase = await createServerClient();

  const row = {
    slug: data.slug,
    title: data.title,
    description: data.description ?? '',
    spotify_episode_id: data.spotify_episode_id,
    audio_platform: data.audio_platform,
    audio_show_id: data.audio_show_id,
    thumbnail_url: data.thumbnail_url || null,
    duration_seconds: data.duration_seconds ?? null,
    published_at: datetimeLocalToIso(data.published_at ?? ''),
    season: data.season,
    episode_number: data.episode_number ?? null,
    status: data.status,
    display_order: data.display_order,
    seo_title: data.seo_title || null,
    seo_description: data.seo_description || null,
    guests: data.guests,
    mentions: data.mentions,
    chapters: data.chapters,
    audio_url: data.audio_url ?? '',
    audio_bytes: data.audio_bytes ?? 0,
    audio_mime: data.audio_mime || 'audio/mpeg',
    audio_published_at: datetimeLocalToIso(data.audio_published_at ?? ''),
    /* Un épisode a besoin d'un identifiant de flux stable dès sa création : c'est ce que
       les applis d'écoute retiennent. On n'en génère un que s'il en manque, et on ne le
       remplace jamais. */
    feed_guid: data.feed_guid || crypto.randomUUID(),
    feed_season: data.feed_season ?? null,
    feed_number: data.feed_number ?? null,
    explicit: data.explicit,
    episode_type: data.episode_type,
    audio_title: data.audio_title ?? '',
    audio_description: data.audio_description ?? '',
    audio_image_url: data.audio_image_url ?? '',
  };

  let episodeId = data.id;
  if (episodeId) {
    const { error } = await supabase
      .from('landing_podcast_episodes')
      .update(row as never)
      .eq('id', episodeId);
    if (error) return { ok: false, error: friendlySupabaseError(error.message) };
  } else {
    const { data: inserted, error } = await supabase
      .from('landing_podcast_episodes')
      .insert(row as never)
      .select('id')
      .single();
    if (error || !inserted) {
      return { ok: false, error: friendlySupabaseError(error?.message ?? 'Insert échoué') };
    }
    episodeId = (inserted as unknown as { id: string }).id;
  }

  // Sync hosts (delete + insert).
  const { error: delErr } = await supabase
    .from('landing_podcast_episode_hosts')
    .delete()
    .eq('episode_id', episodeId);
  if (delErr) return { ok: false, error: delErr.message };

  if (data.host_ids.length > 0) {
    const hostRows = data.host_ids.map((team_member_id, i) => ({
      episode_id: episodeId!,
      team_member_id,
      display_order: i,
    }));
    const { error: insErr } = await supabase
      .from('landing_podcast_episode_hosts')
      .insert(hostRows as never);
    if (insErr) return { ok: false, error: insErr.message };
  }

  revalidateAdmin();
  await revalidateLandingPodcast(data.slug);
  return { ok: true, id: episodeId };
}

export async function deletePodcastEpisode(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  const { data: row } = await supabase
    .from('landing_podcast_episodes')
    .select('slug')
    .eq('id', id)
    .maybeSingle();
  const slug = (row as { slug?: string } | null)?.slug ?? null;

  const { error } = await supabase.from('landing_podcast_episodes').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  if (slug) await revalidateLandingPodcast(slug);
  await logAdminAction(admin, {
    action: 'contenu.supprime',
    target: slug ?? id,
    details: { type: 'podcast', id },
  });
  return { ok: true };
}

function friendlySupabaseError(msg: string): string {
  if (msg.includes('landing_podcast_episodes_slug_key') || msg.includes('duplicate key')) {
    return 'Ce slug est déjà utilisé par un autre épisode.';
  }
  return msg;
}
