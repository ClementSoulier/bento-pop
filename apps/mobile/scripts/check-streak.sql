-- Contrôles en lecture seule de la migration 20261219100000_la_serie.sql,
-- chantier 59, à jouer dans l'éditeur SQL de « My Bento Pop » juste après
-- l'avoir appliquée. Rien n'y écrit, et rien n'y nomme un membre.
--
-- La requête rend une ligne de verdicts, tous à `true`, sauf
-- `interrupteur_eteint`, qui passe à `false` le jour où la série s'allume.
--
-- Attendu :
--   1. `tables_fermees` : les trois tables sont là, sans aucun droit pour l'app
--      ni pour le back-office, qui passent par les fonctions ;
--   2. `fonctions_ok` : elles sont toutes là, avec un chemin vide, ouvertes à
--      qui de droit et à personne d'autre ;
--   3. `reglages_ok` : « Afficher ma série » allumé, le rappel éteint, et
--      l'app a le droit de changer les deux ;
--   4. `declencheurs_ok` : publier l'édition et bouger l'interrupteur se voient ;
--   5. `succes_ok` : les trois succès sont là, et cachés tant qu'elle est éteinte ;
--   6. `capsules_ok` : la provenance `streak` est connue, une par boîte ;
--   7. `reprises_en_place` : un quiz fini fait la journée, un compte récupéré
--      emporte la sienne, et le récap Discord la compte. Un `false` ici : une
--      migration plus ancienne a été rejouée par-dessus ;
--   8. `calcul_juste` : sept jours, un joker servi, une boîte pleine ;
--   9. `pause_ouverte` : tant que la série est éteinte, les journées sont
--      protégées ;
--  10. `personne_n_a_de_serie` : vrai avant l'allumage ;
--  11. `interrupteur_eteint`.

with attendues(nom, role) as (
  values
    ('account_streak', 'tous'),
    ('my_streak', 'membre'), ('my_streak_month', 'membre'), ('my_capsules', 'membre'),
    ('streak_reminders_take', 'equipe'), ('streak_reminders_release', 'equipe'),
    ('admin_streak_overview', 'equipe'), ('admin_protect_day', 'equipe'),
    ('streak_open', 'personne'), ('streak_on_switch', 'personne'), ('streak_protected', 'personne'),
    ('streak_run', 'personne'), ('streak_until', 'personne'), ('streak_state', 'personne'),
    ('streak_mark', 'personne'), ('streak_mark_quiz', 'personne'), ('streak_on_bento', 'personne'),
    ('streak_catch_up', 'personne'), ('streak_carry', 'personne'),
    ('daily_recap_streak_counts', 'personne'), ('daily_recap_capsule_counts', 'personne')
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
    and c.relname in ('streak_days', 'streaks', 'streak_pauses')
)
select
  (select count(*) = 3 and bool_and(t.relrowsecurity
            and not has_table_privilege('anon', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('authenticated', t.oid, 'select,insert,update,delete')
            and not has_table_privilege('service_role', t.oid, 'select,insert,update,delete'))
   from tables t)                                                             as tables_fermees,
  (select count(*) = 21 and bool_and(coalesce(
            f.chemin = 'search_path=""'
            and f.anon = (f.role = 'tous')
            and f.membre = (f.role in ('tous', 'membre'))
            and f.equipe = (f.role = 'equipe'), false))
   from fonctions f)                                                          as fonctions_ok,
  (select coalesce(bool_and(u.streak_visible), true) from public.users u)
    and (select coalesce(bool_and(not t.streak), true) from public.push_tokens t)
    and has_column_privilege('authenticated', 'public.users', 'streak_visible', 'update')
    and has_column_privilege('authenticated', 'public.push_tokens', 'streak', 'update')
                                                                              as reglages_ok,
  (select count(*) = 3 from pg_trigger g
   where g.tgname in ('bentos_streak_insert', 'bentos_streak_update', 'app_config_streak')
     and g.tgenabled = 'O')                                                   as declencheurs_ok,
  (select count(*) = 3 and bool_and(a.active) from public.achievements a where a.counter = 'streak_days')
    and (public.streak_open() or not exists (
      select 1 from public.achievement_catalogue() a where a.counter = 'streak_days'))
                                                                              as succes_ok,
  exists (select 1 from pg_constraint k
          where k.conrelid = 'public.capsules'::regclass and k.conname = 'capsules_origin_shape'
            and pg_get_constraintdef(k.oid) like '%streak_box%')
    and to_regclass('public.capsules_streak_key') is not null                 as capsules_ok,
  (select count(*) = 7 and bool_and(p.prosrc like '%streak%')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('quiz_run_save', 'quiz_carry', 'my_quiz_export', 'grant_capsules',
                       'register_push_token', 'daily_recap_figures', 'daily_recap_text'))
                                                                              as reprises_en_place,
  (select r.streak = 7 and r.boxes = 1 and r.jokers = 0 and r.joker_days = '{2027-01-05}'
   from public.streak_run(
     (select array_agg(g::date order by g) from generate_series('2027-01-01'::date, '2027-01-08', '1 day') g
      where g <> '2027-01-05'),
     '2027-01-01', '{}', '2027-01-09') r)                                     as calcul_juste,
  (select public.streak_open() or count(*) = 1 from public.streak_pauses p where p.last_day is null)
                                                                              as pause_ouverte,
  not exists (select 1 from public.streak_days)                               as personne_n_a_de_serie,
  (select not c.streak_enabled from public.app_config c where c.id = 1)       as interrupteur_eteint;
