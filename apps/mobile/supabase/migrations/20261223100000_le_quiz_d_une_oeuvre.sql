-- ─────────────────────────────────────────────────────────────────────────
-- Le quiz d'une œuvre, et le quiz d'un bento
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 60. Cf. `docs/UX-60-LE-QUIZ-D-UNE-OEUVRE.md`, §5.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS celle du chantier 65 (20261220100000), dont elle reprend des
-- fonctions, comme de celles du 57, du 59 et du 65, et APRÈS celle des comptes
-- cachés (20261222100000), dont elle suit la règle.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur `quiz_works_enabled`, éteint ;
--   2. `quiz_works`, une œuvre : son nom, ses fiches, ses étapes ;
--   3. composer et réparer une étape, sans personne ;
--   4. le quiz d'un bento, tiré des œuvres de ses cases ;
--   5. le jeu : deux sortes de parties de plus ;
--   6. ce qui suit un compte et une fiche fusionnée ;
--   7. les fonctions du back-office ;
--   8. les droits, et la tâche de nuit.
--
-- Elle ne range aucune œuvre : cela se fait au back-office, ou par le
-- remplissage de départ (§9).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- `quiz_home`, `quiz_start` et `quiz_answer` ne changent pas. Une app qui ne
-- connaît pas les œuvres ne les demande jamais.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- Le MCP, sur accord de Clément. Puis, en lecture seule :
-- `apps/mobile/scripts/check-quiz-works.sql`. Les comportements se contrôlent
-- en local : `apps/mobile/scripts/check-quiz-works-local.sql`.

-- ─── 1. L'interrupteur (D14) ─────────────────────────────────────────────

alter table public.app_config
  add column if not exists quiz_works_enabled boolean not null default false;

comment on column public.app_config.quiz_works_enabled is
  'Le quiz d''une œuvre et celui d''un bento (chantier 60). Éteint par défaut ; il lui faut les quiz.';

create or replace function public.quiz_works_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.quiz_open()
     and coalesce((select c.quiz_works_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. Les tables ───────────────────────────────────────────────────────

-- Une œuvre, au sens large : « Harry Potter » réunit ses livres et ses films (D5).
create table if not exists public.quiz_works (
  id uuid primary key default gen_random_uuid(),
  name text not null constraint quiz_work_name
    check (name = btrim(name) and char_length(name) between 1 and 40),
  -- La fiche qui lui prête son image. Vide : la première de ses fiches.
  cover_item_id uuid references public.items (id) on delete set null,
  -- Masquée : plus personne ne la voit, les parties jouées restent.
  hidden_at timestamptz,
  changed_by uuid,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists quiz_works_name on public.quiz_works (public.quiz_norm(name));
create index if not exists quiz_works_cover on public.quiz_works (cover_item_id);

-- Une fiche n'a qu'une œuvre : sur une case, on sait toujours quel quiz ouvrir.
create table if not exists public.quiz_work_items (
  item_id uuid primary key references public.items (id) on delete cascade,
  work_id uuid not null references public.quiz_works (id) on delete cascade
);

create index if not exists quiz_work_items_work on public.quiz_work_items (work_id);

-- Une étape : huit questions, les mêmes pour tous (D6).
create table if not exists public.quiz_work_steps (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.quiz_works (id) on delete cascade,
  step smallint not null check (step between 1 and 999),
  question_ids uuid[] not null check (public.quiz_ids_ok(question_ids)),
  -- Une question a été remplacée sans personne.
  repaired_at timestamptz,
  created_at timestamptz not null default now(),
  constraint quiz_work_steps_order unique (work_id, step)
);

alter table public.quiz_works enable row level security;
alter table public.quiz_work_items enable row level security;
alter table public.quiz_work_steps enable row level security;
revoke all on public.quiz_works from public, anon, authenticated, service_role;
revoke all on public.quiz_work_items from public, anon, authenticated, service_role;
revoke all on public.quiz_work_steps from public, anon, authenticated, service_role;

comment on table public.quiz_works is
  'Une œuvre qui a son quiz, ou qui l''attend. Cf. docs/UX-60-LE-QUIZ-D-UNE-OEUVRE.md.';
comment on table public.quiz_work_items is 'Les fiches du catalogue d''une œuvre. Une fiche n''en a qu''une.';
comment on table public.quiz_work_steps is 'Une étape du quiz d''une œuvre : huit questions, les mêmes pour tous.';

-- Deux sortes de parties de plus : `work`, une étape d'une œuvre ; `bento`, les
-- œuvres d'un bento mélangées. Une étape jouée ne s'efface pas ; un bento, si, et
-- la partie reste à qui l'a jouée.
alter table public.quiz_runs
  add column if not exists work_step_id uuid references public.quiz_work_steps (id) on delete restrict,
  add column if not exists bento_id uuid references public.bentos (id) on delete set null;

alter table public.quiz_runs drop constraint if exists quiz_runs_kind_check;
alter table public.quiz_runs add constraint quiz_runs_kind_check
  check (kind in ('daily', 'theme', 'work', 'bento'));
alter table public.quiz_runs drop constraint if exists quiz_run_work;
alter table public.quiz_runs add constraint quiz_run_work check (
  (kind = 'work') = (work_step_id is not null)
  and (kind = 'bento' or bento_id is null)
);

-- Une seule partie commencée par étape, et par bento.
create unique index if not exists quiz_runs_one_open_work
  on public.quiz_runs (user_id, work_step_id) where kind = 'work' and finished_at is null;
create unique index if not exists quiz_runs_one_open_bento
  on public.quiz_runs (user_id, bento_id) where kind = 'bento' and finished_at is null;
create index if not exists quiz_runs_work_step
  on public.quiz_runs (work_step_id) where work_step_id is not null;
create index if not exists quiz_runs_bento on public.quiz_runs (bento_id) where bento_id is not null;

-- ─── 3. Composer et réparer ──────────────────────────────────────────────

-- Les mots d'un texte et rien d'autre, entre deux espaces : « l'Étoile ! » et
-- « étoile » se retrouvent l'un dans l'autre, « or » ne se trouve pas dans « Fort ».
create or replace function public.quiz_words(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select ' ' || btrim(regexp_replace(public.quiz_norm(coalesce(p_text, '')), '[^[:alnum:]]+', ' ', 'g')) || ' ';
$$;

-- Un titre qui donne la réponse : « Quel film se cache derrière ces emojis ? »,
-- réponse « Titanic », dans le quiz Titanic. Dans un sens ou dans l'autre :
-- « Ghibli » dans « Studio Ghibli », « Super Mario » dans « Super Mario Bros. ».
create or replace function public.quiz_gives_away(p_good text, p_title text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select char_length(public.quiz_words(p_good)) > 4 and char_length(public.quiz_words(p_title)) > 4
     and (position(public.quiz_words(p_good) in public.quiz_words(p_title)) > 0
          or position(public.quiz_words(p_title) in public.quiz_words(p_good)) > 0);
$$;

-- L'ordre de jeu : du plus doux au plus épicé, sans souffler une réponse. Huit
-- questions sur la même œuvre se trahissent vite : « Qui est Heisenberg ? » passe
-- avant celle qui commence par « Walter White, alias Heisenberg… ».
create or replace function public.quiz_play_order(p_ids uuid[])
returns uuid[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_left uuid[] := p_ids;
  v_out  uuid[] := '{}';
  v_next uuid;
begin
  while cardinality(v_left) > 0 loop
    select q.id into v_next
    from public.quiz_questions q
    where q.id = any (v_left)
    order by
      exists (
        select 1 from public.quiz_questions o
        where o.id = any (v_left) and o.id <> q.id
          and char_length(public.quiz_words(o.good)) > 4
          and position(public.quiz_words(o.good) in public.quiz_words(concat_ws(' ', q.prompt, q.note))) > 0),
      q.level, md5(q.id::text)
    limit 1;
    exit when v_next is null;
    v_out := array_append(v_out, v_next);
    v_left := array_remove(v_left, v_next);
  end loop;
  return v_out;
end;
$$;

-- Les questions prêtes d'une œuvre, chacune une fois, sauf celles dont son nom
-- donne la réponse.
create or replace function public.quiz_work_questions(p_work uuid)
returns table (question_id uuid)
language sql
stable
set search_path = ''
as $$
  select distinct q.id
  from public.quiz_works o
  join public.quiz_work_items w on w.work_id = o.id
  join public.quiz_question_items l on l.item_id = w.item_id
  join public.quiz_questions q on q.id = l.question_id and q.status = 'ready'
  where o.id = p_work and not public.quiz_gives_away(q.good, o.name);
$$;

-- La meilleure question libre d'une œuvre, ou rien :
--
--   1. pas la réponse d'une autre de la même étape ;
--   2. pas encore sortie dans un thème (D2) ;
--   3. la plus douce ;
--   4. toujours la même, d'un essai à l'autre.
create or replace function public.quiz_work_pick(p_work uuid, p_taken uuid[])
returns uuid
language sql
stable
set search_path = ''
as $$
  with taken as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q where q.id = any (p_taken)) as goods
  ),
  online as (
    select distinct x.id
    from public.quiz_steps_ranked() s
    cross join unnest(s.question_ids) as x(id)
    where s.state = 'online'
  )
  select q.id
  from public.quiz_work_questions(p_work) w
  join public.quiz_questions q on q.id = w.question_id
  cross join taken t
  where q.id <> all (p_taken)
    and not exists (select 1 from public.quiz_work_steps s
                    where s.work_id = p_work and q.id = any (s.question_ids))
  order by
    public.quiz_norm(q.good) = any (t.goods),
    exists (select 1 from online o where o.id = q.id),
    q.level,
    md5(q.id::text)
  limit 1;
$$;

-- Toutes les étapes qu'on peut faire de plus, huit par huit (D8). Rend combien.
create or replace function public.quiz_work_compose(p_work uuid)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids  uuid[];
  v_next uuid;
  v_made integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('public.quiz_works'));
  loop
    v_ids := '{}';
    for i in 1..8 loop
      v_next := public.quiz_work_pick(p_work, v_ids);
      exit when v_next is null;
      v_ids := array_append(v_ids, v_next);
    end loop;
    exit when cardinality(v_ids) < 8;
    insert into public.quiz_work_steps (work_id, step, question_ids)
    select p_work, coalesce(max(s.step), 0) + 1, public.quiz_play_order(v_ids)
    from public.quiz_work_steps s where s.work_id = p_work;
    v_made := v_made + 1;
  end loop;
  return v_made;
end;
$$;

-- Les questions d'une étape, prêtes à jouer. Une question sortie de la réserve est
-- remplacée par une libre de la même œuvre. S'il n'y en a pas, elle garde sa place
-- pour le jour où elle revient, et l'étape se joue à sept.
create or replace function public.quiz_work_step_ready(p_id uuid)
returns uuid[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_step public.quiz_work_steps;
  v_ids  uuid[];
  v_out  record;
  v_new  uuid;
begin
  select * into v_step from public.quiz_work_steps s where s.id = p_id;
  if v_step.id is null or not exists (
    select 1 from unnest(v_step.question_ids) as x(id)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
  ) then
    return v_step.question_ids;
  end if;

  perform pg_advisory_xact_lock(hashtext('public.quiz_works'));
  select * into v_step from public.quiz_work_steps s where s.id = p_id for update;
  v_ids := v_step.question_ids;
  for v_out in
    select x.pos
    from unnest(v_ids) with ordinality as x(id, pos)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
    order by x.pos
  loop
    v_new := public.quiz_work_pick(v_step.work_id, v_ids);
    exit when v_new is null;
    v_ids[v_out.pos] := v_new;
  end loop;

  if v_ids <> v_step.question_ids then
    update public.quiz_work_steps s set question_ids = v_ids, repaired_at = public.quiz_now()
    where s.id = p_id;
  end if;

  return array(select x.id from unnest(v_ids) with ordinality as x(id, pos)
               join public.quiz_questions q on q.id = x.id and q.status = 'ready'
               order by x.pos);
end;
$$;

-- Chaque nuit : les étapes abîmées, puis celles que les nouvelles questions
-- permettent. Une œuvre masquée attend.
create or replace function public.quiz_works_compose()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_row  record;
  v_made integer := 0;
begin
  for v_row in
    select s.id from public.quiz_work_steps s join public.quiz_works w on w.id = s.work_id
    where w.hidden_at is null order by s.work_id, s.step
  loop
    perform public.quiz_work_step_ready(v_row.id);
  end loop;
  for v_row in
    select w.id from public.quiz_works w where w.hidden_at is null order by w.created_at, w.id
  loop
    v_made := v_made + public.quiz_work_compose(v_row.id);
  end loop;
  return v_made;
end;
$$;

-- ─── 4. Le quiz d'un bento (D3) ──────────────────────────────────────────

-- Les questions prêtes sur les cases d'un bento, chacune une fois, et le groupe
-- d'où elle vient : l'œuvre de la fiche, ou la fiche seule. Une case « Harry
-- Potter 3 » ouvre toutes les questions de Harry Potter. Jamais une question
-- dont la réponse se lit sur une case.
create or replace function public.quiz_bento_pool(p_bento uuid)
returns table (question_id uuid, source uuid)
language sql
stable
set search_path = ''
as $$
  with cases as (
    select distinct b.item_id, i.title, w.work_id, o.name
    from public.bento_items b
    join public.items i on i.id = b.item_id
    left join public.quiz_work_items w on w.item_id = b.item_id
    left join public.quiz_works o on o.id = w.work_id
    where b.bento_id = p_bento
  ),
  pages as (
    select c.item_id, c.item_id as source from cases c where c.work_id is null
    union
    select i.item_id, i.work_id from cases c join public.quiz_work_items i on i.work_id = c.work_id
  )
  select distinct on (q.id) q.id, p.source
  from pages p
  join public.quiz_question_items l on l.item_id = p.item_id
  join public.quiz_questions q on q.id = l.question_id and q.status = 'ready'
  where not exists (select 1 from cases c
                    where public.quiz_gives_away(q.good, c.title) or public.quiz_gives_away(q.good, c.name))
  order by q.id, p.source;
$$;

-- Un bento qu'on peut lire : publié, ou le sien. Comme la règle de la table, comptes
-- cachés compris : leurs bentos ne sont lus que par eux.
create or replace function public.quiz_bento_readable(p_bento uuid, p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.bentos b
                 where b.id = p_bento
                   and (b.user_id = p_user
                        or (b.published_at is not null
                            and b.user_id <> all ((select public.hidden_account_ids())::uuid[]))));
$$;

-- Ce qu'on en dit avant de jouer, ou rien : il faut huit questions, et deux
-- œuvres au moins, sinon c'est le quiz d'une œuvre.
create or replace function public.quiz_bento_card(p_bento uuid, p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'bento', p_bento, 'works', p.works, 'total', 8,
    'answered', (
      select (select count(*) from unnest(r.rights) as x(was_right) where x.was_right is not null)
      from public.quiz_runs r
      where r.user_id = p_user and r.kind = 'bento' and r.bento_id = p_bento and r.finished_at is null))
  from (select count(*) as questions, count(distinct b.source) as works
        from public.quiz_bento_pool(p_bento) b) p
  where p.questions >= 8 and p.works >= 2;
$$;

-- Huit questions pour ce joueur. Rien n'est refusé, tout se relâche de la droite
-- vers la gauche : jamais vue, puis l'œuvre la moins servie, puis pas la même
-- réponse, puis la plus ancienne. Rejouer pose donc d'autres questions.
create or replace function public.quiz_bento_draw(p_bento uuid, p_user uuid)
returns uuid[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids     uuid[] := '{}';
  v_sources uuid[] := '{}';
  v_goods   text[] := '{}';
  v_row     record;
begin
  for i in 1..8 loop
    select q.id, p.source, public.quiz_norm(q.good) as good into v_row
    from public.quiz_bento_pool(p_bento) p
    join public.quiz_questions q on q.id = p.question_id
    left join public.quiz_memory m on m.user_id = p_user and m.question_id = q.id
    where q.id <> all (v_ids)
    order by
      m.user_id is not null,
      (select count(*) from unnest(v_sources) as s(id) where s.id = p.source),
      public.quiz_norm(q.good) = any (v_goods),
      m.last_at,
      random()
    limit 1;
    exit when not found;
    v_ids := array_append(v_ids, v_row.id);
    v_sources := array_append(v_sources, v_row.source);
    v_goods := array_append(v_goods, v_row.good);
  end loop;
  return public.quiz_play_order(v_ids);
end;
$$;

-- ─── 5. Jouer ────────────────────────────────────────────────────────────

-- Reprise du 65 : deux provenances de plus pour la remplaçante.
create or replace function public.quiz_run_refresh(p_run uuid)
returns public.quiz_runs
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_run     public.quiz_runs;
  v_ids     uuid[] := '{}';
  v_picked  text[] := '{}';
  v_rights  boolean[] := '{}';
  v_fixed   boolean[] := '{}';
  -- Les questions du jour, de l'étape ou du bento, d'aplomb.
  v_source  uuid[];
  v_shelves text[];
  v_new     uuid;
  v_row     record;
begin
  select * into v_run from public.quiz_runs r where r.id = p_run for update;
  if v_run.finished_at is not null or not exists (
    select 1 from unnest(v_run.question_ids, v_run.rights, v_run.fixed) as x(id, was_right, was_fixed)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready' and not coalesce(x.was_right or x.was_fixed, false)
  ) then
    return v_run;
  end if;

  v_shelves := public.quiz_shelves(v_run.question_ids);
  v_source := case v_run.kind
    when 'daily' then public.quiz_day_ready(v_run.day)
    when 'theme' then public.quiz_step_ready(v_run.step_id)
    when 'work' then public.quiz_work_step_ready(v_run.work_step_id)
    -- Un bento supprimé n'a plus de cases : rien ne remplace.
    else public.quiz_bento_draw(v_run.bento_id, v_run.user_id)
  end;

  for v_row in
    select x.pos, x.id, x.answer, x.was_right, x.was_fixed, q.level,
           q.status is not distinct from 'ready' as ready
    from unnest(v_run.question_ids, v_run.picked, v_run.rights, v_run.fixed)
      with ordinality as x(id, answer, was_right, was_fixed, pos)
    left join public.quiz_questions q on q.id = x.id
    order by x.pos
  loop
    if not v_row.ready and v_row.was_right is null then
      v_new := null;
      if v_run.kind = 'daily' then
        -- La remplaçante du jour, à la même place.
        select q.id into v_new from public.quiz_questions q
        where q.id = v_source[v_row.pos] and q.status = 'ready'
          and q.id <> all (v_run.question_ids || v_ids);
        v_new := coalesce(v_new, public.quiz_pick(
          v_shelves[v_row.pos], coalesce(v_row.level, 1), v_run.day, v_run.question_ids || v_ids));
      else
        -- L'étape a pu changer d'ordre depuis le départ : la première que cette
        -- partie n'a pas.
        select x.id into v_new from unnest(v_source) with ordinality as x(id, pos)
        where x.id <> all (v_run.question_ids || v_ids)
        order by x.pos limit 1;
      end if;
      -- Aucune à sa place : la partie se joue avec une question de moins.
      continue when v_new is null;
      v_row.id := v_new;
    end if;
    v_ids    := array_append(v_ids, v_row.id);
    v_picked := array_append(v_picked, v_row.answer);
    v_rights := array_append(v_rights, v_row.was_right);
    v_fixed  := array_append(v_fixed, v_row.was_fixed or (not v_row.ready and not v_row.was_right));
  end loop;

  if cardinality(v_ids) = 0 then
    delete from public.quiz_runs r where r.id = p_run;
    return null;
  end if;
  v_run.question_ids := v_ids;
  v_run.picked := v_picked;
  v_run.rights := v_rights;
  v_run.fixed := v_fixed;
  return public.quiz_run_save(v_run);
end;
$$;

-- Reprise du 65, plus l'œuvre et le bento.
--
-- ⚠️ Le seul endroit qui prépare une question pour l'app. `good` et `note` n'y
-- entrent qu'une fois la question répondue, et les quatre réponses partent
-- mélangées, toujours dans le même ordre pour une même partie.
create or replace function public.quiz_run_json(p_run uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id, 'kind', r.kind, 'day', r.day,
    'theme', r.theme, 'level', r.level, 'step', coalesce(r.step, k.step),
    'name', (select e.name from public.quiz_steps e where e.id = r.step_id),
    'total', cardinality(r.question_ids),
    'finished', r.finished_at is not null,
    'score', r.score,
    'questions', (
      select jsonb_agg(
        jsonb_build_object(
          'id', q.id, 'prompt', q.prompt, 'emojis', q.emojis, 'level', q.level,
          'shelf', case when g.kind = 'shelf' then g.key else s.shelves[x.pos] end,
          'choices', (
            select jsonb_agg(a.answer order by md5(r.id::text || q.id::text || a.answer))
            from unnest(q.wrong || q.good) as a(answer)),
          'picked', x.answer, 'right', x.was_right, 'fixed', x.was_fixed)
        || case when x.was_right is null then '{}'::jsonb
                else jsonb_build_object('good', q.good, 'note', q.note) end
        order by x.pos)
      from unnest(r.question_ids, r.picked, r.rights, r.fixed)
        with ordinality as x(id, answer, was_right, was_fixed, pos)
      join public.quiz_questions q on q.id = x.id
    )
  )
  || case r.kind
       when 'work' then jsonb_build_object('work', jsonb_build_object('id', w.id, 'name', w.name))
       when 'bento' then jsonb_build_object('bento', (
         select jsonb_build_object('id', b.id, 'mine', b.user_id = r.user_id, 'pseudo', u.pseudo)
         from public.bentos b join public.users u on u.id = b.user_id where b.id = r.bento_id))
       else '{}'::jsonb end
  from public.quiz_runs r
  left join public.quiz_tags g on g.key = r.theme
  left join public.quiz_work_steps k on k.id = r.work_step_id
  left join public.quiz_works w on w.id = k.work_id
  cross join lateral (select public.quiz_shelves(r.question_ids) as shelves) s
  where r.id = p_run;
$$;

-- Une partie neuve et vide. Rend rien si un autre téléphone vient d'ouvrir la même.
create or replace function public.quiz_run_open(p_run public.quiz_runs)
returns uuid
language sql
volatile
set search_path = ''
as $$
  insert into public.quiz_runs (user_id, kind, work_step_id, bento_id, question_ids,
                                picked, rights, fixed, started_at)
  values (p_run.user_id, p_run.kind, p_run.work_step_id, p_run.bento_id, p_run.question_ids,
          array_fill(null::text, array[cardinality(p_run.question_ids)]),
          array_fill(null::boolean, array[cardinality(p_run.question_ids)]),
          array_fill(false, array[cardinality(p_run.question_ids)]),
          public.quiz_now())
  on conflict do nothing
  returning id;
$$;

-- Toutes les œuvres qui ont un quiz, avec son avancée, et le mélange de son
-- bento. Une étape est ouverte quand la précédente est finie.
create or replace function public.quiz_works_home()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public.quiz_works_open() then
    return jsonb_build_object('open', false);
  end if;

  return (
    with steps as (
      select s.id, s.work_id, s.step, s.question_ids
      from public.quiz_work_steps s
      join public.quiz_works w on w.id = s.work_id and w.hidden_at is null
    ),
    mine as (
      select s.work_id, s.step,
             bool_or(r.finished_at is not null) as done,
             max(coalesce(r.finished_at, r.started_at)) as last_at,
             (array_agg(jsonb_build_object('score', r.score, 'total', cardinality(r.question_ids))
                order by r.score::numeric / cardinality(r.question_ids) desc)
              filter (where r.finished_at is not null))[1] as best,
             max((select count(*) from unnest(r.rights) as x(was_right) where x.was_right is not null))
               filter (where r.finished_at is null) as answered
      from public.quiz_runs r
      join steps s on s.id = r.work_step_id
      where r.user_id = v_uid and r.kind = 'work'
      group by s.work_id, s.step
    ),
    counted as (
      select s.work_id, count(*)::integer as steps,
             count(*) filter (where m.done)::integer as done,
             coalesce(jsonb_agg(m.best order by s.step) filter (where m.done), '[]'::jsonb) as best,
             coalesce(jsonb_agg(jsonb_build_object('step', s.step, 'answered', m.answered) order by s.step)
                      filter (where m.answered is not null), '[]'::jsonb) as started,
             max(m.last_at) as last_at
      from steps s
      left join mine m on m.work_id = s.work_id and m.step = s.step
      group by s.work_id
    ),
    -- Le rayon qui revient le plus dans ses questions.
    shelves as (
      select distinct on (s.work_id) s.work_id, g.key
      from steps s
      cross join unnest(s.question_ids) as x(id)
      join public.quiz_question_tags l on l.question_id = x.id
      join public.quiz_tags g on g.key = l.tag_key and g.kind = 'shelf'
      group by s.work_id, g.key, g.position
      order by s.work_id, count(*) desc, g.position
    ),
    pages as (
      select i.work_id, jsonb_agg(i.item_id order by i.item_id) as items
      from public.quiz_work_items i group by i.work_id
    ),
    held as (
      select i.work_id,
             count(distinct b.user_id) filter (
               where b.published_at is not null
                 and b.user_id <> all ((select public.hidden_account_ids())::uuid[]))::integer as members,
             coalesce(bool_or(b.user_id = v_uid), false) as mine
      from public.quiz_work_items i
      join public.bento_items c on c.item_id = i.item_id
      join public.bentos b on b.id = c.bento_id
      group by i.work_id
    )
    select jsonb_build_object(
      'open', true,
      'works', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', w.id, 'name', w.name, 'shelf', h.key,
          'image', v.image_url, 'cover', v.id,
          'items', p.items, 'members', coalesce(d.members, 0), 'mine', coalesce(d.mine, false),
          'steps', c.steps, 'done', c.done, 'best', c.best, 'started', c.started, 'last_at', c.last_at)
          order by coalesce(d.members, 0) desc, w.name), '[]'::jsonb)
        from counted c
        join public.quiz_works w on w.id = c.work_id
        left join shelves h on h.work_id = w.id
        left join pages p on p.work_id = w.id
        left join held d on d.work_id = w.id
        left join lateral (
          select i.id, i.image_url from public.items i
          where i.status = 'validated'
            and (i.id = w.cover_item_id
                 or i.id in (select o.item_id from public.quiz_work_items o where o.work_id = w.id))
          order by i.id is distinct from w.cover_item_id, i.image_url is null, i.created_at, i.id
          limit 1
        ) v on true
      ),
      -- Le bento principal, sinon le dernier qui a de quoi.
      'bento', (
        select k.card
        from public.bentos b
        cross join lateral (select public.quiz_bento_card(b.id, v_uid) as card) k
        where b.user_id = v_uid and k.card is not null
        order by b.is_primary desc, b.created_at desc
        limit 1
      )
    )
  );
end;
$$;

-- Le quiz d'un bento qu'on regarde : de quoi montrer sa carte, ou rien.
create or replace function public.quiz_bento(p_bento uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.quiz_works_open() and public.quiz_bento_readable(p_bento, (select auth.uid()))
              then public.quiz_bento_card(p_bento, (select auth.uid())) end;
$$;

-- Une étape d'une œuvre : la partie qu'on avait laissée, ou une neuve.
create or replace function public.quiz_work_start(p_work uuid, p_step integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_step uuid;
  v_run  public.quiz_runs;
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;
  if not public.quiz_works_open() then
    return jsonb_build_object('error', 'quiz_closed');
  end if;

  -- Le back-office recompose les étapes que personne n'a jouées : celle-ci reste
  -- en place le temps d'ouvrir la partie.
  select s.id into v_step
  from public.quiz_work_steps s
  join public.quiz_works w on w.id = s.work_id and w.hidden_at is null
  where s.work_id = p_work and s.step = p_step
  for key share of s;
  if v_step is null then
    return jsonb_build_object('error', 'quiz_work_closed');
  end if;

  select * into v_run from public.quiz_runs r
  where r.user_id = v_uid and r.kind = 'work' and r.work_step_id = v_step and r.finished_at is null;
  if v_run.id is not null then
    v_run := public.quiz_run_refresh(v_run.id);
  end if;

  if v_run.id is null then
    if p_step > 1 and not exists (
      select 1 from public.quiz_runs r
      join public.quiz_work_steps s on s.id = r.work_step_id
      where r.user_id = v_uid and r.kind = 'work' and r.finished_at is not null
        and s.work_id = p_work and s.step = p_step - 1
    ) then
      return jsonb_build_object('error', 'quiz_step_locked');
    end if;
    v_run.user_id := v_uid;
    v_run.kind := 'work';
    v_run.work_step_id := v_step;
    v_run.question_ids := public.quiz_work_step_ready(v_step);
    if coalesce(cardinality(v_run.question_ids), 0) = 0 then
      return jsonb_build_object('error', 'quiz_empty');
    end if;
    v_run.id := public.quiz_run_open(v_run);
    if v_run.id is null then
      select r.id into v_run.id from public.quiz_runs r
      where r.user_id = v_uid and r.kind = 'work' and r.work_step_id = v_step and r.finished_at is null;
    end if;
  end if;

  return jsonb_build_object('run', public.quiz_run_json(v_run.id));
end;
$$;

-- Le quiz d'un bento, le sien ou celui d'un autre.
create or replace function public.quiz_bento_start(p_bento uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_run public.quiz_runs;
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;
  if not public.quiz_works_open() then
    return jsonb_build_object('error', 'quiz_closed');
  end if;
  if not public.quiz_bento_readable(p_bento, v_uid) then
    return jsonb_build_object('error', 'quiz_bento_closed');
  end if;

  select * into v_run from public.quiz_runs r
  where r.user_id = v_uid and r.kind = 'bento' and r.bento_id = p_bento and r.finished_at is null;
  if v_run.id is not null then
    v_run := public.quiz_run_refresh(v_run.id);
  end if;

  if v_run.id is null then
    if public.quiz_bento_card(p_bento, v_uid) is null then
      return jsonb_build_object('error', 'quiz_bento_closed');
    end if;
    v_run.user_id := v_uid;
    v_run.kind := 'bento';
    v_run.bento_id := p_bento;
    v_run.question_ids := public.quiz_bento_draw(p_bento, v_uid);
    v_run.id := public.quiz_run_open(v_run);
    if v_run.id is null then
      select r.id into v_run.id from public.quiz_runs r
      where r.user_id = v_uid and r.kind = 'bento' and r.bento_id = p_bento and r.finished_at is null;
    end if;
  end if;

  return jsonb_build_object('run', public.quiz_run_json(v_run.id));
end;
$$;

-- ─── 6. Ce qui suit une fiche, et un compte ──────────────────────────────

-- Reprise du 57 : une fiche fusionnée emmène aussi son œuvre. Si l'autre fiche
-- en a déjà une, elle la garde.
create or replace function public.quiz_items_follow_merge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.quiz_question_items (question_id, item_id)
  select l.question_id, new.merged_into_id
  from public.quiz_question_items l
  where l.item_id = new.id
  on conflict (question_id, item_id) do nothing;

  delete from public.quiz_question_items l where l.item_id = new.id;

  insert into public.quiz_work_items (item_id, work_id)
  select new.merged_into_id, l.work_id from public.quiz_work_items l where l.item_id = new.id
  on conflict (item_id) do nothing;
  delete from public.quiz_work_items l where l.item_id = new.id;
  update public.quiz_works w set cover_item_id = new.merged_into_id where w.cover_item_id = new.id;
  return null;
exception when others then
  -- La fusion passe avant tout (D10). Les liens restent sur l'ancienne fiche,
  -- et `check-quiz-reserve.sql` les compte.
  raise warning 'quiz_items_follow_merge: %', sqlerrm;
  return null;
end;
$$;

-- Reprise du 59 : une partie commencée des deux côtés n'en fait qu'une, pour les
-- œuvres et les bentos aussi.
create or replace function public.quiz_carry(p_from uuid, p_to uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  delete from public.quiz_runs r
  where r.user_id = p_from and r.kind = 'daily'
    and exists (select 1 from public.quiz_runs o
                where o.user_id = p_to and o.kind = 'daily' and o.day = r.day
                  and (o.finished_at is not null or r.finished_at is null));
  delete from public.quiz_runs r
  where r.user_id = p_to and r.kind = 'daily'
    and exists (select 1 from public.quiz_runs o
                where o.user_id = p_from and o.kind = 'daily' and o.day = r.day);
  delete from public.quiz_runs r
  where r.user_id = p_from and r.kind <> 'daily' and r.finished_at is null
    and exists (select 1 from public.quiz_runs o
                where o.user_id = p_to and o.kind = r.kind and o.finished_at is null
                  and case r.kind
                        when 'theme' then o.theme = r.theme and o.level = r.level and o.step = r.step
                        when 'work' then o.work_step_id = r.work_step_id
                        else o.bento_id = r.bento_id end);
  update public.quiz_runs set user_id = p_to where user_id = p_from;

  insert into public.quiz_memory as m (user_id, question_id, last_right, last_at)
  select p_to, o.question_id, o.last_right, o.last_at
  from public.quiz_memory o where o.user_id = p_from
  on conflict (user_id, question_id) do update
    set last_right = excluded.last_right, last_at = excluded.last_at
    where excluded.last_at > m.last_at;
  delete from public.quiz_memory m where m.user_id = p_from;

  delete from public.quiz_reports r
  where r.user_id = p_from
    and exists (select 1 from public.quiz_reports o
                where o.user_id = p_to and o.question_id = r.question_id);
  update public.quiz_reports set user_id = p_to where user_id = p_from;

  -- La série (chantier 59), une fois les parties arrivées.
  perform public.streak_carry(p_from, p_to);
end;
$$;

-- Reprise du 59, plus l'œuvre jouée. Du bento d'un autre, rien : il est à lui.
create or replace function public.my_quiz_export()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'runs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'kind', r.kind, 'day', r.day, 'theme', r.theme, 'level', r.level, 'step', coalesce(r.step, k.step),
        'started_at', r.started_at, 'finished_at', r.finished_at,
        'score', r.score, 'total', cardinality(r.question_ids),
        'answers', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'question', q.prompt, 'answer', x.answer, 'right', x.was_right) order by x.pos), '[]'::jsonb)
          from unnest(r.question_ids, r.picked, r.rights) with ordinality as x(id, answer, was_right, pos)
          join public.quiz_questions q on q.id = x.id
          where x.was_right is not null))
        || case when r.kind = 'work' then jsonb_build_object('work', w.name) else '{}'::jsonb end
        order by r.started_at), '[]'::jsonb)
      from public.quiz_runs r
      left join public.quiz_work_steps k on k.id = r.work_step_id
      left join public.quiz_works w on w.id = k.work_id
      where r.user_id = (select auth.uid())
    ),
    'reports', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'question', q.prompt, 'reason', r.reason, 'note', r.note, 'created_at', r.created_at)
        order by r.created_at), '[]'::jsonb)
      from public.quiz_reports r
      join public.quiz_questions q on q.id = r.question_id
      where r.user_id = (select auth.uid())
    ),
    'streak', (
      select jsonb_build_object(
        'streak', s.streak, 'best', s.best, 'jokers', s.jokers, 'boxes', s.boxes,
        'reminded_on', (select x.reminded_on from public.streaks x where x.user_id = (select auth.uid())),
        'days', (
          select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'source', d.source) order by d.day), '[]'::jsonb)
          from public.streak_days d where d.user_id = (select auth.uid())))
      from public.streak_state((select auth.uid())) s
    )
  );
$$;

-- ─── 7. Le back-office ───────────────────────────────────────────────────

-- Combien de comptes ont fini une étape de cette œuvre, et leur premier score en
-- moyenne, sur huit. Des totaux, jamais qui.
create or replace function public.quiz_work_figures(p_work uuid, p_step uuid default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'played', exists (select 1 from public.quiz_runs r join public.quiz_work_steps s on s.id = r.work_step_id
                      where s.work_id = p_work and (p_step is null or s.id = p_step)),
    'players', count(distinct f.user_id),
    'average', round(avg(f.score * 8.0 / f.total), 1))
  from (
    select distinct on (r.user_id, r.work_step_id) r.user_id, r.score, cardinality(r.question_ids) as total
    from public.quiz_runs r join public.quiz_work_steps s on s.id = r.work_step_id
    where s.work_id = p_work and (p_step is null or s.id = p_step) and r.finished_at is not null
    order by r.user_id, r.work_step_id, r.finished_at
  ) f;
$$;

-- Une fiche, telle que le back-office la montre.
create or replace function public.quiz_item_json(p_item uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', i.id, 'title', i.title, 'subtitle', i.subtitle, 'year', i.year, 'type', t.key,
    'image', i.image_url, 'status', i.status,
    'questions', (select count(*) from public.quiz_question_items l
                  join public.quiz_questions q on q.id = l.question_id and q.status = 'ready'
                  where l.item_id = i.id and not public.quiz_gives_away(q.good, i.title)),
    'members', (select count(distinct b.user_id) from public.bento_items c
                join public.bentos b on b.id = c.bento_id where c.item_id = i.id))
  from public.items i left join public.item_types t on t.id = i.type_id
  where i.id = p_item;
$$;

-- Toutes les œuvres, puis les fiches qui ont de quoi en faire une ou presque.
create or replace function public.admin_quiz_works()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'open', public.quiz_works_open(),
    'works', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', w.id, 'name', w.name, 'revision', w.revision, 'hidden_at', w.hidden_at,
          'image', (select i.image_url from public.items i where i.id = w.cover_item_id),
          'items', (select count(*) from public.quiz_work_items i where i.work_id = w.id),
          'questions', (select count(*) from public.quiz_work_questions(w.id)),
          'steps', (select count(*) from public.quiz_work_steps s where s.work_id = w.id),
          'members', (select count(distinct b.user_id)
                      from public.quiz_work_items i
                      join public.bento_items c on c.item_id = i.item_id
                      join public.bentos b on b.id = c.bento_id
                      where i.work_id = w.id))
        || public.quiz_work_figures(w.id)
        order by w.name), '[]'::jsonb)
      from public.quiz_works w
    ),
    'almost', (
      select coalesce(jsonb_agg(public.quiz_item_json(x.item_id)
                                order by x.ready desc, x.members desc, x.title), '[]'::jsonb)
      from (
        select n.item_id, n.title, n.questions >= 8 as ready,
               (select count(distinct b.user_id) from public.bento_items c
                join public.bentos b on b.id = c.bento_id where c.item_id = n.item_id) as members
        from (
          select l.item_id, i.title, count(*) as questions
          from public.quiz_question_items l
          join public.items i on i.id = l.item_id and i.merged_into_id is null
          join public.item_types t on t.id = i.type_id and t.key not in ('activity', 'place')
          join public.quiz_questions q on q.id = l.question_id and q.status = 'ready'
          where not exists (select 1 from public.quiz_work_items w where w.item_id = l.item_id)
            and not public.quiz_gives_away(q.good, i.title)
          group by l.item_id, i.title having count(*) >= 4
        ) n
        order by 3 desc, 4 desc, 2
        limit 40
      ) x
    )
  );
$$;

-- Une œuvre, ses fiches et ses étapes.
create or replace function public.admin_quiz_work(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', w.id, 'name', w.name, 'revision', w.revision, 'hidden_at', w.hidden_at,
    'cover', w.cover_item_id,
    'items', (select coalesce(jsonb_agg(public.quiz_item_json(i.item_id)
                                        order by i.item_id is distinct from w.cover_item_id, i.item_id), '[]'::jsonb)
              from public.quiz_work_items i where i.work_id = w.id),
    'questions', (select count(*) from public.quiz_work_questions(w.id)),
    'free', (select count(*) from public.quiz_work_questions(w.id) f
             where not exists (select 1 from public.quiz_work_steps s
                               where s.work_id = w.id and f.question_id = any (s.question_ids))),
    'steps', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', s.id, 'step', s.step, 'repaired_at', s.repaired_at,
          'questions', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', q.id, 'prompt', q.prompt, 'emojis', q.emojis, 'good', q.good,
              'level', q.level, 'status', q.status) order by x.pos), '[]'::jsonb)
            from unnest(s.question_ids) with ordinality as x(id, pos)
            join public.quiz_questions q on q.id = x.id))
        || public.quiz_work_figures(w.id, s.id)
        order by s.step), '[]'::jsonb)
      from public.quiz_work_steps s where s.work_id = w.id
    ))
    || public.quiz_work_figures(w.id)
  from public.quiz_works w where w.id = p_id;
$$;

-- Enregistrer une œuvre : son nom, son image, ses fiches. Sans `p_id`, une neuve.
--
-- Changer les fiches recompose les étapes que personne n'a commencées, à partir
-- de la fin ; une étape jouée, et celles d'avant, ne bougent plus.
create or replace function public.admin_quiz_work_save(
  p_id uuid, p_revision integer, p_name text, p_items uuid[], p_cover uuid, p_by uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_work  public.quiz_works;
  v_name  text := btrim(coalesce(p_name, ''));
  v_items uuid[] := array(select distinct x.id from unnest(p_items) as x(id) where x.id is not null);
  v_other text;
begin
  if p_by is null then
    raise exception 'quiz_work_needs_author' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.quiz_works'));

  if cardinality(v_items) = 0 then
    raise exception 'quiz_work_empty' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_items) as x(id)
             left join public.items i on i.id = x.id
             where i.id is null or i.merged_into_id is not null) then
    raise exception 'quiz_work_item_unknown' using errcode = 'P0002';
  end if;
  if p_cover is not null and p_cover <> all (v_items) then
    raise exception 'quiz_work_cover_outside' using errcode = '22023';
  end if;
  select w.name into v_other
  from public.quiz_work_items i join public.quiz_works w on w.id = i.work_id
  where i.item_id = any (v_items) and i.work_id is distinct from p_id limit 1;
  if v_other is not null then
    raise exception 'quiz_work_item_taken' using errcode = '23505', detail = v_other;
  end if;

  if p_id is null then
    insert into public.quiz_works (name, cover_item_id, changed_by)
    values (v_name, p_cover, p_by) returning * into v_work;
  else
    select * into v_work from public.quiz_works w where w.id = p_id for update;
    if not found then
      raise exception 'quiz_work_unknown' using errcode = 'P0002';
    end if;
    if v_work.revision is distinct from p_revision then
      raise exception 'quiz_work_changed' using errcode = 'P0001', hint = 'L''œuvre a changé depuis qu''elle a été lue.';
    end if;
    update public.quiz_works w
    set name = v_name, cover_item_id = p_cover, changed_by = p_by,
        revision = w.revision + 1, updated_at = now()
    where w.id = p_id;
  end if;

  if exists (
    (select i.item_id from public.quiz_work_items i where i.work_id = v_work.id
     except select x.id from unnest(v_items) as x(id))
    union all
    (select x.id from unnest(v_items) as x(id)
     except select i.item_id from public.quiz_work_items i where i.work_id = v_work.id)
  ) then
    delete from public.quiz_work_items i where i.work_id = v_work.id and i.item_id <> all (v_items);
    insert into public.quiz_work_items (item_id, work_id)
    select x.id, v_work.id from unnest(v_items) as x(id)
    on conflict (item_id) do nothing;
    delete from public.quiz_work_steps s
    where s.work_id = v_work.id and s.step > coalesce((
      select max(o.step) from public.quiz_work_steps o
      where o.work_id = v_work.id and exists (select 1 from public.quiz_runs r where r.work_step_id = o.id)), 0);
  end if;
  if v_work.hidden_at is null then
    perform public.quiz_work_compose(v_work.id);
  end if;
  return public.admin_quiz_work(v_work.id);
end;
$$;

-- Masquer, ou remontrer. Une partie commencée se finit.
create or replace function public.admin_quiz_work_hide(p_id uuid, p_revision integer, p_hidden boolean, p_by uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_work public.quiz_works;
begin
  if p_by is null or p_hidden is null then
    raise exception 'quiz_work_needs_author' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.quiz_works'));
  select * into v_work from public.quiz_works w where w.id = p_id for update;
  if not found then
    raise exception 'quiz_work_unknown' using errcode = 'P0002';
  end if;
  if v_work.revision is distinct from p_revision then
    raise exception 'quiz_work_changed' using errcode = 'P0001', hint = 'L''œuvre a changé depuis qu''elle a été lue.';
  end if;
  update public.quiz_works w
  set hidden_at = case when p_hidden then coalesce(w.hidden_at, public.quiz_now()) end,
      changed_by = p_by, revision = w.revision + 1, updated_at = now()
  where w.id = p_id;
  if not p_hidden then
    perform public.quiz_work_compose(p_id);
  end if;
  return public.admin_quiz_work(p_id);
end;
$$;

-- ─── 8. Les droits, et la nuit ───────────────────────────────────────────

do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'quiz_works_open', 'quiz_words', 'quiz_gives_away', 'quiz_play_order', 'quiz_work_questions', 'quiz_work_pick', 'quiz_work_compose',
        'quiz_work_step_ready', 'quiz_works_compose', 'quiz_bento_pool', 'quiz_bento_readable',
        'quiz_bento_card', 'quiz_bento_draw', 'quiz_run_refresh', 'quiz_run_json', 'quiz_run_open',
        'quiz_works_home', 'quiz_bento', 'quiz_work_start', 'quiz_bento_start',
        'quiz_items_follow_merge', 'quiz_carry', 'my_quiz_export',
        'quiz_work_figures', 'quiz_item_json',
        'admin_quiz_works', 'admin_quiz_work', 'admin_quiz_work_save', 'admin_quiz_work_hide')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
  end loop;
end $$;

grant execute on function public.quiz_works_home() to anon, authenticated;
grant execute on function public.quiz_bento(uuid) to anon, authenticated;
grant execute on function public.quiz_work_start(uuid, integer) to authenticated;
grant execute on function public.quiz_bento_start(uuid) to authenticated;
grant execute on function public.my_quiz_export() to authenticated;

grant execute on function public.admin_quiz_works() to service_role;
grant execute on function public.admin_quiz_work(uuid) to service_role;
grant execute on function public.admin_quiz_work_save(uuid, integer, text, uuid[], uuid, uuid) to service_role;
grant execute on function public.admin_quiz_work_hide(uuid, integer, boolean, uuid) to service_role;

comment on function public.quiz_works_home() is
  'Les œuvres qui ont un quiz, avec l''avancée du compte, et le mélange de son bento.';
comment on function public.quiz_bento(uuid) is 'Le quiz d''un bento qu''on regarde, ou rien s''il n''a pas de quoi.';
comment on function public.quiz_work_start(uuid, integer) is 'Ouvre ou reprend une étape d''une œuvre.';
comment on function public.quiz_bento_start(uuid) is 'Ouvre ou reprend le quiz d''un bento.';

-- `cron.schedule` remplace un travail du même nom. La nuit, en heure universelle.
select cron.schedule('quiz-works', '40 2 * * *', 'select public.quiz_works_compose()');

notify pgrst, 'reload schema';
