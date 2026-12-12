-- Contrôles en lecture seule de la migration
-- 20261212100000_suppression_previent_le_site.sql, chantier 49, à jouer dans
-- l'éditeur SQL de « My Bento Pop » juste après l'avoir appliquée. Rien n'y
-- écrit, et aucun secret n'est lu : seule leur présence.
--
-- Attendu :
--   1. `users_leave_landing` en `security definer`, `search_path=""`,
--      exécutable par personne ;
--   2. le déclencheur posé, avant la suppression, ligne à ligne, actif ;
--   3. les deux secrets du site présents : sans eux, personne n'est prévenu.

select p.proname                                                 as fonction,
       p.prosecdef                                               as definer,
       array_to_string(p.proconfig, ', ')                        as chemin,
       has_function_privilege('anon', p.oid, 'execute')          as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'users_leave_landing';

select t.tgname                 as declencheur,
       (t.tgtype & 2) > 0       as avant,
       (t.tgtype & 8) > 0       as suppression,
       (t.tgtype & 1) > 0       as ligne_a_ligne,
       t.tgenabled <> 'D'       as actif
from pg_trigger t
where t.tgrelid = 'public.users'::regclass
  and t.tgname = 'users_leave_landing';

select count(*) as secrets_presents
from vault.secrets
where name in ('landing_base_url', 'landing_revalidate_token');
