-- Contrôles en lecture seule de la migration 20261214100000_echanges.sql,
-- chantier 47, à jouer dans l'éditeur SQL de « My Bento Pop » : la partie A
-- juste avant de l'appliquer, le reste juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. les trois tables, RLS active, aucun droit des clients, vides ;
--   2. les douze gestes de l'app et `register_push_token` par
--      `authenticated` seulement ; `achievement_catalogue` aussi par `anon` ;
--      les deux `admin_…`, `push_social_take` et `push_social_due` par
--      `service_role` ; les autres par personne côté client ; toutes avec
--      `search_path=""` ;
--   3. les trois déclencheurs actifs (`O`) et le travail `trades-sweep` ;
--   4. l'interrupteur éteint, le réglage « Échanges » allumé partout ;
--   5. les mêmes chiffres qu'en partie A ;
--   6. l'empreinte des fonctions du 47, la même que sur la pile locale :
--      `8b35e97f4e7e847821a0beb2debf5b07`.
--
-- Les empreintes du 40, du 42 au 45 changent pour les fonctions que cette
-- migration redéfinit (Notifs, push, récap, succès, garde des exemplaires).
-- Elle reprend aussi deux fonctions de la récupération d'un compte (50) :
-- jouer ensuite `check-account-recovery.sql`, tout à `true`.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from public.vignette_copies)    as exemplaires,
       (select count(*) from public.push_social_events) as push_sociaux,
       (select count(*) from public.push_tokens)        as appareils,
       (select count(*) from public.achievements)       as succes,
       to_regclass('public.vignette_trades') is null    as pas_encore_d_echanges;

-- ─── B. Après la migration ───────────────────────────────────────────────

-- 1. Les tables.
select c.relname as table_,
       c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as authenticated,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s', c.oid::regclass), true, true, '')))[1]::text as lignes
from pg_class c
where c.oid in ('public.vignette_trades'::regclass, 'public.vignette_copy_moves'::regclass,
                'public.vignette_trade_bans'::regclass)
order by c.relname;

-- 2. Les fonctions.
select p.oid::regprocedure as fonction,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       has_function_privilege('service_role', p.oid, 'execute') as service_role,
       p.proconfig as reglages
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'absorb_profile', 'account_blocks_close_trades', 'achievement_catalogue', 'achievement_events',
    'admin_set_trade_ban', 'admin_void_trade', 'answer_trade', 'cancel_trade',
    'carry_account_rows', 'choose_live_trade', 'confirm_live_trade',
    'daily_recap_figures', 'daily_recap_text',
    'daily_recap_trade_counts', 'live_trade_choices', 'live_trade_refusal', 'my_trade',
    'my_collection_export', 'my_trades', 'my_vignette_history', 'notification_events_v2',
    'propose_trade',
    'push_social_due', 'push_social_message', 'push_social_take', 'push_social_verdict',
    'push_trade_record', 'read_live_trade', 'register_push_token', 'start_live_trade',
    'trade_complete', 'trade_day_start', 'trade_history_name', 'trade_lock', 'trade_offers',
    'trade_partners', 'trade_refusal', 'trade_row', 'trade_spare_refusal', 'trade_spares',
    'trade_vignette', 'trades_close_for', 'trades_done_today', 'trades_open',
    'trades_sweep', 'vignette_copies_guard', 'vignette_trades_guard'
  )
order by p.proname;

-- 3. Les déclencheurs et le travail.
select t.tgname as declencheur, t.tgrelid::regclass as table_, t.tgenabled as etat
from pg_trigger t
where t.tgname in ('vignette_trades_guard', 'vignette_copies_guard', 'account_blocks_close_trades')
order by t.tgname;

select jobname, schedule, active from cron.job where jobname = 'trades-sweep';

-- 4. L'interrupteur, et le réglage par appareil.
select (select trades_enabled from public.app_config where id = 1) as echanges_allumes,
       (select count(*) from public.push_tokens where not trades)  as appareils_coupes;

-- 5. Les mêmes chiffres qu'en partie A.
select (select count(*) from public.vignette_copies)    as exemplaires,
       (select count(*) from public.push_social_events) as push_sociaux,
       (select count(*) from public.push_tokens)        as appareils,
       (select count(*) from public.achievements)       as succes;

-- 6. L'empreinte des fonctions du 47.
select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.proname)) as empreinte_47
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'absorb_profile', 'account_blocks_close_trades', 'achievement_catalogue', 'achievement_events',
    'admin_set_trade_ban', 'admin_void_trade', 'answer_trade', 'cancel_trade',
    'carry_account_rows', 'choose_live_trade', 'confirm_live_trade',
    'daily_recap_figures', 'daily_recap_text',
    'daily_recap_trade_counts', 'live_trade_choices', 'live_trade_refusal', 'my_trade',
    'my_collection_export', 'my_trades', 'my_vignette_history', 'notification_events_v2',
    'propose_trade',
    'push_social_due', 'push_social_message', 'push_social_take', 'push_social_verdict',
    'push_trade_record', 'read_live_trade', 'register_push_token', 'start_live_trade',
    'trade_complete', 'trade_day_start', 'trade_history_name', 'trade_lock', 'trade_offers',
    'trade_partners', 'trade_refusal', 'trade_row', 'trade_spare_refusal', 'trade_spares',
    'trade_vignette', 'trades_close_for', 'trades_done_today', 'trades_open',
    'trades_sweep', 'vignette_copies_guard', 'vignette_trades_guard'
  );
