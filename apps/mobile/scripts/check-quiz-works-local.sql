-- Contrôles « le quiz d'une œuvre » et « le quiz d'un bento », chantier 60.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui et peut se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-quiz-works-local.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Pour la production, en lecture
-- seule : `check-quiz-works.sql`. Les quiz du jour et les thèmes ont les leurs :
-- `check-quiz-local.sql`.
--
-- Les questions d'essai sont inventées : le dépôt est public (57-D18). Celles
-- de la base locale sont mises de côté le temps du contrôle.
--
-- Ce que ces contrôles gardent, §3 et §5 de la spécification :
--
--   1. composer : huit par huit, les inédites d'abord, jamais une réponse
--      donnée par le titre ou par une question d'avant ;
--   2. la page : ce qui se montre, à qui, et dans quel état ;
--   3. jouer une œuvre : l'ordre, la reprise, la réparation, la série ;
--   4. le quiz d'un bento ;
--   5. ce qui suit un compte, une fiche fusionnée, un bento supprimé ;
--   6. le back-office ;
--   7. les droits.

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

-- La base locale a ses questions, ses parties et ses œuvres.
select pg_temp.retire(array(select id from public.quiz_questions)) \g /dev/null
delete from public.quiz_runs;
delete from public.quiz_days;
delete from public.quiz_steps;
delete from public.quiz_works;
update public.quiz_themes set opens_at = null;
update public.app_config set quiz_enabled = true, streak_enabled = true, quiz_works_enabled = false where id = 1;
select pg_temp.at('2027-03-10 12:00') \g /dev/null

create function pg_temp.item(p_title text, p_type text default 'series') returns uuid language sql as $$
  insert into public.items (title, type_id, external_source, status)
  select p_title, t.id, 'admin', 'validated' from public.item_types t where t.key = p_type
  returning id;
$$;
-- N questions prêtes sur une fiche.
create function pg_temp.about(p_item uuid, p_count int, p_level int default 1, p_tag text default 'series_tele')
returns uuid[] language plpgsql as $$
declare v_ids uuid[] := pg_temp.seed(array[p_tag], p_level, p_count);
begin
  insert into public.quiz_question_items (question_id, item_id) select x, p_item from unnest(v_ids) x;
  return v_ids;
end $$;
create function pg_temp.save(p_name text, p_items uuid[], p_id uuid default null, p_cover uuid default null)
returns uuid language sql as $$
  select (public.admin_quiz_work_save(p_id, (select w.revision from public.quiz_works w where w.id = p_id),
            p_name, p_items, p_cover, gen_random_uuid()) ->> 'id')::uuid;
$$;
create function pg_temp.step_ids(p_work uuid, p_step int) returns uuid[] language sql as $$
  select s.question_ids from public.quiz_work_steps s where s.work_id = p_work and s.step = p_step;
$$;
create function pg_temp.steps(p_work uuid) returns int language sql as $$
  select count(*)::int from public.quiz_work_steps s where s.work_id = p_work;
$$;
-- Une œuvre telle que l'app la reçoit ; vide si elle n'y est pas.
create function pg_temp.work(p_id uuid) returns jsonb language sql as $$
  select w from jsonb_array_elements(public.quiz_works_home() -> 'works') w where w ->> 'id' = p_id::text;
$$;
create function pg_temp.bento(p_user uuid, p_items uuid[], p_published boolean default true, p_primary boolean default true)
returns uuid language plpgsql as $$
declare v_id uuid; v_item uuid; v_case int := 0;
begin
  insert into public.bentos (user_id, slug, is_primary)
  values (p_user, 'controle-' || left(md5(random()::text), 8), p_primary) returning id into v_id;
  -- Les cases n'ont pas toutes le bon genre : seul leur contenu compte ici.
  set local session_replication_role = replica;
  foreach v_item in array p_items loop
    insert into public.bento_items (bento_id, category_id, item_id)
    select v_id, c.id, v_item from public.bento_categories c order by c.id offset v_case limit 1;
    v_case := v_case + 1;
  end loop;
  if p_published then update public.bentos set published_at = now() where id = v_id; end if;
  set local session_replication_role = origin;
  return v_id;
end $$;

-- ─── 1. Composer ─────────────────────────────────────────────────────────

do $$
declare
  v_a    uuid := pg_temp.item('Contrôle A');
  v_b    uuid := pg_temp.item('Contrôle B');
  v_c    uuid := pg_temp.item('Contrôle C', 'film');
  v_old  uuid[];
  v_hard uuid[];
  v_new  uuid[];
  v_ids  uuid[];
  v_id   uuid;
  v_work uuid;
begin
  -- Dix-neuf sur A, dont huit déjà en ligne dans un thème, et cinq sur B.
  v_old := pg_temp.about(v_a, 8, 1);
  insert into public.quiz_steps (theme, level, question_ids, released_at)
  select 'series_tele', 1, v_old, public.quiz_now() - interval '1 day';
  update public.quiz_themes set opens_at = public.quiz_now() - interval '2 days' where tag_key = 'series_tele';
  v_new := pg_temp.about(v_a, 5, 1);
  v_hard := pg_temp.about(v_a, 6, 3);
  v_ids := pg_temp.about(v_b, 5, 2);

  v_work := pg_temp.save('Œuvre d''essai', array[v_a, v_b]);
  perform pg_temp.expect('vingt-quatre questions sur deux fiches : trois étapes', pg_temp.steps(v_work) = 3, pg_temp.steps(v_work)::text);
  perform pg_temp.expect('aucune question deux fois dans une œuvre',
    (select count(*) = 24 and count(distinct x) = 24 from public.quiz_work_steps s, unnest(s.question_ids) x where s.work_id = v_work));
  perform pg_temp.expect('les inédites d''abord : les huit déjà sorties dans un thème attendent la dernière étape',
    (select bool_and(x = any (v_old)) from unnest(pg_temp.step_ids(v_work, 3)) x));
  perform pg_temp.expect('et parmi elles, les plus douces dans la première',
    (select bool_and(x <> all (v_hard)) from unnest(pg_temp.step_ids(v_work, 1)) x)
    and v_new <@ pg_temp.step_ids(v_work, 1));
  perform pg_temp.expect('dans une étape, du plus doux au plus épicé',
    (select array_agg(q.level order by x.pos) = array_agg(q.level order by q.level)
     from unnest(pg_temp.step_ids(v_work, 2)) with ordinality x(id, pos) join public.quiz_questions q using (id)));
  perform pg_temp.expect('recomposer ne change rien', public.quiz_works_compose() = 0 and pg_temp.steps(v_work) = 3);

  perform pg_temp.about(v_b, 7, 2);
  perform pg_temp.expect('sept de plus : pas encore une étape', public.quiz_works_compose() = 0);
  perform pg_temp.about(v_b, 1, 2);
  v_ids := pg_temp.step_ids(v_work, 1) || pg_temp.step_ids(v_work, 2) || pg_temp.step_ids(v_work, 3);
  perform pg_temp.expect('une huitième : une étape de plus, la nuit même', public.quiz_works_compose() = 1 and pg_temp.steps(v_work) = 4);
  perform pg_temp.expect('et les trois premières n''ont pas bougé',
    v_ids = pg_temp.step_ids(v_work, 1) || pg_temp.step_ids(v_work, 2) || pg_temp.step_ids(v_work, 3));

  -- Le titre donne la réponse.
  perform pg_temp.expect('« Titanic » se lit dans « Titanic », « Ghibli » dans « Studio Ghibli », et l''inverse',
    public.quiz_gives_away('Titanic', 'Titanic') and public.quiz_gives_away('Ghibli', 'Studio Ghibli')
    and public.quiz_gives_away('Super Mario Bros.', 'Super Mario') and public.quiz_gives_away('L’Étoile', 'l''etoile noire'));
  perform pg_temp.expect('« or » ne se lit pas dans « Harry Potter », ni « Fort » dans « Fortnite »',
    not public.quiz_gives_away('or', 'Harry Potter or') and not public.quiz_gives_away('Fort', 'Fortnite')
    and not public.quiz_gives_away(null, 'A') and not public.quiz_gives_away('Walter White', null));
  v_ids := pg_temp.about(v_c, 8, 1, 'cinema');
  update public.quiz_questions set good = 'Contrôle C' where id = v_ids[1];
  v_work := pg_temp.save('Contrôle C', array[v_c]);
  perform pg_temp.expect('huit questions dont une que le titre trahit : pas d''étape', pg_temp.steps(v_work) = 0);
  update public.quiz_questions set good = 'Autre chose' where id = v_ids[1];
  perform public.quiz_works_compose();
  perform pg_temp.expect('corrigée : l''étape se fait', pg_temp.steps(v_work) = 1);

  -- Une question qui souffle la réponse d'une autre passe après elle.
  update public.quiz_questions set prompt = 'Que fait Walter Contrôle dans la vie ?', level = 1 where id = v_ids[2];
  update public.quiz_questions set good = 'Walter Contrôle', level = 3 where id = v_ids[3];
  update public.quiz_questions set note = 'Le bateau s''appelle Contrôlia.', level = 1 where id = v_ids[4];
  update public.quiz_questions set good = 'Le Contrôlia', level = 2 where id = v_ids[5];
  update public.quiz_questions set good = 'Contrôlia', level = 2 where id = v_ids[6];
  v_old := public.quiz_play_order(v_ids);
  perform pg_temp.expect('l''ordre de jeu garde les huit', v_old @> v_ids and cardinality(v_old) = 8);
  perform pg_temp.expect('une réponse se demande avant l''énoncé qui la donne',
    array_position(v_old, v_ids[3]) < array_position(v_old, v_ids[2]), v_old::text);
  perform pg_temp.expect('et avant la phrase d''après qui la donne',
    array_position(v_old, v_ids[6]) < array_position(v_old, v_ids[4]));
  update public.quiz_questions set prompt = 'Contrôlia et Walter Contrôle ?' where id = v_ids[3];
  update public.quiz_questions set prompt = 'Walter Contrôle sur le Contrôlia ?' where id = v_ids[6];
  perform pg_temp.expect('deux qui se trahissent l''une l''autre : elles se jouent quand même',
    cardinality(public.quiz_play_order(v_ids)) = 8);
end $$;

-- ─── 2. La page ──────────────────────────────────────────────────────────

create temp table x (k text primary key, v uuid, j jsonb) on commit drop;

do $$
declare
  v_work  uuid := (select id from public.quiz_works where name = 'Œuvre d''essai');
  v_other uuid := (select id from public.quiz_works where name = 'Contrôle C');
  v_a     uuid := (select id from public.items where title = 'Contrôle A');
  v_c     uuid := (select id from public.items where title = 'Contrôle C');
  v_popy  uuid := pg_temp.member('controle_popy');
  v_mina  uuid := pg_temp.member('controle_mina');
  v_home  jsonb;
  v_w     jsonb;
  v_bento uuid;
begin
  insert into x values ('work', v_work), ('other', v_other), ('a', v_a), ('c', v_c), ('popy', v_popy), ('mina', v_mina);
  perform pg_temp.as_member(v_popy);
  perform pg_temp.expect('éteint : la page le dit, et rien d''autre', public.quiz_works_home() = '{"open": false}');
  perform pg_temp.expect('éteint : jouer est refusé', public.quiz_work_start(v_work, 1) ->> 'error' = 'quiz_closed');
  update public.app_config set quiz_works_enabled = true, quiz_enabled = false where id = 1;
  perform pg_temp.expect('allumé sans les quiz : toujours rien', public.quiz_works_home() = '{"open": false}'
    and public.quiz_work_start(v_work, 1) ->> 'error' = 'quiz_closed');
  update public.app_config set quiz_enabled = true where id = 1;

  v_home := public.quiz_works_home();
  v_w := pg_temp.work(v_work);
  perform pg_temp.expect('les deux œuvres y sont, avec leurs étapes et leurs fiches',
    jsonb_array_length(v_home -> 'works') = 2 and (v_w ->> 'steps')::int = 4 and (v_w ->> 'done')::int = 0
    and jsonb_array_length(v_w -> 'items') = 2 and v_w ->> 'shelf' = 'series_tele', v_w::text);
  perform pg_temp.expect('aucune question, aucune réponse ne sort de la page', v_home::text not like '%Juste%'
    and v_home::text not like '%question%');
  perform pg_temp.expect('sans bento : ni « mine », ni mélange', not (v_w ->> 'mine')::boolean and v_home -> 'bento' = 'null');

  v_bento := pg_temp.bento(v_popy, array[v_a], false);
  perform pg_temp.expect('dans un bento pas publié : c''est la mienne, mais personne ne la compte',
    (pg_temp.work(v_work) ->> 'mine')::boolean and (pg_temp.work(v_work) ->> 'members')::int = 0);
  update public.bentos set published_at = now() where id = v_bento;
  perform pg_temp.bento(v_popy, array[v_a], true, false);
  perform pg_temp.bento(v_mina, array[v_a]);
  perform pg_temp.expect('deux membres l''ont, dont un dans deux bentos', (pg_temp.work(v_work) ->> 'members')::int = 2);
  insert into public.hidden_accounts (user_id) values (v_mina);
  perform pg_temp.expect('un compte caché ne se compte pas', (pg_temp.work(v_work) ->> 'members')::int = 1);
  delete from public.hidden_accounts where user_id = v_mina;
  perform pg_temp.expect('la plus mise passe devant', public.quiz_works_home() -> 'works' -> 0 ->> 'id' = v_work::text);

  perform pg_temp.as_member(null);
  perform pg_temp.expect('sans compte : la page répond, rien n''est à soi',
    (public.quiz_works_home() ->> 'open')::boolean and not (pg_temp.work(v_work) ->> 'mine')::boolean);

  update public.items set image_url = 'https://exemple.test/b.jpg', created_at = now() + interval '1 day' where title = 'Contrôle B';
  perform pg_temp.expect('sans couverture choisie : la première fiche qui a une image',
    pg_temp.work(v_work) ->> 'image' = 'https://exemple.test/b.jpg');
  update public.quiz_works set cover_item_id = v_a where id = v_work;
  perform pg_temp.expect('celle que l''équipe choisit passe devant, même sans image', pg_temp.work(v_work) ->> 'cover' = v_a::text);
end $$;

-- ─── 3. Jouer une œuvre ──────────────────────────────────────────────────

do $$
declare
  v_work uuid := (select v from x where k = 'work');
  v_popy uuid := (select v from x where k = 'popy');
  v_mina uuid := (select v from x where k = 'mina');
  v_run  jsonb;
  v_two  jsonb;
  v_last jsonb;
  v_ids  uuid[];
  v_free uuid[];
begin
  perform pg_temp.as_member(v_popy);
  perform pg_temp.expect('l''étape 2 avant la 1 : fermée', public.quiz_work_start(v_work, 2) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.expect('une étape, une œuvre qui n''existent pas : refusées',
    public.quiz_work_start(v_work, 9) ->> 'error' = 'quiz_work_closed'
    and public.quiz_work_start(gen_random_uuid(), 1) ->> 'error' = 'quiz_work_closed'
    and public.quiz_work_start(null, null) ->> 'error' = 'quiz_work_closed');

  v_run := public.quiz_work_start(v_work, 1) -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.expect('l''étape 1 : les huit questions de l''étape, dans l''ordre', v_ids = pg_temp.step_ids(v_work, 1));
  perform pg_temp.expect('la partie dit son œuvre et son étape', v_run ->> 'kind' = 'work' and (v_run ->> 'step')::int = 1
    and v_run -> 'work' ->> 'name' = 'Œuvre d''essai' and v_run ->> 'theme' is null, (v_run - 'questions')::text);
  perform pg_temp.expect('les quatre réponses partent, la bonne ne se distingue pas',
    (select bool_and(not q ? 'good' and not q ? 'note' and jsonb_array_length(q -> 'choices') = 4)
     from jsonb_array_elements(v_run -> 'questions') q));
  perform pg_temp.expect('la redemander rend la même partie', public.quiz_work_start(v_work, 1) -> 'run' ->> 'id' = v_run ->> 'id');

  perform pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('la page montre où l''on en est', pg_temp.work(v_work) -> 'started' = '[{"step": 1, "answered": 1}]');

  -- Une question retirée en pleine partie.
  v_free := pg_temp.about((select v from x where k = 'a'), 1, 2);
  perform pg_temp.retire(v_ids[2:2]);
  v_two := public.quiz_work_start(v_work, 1) -> 'run';
  perform pg_temp.expect('une question retirée laisse sa place à une autre de la même œuvre',
    pg_temp.ids(v_two) = v_ids[1:1] || v_free || v_ids[3:8]);
  v_run := v_two;
  v_last := pg_temp.play(v_run, 2);
  perform pg_temp.expect('jouer jusqu''au bout : finie, avec le score du premier coup',
    (v_last ->> 'finished')::boolean and (v_last ->> 'score')::int = (v_run ->> 'total')::int - 1, v_last::text);
  perform pg_temp.expect('finie : la page le compte, et son score',
    (pg_temp.work(v_work) ->> 'done')::int = 1 and jsonb_array_length(pg_temp.work(v_work) -> 'best') = 1
    and pg_temp.work(v_work) -> 'started' = '[]');
  perform pg_temp.expect('une étape d''œuvre fait la journée de la série',
    exists (select 1 from public.streak_days d where d.user_id = v_popy and d.day = public.quiz_today() and d.source = 'quiz'));
  perform pg_temp.expect('l''étape 2 est ouverte', public.quiz_work_start(v_work, 2) ? 'run');
  perform pg_temp.expect('rejouer la 1 : une partie neuve', public.quiz_work_start(v_work, 1) -> 'run' ->> 'id' <> v_run ->> 'id');
  perform pg_temp.expect('revoir la partie finie', public.quiz_review((v_run ->> 'id')::uuid) -> 'run' ->> 'kind' = 'work');

  perform pg_temp.as_member(v_mina);
  perform pg_temp.expect('l''avancée d''un autre ne compte pas', (pg_temp.work(v_work) ->> 'done')::int = 0
    and public.quiz_work_start(v_work, 2) ->> 'error' = 'quiz_step_locked');
  perform pg_temp.expect('la partie d''un autre ne se lit pas', public.quiz_review((v_run ->> 'id')::uuid) ->> 'error' = 'quiz_run_not_found');

  -- La réparation, la même pour tous.
  v_ids := pg_temp.step_ids(v_work, 3);
  v_free := pg_temp.about((select v from x where k = 'a'), 1, 2);
  perform pg_temp.retire(v_ids[4:4]);
  perform public.quiz_works_compose();
  perform pg_temp.expect('une question retirée d''une étape que personne ne joue est remplacée la nuit, à sa place',
    (pg_temp.step_ids(v_work, 3))[4] = v_free[1] and (select repaired_at is not null from public.quiz_work_steps where work_id = v_work and step = 3));
  perform pg_temp.retire(v_ids[5:5]);
  perform pg_temp.expect('sans remplaçante : l''étape garde la place et se joue à sept',
    cardinality(public.quiz_work_step_ready((select id from public.quiz_work_steps where work_id = v_work and step = 3))) = 7
    and cardinality(pg_temp.step_ids(v_work, 3)) = 8);

  perform pg_temp.as_member(null);
  perform pg_temp.expect('sans compte : jouer demande une session',
    pg_temp.attempt(format('select public.quiz_work_start(%L, 1)', v_work)) = 'quiz_needs_session');
end $$;

-- ─── 4. Le quiz d'un bento ───────────────────────────────────────────────

do $$
declare
  v_work  uuid := (select v from x where k = 'work');
  v_a     uuid := (select v from x where k = 'a');
  v_b     uuid := (select id from public.items where title = 'Contrôle B');
  v_popy  uuid := (select v from x where k = 'popy');
  v_lea   uuid := pg_temp.member('controle_lea');
  v_d     uuid := pg_temp.item('Contrôle D', 'film');
  v_e     uuid := pg_temp.item('Contrôle E', 'song');
  v_none  uuid := pg_temp.item('Contrôle vide', 'book');
  v_qd    uuid[] := pg_temp.about((select id from public.items where title = 'Contrôle D'), 3, 1, 'cinema');
  v_qe    uuid[] := pg_temp.about((select id from public.items where title = 'Contrôle E'), 2, 1, 'musique');
  v_bento uuid;
  v_draft uuid;
  v_thin  uuid;
  v_run   jsonb;
  v_two   jsonb;
  v_ids   uuid[];
  v_seen  uuid[];
  v_last  jsonb;
begin
  v_bento := pg_temp.bento(v_lea, array[v_a, v_d, v_e, v_none]);
  v_draft := pg_temp.bento(v_lea, array[v_a, v_d], false, false);
  v_thin := pg_temp.bento(v_lea, array[v_d, v_e], true, false);
  insert into x values ('lea', v_lea), ('bento', v_bento), ('draft', v_draft);

  perform pg_temp.as_member(v_popy);
  perform pg_temp.expect('trois cases ont des questions : la carte le dit',
    public.quiz_bento(v_bento) = jsonb_build_object('bento', v_bento, 'works', 3, 'total', 8, 'answered', null),
    public.quiz_bento(v_bento)::text);
  perform pg_temp.expect('une case ouvre toutes les questions de son œuvre, fiches voisines comprises',
    exists (select 1 from public.quiz_bento_pool(v_bento) p join public.quiz_question_items l using (question_id) where l.item_id = v_b));
  perform pg_temp.expect('cinq questions : pas de quiz', public.quiz_bento(v_thin) is null
    and public.quiz_bento_start(v_thin) ->> 'error' = 'quiz_bento_closed');
  perform pg_temp.expect('une seule œuvre : pas de mélange',
    public.quiz_bento_card((select b.id from public.bentos b where b.user_id = v_popy limit 1), v_popy) is null);
  perform pg_temp.expect('un bento pas publié d''un autre : rien, comme s''il n''existait pas',
    public.quiz_bento(v_draft) is null and public.quiz_bento_start(v_draft) ->> 'error' = 'quiz_bento_closed'
    and public.quiz_bento(gen_random_uuid()) is null);
  insert into public.hidden_accounts (user_id) values (v_lea);
  perform pg_temp.expect('le bento d''un compte caché : rien pour les autres',
    public.quiz_bento(v_bento) is null and public.quiz_bento_start(v_bento) ->> 'error' = 'quiz_bento_closed');
  perform pg_temp.as_member(v_lea);
  perform pg_temp.expect('mais lui le joue toujours', public.quiz_bento(v_bento) is not null);
  perform pg_temp.as_member(v_popy);
  delete from public.hidden_accounts where user_id = v_lea;
  perform pg_temp.expect('montré de nouveau, il revient', public.quiz_bento(v_bento) is not null);

  v_run := public.quiz_bento_start(v_bento) -> 'run';
  v_ids := pg_temp.ids(v_run);
  perform pg_temp.expect('huit questions, de plusieurs cases', cardinality(v_ids) = 8
    and v_ids && v_qd and v_ids && v_qe, v_ids::text);
  perform pg_temp.expect('autant de chaque case que possible : trois, trois et deux',
    (select count(*) from unnest(v_ids) i where i = any (v_qd)) = 3 and (select count(*) from unnest(v_ids) i where i = any (v_qe)) = 2);
  perform pg_temp.expect('la partie dit de qui est le bento', v_run -> 'bento' ->> 'pseudo' = 'controle_lea'
    and not (v_run -> 'bento' ->> 'mine')::boolean and v_run ->> 'kind' = 'bento');
  perform pg_temp.expect('la redemander rend la même', public.quiz_bento_start(v_bento) -> 'run' ->> 'id' = v_run ->> 'id');
  perform pg_temp.answer(v_run, v_ids[1], true);
  perform pg_temp.expect('la carte dit où l''on en est', (public.quiz_bento(v_bento) ->> 'answered')::int = 1);
  perform pg_temp.as_member((select v from x where k = 'mina'));
  perform pg_temp.expect('et pas où en est un autre', public.quiz_bento(v_bento) -> 'answered' = 'null');
  perform pg_temp.as_member(v_popy);

  -- Une question retirée en pleine partie.
  perform pg_temp.retire(v_ids[8:8]);
  v_two := public.quiz_bento_start(v_bento) -> 'run';
  perform pg_temp.expect('une question retirée est remplacée par une autre du bento',
    cardinality(pg_temp.ids(v_two)) = 8 and v_ids[8] <> all (pg_temp.ids(v_two)));
  v_last := pg_temp.play(v_two, 0);
  perform pg_temp.expect('elle se finit, et la carte repart de zéro', (v_last ->> 'finished')::boolean
    and public.quiz_bento(v_bento) -> 'answered' = 'null');
  v_seen := pg_temp.ids(v_two);
  v_two := public.quiz_bento_start(v_bento) -> 'run';
  perform pg_temp.expect('rejouer pose huit autres questions, tant qu''il y en a', not pg_temp.ids(v_two) && v_seen);

  -- Une réponse écrite sur une case.
  update public.quiz_questions set good = 'Contrôle D' where id = v_qd[1];
  perform pg_temp.expect('jamais une question dont la réponse se lit sur une case',
    not exists (select 1 from public.quiz_bento_pool(v_bento) p where p.question_id = v_qd[1]));
  v_ids := pg_temp.about(v_a, 1);
  update public.quiz_questions set good = 'Œuvre d''essai' where id = v_ids[1];
  perform pg_temp.expect('ni une dont la réponse est le nom de l''œuvre d''une case',
    not exists (select 1 from public.quiz_bento_pool(v_bento) p where p.question_id = v_ids[1]));

  -- Deux cases de la même œuvre n'en font qu'une. L'identifiant est le plus
  -- grand possible : une case comptée pour elle-même passerait devant.
  insert into public.quiz_works (id, name) values ('ffffffff-ffff-4fff-bfff-ffffffffffff', 'Œuvre à deux cases');
  insert into public.quiz_work_items (item_id, work_id)
  select i, 'ffffffff-ffff-4fff-bfff-ffffffffffff' from unnest(array[pg_temp.item('Deux cases un'), pg_temp.item('Deux cases deux')]) i;
  perform pg_temp.about(i.id, 6) from public.items i where i.title in ('Deux cases un', 'Deux cases deux');
  perform pg_temp.expect('deux cases de la même œuvre : une seule, pas de mélange', public.quiz_bento_card(
    pg_temp.bento(v_lea, array(select i.id from public.items i where i.title in ('Deux cases un', 'Deux cases deux')), true, false), v_lea) is null);
  perform pg_temp.about(v_none, 1);
  perform pg_temp.expect('une case à une seule question : elle y est, une fois, et les autres complètent',
    (select cardinality(d) = 8 and (select count(*) from unnest(d) i join public.quiz_question_items l on l.question_id = i
                                    where l.item_id = v_none) = 1
     from public.quiz_bento_draw(pg_temp.bento(v_lea, array[v_none, (select i.id from public.items i where i.title = 'Deux cases un')], true, false), v_lea) d));

  perform pg_temp.as_member(v_lea);
  perform pg_temp.expect('le sien, même pas publié, se joue', public.quiz_bento_start(v_draft) -> 'run' -> 'bento' ->> 'mine' = 'true');
  perform pg_temp.expect('l''onglet propose son bento principal', public.quiz_works_home() -> 'bento' ->> 'bento' = v_bento::text);
  perform pg_temp.as_member(null);
  perform pg_temp.expect('sans compte : la carte se voit, jouer demande une session',
    public.quiz_bento(v_bento) is not null
    and pg_temp.attempt(format('select public.quiz_bento_start(%L)', v_bento)) = 'quiz_needs_session');

  perform pg_temp.as_member(v_popy);
  update public.app_config set quiz_works_enabled = false where id = 1;
  perform pg_temp.expect('éteint : plus de carte, plus de départ',
    public.quiz_bento(v_bento) is null and public.quiz_bento_start(v_bento) ->> 'error' = 'quiz_closed');
  update public.app_config set quiz_works_enabled = true where id = 1;
end $$;

-- ─── 5. Ce qui suit ──────────────────────────────────────────────────────

do $$
declare
  v_work  uuid := (select v from x where k = 'work');
  v_popy  uuid := (select v from x where k = 'popy');
  v_mina  uuid := (select v from x where k = 'mina');
  v_bento uuid := (select v from x where k = 'bento');
  v_a     uuid := (select v from x where k = 'a');
  v_new   uuid := pg_temp.item('Contrôle A bis');
  v_c     uuid := (select v from x where k = 'c');
  v_run   jsonb;
  v_n     int;
begin
  -- L'export.
  perform pg_temp.as_member(v_popy);
  perform pg_temp.expect('l''export nomme l''œuvre jouée et son étape',
    exists (select 1 from jsonb_array_elements(public.my_quiz_export() -> 'runs') r
            where r ->> 'kind' = 'work' and r ->> 'work' = 'Œuvre d''essai' and (r ->> 'step')::int = 1));
  perform pg_temp.expect('et ne dit pas de qui était le bento',
    public.my_quiz_export()::text like '%"bento"%' and public.my_quiz_export()::text not like '%controle_lea%');

  -- Un bento supprimé en pleine partie.
  v_run := public.quiz_bento_start(v_bento) -> 'run';
  v_n := (select count(*) from public.quiz_runs where user_id = v_popy);
  delete from public.bentos where id = v_bento;
  perform pg_temp.expect('le bento s''efface, les parties restent', v_n = (select count(*) from public.quiz_runs where user_id = v_popy));
  perform pg_temp.expect('la partie commencée se finit quand même',
    (pg_temp.play(public.quiz_review((v_run ->> 'id')::uuid) -> 'run') ->> 'finished')::boolean);
  perform pg_temp.expect('et se revoit, sans bento', public.quiz_review((v_run ->> 'id')::uuid) -> 'run' -> 'bento' = 'null');

  -- Deux comptes réunis, la même étape commencée des deux côtés.
  perform public.quiz_work_start(v_work, 1);
  perform pg_temp.as_member(v_mina);
  perform public.quiz_work_start(v_work, 1);
  perform public.quiz_carry(v_popy, v_mina);
  perform pg_temp.expect('un compte récupéré : l''avancée suit, une seule partie ouverte par étape',
    (pg_temp.work(v_work) ->> 'done')::int = 1
    and (select count(*) = 1 from public.quiz_runs r join public.quiz_work_steps s on s.id = r.work_step_id
         where r.user_id = v_mina and s.work_id = v_work and s.step = 1 and r.finished_at is null)
    and not exists (select 1 from public.quiz_runs where user_id = v_popy));

  -- Une fiche fusionnée.
  update public.items set status = 'merged', merged_into_id = v_new where id = v_a;
  perform pg_temp.expect('une fiche fusionnée passe son œuvre, son image et ses questions à l''autre',
    (select work_id = v_work from public.quiz_work_items where item_id = v_new)
    and not exists (select 1 from public.quiz_work_items where item_id = v_a)
    and (select cover_item_id = v_new from public.quiz_works where id = v_work)
    and exists (select 1 from public.quiz_question_items where item_id = v_new));
  update public.items set status = 'merged', merged_into_id = v_c where id = v_new;
  perform pg_temp.expect('si l''autre a déjà la sienne, elle la garde',
    (select work_id = (select v from x where k = 'other') from public.quiz_work_items where item_id = v_c));

  -- Un compte effacé.
  delete from auth.users where id = v_mina;
  perform pg_temp.expect('un compte effacé emporte ses parties', not exists (select 1 from public.quiz_runs where user_id = v_mina));
end $$;

-- ─── 6. Le back-office ───────────────────────────────────────────────────

do $$
declare
  v_by    uuid := gen_random_uuid();
  v_e1    uuid := pg_temp.item('Saga un', 'film');
  v_e2    uuid := pg_temp.item('Saga deux', 'film');
  v_e3    uuid := pg_temp.item('Saga trois', 'film');
  v_place uuid := pg_temp.item('Lieu d''essai', 'place');
  v_q1    uuid[] := pg_temp.about((select id from public.items where title = 'Saga un'), 16, 1, 'cinema');
  v_q2    uuid[] := pg_temp.about((select id from public.items where title = 'Saga deux'), 8, 1, 'cinema');
  v_json  jsonb;
  v_work  uuid;
  v_ids   uuid[];
  v_kim   uuid := pg_temp.member('controle_kim');
  v_old   uuid;
begin
  perform pg_temp.about(v_e3, 4, 1, 'cinema');
  perform pg_temp.about(v_place, 9, 1, 'cinema');
  v_json := public.admin_quiz_works();
  perform pg_temp.expect('« presque prêtes » : à partir de quatre questions, les plus fournies d''abord, jamais un lieu',
    v_json -> 'almost' -> 0 ->> 'title' in ('Saga un', 'Saga deux')
    and exists (select 1 from jsonb_array_elements(v_json -> 'almost') i where i ->> 'title' = 'Saga trois' and (i ->> 'questions')::int = 4)
    and not exists (select 1 from jsonb_array_elements(v_json -> 'almost') i where i ->> 'title' in ('Lieu d''essai', 'Contrôle E')));

  v_json := public.admin_quiz_work_save(null, null, '  La saga  ', array[v_e1, v_e2], v_e1, v_by);
  v_work := (v_json ->> 'id')::uuid;
  perform pg_temp.expect('une œuvre neuve : son nom, ses fiches, ses trois étapes, tout de suite',
    v_json ->> 'name' = 'La saga' and jsonb_array_length(v_json -> 'items') = 2
    and jsonb_array_length(v_json -> 'steps') = 3 and (v_json ->> 'free')::int = 0, (v_json - 'steps')::text);
  perform pg_temp.expect('elle quitte « presque prêtes »',
    not exists (select 1 from jsonb_array_elements(public.admin_quiz_works() -> 'almost') i where i ->> 'title' = 'Saga un'));
  perform pg_temp.expect('une fiche n''a qu''une œuvre, et le refus nomme l''autre',
    pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, %L)', 'Autre', v_e2, v_by)) = 'quiz_work_item_taken');
  perform pg_temp.expect('deux œuvres du même nom : impossible',
    pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, %L)', 'la SAGA', v_e3, v_by)) = 'quiz_works_name');
  perform pg_temp.expect('sans nom, sans fiche, sans auteur, image d''ailleurs, fiche inconnue : refusés',
    pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, %L)', ' ', v_e3, v_by)) = 'quiz_work_name'
    and pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, %L, null, %L)', 'Autre', '{}', v_by)) = 'quiz_work_empty'
    and pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, null)', 'Autre', v_e3)) = 'quiz_work_needs_author'
    and pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], %L, %L)', 'Autre', v_e3, v_e1, v_by)) = 'quiz_work_cover_outside'
    and pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, %L)', 'Autre', gen_random_uuid(), v_by)) = 'quiz_work_item_unknown');
  v_old := pg_temp.item('Saga trois, en double', 'film');
  update public.items set status = 'merged', merged_into_id = v_e3 where id = v_old;
  perform pg_temp.expect('une fiche fusionnée ne se range plus',
    pg_temp.attempt(format('select public.admin_quiz_work_save(null, null, %L, array[%L]::uuid[], null, %L)', 'Autre', v_old, v_by)) = 'quiz_work_item_unknown');
  perform pg_temp.expect('deux personnes en même temps : la seconde relit',
    pg_temp.attempt(format('select public.admin_quiz_work_save(%L, 9, %L, array[%L]::uuid[], null, %L)', v_work, 'X', v_e1, v_by)) = 'quiz_work_changed'
    and pg_temp.attempt(format('select public.admin_quiz_work_hide(%L, 9, true, %L)', v_work, v_by)) = 'quiz_work_changed');

  -- Renommer ne recompose rien ; changer les fiches, si.
  v_ids := pg_temp.step_ids(v_work, 1) || pg_temp.step_ids(v_work, 2);
  perform pg_temp.save('La saga, suite', array[v_e2, v_e1], v_work);
  perform pg_temp.expect('renommer ne touche à aucune étape', v_ids = pg_temp.step_ids(v_work, 1) || pg_temp.step_ids(v_work, 2));
  perform pg_temp.as_member(v_kim);
  perform pg_temp.play(public.quiz_work_start(v_work, 1) -> 'run', 2);
  perform pg_temp.at('2027-03-10 13:00');
  perform pg_temp.play(public.quiz_work_start(v_work, 1) -> 'run', 0);
  v_ids := pg_temp.step_ids(v_work, 1);
  perform pg_temp.save('La saga', array[v_e1], v_work);
  perform pg_temp.expect('retirer une fiche : l''étape jouée reste',
    pg_temp.step_ids(v_work, 1) = v_ids);
  perform pg_temp.expect('les autres se refont sans elle',
    (select count(*) > 0 and bool_and(q = any (v_q1)) from public.quiz_work_steps s, unnest(s.question_ids) q where s.work_id = v_work and s.step > 1)
    or pg_temp.steps(v_work) = 1);
  perform pg_temp.expect('le back-office compte les joueurs et leur moyenne, jamais qui',
    (public.admin_quiz_work(v_work) ->> 'players')::int = 1 and (public.admin_quiz_work(v_work) ->> 'average')::numeric = 6.0
    and public.admin_quiz_work(v_work)::text not like '%' || v_kim::text || '%');

  -- Masquer.
  perform public.quiz_work_start(v_work, 1);
  perform public.admin_quiz_work_hide(v_work, (select revision from public.quiz_works where id = v_work), true, v_by);
  perform pg_temp.expect('masquée : elle quitte l''app et ne se joue plus', pg_temp.work(v_work) is null
    and public.quiz_work_start(v_work, 1) ->> 'error' = 'quiz_work_closed');
  perform pg_temp.expect('la partie commencée se finit', (pg_temp.play(public.quiz_review((
    select r.id from public.quiz_runs r where r.user_id = v_kim and r.finished_at is null)) -> 'run') ->> 'finished')::boolean);
  perform public.admin_quiz_work_hide(v_work, (select revision from public.quiz_works where id = v_work), false, v_by);
  perform pg_temp.expect('remontrée : l''avancée est toujours là', (pg_temp.work(v_work) ->> 'done')::int = 1);
end $$;

-- ─── 7. Les droits ───────────────────────────────────────────────────────

do $$
declare
  v_all    text[] := array['quiz_works_home', 'quiz_bento'];
  v_member text[] := array['quiz_work_start', 'quiz_bento_start', 'my_quiz_export'];
  v_team   text[] := array['admin_quiz_works', 'admin_quiz_work', 'admin_quiz_work_save', 'admin_quiz_work_hide'];
  v_in     text[] := array['quiz_works_open', 'quiz_words', 'quiz_gives_away', 'quiz_play_order', 'quiz_work_questions',
    'quiz_work_pick', 'quiz_work_compose', 'quiz_work_step_ready', 'quiz_works_compose', 'quiz_bento_pool',
    'quiz_bento_readable', 'quiz_bento_card', 'quiz_bento_draw', 'quiz_run_refresh', 'quiz_run_json', 'quiz_run_open',
    'quiz_items_follow_merge', 'quiz_carry', 'quiz_work_figures', 'quiz_item_json'];
  v_text   text;
begin
  select string_agg(p.proname, ', ') into v_text
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (v_all || v_member || v_team || v_in)
    and (has_function_privilege('anon', p.oid, 'execute') <> (p.proname = any (v_all))
      or has_function_privilege('authenticated', p.oid, 'execute') <> (p.proname = any (v_all || v_member))
      or has_function_privilege('service_role', p.oid, 'execute') <> (p.proname = any (v_team))
      or p.proconfig is distinct from array['search_path=""']);
  perform pg_temp.expect('chaque fonction ouverte à qui de droit, et le chemin vide', v_text is null, v_text);
  select string_agg(n, ', ') into v_text from unnest(v_all || v_member || v_team || v_in) n
  where not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = n);
  perform pg_temp.expect('elles sont toutes là', v_text is null, v_text);
  select string_agg(format('%s %s', r, c.relname), ', ') into v_text
  from pg_class c cross join unnest(array['anon', 'authenticated', 'service_role']) r
  where c.relnamespace = 'public'::regnamespace and c.relname in ('quiz_works', 'quiz_work_items', 'quiz_work_steps')
    and (has_table_privilege(r, c.oid, 'select,insert,update,delete') or not c.relrowsecurity);
  perform pg_temp.expect('les trois tables : fermées à tous', v_text is null, v_text);
  perform pg_temp.expect('la tâche de nuit est là, une seule fois', (select count(*) = 1 from cron.job where jobname = 'quiz-works'));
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
