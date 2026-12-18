-- Contrôles en lecture seule du quiz d'une œuvre et du quiz d'un bento,
-- migration 20261223100000_le_quiz_d_une_oeuvre.sql (chantier 60), à jouer dans
-- l'éditeur SQL de « My Bento Pop » après elle et le rangement des premières
-- œuvres. Rien n'y écrit, et rien n'y nomme un membre. `check-quiz.sql` garde les
-- quiz du jour et les thèmes, et se joue aussi après cette migration.
--
-- La première requête montre les œuvres et leurs étapes. La seconde rend une
-- ligne de verdicts, tous à `true`, sauf `interrupteur_eteint`, qui passe à
-- `false` le jour où ces quiz s'allument.
--
-- Attendu :
--   1. `tables_fermees` : les trois tables sont là, sans aucun droit pour l'app ni
--      pour le back-office, qui passent par les fonctions ;
--   2. `fonctions_ok` : elles sont toutes là, avec un chemin vide, ouvertes à
--      qui de droit et à personne d'autre ;
--   3. `etapes_pretes` : chaque étape a ses huit questions, toutes prêtes et de
--      son œuvre. Un `false` ici : la base en attend une de plus, l'étape se joue
--      à sept ;
--   4. `sans_doublon` : aucune question dans deux étapes de la même œuvre ;
--   5. `sans_titre` : aucune réponse que le nom de l'œuvre donnerait ;
--   6. `etapes_a_jour` : aucune œuvre n'a huit questions libres qui attendent ;
--   7. `fiches_ok` : aucune fiche fusionnée ou refusée dans une œuvre ;
--   8. `tache_en_place` : la base compose les étapes toute seule ;
--   9. `reprises_en_place` : un compte récupéré emporte ces quiz, l'export les dit,
--      une fiche fusionnée passe son œuvre. Un `false` ici : une migration plus
--      ancienne a été rejouée par-dessus ;
--  10. `interrupteur_eteint`.

select w.name                                                                 as oeuvre,
       (select count(*) from public.quiz_work_items i where i.work_id = w.id) as fiches,
       (select count(*) from public.quiz_work_steps s where s.work_id = w.id) as etapes,
       (select count(*) from public.quiz_work_questions(w.id))                as questions,
       w.hidden_at is not null                                                as masquee
from public.quiz_works w
order by questions desc, w.name;

with attendues(nom, role) as (
  values
    ('quiz_works_home', 'tous'), ('quiz_bento', 'tous'),
    ('quiz_work_start', 'membre'), ('quiz_bento_start', 'membre'), ('my_quiz_export', 'membre'),
    ('admin_quiz_works', 'equipe'), ('admin_quiz_work', 'equipe'),
    ('admin_quiz_work_save', 'equipe'), ('admin_quiz_work_hide', 'equipe'),
    ('quiz_works_open', 'personne'), ('quiz_words', 'personne'), ('quiz_gives_away', 'personne'),
    ('quiz_play_order', 'personne'), ('quiz_work_questions', 'personne'), ('quiz_work_pick', 'personne'),
    ('quiz_work_compose', 'personne'), ('quiz_work_step_ready', 'personne'), ('quiz_works_compose', 'personne'),
    ('quiz_bento_pool', 'personne'), ('quiz_bento_readable', 'personne'), ('quiz_bento_card', 'personne'),
    ('quiz_bento_draw', 'personne'), ('quiz_run_refresh', 'personne'), ('quiz_run_json', 'personne'),
    ('quiz_run_open', 'personne'), ('quiz_items_follow_merge', 'personne'), ('quiz_carry', 'personne'),
    ('quiz_work_figures', 'personne'), ('quiz_item_json', 'personne')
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
    and c.relname in ('quiz_works', 'quiz_work_items', 'quiz_work_steps')
),
posees as (
  select s.id, s.work_id, w.name, x.id as question_id
  from public.quiz_work_steps s
  join public.quiz_works w on w.id = s.work_id
  cross join unnest(s.question_ids) as x(id)
)
select
  (select count(*) = 3 and bool_and(t.relrowsecurity
            and not has_table_privilege('anon', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('authenticated', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('service_role', t.oid, 'select,insert,update,delete'))
   from tables t)                                                             as tables_fermees,
  (select bool_and(f.oid is not null and f.chemin = 'search_path=""'
                   and f.anon = (f.role = 'tous') and f.membre = (f.role in ('tous', 'membre'))
                   and f.equipe = (f.role = 'equipe'))
   from fonctions f)                                                          as fonctions_ok,
  (select count(*) > 0 and bool_and(exists (
            select 1 from public.quiz_questions q
            join public.quiz_question_items l on l.question_id = q.id
            join public.quiz_work_items i on i.item_id = l.item_id and i.work_id = p.work_id
            where q.id = p.question_id and q.status = 'ready'))
   from posees p)                                                             as etapes_pretes,
  (select count(*) = count(distinct (p.work_id, p.question_id)) from posees p) as sans_doublon,
  not exists (select 1 from posees p join public.quiz_questions q on q.id = p.question_id
              where public.quiz_gives_away(q.good, p.name))                   as sans_titre,
  not exists (
    select 1 from public.quiz_works w
    where w.hidden_at is null
      and (select count(*) from public.quiz_work_questions(w.id) f
           where not exists (select 1 from posees p where p.work_id = w.id and p.question_id = f.question_id)) >= 8)
                                                                              as etapes_a_jour,
  not exists (select 1 from public.quiz_work_items l join public.items i on i.id = l.item_id
              where i.status <> 'validated' or i.merged_into_id is not null)  as fiches_ok,
  (select count(*) = 1 from cron.job j where j.jobname = 'quiz-works' and j.active) as tache_en_place,
  (pg_get_functiondef('public.quiz_carry(uuid,uuid)'::regprocedure) like '%work_step_id%'
   and pg_get_functiondef('public.my_quiz_export()'::regprocedure) like '%quiz_works%'
   and pg_get_functiondef('public.quiz_items_follow_merge()'::regprocedure) like '%quiz_work_items%')
                                                                              as reprises_en_place,
  (select not c.quiz_works_enabled from public.app_config c where c.id = 1)   as interrupteur_eteint;
