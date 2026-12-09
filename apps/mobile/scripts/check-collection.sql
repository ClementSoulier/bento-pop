-- Contrôles en lecture seule de la migration
-- 20261208200000_collection_socle.sql, chantier 43, à jouer dans l'éditeur SQL
-- de « My Bento Pop » : la partie A juste avant de l'appliquer, le reste
-- juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. les trois tables, RLS active, aucun droit des clients ;
--   2. `collection_catalogue` et `account_collection_of` exécutables par
--      `anon` et `authenticated` ; `my_collection`, `mark_vignettes_seen`,
--      `list_notifications_v2` et `notification_badge_v2` par
--      `authenticated` seulement ; `admin_give_vignette`,
--      `admin_revoke_copy` et `admin_reorder_vignettes` par `service_role`
--      seulement ; les autres par
--      personne côté client ; toutes avec `search_path=""` ;
--   3. les quatre déclencheurs actifs (`O`) ;
--   4. l'interrupteur éteint, `collection_open()` faux, le catalogue vide ;
--   5. Collectionneur actif, en 120, son titre de push avec une espace
--      insécable, absent du catalogue des succès tant que la collection est
--      éteinte ; la liste des compteurs à neuf ;
--   6. « Les Popys » en brouillon, teinte sakura, neuf vignettes, raretés
--      common,rare,common,common,common,rare,common,common,shiny ;
--   7. les mêmes chiffres qu'en partie A, et la même empreinte des
--      fonctions de la 2.0.0 : la migration ne change rien à ce qu'elle lit ;
--   8. l'empreinte des fonctions du 43, la même que sur la pile locale.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.account_achievements) as succes_poses,
       (select count(*) from public.achievements)         as succes,
       to_regclass('public.vignette_series') is null      as pas_encore_de_series;

-- L'empreinte des fonctions que lit la 2.0.0 (point 7).
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_2_0_0
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'list_notifications', 'notification_badge', 'notification_events',
    'account_achievements_of', 'my_achievement_progress', 'achievement_candidates',
    'award_achievements', 'award_achievement_to_all'
  );

-- ─── B. Après la migration ───────────────────────────────────────────────

-- 1. Les tables.
select c.relname as table_,
       c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as authenticated
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('vignette_series', 'vignettes', 'vignette_copies')
order by c.relname;

-- 2. Les fonctions.
select p.oid::regprocedure as fonction,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       has_function_privilege('service_role', p.oid, 'execute') as service_role,
       p.prosecdef as security_definer,
       p.proconfig as reglages
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'collection_open', 'is_kept_member', 'vignette_complete', 'vignette_series_guard',
    'vignettes_guard', 'vignette_copies_guard', 'collection_catalogue', 'my_collection',
    'account_collection_of', 'mark_vignettes_seen', 'admin_give_vignette', 'admin_revoke_copy',
    'admin_reorder_vignettes',
    'achievement_events', 'achievement_catalogue', 'achievements_on_vignette_copy',
    'notification_events_v2', 'list_notifications_v2', 'notification_badge_v2'
  )
order by p.proname;

-- 3. Les déclencheurs.
select t.tgname as declencheur, t.tgrelid::regclass as table_, t.tgenabled as etat
from pg_trigger t
where t.tgname in ('vignette_series_guard', 'vignettes_guard', 'vignette_copies_guard', 'vignette_copies_achievements')
order by t.tgname;

-- 4. L'interrupteur et le catalogue.
select (select c.collection_enabled from public.app_config c where c.id = 1) as interrupteur,
       public.collection_open() as ouverte,
       (select count(*) from public.collection_catalogue()) as lignes_du_catalogue;

-- 5. Collectionneur et les compteurs.
select a.key, a.title, a.active, a.position, a.counter, a.threshold,
       position(chr(160) in a.push_title) > 0 as insecable_au_titre_du_push,
       exists (select 1 from public.achievement_catalogue() c where c.key = a.key) as au_catalogue,
       (select pg_get_constraintdef(k.oid) from pg_constraint k
        where k.conrelid = 'public.achievements'::regclass and k.conname = 'achievements_counter_check')
         like '%distinct_vignettes%complete_boxes%' as compteurs_a_neuf
from public.achievements a
where a.key = 'first_complete_box';

-- 6. Les Popys.
select s.name, s.status, s.kind, s.tint, count(v.*) as vignettes,
       string_agg(v.rarity, ',' order by v.number) as raretes,
       bool_and(public.vignette_complete(v)) as completes
from public.vignette_series s
join public.vignettes v on v.series_id = s.id
group by s.id, s.name, s.status, s.kind, s.tint;

-- 7. Les mêmes chiffres qu'en partie A (`succes` en compte un de plus :
--    Collectionneur), et la même empreinte des fonctions de la 2.0.0.
select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.account_achievements) as succes_poses,
       (select count(*) from public.achievements)         as succes,
       (select count(*) from public.vignette_copies)      as exemplaires;

select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_2_0_0
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'list_notifications', 'notification_badge', 'notification_events',
    'account_achievements_of', 'my_achievement_progress', 'achievement_candidates',
    'award_achievements', 'award_achievement_to_all'
  );

-- 8. L'empreinte des fonctions du 43, à comparer à la pile locale.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_43
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'collection_open', 'is_kept_member', 'vignette_complete', 'vignette_series_guard',
    'vignettes_guard', 'vignette_copies_guard', 'collection_catalogue', 'my_collection',
    'account_collection_of', 'mark_vignettes_seen', 'admin_give_vignette', 'admin_revoke_copy',
    'admin_reorder_vignettes',
    'achievement_events', 'achievement_catalogue', 'achievements_on_vignette_copy',
    'notification_events_v2', 'list_notifications_v2', 'notification_badge_v2'
  );
