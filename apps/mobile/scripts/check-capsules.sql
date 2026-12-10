-- Contrôles en lecture seule de la migration 20261209200000_capsules.sql,
-- chantier 44, à jouer dans l'éditeur SQL de « My Bento Pop » : la partie A
-- juste avant de l'appliquer, le reste juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. la table `capsules`, RLS active, aucun droit des clients ;
--   2. `collection_catalogue` exécutable par `anon` et `authenticated` ;
--      `open_capsule`, `my_capsules` et `my_capsule_week` par
--      `authenticated` seulement ; `admin_give_capsule` et
--      `admin_set_edition_vignette` par `service_role` seulement ; les
--      autres par personne côté client ; toutes avec `search_path=""` ;
--   3. les huit déclencheurs actifs (`O`) ;
--   4. l'interrupteur des capsules allumé, mais `capsules_open()` faux tant
--      que la collection est éteinte ; aucune capsule posée ;
--   5. les chances 85 / 12 / 3, aucune vignette en jeu ;
--   6. la colonne `vignettes.edition_id` vide, les deux types de push élargis,
--      la colonne `vignette_series.announced_at` vide et fermée aux clients ;
--   7. les mêmes chiffres qu'en partie A, et la même empreinte des
--      fonctions de la 2.0.0 : la migration ne change rien à ce qu'elle lit ;
--   8. l'empreinte des fonctions du 44, la même que sur la pile locale ;
--   9. le texte du récap Discord qui partirait maintenant, sans les lignes
--      des capsules tant que la collection est éteinte.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.account_achievements) as succes_poses,
       (select count(*) from public.vignette_series)      as series,
       (select count(*) from public.vignette_copies)      as exemplaires,
       to_regclass('public.capsules') is null             as pas_encore_de_capsules;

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

-- 1. La table.
select c.relname as table_,
       c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as authenticated
from pg_class c
where c.oid = 'public.capsules'::regclass;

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
    'capsules_open', 'paris_week_start', 'vignettes_edition_guard', 'vignette_series_edition_guard',
    'capsules_guard', 'grant_capsules', 'grant_capsules_safely', 'capsules_on_bento',
    'capsules_on_bento_item', 'capsules_on_comment', 'capsules_on_item', 'capsules_on_achievement',
    'capsule_odds', 'capsule_pool', 'capsule_draw', 'open_capsule', 'my_capsules', 'my_capsule_week',
    'collection_catalogue', 'notification_events_v2', 'admin_give_capsule', 'admin_set_edition_vignette',
    'daily_recap_capsule_counts', 'daily_recap_figures', 'daily_recap_text'
  )
order by p.proname;

-- 3. Les déclencheurs.
select t.tgname as declencheur, t.tgrelid::regclass as table_, t.tgenabled as etat
from pg_trigger t
where t.tgname in (
  'capsules_guard', 'bentos_capsules', 'bento_items_capsules', 'bento_comments_capsules',
  'items_capsules', 'account_achievements_capsules', 'vignettes_edition_guard',
  'vignette_series_edition_guard'
)
order by t.tgname;

-- 4. Les interrupteurs, et aucune capsule.
select (select c.collection_enabled from public.app_config c where c.id = 1) as collection,
       (select c.capsules_enabled from public.app_config c where c.id = 1)   as capsules,
       public.capsules_open()                                                as ouvertes,
       (select count(*) from public.capsules)                                as capsules_posees;

-- 5. Les chances, et ce qui est en jeu.
select (select string_agg(o.rarity || ':' || o.chance, ',' order by o.rank) from public.capsule_odds() o) as chances,
       (select count(*) from public.capsule_pool())                                                   as vignettes_en_jeu;

-- 6. La vignette d'une édition, les types de push.
select (select count(*) from public.vignettes where edition_id is not null) as vignettes_d_edition,
       (select count(*) from pg_constraint
        where conname in ('push_tickets_kind_check', 'push_health_last_sent_kind_check')
          and pg_get_constraintdef(oid) like '%collection_series%') as types_de_push_elargis,
       (select pg_get_constraintdef(oid) from pg_constraint
        where conname = 'vignette_series_capsules_permanent') as seules_les_permanentes,
       (select count(*) from public.vignette_series where announced_at is not null) as series_annoncees,
       has_column_privilege('authenticated', 'public.vignette_series', 'announced_at', 'UPDATE')
         as annonce_ecrite_par_un_client;

-- 7. Les mêmes chiffres qu'en partie A, et la même empreinte des fonctions
--    de la 2.0.0.
select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.account_achievements) as succes_poses,
       (select count(*) from public.vignette_series)      as series,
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

-- 8. L'empreinte des fonctions du 44, à comparer à la pile locale.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_44
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'capsules_open', 'paris_week_start', 'vignettes_edition_guard', 'vignette_series_edition_guard',
    'capsules_guard', 'grant_capsules', 'grant_capsules_safely', 'capsules_on_bento',
    'capsules_on_bento_item', 'capsules_on_comment', 'capsules_on_item', 'capsules_on_achievement',
    'capsule_odds', 'capsule_pool', 'capsule_draw', 'open_capsule', 'my_capsules', 'my_capsule_week',
    'collection_catalogue', 'notification_events_v2', 'admin_give_capsule', 'admin_set_edition_vignette',
    'daily_recap_capsule_counts', 'daily_recap_figures', 'daily_recap_text'
  );

-- 9. Le récap Discord qui partirait maintenant : sans « Capsules » tant que
-- la collection est éteinte.
select public.daily_recap_text(now(), public.daily_recap_figures()) as recap;
