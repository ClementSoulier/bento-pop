-- ─────────────────────────────────────────────────────────────────────────
-- Les étapes des quiz : huit questions fixes, un nom, une date de sortie
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 65. Cf. `docs/UX-65-LES-ETAPES-DES-QUIZ.md`, §2 et §4.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS celles des chantiers 58 (20261218100000) et 59
-- (20261219100000), dont elle reprend des fonctions, et AVANT d'allumer les
-- quiz : une partie tirée au hasard n'a pas d'étape.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `quiz_steps`, une étape : ses huit questions, son nom, sa sortie ;
--   2. `quiz_themes.opens_at` à la place d'« ouvert, fermé » ;
--   3. la réparation d'une étape quand une question sort de la réserve ;
--   4. le jeu : les questions de l'étape au lieu d'un tirage ;
--   5. le quiz du jour, qui évite les étapes en ligne ;
--   6. les fonctions du back-office.
--
-- Elle ne remplit rien : les étapes se composent au back-office, ou par le
-- remplissage de départ (§3).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- `quiz_home` garde son format et ajoute des champs. Une app qui ne les connaît
-- pas joue les mêmes étapes, sans leur nom ni leur date.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- Le MCP, sur accord de Clément. Puis, en lecture seule :
-- `apps/mobile/scripts/check-quiz.sql`. Les comportements se contrôlent
-- en local : `apps/mobile/scripts/check-quiz-local.sql`.

-- ─── 1. Un thème s'ouvre à une date (D11) ────────────────────────────────

-- Vide : fermé. Passée : ouvert. À venir : programmé.
alter table public.quiz_themes add column if not exists opens_at timestamptz;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'quiz_themes' and column_name = 'is_open') then
    update public.quiz_themes set opens_at = coalesce(opened_at, now())
    where is_open and opens_at is null;
    alter table public.quiz_themes drop constraint if exists quiz_theme_opened;
    alter table public.quiz_themes drop column is_open, drop column opened_at;
  end if;
end $$;

comment on table public.quiz_themes is
  'Les thèmes de l''app, leur ordre, et la date où chacun s''ouvre. Vide : fermé.';

-- ─── 2. Une étape ────────────────────────────────────────────────────────

create table if not exists public.quiz_steps (
  id uuid primary key default gen_random_uuid(),
  theme text not null references public.quiz_themes (tag_key) on delete restrict,
  level smallint not null check (level between 1 and 3),
  name text constraint quiz_step_name
    check (name is null or (name = btrim(name) and char_length(name) between 1 and 40)),
  -- Huit au plus, dans l'ordre où elles se jouent. Moins : un brouillon.
  question_ids uuid[] not null default '{}' constraint quiz_step_questions
    check (question_ids = '{}' or public.quiz_ids_ok(question_ids)),
  -- Vide : un brouillon. L'ordre des étapes est celui des sorties (D7).
  released_at timestamptz,
  -- Le dernier compte du back-office à l'avoir changée ; vide, le remplissage.
  changed_by uuid,
  -- Une question a été remplacée sans personne (D10).
  repaired_at timestamptz,
  revision integer not null default 1,
  -- L'heure de la ligne et non de la transaction : elle départage deux étapes
  -- sorties ensemble.
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  constraint quiz_step_dated check (released_at is null or question_ids <> '{}')
);

create index if not exists quiz_steps_order on public.quiz_steps (theme, level, released_at);

alter table public.quiz_steps enable row level security;
revoke all on public.quiz_steps from public, anon, authenticated, service_role;

comment on table public.quiz_steps is
  'Une étape d''un thème : huit questions, les mêmes pour tous, et sa sortie. '
  'Cf. docs/UX-65-LES-ETAPES-DES-QUIZ.md.';

-- L'étape jouée. Sans effacement : une étape jouée garde sa place (D9).
alter table public.quiz_runs
  add column if not exists step_id uuid references public.quiz_steps (id) on delete restrict;
create index if not exists quiz_runs_step_id on public.quiz_runs (step_id) where step_id is not null;

-- Le plafond de dix servait à un calcul qui disparaît (D13).
alter table public.quiz_runs drop constraint if exists quiz_runs_step_check;
alter table public.quiz_runs add constraint quiz_runs_step_check check (step between 1 and 999);

-- Toutes les étapes, avec leur numéro et où elles en sont :
--
--   'draft'    un brouillon, sans numéro ;
--   'planned'  sa date est à venir, ou celle de son thème ;
--   'opening'  prête, elle attend que son thème s'ouvre ;
--   'online'   on y joue.
--
-- `at` : quand on y joue pour la première fois. Vide si le thème est fermé.
create or replace function public.quiz_steps_ranked()
returns table (
  id uuid, theme text, level smallint, name text, question_ids uuid[], released_at timestamptz,
  step integer, state text, at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.theme, s.level, s.name, s.question_ids, s.released_at,
         case when s.released_at is not null then
           row_number() over (partition by s.theme, s.level, s.released_at is null
                              order by s.released_at, s.created_at, s.id) end::integer,
         case when s.released_at is null then 'draft'
              when s.released_at > public.quiz_now() or t.opens_at > public.quiz_now() then 'planned'
              when t.opens_at is null then 'opening'
              else 'online' end,
         case when s.released_at is not null and t.opens_at is not null
              then greatest(s.released_at, t.opens_at) end
  from public.quiz_steps s
  join public.quiz_themes t on t.tag_key = s.theme;
$$;

-- Une étape qui ne bouge plus : on y joue, ou quelqu'un y a joué (D9).
create or replace function public.quiz_step_fixed(p_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.quiz_steps_ranked() s where s.id = p_id and s.state = 'online')
      or exists (select 1 from public.quiz_runs r where r.step_id = p_id);
$$;

-- ─── 3. Choisir et réparer ───────────────────────────────────────────────

-- Une question libre, donc dans aucune étape (D5), du thème et du niveau
-- demandés. Nul s'il n'y en a plus : ces deux-là ne se relâchent pas. D'abord
-- `p_first`, puis ce qui ne répète ni une réponse ni trop une œuvre, puis
-- celles qui ne serviraient à aucun autre thème.
create or replace function public.quiz_step_pick(
  p_theme text, p_level integer, p_taken uuid[], p_first uuid[] default '{}'
)
returns uuid
language sql
volatile
set search_path = ''
as $$
  with taken as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 where q.id = any (p_taken) and q.good is not null) as goods,
           array(select i.item_id from public.quiz_question_items i
                 where i.question_id = any (p_taken)
                 group by i.item_id having count(*) >= 2) as items
  )
  select q.id
  from public.quiz_questions q
  join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = p_theme
  cross join taken t
  where q.status = 'ready' and q.level = p_level and q.id <> all (p_taken)
    and not exists (select 1 from public.quiz_steps s where q.id = any (s.question_ids))
  order by
    q.id <> all (p_first),
    public.quiz_norm(q.good) = any (t.goods)
      or exists (select 1 from public.quiz_question_items i
                 where i.question_id = q.id and i.item_id = any (t.items)),
    (select count(*) from public.quiz_question_tags o where o.question_id = q.id),
    random()
  limit 1;
$$;

-- Les questions d'une étape, prêtes à jouer. Une question sortie de la réserve
-- est remplacée par une libre (D10). S'il n'y en a pas, elle garde sa place
-- pour le jour où elle revient, et l'étape se joue à sept.
create or replace function public.quiz_step_ready(p_id uuid)
returns uuid[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_step public.quiz_steps;
  v_ids  uuid[];
  v_out  record;
  v_new  uuid;
begin
  -- Le cas de tous les jours, sans rien verrouiller.
  select * into v_step from public.quiz_steps s where s.id = p_id;
  if v_step.id is null or not exists (
    select 1 from unnest(v_step.question_ids) as x(id)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
  ) then
    return v_step.question_ids;
  end if;

  perform pg_advisory_xact_lock(hashtext('public.quiz_steps'));
  select * into v_step from public.quiz_steps s where s.id = p_id for update;
  v_ids := v_step.question_ids;
  for v_out in
    select x.id, x.pos
    from unnest(v_ids) with ordinality as x(id, pos)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
    order by x.pos
  loop
    v_new := public.quiz_step_pick(v_step.theme, v_step.level, v_ids);
    exit when v_new is null;
    v_ids[v_out.pos] := v_new;
  end loop;

  if v_ids <> v_step.question_ids then
    update public.quiz_steps s
    set question_ids = v_ids, repaired_at = public.quiz_now(), revision = s.revision + 1, updated_at = now()
    where s.id = p_id;
  end if;

  return array(select x.id from unnest(v_ids) with ordinality as x(id, pos)
               join public.quiz_questions q on q.id = x.id and q.status = 'ready'
               order by x.pos);
end;
$$;

-- Toutes les étapes datées. Un brouillon attend l'équipe, qui voit le trou.
create or replace function public.quiz_steps_repair()
returns void
language sql
volatile
set search_path = ''
as $$
  select public.quiz_step_ready(s.id)
  from public.quiz_steps s
  where s.released_at is not null and exists (
    select 1 from unnest(s.question_ids) as x(id)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready')
  order by s.released_at, s.id;
$$;

-- ─── 4. Le quiz du jour évite les étapes (D15) ───────────────────────────

-- Reprise du 58, plus un critère, l'avant-dernier :
--
--   1. le bon rayon ;
--   2. pas sortie à moins de soixante jours ;
--   3. ni la même œuvre, ni la même réponse qu'une autre du quiz ;
--   4. le bon niveau ;
--   5. dans aucune étape en ligne ce jour-là, ni dans les quinze jours ;
--   6. jamais sortie, sinon la plus ancienne.
create or replace function public.quiz_pick(p_tag text, p_level integer, p_day date, p_taken uuid[])
returns uuid
language sql
volatile
set search_path = ''
as $$
  with used as (
    select x.id, min(abs(d.day - p_day)) as gap
    from public.quiz_days d
    cross join unnest(d.question_ids) as x(id)
    where d.day <> p_day
    group by x.id
  ),
  in_steps as (
    select distinct x.id
    from public.quiz_steps_ranked() s
    cross join unnest(s.question_ids) as x(id)
    where s.at < (p_day + 16)::timestamp at time zone 'Europe/Paris'
  ),
  taken as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 where q.id = any (p_taken) and q.good is not null) as goods,
           array(select l.item_id from public.quiz_question_items l
                 where l.question_id = any (p_taken)) as items
  )
  select q.id
  from public.quiz_questions q
  cross join taken t
  left join used u on u.id = q.id
  left join in_steps i on i.id = q.id
  where q.status = 'ready' and q.id <> all (p_taken)
  order by
    not exists (select 1 from public.quiz_question_tags l
                where l.question_id = q.id and l.tag_key = p_tag),
    coalesce(u.gap < 60, false),
    public.quiz_norm(q.good) = any (t.goods)
      or exists (select 1 from public.quiz_question_items l
                 where l.question_id = q.id and l.item_id = any (t.items)),
    q.level <> p_level,
    i.id is not null,
    u.gap desc nulls first,
    random()
  limit 1;
$$;

-- ─── 5. Jouer une étape (D1) ─────────────────────────────────────────────

-- Reprise du 58 : dans un thème, la remplaçante est celle de l'étape réparée.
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
  -- Les questions du jour ou de l'étape, d'aplomb.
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
  if v_run.kind = 'daily' then
    v_source := public.quiz_day_ready(v_run.day);
  else
    v_source := public.quiz_step_ready(v_run.step_id);
  end if;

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

-- Reprise du 58, plus le nom de l'étape (D3).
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
    'theme', r.theme, 'level', r.level, 'step', r.step,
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
  from public.quiz_runs r
  left join public.quiz_tags g on g.key = r.theme
  cross join lateral (select public.quiz_shelves(r.question_ids) as shelves) s
  where r.id = p_run;
$$;

-- Reprise du 58 : les étapes sont celles qu'on a sorties. En plus, ce qui
-- arrive (D4) et ce qui vient de sortir (D14) :
--
--   par thème   `fresh` : une étape sortie depuis l'ouverture, il y a moins de
--               sept jours, que ce compte n'a pas commencée ;
--   par niveau  `names`, dans l'ordre des étapes, et `soon`, la prochaine ;
--   `next`      le prochain thème programmé, et son jour.
--
-- D'une étape à venir, seuls le nom et le jour de la toute prochaine sortent.
create or replace function public.quiz_home()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_day date;
begin
  if not public.quiz_open() then
    return jsonb_build_object('open', false);
  end if;
  v_day := public.quiz_player_day(v_uid);

  return (
    with ranked as (
      select * from public.quiz_steps_ranked()
    ),
    sizes as (
      select s.theme, s.level, count(*)::integer as steps, jsonb_agg(s.name order by s.step) as names
      from ranked s where s.state = 'online'
      group by s.theme, s.level
    ),
    mine as (
      select r.theme, r.level, r.step,
             bool_or(r.finished_at is not null) as done,
             max(coalesce(r.finished_at, r.started_at)) as last_at,
             -- Le meilleur score, en part : une partie a pu perdre une question.
             (array_agg(jsonb_build_object('score', r.score, 'total', cardinality(r.question_ids))
                order by r.score::numeric / cardinality(r.question_ids) desc)
              filter (where r.finished_at is not null))[1] as best,
             max((select count(*) from unnest(r.rights) as x(was_right) where x.was_right is not null))
               filter (where r.finished_at is null) as answered
      from public.quiz_runs r
      where r.user_id = v_uid and r.kind = 'theme'
      group by r.theme, r.level, r.step
    ),
    levels as (
      select s.theme, s.level, s.steps, s.names,
             count(m.step) filter (where m.done)::integer as done,
             coalesce(jsonb_agg(m.best order by m.step) filter (where m.done), '[]'::jsonb) as best,
             -- Une étape commencée et pas finie : neuve, ou rejouée.
             (select jsonb_agg(jsonb_build_object('step', o.step, 'answered', o.answered) order by o.step)
              from mine o where o.theme = s.theme and o.level = s.level
                and o.step <= s.steps and o.answered is not null) as started,
             (select jsonb_build_object('step', n.step, 'name', n.name,
                                        'day', (n.at at time zone 'Europe/Paris')::date)
              from ranked n
              where n.theme = s.theme and n.level = s.level and n.state = 'planned'
              order by n.step limit 1) as soon,
             max(m.last_at) as last_at
      from sizes s
      left join mine m on m.theme = s.theme and m.level = s.level and m.step <= s.steps
      group by s.theme, s.level, s.steps, s.names
    ),
    -- Sorties depuis moins de sept jours, après l'ouverture de leur thème, et pas commencées.
    news as (
      select f.theme, f.level, f.step
      from ranked f
      join public.quiz_themes t on t.tag_key = f.theme
      where f.state = 'online' and f.released_at > t.opens_at
        and f.released_at > public.quiz_now() - interval '7 days'
        and not exists (select 1 from public.quiz_runs r where r.user_id = v_uid and r.step_id = f.id)
    )
    select jsonb_build_object(
      'open', true,
      'daily', (
        select jsonb_build_object(
          'day', v_day,
          'run', r.id,
          'answered', coalesce((select count(*) from unnest(r.rights) as x(was_right)
                                where x.was_right is not null), 0),
          'total', coalesce(cardinality(r.question_ids), 8),
          'finished', r.finished_at is not null,
          'score', r.score)
        from (select 1) as one
        left join public.quiz_runs r on r.user_id = v_uid and r.kind = 'daily' and r.day = v_day
      ),
      'themes', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint,
          'last_at', l.last_at, 'last_level', l.last_level,
          'steps', l.steps, 'done', l.done, 'levels', l.levels,
          'fresh', exists (select 1 from news n where n.theme = g.key)
          ) order by t.position), '[]'::jsonb)
        from public.quiz_themes t
        join public.quiz_tags g on g.key = t.tag_key
        join (
          select v.theme, sum(v.steps)::integer as steps, sum(v.done)::integer as done,
                 max(v.last_at) as last_at,
                 (array_agg(v.level order by v.last_at desc nulls last)
                  filter (where v.last_at is not null))[1] as last_level,
                 jsonb_agg(jsonb_build_object('level', v.level, 'steps', v.steps, 'done', v.done,
                                              'best', v.best, 'started', coalesce(v.started, '[]'::jsonb),
                                              'names', v.names, 'soon', v.soon,
                                              -- Celle qui s'ouvre à lui vient de sortir.
                                              'fresh', exists (
                                                select 1 from news n
                                                where n.theme = v.theme and n.level = v.level
                                                  and n.step = v.done + 1))
                           order by v.level) as levels
          from levels v group by v.theme
        ) l on l.theme = t.tag_key
      ),
      'next', (
        select jsonb_build_object('key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint,
                                  'day', (t.opens_at at time zone 'Europe/Paris')::date)
        from public.quiz_themes t
        join public.quiz_tags g on g.key = t.tag_key
        where t.opens_at > public.quiz_now()
          and exists (select 1 from ranked s where s.theme = t.tag_key and s.released_at <= t.opens_at)
        order by t.opens_at, t.position limit 1
      )
    )
  );
end;
$$;

-- Reprise du 58 : les huit questions sont celles de l'étape.
create or replace function public.quiz_start(
  p_kind text,
  p_theme text default null,
  p_level integer default null,
  p_step integer default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_run     public.quiz_runs;
  v_day     date;
  v_ids     uuid[];
  v_step_id uuid;
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('daily', 'theme') then
    raise exception 'quiz_kind_unknown' using errcode = '22023';
  end if;
  if not public.quiz_open() then
    return jsonb_build_object('error', 'quiz_closed');
  end if;

  if p_kind = 'daily' then
    v_day := public.quiz_player_day(v_uid);
    select * into v_run from public.quiz_runs r
    where r.user_id = v_uid and r.kind = 'daily' and r.day = v_day;
  else
    if not exists (select 1 from public.quiz_themes t
                   where t.tag_key = p_theme and t.opens_at <= public.quiz_now()) then
      return jsonb_build_object('error', 'quiz_theme_closed');
    end if;
    select * into v_run from public.quiz_runs r
    where r.user_id = v_uid and r.kind = 'theme' and r.finished_at is null
      and r.theme = p_theme and r.level = p_level and r.step = p_step;
  end if;

  if v_run.id is not null then
    v_run := public.quiz_run_refresh(v_run.id);
  end if;

  if v_run.id is null then
    if p_kind = 'daily' then
      v_ids := public.quiz_day_ready(v_day);
    else
      select s.id into v_step_id from public.quiz_steps_ranked() s
      where s.theme = p_theme and s.level = p_level and s.step = p_step and s.state = 'online';
      -- Dans l'ordre, niveau par niveau (58-D1, 58-D5).
      if v_step_id is null
         or (p_step > 1 and not exists (
           select 1 from public.quiz_runs r
           where r.user_id = v_uid and r.kind = 'theme' and r.finished_at is not null
             and r.theme = p_theme and r.level = p_level and r.step = p_step - 1)) then
        return jsonb_build_object('error', 'quiz_step_locked');
      end if;
      v_ids := public.quiz_step_ready(v_step_id);
    end if;
    if coalesce(cardinality(v_ids), 0) = 0 then
      return jsonb_build_object('error', 'quiz_empty');
    end if;

    insert into public.quiz_runs (user_id, kind, day, theme, level, step, step_id, question_ids,
                                  picked, rights, fixed, started_at)
    values (v_uid, p_kind, v_day,
            case when p_kind = 'theme' then p_theme end,
            case when p_kind = 'theme' then p_level end,
            case when p_kind = 'theme' then p_step end,
            v_step_id,
            v_ids,
            array_fill(null::text, array[cardinality(v_ids)]),
            array_fill(null::boolean, array[cardinality(v_ids)]),
            array_fill(false, array[cardinality(v_ids)]),
            public.quiz_now())
    on conflict do nothing
    returning * into v_run;

    -- Deux téléphones en même temps : le second reprend la partie du premier.
    if v_run.id is null then
      select * into v_run from public.quiz_runs r
      where r.user_id = v_uid and r.kind = p_kind
        and case when p_kind = 'daily' then r.day = v_day
                 else r.finished_at is null and r.theme = p_theme
                      and r.level = p_level and r.step = p_step end;
    end if;
  end if;

  return jsonb_build_object('run', public.quiz_run_json(v_run.id));
end;
$$;

-- Le tirage par compte et le compte d'étapes ne servent plus.
drop function if exists public.quiz_draw(uuid, text, integer, integer, uuid[]);
drop function if exists public.quiz_theme_steps();
drop function if exists public.admin_quiz_themes();
drop function if exists public.admin_quiz_theme_save(text, boolean);

-- ─── 6. Le back-office : lire ────────────────────────────────────────────

-- Ce qu'on sait d'une étape jouée : combien de comptes l'ont finie, et leur
-- premier score en moyenne, sur huit. Les suivants rejouent les mêmes
-- questions. Des totaux, jamais qui.
create or replace function public.quiz_step_figures(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'played', exists (select 1 from public.quiz_runs r where r.step_id = p_id),
    'players', count(*),
    'average', round(avg(f.score * 8.0 / f.total), 1))
  from (
    select distinct on (r.user_id) r.score, cardinality(r.question_ids) as total
    from public.quiz_runs r
    where r.step_id = p_id and r.finished_at is not null
    order by r.user_id, r.finished_at
  ) f;
$$;

-- Tous les thèmes, et tout ce qui arrive. Une sortie est une étape, ou un thème
-- avec les étapes qui s'ouvrent en même temps que lui.
create or replace function public.admin_quiz_board()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_steps_repair();
  return (
    with ranked as (
      select s.*, (select count(*) from public.quiz_questions q
                   where q.id = any (s.question_ids) and q.status = 'ready')::integer as ready
      from public.quiz_steps_ranked() s
    ),
    tagged as (
      select t.tag_key, t.position, t.opens_at,
             jsonb_build_object('key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint) as tag
      from public.quiz_themes t join public.quiz_tags g on g.key = t.tag_key
    ),
    coming as (
      select t.tag, t.opens_at as at, null::uuid as id, null::smallint as level, null::integer as step,
             null::text as name, t.position, null::integer as missing,
             (select count(*) from ranked s
              where s.theme = t.tag_key and s.released_at <= t.opens_at)::integer as steps
      from tagged t where t.opens_at > public.quiz_now()
      union all
      select t.tag, s.at, s.id, s.level, s.step, s.name, t.position, 8 - s.ready, null
      from ranked s join tagged t on t.tag_key = s.theme
      where s.state = 'planned' and s.released_at > t.opens_at
    )
    select jsonb_build_object(
      'themes', (
        select jsonb_agg(t.tag || jsonb_build_object(
          'position', t.position, 'opens_at', t.opens_at,
          'open', coalesce(t.opens_at <= public.quiz_now(), false),
          'online', n.online, 'planned', n.planned, 'opening', n.opening, 'drafts', n.drafts,
          'complete', n.complete, 'next_at', n.next_at, 'missing', n.missing) order by t.position, t.tag_key)
        from tagged t
        cross join lateral (
          select count(*) filter (where s.state = 'online')::integer as online,
                 count(*) filter (where s.state = 'planned')::integer as planned,
                 count(*) filter (where s.state = 'opening')::integer as opening,
                 count(*) filter (where s.state = 'draft')::integer as drafts,
                 -- Huit questions prêtes, datée ou non : de quoi ouvrir un thème.
                 count(*) filter (where s.ready = 8)::integer as complete,
                 min(s.at) filter (where s.state = 'planned') as next_at,
                 count(*) filter (where s.state <> 'draft' and s.ready < 8)::integer as missing
          from ranked s where s.theme = t.tag_key
        ) n
      ),
      'releases', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'theme', c.tag, 'at', c.at, 'id', c.id, 'level', c.level, 'step', c.step, 'name', c.name,
          'missing', c.missing, 'steps', c.steps) order by c.at, c.position, c.level, c.step), '[]'::jsonb)
        from coming c
      )
    )
  );
end;
$$;

-- Un thème et ses étapes, niveau par niveau : les datées dans l'ordre, puis les
-- brouillons. `free` : les questions prêtes qui ne sont dans aucune étape.
create or replace function public.admin_quiz_theme(p_key text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_steps_repair();
  return (
    select jsonb_build_object(
      'key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint,
      'opens_at', t.opens_at, 'open', coalesce(t.opens_at <= public.quiz_now(), false),
      'levels', (
        select jsonb_agg(jsonb_build_object(
          'level', v.level,
          'free', (select count(*) from public.quiz_questions q
                   join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = t.tag_key
                   where q.status = 'ready' and q.level = v.level
                     and not exists (select 1 from public.quiz_steps o where q.id = any (o.question_ids))),
          'steps', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', s.id, 'step', s.step, 'name', s.name, 'state', s.state,
              'released_at', s.released_at, 'at', s.at, 'repaired_at', e.repaired_at,
              'questions', cardinality(s.question_ids),
              'ready', (select count(*) from public.quiz_questions q
                        where q.id = any (s.question_ids) and q.status = 'ready'))
              || public.quiz_step_figures(s.id)
              order by s.step nulls last, e.created_at), '[]'::jsonb)
            from public.quiz_steps_ranked() s
            join public.quiz_steps e on e.id = s.id
            where s.theme = t.tag_key and s.level = v.level)
          ) order by v.level)
        from generate_series(1, 3) as v(level)))
    from public.quiz_themes t
    join public.quiz_tags g on g.key = t.tag_key
    where t.tag_key = p_key
  );
end;
$$;

-- Une étape et ses questions, en clair. `others` : les sorties des autres du
-- même niveau, pour dire le numéro qu'elle prendrait à une date.
create or replace function public.quiz_step_json(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', s.id, 'revision', e.revision, 'level', s.level, 'step', s.step, 'name', s.name,
    'state', s.state, 'released_at', s.released_at, 'at', s.at, 'repaired_at', e.repaired_at,
    'theme', jsonb_build_object('key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint,
                                'opens_at', t.opens_at,
                                'open', coalesce(t.opens_at <= public.quiz_now(), false)),
    'others', (select coalesce(jsonb_agg(o.released_at order by o.released_at), '[]'::jsonb)
               from public.quiz_steps o
               where o.theme = s.theme and o.level = s.level and o.id <> s.id and o.released_at is not null),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', q.id, 'prompt', q.prompt, 'emojis', q.emojis, 'good', q.good,
        'level', q.level, 'status', q.status,
        -- L'étiquette du thème a pu partir depuis.
        'on_theme', exists (select 1 from public.quiz_question_tags l
                            where l.question_id = q.id and l.tag_key = s.theme)) order by x.pos), '[]'::jsonb)
      from unnest(s.question_ids) with ordinality as x(id, pos)
      join public.quiz_questions q on q.id = x.id))
    || public.quiz_step_figures(s.id)
  from public.quiz_steps_ranked() s
  join public.quiz_steps e on e.id = s.id
  join public.quiz_themes t on t.tag_key = s.theme
  join public.quiz_tags g on g.key = s.theme
  where s.id = p_id;
$$;

create or replace function public.admin_quiz_step(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_steps_repair();
  return public.quiz_step_json(p_id);
end;
$$;

-- De quoi remplir une place d'une étape, ou remplacer `p_out` : les questions
-- prêtes du thème, hors de celle-ci. Les libres d'abord, puis celles d'une étape
-- qui n'est pas sortie (D16), puis, pour mémoire, celles qui servent déjà.
--
-- `place` : l'étape où elle est, et `effect`, ce que la prendre y change :
--
--   'swap'    `p_out` prend sa place ;
--   'refill'  une question libre prend sa place ;
--   'undate'  rien ne peut la remplacer : l'étape redevient un brouillon ;
--   'leave'   elle quitte un brouillon ;
--   null      on ne peut pas la prendre.
create or replace function public.admin_quiz_step_search(
  p_id uuid, p_out uuid default null, p_level integer default null, p_pattern text default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with here as (
    select s.id, s.theme, s.level, s.question_ids from public.quiz_steps s where s.id = p_id
  ),
  leaving as (
    select q.id, q.level from public.quiz_questions q, here h
    where q.id = p_out and q.id = any (h.question_ids) and q.status = 'ready'
  ),
  kept as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 where q.id = any (h.question_ids) and q.id is distinct from p_out) as goods
    from here h
  ),
  coming as (
    select x.id, min(d.day) as day
    from public.quiz_days d cross join unnest(d.question_ids) as x(id)
    where d.day >= public.quiz_today() group by x.id
  ),
  places as (
    select x.id as question_id, s.id, s.theme, s.level, s.step, s.name, s.state, s.at,
           public.quiz_step_fixed(s.id) as fixed
    from public.quiz_steps_ranked() s cross join unnest(s.question_ids) as x(id)
    where s.id <> p_id
  ),
  found as (
    select q.id, q.prompt, q.emojis, q.good, q.level, c.day as daily,
           public.quiz_norm(q.good) = any (k.goods) as twin,
           case when p.fixed then 2 when p.id is not null then 1 else 0 end as rank,
           case when p.id is not null then jsonb_build_object(
             'theme', g.label, 'level', p.level, 'step', p.step, 'name', p.name,
             'state', p.state, 'at', p.at,
             'effect', case
               when p.fixed then null
               when p.state = 'draft' then 'leave'
               when exists (select 1 from leaving o
                            join public.quiz_question_tags l on l.question_id = o.id and l.tag_key = p.theme
                            where o.level = p.level) then 'swap'
               when exists (select 1 from public.quiz_questions o
                            join public.quiz_question_tags l on l.question_id = o.id and l.tag_key = p.theme
                            where o.status = 'ready' and o.level = p.level and o.id <> q.id
                              and not exists (select 1 from public.quiz_steps e
                                              where o.id = any (e.question_ids))) then 'refill'
               else 'undate' end) end as place
    from here h
    cross join kept k
    join public.quiz_questions q on q.status = 'ready' and q.id <> all (h.question_ids)
    join public.quiz_question_tags t on t.question_id = q.id and t.tag_key = h.theme
    left join places p on p.question_id = q.id
    left join public.quiz_tags g on g.key = p.theme
    left join coming c on c.id = q.id
    where (p_level is null or q.level = p_level)
      and (p_pattern is null or q.search like p_pattern
           or exists (select 1 from public.quiz_question_items i
                      join public.items w on w.id = i.item_id
                      where i.question_id = q.id and public.quiz_norm(w.title) like p_pattern))
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'questions', (
      select coalesce(jsonb_agg(to_jsonb(b) - 'rank' - 'ord' order by b.ord), '[]'::jsonb)
      from (
        select f.*, row_number() over (
          order by f.rank, f.level <> (select h.level from here h), f.twin, f.daily is not null,
                   hashtext(f.id::text || p_id::text), f.id) as ord
        from found f order by ord limit 30
      ) b
    ));
$$;

-- ─── 7. Le back-office : écrire ──────────────────────────────────────────

-- Verrouille une étape et refuse d'écrire par-dessus ce qu'on n'a pas vu.
create or replace function public.quiz_step_lock(p_id uuid, p_revision integer, p_by uuid)
returns public.quiz_steps
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_step public.quiz_steps;
begin
  if p_by is null then
    raise exception 'quiz_step_needs_author' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.quiz_steps'));
  select * into v_step from public.quiz_steps s where s.id = p_id for update;
  if not found then
    raise exception 'quiz_step_unknown' using errcode = 'P0002';
  end if;
  if v_step.revision is distinct from p_revision then
    raise exception 'quiz_step_changed'
      using errcode = 'P0001', hint = 'L''étape a changé depuis qu''elle a été lue.';
  end if;
  return v_step;
end;
$$;

-- Un brouillon vide, au bout d'un niveau.
create or replace function public.admin_quiz_step_create(p_theme text, p_level integer, p_by uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_by is null then
    raise exception 'quiz_step_needs_author' using errcode = '22023';
  end if;
  if not exists (select 1 from public.quiz_themes t where t.tag_key = p_theme) then
    raise exception 'quiz_theme_unknown' using errcode = 'P0002';
  end if;
  insert into public.quiz_steps (theme, level, changed_by) values (p_theme, p_level, p_by)
  returning id into v_id;
  return public.quiz_step_json(v_id);
end;
$$;

-- Les questions d'une étape, dans leur ordre. Datée, elle en garde huit. En
-- prendre une dans une autre étape pas encore sortie la remplace là-bas (D16).
--
-- Rend l'étape, et `moved`, ce qui a bougé ailleurs.
create or replace function public.admin_quiz_step_questions(
  p_id uuid, p_revision integer, p_questions uuid[], p_by uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_step  public.quiz_steps := public.quiz_step_lock(p_id, p_revision, p_by);
  v_ids   uuid[] := coalesce(p_questions, '{}');
  v_moved jsonb := '[]'::jsonb;
  v_place record;
  v_new   uuid;
begin
  if v_ids <> '{}' and not public.quiz_ids_ok(v_ids) then
    raise exception 'quiz_step_questions_bad' using errcode = '22023';
  end if;
  if v_step.released_at is not null and cardinality(v_ids) <> 8 then
    raise exception 'quiz_step_needs_eight' using errcode = '23514';
  end if;
  -- Une question qui arrive doit être prête, et du thème.
  if exists (
    select 1 from unnest(v_ids) as x(id)
    where x.id <> all (v_step.question_ids)
      and not exists (
        select 1 from public.quiz_questions q
        join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = v_step.theme
        where q.id = x.id and q.status = 'ready')
  ) then
    raise exception 'quiz_step_question_off' using errcode = '23514';
  end if;

  -- D'abord ici : celles qui partent deviennent libres pour les autres étapes.
  update public.quiz_steps s
  set question_ids = v_ids, changed_by = p_by, repaired_at = null,
      revision = s.revision + 1, updated_at = now()
  where s.id = p_id;

  for v_place in
    select x.id as question_id, s.id, s.theme, s.level, s.step, s.name, s.state, g.label
    from unnest(v_ids) as x(id)
    join public.quiz_steps_ranked() s on s.id <> p_id and x.id = any (s.question_ids)
    join public.quiz_tags g on g.key = s.theme
    order by s.id, x.id
  loop
    if public.quiz_step_fixed(v_place.id) then
      raise exception 'quiz_question_online' using errcode = '23514';
    end if;
    v_new := null;
    if v_place.state <> 'draft' then
      select public.quiz_step_pick(v_place.theme, v_place.level, s.question_ids, v_step.question_ids)
      into v_new from public.quiz_steps s where s.id = v_place.id;
    end if;
    update public.quiz_steps s
    set question_ids = case when v_new is null then array_remove(s.question_ids, v_place.question_id)
                            else array_replace(s.question_ids, v_place.question_id, v_new) end,
        released_at = case when v_new is not null then s.released_at end,
        changed_by = p_by, revision = s.revision + 1, updated_at = now()
    where s.id = v_place.id;
    v_moved := v_moved || jsonb_build_object(
      'id', v_place.id, 'theme', v_place.label, 'level', v_place.level, 'step', v_place.step,
      'name', v_place.name, 'question', v_new, 'undated', v_new is null and v_place.state <> 'draft');
  end loop;

  return jsonb_build_object('step', public.quiz_step_json(p_id), 'moved', v_moved);
end;
$$;

-- Remplit les places vides avec des questions libres. Rend l'étape, et combien
-- ont été trouvées.
create or replace function public.admin_quiz_step_fill(p_id uuid, p_revision integer, p_by uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_step public.quiz_steps := public.quiz_step_lock(p_id, p_revision, p_by);
  v_ids  uuid[] := v_step.question_ids;
  v_new  uuid;
begin
  while cardinality(v_ids) < 8 loop
    v_new := public.quiz_step_pick(v_step.theme, v_step.level, v_ids);
    exit when v_new is null;
    v_ids := v_ids || v_new;
  end loop;
  if v_ids <> v_step.question_ids then
    update public.quiz_steps s
    set question_ids = v_ids, changed_by = p_by, revision = s.revision + 1, updated_at = now()
    where s.id = p_id;
  end if;
  return jsonb_build_object('step', public.quiz_step_json(p_id),
                            'filled', cardinality(v_ids) - cardinality(v_step.question_ids));
end;
$$;

-- Le nom, facultatif (D3). Il se change même en ligne.
create or replace function public.admin_quiz_step_name(
  p_id uuid, p_revision integer, p_name text, p_by uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_step_lock(p_id, p_revision, p_by);
  update public.quiz_steps s
  set name = nullif(btrim(p_name), ''), changed_by = p_by, revision = s.revision + 1, updated_at = now()
  where s.id = p_id;
  return public.quiz_step_json(p_id);
end;
$$;

-- La sortie : `p_when` vaut 'draft', 'now' ou 'date', avec `p_at`. Jamais dans
-- le passé : le numéro d'une étape déjà jouée bougerait. Et jamais une étape
-- jouée (D9).
create or replace function public.admin_quiz_step_release(
  p_id uuid, p_revision integer, p_when text, p_at timestamptz, p_by uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_step public.quiz_steps := public.quiz_step_lock(p_id, p_revision, p_by);
  v_at   timestamptz;
begin
  if p_when is null or p_when not in ('draft', 'now', 'date') then
    raise exception 'quiz_step_when_unknown' using errcode = '22023';
  end if;
  if exists (select 1 from public.quiz_runs r where r.step_id = p_id) then
    raise exception 'quiz_step_played' using errcode = '23514';
  end if;
  if p_when <> 'draft' then
    if (select count(*) from public.quiz_questions q
        where q.id = any (v_step.question_ids) and q.status = 'ready') <> 8 then
      raise exception 'quiz_step_needs_eight' using errcode = '23514';
    end if;
    v_at := case when p_when = 'now' then public.quiz_now() else p_at end;
    if v_at is null or v_at < public.quiz_now() then
      raise exception 'quiz_step_past' using errcode = '22023';
    end if;
  end if;

  update public.quiz_steps s
  set released_at = v_at, changed_by = p_by, revision = s.revision + 1, updated_at = now()
  where s.id = p_id;
  return public.quiz_step_json(p_id);
end;
$$;

-- Retirer une étape que personne n'a jouée. Ses questions redeviennent libres.
create or replace function public.admin_quiz_step_delete(p_id uuid, p_revision integer, p_by uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_step_lock(p_id, p_revision, p_by);
  if exists (select 1 from public.quiz_runs r where r.step_id = p_id) then
    raise exception 'quiz_step_played' using errcode = '23514';
  end if;
  delete from public.quiz_steps s where s.id = p_id;
end;
$$;

-- Ouvrir un thème, le programmer ou le fermer (D11) : `p_when` vaut 'closed',
-- 'now' ou 'date', avec `p_at`. Trois étapes au moins ce jour-là (58-D6).
create or replace function public.admin_quiz_theme_open(p_key text, p_when text, p_at timestamptz)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_at timestamptz;
begin
  if p_when is null or p_when not in ('closed', 'now', 'date') then
    raise exception 'quiz_theme_when_unknown' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.quiz_steps'));
  if p_when <> 'closed' then
    v_at := case when p_when = 'now' then public.quiz_now() else p_at end;
    if v_at is null or v_at < public.quiz_now() then
      raise exception 'quiz_theme_past' using errcode = '22023';
    end if;
    if (select count(*) from public.quiz_steps s where s.theme = p_key and s.released_at <= v_at) < 3 then
      raise exception 'quiz_theme_too_short' using errcode = '23514';
    end if;
  end if;
  update public.quiz_themes t set opens_at = v_at where t.tag_key = p_key;
  if not found then
    raise exception 'quiz_theme_unknown' using errcode = 'P0002';
  end if;
end;
$$;

-- Décaler tout ce qui n'est pas sorti, étapes et thèmes, de tant de semaines. À
-- l'heure de Paris : 18 h reste 18 h au changement d'heure. Rend combien de
-- sorties ont bougé.
create or replace function public.admin_quiz_releases_shift(p_weeks integer, p_by uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_by    interval := make_interval(weeks => p_weeks);
  v_moved integer;
  v_more  integer;
begin
  if p_by is null then
    raise exception 'quiz_step_needs_author' using errcode = '22023';
  end if;
  if p_weeks is null or p_weeks = 0 or abs(p_weeks) > 8 then
    raise exception 'quiz_shift_bad' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.quiz_steps'));
  if exists (
    select 1 from (
      select s.released_at as at from public.quiz_steps s
      union all select t.opens_at from public.quiz_themes t
    ) a
    where a.at > public.quiz_now()
      and (a.at at time zone 'Europe/Paris' + v_by) at time zone 'Europe/Paris' <= public.quiz_now()
  ) then
    raise exception 'quiz_step_past' using errcode = '22023';
  end if;

  update public.quiz_steps s
  set released_at = (s.released_at at time zone 'Europe/Paris' + v_by) at time zone 'Europe/Paris',
      changed_by = p_by, revision = s.revision + 1, updated_at = now()
  where s.released_at > public.quiz_now();
  get diagnostics v_moved = row_count;
  update public.quiz_themes t
  set opens_at = (t.opens_at at time zone 'Europe/Paris' + v_by) at time zone 'Europe/Paris'
  where t.opens_at > public.quiz_now();
  get diagnostics v_more = row_count;
  return v_moved + v_more;
end;
$$;

-- ─── 8. Les droits des fonctions ─────────────────────────────────────────

do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'quiz_steps_ranked', 'quiz_step_fixed', 'quiz_step_pick', 'quiz_step_ready', 'quiz_steps_repair',
        'quiz_pick', 'quiz_run_refresh', 'quiz_run_json', 'quiz_home', 'quiz_start',
        'quiz_step_figures', 'quiz_step_json', 'quiz_step_lock',
        'admin_quiz_board', 'admin_quiz_theme', 'admin_quiz_step', 'admin_quiz_step_search',
        'admin_quiz_step_create', 'admin_quiz_step_questions', 'admin_quiz_step_fill',
        'admin_quiz_step_name', 'admin_quiz_step_release', 'admin_quiz_step_delete',
        'admin_quiz_theme_open', 'admin_quiz_releases_shift')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
  end loop;
end $$;

grant execute on function public.quiz_home() to anon, authenticated;
grant execute on function public.quiz_start(text, text, integer, integer) to authenticated;

grant execute on function public.admin_quiz_board() to service_role;
grant execute on function public.admin_quiz_theme(text) to service_role;
grant execute on function public.admin_quiz_step(uuid) to service_role;
grant execute on function public.admin_quiz_step_search(uuid, uuid, integer, text) to service_role;
grant execute on function public.admin_quiz_step_create(text, integer, uuid) to service_role;
grant execute on function public.admin_quiz_step_questions(uuid, integer, uuid[], uuid) to service_role;
grant execute on function public.admin_quiz_step_fill(uuid, integer, uuid) to service_role;
grant execute on function public.admin_quiz_step_name(uuid, integer, text, uuid) to service_role;
grant execute on function public.admin_quiz_step_release(uuid, integer, text, timestamptz, uuid) to service_role;
grant execute on function public.admin_quiz_step_delete(uuid, integer, uuid) to service_role;
grant execute on function public.admin_quiz_theme_open(text, text, timestamptz) to service_role;
grant execute on function public.admin_quiz_releases_shift(integer, uuid) to service_role;

comment on function public.quiz_steps_ranked() is
  'Chaque étape avec son numéro, son état et sa vraie date. Le numéro est le rang par date de sortie.';
comment on function public.quiz_step_ready(uuid) is
  'Les questions d''une étape, une question sortie de la réserve remplacée par une libre.';

notify pgrst, 'reload schema';
