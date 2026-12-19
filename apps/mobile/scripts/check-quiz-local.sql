-- Contrôles « les quiz », chantier 58, et leurs étapes, chantier 65.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui et peut se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-quiz-local.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Pour la production, en lecture
-- seule : `check-quiz.sql`.
--
-- Les questions d'essai sont inventées : le dépôt est public (57-D18). Celles
-- de la base locale sont mises de côté le temps du contrôle.
--
-- Ce que ces contrôles gardent, §3, §5 et §9 de la spécification :
--
--   1. le quiz du jour : un par rayon et un d'un angle, du doux à l'épicé,
--      jamais de jour vide, rien qui se répète trop tôt (D7, D8) ;
--   2. les thèmes : leurs étapes, l'ordre, les mêmes questions pour tous ; puis
--      construire une étape, la dater, la réparer, y piocher (65-D1 à D16) ;
--   3. jouer : la bonne réponse ne sort qu'après avoir répondu, une réponse ne
--      compte qu'une fois, on reprend où on en était (D9, D12, D13, D16) ;
--   4. une question corrigée ou retirée pendant une partie (D10) ;
--   5. minuit (D9, R22) ;
--   6. signaler (D14) ;
--   7. ce qui suit le compte : l'onglet, l'export, la suppression, un compte
--      récupéré, la fréquentation, le récap Discord (§5.4, §7) ;
--   8. le back-office (§6) ;
--   9. les droits ;
--  10. le cosplay reste dans son thème (retour d'un joueur, 18/12/2026).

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

-- Ce que répond une instruction : 'passe', ou l'erreur. Une contrainte rend
-- son nom.
create function pg_temp.attempt(p_sql text) returns text language plpgsql as $$
declare
  v_constraint text;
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

-- Un compte sans pseudo, et un compte avec le sien.
create function pg_temp.account() returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, is_anonymous, created_at, updated_at)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true, now(), now());
  return v_id;
end $$;

create function pg_temp.member(p_pseudo text) returns uuid language plpgsql as $$
declare v_id uuid := pg_temp.account();
begin
  insert into public.users (id, pseudo, terms_accepted_at) values (v_id, p_pseudo, now());
  return v_id;
end $$;

-- N questions prêtes et inventées. La bonne réponse commence par « Juste » :
-- la chercher dans ce que reçoit l'app suffit à voir une fuite.
create function pg_temp.seed(p_tags text[], p_level int, p_count int) returns uuid[] language plpgsql as $$
declare
  v_id  uuid;
  v_ids uuid[] := '{}';
  v_key text;
begin
  for i in 1..p_count loop
    v_key := left(md5(random()::text), 10);
    insert into public.quiz_questions (prompt, good, wrong, note, level, sources, checked_at, status)
    values ('Question d''essai ' || v_key || ' ?', 'Juste ' || v_key,
            array['A ' || v_key, 'B ' || v_key, 'C ' || v_key], 'Le mot de la fin ' || v_key || '.',
            p_level, array['https://exemple.test/a'], now(), 'ready')
    returning id into v_id;
    insert into public.quiz_question_tags (question_id, tag_key) select v_id, t from unnest(p_tags) t;
    v_ids := v_ids || v_id;
  end loop;
  return v_ids;
end $$;

create function pg_temp.retire(p_ids uuid[]) returns void language sql as $$
  update public.quiz_questions set status = 'discarded', reviewed_at = null, reviewed_by = null
  where id = any (p_ids) and status <> 'discarded';
$$;

create function pg_temp.good(p_question uuid) returns text language sql as $$
  select q.good from public.quiz_questions q where q.id = p_question;
$$;
create function pg_temp.bad(p_question uuid) returns text language sql as $$
  select q.wrong[1] from public.quiz_questions q where q.id = p_question;
$$;

create function pg_temp.start(p_kind text, p_theme text default null, p_level int default null, p_step int default null)
returns jsonb language sql as $$
  select public.quiz_start(p_kind, p_theme, p_level, p_step);
$$;

create function pg_temp.ids(p_run jsonb) returns uuid[] language sql as $$
  select array(select (q ->> 'id')::uuid from jsonb_array_elements(p_run -> 'questions') q);
$$;

create function pg_temp.answer(p_run jsonb, p_question uuid, p_right boolean) returns jsonb language sql as $$
  select public.quiz_answer((p_run ->> 'id')::uuid, p_question,
    case when p_right then pg_temp.good(p_question) else pg_temp.bad(p_question) end);
$$;

-- Joue une partie jusqu'au bout, en ratant les `p_misses` premières au premier
-- coup. Rend la dernière réponse de la base.
create function pg_temp.play(p_run jsonb, p_misses int default 0) returns jsonb language plpgsql as $$
declare
  v_last jsonb;
  v_ids  uuid[] := pg_temp.ids(p_run);
  v_id   uuid;
begin
  for i in 1..cardinality(v_ids) loop
    v_last := pg_temp.answer(p_run, v_ids[i], i > p_misses);
  end loop;
  for v_id in select (x)::uuid from jsonb_array_elements_text(v_last -> 'again') x loop
    v_last := pg_temp.answer(p_run, v_id, true);
  end loop;
  return v_last;
end $$;

-- La base locale peut avoir ses questions, ses parties et ses jours.
select pg_temp.retire(array(select id from public.quiz_questions)) \g /dev/null
delete from public.quiz_days;
delete from public.quiz_runs;
delete from public.quiz_steps;
update public.quiz_themes set opens_at = null;
update public.app_config set quiz_enabled = false where id = 1;

-- Un item du catalogue, pour relier deux questions à la même œuvre.
create function pg_temp.item(p_title text) returns uuid language sql as $$
  insert into public.items (title, type_id, external_source, status)
  select p_title, t.id, 'admin', 'validated' from public.item_types t order by t.id limit 1
  returning id;
$$;

-- La réserve d'essai, puis ses étapes. Cinéma : onze étapes douces, trois
-- relevées, aucune épicée, faute de huit questions. Les autres rayons : deux
-- étapes douces, deux relevées, une épicée, et quelques questions libres.
select pg_temp.seed(array['cinema'], 1, 94), pg_temp.seed(array['cinema'], 2, 26), pg_temp.seed(array['cinema'], 3, 7),
       pg_temp.seed(array['cinema', 'emojis'], 1, 24), pg_temp.seed(array['musique', 'annees_80_90'], 1, 40),
       pg_temp.seed(array['series_tele', 'frissons'], 1, 24), pg_temp.seed(array['manga_anime', 'voix_francaises'], 2, 16) \g /dev/null
select pg_temp.seed(array[k], 1, 20), pg_temp.seed(array[k], 2, 20), pg_temp.seed(array[k], 3, 8)
from unnest(array['jeux_video', 'series_tele', 'manga_anime', 'musique', 'livres_bd', 'internet']) k \g /dev/null

select pg_temp.at('2027-03-10 12:00') \g /dev/null

-- Les étapes par les vraies portes du back-office : créer, compléter, sortir.
create function pg_temp.rev(p_step uuid) returns int language sql as $$
  select s.revision from public.quiz_steps s where s.id = p_step;
$$;
create function pg_temp.step_ids(p_step uuid) returns uuid[] language sql as $$
  select s.question_ids from public.quiz_steps s where s.id = p_step;
$$;
create function pg_temp.step(p_theme text, p_level int) returns uuid language plpgsql as $$
declare v_id uuid := (public.admin_quiz_step_create(p_theme, p_level, gen_random_uuid()) ->> 'id')::uuid;
begin
  perform public.admin_quiz_step_fill(v_id, 1, gen_random_uuid());
  return v_id;
end $$;
-- 'passe', ou le refus.
create function pg_temp.release(p_step uuid, p_when text, p_at text default null) returns text language sql as $$
  select pg_temp.attempt(format('select public.admin_quiz_step_release(%L, %s, %L, %L, %L)', p_step, pg_temp.rev(p_step),
    p_when, p_at::timestamp at time zone 'Europe/Paris', gen_random_uuid()));
$$;
create function pg_temp.put(p_step uuid, p_ids uuid[]) returns jsonb language sql as $$
  select public.admin_quiz_step_questions(p_step, pg_temp.rev(p_step), p_ids, gen_random_uuid());
$$;
create function pg_temp.put_error(p_step uuid, p_ids uuid[]) returns text language sql as $$
  select pg_temp.attempt(format('select pg_temp.put(%L, %L)', p_step, p_ids));
$$;
-- Les étapes d'un niveau dans l'ordre de leur numéro.
create function pg_temp.numbers(p_theme text, p_level int) returns uuid[] language sql as $$
  select array_agg(s.id order by s.step) from public.quiz_steps_ranked() s
  where s.theme = p_theme and s.level = p_level and s.step is not null;
$$;
-- Un thème tel que l'app le reçoit ; vide s'il n'y est pas.
create function pg_temp.theme(p_key text) returns jsonb language sql as $$
  select t from jsonb_array_elements(public.quiz_home() -> 'themes') t where t ->> 'key' = p_key;
$$;

select pg_temp.release(pg_temp.step(x.theme, x.level), 'now')
from (values ('emojis', 1, 3), ('cinema', 1, 11), ('cinema', 2, 3)) as x(theme, level, n), generate_series(1, x.n) \g /dev/null
select pg_temp.release(pg_temp.step(k, l), 'now')
from unnest(array['jeux_video', 'series_tele', 'manga_anime', 'musique', 'livres_bd', 'internet']) k,
     unnest(array[1, 1, 2, 2, 3]) l \g /dev/null
select public.admin_quiz_theme_open(t.tag_key, 'now', null) from public.quiz_themes t where t.position <= 8 \g /dev/null

-- ─── 1. Le quiz du jour ──────────────────────────────────────────────────

do $$
declare
  v_today date := public.quiz_today();
  v_ids   uuid[];
  v_bad   text := '';
  v_days  int := 0;
  v_hard  text[] := '{}';
  v_angle text;
  v_n     int;
  v_item  uuid;
  v_a     uuid[];
begin
  perform pg_temp.expect('l''horloge du contrôle : le 10 mars 2027', v_today = date '2027-03-10', v_today::text);

  for j in 0..29 loop
    v_ids := public.quiz_day_ready(v_today + j);
    continue when v_ids is null;
    v_days := v_days + 1;
    v_angle := (array['emojis', 'annees_80_90', 'frissons'])[1 + (v_today + j - date '2020-01-01') % 3];
    if not public.quiz_ids_ok(v_ids) or cardinality(v_ids) <> 8 then
      v_bad := v_bad || format('%s pas huit ; ', v_today + j);
    end if;
    if (select array_agg(q.level::int order by x.o) from unnest(v_ids) with ordinality x(id, o)
        join public.quiz_questions q using (id)) <> array[1,1,1,1,2,2,2,3] then
      v_bad := v_bad || format('%s niveaux ; ', v_today + j);
    end if;
    if (select count(distinct s) from unnest(public.quiz_shelves(v_ids)) s) <> 7 then
      v_bad := v_bad || format('%s rayons ; ', v_today + j);
    end if;
    if not exists (select 1 from public.quiz_question_tags t where t.question_id = any (v_ids) and t.tag_key = v_angle) then
      v_bad := v_bad || format('%s angle ; ', v_today + j);
    end if;
    if j < 7 then
      v_hard := v_hard || (public.quiz_shelves(v_ids))[8];
    end if;
  end loop;
  perform pg_temp.expect('trente jours, trente quiz', v_days = 30, v_days::text);
  perform pg_temp.expect('quatre douces, trois relevées, une épicée, sept rayons et un angle, chaque jour', v_bad = '', v_bad);
  perform pg_temp.expect('l''épicée vient d''un autre rayon chaque jour de la semaine',
    (select count(distinct h) from unnest(v_hard) h) = 7, v_hard::text);
  select count(*) into v_n from (
    select x.id from public.quiz_days d, unnest(d.question_ids) x(id) group by x.id having count(*) > 1) z;
  perform pg_temp.expect('aucune question ne sort deux fois en trente jours', v_n = 0, v_n::text);

  select d.question_ids into v_ids from public.quiz_days d where d.day = v_today;
  perform pg_temp.expect('le quiz d''un jour ne change pas quand on le redemande', public.quiz_day_ready(v_today) = v_ids);
  perform pg_temp.expect('la tâche de la base prépare sept jours', public.quiz_days_prepare() = 7);

  -- Une étiquette à deux questions : la question sortie hier ne revient pas
  -- tant qu'il y en a une autre, et revient s'il n'y a plus qu'elle.
  v_a := pg_temp.seed(array['resume'], 1, 2);
  insert into public.quiz_days (day, question_ids)
  select date '2028-01-01', array_agg(id) from (select id from unnest(v_a[1:1]) id
    union all (select q.id from public.quiz_questions q where q.status = 'discarded' limit 7)) z;
  perform pg_temp.expect('moins de soixante jours après : l''autre question passe devant',
    public.quiz_pick('resume', 1, '2028-02-20', '{}') = v_a[2]);
  update public.quiz_questions set level = 2 where id = v_a[2];
  perform pg_temp.expect('quitte à changer de niveau', public.quiz_pick('resume', 1, '2028-02-20', '{}') = v_a[2]);
  perform pg_temp.expect('soixante jours après : elle revient', public.quiz_pick('resume', 1, '2028-03-01', '{}') = v_a[1]);
  perform pg_temp.expect('plus que celle-là : un autre rayon avant de la répéter, jamais de trou',
    (select q.status = 'ready' from public.quiz_questions q
     where q.id = public.quiz_pick('resume', 1, '2028-02-20', v_a[2:2])));
  perform pg_temp.retire(v_a);

  -- Deux questions sur la même œuvre, ou avec la même réponse.
  v_a := pg_temp.seed(array['resume'], 1, 3);
  v_item := pg_temp.item('Contrôle 58');
  insert into public.quiz_question_items (question_id, item_id) values (v_a[1], v_item), (v_a[2], v_item);
  perform pg_temp.expect('jamais deux questions sur la même œuvre',
    (select bool_and(public.quiz_pick('resume', 1, '2028-06-01', v_a[1:1]) = v_a[3]) from generate_series(1, 20)));
  update public.quiz_questions set good = upper(pg_temp.good(v_a[1])) where id = v_a[3];
  delete from public.quiz_question_items where question_id = v_a[2];
  perform pg_temp.expect('ni deux fois la même réponse, majuscules comprises',
    (select bool_and(public.quiz_pick('resume', 1, '2028-06-01', v_a[1:1]) = v_a[2]) from generate_series(1, 20)));
  perform pg_temp.retire(v_a);

  -- Le rayon montré, quand une question en a plusieurs.
  v_a := pg_temp.seed(array['cinema', 'livres_bd'], 1, 1) || pg_temp.seed(array['cinema', 'series_tele'], 1, 2);
  perform pg_temp.expect('trois questions de cinéma et d''autre chose : trois rayons différents',
    (select count(distinct x) = 3 from unnest(public.quiz_shelves(v_a)) x), public.quiz_shelves(v_a)::text);
  v_a := v_a || pg_temp.seed(array['cinema'], 1, 1);
  perform pg_temp.expect('une question d''un seul rayon garde le sien',
    public.quiz_shelves(v_a[1:1] || v_a[4]) = array['livres_bd', 'cinema']);
  perform pg_temp.retire(v_a);
  perform pg_temp.expect('une partie : une à huit questions, toutes différentes',
    public.quiz_ids_ok(v_ids[1:8]) and public.quiz_ids_ok(v_ids[1:1]) and not public.quiz_ids_ok('{}')
    and not public.quiz_ids_ok(null) and not public.quiz_ids_ok(v_ids[1:8] || gen_random_uuid())
    and not public.quiz_ids_ok(v_ids[1:2] || v_ids[1]));

  -- Réserve trop petite : aucun quiz, et rien d'écrit.
  begin
    perform pg_temp.retire(array(select id from public.quiz_questions where status = 'ready' offset 7));
    v_ids := public.quiz_day_ready('2029-01-01');
    v_n := (select count(*) from public.quiz_days where day = '2029-01-01');
    raise exception 'retour';
  exception when others then
    if sqlerrm <> 'retour' then raise; end if;
  end;
  perform pg_temp.expect('sept questions prêtes : pas de quiz, et pas d''erreur', v_ids is null and v_n = 0);

  -- Juste assez : un quiz quand même, quitte à oublier niveaux et rayons.
  begin
    perform pg_temp.retire(array(select id from public.quiz_questions where status = 'ready' offset 8));
    v_ids := public.quiz_day_ready('2029-01-01');
    raise exception 'retour';
  exception when others then
    if sqlerrm <> 'retour' then raise; end if;
  end;
  perform pg_temp.expect('huit questions prêtes, quelles qu''elles soient : un quiz', cardinality(v_ids) = 8);
end $$;

-- ─── 2. Les thèmes et leurs étapes ───────────────────────────────────────

do $$
declare
  v_ana  uuid := pg_temp.member('c58.ana');
  v_bob  uuid := pg_temp.member('c58.bob');
  v      jsonb;
  v_run  jsonb;
  v_one  uuid[];
  v_two  uuid[];
  v_x    text;
begin
  -- Éteint.
  perform pg_temp.as_member(v_ana);
  perform pg_temp.expect('éteint : l''onglet le sait, et rien d''autre', public.quiz_home() = '{"open": false}');
  perform pg_temp.expect('éteint : on ne commence rien', pg_temp.start('daily') ->> 'error' = 'quiz_closed');
  update public.app_config set quiz_enabled = true where id = 1;

  v := public.quiz_home();
  perform pg_temp.expect('huit thèmes ouverts, dans l''ordre de l''équipe',
    (select array_agg(t ->> 'key' order by o) from jsonb_array_elements(v -> 'themes') with ordinality x(t, o))
      = array['cinema', 'series_tele', 'jeux_video', 'manga_anime', 'musique', 'livres_bd', 'internet', 'emojis'],
    (v -> 'themes')::text);
  perform pg_temp.expect('un niveau sans étape ne se montre pas',
    (select array_agg((l ->> 'level')::int) from jsonb_array_elements(v -> 'themes' -> 0 -> 'levels') l) = array[1, 2]);
  perform pg_temp.expect('cinéma : onze étapes douces, sans plafond, et trois relevées',
    (select array_agg((l ->> 'steps')::int) from jsonb_array_elements(v -> 'themes' -> 0 -> 'levels') l) = array[11, 3]);
  perform pg_temp.expect('aucun thème programmé : pas de prochain', v -> 'next' = 'null');
  perform pg_temp.expect('le quiz du jour, pas encore commencé',
    v -> 'daily' @> '{"day": "2027-03-10", "answered": 0, "total": 8, "finished": false, "run": null}', (v -> 'daily')::text);

  -- L'ordre des étapes.
  perform pg_temp.expect('l''étape 2 avant la 1 : fermée', pg_temp.start('theme', 'cinema', 1, 2) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.expect('un niveau sans étape : fermé', pg_temp.start('theme', 'cinema', 3, 1) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.expect('l''étape 0, aucune étape, aucun niveau : fermés',
    pg_temp.start('theme', 'cinema', 1, 0) ->> 'error' = 'quiz_step_locked'
    and pg_temp.start('theme', 'cinema', 1) ->> 'error' = 'quiz_step_locked'
    and pg_temp.start('theme', 'cinema') ->> 'error' = 'quiz_step_locked');
  perform pg_temp.expect('un thème fermé, ou inventé : fermés',
    pg_temp.start('theme', 'annees_80_90', 1, 1) ->> 'error' = 'quiz_theme_closed'
    and pg_temp.start('theme', 'inconnu', 1, 1) ->> 'error' = 'quiz_theme_closed'
    and pg_temp.start('theme') ->> 'error' = 'quiz_theme_closed');
  v_x := pg_temp.attempt('select public.quiz_start(''autre'')');
  perform pg_temp.expect('un genre de partie inventé : refusé', v_x = 'quiz_kind_unknown', v_x);

  -- Une étape, puis la suivante.
  v_run := pg_temp.start('theme', 'cinema', 1, 1) -> 'run';
  v_one := pg_temp.ids(v_run);
  perform pg_temp.expect('une étape : les huit questions de l''équipe, dans l''ordre de l''équipe',
    v_one = (select s.question_ids from public.quiz_steps_ranked() s where s.theme = 'cinema' and s.level = 1 and s.step = 1)
    and cardinality(v_one) = 8);
  perform pg_temp.as_member(v_bob);
  perform pg_temp.expect('les mêmes pour un autre membre', pg_temp.ids(pg_temp.start('theme', 'cinema', 1, 1) -> 'run') = v_one);
  perform pg_temp.as_member(v_ana);
  perform pg_temp.expect('l''étape 2 reste fermée tant que la 1 n''est pas finie',
    pg_temp.start('theme', 'cinema', 1, 2) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.play(v_run);
  v_two := pg_temp.ids(pg_temp.start('theme', 'cinema', 1, 2) -> 'run');
  perform pg_temp.expect('finir l''étape 1 ouvre la 2, avec d''autres questions', cardinality(v_two) = 8 and not v_two && v_one);
  perform pg_temp.expect('mais pas la 3', pg_temp.start('theme', 'cinema', 1, 3) ->> 'error' = 'quiz_step_locked');
  v := pg_temp.start('theme', 'cinema', 1, 1) -> 'run';
  perform pg_temp.expect('rejouer l''étape 1 : une partie neuve, les mêmes questions',
    pg_temp.ids(v) = v_one and v ->> 'id' <> v_run ->> 'id' and v ->> 'finished' = 'false');
end $$;

-- ─── 2 bis. Construire une étape, la dater, la jouer (chantier 65) ───────

do $$
declare
  v_by   uuid := gen_random_uuid();
  v_ana  uuid := pg_temp.account();
  v_bob  uuid := pg_temp.account();
  v_pool uuid[];
  v_off  uuid;
  v      jsonb;
  v_a    uuid;
  v_b    uuid;
  v_c    uuid;
  v_d    uuid;
  v_e    uuid;
  v_ids  uuid[];
  v_new  uuid[];
  v_was  uuid[];
  v_run  jsonb;
  v_x    text;
  v_n    int;
  v_rev  int;
begin
  -- Cosplay, fermé : quarante-huit questions à lui, aucune étape.
  v_pool := pg_temp.seed(array['cosplay'], 1, 48);
  v_off := (pg_temp.seed(array['qui_a_dit'], 1, 1))[1];

  v := public.admin_quiz_step_create('cosplay', 1, v_by);
  v_a := (v ->> 'id')::uuid;
  perform pg_temp.expect('une étape neuve : un brouillon vide, sans numéro',
    v @> '{"state": "draft", "step": null, "name": null, "questions": [], "released_at": null, "played": false}', v::text);
  v_x := pg_temp.attempt('select public.admin_quiz_step_create(''inconnu'', 1, gen_random_uuid())')
    || ',' || pg_temp.attempt('select public.admin_quiz_step_create(''cosplay'', 1, null)')
    || ',' || pg_temp.attempt('select public.admin_quiz_step_create(''cosplay'', 4, gen_random_uuid())');
  perform pg_temp.expect('ni thème inventé, ni étape sans auteur, ni quatrième piment',
    v_x = 'quiz_theme_unknown,quiz_step_needs_author,quiz_steps_level_check', v_x);
  v_x := pg_temp.release(v_a, 'now');
  perform pg_temp.expect('vide, elle ne sort pas', v_x = 'quiz_step_needs_eight', v_x);

  v := public.admin_quiz_step_fill(v_a, pg_temp.rev(v_a), v_by);
  v_ids := pg_temp.step_ids(v_a);
  perform pg_temp.expect('compléter : huit questions prêtes du thème et du niveau, toutes différentes',
    (v ->> 'filled')::int = 8 and cardinality(v_ids) = 8 and public.quiz_ids_ok(v_ids) and v_ids <@ v_pool, v::text);
  perform pg_temp.expect('complète, il n''y a plus rien à ajouter',
    (public.admin_quiz_step_fill(v_a, pg_temp.rev(v_a), v_by) ->> 'filled')::int = 0 and pg_temp.step_ids(v_a) = v_ids);

  -- Le nom.
  perform public.admin_quiz_step_name(v_a, pg_temp.rev(v_a), '  Les capes  ', v_by);
  perform pg_temp.expect('un nom, sans les espaces autour', (public.admin_quiz_step(v_a) ->> 'name') = 'Les capes');
  v_x := pg_temp.attempt(format('select public.admin_quiz_step_name(%L, %s, %L, %L)', v_a, pg_temp.rev(v_a), repeat('x', 41), v_by));
  perform pg_temp.expect('quarante signes au plus', v_x = 'quiz_step_name', v_x);
  perform public.admin_quiz_step_name(v_a, pg_temp.rev(v_a), ' ', v_by);
  perform pg_temp.expect('effacé, l''étape redevient sans nom', public.admin_quiz_step(v_a) -> 'name' = 'null');

  -- Deux personnes en même temps.
  v_rev := pg_temp.rev(v_a);
  perform public.admin_quiz_step_name(v_a, v_rev, 'Les masques', v_by);
  select string_agg(pg_temp.attempt(s), ',') into v_x from unnest(array[
    format('select public.admin_quiz_step_name(%L, %s, ''x'', %L)', v_a, v_rev, v_by),
    format('select public.admin_quiz_step_fill(%L, %s, %L)', v_a, v_rev, v_by),
    format('select public.admin_quiz_step_questions(%L, %s, %L, %L)', v_a, v_rev, v_ids, v_by),
    format('select public.admin_quiz_step_release(%L, %s, ''now'', null, %L)', v_a, v_rev, v_by),
    format('select public.admin_quiz_step_delete(%L, %s, %L)', v_a, v_rev, v_by)]) s;
  perform pg_temp.expect('écrire par-dessus ce qu''on n''a pas vu : refusé partout',
    v_x = 'quiz_step_changed,quiz_step_changed,quiz_step_changed,quiz_step_changed,quiz_step_changed', v_x);
  v_x := pg_temp.attempt(format('select public.admin_quiz_step_name(%L, %s, ''x'', null)', v_a, pg_temp.rev(v_a)))
    || ',' || pg_temp.attempt(format('select public.admin_quiz_step_name(%L, 1, ''x'', %L)', gen_random_uuid(), v_by));
  perform pg_temp.expect('ni sans auteur, ni une étape inventée', v_x = 'quiz_step_needs_author,quiz_step_unknown', v_x);

  -- Ses questions.
  v_new := array(select x.id from unnest(v_ids) with ordinality x(id, o) order by o desc);
  perform pg_temp.put(v_a, v_new);
  perform pg_temp.expect('l''ordre est celui qu''on lui donne', pg_temp.step_ids(v_a) = v_new);
  perform pg_temp.put(v_a, v_new[1:3]);
  perform pg_temp.expect('un brouillon peut avoir des places vides', pg_temp.step_ids(v_a) = v_new[1:3]);
  perform pg_temp.expect('trois questions ne sortent pas', pg_temp.release(v_a, 'now') = 'quiz_step_needs_eight');
  v_x := pg_temp.put_error(v_a, v_new[1:3] || v_new[1]) || ',' || pg_temp.put_error(v_a, v_new[1:3] || v_off);
  perform pg_temp.expect('ni deux fois la même, ni une question d''un autre thème',
    v_x = 'quiz_step_questions_bad,quiz_step_question_off', v_x);
  v_was := array(select x from unnest(v_pool) x where x <> all (v_new) limit 1);
  perform pg_temp.retire(v_was);
  v_x := pg_temp.put_error(v_a, v_new[1:3] || v_was);
  perform pg_temp.expect('ni une question écartée', v_x = 'quiz_step_question_off', v_x);
  perform pg_temp.put(v_a, v_new);

  -- La date et l'ordre : b, créée après a, sort avant elle.
  v_b := pg_temp.step('cosplay', 1);
  v_c := pg_temp.step('cosplay', 1);
  perform pg_temp.expect('remplies l''une après l''autre : jamais deux fois la même question',
    (select count(distinct q) = 24 from public.quiz_steps s, unnest(s.question_ids) q where s.theme = 'cosplay'));
  v_x := pg_temp.release(v_a, 'date', '2027-03-10 11:59') || ',' || pg_temp.release(v_a, 'date')
    || ',' || pg_temp.release(v_a, 'bientot');
  perform pg_temp.expect('ni dans le passé, ni sans date, ni un mot inventé',
    v_x = 'quiz_step_past,quiz_step_past,quiz_step_when_unknown', v_x);
  perform pg_temp.release(v_a, 'date', '2027-04-08 18:00');
  perform pg_temp.release(v_b, 'date', '2027-03-25 18:00');
  perform pg_temp.release(v_c, 'date', '2027-04-08 18:00');
  perform pg_temp.expect('le numéro suit la date, puis l''ordre de création',
    pg_temp.numbers('cosplay', 1) = array[v_b, v_a, v_c]);
  perform pg_temp.expect('thème fermé : l''étape n''a pas encore de date pour l''app',
    public.admin_quiz_step(v_b) @> '{"state": "planned", "at": null, "step": 1}', public.admin_quiz_step(v_b)::text);
  perform pg_temp.expect('datée, elle garde ses huit questions',
    pg_temp.put_error(v_a, (pg_temp.step_ids(v_a))[1:7]) = 'quiz_step_needs_eight');

  -- Le thème.
  v_x := pg_temp.attempt('select public.admin_quiz_theme_open(''cosplay'', ''now'', null)')
    || ',' || pg_temp.attempt('select public.admin_quiz_theme_open(''cosplay'', ''date'', ''2027-04-08 17:59 Europe/Paris'')')
    || ',' || pg_temp.attempt('select public.admin_quiz_theme_open(''cosplay'', ''date'', ''2027-03-10 11:59 Europe/Paris'')')
    || ',' || pg_temp.attempt('select public.admin_quiz_theme_open(''cosplay'', ''demain'', null)')
    || ',' || pg_temp.attempt('select public.admin_quiz_theme_open(''inconnu'', ''closed'', null)');
  perform pg_temp.expect('un thème s''ouvre avec trois étapes sorties ce jour-là, jamais dans le passé',
    v_x = 'quiz_theme_too_short,quiz_theme_too_short,quiz_theme_past,quiz_theme_when_unknown,quiz_theme_unknown', v_x);
  perform pg_temp.release(v_c, 'date', '2027-04-15 18:00');
  v_x := pg_temp.attempt('select public.admin_quiz_theme_open(''cosplay'', ''date'', ''2027-04-08 18:00 Europe/Paris'')');
  perform pg_temp.expect('deux ne suffisent pas', v_x = 'quiz_theme_too_short', v_x);
  perform pg_temp.release(v_c, 'date', '2027-04-08 18:00');
  perform public.admin_quiz_theme_open('cosplay', 'date', '2027-04-08 18:00 Europe/Paris');
  perform pg_temp.as_member(v_ana);
  v := public.quiz_home();
  perform pg_temp.expect('programmé : l''app annonce le thème et son jour, sans l''ouvrir',
    v -> 'next' @> '{"key": "cosplay", "day": "2027-04-08"}' and not v -> 'themes' @> '[{"key": "cosplay"}]', (v -> 'next')::text);
  perform pg_temp.expect('et n''y laisse pas jouer', pg_temp.start('theme', 'cosplay', 1, 1) ->> 'error' = 'quiz_theme_closed');
  -- « Résumé », rangé après lui, ouvre avant.
  update public.quiz_themes set opens_at = '2027-04-01 18:00 Europe/Paris' where tag_key = 'resume';
  insert into public.quiz_steps (theme, level, question_ids, released_at, changed_by)
  values ('resume', 1, pg_temp.step_ids(v_a), '2027-04-02 18:00 Europe/Paris', v_by) returning id into v_e;
  perform pg_temp.expect('un thème sans étape sortie à son ouverture ne s''annonce pas', public.quiz_home() -> 'next' ->> 'key' = 'cosplay');
  update public.quiz_steps set released_at = '2027-04-01 18:00 Europe/Paris' where id = v_e;
  perform pg_temp.expect('de deux thèmes programmés, l''app annonce le premier à ouvrir', public.quiz_home() -> 'next' ->> 'key' = 'resume');
  delete from public.quiz_steps where id = v_e;
  update public.quiz_themes set opens_at = null where tag_key = 'resume';
  v := public.admin_quiz_board();
  perform pg_temp.expect('ce qui arrive : le thème, avec ses trois étapes',
    (select count(*) = 1 and bool_and(r @> '{"at": "2027-04-08T16:00:00+00:00", "id": null, "steps": 3}')
     from jsonb_array_elements(v -> 'releases') r where r -> 'theme' ->> 'key' = 'cosplay'), (v -> 'releases')::text);
  perform pg_temp.expect('et dans la liste, trois programmées, aucune en ligne',
    v -> 'themes' @> '[{"key": "cosplay", "open": false, "online": 0, "planned": 3, "drafts": 0, "missing": 0}]');

  -- Tout décaler : 18 h reste 18 h, de l'heure d'hiver à l'heure d'été.
  v_x := pg_temp.attempt(format('select public.admin_quiz_releases_shift(-3, %L)', v_by))
    || ',' || pg_temp.attempt(format('select public.admin_quiz_releases_shift(0, %L)', v_by))
    || ',' || pg_temp.attempt('select public.admin_quiz_releases_shift(1, null)');
  perform pg_temp.expect('décaler dans le passé, de rien, ou sans auteur : refusé',
    v_x = 'quiz_step_past,quiz_shift_bad,quiz_step_needs_author', v_x);
  v_n := public.admin_quiz_releases_shift(1, v_by);
  perform pg_temp.expect('tout décaler d''une semaine : les trois étapes et le thème, toujours à 18 h',
    v_n = 4
    and (select array_agg(s.released_at at time zone 'Europe/Paris' order by s.released_at, s.created_at)
         from public.quiz_steps s where s.theme = 'cosplay')
        = array['2027-04-01 18:00', '2027-04-15 18:00', '2027-04-15 18:00']::timestamp[]
    and (select t.opens_at at time zone 'Europe/Paris' from public.quiz_themes t where t.tag_key = 'cosplay') = '2027-04-15 18:00',
    v_n::text);
  perform pg_temp.expect('celles qui sont en ligne n''ont pas bougé',
    not exists (select 1 from public.quiz_steps s where s.theme = 'cinema' and s.released_at <> public.quiz_now()));
  perform public.admin_quiz_releases_shift(-1, v_by);
  perform pg_temp.at('2027-03-26 12:00');
  perform pg_temp.expect('une étape sortie avant son thème attend le jour du thème',
    public.admin_quiz_step(v_b) @> '{"state": "planned", "at": "2027-04-08T16:00:00+00:00"}', public.admin_quiz_step(v_b)::text);

  -- Le jour venu.
  perform public.admin_quiz_step_name(v_b, pg_temp.rev(v_b), 'Les perruques', v_by);
  perform pg_temp.at('2027-04-08 17:59');
  perform pg_temp.expect('une minute avant : fermé', pg_temp.start('theme', 'cosplay', 1, 1) ->> 'error' = 'quiz_theme_closed');
  perform pg_temp.at('2027-04-08 18:00');
  v := pg_temp.theme('cosplay');
  perform pg_temp.expect('à l''heure dite, il s''ouvre avec ses trois étapes',
    v @> '{"steps": 3, "done": 0, "fresh": false}' and v -> 'levels' -> 0 -> 'soon' = 'null'
    and v -> 'levels' -> 0 -> 'names' = '["Les perruques", "Les masques", null]', v::text);
  perform pg_temp.expect('et la place de prochain thème se libère', public.quiz_home() -> 'next' = 'null');

  -- Une étape qui arrive.
  v_d := pg_temp.step('cosplay', 1);
  perform public.admin_quiz_step_name(v_d, pg_temp.rev(v_d), 'Les épées', v_by);
  perform pg_temp.expect('un brouillon ne s''annonce pas', pg_temp.theme('cosplay') -> 'levels' -> 0 -> 'soon' = 'null');
  perform pg_temp.release(v_d, 'date', '2027-04-22 18:00');
  v_e := pg_temp.step('cosplay', 1);
  perform pg_temp.expect('deux étapes à venir', pg_temp.release(v_e, 'date', '2027-05-06 18:00') = 'passe');
  v := pg_temp.theme('cosplay');
  perform pg_temp.expect('datée : l''app en dit le numéro, le nom et le jour, rien de plus',
    v -> 'levels' -> 0 -> 'soon' = '{"step": 4, "name": "Les épées", "day": "2027-04-22"}' and (v ->> 'steps')::int = 3, v::text);
  perform public.admin_quiz_step_delete(v_e, pg_temp.rev(v_e), v_by);
  for v_n in 1..3 loop
    v_run := pg_temp.start('theme', 'cosplay', 1, v_n) -> 'run';
    perform pg_temp.play(v_run, 1);
  end loop;
  perform pg_temp.expect('la partie porte le nom de son étape',
    pg_temp.start('theme', 'cosplay', 1, 2) -> 'run' ->> 'name' = 'Les masques' and v_run -> 'name' = 'null');
  perform pg_temp.expect('pas sortie : elle ne se joue pas, même la précédente finie',
    pg_temp.start('theme', 'cosplay', 1, 4) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.at('2027-04-22 18:00');
  v := pg_temp.theme('cosplay');
  perform pg_temp.expect('le jour venu : quatre étapes, « Nouvelle étape », plus rien en attente',
    v @> '{"steps": 4, "done": 3, "fresh": true}' and v -> 'levels' -> 0 -> 'soon' = 'null', v::text);
  perform pg_temp.expect('elle s''ouvre à lui : son niveau le dit', (v -> 'levels' -> 0 ->> 'fresh')::boolean, v::text);
  perform pg_temp.expect('« Nouvelle étape » sur ce seul thème',
    (select count(*) = 1 from jsonb_array_elements(public.quiz_home() -> 'themes') t where (t ->> 'fresh')::boolean));
  perform pg_temp.at('2027-04-29 17:59');
  perform pg_temp.expect('encore à la fin des sept jours', (pg_temp.theme('cosplay') ->> 'fresh')::boolean);
  perform pg_temp.at('2027-04-29 18:00');
  perform pg_temp.expect('puis plus', not (pg_temp.theme('cosplay') ->> 'fresh')::boolean);
  perform pg_temp.at('2027-04-23 12:00');
  perform pg_temp.start('theme', 'cosplay', 1, 4);
  perform pg_temp.expect('commencée : elle n''est plus nouvelle', not (pg_temp.theme('cosplay') ->> 'fresh')::boolean);
  perform pg_temp.as_member(v_bob);
  v := pg_temp.theme('cosplay');
  perform pg_temp.expect('mais le reste pour un autre', (v ->> 'fresh')::boolean);
  perform pg_temp.expect('qui n''y est pas encore : son niveau ne le dit pas', not (v -> 'levels' -> 0 ->> 'fresh')::boolean, v::text);
  perform pg_temp.seed(array['cosplay'], 2, 8);
  v_e := pg_temp.step('cosplay', 2);
  perform pg_temp.expect('un autre niveau s''ouvre', pg_temp.release(v_e, 'now') = 'passe');
  v := pg_temp.theme('cosplay') -> 'levels';
  perform pg_temp.expect('et le dit sans y mêler le premier',
    (v -> 1 ->> 'fresh')::boolean and not (v -> 0 ->> 'fresh')::boolean, v::text);
  perform public.admin_quiz_step_delete(v_e, pg_temp.rev(v_e), v_by);

  -- Jouée : elle garde sa place, ses questions se corrigent.
  v_x := pg_temp.release(v_b, 'draft') || ',' || pg_temp.release(v_b, 'now')
    || ',' || pg_temp.attempt(format('select public.admin_quiz_step_delete(%L, %s, %L)', v_b, pg_temp.rev(v_b), v_by));
  perform pg_temp.expect('une étape jouée ne se retire ni ne se déplace',
    v_x = 'quiz_step_played,quiz_step_played,quiz_step_played', v_x);
  perform pg_temp.as_member(pg_temp.account());
  perform pg_temp.start('theme', 'cosplay', 1, 1);
  v := public.admin_quiz_theme('cosplay');
  perform pg_temp.expect('ce qu''on en sait : combien l''ont finie, et le premier score',
    v -> 'levels' -> 0 -> 'steps' -> 0 @> '{"state": "online", "step": 1, "played": true, "players": 1, "average": 7.0}', v::text);
  perform pg_temp.as_member(v_ana);
  perform pg_temp.play(pg_temp.start('theme', 'cosplay', 1, 1) -> 'run');
  perform pg_temp.expect('rejouer n''y change rien',
    public.admin_quiz_step(v_b) @> '{"players": 1, "average": 7.0}', public.admin_quiz_step(v_b)::text);

  -- Une question sort de la réserve (D10). Il reste une question libre.
  v_ids := pg_temp.step_ids(v_b);
  v_rev := pg_temp.rev(v_b);
  v_new := array(select q.id from public.quiz_questions q where q.id = any (v_pool) and q.status = 'ready'
                 and not exists (select 1 from public.quiz_steps s where q.id = any (s.question_ids)));
  perform pg_temp.retire(v_new[2:]);
  perform pg_temp.retire(v_ids[3:3]);
  perform pg_temp.as_member(v_bob);
  v_run := pg_temp.start('theme', 'cosplay', 1, 1) -> 'run';
  perform pg_temp.expect('écartée : une question libre prend sa place, pour tout le monde',
    pg_temp.ids(v_run) = v_ids[1:2] || v_new[1] || v_ids[4:8] and pg_temp.step_ids(v_b) = pg_temp.ids(v_run));
  perform pg_temp.expect('et le back-office le dit',
    (select s.repaired_at = public.quiz_now() and s.revision = v_rev + 1 from public.quiz_steps s where s.id = v_b));
  v_ids := pg_temp.step_ids(v_b);
  perform pg_temp.retire(v_ids[5:5]);
  v := pg_temp.start('theme', 'cosplay', 1, 1) -> 'run';
  perform pg_temp.expect('plus aucune libre : l''étape se joue à sept',
    (v ->> 'total')::int = 7 and pg_temp.ids(v) = v_ids[1:4] || v_ids[6:8], v ->> 'total');
  perform pg_temp.as_member(pg_temp.account());
  perform pg_temp.expect('à sept aussi pour qui la commence', (pg_temp.start('theme', 'cosplay', 1, 1) -> 'run' ->> 'total')::int = 7);
  perform pg_temp.expect('et manque à l''appel au back-office',
    public.admin_quiz_board() -> 'themes' @> '[{"key": "cosplay", "missing": 1, "complete": 3}]'
    and public.admin_quiz_theme('cosplay') -> 'levels' -> 0 -> 'steps' -> 0 @> '{"questions": 8, "ready": 7}');
  update public.quiz_questions set status = 'ready' where id = v_ids[5];
  perform pg_temp.as_member(pg_temp.account());
  perform pg_temp.expect('revenue : l''étape se rejoue à huit', pg_temp.ids(pg_temp.start('theme', 'cosplay', 1, 1) -> 'run') = v_ids);
  perform pg_temp.put(v_b, array(select x.id from unnest(v_ids) with ordinality x(id, o) order by o desc));
  perform pg_temp.expect('corriger une étape jouée : oui', pg_temp.step_ids(v_b) <> v_ids
    and (select s.repaired_at is null from public.quiz_steps s where s.id = v_b));

  -- Changée par l'équipe pendant une partie : la remplaçante est la première
  -- question de l'étape que cette partie n'a pas.
  v_new := pg_temp.seed(array['cosplay'], 1, 3);
  perform pg_temp.as_member(pg_temp.account());
  v_run := pg_temp.start('theme', 'cosplay', 1, 1) -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.put(v_b, v_ids[1:1] || v_new[1] || v_ids[3:4] || v_new[2] || v_ids[6:8]);
  perform pg_temp.expect('une partie commencée garde ses questions', pg_temp.ids(pg_temp.start('theme', 'cosplay', 1, 1) -> 'run') = v_ids);
  perform pg_temp.retire(v_ids[5:5]);
  perform pg_temp.expect('l''une est écartée : la première de l''étape qu''elle n''a pas la remplace',
    pg_temp.ids(pg_temp.start('theme', 'cosplay', 1, 1) -> 'run') = v_ids[1:4] || v_new[1] || v_ids[6:8]);

  -- Sans attendre un joueur : ouvrir le back-office répare les étapes datées, et
  -- laisse leur trou aux brouillons.
  v_d := (public.admin_quiz_step_create('cosplay', 1, v_by) ->> 'id')::uuid;
  perform pg_temp.put(v_d, v_new[3:3] || v_ids[2]);
  perform pg_temp.retire(v_new[3:3]);
  v_was := pg_temp.seed(array['cosplay'], 1, 2);
  perform pg_temp.retire(v_ids[8:8]);
  perform public.admin_quiz_board();
  perform pg_temp.expect('une étape datée se répare sans attendre un joueur', (pg_temp.step_ids(v_b))[8] = any (v_was));
  perform pg_temp.expect('un brouillon garde son trou, que l''équipe voit', pg_temp.step_ids(v_d) = v_new[3:3] || v_ids[2]);
  perform pg_temp.expect('et n''est pas compté parmi les étapes à compléter',
    public.admin_quiz_board() -> 'themes' @> '[{"key": "cosplay", "drafts": 1, "missing": 0}]');
  perform public.admin_quiz_step_delete(v_d, pg_temp.rev(v_d), v_by);

  -- Fermé, puis rouvert.
  perform public.admin_quiz_theme_open('cosplay', 'closed', null);
  perform pg_temp.expect('refermé : ses étapes attendent, sans perdre leur place',
    pg_temp.theme('cosplay') is null
    and public.admin_quiz_theme('cosplay') -> 'levels' -> 0 -> 'steps' -> 0 @> '{"state": "opening", "step": 1, "at": null}');
  v_x := pg_temp.put_error((public.admin_quiz_step_create('cosplay', 1, v_by) ->> 'id')::uuid, (pg_temp.step_ids(v_b))[1:1]);
  perform pg_temp.expect('une étape jouée garde ses questions, même thème fermé', v_x = 'quiz_question_online', v_x);
  perform public.admin_quiz_theme_open('cosplay', 'now', null);
  perform pg_temp.expect('rouvert, sans rien de neuf', pg_temp.theme('cosplay') @> '{"steps": 4, "fresh": false}');
  perform public.admin_quiz_theme_open('cosplay', 'closed', null);
  perform pg_temp.at('2027-03-10 12:00');
end $$;

-- Piocher dans une autre étape (D16). Deux étiquettes partagent leurs questions.
do $$
declare
  v_by    uuid := gen_random_uuid();
  v_both  uuid[] := pg_temp.seed(array['resume', 'qui_a_dit'], 1, 24);
  v_alone uuid[] := pg_temp.seed(array['resume'], 1, 1);
  v_a     uuid;
  v_b     uuid;
  v_c     uuid;
  v       jsonb;
  v_take  uuid;
  v_out   uuid;
  v_ids   uuid[];
  v_free  uuid[];
  v_item  uuid;
  v_works int[] := '{}';
  v_goods int[] := '{}';
begin
  perform pg_temp.retire(array(select q.id from public.quiz_questions q
    join public.quiz_question_tags t on t.question_id = q.id and t.tag_key in ('resume', 'qui_a_dit')
    where q.status = 'ready' and q.id <> all (v_both || v_alone)));
  v_a := (public.admin_quiz_step_create('resume', 1, v_by) ->> 'id')::uuid;
  v_b := (public.admin_quiz_step_create('qui_a_dit', 1, v_by) ->> 'id')::uuid;
  perform pg_temp.put(v_a, v_both[1:7] || v_alone);
  perform pg_temp.put(v_b, v_both[9:16]);
  perform pg_temp.release(v_a, 'date', '2027-03-18 18:00');
  perform pg_temp.release(v_b, 'date', '2027-03-18 18:00');

  -- L'échange : celle qui part convient à l'autre étape.
  v := public.admin_quiz_step_search(v_a, v_both[1]);
  perform pg_temp.expect('les libres d''abord, puis celles d''une étape à venir, avec ce que ça y change',
    (v ->> 'total')::int = 17
    and (select bool_and((q -> 'place' = 'null') = (o <= 9)) from jsonb_array_elements(v -> 'questions') with ordinality x(q, o))
    and (select bool_and(q -> 'place' @> '{"theme": "Qui a dit ?", "step": 1, "state": "planned", "effect": "swap"}')
         from jsonb_array_elements(v -> 'questions') q where q -> 'place' <> 'null'), v::text);
  v := pg_temp.put(v_a, v_both[9:9] || v_both[2:7] || v_alone);
  perform pg_temp.expect('prise dans une étape à venir : les deux questions s''échangent',
    pg_temp.step_ids(v_b) = v_both[1:1] || v_both[10:16]
    and v -> 'moved' -> 0 @> jsonb_build_object('id', v_b, 'question', v_both[1], 'undated', false), v -> 'moved' ->> 0);

  -- La remplaçante libre : celle qui part n'est pas du thème de l'autre.
  v := public.admin_quiz_step_search(v_a, v_alone[1]);
  perform pg_temp.expect('celle qui part ne convient pas à l''autre : une libre la remplacera',
    (select bool_and(q -> 'place' ->> 'effect' = 'refill') from jsonb_array_elements(v -> 'questions') q
     where q -> 'place' <> 'null'), v::text);
  v := pg_temp.put(v_a, v_both[9:9] || v_both[2:7] || v_both[10]);
  v_ids := pg_temp.step_ids(v_b);
  perform pg_temp.expect('et c''est fait : une libre, à la même place',
    v_ids[1] = v_both[1] and v_ids[3:8] = v_both[11:16]
    and v_ids[2] = any (v_both[8:8] || v_both[17:24]) and (v -> 'moved' -> 0 ->> 'undated') = 'false');

  -- Plus rien pour la remplacer.
  v_free := array(select x from unnest(v_both) x
                  where not exists (select 1 from public.quiz_steps s where x = any (s.question_ids)));
  perform pg_temp.retire(v_free);
  perform pg_temp.put(v_a, pg_temp.step_ids(v_a)); -- sans effet : elle garde ses huit
  perform pg_temp.expect('rien n''a bougé', pg_temp.step_ids(v_b) = v_ids);
  v_c := (public.admin_quiz_step_create('resume', 1, v_by) ->> 'id')::uuid;
  v := public.admin_quiz_step_search(v_c);
  perform pg_temp.expect('une place vide, plus aucune libre : l''autre étape redeviendra un brouillon',
    (select bool_and(q -> 'place' ->> 'effect' = 'undate') from jsonb_array_elements(v -> 'questions') q
     where q ->> 'id' = any (v_ids::text[])), v::text);
  v := pg_temp.put(v_c, v_ids[4:4]);
  perform pg_temp.expect('et le redevient, avec une place vide',
    pg_temp.step_ids(v_b) = v_ids[1:3] || v_ids[5:8]
    and public.admin_quiz_step(v_b) @> '{"state": "draft", "released_at": null}'
    and v -> 'moved' -> 0 @> '{"question": null, "undated": true}', v::text);
  perform pg_temp.expect('dans un brouillon : elle le quitte, sans remplaçante',
    (select q -> 'place' ->> 'effect' = 'leave' from jsonb_array_elements(public.admin_quiz_step_search(v_c) -> 'questions') q
     where q ->> 'id' = v_ids[1]::text));
  v := pg_temp.put(v_c, array[v_ids[4], v_ids[1]]);
  perform pg_temp.expect('elle l''a quitté', cardinality(pg_temp.step_ids(v_b)) = 6
    and v -> 'moved' -> 0 @> '{"question": null, "undated": false}');

  -- En ligne : on n'y touche pas.
  v_take := (pg_temp.step_ids(v_a))[1];
  update public.quiz_themes set opens_at = public.quiz_now() where tag_key = 'resume';
  update public.quiz_steps set released_at = public.quiz_now() where id = v_a;
  perform pg_temp.expect('en ligne : elle se montre en dernier, sans pouvoir se prendre',
    (select q -> 'place' -> 'effect' = 'null' and q -> 'place' ->> 'state' = 'online'
     from jsonb_array_elements(public.admin_quiz_step_search(v_c) -> 'questions') with ordinality x(q, o)
     order by o desc limit 1));
  perform pg_temp.expect('et la base la refuse', pg_temp.put_error(v_c, array[v_ids[4], v_take]) = 'quiz_question_online');

  -- Retirée sans avoir été jouée : ses questions redeviennent libres.
  perform public.admin_quiz_step_delete(v_a, pg_temp.rev(v_a), v_by);
  perform pg_temp.expect('une étape que personne n''a jouée se retire, ses questions redeviennent libres',
    (select (q -> 'place') = 'null' from jsonb_array_elements(public.admin_quiz_step_search(v_c) -> 'questions') q
     where q ->> 'id' = v_take::text));
  update public.quiz_themes set opens_at = null where tag_key = 'resume';

  -- Ce qu'on évite en complétant : la même réponse, trois fois la même œuvre.
  perform pg_temp.retire(v_both || v_alone);
  delete from public.quiz_steps where theme in ('resume', 'qui_a_dit');
  v_both := pg_temp.seed(array['resume'], 1, 12);
  v_item := pg_temp.item('Contrôle 65');
  insert into public.quiz_question_items (question_id, item_id) select unnest(v_both[1:4]), v_item;
  update public.quiz_questions set good = 'La même' where id = any (v_both[5:6]);
  for i in 1..20 loop
    v_c := pg_temp.step('resume', 1);
    v_ids := pg_temp.step_ids(v_c);
    v_works := v_works || (select count(*)::int from unnest(v_ids) x where x = any (v_both[1:4]));
    v_goods := v_goods || (select count(*)::int from unnest(v_ids) x where x = any (v_both[5:6]));
    exit when i = 20;
    perform public.admin_quiz_step_delete(v_c, pg_temp.rev(v_c), v_by);
  end loop;
  perform pg_temp.expect('compléter : jamais deux fois la même réponse, la même œuvre deux fois au plus',
    (select max(n) = 2 from unnest(v_works) n) and (select max(n) = 1 from unnest(v_goods) n), v_works::text || v_goods::text);
  v_ids := pg_temp.step_ids(pg_temp.step('resume', 1));
  perform pg_temp.expect('sauf s''il n''y a plus que ça : les quatre dernières sont prises', cardinality(v_ids) = 4);
  perform pg_temp.retire(v_both);
  delete from public.quiz_steps where theme = 'resume';

  -- Celles qui ne serviraient à aucun autre thème passent d'abord.
  v_both := pg_temp.seed(array['resume', 'qui_a_dit'], 1, 8);
  v_alone := pg_temp.seed(array['resume'], 1, 8);
  perform pg_temp.expect('compléter laisse aux autres thèmes les questions qu''ils partagent',
    pg_temp.step_ids(pg_temp.step('resume', 1)) <@ v_alone);
  delete from public.quiz_steps where theme = 'resume';
  v_a := (public.admin_quiz_step_create('resume', 1, v_by) ->> 'id')::uuid;
  v_c := (public.admin_quiz_step_create('resume', 1, v_by) ->> 'id')::uuid;
  perform pg_temp.put(v_a, v_alone[1:3]);
  perform pg_temp.put(v_c, v_alone[2:2]);
  perform pg_temp.expect('quitter un brouillon y laisse une place vide, même s''il reste des questions libres',
    pg_temp.step_ids(v_a) = array[v_alone[1], v_alone[3]]);
  perform pg_temp.retire(v_both || v_alone);
  delete from public.quiz_steps where theme = 'resume';
end $$;

-- Le quiz du jour évite les étapes (D15).
do $$
declare
  v_pool uuid[] := pg_temp.seed(array['resume'], 1, 9);
  v_step uuid;
begin
  v_step := (public.admin_quiz_step_create('resume', 1, gen_random_uuid()) ->> 'id')::uuid;
  perform pg_temp.put(v_step, v_pool[1:8]);
  perform pg_temp.release(v_step, 'date', '2027-06-25 18:00');
  perform pg_temp.expect('thème fermé : ses étapes ne gênent pas le quiz du jour',
    (select count(distinct public.quiz_pick('resume', 1, '2027-06-20', '{}')) > 1 from generate_series(1, 40)));
  update public.quiz_themes set opens_at = public.quiz_now() where tag_key = 'resume';
  perform pg_temp.expect('une étape qui sort dans les quinze jours : le quiz du jour l''évite',
    (select bool_and(public.quiz_pick('resume', 1, '2027-06-10', '{}') = v_pool[9]) from generate_series(1, 20)));
  perform pg_temp.expect('seize jours avant, pas encore',
    (select count(distinct public.quiz_pick('resume', 1, '2027-06-09', '{}')) > 1 from generate_series(1, 40)));
  perform pg_temp.expect('en ligne, toujours',
    (select bool_and(public.quiz_pick('resume', 1, '2027-12-01', '{}') = v_pool[9]) from generate_series(1, 20)));
  perform pg_temp.expect('mais plutôt une question d''étape qu''un autre niveau',
    public.quiz_pick('resume', 1, '2027-12-01', v_pool[9:9]) = any (v_pool[1:8]));
  update public.quiz_themes set opens_at = null where tag_key = 'resume';
  delete from public.quiz_steps where id = v_step;
  perform pg_temp.retire(v_pool);
end $$;

-- ─── 3. Jouer ────────────────────────────────────────────────────────────

do $$
declare
  v_ana   uuid := pg_temp.member('c58.cleo');
  v_dan   uuid := pg_temp.member('c58.dan');
  v_eve   uuid := pg_temp.member('c58.eve');
  v_bob   uuid := pg_temp.account();
  v_start jsonb;
  v_run   jsonb;
  v_ids   uuid[];
  v       jsonb;
  v_w     jsonb;
  v_text  text;
  v_n     int;
  v_seen  int[] := '{}';
begin
  -- Trois membres relevés, dont un qu'on ne compte pas.
  insert into public.member_presence (user_id, arrived_on, counted_since, counted)
  values (v_ana, public.quiz_today() - 9, public.quiz_today() - 9, true),
         (v_dan, public.quiz_today() - 9, public.quiz_today() - 9, true),
         (v_eve, public.quiz_today() - 9, public.quiz_today() - 9, false)
  on conflict (user_id) do update set counted = excluded.counted;
  perform pg_temp.as_member(v_ana);

  v_start := pg_temp.start('daily');
  v_run := v_start -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.expect('le quiz du jour est celui de tous',
    v_ids = (select d.question_ids from public.quiz_days d where d.day = public.quiz_today()));
  select string_agg(distinct k, ',' order by k) into v_text
  from jsonb_array_elements(v_run -> 'questions') q, jsonb_object_keys(q) k;
  perform pg_temp.expect('avant de répondre : ni bonne réponse, ni explication',
    v_text = 'choices,emojis,fixed,id,level,picked,prompt,right,shelf' and v_start::text not like '%mot de la fin%', v_text);
  perform pg_temp.expect('quatre réponses à chaque question',
    (select bool_and(jsonb_array_length(q -> 'choices') = 4) from jsonb_array_elements(v_run -> 'questions') q));
  perform pg_temp.expect('rien dans la partie ne nomme ce que la base sait', (
    select bool_and(k in ('id', 'kind', 'day', 'theme', 'level', 'step', 'total', 'finished', 'score', 'questions', 'name'))
    from jsonb_object_keys(v_run) k));
  perform pg_temp.expect('redemander rend la même partie, dans le même ordre', pg_temp.start('daily') = v_start);

  -- Où tombe la bonne réponse, sur cent vingt questions.
  for i in 1..15 loop
    perform pg_temp.as_member(pg_temp.account());
    v := pg_temp.start('daily') -> 'run';
    v_seen := v_seen || array(
      select x.o::int from jsonb_array_elements(v -> 'questions') q,
        jsonb_array_elements_text(q -> 'choices') with ordinality x(c, o)
      where x.c = pg_temp.good((q ->> 'id')::uuid));
  end loop;
  perform pg_temp.expect('la bonne réponse tombe partout, jamais à une place fixe',
    (select count(*) = 4 and min(n) >= 12 from (select count(*) n from unnest(v_seen) p group by p) z), v_seen::text);
  perform pg_temp.as_member(v_ana);

  -- La première réponse, juste.
  v := pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('une réponse juste : le verdict, la réponse et le mot',
    v @> '{"counted": "first", "right": true, "unanswered": 7, "finished": false, "again": []}'
    and v ->> 'good' = pg_temp.good(v_ids[1]) and v ->> 'note' like 'Le mot de la fin%', v::text);
  perform pg_temp.expect('gardée en mémoire et dans les totaux',
    (select last_right from public.quiz_memory where user_id = v_ana and question_id = v_ids[1])
    and (select (asked, got_right) = (1, 1) from public.quiz_tallies where question_id = v_ids[1]));

  -- Renvoyée, ou changée après coup.
  v_w := pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('renvoyée : le même verdict, rien de plus', v_w = v || '{"counted": "already"}', v_w::text);
  v_w := pg_temp.answer(v_run, v_ids[1], false);
  perform pg_temp.expect('une autre réponse après coup ne change rien',
    v_w ->> 'counted' = 'already' and (v_w ->> 'right')::boolean and v_w ->> 'picked' = pg_temp.good(v_ids[1]));
  perform pg_temp.expect('les totaux n''ont pas bougé',
    (select (asked, got_right) = (1, 1) from public.quiz_tallies where question_id = v_ids[1]));

  -- Une ratée.
  v := pg_temp.answer(v_run, v_ids[2], false);
  perform pg_temp.expect('une réponse fausse : la bonne est donnée, la question reviendra',
    v @> '{"counted": "first", "right": false}' and v ->> 'good' = pg_temp.good(v_ids[2])
    and v -> 'again' = jsonb_build_array(v_ids[2]), v::text);
  v := pg_temp.answer(v_run, v_ids[2], true);
  perform pg_temp.expect('elle ne se rattrape pas avant la fin du premier tour',
    v ->> 'counted' = 'already' and not (v ->> 'right')::boolean, v::text);
  v := public.quiz_answer((v_run ->> 'id')::uuid, v_ids[3], '  ' || upper(pg_temp.good(v_ids[3])) || ' ');
  perform pg_temp.expect('majuscules et espaces ne trompent pas la base', (v ->> 'right')::boolean
    and v ->> 'picked' = pg_temp.good(v_ids[3]));

  -- Reprendre.
  v := pg_temp.start('daily') -> 'run';
  perform pg_temp.expect('on reprend où on en était : trois répondues, cinq à faire',
    v ->> 'id' = v_run ->> 'id'
    and (select count(*) from jsonb_array_elements(v -> 'questions') q where q ? 'good') = 3
    and (select count(*) from jsonb_array_elements(v -> 'questions') q where q ->> 'right' is null) = 5);
  perform pg_temp.expect('la réponse gardée est celle de la question, pas ce qui a été envoyé',
    v -> 'questions' -> 2 ->> 'picked' = pg_temp.good(v_ids[3]));
  perform pg_temp.expect('seules les répondues disent leur bonne réponse',
    not exists (select 1 from jsonb_array_elements(v -> 'questions') q
                where q ->> 'right' is null and (q ? 'good' or q ? 'note')));
  perform pg_temp.expect('l''onglet aussi le sait', public.quiz_home() -> 'daily' @> '{"answered": 3, "finished": false}');

  -- Finir.
  for i in 4..7 loop perform pg_temp.answer(v_run, v_ids[i], true); end loop;
  v := pg_temp.answer(v_run, v_ids[8], false);
  perform pg_temp.expect('le premier tour fini, deux à rattraper, pas encore de score',
    v @> '{"unanswered": 0, "finished": false, "score": null}' and jsonb_array_length(v -> 'again') = 2, v::text);
  v := pg_temp.answer(v_run, v_ids[8], false);
  perform pg_temp.expect('ratée encore : elle reste à rattraper', v ->> 'counted' = 'again' and jsonb_array_length(v -> 'again') = 2);
  v := pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('une juste ne se rejoue pas', v ->> 'counted' = 'already', v::text);
  v := pg_temp.answer(v_run, v_ids[2], true);
  perform pg_temp.expect('rattrapée : elle n''est plus à refaire', v -> 'again' = jsonb_build_array(v_ids[8]), v::text);
  perform pg_temp.expect('pas un jour de visite avant la fin',
    not exists (select 1 from public.member_days where user_id = v_ana and day = public.quiz_today() and acted));
  v := pg_temp.answer(v_run, v_ids[8], true);
  perform pg_temp.expect('tout rattrapé : fini, et le score est celui du premier coup',
    v @> '{"counted": "again", "finished": true, "score": 6, "total": 8, "again": []}', v::text);
  perform pg_temp.expect('rattraper ne change ni la mémoire ni les totaux',
    not (select last_right from public.quiz_memory where user_id = v_ana and question_id = v_ids[8])
    and (select (asked, got_right) = (1, 0) from public.quiz_tallies where question_id = v_ids[8]));
  perform pg_temp.expect('un quiz fini compte dans la fréquentation',
    (select acted from public.member_days where user_id = v_ana and day = public.quiz_today())
    and not exists (select 1 from public.member_days where user_id = v_dan and day = public.quiz_today()));
  perform pg_temp.expect('fini : toujours la même partie, jamais une deuxième du jour',
    pg_temp.start('daily') -> 'run' @> jsonb_build_object('id', v_run ->> 'id', 'finished', true, 'score', 6));
  v := pg_temp.answer(v_run, v_ids[8], false);
  perform pg_temp.expect('répondre après la fin ne change rien', v @> '{"counted": "already", "finished": true, "score": 6}', v::text);
  v := public.quiz_review((v_run ->> 'id')::uuid) -> 'run';
  perform pg_temp.expect('revoir ses réponses : les siennes et les bonnes',
    (select bool_and(q ? 'good' and q ->> 'picked' is not null) from jsonb_array_elements(v -> 'questions') q));

  -- Revoir une question déjà jouée, plus tard, dans une autre partie.
  v := pg_temp.start('theme', 'livres_bd', 3, 1) -> 'run';
  perform pg_temp.play(v, 8);
  perform pg_temp.at('2027-03-10 18:00');
  perform pg_temp.play(pg_temp.start('theme', 'livres_bd', 3, 1) -> 'run');
  perform pg_temp.expect('rejouée : la mémoire suit, les totaux ne comptent que la découverte',
    (select count(*) = 8 and bool_and(m.last_right and m.last_at = public.quiz_now() and t.asked = 1 and t.got_right = 0)
     from public.quiz_memory m join public.quiz_tallies t using (question_id)
     where m.user_id = v_ana and m.question_id = any (pg_temp.ids(v))));

  -- Un autre compte, sans pseudo.
  perform pg_temp.as_member(v_bob);
  v := pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('la partie d''un autre : introuvable, pour répondre comme pour revoir',
    v = '{"error": "quiz_run_not_found"}' and public.quiz_review((v_run ->> 'id')::uuid) = v, v::text);
  v := pg_temp.play(pg_temp.start('daily') -> 'run', 1);
  perform pg_temp.expect('on joue sans pseudo', v @> '{"finished": true, "score": 7}', v::text);
  perform pg_temp.expect('sans pseudo, aucun jour de visite',
    not exists (select 1 from public.member_days where user_id = v_bob));

  perform pg_temp.as_member(v_eve);
  perform pg_temp.play(pg_temp.start('daily') -> 'run');
  perform pg_temp.expect('un compte qu''on ne compte pas joue sans être compté',
    not exists (select 1 from public.member_days where user_id = v_eve));

  -- Sans session.
  perform pg_temp.as_member(null);
  select string_agg(pg_temp.attempt(s), ',') into v_text from unnest(array[
    'select public.quiz_start(''daily'')',
    format('select public.quiz_answer(%L, %L, ''x'')', v_run ->> 'id', v_ids[1]),
    format('select public.quiz_review(%L)', v_run ->> 'id'),
    format('select public.quiz_report(%L, ''other'')', v_ids[1])]) s;
  perform pg_temp.expect('sans session : rien ne se joue, ne se revoit ni ne se signale',
    v_text = 'quiz_needs_session,quiz_needs_session,quiz_needs_session,quiz_needs_session', v_text);
  v := public.quiz_home();
  perform pg_temp.expect('sans session : l''onglet se montre, vide',
    v -> 'daily' @> '{"answered": 0, "run": null}' and jsonb_array_length(v -> 'themes') = 8);

  -- Éteint en pleine partie.
  perform pg_temp.as_member(v_ana);
  v_run := pg_temp.start('theme', 'musique', 1, 1) -> 'run';
  update public.app_config set quiz_enabled = false where id = 1;
  perform pg_temp.expect('éteint en pleine partie : la base ne corrige plus',
    pg_temp.answer(v_run, (pg_temp.ids(v_run))[1], true) ->> 'error' = 'quiz_closed');
  update public.app_config set quiz_enabled = true where id = 1;
  select count(*) into v_n from public.quiz_memory where user_id = v_ana and question_id = any (pg_temp.ids(v_run));
  perform pg_temp.expect('et n''a rien compté', v_n = 0);
end $$;

-- ─── 4. Une question change pendant la partie ────────────────────────────

do $$
declare
  v_ana   uuid := pg_temp.account();
  v_bob   uuid := pg_temp.account();
  v_zoe   uuid := pg_temp.account();
  v_run   jsonb;
  v_other jsonb;
  v_ids   uuid[];
  v_new   uuid[];
  v       jsonb;
  v_n     int;
begin
  perform pg_temp.at('2027-03-11 12:00');
  perform pg_temp.as_member(v_ana);
  v_run := pg_temp.start('theme', 'internet', 1, 1) -> 'run';
  v_ids := pg_temp.ids(v_run);

  -- Corrigée : l'ancienne réponse n'existe plus.
  update public.quiz_questions set wrong = array['Neuve 1', 'Neuve 2', 'Neuve 3'] where id = v_ids[1];
  v := public.quiz_answer((v_run ->> 'id')::uuid, v_ids[1], 'A réponse disparue');
  perform pg_temp.expect('réponses corrigées entre-temps : rien de compté, la question à jour revient',
    (v ->> 'changed')::boolean and not v ? 'right'
    and (select q -> 'choices' ? 'Neuve 1' and q ->> 'right' is null and not q ? 'good'
         from jsonb_array_elements(v -> 'run' -> 'questions') q where q ->> 'id' = v_ids[1]::text)
    and not exists (select 1 from public.quiz_memory where user_id = v_ana), v::text);
  perform pg_temp.expect('elle se joue ensuite normalement', (pg_temp.answer(v_run, v_ids[1], true) ->> 'right')::boolean);

  -- Retirée avant d'être répondue.
  perform pg_temp.answer(v_run, v_ids[2], true);
  perform pg_temp.retire(array[v_ids[2], v_ids[5]]);
  v := pg_temp.answer(v_run, v_ids[5], true);
  v_new := pg_temp.ids(v -> 'run');
  perform pg_temp.expect('retirée avant d''avoir répondu : une autre du même thème et du même niveau prend sa place',
    (v ->> 'changed')::boolean and cardinality(v_new) = 8 and not v_ids[5] = any (v_new)
    and v_new[1:4] = v_ids[1:4] and v_new[6:8] = v_ids[6:8]
    and (select q.level = 1 and q.status = 'ready' from public.quiz_questions q where q.id = v_new[5])
    and exists (select 1 from public.quiz_question_tags t where t.question_id = v_new[5] and t.tag_key = 'internet'));
  perform pg_temp.expect('retirée après avoir répondu : elle reste, et compte', v_ids[2] = any (v_new));
  perform pg_temp.expect('reprendre la partie la rend réparée', pg_temp.ids(pg_temp.start('theme', 'internet', 1, 1) -> 'run') = v_new);

  -- Ratée, puis retirée : elle ne bloque pas la fin.
  perform pg_temp.answer(v_run, v_new[3], false);
  for i in 4..7 loop perform pg_temp.answer(v_run, v_new[i], true); end loop;
  v := pg_temp.answer(v_run, v_new[8], false);
  perform pg_temp.expect('deux ratées à rattraper', jsonb_array_length(v -> 'again') = 2);
  perform pg_temp.retire(v_new[3:3]);
  v := pg_temp.answer(v_run, v_new[8], true);
  perform pg_temp.expect('une ratée retirée ne se rejoue pas : la partie finit', v @> '{"finished": true, "score": 6}', v::text);

  -- Dans le quiz du jour : la même remplaçante pour tous.
  v_run := pg_temp.start('daily') -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.as_member(v_bob);
  v_other := pg_temp.start('daily') -> 'run';
  perform pg_temp.answer(v_other, v_ids[1], true);
  perform pg_temp.retire(v_ids[1:1] || v_ids[6]);
  perform pg_temp.as_member(v_zoe);
  v_new := pg_temp.ids(pg_temp.start('daily') -> 'run');
  perform pg_temp.expect('quiz du jour : deux questions retirées, deux remplaçantes, mêmes places, mêmes niveaux, mêmes rayons',
    cardinality(v_new) = 8 and not v_new && array[v_ids[1], v_ids[6]]
    and v_new[2:5] = v_ids[2:5] and v_new[7:8] = v_ids[7:8]
    and (select count(*) = 2 from unnest(array[1, 6]) i
         join public.quiz_questions a on a.id = v_ids[i] join public.quiz_questions b on b.id = v_new[i] and b.level = a.level)
    and public.quiz_shelves(v_new) = public.quiz_shelves(v_ids), public.quiz_shelves(v_new)::text || public.quiz_shelves(v_ids)::text);
  perform pg_temp.as_member(v_ana);
  perform pg_temp.expect('celui qui ne l''avait pas faite reçoit la même remplaçante', pg_temp.ids(pg_temp.start('daily') -> 'run') = v_new);
  perform pg_temp.as_member(v_bob);
  v := pg_temp.start('daily') -> 'run';
  perform pg_temp.expect('celui qui l''avait faite la garde', pg_temp.ids(v) = v_ids[1:1] || v_new[2:8]);

  -- Un jour qui arrive se répare tout seul.
  select question_ids, revision into v_ids, v_n from public.quiz_days where day = public.quiz_today() + 3;
  perform pg_temp.retire(v_ids[8:8]);
  perform public.quiz_days_prepare();
  perform pg_temp.expect('un jour qui arrive est réparé par la tâche, et sa révision avance',
    (select revision = v_n + 1 and question_ids[1:7] = v_ids[1:7] and question_ids[8] <> v_ids[8]
     from public.quiz_days where day = public.quiz_today() + 3));

  -- Plus rien à mettre à la place.
  perform pg_temp.as_member(v_zoe);
  v_run := pg_temp.start('theme', 'livres_bd', 3, 1) -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.retire(v_ids[2:3]);
  v := pg_temp.start('theme', 'livres_bd', 3, 1) -> 'run';
  perform pg_temp.expect('aucune remplaçante : la partie se joue à six', (v ->> 'total')::int = 6 and pg_temp.ids(v) = v_ids[1:1] || v_ids[4:8],
    v ->> 'total');
  v := pg_temp.play(v);
  perform pg_temp.expect('et finit avec son score sur six', v @> '{"finished": true, "score": 6, "total": 6}', v::text);
  begin
    v_run := pg_temp.start('theme', 'manga_anime', 1, 1) -> 'run';
    perform pg_temp.retire(array(select id from public.quiz_questions where status = 'ready'));
    v := pg_temp.answer(v_run, (pg_temp.ids(v_run))[1], true);
    v_other := pg_temp.start('daily');
    raise exception 'retour';
  exception when others then
    if sqlerrm <> 'retour' then raise; end if;
  end;
  perform pg_temp.expect('réserve vidée : la base le dit, sans erreur', v ->> 'error' = 'quiz_empty', v::text);
end $$;

-- ─── 5. Minuit ───────────────────────────────────────────────────────────

do $$
declare
  v_ana uuid := pg_temp.account();
  v_bob uuid := pg_temp.account();
  v_run jsonb;
  v     jsonb;
begin
  perform pg_temp.at('2027-03-12 23:59:59');
  perform pg_temp.expect('une seconde avant minuit, heure de Paris : encore le 12', public.quiz_today() = date '2027-03-12');
  perform pg_temp.at('2027-03-13 00:00');
  perform pg_temp.expect('à minuit, heure de Paris : le 13', public.quiz_today() = date '2027-03-13');
  perform pg_temp.at('2027-07-13 00:00');
  perform pg_temp.expect('à l''heure d''été aussi', public.quiz_today() = date '2027-07-13');

  perform pg_temp.at('2027-03-12 23:50');
  perform pg_temp.as_member(v_ana);
  v_run := pg_temp.start('daily') -> 'run';
  perform pg_temp.answer(v_run, (pg_temp.ids(v_run))[1], true);
  perform pg_temp.at('2027-03-13 00:29');
  perform pg_temp.expect('commencée avant minuit : c''est elle qui revient jusqu''à minuit et demi',
    pg_temp.start('daily') -> 'run' ->> 'id' = v_run ->> 'id'
    and public.quiz_home() -> 'daily' @> '{"day": "2027-03-12", "answered": 1}');
  perform pg_temp.as_member(v_bob);
  perform pg_temp.expect('un autre, qui n''avait rien commencé, a le quiz du 13',
    public.quiz_home() -> 'daily' ->> 'day' = '2027-03-13'
    and pg_temp.start('daily') -> 'run' ->> 'day' = '2027-03-13');
  perform pg_temp.as_member(v_ana);
  perform pg_temp.at('2027-03-13 00:30');
  v := pg_temp.start('daily') -> 'run';
  perform pg_temp.expect('à minuit et demi : celui du 13', v ->> 'day' = '2027-03-13' and v ->> 'id' <> v_run ->> 'id');
  v := pg_temp.play(v_run);
  perform pg_temp.expect('celle de la veille, restée ouverte, se finit et garde sa date',
    (v ->> 'finished')::boolean
    and (select day = date '2027-03-12' from public.quiz_runs where id = (v_run ->> 'id')::uuid), v::text);

  perform pg_temp.at('2027-03-13 23:55');
  perform pg_temp.as_member(v_bob);
  perform pg_temp.play(pg_temp.start('daily') -> 'run');
  perform pg_temp.at('2027-03-14 00:05');
  perform pg_temp.expect('celle de la veille est finie : le 14 arrive dès minuit', public.quiz_home() -> 'daily' ->> 'day' = '2027-03-14');
end $$;

-- ─── 6. Signaler une question ────────────────────────────────────────────

do $$
declare
  v_ana  uuid := pg_temp.member('c58.dora');
  v_bob  uuid := pg_temp.member('c58.emil');
  v_run  jsonb;
  v_ids  uuid[];
  v_q    uuid;
  v      jsonb;
  v_t    text;
  v_many uuid[];
  v_who  uuid := gen_random_uuid();
begin
  perform pg_temp.at('2027-03-15 12:00');
  perform pg_temp.as_member(v_ana);
  v_run := pg_temp.start('daily') -> 'run';
  v_ids := pg_temp.ids(v_run);
  v_q := v_ids[1];
  update public.quiz_questions set reviewed_at = now(), reviewed_by = v_who where id = v_q;
  perform pg_temp.expect('signaler avant d''avoir répondu : refusé',
    public.quiz_report(v_q, 'wrong_answer') ->> 'error' = 'quiz_report_unseen'
    and public.quiz_report(gen_random_uuid(), 'other') ->> 'error' = 'quiz_report_unseen');
  perform pg_temp.answer(v_run, v_q, false);
  v_t := pg_temp.attempt(format('select public.quiz_report(%L, ''inventé'')', v_q));
  perform pg_temp.expect('un motif inventé : refusé', v_t = 'quiz_reports_reason_check', v_t);

  perform pg_temp.as_member(v_bob);
  perform pg_temp.expect('répondue par un autre, pas par soi : refusé',
    public.quiz_report(v_q, 'wrong_answer') ->> 'error' = 'quiz_report_unseen');
  perform pg_temp.as_member(v_ana);
  perform pg_temp.expect('signaler une question répondue', public.quiz_report(v_q, 'wrong_answer', '  ' || repeat('é', 400)) = '{"ok": true}');
  perform public.quiz_report(v_q, 'two_answers', '   ');
  perform pg_temp.expect('deux fois le même compte : un seul signalement, le dernier motif, un mot vide ne reste pas',
    (select count(*) = 1 and min(reason) = 'two_answers' and min(note) is null from public.quiz_reports where question_id = v_q));
  perform public.quiz_report(v_q, 'two_answers', '  ' || repeat('é', 400));
  perform pg_temp.expect('un mot trop long est coupé à trois cents signes',
    (select char_length(note) = 300 from public.quiz_reports where question_id = v_q));
  perform pg_temp.expect('un seul compte : la question reste dans les quiz',
    (select status = 'ready' and reviewed_by = v_who from public.quiz_questions where id = v_q));

  perform pg_temp.as_member(v_bob);
  v_run := pg_temp.start('daily') -> 'run';
  perform pg_temp.answer(v_run, v_q, true);
  v := public.admin_quiz_reports();
  perform pg_temp.expect('le back-office voit le premier signalement', v @> jsonb_build_array(jsonb_build_object('question_id', v_q, 'count', 1)));
  perform public.quiz_report(v_q, 'wrong_answer', 'La date est fausse.');
  perform pg_temp.expect('deux comptes : la question sort des quiz et attend une décision',
    (select status = 'doubt' and doubt_reason = 'reported' and reviewed_by is null from public.quiz_questions where id = v_q));
  v := public.admin_quiz_reports();
  perform pg_temp.expect('le back-office : deux signalements, leurs motifs, leurs mots, aucun nom',
    v @> jsonb_build_array(jsonb_build_object('question_id', v_q, 'count', 2,
                           'reasons', '{"two_answers": 1, "wrong_answer": 1}'::jsonb))
    and v::text like '%La date est fausse.%'
    and v::text not like '%' || v_ana || '%' and v::text not like '%' || v_bob || '%', v::text);
  perform pg_temp.expect('la partie en cours s''en remet', (pg_temp.answer(v_run, v_ids[2], true) ->> 'right')::boolean);

  -- L'équipe tranche.
  update public.quiz_questions set level = level where id = v_q;
  perform pg_temp.expect('toucher la question sans trancher ne règle rien',
    (select count(*) = 2 from public.quiz_reports where question_id = v_q and settled_at is null));
  update public.quiz_questions set status = 'ready', doubt_reason = null where id = v_q;
  perform pg_temp.expect('remise dans les quiz : les signalements sont réglés',
    (select count(*) = 0 from public.quiz_reports where question_id = v_q and settled_at is null)
    and jsonb_array_length(public.admin_quiz_reports()) = 0);
  perform public.admin_quiz_reports_reopen(v_q);
  perform pg_temp.expect('« Annuler » : les deux signalements attendent de nouveau',
    public.admin_quiz_reports() @> jsonb_build_array(jsonb_build_object(
      'question_id', v_q, 'count', 2, 'status', 'ready')));
  perform pg_temp.expect('rien de réglé : « Annuler » ne remet rien',
    public.admin_quiz_reports_reopen(v_q) = 0);
  update public.quiz_questions set checked_at = now() + interval '1 minute' where id = v_q;
  perform public.quiz_report(v_q, 'unclear');
  perform pg_temp.expect('un nouveau signalement, seul : elle reste',
    (select status = 'ready' from public.quiz_questions where id = v_q)
    and (select count(*) = 1 from public.quiz_reports where question_id = v_q and settled_at is null));
  perform pg_temp.expect('le back-office ne compte pas les motifs déjà réglés',
    (select x ->> 'count' = '1' and x -> 'reasons' = '{"unclear": 1}'::jsonb
     from jsonb_array_elements(public.admin_quiz_reports()) x where x ->> 'question_id' = v_q::text),
    public.admin_quiz_reports()::text);
  perform pg_temp.as_member(v_ana);
  perform public.quiz_report(v_q, 'unclear');
  perform pg_temp.expect('deux nouveaux : elle ressort', (select status = 'doubt' from public.quiz_questions where id = v_q));
  update public.quiz_questions set status = 'discarded' where id = v_q;
  perform pg_temp.expect('écartée : réglés aussi', jsonb_array_length(public.admin_quiz_reports()) = 0);
  perform pg_temp.expect('« Annuler » les remet aussi', public.admin_quiz_reports_reopen(v_q) = 2);
  perform pg_temp.expect('un signalement sur une question déjà écartée ne demande rien',
    jsonb_array_length(public.admin_quiz_reports()) = 0);

  -- Changer le niveau d'une question signalée une fois.
  v_q := v_ids[2];
  v_run := pg_temp.start('daily') -> 'run';
  perform pg_temp.answer(v_run, v_q, true);
  perform public.quiz_report(v_q, 'other', 'Trop facile.');
  update public.quiz_questions set level = 3 where id = v_q;
  perform pg_temp.expect('changer le niveau ne règle pas un signalement', jsonb_array_length(public.admin_quiz_reports()) = 1);
  perform pg_temp.expect('ni n''efface les totaux', exists (select 1 from public.quiz_tallies where question_id = v_q));
  update public.quiz_questions set prompt = prompt || ' Vraiment ?' where id = v_q;
  perform pg_temp.expect('la réécrire règle les signalements et repart de zéro',
    jsonb_array_length(public.admin_quiz_reports()) = 0 and not exists (select 1 from public.quiz_tallies where question_id = v_q));

  -- Deux questions tranchées au même instant : « Annuler » n'en remet qu'une.
  update public.quiz_reports set settled_at = public.quiz_now();
  perform public.admin_quiz_reports_reopen(v_ids[1]);
  perform pg_temp.expect('« Annuler » ne touche pas aux signalements d''une autre question',
    (select bool_and((settled_at is null) = (question_id = v_ids[1])) and count(distinct question_id) = 2
     from public.quiz_reports where question_id = any (v_ids)));
  update public.quiz_reports set settled_at = public.quiz_now();

  -- Vingt par jour.
  v_many := array(select id from public.quiz_questions where status = 'ready' and id <> all (v_ids) limit 21);
  insert into public.quiz_memory (user_id, question_id, last_right) select v_bob, unnest(v_many), true on conflict do nothing;
  perform pg_temp.as_member(v_bob);
  delete from public.quiz_reports where user_id = v_bob;
  for i in 1..20 loop v := public.quiz_report(v_many[i], 'other'); end loop;
  perform pg_temp.expect('vingt signalements dans la journée : reçus', v = '{"ok": true}', v::text);
  perform pg_temp.expect('le vingt et unième : refusé', public.quiz_report(v_many[21], 'other') ->> 'error' = 'quiz_report_too_many');
  perform pg_temp.expect('corriger un des vingt reste possible', public.quiz_report(v_many[20], 'unclear') = '{"ok": true}');
  perform pg_temp.at('2027-03-16 12:01');
  perform pg_temp.expect('le lendemain, on peut de nouveau', public.quiz_report(v_many[21], 'other') = '{"ok": true}');
end $$;

-- ─── 7. Ce qui suit le compte ────────────────────────────────────────────

do $$
declare
  v_ana  uuid := pg_temp.member('c58.fani');
  v_new  uuid := pg_temp.account();
  v_run  jsonb;
  v_day  jsonb;
  v_ids  uuid[];
  v      jsonb;
  v_c    jsonb;
  v_q    uuid;
  v_text text;
  v_n    int;
  v_at   timestamptz;
begin
  perform pg_temp.at('2027-03-20 12:00');
  perform pg_temp.as_member(v_ana);

  -- L'avancée d'un thème.
  perform pg_temp.play(pg_temp.start('theme', 'jeux_video', 2, 1) -> 'run', 3);
  perform pg_temp.at('2027-03-20 12:10');
  perform pg_temp.play(pg_temp.start('theme', 'jeux_video', 1, 1) -> 'run', 2);
  perform pg_temp.at('2027-03-20 12:20');
  v_run := pg_temp.start('theme', 'jeux_video', 1, 2) -> 'run';
  perform pg_temp.answer(v_run, (pg_temp.ids(v_run))[1], true);
  select t into v from jsonb_array_elements(public.quiz_home() -> 'themes') t where t ->> 'key' = 'jeux_video';
  perform pg_temp.expect('le thème : deux étapes finies, et le niveau où l''on était',
    v @> '{"done": 2, "last_level": 1}', v::text);
  perform pg_temp.expect('le niveau : l''étape finie, son score, et l''étape commencée',
    v -> 'levels' -> 0 @> '{"level": 1, "done": 1, "best": [{"score": 6, "total": 8}], "started": [{"step": 2, "answered": 1}]}', v::text);
  perform pg_temp.at('2027-03-20 12:30');
  perform pg_temp.play(pg_temp.start('theme', 'jeux_video', 1, 1) -> 'run', 0);
  select t into v from jsonb_array_elements(public.quiz_home() -> 'themes') t where t ->> 'key' = 'jeux_video';
  perform pg_temp.expect('rejouée en mieux : le meilleur score, et pas une étape de plus',
    v -> 'levels' -> 0 @> '{"done": 1, "best": [{"score": 8}]}', v::text);
  perform pg_temp.at('2027-03-20 12:40');
  perform pg_temp.play(pg_temp.start('theme', 'jeux_video', 1, 1) -> 'run', 5);
  select t into v from jsonb_array_elements(public.quiz_home() -> 'themes') t where t ->> 'key' = 'jeux_video';
  perform pg_temp.expect('rejouée en moins bien : le meilleur reste', v -> 'levels' -> 0 -> 'best' -> 0 ->> 'score' = '8', v::text);

  -- L'export.
  v_q := (pg_temp.ids(v_run))[1];
  perform public.quiz_report(v_q, 'other', 'Mon mot.');
  v_run := pg_temp.start('theme', 'cinema', 2, 1) -> 'run';
  v := public.my_quiz_export();
  perform pg_temp.expect('l''export : six parties, les réponses données, le signalement',
    jsonb_array_length(v -> 'runs') = 6
    and (select sum(jsonb_array_length(r -> 'answers')) from jsonb_array_elements(v -> 'runs') r) = 33
    and v -> 'reports' -> 0 ->> 'note' = 'Mon mot.', v::text);
  perform pg_temp.expect('l''export ne montre pas les questions pas encore répondues',
    v::text not like '%' || (select prompt from public.quiz_questions where id = (pg_temp.ids(v_run))[2]) || '%');
  perform pg_temp.as_member(v_new);
  perform pg_temp.expect('l''export d''un autre est vide', public.my_quiz_export() @> '{"runs": [], "reports": []}'
    and jsonb_array_length(public.my_quiz_export() -> 'runs') + jsonb_array_length(public.my_quiz_export() -> 'reports') = 0);
  perform pg_temp.expect('et ses thèmes sont à zéro',
    (select bool_and((t ->> 'done')::int = 0 and t ->> 'last_at' is null)
     from jsonb_array_elements(public.quiz_home() -> 'themes') t));

  -- Un compte récupéré. Les deux ont joué le même jour, et commencé la même étape.
  v_day := pg_temp.start('daily') -> 'run';
  perform pg_temp.answer(v_day, (pg_temp.ids(v_day))[1], false);
  v_c := pg_temp.start('theme', 'jeux_video', 1, 1) -> 'run';
  perform pg_temp.play(v_c);
  perform pg_temp.start('theme', 'jeux_video', 1, 2);
  perform pg_temp.as_member(v_ana);
  perform pg_temp.at('2027-03-20 13:00');
  v_day := pg_temp.start('daily') -> 'run';
  perform pg_temp.play(v_day);
  v_ids := pg_temp.ids(v_day);
  select count(distinct question_id) into v_n from public.quiz_memory where user_id in (v_ana, v_new);
  perform public.carry_account_rows(v_ana, v_new);
  perform pg_temp.expect('compte récupéré : plus rien sur l''ancien',
    not exists (select 1 from public.quiz_runs where user_id = v_ana)
    and not exists (select 1 from public.quiz_memory where user_id = v_ana)
    and not exists (select 1 from public.quiz_reports where user_id = v_ana));
  perform pg_temp.expect('une seule partie du jour : celle qui était finie',
    (select count(*) = 1 and bool_and(id = (v_day ->> 'id')::uuid) from public.quiz_runs where user_id = v_new and kind = 'daily'));
  perform pg_temp.expect('les étapes des deux comptes, et la même commencée deux fois n''y est qu''une',
    (select count(*) filter (where finished_at is not null) = 5 and count(*) filter (where finished_at is null) = 2
     from public.quiz_runs where user_id = v_new and kind = 'theme'));
  perform pg_temp.expect('la mémoire des deux, et la plus récente des deux quand elles se contredisent',
    (select count(*) = v_n from public.quiz_memory where user_id = v_new)
    and (select last_right from public.quiz_memory where user_id = v_new and question_id = v_ids[1]));
  perform pg_temp.expect('et le signalement', exists (select 1 from public.quiz_reports where user_id = v_new and question_id = v_q));

  -- L'inverse : le compte d'arrivée a fini, l'ancien non.
  perform pg_temp.as_member(v_ana);
  perform pg_temp.start('daily');
  perform public.carry_account_rows(v_ana, v_new);
  perform pg_temp.expect('une partie commencée n''efface pas une partie finie',
    (select bool_and(id = (v_day ->> 'id')::uuid) from public.quiz_runs where user_id = v_new and kind = 'daily'));

  -- Deux parties du même jour finies, et une mémoire plus vieille que l'autre.
  perform pg_temp.play(pg_temp.start('daily') -> 'run', 8);
  update public.quiz_memory set last_at = public.quiz_now() - interval '1 day' where user_id = v_ana;
  perform public.carry_account_rows(v_ana, v_new);
  perform pg_temp.expect('deux finies le même jour : celle du compte d''arrivée',
    (select count(*) = 1 and bool_and(id = (v_day ->> 'id')::uuid) from public.quiz_runs where user_id = v_new and kind = 'daily'));
  perform pg_temp.expect('une mémoire plus vieille n''écrase pas la récente',
    (select bool_and(last_right) from public.quiz_memory where user_id = v_new and question_id = any (v_ids)));

  -- Supprimer son compte.
  delete from auth.users where id = v_new;
  perform pg_temp.expect('compte supprimé : parties, mémoire et signalements partent avec',
    not exists (select 1 from public.quiz_runs where user_id = v_new)
    and not exists (select 1 from public.quiz_memory where user_id = v_new)
    and not exists (select 1 from public.quiz_reports where user_id = v_new));
  perform pg_temp.expect('les totaux restent, sans nom', (select asked >= 1 from public.quiz_tallies where question_id = v_ids[1]));

  -- Le récap Discord.
  perform pg_temp.at('2027-04-20 08:00');
  v_at := public.quiz_now();
  perform pg_temp.expect('récap : personne n''a joué', public.daily_recap_text(v_at, public.daily_recap_figures(v_at)) like '%💡 Quiz finis : **0**%'
    and public.daily_recap_text(v_at, public.daily_recap_figures(v_at)) not like '%quiz du jour%');
  perform pg_temp.at('2027-04-19 20:00');
  for i in 0..1 loop
    perform pg_temp.as_member(pg_temp.account());
    perform pg_temp.play(pg_temp.start('daily') -> 'run', i);
  end loop;
  perform pg_temp.play(pg_temp.start('theme', 'cinema', 1, 1) -> 'run');
  perform pg_temp.start('theme', 'cinema', 1, 2);
  v_text := public.daily_recap_text(v_at, public.daily_recap_figures(v_at));
  perform pg_temp.expect('récap : trois finis, dont deux du jour, et leur moyenne',
    v_text like '%• 💡 Quiz finis : **3**, dont 2 quiz du jour (7,5 sur 8 en moyenne)%', v_text);
  update public.app_config set quiz_enabled = false where id = 1;
  v_text := public.daily_recap_text(v_at, public.daily_recap_figures(v_at));
  perform pg_temp.expect('récap, quiz éteints : pas un mot', v_text not like '%Quiz%' and v_text like '%•%', v_text);
  update public.app_config set quiz_enabled = true where id = 1;
end $$;

-- ─── 8. Le back-office ───────────────────────────────────────────────────

do $$
declare
  v_who  uuid := gen_random_uuid();
  v_day  date;
  v      jsonb;
  v_d    jsonb;
  v_ids  uuid[];
  v_t    text;
  v_q    uuid;
  v_i    uuid;
  v_keys text[];
begin
  perform pg_temp.at('2027-05-03 09:00');
  v_day := public.quiz_today();
  v := public.admin_quiz_days();
  perform pg_temp.expect('sept jours, à partir d''aujourd''hui, huit questions chacun',
    jsonb_array_length(v) = 7 and v -> 0 @> '{"day": "2027-05-03", "is_today": true}'
    and (select bool_and(jsonb_array_length(d -> 'questions') = 8) from jsonb_array_elements(v) d));
  perform pg_temp.as_member(pg_temp.account());
  perform pg_temp.play(pg_temp.start('daily') -> 'run', 1);
  perform pg_temp.as_member(pg_temp.account());
  perform pg_temp.start('daily');
  v := public.admin_quiz_days() -> 0;
  perform pg_temp.expect('aujourd''hui : deux commencés, un fini, sept de moyenne',
    v @> '{"started": 2, "finished": 1, "average": 7.0}', v::text);

  v_d := public.admin_quiz_days() -> 2;
  v_ids := array(select id from public.quiz_questions where status = 'ready' order by random() limit 8);
  v := public.admin_quiz_day_save(v_day + 2, (v_d ->> 'revision')::int, v_ids, v_who);
  perform pg_temp.expect('choisir les huit questions d''un jour qui arrive',
    (select array_agg((q ->> 'id')::uuid) = v_ids from jsonb_array_elements(v -> 'questions') q)
    and v ->> 'composed_by' = v_who::text and (v ->> 'revision')::int = (v_d ->> 'revision')::int + 1);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, %s, %L, %L)', v_day + 2, v_d ->> 'revision', v_ids, v_who));
  perform pg_temp.expect('changé entre-temps par quelqu''un d''autre : refusé', v_t = 'quiz_day_changed', v_t);
  v := public.admin_quiz_day_save(v_day + 2, (v ->> 'revision')::int, null, v_who);
  perform pg_temp.expect('ou laisser la base recomposer', v ->> 'composed_by' is null
    and (select array_agg((q ->> 'id')::uuid) <> v_ids from jsonb_array_elements(v -> 'questions') q));
  v := public.admin_quiz_day_save(v_day + 7, null, v_ids, v_who);
  perform pg_temp.expect('préparer un jour plus lointain, que la liste ne montre pas encore',
    v ->> 'day' = (v_day + 7)::text and jsonb_array_length(public.admin_quiz_days()) = 7);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, 1, %L, %L)', v_day, v_ids, v_who));
  perform pg_temp.expect('aujourd''hui ne se change plus', v_t = 'quiz_day_started', v_t);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, null, %L, %L)', v_day + 41, v_ids[1:7], v_who));
  perform pg_temp.expect('sept questions : refusé', v_t = 'quiz_day_needs_eight', v_t);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, null, %L, %L)', v_day + 41, v_ids[1:7] || v_ids[1], v_who));
  perform pg_temp.expect('deux fois la même : refusé', v_t = 'quiz_day_needs_eight', v_t);
  v_q := (select id from public.quiz_questions where status = 'discarded' limit 1);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, null, %L, %L)', v_day + 41, v_ids[1:7] || v_q, v_who));
  perform pg_temp.expect('une question qui n''est pas prête : refusé', v_t = 'quiz_day_needs_eight', v_t);
  v_t := pg_temp.attempt(format('select public.admin_quiz_day_save(%L, null, %L, null)', v_day + 41, v_ids));
  perform pg_temp.expect('un choix sans auteur : refusé', v_t = 'quiz_day_needs_author', v_t);

  -- De quoi remplacer une question.
  v_d := public.admin_quiz_days() -> 3;
  v_q := (v_d #>> '{questions,0,id}')::uuid;
  v := public.admin_quiz_day_search(v_day + 3, v_q);
  perform pg_temp.expect('vingt propositions au plus, prêtes, et aucune déjà dans ce quiz',
    jsonb_array_length(v -> 'questions') = 20
    and (v ->> 'total')::int = (select count(*) - 8 from public.quiz_questions where status = 'ready')
    and not exists (
      select 1 from jsonb_array_elements(v -> 'questions') x
      where exists (select 1 from jsonb_array_elements(v_d -> 'questions') o where o ->> 'id' = x ->> 'id')
         or (select status from public.quiz_questions where id = (x ->> 'id')::uuid) <> 'ready'));
  perform pg_temp.expect('celles que la composition prendrait d''abord',
    (select array_agg(((x ->> 'recent')::boolean, (x ->> 'twin')::boolean) order by o)
            = array_agg(((x ->> 'recent')::boolean, (x ->> 'twin')::boolean)
                        order by (x ->> 'recent')::boolean, (x ->> 'twin')::boolean)
     from jsonb_array_elements(v -> 'questions') with ordinality as e(x, o)));
  v := public.admin_quiz_day_search(v_day + 3, v_q, 'cinema', 2);
  perform pg_temp.expect('dans un rayon et à un niveau',
    (v ->> 'total')::int > 0 and (
      select bool_and(q.level = 2 and exists (
        select 1 from public.quiz_question_tags l where l.question_id = q.id and l.tag_key = 'cinema'))
      from jsonb_array_elements(v -> 'questions') x
      join public.quiz_questions q on q.id = (x ->> 'id')::uuid));
  v_ids := array(select (x ->> 'id')::uuid from jsonb_array_elements(public.admin_quiz_days() -> 4 -> 'questions') x);
  select public.admin_quiz_day_search(v_day + 3, v_q, null, null, q.search) into v
  from public.quiz_questions q where q.id = v_ids[1];
  perform pg_temp.expect('une question du lendemain se trouve, avec sa date',
    v #>> '{questions,0,id}' = v_ids[1]::text and v #>> '{questions,0,next_day}' = (v_day + 4)::text
    and (v #>> '{questions,0,recent}')::boolean, v::text);

  -- L'ordre et les avertissements, sur neuf questions montées pour ça. Le quiz du
  -- 1er mars 2028 : la 1 à remplacer, la 2 et la 3 qui y restent.
  v_ids := pg_temp.seed(array['internet'], 2, 17);
  update public.quiz_questions q set prompt = 'Montage ' || o || ' ?',
         good = case o when 4 then 'l''ÉTOILE noire' when 2 then 'L''étoile noire'
                       when 5 then 'Le Phare' when 1 then 'Le phare' else q.good end
  from unnest(v_ids) with ordinality x(id, o) where x.id = q.id and o <= 9;
  v_q := pg_temp.item('Œuvre du montage'); v_i := pg_temp.item('Œuvre de la sortante');
  insert into public.quiz_question_items (question_id, item_id) values
    (v_ids[3], v_q), (v_ids[6], v_q), (v_ids[1], v_i), (v_ids[7], v_i);
  -- Les jours : 1 à 3 et cinq autres le 1er mars, la 8 à quarante et dix jours
  -- avant, quinze et quatre-vingts après, la 9 à soixante, la 5 à cinquante-neuf.
  insert into public.quiz_days (day, question_ids)
  select date '2028-03-01' + d, array[q] || v_fill
  from (select array(select id from public.quiz_questions where status = 'ready' and id <> all (v_ids)
                     order by id limit 7) as v_fill) f,
       (values (-40, v_ids[8]), (-10, v_ids[8]), (15, v_ids[8]), (80, v_ids[8]),
               (60, v_ids[9]), (59, v_ids[5])) as x(d, q);
  insert into public.quiz_days (day, question_ids) values (date '2028-03-01', v_ids[1:3] || v_ids[10:14]);
  v := public.admin_quiz_day_search('2028-03-01', v_ids[1], null, null, '%montage%');
  perform pg_temp.expect('les propositions : jamais prévue, puis la plus lointaine, puis la même œuvre ou la même réponse, les récentes en dernier',
    (v ->> 'total')::int = 6
    and (select array_agg(x ->> 'prompt' order by o) from jsonb_array_elements(v -> 'questions') with ordinality as e(x, o))
        in (array['Montage 7 ?', 'Montage 9 ?', 'Montage 4 ?', 'Montage 6 ?', 'Montage 5 ?', 'Montage 8 ?'],
            array['Montage 7 ?', 'Montage 9 ?', 'Montage 6 ?', 'Montage 4 ?', 'Montage 5 ?', 'Montage 8 ?']), v::text);
  perform pg_temp.expect('la même réponse ou la même œuvre se dit, celle qu''on remplace ne compte pas',
    (select array_agg(x ->> 'prompt' order by x ->> 'prompt') from jsonb_array_elements(v -> 'questions') x
     where (x ->> 'twin')::boolean) = array['Montage 4 ?', 'Montage 6 ?'], v::text);
  perform pg_temp.expect('récente : à moins de soixante jours, avant ou après',
    (select array_agg(x ->> 'prompt' order by x ->> 'prompt') from jsonb_array_elements(v -> 'questions') x
     where (x ->> 'recent')::boolean) = array['Montage 5 ?', 'Montage 8 ?'], v::text);
  perform pg_temp.expect('la dernière sortie et la prochaine, les plus proches du jour',
    (select x ->> 'last_day' = '2028-02-20' and x ->> 'next_day' = '2028-03-16'
     from jsonb_array_elements(v -> 'questions') x where x ->> 'prompt' = 'Montage 8 ?'), v::text);
  delete from public.quiz_days where day >= date '2028-01-01';
  perform pg_temp.retire(v_ids);

  -- L'ordre des thèmes.
  v := public.admin_quiz_board() -> 'themes';
  v_keys := array(select t ->> 'key' from jsonb_array_elements(v) with ordinality x(t, o) order by o desc);
  perform public.admin_quiz_themes_sort(v_keys);
  perform pg_temp.expect('ranger les thèmes',
    array(select t ->> 'key' from jsonb_array_elements(public.admin_quiz_board() -> 'themes') with ordinality x(t, o) order by o) = v_keys
    and public.quiz_home() -> 'themes' -> 0 ->> 'key' = 'emojis');
  v_t := pg_temp.attempt(format('select public.admin_quiz_themes_sort(%L)', v_keys[2:]));
  perform pg_temp.expect('une liste incomplète : refusée', v_t = 'quiz_themes_incomplete', v_t);

  -- Le vrai niveau.
  delete from public.quiz_tallies;
  v_ids := array(select id from public.quiz_questions where status = 'ready' and level = 2 limit 6);
  insert into public.quiz_tallies (question_id, asked, got_right) values
    (v_ids[1], 40, 30), (v_ids[2], 100, 39), (v_ids[3], 100, 40), (v_ids[4], 29, 29), (v_ids[5], 1000, 749), (v_ids[6], 30, 11);
  v := public.admin_quiz_levels();
  perform pg_temp.expect('le vrai niveau : seules celles qui ne collent pas, après trente réponses',
    jsonb_array_length(v) = 3
    and v @> jsonb_build_array(jsonb_build_object('id', v_ids[1], 'suggested', 1),
                               jsonb_build_object('id', v_ids[2], 'suggested', 3),
                               jsonb_build_object('id', v_ids[6], 'suggested', 3)), v::text);
  update public.quiz_questions set reviewed_at = now(), reviewed_by = v_who where id = v_ids[1];
  perform public.admin_quiz_set_level(v_ids[1], (select revision from public.quiz_questions where id = v_ids[1]), 1);
  perform pg_temp.expect('changer le niveau : la relecture reste, la suggestion disparaît',
    (select level = 1 and status = 'ready' and reviewed_by = v_who from public.quiz_questions where id = v_ids[1])
    and jsonb_array_length(public.admin_quiz_levels()) = 2);
  v_t := pg_temp.attempt(format('select public.admin_quiz_set_level(%L, 0, 2)', v_ids[1]));
  perform pg_temp.expect('une question changée entre-temps : refusé', v_t = 'quiz_question_changed', v_t);
end $$;

-- ─── 9. Les droits, et les garde-fous des tables ─────────────────────────

do $$
declare
  v_text text;
  v_open text[] := array['quiz_home', 'quiz_start', 'quiz_answer', 'quiz_review', 'quiz_report', 'my_quiz_export'];
  v_team text[] := array['admin_quiz_days', 'admin_quiz_day_save', 'admin_quiz_themes_sort', 'admin_quiz_reports',
                         'admin_quiz_levels', 'admin_quiz_set_level', 'admin_quiz_day_search', 'admin_quiz_reports_reopen',
                         'admin_quiz_board', 'admin_quiz_theme', 'admin_quiz_step', 'admin_quiz_step_search',
                         'admin_quiz_step_create', 'admin_quiz_step_questions', 'admin_quiz_step_fill', 'admin_quiz_step_name',
                         'admin_quiz_step_release', 'admin_quiz_step_delete', 'admin_quiz_theme_open', 'admin_quiz_releases_shift'];
  v_in   text[] := array['quiz_open', 'quiz_now', 'quiz_today', 'quiz_ids_ok', 'quiz_shelves', 'quiz_pick', 'quiz_day_compose',
                         'quiz_day_ready', 'quiz_days_prepare', 'quiz_run_save', 'quiz_steps_ranked', 'quiz_step_fixed',
                         'quiz_step_pick', 'quiz_step_ready', 'quiz_steps_repair', 'quiz_step_figures', 'quiz_step_json', 'quiz_step_lock',
                         'quiz_member_day', 'quiz_run_refresh', 'quiz_run_json', 'quiz_player_day', 'quiz_question_decided',
                         'quiz_carry', 'daily_recap_quiz_counts', 'admin_quiz_day_json', 'carry_account_rows',
                         'daily_recap_figures', 'daily_recap_text'];
begin
  select string_agg(format('%s %s', r, p.proname), ', ') into v_text
  from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) r
  where p.pronamespace = 'public'::regnamespace and p.proname = any (v_open || v_team || v_in)
    and has_function_privilege(r, p.oid, 'execute') <> case
      when p.proname = 'quiz_home' then r <> 'service_role'
      when p.proname = any (v_open) then r = 'authenticated'
      when p.proname = any (v_team) then r = 'service_role'
      else has_function_privilege(r, p.oid, 'execute') and p.proname in ('daily_recap_figures', 'daily_recap_text', 'carry_account_rows') and r = 'service_role'
    end;
  perform pg_temp.expect('chaque fonction ouverte à qui de droit, et à personne d''autre', v_text is null, v_text);
  select string_agg(n, ', ') into v_text from unnest(v_open || v_team || v_in) n
  where not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = n);
  perform pg_temp.expect('elles sont toutes là', v_text is null, v_text);
  select string_agg(p.proname, ', ') into v_text from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname = any (v_open || v_team || v_in) and p.proname <> 'quiz_now'
    and p.proconfig is distinct from array['search_path=""'];
  perform pg_temp.expect('toutes avec un chemin vide', v_text is null, v_text);

  select string_agg(format('%s %s', r, c.relname), ', ') into v_text
  from pg_class c cross join unnest(array['anon', 'authenticated', 'service_role']) r
  where c.relnamespace = 'public'::regnamespace
    and c.relname in ('quiz_days', 'quiz_themes', 'quiz_steps', 'quiz_runs', 'quiz_memory', 'quiz_tallies', 'quiz_reports')
    and (has_table_privilege(r, c.oid, 'select,insert,update,delete') or not c.relrowsecurity);
  perform pg_temp.expect('les sept tables : fermées à tous, back-office compris', v_text is null, v_text);

  perform pg_temp.expect('deux parties du même jour pour un compte : impossible', pg_temp.attempt(
    'insert into public.quiz_runs (user_id, kind, day, question_ids, picked, rights, fixed)
     select r.user_id, r.kind, r.day, r.question_ids, r.picked, r.rights, r.fixed
     from public.quiz_runs r where r.kind = ''daily'' limit 1') = 'quiz_runs_one_a_day');
  perform pg_temp.expect('un score sans partie finie : impossible', pg_temp.attempt(
    'update public.quiz_runs set score = 3 where finished_at is null') = 'quiz_run_score');
  perform pg_temp.expect('la tâche de la base est là, une seule fois',
    (select count(*) = 1 from cron.job where jobname = 'quiz-days'));
end $$;

-- Par les vrais rôles de l'API.
grant execute on all functions in schema pg_temp to anon, authenticated;
set local role anon;
select pg_temp.expect('sans compte, par l''API : l''onglet répond', (public.quiz_home() ->> 'open')::boolean) \g /dev/null
select pg_temp.expect('sans compte, par l''API : jouer est fermé',
  pg_temp.attempt('select public.quiz_start(''daily'')') like 'permission denied%') \g /dev/null
select pg_temp.expect('sans compte, par l''API : les tables aussi',
  pg_temp.attempt('select 1 from public.quiz_days') like 'permission denied%') \g /dev/null
reset role;
select pg_temp.as_member(pg_temp.account()) \g /dev/null
set local role authenticated;
select pg_temp.expect('avec un compte, par l''API : on joue', public.quiz_start('daily') ? 'run') \g /dev/null
select pg_temp.expect('avec un compte, par l''API : la réserve et les parties restent fermées',
  pg_temp.attempt('select good from public.quiz_questions') like 'permission denied%'
  and pg_temp.attempt('select 1 from public.quiz_runs') like 'permission denied%'
  and pg_temp.attempt('select public.quiz_day_ready(current_date)') like 'permission denied%'
  and pg_temp.attempt('select public.quiz_run_json(gen_random_uuid())') like 'permission denied%') \g /dev/null
reset role;

-- ─── 10. Le cosplay dans son thème ───────────────────────────────────────

do $$
declare
  v_all     uuid[] := array(select q.id from public.quiz_questions q where q.status = 'ready');
  v_cosplay uuid;
  v_manga   uuid;
begin
  -- Rien d'autre dans la réserve : chaque tirage n'a que ces deux-là.
  perform pg_temp.retire(v_all);
  v_cosplay := (pg_temp.seed(array['cosplay', 'manga_anime'], 1, 1))[1];

  perform pg_temp.expect('le cosplay est une étiquette à part',
    (select apart from public.quiz_tags where key = 'cosplay')
    and not exists (select 1 from public.quiz_tags where apart and key <> 'cosplay'));
  perform pg_temp.expect('une question de cosplay reste à part, hors de son thème',
    public.quiz_kept_apart(v_cosplay, 'manga_anime') and public.quiz_kept_apart(v_cosplay, null)
    and not public.quiz_kept_apart(v_cosplay, 'cosplay'));

  perform pg_temp.expect('le quiz du jour ne tire pas le cosplay sous Manga et animé',
    public.quiz_pick('manga_anime', 1, '2029-03-01', '{}') is null);
  perform pg_temp.expect('une étape de Manga et animé non plus',
    public.quiz_step_pick('manga_anime', 1, '{}') is null);
  perform pg_temp.expect('une étape de Cosplay, si',
    public.quiz_step_pick('cosplay', 1, '{}') = v_cosplay);

  v_manga := (pg_temp.seed(array['manga_anime'], 1, 1))[1];
  perform pg_temp.expect('une question de manga, elle, sort dans les deux',
    public.quiz_pick('manga_anime', 1, '2029-03-01', '{}') = v_manga
    and public.quiz_step_pick('manga_anime', 1, '{}') = v_manga
    and not public.quiz_kept_apart(v_manga, null));
end $$;

-- ─── Le décompte ─────────────────────────────────────────────────────────

do $$
declare
  v_total int;
  v_bad   int;
begin
  select count(*), count(*) filter (where not ok) into v_total, v_bad from pg_temp.tally;
  if v_bad = 0 then
    raise notice '% contrôles tenus, aucun manqué', v_total;
  else
    raise warning '% contrôles, dont % manqués', v_total, v_bad;
  end if;
end $$;

rollback;
