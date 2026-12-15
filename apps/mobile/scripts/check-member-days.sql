-- Contrôles en lecture seule de la migration
-- 20261216100000_mesurer_le_retour.sql, chantier 56, à jouer dans l'éditeur SQL
-- de « My Bento Pop » juste après l'avoir appliquée. Rien n'y écrit, et aucun
-- pseudo n'en sort : des nombres. Les comportements, eux, se contrôlent en
-- local : `check-member-days-local.sql`.
--
-- Une seule ligne de verdicts, tous à `true` ; puis les semaines, à comparer au
-- §2.3 de `docs/UX-56-MESURER-LE-RETOUR.md`. Tant que les comptes de l'équipe
-- ne sont pas éteints, les nombres sont un peu plus hauts.
--
-- Attendu :
--   1. `fonctions_ok` : les sept fonctions neuves en `search_path=""`, aucune
--      pour un client de l'app ;
--   2. `tables_fermees` : protection par ligne allumée, aucun droit client ;
--   3. `cles_en_cascade` : les jours suivent le compte ;
--   4. `declencheur_en_place` : remplacer un titre est daté ;
--   5. `releve_programme` : un seul travail, actif, toutes les heures ;
--   6. `releve_frais` : le dernier passage a moins de deux heures ;
--   7. `passe_repris` : le premier jour est en mai 2026 ;
--   8. `tous_les_membres` : chaque membre a son premier jour.

with fonctions as (
  select p.oid, array_to_string(p.proconfig, ',') as chemin
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('member_arrived_on', 'member_days_sweep', 'member_day_on_replace',
                      'admin_set_member_counted', 'admin_frequentation', 'admin_member_streaks',
                      'daily_recap_member_counts')
),
tables as (
  select c.oid, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relname in ('member_presence', 'member_days', 'member_days_state')
)
select
  (select count(*) = 7
      and bool_and(f.chemin = 'search_path=""'
                   and not has_function_privilege('anon', f.oid, 'execute')
                   and not has_function_privilege('authenticated', f.oid, 'execute'))
   from fonctions f)                                                         as fonctions_ok,
  (select count(*) = 3
      and bool_and(t.relrowsecurity
                   and not has_table_privilege('anon', t.oid, 'select, insert, update, delete')
                   and not has_table_privilege('authenticated', t.oid, 'select, insert, update, delete'))
   from tables t)                                                            as tables_fermees,
  (select count(*) = 2 and bool_and(k.confupdtype = 'c' and k.confdeltype = 'c')
   from pg_constraint k
   where k.contype = 'f' and k.confrelid = 'public.users'::regclass
     and k.conrelid in (select t.oid from tables t))                         as cles_en_cascade,
  exists (select 1 from pg_trigger g
          where g.tgname = 'bento_items_member_day'
            and g.tgrelid = 'public.bento_items'::regclass and g.tgenabled = 'O')
                                                                             as declencheur_en_place,
  (select count(*) = 1 and bool_and(j.active and j.schedule = '7 * * * *')
   from cron.job j where j.command like '%member_days_sweep%')               as releve_programme,
  (select s.swept_at > now() - interval '2 hours' from public.member_days_state s)
                                                                             as releve_frais,
  (select min(d.day) between '2026-05-11' and '2026-05-31' from public.member_days d)
                                                                             as passe_repris,
  not exists (select 1 from public.users u
              where u.kind = 'member' and u.created_at < now() - interval '2 hours'
                and not exists (select 1 from public.member_presence p where p.user_id = u.id))
                                                                             as tous_les_membres;

select x.week as semaine, x.members as membres, x.newcomers as nouveaux,
       x.visits as visites, x.visits_idle as sans_geste
from jsonb_to_recordset(public.admin_frequentation('2026-11-16') -> 'weeks')
  as x(week date, members int, newcomers int, visits int, visits_idle int)
order by x.week;

-- Au bout de combien de jours le premier retour ?
select x.members as membres, x.d1 as lendemain, x.d2_6 as de_2_a_6, x.d7_13 as de_7_a_13,
       x.d14_29 as de_14_a_29, x.d30 as apres_30, x.none as pas_revenus, x.none_recent as dont_recents
from jsonb_to_record(public.admin_frequentation() -> 'firsts')
  as x(members int, d1 int, d2_6 int, d7_13 int, d14_29 int, d30 int, "none" int, none_recent int);

-- La ligne qui partira demain matin sur Discord, sans rien poster.
select split_part(public.daily_recap_text(now(), public.daily_recap_figures()), E'\n', 2) as ligne_discord;
