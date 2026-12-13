-- Contrôles en lecture seule des migrations 20261211100000_codes.sql et
-- 20261211200000_codes_saison.sql, chantier 45, à jouer dans l'éditeur SQL
-- de « My Bento Pop ». La première est en production depuis le 13 décembre
-- 2026 : la partie A se joue juste avant la seconde, le reste juste après.
-- Rien n'y écrit.
--
-- Attendu avant : aucun code, pas encore de saison, et l'empreinte des
-- fonctions du 45 sans la saison, `8a6c821130f6d3b562a2e6b951a24346`.
--
-- Attendu après :
--   1. les tables `vignette_codes` et `vignette_code_claims`, RLS active,
--      aucun droit des clients ;
--   2. `collection_catalogue` exécutable par `anon` et `authenticated` ;
--      `preview_vignette_code`, `use_vignette_code` et `my_code_claims` par
--      `authenticated` seulement ; les gestes du back-office
--      (`admin_create_episode_code`, `admin_update_episode_code`,
--      `admin_cut_code`, `admin_code_stats`, `admin_code_attempts`) et
--      `episode_code_default_end`, `episode_code_word`,
--      `episode_code_provenance` par `service_role` seulement ; les autres par personne côté client ; toutes avec
--      `search_path=""` ;
--   3. les trois déclencheurs actifs (`O`) ;
--   4. l'interrupteur des codes allumé, mais `codes_open()` faux tant que la
--      collection est éteinte ; aucun code, aucun usage ;
--   5. le catalogue : les quatre colonnes des codes, la saison avant le
--      numéro, et rien tant que la collection est éteinte ;
--   6. la fin par défaut d'un code d'épisode : un code ouvert le jeudi
--      14 janvier 2027 à 18 h finit le mercredi 20 à 23 h 59, heure de
--      Paris ;
--   7. les mêmes chiffres qu'en partie A, et la même empreinte des
--      fonctions de la 2.0.0 : la migration ne change rien à ce qu'elle lit ;
--   8. l'empreinte des fonctions du 45, la même que sur la pile locale :
--      `edb0ab94a3f7720bc5ce2818558354b0` ;
--   9. le texte du récap Discord qui partirait maintenant, sans la ligne des
--      codes tant que la collection est éteinte.
--
-- L'empreinte du 44 (partie 8 de `check-capsules.sql`) change avec cette
-- migration, qui redéfinit `collection_catalogue`, `daily_recap_figures` et
-- `daily_recap_text`.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.vignette_series)      as series,
       (select count(*) from public.vignette_copies)      as exemplaires,
       (select count(*) from public.capsules)             as capsules,
       (select count(*) from public.guest_claim_attempts) as essais_rates,
       (select count(*) from public.vignette_codes)       as codes_crees,
       not exists (select 1 from information_schema.columns c
                   where c.table_schema = 'public' and c.table_name = 'vignette_codes'
                     and c.column_name = 'episode_season') as pas_encore_de_saison;

-- L'empreinte des fonctions du 45, sans la saison.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_45_avant
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'codes_open', 'vignette_codes_guard', 'vignette_series_codes_guard', 'vignette_code_claims_guard',
    'code_attempts_retry_at', 'vignette_copy_standing', 'vignette_code_attempt',
    'preview_vignette_code', 'use_vignette_code', 'my_code_claims', 'collection_catalogue',
    'episode_code_default_end', 'episode_code_word', 'admin_create_episode_code',
    'admin_update_episode_code', 'admin_cut_code', 'admin_code_stats', 'admin_code_attempts',
    'daily_recap_code_counts', 'daily_recap_figures', 'daily_recap_text'
  );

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
where c.oid in ('public.vignette_codes'::regclass, 'public.vignette_code_claims'::regclass)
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
    'codes_open', 'vignette_codes_guard', 'vignette_series_codes_guard', 'vignette_code_claims_guard',
    'code_attempts_retry_at', 'vignette_copy_standing', 'vignette_code_attempt',
    'preview_vignette_code', 'use_vignette_code', 'my_code_claims', 'collection_catalogue',
    'episode_code_default_end', 'episode_code_word', 'episode_code_provenance',
    'admin_create_episode_code',
    'admin_update_episode_code', 'admin_cut_code', 'admin_code_stats', 'admin_code_attempts',
    'daily_recap_code_counts', 'daily_recap_figures', 'daily_recap_text'
  )
order by p.proname;

-- 3. Les déclencheurs.
select t.tgname as declencheur, t.tgrelid::regclass as table_, t.tgenabled as etat
from pg_trigger t
where t.tgname in ('vignette_codes_guard', 'vignette_series_codes_guard', 'vignette_code_claims_guard')
order by t.tgname;

-- 4. Les interrupteurs, et aucun code.
select (select c.collection_enabled from public.app_config c where c.id = 1) as collection,
       (select c.codes_enabled from public.app_config c where c.id = 1)      as codes,
       public.codes_open()                                                   as ouverts,
       (select count(*) from public.vignette_codes)                          as codes_crees,
       (select count(*) from public.vignette_code_claims)                    as usages;

-- 5. Le catalogue : les colonnes des codes, et rien collection éteinte.
-- Attendu : « code_episode_season, code_episode_number, code_opens_at,
-- code_ends_at ».
select string_agg(a.name, ', ' order by a.n) as colonnes_des_codes
from unnest(
  (select p.proargnames from pg_proc p
   where p.oid = 'public.collection_catalogue(uuid)'::regprocedure)
) with ordinality as a(name, n)
where a.name like 'code\_%';

select count(*) as lignes_du_catalogue from public.collection_catalogue();

-- 6. La fin par défaut d'un code d'épisode (D21) : un code dit le jeudi
-- 14 janvier finit le mercredi 20 à 23 h 59, heure de Paris. Attendu :
-- « 3 20/01/2027 23:59 » (3 pour mercredi, lundi valant 1).
select to_char(public.episode_code_default_end('2027-01-14 18:00+01') at time zone 'Europe/Paris',
               'ID DD/MM/YYYY HH24:MI') as fin_par_defaut;

-- 7. Les mêmes chiffres qu'en partie A, et la même empreinte des
--    fonctions de la 2.0.0.
select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.vignette_series)      as series,
       (select count(*) from public.vignette_copies)      as exemplaires,
       (select count(*) from public.capsules)             as capsules;

select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_2_0_0
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'list_notifications', 'notification_badge', 'notification_events',
    'account_achievements_of', 'my_achievement_progress', 'achievement_candidates',
    'award_achievements', 'award_achievement_to_all'
  );

-- 8. L'empreinte des fonctions du 45, à comparer à la pile locale.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_45
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'codes_open', 'vignette_codes_guard', 'vignette_series_codes_guard', 'vignette_code_claims_guard',
    'code_attempts_retry_at', 'vignette_copy_standing', 'vignette_code_attempt',
    'preview_vignette_code', 'use_vignette_code', 'my_code_claims', 'collection_catalogue',
    'episode_code_default_end', 'episode_code_word', 'episode_code_provenance',
    'admin_create_episode_code',
    'admin_update_episode_code', 'admin_cut_code', 'admin_code_stats', 'admin_code_attempts',
    'daily_recap_code_counts', 'daily_recap_figures', 'daily_recap_text'
  );

-- 9. Le récap Discord qui partirait maintenant : sans « Vignettes par
-- code » tant que la collection est éteinte.
select public.daily_recap_text(now(), public.daily_recap_figures()) as recap;
