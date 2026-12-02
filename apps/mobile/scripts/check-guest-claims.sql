-- Contrôles en lecture seule de la migration
-- 20261202100000_guest_claims.sql, chantier 35, à jouer dans l'éditeur SQL
-- de « My Bento Pop » juste après l'avoir appliquée. Rien n'y écrit.
--
-- La dernière requête rend une ligne de verdicts, tous à `true` ; les
-- précédentes donnent le détail, pour comprendre un `false`.
--
-- Attendu :
--   1. `preview_guest_claim` et `claim_guest_profile` exécutables par
--      `authenticated` seulement ; `admin_issue_guest_code` et
--      `admin_revoke_guest_code` par le rôle de service seulement ; les
--      quatre fonctions internes par personne ; toutes en `security definer`
--      et `search_path=""`, sauf `guest_code_hash` et le déclencheur du
--      tampon, qui n'en ont pas besoin ;
--   2. aucun droit des clients sur `guest_claim_codes` ni
--      `guest_claim_attempts` ;
--   3. **aucune** clé étrangère vers `public.users(id)` sans
--      `on update cascade` (D10) ;
--   4. `users.guest_badge_at` et `users.claimed_at` lisibles par tous,
--      écrites par personne d'autre que le rôle de service ;
--   5. les deux déclencheurs posés, celui des pages web sur `kind`,
--      `guest_badge_at` et `id` aussi ; l'interrupteur allumé ;
--   6. le tampon sur tout profil invité, aucun profil réclamé, aucun code :
--      la migration n'écrit aucune autre donnée.

select p.proname                                                          as fonction,
       p.prosecdef                                                        as definer,
       array_to_string(p.proconfig, ', ')                                 as chemin,
       has_function_privilege('anon', p.oid, 'execute')                   as anon,
       has_function_privilege('authenticated', p.oid, 'execute')          as authenticated,
       has_function_privilege('service_role', p.oid, 'execute')           as service_role,
       has_function_privilege('public', p.oid, 'execute')                 as public
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('preview_guest_claim', 'claim_guest_profile', 'admin_issue_guest_code',
                    'admin_revoke_guest_code', 'guest_code_hash', 'guest_claim_too_many',
                    'revalidate_landing_paths', 'users_guest_badge_on_insert',
                    'revalidate_landing_visits')
order by p.proname;

select t.table_name                                                                  as table_neuve,
       has_table_privilege('anon', 'public.' || t.table_name, 'select')
         or has_table_privilege('anon', 'public.' || t.table_name, 'insert')
         or has_table_privilege('anon', 'public.' || t.table_name, 'update')
         or has_table_privilege('anon', 'public.' || t.table_name, 'delete')        as anon,
       has_table_privilege('authenticated', 'public.' || t.table_name, 'select')
         or has_table_privilege('authenticated', 'public.' || t.table_name, 'insert')
         or has_table_privilege('authenticated', 'public.' || t.table_name, 'update')
         or has_table_privilege('authenticated', 'public.' || t.table_name, 'delete') as authenticated
from (values ('guest_claim_codes'), ('guest_claim_attempts')) as t(table_name)
order by 1;

-- Les clés vers users : toutes doivent dire `on update cascade`.
select c.conrelid::regclass::text                           as table_,
       c.conname                                            as cle,
       c.confupdtype = 'c'                                  as en_cascade,
       pg_get_constraintdef(c.oid)                          as definition
from pg_constraint c
where c.contype = 'f' and c.confrelid = 'public.users'::regclass
order by 1, 2;

select col                                                                    as colonne,
       has_column_privilege('anon', 'public.users', col, 'select')            as lue_anon,
       has_column_privilege('anon', 'public.users', col, 'update')
         or has_column_privilege('anon', 'public.users', col, 'insert')       as ecrite_anon,
       has_column_privilege('authenticated', 'public.users', col, 'update')
         or has_column_privilege('authenticated', 'public.users', col, 'insert') as ecrite_authenticated
from (values ('guest_badge_at'), ('claimed_at')) as t(col)
order by 1;

select t.tgname as declencheur, pg_get_triggerdef(t.oid) as definition
from pg_trigger t
where t.tgrelid = 'public.users'::regclass
  and t.tgname in ('users_guest_badge_on_insert', 'users_revalidate_landing_visits')
order by 1;

select (select guest_claims_enabled from public.app_config where id = 1)            as interrupteur,
       (select count(*) from public.users)                                           as profils,
       (select count(*) from public.users where kind = 'editorial')                  as invites,
       (select count(*) from public.users where guest_badge_at is not null)          as tampons,
       (select count(*) from public.users where claimed_at is not null)              as reclames,
       (select count(*) from public.guest_claim_codes)                               as codes,
       (select count(*) from public.guest_claim_attempts)                            as essais;

-- Les verdicts.
select
  (select bool_and(
            case
              when p.proname in ('preview_guest_claim', 'claim_guest_profile') then
                p.prosecdef
                and not has_function_privilege('anon', p.oid, 'execute')
                and has_function_privilege('authenticated', p.oid, 'execute')
              when p.proname in ('admin_issue_guest_code', 'admin_revoke_guest_code') then
                p.prosecdef
                and not has_function_privilege('anon', p.oid, 'execute')
                and not has_function_privilege('authenticated', p.oid, 'execute')
                and has_function_privilege('service_role', p.oid, 'execute')
              else
                not has_function_privilege('anon', p.oid, 'execute')
                and not has_function_privilege('authenticated', p.oid, 'execute')
            end
            and not has_function_privilege('public', p.oid, 'execute')
            and array_to_string(p.proconfig, ',') = 'search_path=""')
     from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('preview_guest_claim', 'claim_guest_profile', 'admin_issue_guest_code',
                         'admin_revoke_guest_code', 'guest_code_hash', 'guest_claim_too_many',
                         'revalidate_landing_paths', 'users_guest_badge_on_insert'))
   and (select count(*) = 8
        from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and p.proname in ('preview_guest_claim', 'claim_guest_profile', 'admin_issue_guest_code',
                            'admin_revoke_guest_code', 'guest_code_hash', 'guest_claim_too_many',
                            'revalidate_landing_paths', 'users_guest_badge_on_insert'))
                                                                                     as fonctions_ok,
  not exists (
    select 1 from (values ('guest_claim_codes'), ('guest_claim_attempts')) as t(n)
    cross join (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('select'), ('insert'), ('update'), ('delete')) as pr(priv)
    where has_table_privilege(r.role, 'public.' || t.n, pr.priv)
  )                                                                                  as tables_fermees,
  not exists (
    select 1 from pg_constraint c
    where c.contype = 'f' and c.confrelid = 'public.users'::regclass and c.confupdtype <> 'c'
  )                                                                                  as cles_en_cascade,
  (select bool_and(
            has_column_privilege('anon', 'public.users', col, 'select')
            and not has_column_privilege('anon', 'public.users', col, 'update')
            and not has_column_privilege('anon', 'public.users', col, 'insert')
            and not has_column_privilege('authenticated', 'public.users', col, 'update')
            and not has_column_privilege('authenticated', 'public.users', col, 'insert'))
     from (values ('guest_badge_at'), ('claimed_at')) as t(col))                    as colonnes_fermees,
  exists (select 1 from pg_trigger where tgrelid = 'public.users'::regclass
          and tgname = 'users_guest_badge_on_insert')
  and exists (select 1 from pg_trigger t where t.tgrelid = 'public.users'::regclass
              and t.tgname = 'users_revalidate_landing_visits'
              and pg_get_triggerdef(t.oid) ~ 'kind'
              and pg_get_triggerdef(t.oid) ~ 'guest_badge_at'
              and pg_get_triggerdef(t.oid) ~ 'OF .*\mid\M')                         as declencheurs_ok,
  coalesce((select guest_claims_enabled from public.app_config where id = 1), false) as interrupteur_allume,
  not exists (select 1 from public.users where kind = 'editorial' and guest_badge_at is null)
  and not exists (select 1 from public.users where kind = 'member' and guest_badge_at is not null)
  and not exists (select 1 from public.users where claimed_at is not null)
  and not exists (select 1 from public.guest_claim_codes)                           as donnees_intactes;
