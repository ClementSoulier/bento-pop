-- Contrôles en lecture seule de la migration 20261214200000_version_web.sql,
-- chantier 51, à jouer dans l'éditeur SQL de « My Bento Pop » : la partie A
-- juste avant de l'appliquer, la partie B juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. la colonne `web_seen_at`, `timestamp with time zone`, vide partout ;
--   2. `record_web_visit` par `authenticated` seulement, `bento_social` par
--      `anon` et `authenticated`, les deux avec `search_path=""` ;
--   3. `user_telemetry` toujours fermée aux clients, RLS active ;
--   4. les mêmes chiffres qu'en partie A.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select count(*) as lignes, count(platform) as plateformes, count(app_version) as versions
from public.user_telemetry;

-- ─── B. Après la migration ───────────────────────────────────────────────

-- 1. La colonne.
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'user_telemetry' and column_name = 'web_seen_at';

-- 2. Les fonctions.
select p.oid::regprocedure as fonction,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       p.prosecdef as definer,
       p.proconfig as reglages
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('record_web_visit', 'bento_social')
order by 1;

-- 3. La table.
select c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as authenticated
from pg_class c
where c.oid = 'public.user_telemetry'::regclass;

-- 4. Les données, inchangées.
select count(*) as lignes, count(platform) as plateformes, count(app_version) as versions,
       count(web_seen_at) as visites_web
from public.user_telemetry;
