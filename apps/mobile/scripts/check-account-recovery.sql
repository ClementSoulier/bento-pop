-- Contrôles en lecture seule de la migration
-- 20261213200000_recuperation_compte.sql, chantier 50, à jouer dans l'éditeur
-- SQL de « My Bento Pop » juste après l'avoir appliquée. Rien n'y écrit.
--
-- La dernière requête rend une ligne de verdicts, tous à `true` ; la première
-- donne le détail des clés, pour comprendre un `false`.
--
-- Attendu :
--   1. `fonctions_ok` : les six fonctions sont là, en `security definer` et
--      `search_path=""` ; l'aperçu et la récupération aux comptes connectés,
--      le tirage au rôle de service, les trois internes à aucun client ;
--   2. `migration_en_place` : le tirage refuse un compte gardé et donne
--      7 jours à un membre, la récupération passe par la fusion commune ;
--   3. `cles_profil_en_cascade` : aucune clé vers `public.users(id)` sans
--      `on update cascade` (D10 du 35), sans quoi récupérer un profil qui y a
--      une ligne échouerait ;
--   4. `cles_compte_connues` : aucune clé vers `auth.users(id)` qu'on n'ait
--      tranchée. Un `false` ici nomme, dans la première requête, une table
--      neuve dont les lignes partiraient avec l'ancien compte : la porter dans
--      `carry_account_rows`, ou l'ajouter à la liste ci-dessous si c'est voulu ;
--   5. `interrupteur_allume` : les codes sont ouverts.

with tranchees(cle, sort) as (
  values
    -- Portées au nouveau compte par `carry_account_rows`.
    ('account_blocks.blocker_id', 'portée'),
    ('account_blocks.blocked_id', 'portée'),
    ('bento_likes.user_id', 'portée'),
    ('items.submitted_by', 'portée'),
    ('reports.reporter_id', 'portée'),
    ('vignette_code_claims.user_id', 'portée'),
    ('vignette_event_receipts.user_id', 'portée'),
    ('quiz_runs.user_id', 'portée'),
    ('quiz_memory.user_id', 'portée'),
    ('quiz_reports.user_id', 'portée'),
    ('streak_days.user_id', 'portée'),
    ('streaks.user_id', 'portée'),
    -- Perdues avec l'ancien compte, exprès : ses appareils, ses rythmes
    -- d'écriture, ses essais ratés.
    ('push_tokens.user_id', 'perdue'),
    ('account_follow_writes.user_id', 'perdue'),
    ('bento_why_writes.user_id', 'perdue'),
    ('guest_claim_attempts.user_id', 'perdue')
)
select k.conrelid::regclass::text || '.' || a.attname as cle,
       coalesce(t.sort, 'À TRANCHER')                 as sort
from pg_constraint k
join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
left join tranchees t on t.cle = k.conrelid::regclass::text || '.' || a.attname
where k.contype = 'f'
  and k.connamespace = 'public'::regnamespace
  and k.confrelid = 'auth.users'::regclass
order by 2, 1;

with fonctions as (
  select p.oid, p.proname, p.prosecdef, p.prosrc, array_to_string(p.proconfig, ',') as chemin,
         has_function_privilege('anon', p.oid, 'execute')          as anon,
         has_function_privilege('authenticated', p.oid, 'execute') as membre,
         has_function_privilege('service_role', p.oid, 'execute')  as service
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('is_claimable_profile', 'absorb_profile', 'carry_account_rows',
                      'admin_issue_guest_code', 'preview_guest_claim', 'claim_guest_profile')
)
select
  (select count(*) = 6
      and bool_and(f.prosecdef and f.chemin = 'search_path=""' and not f.anon)
      and bool_and(f.membre = (f.proname in ('preview_guest_claim', 'claim_guest_profile')))
      and bool_and(f.service or f.proname <> 'admin_issue_guest_code')
   from fonctions f)                                                          as fonctions_ok,
  (select bool_and(case f.proname
            when 'admin_issue_guest_code' then f.prosrc like '%guest_profile_kept%' and f.prosrc like '%7 days%'
            when 'claim_guest_profile' then f.prosrc like '%absorb_profile%' and f.prosrc like '%carry_account_rows%'
            when 'preview_guest_claim' then f.prosrc like '%merge_pseudo%'
            else true
          end)
   from fonctions f)                                                          as migration_en_place,
  not exists (
    select 1 from pg_constraint c
    where c.contype = 'f' and c.confrelid = 'public.users'::regclass and c.confupdtype <> 'c'
  )                                                                           as cles_profil_en_cascade,
  not exists (
    select 1
    from pg_constraint k
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f'
      and k.connamespace = 'public'::regnamespace
      and k.confrelid = 'auth.users'::regclass
      and k.conrelid::regclass::text || '.' || a.attname not in (
        'account_blocks.blocker_id', 'account_blocks.blocked_id', 'bento_likes.user_id',
        'items.submitted_by', 'reports.reporter_id', 'vignette_code_claims.user_id',
        'vignette_event_receipts.user_id',
        'quiz_runs.user_id', 'quiz_memory.user_id', 'quiz_reports.user_id',
        'streak_days.user_id', 'streaks.user_id',
        'push_tokens.user_id', 'account_follow_writes.user_id', 'bento_why_writes.user_id',
        'guest_claim_attempts.user_id')
  )                                                                           as cles_compte_connues,
  coalesce((select guest_claims_enabled from public.app_config where id = 1), false)
                                                                              as interrupteur_allume;
