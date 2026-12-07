-- Contrôles en lecture seule de la migration
-- 20261207200000_succes_en_base.sql, chantier 42, à jouer dans l'éditeur SQL
-- de « My Bento Pop » : la partie A juste avant de l'appliquer, le reste
-- juste après. Rien n'y écrit.
--
-- Attendu après :
--   1. `achievement_catalogue` exécutable par `anon` et `authenticated` ;
--      `my_achievement_progress` et `register_push_token` par
--      `authenticated` seulement ; `award_achievement_to_all` par
--      `service_role` seulement ; les autres par personne côté client ;
--      toutes avec `search_path=""`, en `security definer` sauf le garde ;
--   2. aucun droit des clients sur `achievements`, RLS active ; sur
--      `push_tokens`, `authenticated` peut changer `achievements` ;
--   3. `account_achievements` : plus de liste des huit clés, une clé
--      étrangère vers `achievements` en `restrict` ; `push_tickets` et
--      `push_health` acceptent `achievement` ;
--   4. les sept déclencheurs actifs (`O`), l'interrupteur allumé, la tâche
--      `achievements-daily` à `0 8,9 * * *` (10 h à Paris, été comme hiver) ;
--   5. onze succès, actifs, dans l'ordre 10 à 110 ;
--   6. succès par succès, les mêmes chiffres qu'en partie A pour les huit
--      du 27 : la migration ne pose ni ne déplace rien. Ils peuvent déjà
--      différer entre eux (mesuré le 7 décembre : 2 « Premier bento » et
--      1 « Premier abonné » datés autrement que les données d'aujourd'hui,
--      2 « Premier abonné » sans candidat, 9 posés pour 7 mérités) : un
--      succès reste acquis quand un bento est retiré ou un abonné part. Pour les trois nouveaux,
--      « merites » = « poses », aucune date différente ; aucun profil
--      éditorial, rien dans le futur. Pour Ancien, entre minuit et 10 h, un
--      compte dont c'est l'anniversaire peut manquer : la tâche du matin le
--      pose ;
--   7. `push_tokens.achievements` allumé sur tous les appareils ;
--   8. les mêmes comptes de comptes, profils, bentos, items, abonnements,
--      commentaires et appareils qu'en partie A ; les succès posés, autant
--      qu'avant plus le rattrapage des trois nouveaux.

-- ─── A. Avant la migration ───────────────────────────────────────────────

select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.items)                as items,
       (select count(*) from public.account_follows)      as abonnements,
       (select count(*) from public.bento_comments)       as commentaires,
       (select count(*) from public.push_tokens)          as appareils,
       (select count(*) from public.account_achievements) as succes;

-- Succès par succès, à recopier pour la comparaison du point 6.
with eligible as (
  select c.key, count(*) as n
  from public.users u
  cross join lateral public.achievement_candidates(u.id) c
  where u.kind = 'member'
  group by c.key
),
stored as (
  select a.key,
         count(*) as n,
         count(*) filter (where c.key is not null and c.unlocked_at is distinct from a.unlocked_at) as dates,
         count(*) filter (where c.key is null) as sans_candidat
  from public.account_achievements a
  left join lateral public.achievement_candidates(a.user_id) c on c.key = a.key
  group by a.key
)
select k.key                                  as succes,
       coalesce(e.n, 0)                       as merites,
       coalesce(s.n, 0)                       as poses,
       coalesce(s.dates, 0)                   as dates_differentes,
       coalesce(s.sans_candidat, 0)           as sans_candidat
from unnest(array['first_bento', 'three_bentos', 'same_item_ten', 'first_item', 'five_items',
                  'ten_items', 'first_follower', 'ten_followers', 'ten_comments',
                  'five_edition_bentos', 'one_year'])
     with ordinality as k(key, ord)
left join eligible e on e.key = k.key
left join stored s on s.key = k.key
order by k.ord;

-- ─── B. Après la migration ───────────────────────────────────────────────

-- 1. Les fonctions.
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
  and p.proname in ('achievement_catalogue', 'my_achievement_progress', 'award_achievement_to_all',
                    'register_push_token', 'achievements_guard', 'achievement_events',
                    'achievement_candidates', 'achievements_on_comment', 'achievements_push',
                    'achievements_daily', 'award_achievements', 'award_achievements_safely',
                    'account_achievements_of')
order by p.proname;

-- 2. Les droits sur les tables.
select 'achievements'                                                              as table_neuve,
       (select relrowsecurity from pg_class where oid = 'public.achievements'::regclass) as rls,
       has_table_privilege('anon', 'public.achievements', 'select')
         or has_table_privilege('anon', 'public.achievements', 'insert')
         or has_table_privilege('anon', 'public.achievements', 'update')
         or has_table_privilege('anon', 'public.achievements', 'delete')          as anon,
       has_table_privilege('authenticated', 'public.achievements', 'select')
         or has_table_privilege('authenticated', 'public.achievements', 'insert')
         or has_table_privilege('authenticated', 'public.achievements', 'update')
         or has_table_privilege('authenticated', 'public.achievements', 'delete') as authenticated,
       has_column_privilege('authenticated', 'public.push_tokens', 'achievements', 'update')
                                                                                   as reglage_push;

-- 3. Les contraintes.
select conrelid::regclass as sur, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid in ('public.account_achievements'::regclass, 'public.push_tickets'::regclass,
                   'public.push_health'::regclass)
  and contype in ('c', 'f', 'p')
order by 1, 2;

-- 4. Les déclencheurs, l'interrupteur, la tâche du matin.
select t.tgname as declencheur, c.relname as sur, t.tgenabled as actif
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
where t.tgname in ('bentos_achievements', 'bento_items_achievements', 'items_achievements',
                   'account_follows_achievements', 'bento_comments_achievements',
                   'account_achievements_push', 'achievements_guard')
order by t.tgname;

select (select achievements_enabled from public.app_config where id = 1) as interrupteur,
       (select schedule from cron.job where jobname = 'achievements-daily') as tache,
       (select active from cron.job where jobname = 'achievements-daily')   as tache_active;

-- 5. Le catalogue.
select key, counter, threshold, title, popy, tint, position, active
from public.achievements
order by position, key;

-- 6. Succès par succès, contre la partie A ; puis les éditoriaux et le futur.
with eligible as (
  select c.key, count(*) as n
  from public.users u
  cross join lateral public.achievement_candidates(u.id) c
  where u.kind = 'member'
  group by c.key
),
stored as (
  select a.key,
         count(*) as n,
         count(*) filter (where c.key is not null and c.unlocked_at is distinct from a.unlocked_at) as dates,
         count(*) filter (where c.key is null) as sans_candidat
  from public.account_achievements a
  left join lateral public.achievement_candidates(a.user_id) c on c.key = a.key
  group by a.key
)
select k.key                                  as succes,
       coalesce(e.n, 0)                       as merites,
       coalesce(s.n, 0)                       as poses,
       coalesce(s.dates, 0)                   as dates_differentes,
       coalesce(s.sans_candidat, 0)           as sans_candidat
from unnest(array['first_bento', 'three_bentos', 'same_item_ten', 'first_item', 'five_items',
                  'ten_items', 'first_follower', 'ten_followers', 'ten_comments',
                  'five_edition_bentos', 'one_year'])
     with ordinality as k(key, ord)
left join eligible e on e.key = k.key
left join stored s on s.key = k.key
order by k.ord;

select (select count(*)
        from public.account_achievements a
        join public.users u on u.id = a.user_id
        where u.kind <> 'member')                                               as editoriaux,
       (select count(*) from public.account_achievements where unlocked_at > now()) as dans_le_futur;

-- 7. Le réglage des appareils.
select count(*) filter (where achievements)     as succes_allume,
       count(*) filter (where not achievements) as succes_eteint
from public.push_tokens;

-- 8. Les mêmes comptes qu'en partie A.
select (select count(*) from auth.users)                  as comptes,
       (select count(*) from public.users)                as profils,
       (select count(*) from public.bentos)               as bentos,
       (select count(*) from public.items)                as items,
       (select count(*) from public.account_follows)      as abonnements,
       (select count(*) from public.bento_comments)       as commentaires,
       (select count(*) from public.push_tokens)          as appareils,
       (select count(*) from public.account_achievements) as succes;
