-- Contrôles en lecture seule de la migration 20261215200000_bento_likers.sql,
-- chantier 54, à jouer dans l'éditeur SQL de « My Bento Pop » juste après
-- l'avoir appliquée. Rien n'y écrit, et aucun pseudo n'en sort : des nombres.
--
-- Attendu :
--   1. `set_like_named`, `bento_likers` et `my_social_export` exécutables par
--      `authenticated` seulement, comme `set_like` et `bento_social` ;
--      `likers_open` par personne ; toutes en `security definer` et
--      `search_path=""` ;
--   2. aucun droit des clients sur `bento_likes`, colonne neuve comprise ;
--   3. l'interrupteur éteint, lisible par l'app, règles de ligne actives et
--      aucune règle d'écriture : personne ne l'allume depuis l'app ;
--   4. autant de cœurs qu'avant l'application, tous sans nom : la migration
--      n'écrit aucune donnée existante.

select p.proname                                                          as fonction,
       p.prosecdef                                                        as definer,
       array_to_string(p.proconfig, ', ')                                 as chemin,
       has_function_privilege('anon', p.oid, 'execute')                   as anon,
       has_function_privilege('authenticated', p.oid, 'execute')          as authenticated,
       has_function_privilege('public', p.oid, 'execute')                 as public
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('likers_open', 'set_like_named', 'bento_likers', 'my_social_export',
                    'set_like', 'bento_social')
order by p.proname;

select a.attname                                                                  as colonne,
       has_column_privilege('anon', a.attrelid, a.attnum, 'select')
         or has_column_privilege('anon', a.attrelid, a.attnum, 'insert')
         or has_column_privilege('anon', a.attrelid, a.attnum, 'update')          as anon,
       has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')
         or has_column_privilege('authenticated', a.attrelid, a.attnum, 'insert')
         or has_column_privilege('authenticated', a.attrelid, a.attnum, 'update') as authenticated
from pg_attribute a
where a.attrelid = 'public.bento_likes'::regclass
  and a.attnum > 0
  and not a.attisdropped
order by a.attnum;

select (select likers_enabled from public.app_config where id = 1) as interrupteur,
       has_column_privilege('anon', 'public.app_config', 'likers_enabled', 'select')
                                                                   as lisible_sans_compte,
       (select c.relrowsecurity from pg_class c
        where c.oid = 'public.app_config'::regclass)               as regles_de_ligne,
       (select count(*) from pg_policies p
        where p.schemaname = 'public' and p.tablename = 'app_config'
          and p.cmd <> 'SELECT')                                   as regles_d_ecriture;

select count(*)                             as coeurs,
       count(*) filter (where l.named)      as coeurs_nommes,
       count(distinct l.bento_id)           as bentos_aimes
from public.bento_likes l;
