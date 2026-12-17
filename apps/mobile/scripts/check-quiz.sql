-- Contrôles en lecture seule de la migration 20261218100000_les_quiz.sql,
-- chantier 58, à jouer dans l'éditeur SQL de « My Bento Pop » juste après
-- l'avoir appliquée. Rien n'y écrit, et rien n'y nomme un membre.
--
-- La dernière requête rend une ligne de verdicts, tous à `true`, sauf
-- `interrupteur_eteint`, qui passe à `false` le jour où les quiz s'allument.
-- La première montre les sept jours préparés, pour comprendre un `false`.
--
-- Attendu :
--   1. `tables_fermees` : les six tables sont là, sans aucun droit pour l'app ni
--      pour le back-office, qui passent par les fonctions ;
--   2. `fonctions_ok` : elles sont toutes là, avec un chemin vide, ouvertes à
--      qui de droit et à personne d'autre ;
--   3. `themes_ok` : quatorze thèmes, dont les huit du premier jour ouverts, et
--      chaque thème ouvert a de quoi jouer ;
--   4. `jours_prets` : aujourd'hui et les six jours qui viennent ont leurs huit
--      questions, toutes prêtes ;
--   5. `tache_en_place` : la base prépare les jours toute seule ;
--   6. `questions_suivies` : le déclencheur des signalements est posé ;
--   7. `reprises_en_place` : un compte récupéré emporte ses quiz, et le récap
--      Discord les compte. Un `false` ici : une migration plus ancienne a été
--      rejouée par-dessus ;
--   8. `interrupteur_eteint`.

select d.day                                                                  as jour,
       cardinality(d.question_ids)                                            as questions,
       (select count(*) from public.quiz_questions q
        where q.id = any (d.question_ids) and q.status = 'ready')             as pretes,
       case when d.composed_by is null then 'la base' else 'l''équipe' end    as choisi_par
from public.quiz_days d
where d.day >= (now() at time zone 'Europe/Paris')::date
order by d.day;

with attendues(nom, role) as (
  values
    ('quiz_home', 'tous'),
    ('quiz_start', 'membre'), ('quiz_answer', 'membre'), ('quiz_review', 'membre'),
    ('quiz_report', 'membre'), ('my_quiz_export', 'membre'),
    ('admin_quiz_days', 'equipe'), ('admin_quiz_day_save', 'equipe'), ('admin_quiz_themes', 'equipe'),
    ('admin_quiz_theme_save', 'equipe'), ('admin_quiz_themes_sort', 'equipe'),
    ('admin_quiz_reports', 'equipe'), ('admin_quiz_levels', 'equipe'), ('admin_quiz_set_level', 'equipe'),
    ('admin_quiz_day_search', 'equipe'), ('admin_quiz_reports_reopen', 'equipe'),
    ('quiz_open', 'personne'), ('quiz_now', 'personne'), ('quiz_today', 'personne'),
    ('quiz_ids_ok', 'personne'), ('quiz_shelves', 'personne'), ('quiz_pick', 'personne'),
    ('quiz_day_compose', 'personne'), ('quiz_day_ready', 'personne'), ('quiz_days_prepare', 'personne'),
    ('quiz_theme_steps', 'personne'), ('quiz_draw', 'personne'), ('quiz_run_save', 'personne'),
    ('quiz_member_day', 'personne'), ('quiz_run_refresh', 'personne'), ('quiz_run_json', 'personne'),
    ('quiz_player_day', 'personne'), ('quiz_question_decided', 'personne'), ('quiz_carry', 'personne'),
    ('daily_recap_quiz_counts', 'personne'), ('admin_quiz_day_json', 'personne')
),
fonctions as (
  select a.nom, a.role, p.oid, array_to_string(p.proconfig, ',') as chemin,
         has_function_privilege('anon', p.oid, 'execute')          as anon,
         has_function_privilege('authenticated', p.oid, 'execute') as membre,
         has_function_privilege('service_role', p.oid, 'execute')  as equipe
  from attendues a
  left join pg_proc p on p.proname = a.nom and p.pronamespace = 'public'::regnamespace
),
tables as (
  select c.oid, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relname in ('quiz_days', 'quiz_themes', 'quiz_runs', 'quiz_memory', 'quiz_tallies', 'quiz_reports')
)
select
  (select count(*) = 6 and bool_and(t.relrowsecurity
            and not has_table_privilege('anon', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('authenticated', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('service_role', t.oid, 'select,insert,update,delete'))
   from tables t)                                                             as tables_fermees,
  (select count(*) = 36 and bool_and(coalesce(
            f.chemin = 'search_path=""'
            and f.anon = (f.role = 'tous')
            and f.membre = (f.role in ('tous', 'membre'))
            and f.equipe = (f.role = 'equipe'), false))
   from fonctions f)                                                          as fonctions_ok,
  (select count(*) = 14 and count(*) filter (where t.is_open) >= 8
      and bool_and(not t.is_open or (
        select count(*) from public.quiz_questions q
        join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = t.tag_key
        where q.status = 'ready') >= 24)
   from public.quiz_themes t)                                                 as themes_ok,
  (select count(*) = 7 and bool_and((
        select count(*) = 8 from public.quiz_questions q
        where q.id = any (d.question_ids) and q.status = 'ready'))
   from public.quiz_days d
   where d.day between (now() at time zone 'Europe/Paris')::date
                   and (now() at time zone 'Europe/Paris')::date + 6)         as jours_prets,
  (select count(*) = 1 from cron.job j
   where j.jobname = 'quiz-days' and j.active)                                as tache_en_place,
  exists (select 1 from pg_trigger g
          where g.tgrelid = 'public.quiz_questions'::regclass
            and g.tgname = 'quiz_questions_decided' and g.tgenabled = 'O')    as questions_suivies,
  (select count(*) = 3 and bool_and(p.prosrc like '%quiz%')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('carry_account_rows', 'daily_recap_figures', 'daily_recap_text'))
                                                                              as reprises_en_place,
  (select not c.quiz_enabled from public.app_config c where c.id = 1)         as interrupteur_eteint;
