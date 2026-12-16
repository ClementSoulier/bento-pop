-- Contrôles en lecture seule de la migration
-- 20261216200000_repondre_aux_commentaires.sql, chantier 62, à jouer dans
-- l'éditeur SQL de « My Bento Pop » juste après l'avoir appliquée. Rien n'y
-- écrit.
--
-- Une ligne de verdicts, tous à `true` :
--   1. `fil_ok` : les trois colonnes et leur contrainte ; `reply_to` se vide
--      quand le commentaire visé est supprimé, `thread_id` sans clé étrangère ;
--   2. `fonctions_ok` : une seule `post_comment`, son troisième paramètre
--      facultatif ; elle et `list_bento_threads` en `security definer`,
--      `search_path=""`, exécutables par `authenticated` seulement ;
--   3. `app_publiee_ok` : `list_bento_comments` et `notification_events` ne
--      connaissent pas les réponses, la 2.0.0 ne voit rien changer ;
--   4. `notifs_ok` : `notification_events_v2` connaît `comment_reply`, fermée
--      aux clients ;
--   5. `push_ok` : la sorte au journal, un push par commentaire et par personne,
--      le verdict ouvert au rôle de service seulement, le déclencheur en place ;
--   6. `table_fermee` : toujours aucun droit des clients sur `bento_comments` ;
--   7. `donnees_intactes` : aucun commentaire existant n'est devenu une réponse.
--      À jouer avant la première réponse, sinon `false` est normal.
--
-- Puis les nombres, à comparer à ceux d'avant la migration.

with f as (
  select p.oid, p.proname, p.prosecdef, array_to_string(p.proconfig, ',') as chemin,
         pg_get_functiondef(p.oid) as code
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
)
select
  (select count(*) = 3 and bool_and(not a.attnotnull)
     from pg_attribute a
     where a.attrelid = 'public.bento_comments'::regclass
       and a.attname in ('thread_id', 'thread_at', 'reply_to') and not a.attisdropped)
  and exists (select 1 from pg_constraint c
              where c.conrelid = 'public.bento_comments'::regclass
                and c.conname = 'bento_comments_thread_shape')
  and (select count(*) = 1
              and bool_and(c.confdeltype = 'n' and pg_get_constraintdef(c.oid) ~ 'FOREIGN KEY \(reply_to\)')
         from pg_constraint c
         where c.contype = 'f'
           and c.conrelid = 'public.bento_comments'::regclass
           and c.confrelid = 'public.bento_comments'::regclass)                     as fil_ok,
  (select count(*) = 2
          and bool_and(f.prosecdef and f.chemin = 'search_path=""'
                       and has_function_privilege('authenticated', f.oid, 'execute')
                       and not has_function_privilege('anon', f.oid, 'execute')
                       and not has_function_privilege('public', f.oid, 'execute'))
     from f where f.proname in ('post_comment', 'list_bento_threads'))
  and (select p.pronargs = 3 and p.pronargdefaults = 1
         from pg_proc p where p.oid = 'public.post_comment(uuid, text, uuid)'::regprocedure) as fonctions_ok,
  (select bool_and(f.code !~ 'reply' and f.code !~ 'thread')
     from f where f.proname in ('list_bento_comments', 'notification_events'))      as app_publiee_ok,
  (select bool_and(f.code ~ '''comment_reply'''
                   and not has_function_privilege('authenticated', f.oid, 'execute')
                   and not has_function_privilege('anon', f.oid, 'execute'))
     from f where f.proname = 'notification_events_v2')                             as notifs_ok,
  (select bool_and(pg_get_constraintdef(c.oid) ~ '''comment_reply''') and count(*) = 2
     from pg_constraint c
     where c.conrelid = 'public.push_social_events'::regclass
       and c.conname in ('push_social_events_kind_check', 'push_social_events_shape'))
  and (select i.indexdef ~ 'UNIQUE' and i.indexdef ~ '\(comment_id, recipient_id\)'
         from pg_indexes i
         where i.schemaname = 'public' and i.indexname = 'push_social_events_once_per_comment')
  and (select i.indexdef ~ 'UNIQUE' and i.indexdef ~ 'comment_reply'
         from pg_indexes i
         where i.schemaname = 'public' and i.indexname = 'push_social_events_once_per_gesture')
  and (select bool_and(f.code ~ '''comment_reply'''
                       and not has_function_privilege('authenticated', f.oid, 'execute')
                       and not has_function_privilege('anon', f.oid, 'execute')
                       and (f.proname <> 'push_social_verdict'
                            or has_function_privilege('service_role', f.oid, 'execute')))
              and count(*) = 2
         from f where f.proname in ('push_social_verdict', 'push_social_on_comment'))
  and exists (select 1 from pg_trigger t
              where t.tgname = 'bento_comments_push_social' and t.tgenabled = 'O')  as push_ok,
  not exists (
    select 1
    from (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('select'), ('insert'), ('update'), ('delete')) as pr(priv)
    where has_table_privilege(r.role, 'public.bento_comments', pr.priv)
  )
  and (select relrowsecurity from pg_class where oid = 'public.bento_comments'::regclass) as table_fermee,
  not exists (select 1 from public.bento_comments c
              where c.thread_id is not null or c.thread_at is not null or c.reply_to is not null) as donnees_intactes,
  (select count(*) from public.bento_comments)                                      as commentaires,
  (select count(*) from public.push_social_events where kind = 'comment')           as push_commentaires;
