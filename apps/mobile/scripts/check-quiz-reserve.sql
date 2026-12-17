-- Contrôles en lecture seule de la migration 20261217100000_quiz_reserve.sql,
-- chantier 57, à jouer dans l'éditeur SQL de « My Bento Pop » juste après
-- l'avoir appliquée, puis de nouveau après la reprise. Rien n'y écrit, et
-- aucune question n'en sort : des nombres. Les comportements, eux, se
-- contrôlent en local : `check-quiz-reserve-local.sql`.
--
-- Une seule ligne de verdicts, tous à `true`, puis les questions par état :
-- zéro partout avant la reprise.
--
-- Attendu :
--   1. `fonctions_ok` : les huit fonctions neuves en `search_path=""`, aucune
--      pour un client de l'app ;
--   2. `tables_fermees` : protection par ligne allumée, aucune politique, aucun
--      droit client ;
--   3. `declencheurs_en_place` : la révision, et les questions qui suivent une
--      fiche fusionnée ;
--   4. `etiquettes_ok` : sept rayons, sept angles ;
--   5. `contraintes_ok` : les sept règles qui gardent les questions ;
--   6. `pretes_rangees` : aucune question prête sans rayon ;
--   7. `oeuvres_ok` : aucune question reliée à une fiche fusionnée.

with fonctions as (
  select p.oid, array_to_string(p.proconfig, ',') as chemin
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('quiz_norm', 'quiz_answers_ok', 'quiz_question_touch', 'quiz_items_follow_merge',
                      'admin_quiz_save', 'admin_quiz_review', 'admin_quiz_import', 'admin_quiz_figures')
),
tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relname in ('quiz_questions', 'quiz_tags', 'quiz_question_tags', 'quiz_question_items')
)
select
  (select count(*) = 8
      and bool_and(f.chemin = 'search_path=""'
                   and not has_function_privilege('anon', f.oid, 'execute')
                   and not has_function_privilege('authenticated', f.oid, 'execute'))
   from fonctions f)                                                         as fonctions_ok,
  (select count(*) = 4
      and bool_and(t.relrowsecurity
                   and not has_table_privilege('anon', t.oid, 'select, insert, update, delete')
                   and not has_table_privilege('authenticated', t.oid, 'select, insert, update, delete'))
   from tables t)
  and not exists (select 1 from pg_policies p join tables t on t.relname = p.tablename
                  where p.schemaname = 'public')                             as tables_fermees,
  (select count(*) = 2 and bool_and(g.tgenabled = 'O') from pg_trigger g
   where (g.tgname = 'quiz_questions_touch' and g.tgrelid = 'public.quiz_questions'::regclass)
      or (g.tgname = 'items_quiz_follow_merge' and g.tgrelid = 'public.items'::regclass))
                                                                             as declencheurs_en_place,
  (select count(*) filter (where g.kind = 'shelf') = 7
      and count(*) filter (where g.kind = 'angle') = 7
   from public.quiz_tags g)                                                  as etiquettes_ok,
  (select count(*) = 7 and bool_and(k.convalidated) from pg_constraint k
   where k.conrelid = 'public.quiz_questions'::regclass
     and k.conname in ('quiz_sources_are_links', 'quiz_doubt_has_reason', 'quiz_ready_texts',
                       'quiz_ready_answers', 'quiz_ready_checked', 'quiz_ready_settled',
                       'quiz_review_is_ready'))
                                                                             as contraintes_ok,
  not exists (
    select 1 from public.quiz_questions q
    where q.status = 'ready' and not exists (
      select 1 from public.quiz_question_tags l join public.quiz_tags g on g.key = l.tag_key
      where l.question_id = q.id and g.kind = 'shelf'))                      as pretes_rangees,
  not exists (
    select 1 from public.quiz_question_items l join public.items i on i.id = l.item_id
    where i.merged_into_id is not null)                                      as oeuvres_ok,
  (select public.admin_quiz_figures() ->> 'statuses')                        as questions;
