-- Contrôles en lecture seule de la migration
-- 20261202200000_push_social.sql, chantier 40, à jouer dans l'éditeur SQL
-- de « My Bento Pop » juste après l'avoir appliquée. Rien n'y écrit.
--
-- La dernière requête rend une ligne de verdicts, tous à `true` ; les
-- précédentes donnent le détail, pour comprendre un `false`.
--
-- Attendu :
--   1. `push_social_verdict`, `push_social_take` et `push_social_due`
--      exécutables par le rôle de service seulement ; les fonctions internes
--      (journal, appel, message, déclencheurs) par aucun client ; toutes en
--      `security definer` et `search_path=""` ;
--   2. aucun droit des clients sur `push_social_events` ;
--   3. les quatre réglages de `push_tokens` allumés d'office, non nuls,
--      modifiables par `authenticated` (sa règle RLS borne à ses appareils),
--      et rallumés par `register_push_token` quand le téléphone change de
--      compte ;
--   4. les cinq déclencheurs posés, chacun avec sa fenêtre d'une minute
--      (D24), le commentaire sur `visible`, la publication sur la première ;
--   5. la sorte `social` acceptée par les tickets et la santé, le ticket
--      relié à son geste ;
--   6. **aucune** clé étrangère vers `public.users(id)` sans
--      `on update cascade` (D10 du 35) ;
--   7. la purge de nuit efface aussi le journal ;
--   8. le journal vide, les réglages de tous les appareils allumés : la
--      migration n'écrit aucune autre donnée.

select p.proname                                                          as fonction,
       p.prosecdef                                                        as definer,
       array_to_string(p.proconfig, ', ')                                 as chemin,
       has_function_privilege('anon', p.oid, 'execute')                   as anon,
       has_function_privilege('authenticated', p.oid, 'execute')          as authenticated,
       has_function_privilege('service_role', p.oid, 'execute')           as service_role,
       has_function_privilege('public', p.oid, 'execute')                 as public
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('push_social_verdict', 'push_social_take', 'push_social_due',
                    'push_social_record', 'push_social_post', 'push_social_message',
                    'push_social_on_like', 'push_social_on_comment', 'push_social_on_follow',
                    'push_social_on_publish', 'register_push_token', 'push_purge')
order by p.proname;

select r.role,
       has_table_privilege(r.role, 'public.push_social_events', 'select') as lit,
       has_table_privilege(r.role, 'public.push_social_events', 'insert')
         or has_table_privilege(r.role, 'public.push_social_events', 'update')
         or has_table_privilege(r.role, 'public.push_social_events', 'delete') as ecrit,
       (select relrowsecurity from pg_class where oid = 'public.push_social_events'::regclass) as rls
from (values ('anon'), ('authenticated')) as r(role);

select a.attname                                                                 as reglage,
       a.attnotnull                                                              as non_nul,
       pg_get_expr(d.adbin, d.adrelid)                                           as defaut,
       has_column_privilege('authenticated', 'public.push_tokens', a.attname, 'update') as modifiable,
       has_column_privilege('anon', 'public.push_tokens', a.attname, 'update')   as anon_modifie
from pg_attribute a
left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
where a.attrelid = 'public.push_tokens'::regclass
  and a.attname in ('social_followers', 'social_likes', 'social_comments', 'social_following')
order by 1;

select t.tgrelid::regclass::text as table_, t.tgname as declencheur, pg_get_triggerdef(t.oid) as definition
from pg_trigger t
where t.tgname in ('bento_likes_push_social', 'bento_comments_push_social',
                   'account_follows_push_social', 'bentos_push_social_insert',
                   'bentos_push_social_update')
order by 1, 2;

select c.conrelid::regclass::text as table_, c.conname as contrainte, pg_get_constraintdef(c.oid) as definition
from pg_constraint c
where c.conname in ('push_tickets_kind_check', 'push_health_last_sent_kind_check')
   or (c.conrelid = 'public.push_tickets'::regclass and c.contype = 'f'
       and c.confrelid = 'public.push_social_events'::regclass)
order by 1, 2;

-- Les clés vers users : toutes doivent dire `on update cascade`.
select c.conrelid::regclass::text                           as table_,
       c.conname                                            as cle,
       c.confupdtype = 'c'                                  as en_cascade,
       pg_get_constraintdef(c.oid)                          as definition
from pg_constraint c
where c.contype = 'f' and c.confrelid = 'public.users'::regclass
order by 1, 2;

select (select count(*) from public.push_social_events)                          as journal,
       (select count(*) from public.push_tokens)                                 as appareils,
       (select count(*) from public.push_tokens
        where not (social_followers and social_likes and social_comments and social_following)) as reglages_eteints,
       (select count(*) from public.push_tickets where kind = 'social')          as tickets_sociaux;

-- Les verdicts.
select
  (select bool_and(
            p.prosecdef
            and array_to_string(p.proconfig, ',') = 'search_path=""'
            and not has_function_privilege('public', p.oid, 'execute')
            and not has_function_privilege('anon', p.oid, 'execute')
            and not has_function_privilege('authenticated', p.oid, 'execute')
            and (p.proname not in ('push_social_verdict', 'push_social_take', 'push_social_due')
                 or has_function_privilege('service_role', p.oid, 'execute')))
     from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('push_social_verdict', 'push_social_take', 'push_social_due',
                         'push_social_record', 'push_social_post', 'push_social_message',
                         'push_social_on_like', 'push_social_on_comment', 'push_social_on_follow',
                         'push_social_on_publish'))
   and (select count(*) = 10
        from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and p.proname in ('push_social_verdict', 'push_social_take', 'push_social_due',
                            'push_social_record', 'push_social_post', 'push_social_message',
                            'push_social_on_like', 'push_social_on_comment', 'push_social_on_follow',
                            'push_social_on_publish'))
   and exists (select 1 from pg_proc p
               where p.oid = 'public.register_push_token(text, text)'::regprocedure
                 and has_function_privilege('authenticated', p.oid, 'execute')
                 and not has_function_privilege('anon', p.oid, 'execute')
                 and pg_get_functiondef(p.oid) ~ 't\.social_followers else true end'
                 and pg_get_functiondef(p.oid) ~ 't\.social_likes else true end'
                 and pg_get_functiondef(p.oid) ~ 't\.social_comments else true end'
                 and pg_get_functiondef(p.oid) ~ 't\.social_following else true end') as fonctions_ok,
  not exists (
    select 1
    from (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('select'), ('insert'), ('update'), ('delete')) as pr(priv)
    where has_table_privilege(r.role, 'public.push_social_events', pr.priv)
  )
  and (select relrowsecurity from pg_class where oid = 'public.push_social_events'::regclass) as journal_ferme,
  (select count(*) = 4
          and bool_and(a.attnotnull
                       and pg_get_expr(d.adbin, d.adrelid) = 'true'
                       and has_column_privilege('authenticated', 'public.push_tokens', a.attname, 'update')
                       and not has_column_privilege('anon', 'public.push_tokens', a.attname, 'update'))
     from pg_attribute a
     left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
     where a.attrelid = 'public.push_tokens'::regclass
       and a.attname in ('social_followers', 'social_likes', 'social_comments', 'social_following')
       and not a.attisdropped)                                                        as reglages_ok,
  exists (select 1 from pg_trigger t where t.tgname = 'bento_likes_push_social'
          and t.tgrelid = 'public.bento_likes'::regclass
          and pg_get_triggerdef(t.oid) ~ 'AFTER INSERT'
          and pg_get_triggerdef(t.oid) ~ '''00:01:00''')
  and exists (select 1 from pg_trigger t where t.tgname = 'bento_comments_push_social'
              and t.tgrelid = 'public.bento_comments'::regclass
              and pg_get_triggerdef(t.oid) ~ 'AFTER INSERT'
              and pg_get_triggerdef(t.oid) ~ '''visible'''
              and pg_get_triggerdef(t.oid) ~ '''00:01:00''')
  and exists (select 1 from pg_trigger t where t.tgname = 'account_follows_push_social'
              and t.tgrelid = 'public.account_follows'::regclass
              and pg_get_triggerdef(t.oid) ~ 'AFTER INSERT'
              and pg_get_triggerdef(t.oid) ~ '''00:01:00''')
  and exists (select 1 from pg_trigger t where t.tgname = 'bentos_push_social_insert'
              and t.tgrelid = 'public.bentos'::regclass
              and pg_get_triggerdef(t.oid) ~ 'AFTER INSERT'
              and pg_get_triggerdef(t.oid) ~ 'first_published_at'
              and pg_get_triggerdef(t.oid) ~ '''00:01:00''')
  and exists (select 1 from pg_trigger t where t.tgname = 'bentos_push_social_update'
              and t.tgrelid = 'public.bentos'::regclass
              and pg_get_triggerdef(t.oid) ~ 'AFTER UPDATE OF published_at'
              and pg_get_triggerdef(t.oid) ~ 'old\.first_published_at IS NULL'
              and pg_get_triggerdef(t.oid) ~ '''00:01:00''')                       as declencheurs_ok,
  exists (select 1 from pg_constraint where conname = 'push_tickets_kind_check'
          and conrelid = 'public.push_tickets'::regclass
          and pg_get_constraintdef(oid) ~ '''social''' and pg_get_constraintdef(oid) ~ '''item_moderated'''
          and pg_get_constraintdef(oid) ~ '''edition_released''')
  and exists (select 1 from pg_constraint where conname = 'push_health_last_sent_kind_check'
              and conrelid = 'public.push_health'::regclass
              and pg_get_constraintdef(oid) ~ '''social''' and pg_get_constraintdef(oid) ~ '''item_moderated'''
              and pg_get_constraintdef(oid) ~ '''edition_released''')
  and exists (select 1 from pg_constraint where conrelid = 'public.push_tickets'::regclass
              and contype = 'f' and confrelid = 'public.push_social_events'::regclass
              and confdeltype = 'n')                                                  as sorte_sociale_ok,
  not exists (
    select 1 from pg_constraint c
    where c.contype = 'f' and c.confrelid = 'public.users'::regclass and c.confupdtype <> 'c'
  )                                                                                   as cles_en_cascade,
  pg_get_functiondef('public.push_purge()'::regprocedure) ~ 'delete from public\.push_social_events'
  and pg_get_functiondef('public.push_purge()'::regprocedure) ~ 'delete from public\.push_tickets'
                                                                                      as purge_ok,
  not exists (select 1 from public.push_social_events)
  and not exists (select 1 from public.push_tickets where kind = 'social')
  and not exists (select 1 from public.push_tokens
                  where not (social_followers and social_likes and social_comments and social_following))
                                                                                      as donnees_intactes;
