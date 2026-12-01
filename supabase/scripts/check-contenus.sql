-- Contrôles de la migration 20261201170000_contenus_et_medias.sql, sur une
-- pile LOCALE seulement (données de test dans une transaction annulée).
--
--   docker exec -i supabase_db_<projet> psql -U postgres -v ON_ERROR_STOP=1 < supabase/scripts/check-contenus.sql
--
-- Chaque ligne affichée doit finir par « ok ». Rien n'est gardé : tout se
-- termine par un rollback.

\set QUIET on
\pset tuples_only on
\pset format unaligned
begin;

-- Données de test.
insert into public.landing_blog_posts (slug, title, status, published_at) values
  ('controle-article-futur', 'Article futur', 'published', now() + interval '1 day'),
  ('controle-article-passe', 'Article passé', 'published', now() - interval '1 day'),
  ('controle-article-brouillon', 'Brouillon', 'draft', null);
insert into public.landing_show_episodes (slug, title, youtube_id, status, published_at) values
  ('controle-emission-future', 'Émission future', 'aaaaaaaaaaa', 'published', now() + interval '1 day');
insert into public.landing_podcast_episodes
  (slug, title, spotify_episode_id, status, published_at, audio_published_at, audio_url, audio_bytes, feed_guid)
values
  ('controle-podcast-audio-sorti', 'Podcast dont l’audio est sorti', 'x', 'published',
   now() + interval '1 day', now() - interval '1 hour', 'https://exemple.test/a.mp3', 10, gen_random_uuid()),
  ('controle-podcast-futur', 'Podcast futur', 'y', 'published',
   now() + interval '1 day', null, '', 0, null);

select user_id as admin_id from public.admin_users limit 1 \gset
select gen_random_uuid() as autre_id \gset

-- ---------- Visiteur anonyme ----------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true) is not null as _ \g /dev/null
select 'anon : article programmé invisible : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from public.landing_blog_posts where slug = 'controle-article-futur';
select 'anon : article passé visible : '
  || case when count(*) = 1 then 'ok' else 'ÉCHEC' end
  from public.landing_blog_posts where slug = 'controle-article-passe';
select 'anon : brouillon invisible : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from public.landing_blog_posts where slug = 'controle-article-brouillon';
select 'anon : émission programmée invisible : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from public.landing_show_episodes where slug = 'controle-emission-future';
select 'anon : podcast dont l’audio est sorti visible (flux RSS) : '
  || case when count(*) = 1 then 'ok' else 'ÉCHEC' end
  from public.landing_podcast_episodes where slug = 'controle-podcast-audio-sorti';
select 'anon : podcast programmé invisible : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from public.landing_podcast_episodes where slug = 'controle-podcast-futur';
select 'anon : aucun fichier listable : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from storage.objects;
select 'anon : is_admin(id d’un admin) répond faux : '
  || case when not public.is_admin(:'admin_id'::uuid) then 'ok' else 'ÉCHEC' end;
reset role;

-- ---------- Compte connecté sans droit ----------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', :'autre_id')::text, true) is not null as _ \g /dev/null
select 'inscrit : article programmé invisible : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from public.landing_blog_posts where slug = 'controle-article-futur';
select 'inscrit : aucun fichier listable : '
  || case when count(*) = 0 then 'ok' else 'ÉCHEC' end
  from storage.objects;
select 'inscrit : is_admin() faux : '
  || case when not public.is_admin() then 'ok' else 'ÉCHEC' end;
select 'inscrit : is_admin(id d’un admin) faux : '
  || case when not public.is_admin(:'admin_id'::uuid) then 'ok' else 'ÉCHEC' end;
reset role;

-- ---------- Admin ----------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', :'admin_id')::text, true) is not null as _ \g /dev/null
select 'admin : is_admin() vrai : '
  || case when public.is_admin() then 'ok' else 'ÉCHEC' end;
select 'admin : contenus programmés et brouillon visibles : '
  || case when (select count(*) from public.landing_blog_posts where slug like 'controle-article-%') = 3
           and (select count(*) from public.landing_show_episodes where slug = 'controle-emission-future') = 1
           and (select count(*) from public.landing_podcast_episodes where slug like 'controle-podcast-%') = 2
          then 'ok' else 'ÉCHEC' end;
select 'admin : liste des admins lisible, sans boucle : '
  || case when count(*) >= 1 then 'ok' else 'ÉCHEC' end
  from public.admin_users;
select 'admin : fichiers des buckets listables : '
  || case when count(*) = (select count(*) from storage.objects o
                           where o.bucket_id in ('team-photos','episode-media','episode-audio','blog-media','shop-media'))
          then 'ok' else 'ÉCHEC' end
  from storage.objects
  where bucket_id in ('team-photos','episode-media','episode-audio','blog-media','shop-media');
reset role;

-- ---------- Structure ----------
select 'buckets d’images : jpeg, png, webp, 10 Mo : '
  || case when count(*) = 4 then 'ok' else 'ÉCHEC' end
  from storage.buckets
  where id in ('team-photos','episode-media','blog-media','shop-media')
    and file_size_limit = 10485760
    and allowed_mime_types @> array['image/webp','image/jpeg','image/png']
    and cardinality(allowed_mime_types) = 3;
select 'plus de promotion automatique du premier inscrit : '
  || case when not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created_admin')
           and to_regprocedure('public.handle_first_admin()') is null
          then 'ok' else 'ÉCHEC' end;

do $$
begin
  insert into public.landing_vote_responses (week_id, option_id, anon_id)
  select id, repeat('x', 65), gen_random_uuid() from public.landing_vote_weeks limit 1;
  raise exception 'ÉCHEC : option de 65 caractères acceptée';
exception when check_violation then
  null;
end $$;
select 'vote : identifiant d’option de plus de 64 caractères refusé : ok';

rollback;
