-- ============================================================
-- Le bucket des vignettes
-- ============================================================
--
-- Chantier 43, lot 1. Cf. `docs/UX-43-ALBUM-VIGNETTES.md`, §6.9 et D8.
-- Base visée : le Supabase du site (auto-hébergé, supabase.bento-pop.com),
-- pas celui de l'app. Rejouable.
--
-- Les images des vignettes (photos détourées en PNG transparent, images
-- 16:9) et les illustrations de boîte complète vivent ici, jamais sur le
-- Supabase mobile, dont le CDN force `no-cache` (§9 de la roadmap). L'app
-- les lit par l'optimiseur de bento-pop.com, qui les convertit en WebP et
-- les garde un an.
--
-- Comme `shop-media` : lu par son adresse publique, sans règle ; écrit par
-- un admin en double authentification (`is_admin()`, aal2) ; listé par
-- l'API pour les admins seulement, la règle commune de
-- `20261201170000_contenus_et_medias.sql` recréée avec lui. PNG, JPEG et
-- WebP, 10 Mo au plus.
--
-- Aucune donnée écrite hors du catalogue des buckets.

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('vignettes', 'vignettes', true, array['image/png', 'image/webp', 'image/jpeg'], 10485760)
on conflict (id) do update
set public = true,
    allowed_mime_types = excluded.allowed_mime_types,
    file_size_limit = excluded.file_size_limit;

drop policy if exists "admins insert vignettes" on storage.objects;
create policy "admins insert vignettes"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'vignettes' and (select public.is_admin()));

drop policy if exists "admins update vignettes" on storage.objects;
create policy "admins update vignettes"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'vignettes' and (select public.is_admin()))
  with check (bucket_id = 'vignettes' and (select public.is_admin()));

drop policy if exists "admins delete vignettes" on storage.objects;
create policy "admins delete vignettes"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'vignettes' and (select public.is_admin()));

-- Le listage par l'API, réservé aux admins : la règle commune, avec
-- `vignettes`.
drop policy if exists "admins read landing media" on storage.objects;
create policy "admins read landing media"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id in ('team-photos', 'episode-media', 'episode-audio', 'blog-media', 'shop-media', 'vignettes')
    and (select public.is_admin())
  );
