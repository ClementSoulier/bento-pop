-- Contrôles en lecture seule de la migration 20261212200000_evenements.sql,
-- chantier 46, à jouer dans l'éditeur SQL de « My Bento Pop » : la partie A
-- juste avant de l'appliquer, le reste juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. les quatre tables, RLS active, aucun droit des clients, vides ;
--   2. `stand_screen`, `collection_catalogue` et `account_collection_of`
--      exécutables par `anon` et `authenticated` ; `open_vignette_link` et
--      `my_code_claims` par `authenticated` seulement ; les gestes
--      `admin_…` par `service_role` ; les autres par personne côté client ;
--      toutes avec `search_path=""` ;
--   3. les cinq déclencheurs actifs (`O`) ;
--   4. l'écran du stand ne rend rien sans clé, et le catalogue rien tant que
--      la collection est éteinte ;
--   5. les mêmes chiffres qu'en partie A ;
--   6. l'empreinte des fonctions du 46, la même que sur la pile locale :
--      `ff55ec01e05dc2a3f7045a6b924bb438`.
--
-- L'empreinte du 45 (partie 8 de `check-codes.sql`) change avec cette
-- migration, qui redéfinit `vignette_codes_guard`, `vignette_code_attempt`,
-- `my_code_claims` et `collection_catalogue`.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from public.vignette_series)      as series,
       (select count(*) from public.vignettes)            as vignettes,
       (select count(*) from public.vignette_copies)      as exemplaires,
       (select count(*) from public.vignette_codes)       as codes,
       (select count(*) from public.vignette_code_claims) as usages,
       to_regclass('public.vignette_events') is null      as pas_encore_d_evenements;

-- Deux exemplaires de même numéro empêcheraient l'index : attendu, aucune ligne.
select vignette_id, serial, count(*)
from public.vignette_copies
where serial is not null
group by 1, 2
having count(*) > 1;

-- ─── B. Après la migration ───────────────────────────────────────────────

-- 1. Les tables.
select c.relname as table_,
       c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as authenticated
from pg_class c
where c.oid in ('public.vignette_events'::regclass, 'public.vignette_event_days'::regclass,
                'public.vignette_event_receipts'::regclass, 'public.vignette_card_lots'::regclass)
order by c.relname;

-- 2. Les fonctions.
select p.oid::regprocedure as fonction,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       has_function_privilege('service_role', p.oid, 'execute') as service_role,
       p.prosecdef as security_definer,
       p.proconfig as reglages
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'vignette_events_guard', 'vignette_series_event_guard', 'vignette_codes_guard',
    'vignette_event_days_guard', 'vignettes_event_guard', 'stand_signs', 'stand_window', 'stand_token',
    'stand_token_read', 'event_owned_answer', 'stand_attempt', 'vignette_code_attempt',
    'open_vignette_link', 'my_code_claims', 'stand_screen', 'collection_catalogue',
    'account_collection_of', 'stand_new_key', 'stand_new_code', 'admin_save_event',
    'admin_set_event_day', 'admin_set_stand_state', 'admin_rotate_stand', 'admin_create_card_lot',
    'admin_cut_card_lot', 'admin_event_stats', 'admin_card_lot'
  )
order by p.proname;

-- 3. Les déclencheurs.
select t.tgname as declencheur, t.tgrelid::regclass as table_, t.tgenabled as etat
from pg_trigger t
where t.tgname in ('vignette_events_guard', 'vignette_series_event_guard', 'vignette_codes_guard',
                   'vignette_event_days_guard', 'vignettes_event_guard')
order by t.tgname;

-- 4. L'écran sans clé, le catalogue éteint, aucun salon.
select (select count(*) from public.stand_screen('')) as ecrans,
       (select count(*) from public.collection_catalogue()) as lignes_du_catalogue,
       (select count(*) from public.vignette_events) as salons,
       (select count(*) from public.vignette_card_lots) as lots;

-- 5. Les mêmes chiffres qu'en partie A.
select (select count(*) from public.vignette_series)      as series,
       (select count(*) from public.vignettes)            as vignettes,
       (select count(*) from public.vignette_copies)      as exemplaires,
       (select count(*) from public.vignette_codes)       as codes,
       (select count(*) from public.vignette_code_claims) as usages;

-- 6. L'empreinte des fonctions du 46.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_46
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'vignette_events_guard', 'vignette_series_event_guard', 'vignette_codes_guard',
    'vignette_event_days_guard', 'vignettes_event_guard', 'stand_signs', 'stand_window', 'stand_token',
    'stand_token_read', 'event_owned_answer', 'stand_attempt', 'vignette_code_attempt',
    'open_vignette_link', 'my_code_claims', 'stand_screen', 'collection_catalogue',
    'account_collection_of', 'stand_new_key', 'stand_new_code', 'admin_save_event',
    'admin_set_event_day', 'admin_set_stand_state', 'admin_rotate_stand', 'admin_create_card_lot',
    'admin_cut_card_lot', 'admin_event_stats', 'admin_card_lot'
  );
