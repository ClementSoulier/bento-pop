-- Contrôles en lecture seule des quiz, migrations 20261218100000_les_quiz.sql
-- (chantier 58) et 20261220100000_les_etapes_des_quiz.sql (chantier 65), à
-- jouer dans l'éditeur SQL de « My Bento Pop » après la seconde et le
-- remplissage des étapes. Rien n'y écrit, et rien n'y nomme un membre.
--
-- La dernière requête rend une ligne de verdicts, tous à `true`, sauf
-- `interrupteur_eteint`, qui passe à `false` le jour où les quiz s'allument.
-- Les deux premières montrent les sept jours préparés et les étapes, pour
-- comprendre un `false`.
--
-- Attendu :
--   1. `tables_fermees` : les sept tables sont là, sans aucun droit pour l'app ni
--      pour le back-office, qui passent par les fonctions ;
--   2. `fonctions_ok` : elles sont toutes là, avec un chemin vide, ouvertes à
--      qui de droit et à personne d'autre ;
--   3. `themes_ok` : quatorze thèmes, dont les huit du premier jour ouverts, et
--      chaque thème ouvert ou programmé a trois étapes ce jour-là ;
--   4. `etapes_pretes` : chaque étape datée a ses huit questions, toutes prêtes,
--      du bon thème. Un `false` ici : il manque une question
--      libre, « À compléter » au back-office ;
--   5. `sans_doublon` : aucune question dans deux étapes ;
--   6. `jours_prets` : aujourd'hui et les six jours qui viennent ont leurs huit
--      questions, toutes prêtes ;
--   7. `tache_en_place` : la base prépare les jours toute seule ;
--   8. `questions_suivies` : le déclencheur des signalements est posé ;
--   9. `reprises_en_place` : un compte récupéré emporte ses quiz, et le récap
--      Discord les compte. Un `false` ici : une migration plus ancienne a été
--      rejouée par-dessus ;
--  10. `interrupteur_eteint`.

select d.day                                                                  as jour,
       cardinality(d.question_ids)                                            as questions,
       (select count(*) from public.quiz_questions q
        where q.id = any (d.question_ids) and q.status = 'ready')             as pretes,
       case when d.composed_by is null then 'la base' else 'l''équipe' end    as choisi_par
from public.quiz_days d
where d.day >= (now() at time zone 'Europe/Paris')::date
order by d.day;

select t.position, t.tag_key                                                  as theme,
       t.opens_at at time zone 'Europe/Paris'                                 as ouverture,
       count(s.id) filter (where s.released_at <= now())                      as sorties,
       count(s.id) filter (where s.released_at > now())                       as a_venir,
       count(s.id) filter (where s.released_at is null)                       as brouillons,
       max(s.released_at) at time zone 'Europe/Paris'                         as derniere
from public.quiz_themes t
left join public.quiz_steps s on s.theme = t.tag_key
group by t.tag_key
order by t.position;

with attendues(nom, role) as (
  values
    ('quiz_home', 'tous'),
    ('quiz_start', 'membre'), ('quiz_answer', 'membre'), ('quiz_review', 'membre'),
    ('quiz_report', 'membre'), ('my_quiz_export', 'membre'),
    ('admin_quiz_days', 'equipe'), ('admin_quiz_day_save', 'equipe'), ('admin_quiz_themes_sort', 'equipe'),
    ('admin_quiz_reports', 'equipe'), ('admin_quiz_levels', 'equipe'), ('admin_quiz_set_level', 'equipe'),
    ('admin_quiz_day_search', 'equipe'), ('admin_quiz_reports_reopen', 'equipe'),
    ('admin_quiz_board', 'equipe'), ('admin_quiz_theme', 'equipe'), ('admin_quiz_theme_open', 'equipe'),
    ('admin_quiz_step', 'equipe'), ('admin_quiz_step_search', 'equipe'), ('admin_quiz_step_create', 'equipe'),
    ('admin_quiz_step_questions', 'equipe'), ('admin_quiz_step_fill', 'equipe'), ('admin_quiz_step_name', 'equipe'),
    ('admin_quiz_step_release', 'equipe'), ('admin_quiz_step_delete', 'equipe'), ('admin_quiz_releases_shift', 'equipe'),
    ('quiz_open', 'personne'), ('quiz_now', 'personne'), ('quiz_today', 'personne'),
    ('quiz_ids_ok', 'personne'), ('quiz_shelves', 'personne'), ('quiz_pick', 'personne'),
    ('quiz_day_compose', 'personne'), ('quiz_day_ready', 'personne'), ('quiz_days_prepare', 'personne'),
    ('quiz_steps_ranked', 'personne'), ('quiz_step_fixed', 'personne'), ('quiz_step_pick', 'personne'),
    ('quiz_step_ready', 'personne'), ('quiz_steps_repair', 'personne'), ('quiz_step_figures', 'personne'),
    ('quiz_step_json', 'personne'), ('quiz_step_lock', 'personne'), ('quiz_run_save', 'personne'),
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
    and c.relname in ('quiz_days', 'quiz_themes', 'quiz_steps', 'quiz_runs', 'quiz_memory', 'quiz_tallies', 'quiz_reports')
)
select
  (select count(*) = 7 and bool_and(t.relrowsecurity
            and not has_table_privilege('anon', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('authenticated', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('service_role', t.oid, 'select,insert,update,delete'))
   from tables t)                                                             as tables_fermees,
  (select count(*) = 52 and bool_and(coalesce(
            f.chemin = 'search_path=""'
            and f.anon = (f.role = 'tous')
            and f.membre = (f.role in ('tous', 'membre'))
            and f.equipe = (f.role = 'equipe'), false))
   from fonctions f)                                                          as fonctions_ok,
  (select count(*) = 14 and count(*) filter (where t.opens_at <= now()) >= 8
      and bool_and(t.opens_at is null or (
        select count(*) from public.quiz_steps s
        where s.theme = t.tag_key and s.released_at <= t.opens_at) >= 3)
   from public.quiz_themes t)                                                 as themes_ok,
  (select count(*) > 0 and bool_and((
        select count(*) = 8 from public.quiz_questions q
        join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = s.theme
        where q.id = any (s.question_ids) and q.status = 'ready'))
   from public.quiz_steps s where s.released_at is not null)                  as etapes_pretes,
  (select count(*) = count(distinct x.id)
   from public.quiz_steps s cross join unnest(s.question_ids) as x(id))       as sans_doublon,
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
