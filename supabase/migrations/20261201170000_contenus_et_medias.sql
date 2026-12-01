-- Contenus programmés, fichiers et droits d'administration (01/12/2026).
--
-- Base : Supabase de la landing et du back-office (supabase.bento-pop.com),
-- pas le projet mobile « My Bento Pop ». Rejouable.
--
-- 1. Les articles et épisodes programmés ne sont lisibles qu'à leur date,
--    comme l'app les filtre déjà (`content/blog.ts`, `content/episodes.ts`,
--    `lib/podcast/feed.ts`). L'aperçu du blog lit en clé de service : il n'est
--    pas concerné.
-- 2. Les fichiers des buckets restent servis par leur adresse publique, qui
--    ne passe pas par la RLS ; seul le listage par l'API est réservé aux
--    admins. Les buckets d'images n'acceptent plus que des images de 10 Mo au
--    plus.
-- 3. `is_admin(uid)` ne répond plus que pour la session en cours, la lecture
--    de `admin_users` par un admin ne boucle plus, et le premier compte inscrit
--    ne devient plus admin de lui-même. Un admin s'ajoute dans le Studio :
--      insert into public.admin_users (user_id, role)
--      select id, 'admin' from auth.users where email = '<adresse>';
-- 4. Un identifiant d'option de vote fait 64 caractères au plus.

-- ============================================================
-- 1. Contenus programmés
-- ============================================================
drop policy if exists "read published or admin blog posts" on public.landing_blog_posts;
create policy "read published or admin blog posts"
  on public.landing_blog_posts
  for select
  to anon, authenticated
  using (
    (status = 'published' and (published_at is null or published_at <= now()))
    or (select public.is_admin())
  );

-- Un épisode compte dès que sa page OU son audio est sorti : le flux RSS suit
-- `audio_published_at`, la page `published_at`.
drop policy if exists "read published or admin show episodes" on public.landing_show_episodes;
create policy "read published or admin show episodes"
  on public.landing_show_episodes
  for select
  to anon, authenticated
  using (
    (
      status = 'published'
      and (
        published_at is null
        or published_at <= now()
        or (audio_published_at is not null and audio_published_at <= now())
      )
    )
    or (select public.is_admin())
  );

drop policy if exists "read published or admin podcast episodes" on public.landing_podcast_episodes;
create policy "read published or admin podcast episodes"
  on public.landing_podcast_episodes
  for select
  to anon, authenticated
  using (
    (
      status = 'published'
      and (
        published_at is null
        or published_at <= now()
        or (audio_published_at is not null and audio_published_at <= now())
      )
    )
    or (select public.is_admin())
  );

-- ============================================================
-- 2. Fichiers
-- ============================================================
drop policy if exists "anon read team photos" on storage.objects;
drop policy if exists "anon read episode media" on storage.objects;
drop policy if exists "anon read episode audio" on storage.objects;
drop policy if exists "anon read blog media" on storage.objects;
drop policy if exists "anon read shop media" on storage.objects;

drop policy if exists "admins read landing media" on storage.objects;
create policy "admins read landing media"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id in ('team-photos', 'episode-media', 'episode-audio', 'blog-media', 'shop-media')
    and (select public.is_admin())
  );

update storage.buckets
set allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'],
    file_size_limit = 10485760
where id in ('team-photos', 'episode-media', 'blog-media', 'shop-media');

-- ============================================================
-- 3. Droits d'administration
-- ============================================================
create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- L'argument ne peut désigner que la session en cours : la fonction ne dit
  -- pas si un autre compte est admin.
  -- Toujours vrai ou faux, jamais NULL, même sans session (`auth.uid()` vide).
  select coalesce(uid = auth.uid(), false)
    and exists (select 1 from public.admin_users a where a.user_id = uid);
$$;

drop policy if exists "admins read all admins" on public.admin_users;
create policy "admins read all admins"
  on public.admin_users
  for select
  to authenticated
  using ((select public.is_admin()));

drop trigger if exists on_auth_user_created_admin on auth.users;
drop function if exists public.handle_first_admin();

-- ============================================================
-- 4. Votes
-- ============================================================
alter table public.landing_vote_responses
  drop constraint if exists landing_vote_responses_option_id_length;
alter table public.landing_vote_responses
  add constraint landing_vote_responses_option_id_length
  check (char_length(option_id) between 1 and 64);

notify pgrst, 'reload schema';
