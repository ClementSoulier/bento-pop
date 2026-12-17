-- Contrôles « la série », chantier 59.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui et peut se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-streak-local.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Pour la production, en lecture
-- seule : `check-streak.sql`.
--
-- Ce que ces contrôles gardent, §3, §5 et §9 de la spécification :
--
--   1. le calcul : jours, jokers, boîtes, attente, journées protégées ;
--   2. ce qui fait une journée : un quiz, une édition, le pseudo choisi après ;
--   3. minuit, et les deux changements d'heure ;
--   4. l'interrupteur et les journées protégées ;
--   5. les récompenses : capsules et succès, une seule fois chacun ;
--   6. les portes : ma série, un mois, un profil ;
--   7. le rappel du soir ;
--   8. ce qui suit le compte : export, compte récupéré, suppression, récap ;
--   9. le back-office, et les droits.

begin;

-- ─── Outils du contrôle ──────────────────────────────────────────────────

create temp table tally (ok boolean) on commit drop;
grant all on tally to service_role, authenticated, anon;

create function pg_temp.expect(p_label text, p_ok boolean, p_detail text default null)
returns void language plpgsql as $$
begin
  insert into pg_temp.tally values (coalesce(p_ok, false));
  if coalesce(p_ok, false) then
    raise notice 'ok  %', p_label;
  else
    raise warning 'KO  %  →  %', p_label, coalesce(p_detail, '');
  end if;
end $$;

create function pg_temp.attempt(p_sql text) returns text language plpgsql as $$
declare v_constraint text;
begin
  execute p_sql;
  return 'passe';
exception when others then
  get stacked diagnostics v_constraint = constraint_name;
  return coalesce(nullif(v_constraint, ''), sqlerrm);
end $$;

-- L'horloge des quiz, qu'on avance à la main. Heure de Paris.
create or replace function public.quiz_now() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('controle.heure', true), '')::timestamp at time zone 'Europe/Paris', now());
$$;

create function pg_temp.at(p_when text) returns void language sql as $$
  select set_config('controle.heure', p_when, true);
$$;

create function pg_temp.as_member(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when p_user is null then '' else json_build_object('sub', p_user, 'role', 'authenticated')::text end, true);
$$;

create function pg_temp.account() returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, is_anonymous, created_at, updated_at)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true, now(), now());
  return v_id;
end $$;

create function pg_temp.keep(p_user uuid) returns void language sql as $$
  update auth.users set is_anonymous = false, email = p_user::text || '@exemple.test' where id = p_user;
$$;

-- Un membre, gardé si on le demande.
create function pg_temp.member(p_pseudo text, p_kept boolean default true) returns uuid language plpgsql as $$
declare v_id uuid := pg_temp.account();
begin
  insert into public.users (id, pseudo, terms_accepted_at) values (v_id, p_pseudo, now());
  if p_kept then perform pg_temp.keep(v_id); end if;
  return v_id;
end $$;

-- Une partie de thème déjà répondue, finie maintenant par la vraie porte de
-- sortie. Rend son numéro.
create function pg_temp.play(p_user uuid, p_started text default null) returns uuid language plpgsql as $$
declare v_run public.quiz_runs;
begin
  insert into public.quiz_runs (user_id, kind, theme, level, step, question_ids, picked, rights, fixed, started_at)
  select p_user, 'theme', 'cinema', 1, 1, array[q.id], array[q.good], array[true], array[false],
         coalesce(p_started::timestamp at time zone 'Europe/Paris', public.quiz_now() - interval '2 minutes')
  from public.quiz_questions q limit 1
  returning * into v_run;
  perform public.quiz_run_save(v_run);
  return v_run.id;
end $$;

-- Un jour joué par jour, de `p_from` à `p_to`, à midi.
create function pg_temp.play_days(p_user uuid, p_from date, p_to date) returns void language plpgsql as $$
declare d date;
begin
  for d in select g::date from generate_series(p_from, p_to, interval '1 day') g loop
    perform pg_temp.at(d || ' 12:00');
    perform pg_temp.play(p_user);
  end loop;
end $$;

create function pg_temp.mine(p_user uuid) returns jsonb language plpgsql as $$
begin
  perform pg_temp.as_member(p_user);
  return public.my_streak();
end $$;

create function pg_temp.boxes(p_user uuid) returns text language sql as $$
  select coalesce(string_agg(c.streak_box::text, ',' order by c.streak_box), '')
  from public.capsules c where c.user_id = p_user and c.origin = 'streak';
$$;

-- Une question au moins, l'interrupteur allumé, et rien de l'ancien temps.
insert into public.quiz_questions (prompt, good, wrong, note, level, sources, checked_at, status)
values ('Question du contrôle ?', 'Juste', array['A', 'B', 'C'], 'Note du contrôle.', 1,
        array['https://exemple.test/a'], now(), 'ready');
delete from public.streak_days; delete from public.streaks; delete from public.streak_pauses;
update public.app_config set quiz_enabled = false, streak_enabled = false, collection_enabled = true, capsules_enabled = true
where id = 1;
delete from public.streak_pauses;

select pg_temp.at('2027-01-01 09:00');
update public.app_config set quiz_enabled = true, streak_enabled = true where id = 1;

-- ─── 1. Le calcul ────────────────────────────────────────────────────────

create function pg_temp.run(p_days text, p_kept text, p_until text, p_protected text default '{}')
returns text language sql as $$
  select format('série %s, record %s, jokers %s, boîtes %s%s%s', r.streak, r.best, r.jokers, r.boxes,
                case when r.waiting then ', attend' else '' end,
                case when r.streak = 0 and r.ended > 0 then ', arrêtée à ' || r.ended else '' end)
  from public.streak_run(
    (select array_agg(d order by d) from (
      select generate_series(split_part(x, '..', 1)::date,
                             coalesce(nullif(split_part(x, '..', 2), ''), split_part(x, '..', 1))::date, interval '1 day')::date as d
      from regexp_split_to_table(p_days, ' ') x where x <> '') y),
    p_kept::date, p_protected::datemultirange, p_until::date) r;
$$;

select pg_temp.expect('rien joué : rien', r = 'série 0, record 0, jokers 0, boîtes 0', r)
from pg_temp.run('', null, '2027-01-05') r;
select pg_temp.expect('trois jours, compte gardé : un joker offert', r = 'série 3, record 3, jokers 1, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-03', '2027-01-01', '2027-01-04') r;
select pg_temp.expect('deux jours, un raté, pas de joker : la série s''arrête',
  r = 'série 0, record 2, jokers 0, boîtes 0, arrêtée à 2', r)
from pg_temp.run('2027-01-01..2027-01-02', '2027-01-01', '2027-01-04') r;
select pg_temp.expect('un raté, un joker : la série tient et ne monte pas',
  r = 'série 5, record 5, jokers 0, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-04 2027-01-06', '2027-01-01', '2027-01-07') r;
select pg_temp.expect('deux ratés, un joker : arrêtée, et le joker revient (D3)',
  r = 'série 0, record 4, jokers 1, boîtes 0, arrêtée à 4', r)
from pg_temp.run('2027-01-01..2027-01-04', '2027-01-01', '2027-01-07') r;
select pg_temp.expect('quatorze jours : toujours un seul joker', r = 'série 14, record 14, jokers 1, boîtes 2', r)
from pg_temp.run('2027-01-01..2027-01-14', '2027-01-01', '2027-01-14') r;
select pg_temp.expect('quinze jours : un joker de plus', r = 'série 15, record 15, jokers 2, boîtes 2', r)
from pg_temp.run('2027-01-01..2027-01-15', '2027-01-01', '2027-01-15') r;
select pg_temp.expect('soixante jours : trois jokers au plus', r = 'série 60, record 60, jokers 3, boîtes 8', r)
from pg_temp.run('2027-01-01..2027-03-01', '2027-01-01', '2027-03-01') r;
select pg_temp.expect('le joker du 3e jour ne se gagne qu''une fois',
  r = 'série 3, record 4, jokers 1, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-04 2027-01-10..2027-01-12', '2027-01-01', '2027-01-12') r;
select pg_temp.expect('compte pas gardé : elle attend à trois jours, même un mois (D1)',
  r = 'série 3, record 3, jokers 0, boîtes 0, attend', r)
from pg_temp.run('2027-01-01..2027-01-09', null, '2027-02-09') r;
select pg_temp.expect('gardé le soir même : la journée compte, et le joker est là',
  r = 'série 4, record 4, jokers 1, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-03 2027-01-20', '2027-01-20', '2027-01-20') r;
select pg_temp.expect('gardé sans jouer ce jour-là : il n''est pas raté',
  r = 'série 4, record 4, jokers 1, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-03 2027-01-21', '2027-01-20', '2027-01-21') r;
select pg_temp.expect('gardé, puis un jour raté : le joker sert',
  r = 'série 4, record 4, jokers 0, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-03 2027-01-22', '2027-01-20', '2027-01-22') r;
select pg_temp.expect('une journée protégée ne coûte rien (D4)',
  r = 'série 3, record 3, jokers 1, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-02 2027-01-06', '2027-01-01', '2027-01-07', '{[2027-01-03,2027-01-05]}') r;
select pg_temp.expect('aujourd''hui pas encore joué : rien n''est perdu',
  r = 'série 2, record 2, jokers 0, boîtes 0', r)
from pg_temp.run('2027-01-01..2027-01-02', null, '2027-01-03') r;
select pg_temp.expect('les boîtes se comptent depuis toujours, même série perdue',
  r = 'série 7, record 8, jokers 1, boîtes 2', r)
from pg_temp.run('2027-01-01..2027-01-08 2027-01-20..2027-01-26', '2027-01-01', '2027-01-26') r;
select pg_temp.expect('égaler son record n''en fait pas un nouveau', cardinality(r.best_days) = 3, r.best_days::text)
from public.streak_run('{2027-01-01,2027-01-02,2027-01-03,2027-01-10,2027-01-11,2027-01-12}', '2027-01-01', '{}', '2027-01-12') r;
select pg_temp.expect('le 29 février est un jour comme un autre', r = 'série 4, record 4, jokers 1, boîtes 0', r)
from pg_temp.run('2028-02-27..2028-03-01', '2028-02-27', '2028-03-01') r;

-- ─── 2. Ce qui fait une journée ──────────────────────────────────────────

create temp table p (nom text primary key, id uuid, run uuid) on commit drop;
grant all on p to service_role, authenticated, anon;
insert into p select 'ana', pg_temp.member('ctl59_ana');
insert into p select 'bob', pg_temp.member('ctl59_bob', false);
insert into p select 'cam', pg_temp.account();
create function pg_temp.id(p_nom text) returns uuid language sql as $$ select id from pg_temp.p where nom = p_nom $$;

select pg_temp.at('2027-01-01 12:00');
update p set run = pg_temp.play(id) where nom = 'ana';
select pg_temp.expect('un quiz fini fait la journée, et la série dit lequel',
  m ->> 'streak' = '1' and m ->> 'last_day' = '2027-01-01' and m -> 'last' ->> 'run' = (select run::text from p where nom = 'ana')
  and m ->> 'kept' = 'true' and m ->> 'visible' = 'true', m::text)
from pg_temp.mine(pg_temp.id('ana')) m;
select pg_temp.play(pg_temp.id('ana'));
select pg_temp.expect('un deuxième quiz le même jour ne change rien',
  m ->> 'streak' = '1' and m -> 'last' ->> 'run' = (select run::text from p where nom = 'ana'), m::text)
from pg_temp.mine(pg_temp.id('ana')) m;

do $$
declare v jsonb; v_run jsonb; v_q jsonb; v_good text; v_bob uuid := pg_temp.id('bob');
begin
  perform pg_temp.as_member(v_bob);
  v := public.quiz_start('daily');
  v_run := v -> 'run';
  for v_q in select value from jsonb_array_elements(v_run -> 'questions') loop
    select q.good into v_good from public.quiz_questions q where q.id = (v_q ->> 'id')::uuid;
    -- Tout faux, puis rattrapé : le score ne compte pas (R1).
    perform public.quiz_answer((v_run ->> 'id')::uuid, (v_q ->> 'id')::uuid,
      (select w from public.quiz_questions q, unnest(q.wrong) w where q.id = (v_q ->> 'id')::uuid limit 1));
  end loop;
  perform pg_temp.expect('rien tant que le quiz n''est pas fini', (public.my_streak() ->> 'streak') = '0');
  for v_q in select value from jsonb_array_elements(v_run -> 'questions') loop
    select q.good into v_good from public.quiz_questions q where q.id = (v_q ->> 'id')::uuid;
    perform public.quiz_answer((v_run ->> 'id')::uuid, (v_q ->> 'id')::uuid, v_good);
  end loop;
  v := public.my_streak();
  perform pg_temp.expect('par les vraies portes, à zéro sur huit : la journée compte',
    v ->> 'streak' = '1' and v -> 'last' ->> 'run' = v_run ->> 'id' and v ->> 'kept' = 'false', v::text);
end $$;

-- Sans pseudo : rien, puis le pseudo le jour même (D6).
update p set run = pg_temp.play(id) where nom = 'cam';
select pg_temp.expect('sans pseudo, la série le dit et ne compte pas',
  m ->> 'member' = 'false' and not m ? 'streak' and not exists (select 1 from public.streak_days d where d.user_id = pg_temp.id('cam')), m::text)
from pg_temp.mine(pg_temp.id('cam')) m;
insert into public.users (id, pseudo, terms_accepted_at) values (pg_temp.id('cam'), 'ctl59_cam', now());
select pg_temp.expect('pseudo choisi le jour même : le quiz devient le premier jour',
  m ->> 'streak' = '1' and m -> 'last' ->> 'run' = (select run::text from p where nom = 'cam'), m::text)
from pg_temp.mine(pg_temp.id('cam')) m;

insert into p select 'dan', pg_temp.account();
select pg_temp.play(pg_temp.id('dan'));
select pg_temp.at('2027-01-02 09:00');
insert into public.users (id, pseudo, terms_accepted_at) values (pg_temp.id('dan'), 'ctl59_dan', now());
select pg_temp.expect('choisi le lendemain : trop tard', m ->> 'streak' = '0', m::text)
from pg_temp.mine(pg_temp.id('dan')) m;

-- Un invité.
insert into p select 'eva', pg_temp.member('ctl59_eva');
update public.users set kind = 'editorial', terms_accepted_at = null where id = pg_temp.id('eva');
select pg_temp.play(pg_temp.id('eva'));
select pg_temp.expect('un profil d''invité n''a pas de série',
  not exists (select 1 from public.streak_days d where d.user_id = pg_temp.id('eva'))
  and pg_temp.mine(pg_temp.id('eva')) ->> 'member' = 'false');

-- Les éditions.
update public.editions set released_at = null;
insert into public.editions (slug, title, released_at) values
  ('ctl59-ancienne', 'Ancienne', '2026-12-28 18:00+01'), ('ctl59-en-cours', 'En cours', '2027-01-01 18:00+01'),
  ('ctl59-a-venir', 'À venir', '2027-01-08 18:00+01');
create function pg_temp.edition(p_user uuid, p_slug text, p_publish boolean default true) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.bentos (user_id, slug, is_primary, edition_id, published_at)
  select p_user, e.slug, false, e.id, case when p_publish then now() end from public.editions e where e.slug = p_slug
  returning id into v_id;
  return v_id;
end $$;
insert into p select 'fay', pg_temp.member('ctl59_fay');
alter table public.bentos disable trigger bentos_a_guard_publish;
select pg_temp.edition(pg_temp.id('fay'), 'ctl59-ancienne');
select pg_temp.expect('une édition passée ne compte pas', pg_temp.mine(pg_temp.id('fay')) ->> 'streak' = '0');
select pg_temp.edition(pg_temp.id('fay'), 'ctl59-en-cours');
select pg_temp.expect('le bento de l''édition en cours fait la journée',
  m ->> 'streak' = '1' and m -> 'last' ->> 'source' = 'edition' and m -> 'last' -> 'run' = 'null', m::text)
from pg_temp.mine(pg_temp.id('fay')) m;
select pg_temp.at('2027-01-03 12:00');
delete from public.bentos b where b.user_id = pg_temp.id('fay');
select pg_temp.edition(pg_temp.id('fay'), 'ctl59-en-cours');
select pg_temp.expect('supprimée puis refaite, elle ne compte pas deux fois',
  (select count(*) from public.streak_days d where d.user_id = pg_temp.id('fay')) = 1);
insert into p select 'gus', pg_temp.member('ctl59_gus');
do $$
declare v_b uuid := pg_temp.edition(pg_temp.id('gus'), 'ctl59-en-cours', false);
begin
  perform pg_temp.expect('un brouillon ne compte pas', pg_temp.mine(pg_temp.id('gus')) ->> 'streak' = '0');
  update public.bentos set published_at = now() where id = v_b;
  perform pg_temp.expect('publié plus tard, si', pg_temp.mine(pg_temp.id('gus')) ->> 'streak' = '1');
  perform pg_temp.at('2027-01-04 12:00');
  update public.bentos set published_at = null where id = v_b;
  update public.bentos set published_at = now() where id = v_b;
  perform pg_temp.expect('dépublié puis republié : toujours un jour',
    (select count(*) from public.streak_days d where d.user_id = pg_temp.id('gus')) = 1);
end $$;
alter table public.bentos enable trigger bentos_a_guard_publish;

-- ─── 3. Minuit ───────────────────────────────────────────────────────────

insert into p select 'ida', pg_temp.member('ctl59_ida');
select pg_temp.play_days(pg_temp.id('ida'), '2027-01-05', '2027-01-06');
select pg_temp.at('2027-01-08 00:10');
select pg_temp.expect('0 h 10, rien de commencé : la veille est ratée',
  m ->> 'streak' = '0' and m -> 'ended' ->> 'streak' = '2' and m -> 'ended' ->> 'on' = '2027-01-06', m::text)
from pg_temp.mine(pg_temp.id('ida')) m;
insert into public.quiz_runs (user_id, kind, day, question_ids, picked, rights, fixed, started_at)
select pg_temp.id('ida'), 'daily', '2027-01-07', array[q.id], array[null::text], array[null::boolean], array[false],
       '2027-01-07 23:50'::timestamp at time zone 'Europe/Paris'
from public.quiz_questions q limit 1;
select pg_temp.expect('0 h 10, un quiz ouvert depuis la veille : elle ne se ferme pas encore',
  m ->> 'streak' = '2', m::text) from pg_temp.mine(pg_temp.id('ida')) m;
select pg_temp.at('2027-01-08 00:31');
select pg_temp.expect('0 h 31 : elle est fermée', m ->> 'streak' = '0', m::text) from pg_temp.mine(pg_temp.id('ida')) m;

select pg_temp.at('2027-01-08 00:29');
update p set run = pg_temp.play(id, '2027-01-07 23:55') where nom = 'ida';
select pg_temp.expect('commencé la veille, fini à 0 h 29 : il compte pour la veille',
  m ->> 'streak' = '3' and m ->> 'last_day' = '2027-01-07', m::text) from pg_temp.mine(pg_temp.id('ida')) m;
select pg_temp.expect('et la lecture ne le compte pas une deuxième fois pour aujourd''hui',
  (select count(*) from public.streak_days d where d.user_id = pg_temp.id('ida')) = 3);
select pg_temp.play(pg_temp.id('ida'), '2027-01-07 23:58');
select pg_temp.expect('le suivant, veille déjà gagnée, compte pour aujourd''hui',
  m ->> 'streak' = '4' and m ->> 'last_day' = '2027-01-08', m::text) from pg_temp.mine(pg_temp.id('ida')) m;

insert into p select 'jan', pg_temp.member('ctl59_jan');
select pg_temp.at('2027-01-08 00:30');
select pg_temp.play(pg_temp.id('jan'), '2027-01-07 23:55');
select pg_temp.expect('fini à 0 h 30 : pour aujourd''hui',
  m ->> 'last_day' = '2027-01-08', m::text) from pg_temp.mine(pg_temp.id('jan')) m;
insert into p select 'jim', pg_temp.member('ctl59_jim');
select pg_temp.at('2027-01-08 00:10');
select pg_temp.play(pg_temp.id('jim'), '2027-01-08 00:05');
select pg_temp.expect('commencé après minuit : pour aujourd''hui',
  m ->> 'last_day' = '2027-01-08', m::text) from pg_temp.mine(pg_temp.id('jim')) m;

insert into p select 'kim', pg_temp.member('ctl59_kim');
select pg_temp.at('2027-03-27 23:59'); select pg_temp.play(pg_temp.id('kim'), '2027-03-27 23:50');
select pg_temp.at('2027-03-28 23:59'); select pg_temp.play(pg_temp.id('kim'), '2027-03-28 23:50');
select pg_temp.at('2027-03-29 00:01'); select pg_temp.play(pg_temp.id('kim'), '2027-03-29 00:00');
select pg_temp.expect('le passage à l''heure d''été : trois jours', m ->> 'streak' = '3', m::text) from pg_temp.mine(pg_temp.id('kim')) m;
insert into p select 'lou', pg_temp.member('ctl59_lou');
select pg_temp.at('2027-10-30 23:59'); select pg_temp.play(pg_temp.id('lou'), '2027-10-30 23:50');
select pg_temp.at('2027-10-31 00:40'); select pg_temp.play(pg_temp.id('lou'), '2027-10-31 00:35');
select pg_temp.at('2027-10-31 23:59'); select pg_temp.play(pg_temp.id('lou'), '2027-10-31 23:50');
select pg_temp.at('2027-11-01 00:45'); select pg_temp.play(pg_temp.id('lou'), '2027-11-01 00:40');
select pg_temp.expect('le retour à l''heure d''hiver : trois jours, pas quatre', m ->> 'streak' = '3', m::text) from pg_temp.mine(pg_temp.id('lou')) m;

-- ─── 4. L'interrupteur et les journées protégées ─────────────────────────

insert into p select 'max', pg_temp.member('ctl59_max');
select pg_temp.play_days(pg_temp.id('max'), '2027-02-01', '2027-02-02');
select pg_temp.at('2027-02-03 10:00');
update public.app_config set quiz_enabled = false where id = 1;
select pg_temp.expect('éteinte : une seule chose à dire', pg_temp.mine(pg_temp.id('max')) = '{"open": false}'::jsonb);
select pg_temp.play(pg_temp.id('max'));
select pg_temp.expect('éteinte : rien ne se compte', (select count(*) from public.streak_days d where d.user_id = pg_temp.id('max')) = 2);
select pg_temp.at('2027-02-09 18:00');
update public.app_config set quiz_enabled = true where id = 1;
select pg_temp.expect('rallumée : la série est toujours là', m ->> 'streak' = '2', m::text) from pg_temp.mine(pg_temp.id('max')) m;
select pg_temp.at('2027-02-10 12:00');
select pg_temp.expect('la journée de l''allumage non plus ne se perd pas', m ->> 'streak' = '2', m::text) from pg_temp.mine(pg_temp.id('max')) m;
select pg_temp.expect('une seule pause, fermée',
  (select count(*) = 1 and bool_and(first_day = '2027-02-03' and last_day = '2027-02-09') from public.streak_pauses where first_day > '2027-01-15'));
select pg_temp.at('2027-02-10 13:00');
update public.app_config set streak_enabled = false where id = 1;
update public.app_config set quiz_enabled = false where id = 1;
update public.app_config set quiz_enabled = true where id = 1;
update public.app_config set streak_enabled = true where id = 1;
select pg_temp.at('2027-02-11 12:00');
select pg_temp.expect('éteinte puis rallumée dans la journée : protégée', m ->> 'streak' = '2', m::text) from pg_temp.mine(pg_temp.id('max')) m;
select pg_temp.at('2027-02-12 12:00');
select pg_temp.expect('et le lendemain compte de nouveau', m ->> 'streak' = '0', m::text) from pg_temp.mine(pg_temp.id('max')) m;

select pg_temp.expect('protéger demain : refusé', public.admin_protect_day('2027-02-13', 'Panne') ->> 'error' = 'streak_day_out_of_range');
select pg_temp.expect('protéger sans raison : refusé', public.admin_protect_day('2027-02-11', '  ') ->> 'error' = 'streak_reason_needed');
select pg_temp.expect('protéger le 11 : fait', public.admin_protect_day('2027-02-11', ' Panne du soir ') ->> 'ok' = 'true');
select pg_temp.expect('une deuxième fois : déjà fait', public.admin_protect_day('2027-02-11', 'Panne') ->> 'error' = 'streak_day_already_protected');
select pg_temp.expect('la série arrêtée ce jour-là revient', m ->> 'streak' = '2', m::text) from pg_temp.mine(pg_temp.id('max')) m;

-- ─── 5. Les récompenses ──────────────────────────────────────────────────

insert into p select 'nora', pg_temp.member('ctl59_nora');
select pg_temp.play_days(pg_temp.id('nora'), '2027-03-01', '2027-03-02');
select pg_temp.expect('deux jours : pas de capsule de série', pg_temp.boxes(pg_temp.id('nora')) = '');
select pg_temp.play_days(pg_temp.id('nora'), '2027-03-03', '2027-03-03');
select pg_temp.expect('le 3e jour en donne une', pg_temp.boxes(pg_temp.id('nora')) = '0');
select pg_temp.play_days(pg_temp.id('nora'), '2027-03-04', '2027-03-07');
select pg_temp.expect('le 7e : le succès et sa capsule, pas deux (R10)',
  pg_temp.boxes(pg_temp.id('nora')) = '0'
  and (select count(*) from public.capsules c where c.user_id = pg_temp.id('nora') and c.achievement_key = 'streak_seven') = 1);
select pg_temp.play_days(pg_temp.id('nora'), '2027-03-08', '2027-03-30');
select pg_temp.expect('trente jours : capsules au 14e, 21e et 28e, et le succès du 30e',
  pg_temp.boxes(pg_temp.id('nora')) = '0,2,3,4'
  and (select string_agg(a.key, ',' order by a.unlocked_at) from public.account_achievements a
       where a.user_id = pg_temp.id('nora') and a.key like 'streak%') = 'streak_seven,streak_thirty',
  pg_temp.boxes(pg_temp.id('nora')));
select pg_temp.expect('le succès porte la date du jour gagné',
  (select a.unlocked_at from public.account_achievements a where a.user_id = pg_temp.id('nora') and a.key = 'streak_seven')
  <= now());
select pg_temp.at('2027-04-10 12:00');
select pg_temp.expect('série perdue : record, capsules et succès restent',
  m ->> 'streak' = '0' and m ->> 'best' = '30' and m ->> 'jokers' = '3'
  and pg_temp.boxes(pg_temp.id('nora')) = '0,2,3,4', m::text)
from pg_temp.mine(pg_temp.id('nora')) m;
select pg_temp.play_days(pg_temp.id('nora'), '2027-04-10', '2027-04-16');
select pg_temp.expect('une nouvelle boîte pleine donne sa capsule, pas celle du 3e jour',
  pg_temp.boxes(pg_temp.id('nora')) = '0,2,3,4,5', pg_temp.boxes(pg_temp.id('nora')));

insert into p select 'ned', pg_temp.member('ctl59_ned');
select pg_temp.play_days(pg_temp.id('ned'), '2027-03-01', '2027-03-04');
select pg_temp.play_days(pg_temp.id('ned'), '2027-03-10', '2027-03-13');
select pg_temp.expect('une seconde série ne fait pas un record, et ne redonne pas le joker du 3e jour',
  m ->> 'streak' = '4' and m ->> 'record' = 'false' and m ->> 'joker_won' = 'false', m::text)
from pg_temp.mine(pg_temp.id('ned')) m;
select pg_temp.expect('quatre jours puis quatre autres ne font pas sept d''affilée',
  not exists (select 1 from public.account_achievements a where a.user_id = pg_temp.id('ned') and a.key = 'streak_seven')
  and pg_temp.mine(pg_temp.id('ned')) -> 'ended' = 'null');

-- Sans compte gardé : tout attend derrière (D1).
insert into p select 'omar', pg_temp.member('ctl59_omar', false);
select pg_temp.play_days(pg_temp.id('omar'), '2027-03-01', '2027-03-05');
select pg_temp.expect('pas gardé : à trois jours, sans rien',
  m ->> 'streak' = '3' and m ->> 'waiting' = 'true' and m ->> 'rewarded' = 'false' and m ->> 'jokers' = '0'
  and pg_temp.boxes(pg_temp.id('omar')) = '', m::text) from pg_temp.mine(pg_temp.id('omar')) m;
select pg_temp.keep(pg_temp.id('omar'));
select pg_temp.expect('gardé : le quiz du jour compte, le joker et la capsule arrivent',
  m ->> 'streak' = '4' and m ->> 'waiting' = 'false' and m ->> 'jokers' = '1' and m ->> 'kept' = 'true'
  and pg_temp.boxes(pg_temp.id('omar')) = '0', m::text || pg_temp.boxes(pg_temp.id('omar')))
from pg_temp.mine(pg_temp.id('omar')) m;
select pg_temp.expect('gardé : le joker vient du 3e jour, pas du 4e, qui fait le record',
  m ->> 'joker_won' = 'false' and m ->> 'record' = 'true', m::text) from pg_temp.mine(pg_temp.id('omar')) m;
insert into p select 'orso', pg_temp.member('ctl59_orso', false);
select pg_temp.play_days(pg_temp.id('orso'), '2027-03-01', '2027-03-03');
select pg_temp.keep(pg_temp.id('orso'));
do $$ begin perform pg_temp.as_member(pg_temp.id('orso')); end $$;
select pg_temp.expect('gardé : ses capsules lues avant sa série portent déjà celle du 3e jour',
  (select string_agg(c.streak_box::text, ',') from public.my_capsules() c where c.origin = 'streak') = '0');
select pg_temp.at('2027-03-09 12:00');
select pg_temp.expect('la date de garde ne bouge plus : la suite se joue comme les autres',
  m ->> 'streak' = '0', m::text) from pg_temp.mine(pg_temp.id('omar')) m;

-- La collection éteinte : rien ne se perd (D11).
insert into p select 'pam', pg_temp.member('ctl59_pam');
update public.app_config set collection_enabled = false where id = 1;
select pg_temp.play_days(pg_temp.id('pam'), '2027-03-01', '2027-03-14');
select pg_temp.expect('collection éteinte : la série marche, sans capsule',
  (select count(*) from public.capsules c where c.user_id = pg_temp.id('pam')) = 0
  and pg_temp.mine(pg_temp.id('pam')) ->> 'streak' = '14');
update public.app_config set collection_enabled = true where id = 1;
do $$ begin perform pg_temp.as_member(pg_temp.id('pam')); perform * from public.my_capsules(); end $$;
select pg_temp.expect('allumée : elles arrivent à la lecture', pg_temp.boxes(pg_temp.id('pam')) = '0,2', pg_temp.boxes(pg_temp.id('pam')));
select pg_temp.expect('et l''app sait laquelle est laquelle',
  (select string_agg(c.streak_box::text, ',' order by c.streak_box) from public.my_capsules() c where c.origin = 'streak') = '0,2');
select pg_temp.expect('Notifs en parle',
  exists (select 1 from public.notification_events_v2(pg_temp.id('pam')) n where n.kind = 'capsule' and n.detail = 'streak|'));

select pg_temp.expect('une capsule de série sans sa boîte : refusée',
  pg_temp.attempt(format('insert into public.capsules (user_id, origin) values (%L, ''streak'')', pg_temp.id('pam'))) = 'capsules_origin_shape');
select pg_temp.expect('la boîte n° 1 n''existe pas',
  pg_temp.attempt(format('insert into public.capsules (user_id, origin, streak_box) values (%L, ''streak'', 1)', pg_temp.id('pam'))) = 'capsules_origin_shape');
select pg_temp.expect('deux fois la même : refusée',
  pg_temp.attempt(format('insert into public.capsules (user_id, origin, streak_box) values (%L, ''streak'', 2)', pg_temp.id('pam'))) = 'capsules_streak_key');
select pg_temp.expect('changer la boîte d''une capsule : refusé',
  pg_temp.attempt(format('update public.capsules set streak_box = 9 where user_id = %L and streak_box = 2', pg_temp.id('pam'))) like '%provenance%');
select pg_temp.expect('une capsule de la semaine avec une boîte : refusée',
  pg_temp.attempt(format('insert into public.capsules (user_id, origin, gift_reason, streak_box) values (%L, ''gift'', ''x'', 3)', pg_temp.id('pam'))) = 'capsules_origin_shape');

select pg_temp.expect('les trois succès sont au catalogue, série allumée',
  (select count(*) from public.achievement_catalogue() a where a.counter = 'streak_days') = 3);
update public.app_config set streak_enabled = false where id = 1;
select pg_temp.expect('série éteinte : cachés, les autres restent',
  (select count(*) filter (where a.counter = 'streak_days') = 0 and count(*) > 5 from public.achievement_catalogue() a));
select pg_temp.expect('et ils ne s''accordent plus',
  not exists (select 1 from public.achievement_candidates(pg_temp.id('pam')) c where c.key like 'streak%'));
update public.app_config set streak_enabled = true where id = 1;

-- ─── 6. Les portes ───────────────────────────────────────────────────────

insert into p select 'quin', pg_temp.member('ctl59_quin');
select pg_temp.play_days(pg_temp.id('quin'), '2027-04-28', '2027-05-01');
select pg_temp.play_days(pg_temp.id('quin'), '2027-05-03', '2027-05-04');
insert into public.streak_pauses (first_day, last_day, reason) values ('2027-05-05', '2027-05-05', 'Contrôle');
select pg_temp.at('2027-05-06 12:00');
select pg_temp.expect('le joker de dimanche se voit', m -> 'spent' = '["2027-05-02"]' and m ->> 'streak' = '6' and m ->> 'jokers' = '0', m::text)
from pg_temp.mine(pg_temp.id('quin')) m;
select pg_temp.expect('mai : quatre jours joués, dont un joker entre les deux, et la journée protégée',
  m -> 'played' = '["2027-05-01", "2027-05-03", "2027-05-04"]' and m -> 'jokers' = '["2027-05-02"]'
  and m -> 'protected' = '["2027-05-05"]' and m ->> 'since' = '2027-04-28' and m ->> 'month' = '2027-05-01', m::text)
from public.my_streak_month('2027-05-17') m;
insert into p select 'sam', pg_temp.member('ctl59_sam');
select pg_temp.play_days(pg_temp.id('sam'), '2027-05-04', '2027-05-06');
select pg_temp.as_member(pg_temp.id('sam'));
select pg_temp.expect('une journée protégée et jouée est jouée',
  m -> 'protected' = '[]' and m -> 'played' = '["2027-05-04", "2027-05-05", "2027-05-06"]', m::text)
from public.my_streak_month('2027-05-01') m;
select pg_temp.as_member(pg_temp.id('quin'));
select pg_temp.expect('avril : ses trois derniers jours', m -> 'played' = '["2027-04-28", "2027-04-29", "2027-04-30"]' and m -> 'protected' = '[]', m::text)
from public.my_streak_month('2027-04-01') m;
select pg_temp.expect('un mois sans fin, ou trop loin, se refuse au lieu de tourner',
  bool_and(pg_temp.attempt(format('select public.my_streak_month(%L::date)', x.m)) = 'streak_month_out_of_range'), string_agg(x.m, ' '))
from unnest(array['infinity', '-infinity', '2025-12-31', '2027-07-01', '9999-01-01']) as x(m);
select pg_temp.expect('le mois d''après se lit encore', pg_temp.attempt('select public.my_streak_month(''2027-06-01'')') = 'passe');
select pg_temp.at('2027-05-20 12:00');
select pg_temp.expect('huit jours plus tard, plus rien à dire du joker', m -> 'spent' = '[]', m::text) from pg_temp.mine(pg_temp.id('quin')) m;

insert into p select 'rose', pg_temp.member('ctl59_rose');
select pg_temp.play_days(pg_temp.id('rose'), '2027-05-06', '2027-05-09');
select pg_temp.play_days(pg_temp.id('rose'), '2027-05-11', '2027-05-19');
select pg_temp.expect('la série continue, et le joker du 10 ne se redit pas', m ->> 'streak' = '13' and m -> 'spent' = '[]', m::text)
from pg_temp.mine(pg_temp.id('rose')) m;
select pg_temp.at('2027-05-06 12:00');
select pg_temp.as_member(pg_temp.id('ana'));
select pg_temp.expect('un profil montre sa série et son record', s.streak = 6 and s.best = 6) from public.account_streak(pg_temp.id('quin')) s;
select pg_temp.as_member(null);
select pg_temp.expect('même sans compte', exists (select 1 from public.account_streak(pg_temp.id('quin'))));
select pg_temp.expect('une série arrêtée garde son record', (select s.streak = 0 and s.best = 30 from public.account_streak(pg_temp.id('nora')) s));
select pg_temp.expect('un record de deux jours ne se montre pas (D8)', not exists (select 1 from public.account_streak(pg_temp.id('max'))));
update public.app_config set streak_enabled = false where id = 1;
select pg_temp.expect('série éteinte : aucun profil n''en montre', not exists (select 1 from public.account_streak(pg_temp.id('quin'))));
update public.app_config set streak_enabled = true where id = 1;
insert into public.account_blocks (blocker_id, blocked_id) values (pg_temp.id('quin'), pg_temp.id('ana'));
select pg_temp.as_member(pg_temp.id('ana'));
select pg_temp.expect('bloquée par lui : rien', not exists (select 1 from public.account_streak(pg_temp.id('quin'))));
select pg_temp.as_member(pg_temp.id('quin'));
insert into public.account_blocks (blocker_id, blocked_id) values (pg_temp.id('quin'), pg_temp.id('nora'));
select pg_temp.expect('bloquée par moi : rien', not exists (select 1 from public.account_streak(pg_temp.id('nora'))));
update public.users set streak_visible = false where id = pg_temp.id('quin');
select pg_temp.expect('masquée : rien, pour lui non plus', not exists (select 1 from public.account_streak(pg_temp.id('quin'))));

select pg_temp.as_member(null);
select pg_temp.expect('sans session, ma série se refuse', pg_temp.attempt('select public.my_streak()') = 'streak_needs_session');
select pg_temp.expect('et mon mois aussi', pg_temp.attempt('select public.my_streak_month(''2027-05-01'')') = 'streak_needs_session');

-- ─── 7. Le rappel du soir ────────────────────────────────────────────────

delete from public.streak_days; delete from public.streaks; delete from public.streak_pauses;
create function pg_temp.phone(p_user uuid, p_on boolean default true) returns void language sql as $$
  insert into public.push_tokens (user_id, token, platform, streak)
  values (p_user, 'ExponentPushToken[' || p_user || ']', 'ios', p_on);
$$;
create function pg_temp.told() returns text language sql as $$
  select coalesce(string_agg(x.nom || ' ' || t.streak, ', ' order by x.nom), '')
  from public.streak_reminders_take() t join pg_temp.p x on x.id = t.user_id;
$$;
insert into p select 'r_oui', pg_temp.member('ctl59_roui');
insert into p select 'r_non', pg_temp.member('ctl59_rnon');
insert into p select 'r_un', pg_temp.member('ctl59_run');
insert into p select 'r_fait', pg_temp.member('ctl59_rfait');
insert into p select 'r_att', pg_temp.member('ctl59_ratt', false);
insert into p select 'r_sans', pg_temp.member('ctl59_rsans');
insert into p select 'r_parti', pg_temp.member('ctl59_rparti');
select pg_temp.phone(pg_temp.id(n), n <> 'r_non') from unnest(array['r_oui', 'r_non', 'r_un', 'r_fait', 'r_att', 'r_parti']) n;
update public.push_tokens set revoked_at = now() where user_id = pg_temp.id('r_parti');
select pg_temp.play_days(pg_temp.id(n), '2027-06-01', '2027-06-03') from unnest(array['r_oui', 'r_non', 'r_fait', 'r_att', 'r_sans', 'r_parti']) n;
select pg_temp.play_days(pg_temp.id('r_un'), '2027-06-03', '2027-06-03');
select pg_temp.play_days(pg_temp.id('r_fait'), '2027-06-04', '2027-06-04');

select pg_temp.at('2027-06-04 18:59');
select pg_temp.expect('18 h 59 : personne', pg_temp.told() = '');
select pg_temp.at('2027-06-04 21:00');
select pg_temp.expect('21 h : trop tard', pg_temp.told() = '');
select pg_temp.at('2027-06-04 19:02');
insert into public.streak_pauses (first_day, last_day, reason) values ('2027-06-04', '2027-06-04', 'Contrôle');
select pg_temp.expect('journée protégée : personne', pg_temp.told() = '');
delete from public.streak_pauses;
select pg_temp.expect('19 h 02 : celui qui l''a accepté, a deux jours, et n''a rien fait. Lui seul.', t = 'r_oui 3', t) from pg_temp.told() t;
select pg_temp.expect('cinq minutes après : personne', pg_temp.told() = '');
select public.streak_reminders_release(array[pg_temp.id('r_oui')]);
select pg_temp.expect('l''envoi avait échoué : on recommence', pg_temp.told() = 'r_oui 3');
select pg_temp.at('2027-06-05 19:10');
select pg_temp.expect('le lendemain, sans avoir joué (un joker) : un deuxième', t = 'r_fait 4, r_oui 3', t) from pg_temp.told() t;
select pg_temp.at('2027-06-06 19:10');
insert into public.streak_pauses (first_day, last_day, reason) values ('2027-06-05', '2027-06-05', 'Contrôle');
select pg_temp.expect('deux restés sans effet : plus rien (R12)', t = 'r_fait 4', t) from pg_temp.told() t;
select pg_temp.play_days(pg_temp.id('r_oui'), '2027-06-06', '2027-06-06');
select pg_temp.at('2027-06-07 19:10');
select pg_temp.expect('revenu jouer : il repart', t = 'r_oui 4', t) from pg_temp.told() t;

select pg_temp.as_member(pg_temp.id('r_oui'));
select public.register_push_token('ExponentPushToken[' || pg_temp.id('r_oui') || ']', 'ios');
select pg_temp.expect('rouvrir l''app ne change pas le réglage', (select t.streak from public.push_tokens t where t.user_id = pg_temp.id('r_oui')));
select pg_temp.as_member(pg_temp.id('ana'));
select public.register_push_token('ExponentPushToken[' || pg_temp.id('r_oui') || ']', 'ios');
select pg_temp.expect('le téléphone change de compte : éteint', (select not t.streak from public.push_tokens t where t.user_id = pg_temp.id('ana')));
select public.register_push_token('ExponentPushToken[neuf59]', 'android');
select pg_temp.expect('un téléphone neuf : éteint', (select not t.streak from public.push_tokens t where t.token = 'ExponentPushToken[neuf59]'));
select pg_temp.expect('la sorte d''envoi est connue',
  pg_temp.attempt('update public.push_health set last_sent_kind = ''streak_reminder''') = 'passe');

-- ─── 8. Ce qui suit le compte ────────────────────────────────────────────

insert into p select 'vieux', pg_temp.member('ctl59_vieux', false);
insert into p select 'neuf', pg_temp.member('ctl59_neuf', false);
select pg_temp.play_days(pg_temp.id('vieux'), '2027-07-01', '2027-07-03');
select pg_temp.play_days(pg_temp.id('neuf'), '2027-07-03', '2027-07-05');
select pg_temp.keep(pg_temp.id('neuf'));
select pg_temp.mine(pg_temp.id('neuf'));
select public.carry_account_rows(pg_temp.id('vieux'), pg_temp.id('neuf'));
select pg_temp.expect('un compte récupéré réunit les jours des deux',
  m ->> 'streak' = '4' and m ->> 'first_day' = '2027-07-01'
  and not exists (select 1 from public.streak_days d where d.user_id = pg_temp.id('vieux'))
  and not exists (select 1 from public.streaks s where s.user_id = pg_temp.id('vieux')), m::text)
from pg_temp.mine(pg_temp.id('neuf')) m;
select pg_temp.expect('et sa capsule du 3e jour', pg_temp.boxes(pg_temp.id('neuf')) = '0');

-- Les deux gardés : la date la plus ancienne l'emporte.
insert into p select 'tim', pg_temp.member('ctl59_tim');
insert into p select 'ugo', pg_temp.member('ctl59_ugo');
select pg_temp.play_days(pg_temp.id('tim'), '2027-05-01', '2027-05-09');
select pg_temp.play_days(pg_temp.id('ugo'), '2027-05-10', '2027-05-10');
select public.carry_account_rows(pg_temp.id('tim'), pg_temp.id('ugo'));
select pg_temp.expect('deux comptes gardés : dix jours, et le succès du 7e',
  m ->> 'streak' = '10' and exists (select 1 from public.account_achievements a where a.user_id = pg_temp.id('ugo') and a.key = 'streak_seven'), m::text)
from pg_temp.mine(pg_temp.id('ugo')) m;
select pg_temp.at('2027-07-05 13:00');

select pg_temp.as_member(pg_temp.id('neuf'));
select pg_temp.expect('l''export rend ses jours',
  e ->> 'streak' = '4' and jsonb_array_length(e -> 'days') = 5 and e -> 'days' -> 0 = '{"day": "2027-07-01", "source": "quiz"}', e::text)
from (select public.my_quiz_export() -> 'streak' as e) x;
select pg_temp.expect('l''export garde les quiz', jsonb_array_length(public.my_quiz_export() -> 'runs') = 6);

delete from auth.users where id = pg_temp.id('neuf');
select pg_temp.expect('supprimer son compte efface tout',
  not exists (select 1 from public.streak_days d where d.user_id = pg_temp.id('neuf'))
  and not exists (select 1 from public.streaks d where d.user_id = pg_temp.id('neuf')));

select pg_temp.at('2027-06-07 20:00');
select pg_temp.expect('le récap compte les séries de trois jours',
  public.daily_recap_text(now(), public.daily_recap_figures(now())) like '%🍙 Séries de trois jours ou plus : **%',
  public.daily_recap_figures(now()) ->> 'streaks_running');
select pg_temp.expect('trois en cours, celle qui attend comprise', (select r.running from public.daily_recap_streak_counts() r) = 3,
  (select r.running::text from public.daily_recap_streak_counts() r));
select pg_temp.expect('et les capsules de la série dans le total',
  (f ->> 'capsules_streak')::int = (select count(*) from public.capsules c where c.origin = 'streak' and c.granted_at > now() - interval '24 hours')
    and (f ->> 'capsules_streak')::int > 0 and (f ->> 'capsules_given')::int = (f ->> 'capsules_week')::int + (f ->> 'capsules_achievement')::int
    + (f ->> 'capsules_edition')::int + (f ->> 'capsules_gift')::int + (f ->> 'capsules_streak')::int, f::text)
from public.daily_recap_figures(now()) f;
update public.app_config set streak_enabled = false where id = 1;
select pg_temp.expect('éteinte : le récap n''en parle pas', not public.daily_recap_figures(now()) ? 'streaks_running');
update public.app_config set streak_enabled = true where id = 1;

-- Une panne de la série ne casse aucun geste.
alter table public.streak_days add constraint panne check (day < '2000-01-01') not valid;
select pg_temp.at('2027-08-01 12:00');
update p set run = pg_temp.play(id) where nom = 'ana';
select pg_temp.expect('la série en panne, un quiz se finit quand même',
  (select r.finished_at is not null from public.quiz_runs r where r.id = (select run from p where nom = 'ana')));
select pg_temp.expect('et l''écran répond', pg_temp.mine(pg_temp.id('ana')) ->> 'open' = 'true');
alter table public.streak_days drop constraint panne;
select pg_temp.expect('réparée, la journée revient à la lecture', pg_temp.mine(pg_temp.id('ana')) ->> 'streak' = '1');

-- ─── 9. Le back-office et les droits ─────────────────────────────────────

select pg_temp.at('2027-06-07 20:00');
select pg_temp.expect('des totaux, et le rappel du soir',
  (o ->> 'players')::int >= 6 and (o ->> 'three')::int = 3 and (o ->> 'longest')::int = 4
  and o -> 'reminders' = '{"day": "2027-06-07", "sent": 1, "played": 0}' and (o ->> 'waiting')::int = 1, o::text)
from public.admin_streak_overview() o;
select pg_temp.play_days(pg_temp.id('r_oui'), '2027-06-07', '2027-06-07');
select pg_temp.expect('le rappel qui a fait jouer se voit', public.admin_streak_overview() -> 'reminders' ->> 'played' = '1');
select pg_temp.expect('aucun compte n''y est nommé', public.admin_streak_overview()::text !~ 'ctl59|[0-9a-f]{8}-[0-9a-f]{4}');

do $$
declare v_role text; v_table text; v_bad text := '';
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_table in array array['streak_days', 'streaks', 'streak_pauses'] loop
      if has_table_privilege(v_role, 'public.' || v_table, 'select, insert, update, delete, truncate') then
        v_bad := v_bad || v_role || ' ' || v_table || ', ';
      end if;
    end loop;
  end loop;
  perform pg_temp.expect('les trois tables sont fermées à tous', v_bad = '', v_bad);
end $$;

select pg_temp.expect('chaque porte n''ouvre qu''à qui de droit', bad is null, bad)
from (
  select string_agg(x.nom || ' ' || x.role, ', ') as bad
  from (
    select p.proname as nom, r.role,
           has_function_privilege(r.role, p.oid, 'execute') as ouvert,
           case
             when p.proname in ('my_streak', 'my_streak_month', 'my_capsules') then r.role = 'authenticated'
             when p.proname = 'account_streak' then r.role in ('anon', 'authenticated')
             when p.proname in ('streak_reminders_take', 'streak_reminders_release', 'admin_streak_overview', 'admin_protect_day')
               then r.role = 'service_role'
             else false
           end as attendu
    from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) as r(role)
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like '%streak%' and p.proname <> 'admin_member_streaks' or p.proname in ('my_capsules', 'admin_protect_day', 'daily_recap_capsule_counts'))
  ) x where x.ouvert <> x.attendu
) y;
select pg_temp.expect('toutes ont un chemin vide',
  not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like '%streak%'
              and coalesce(array_to_string(p.proconfig, ','), '') <> 'search_path=""'));

set local role authenticated;
select pg_temp.expect('un membre ne lit pas les jours', pg_temp.attempt('select 1 from public.streak_days') like 'permission denied%');
select pg_temp.expect('ni ne s''en donne', pg_temp.attempt('insert into public.streak_days (user_id, day, source) values (gen_random_uuid(), now(), ''quiz'')') like 'permission denied%');
reset role;

do $$
declare v_ok int; v_ko int;
begin
  select count(*) filter (where ok), count(*) filter (where not ok) into v_ok, v_ko from pg_temp.tally;
  raise warning '% contrôles tenus, % manqué(s)', v_ok, v_ko;
end $$;

rollback;
