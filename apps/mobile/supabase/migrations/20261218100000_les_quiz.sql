-- ─────────────────────────────────────────────────────────────────────────
-- Les quiz : le quiz du jour, les thèmes, jouer, signaler
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 58. Cf. `docs/UX-58-LES-QUIZ.md`, §3 et §5.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS celles du chantier 56 (20261216100000) et du chantier 57
-- (20261217100000), dont elle reprend des fonctions.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `app_config.quiz_enabled`, éteint, et l'horloge des quiz ;
--   2. sept tables, toutes fermées à l'app ;
--   3. le quiz du jour, composé sept jours d'avance ;
--   4. le tirage d'une étape, pour chaque membre ;
--   5. les portes de l'app : l'état, commencer, répondre, revoir, signaler,
--      exporter ;
--   6. ce qui suit un compte : la fréquentation, le récap Discord, un compte
--      récupéré ;
--   7. les fonctions du back-office.
--
-- ─── La bonne réponse ────────────────────────────────────────────────────
--
-- `quiz_run_json` est le seul endroit qui prépare une question pour l'app, et
-- n'y met la bonne réponse qu'une fois la question répondue. Toute porte passe
-- par lui.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune ne connaît ces tables ni ces fonctions. Éteint, rien ne se joue.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-quiz.sql`. Les comportements se
-- contrôlent en local : `apps/mobile/scripts/check-quiz-local.sql`.

-- ─── 1. L'interrupteur et l'horloge ──────────────────────────────────────

alter table public.app_config
  add column if not exists quiz_enabled boolean not null default false;

comment on column public.app_config.quiz_enabled is
  'Les quiz (chantier 58). Éteint par défaut : il s''allume avec la série (59).';

create or replace function public.quiz_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.quiz_enabled from public.app_config c where c.id = 1), false);
$$;

-- Toutes les dates des quiz passent par ici : les contrôles la remplacent pour
-- avancer le temps.
create or replace function public.quiz_now()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;

-- Le jour change à minuit, heure de Paris.
create or replace function public.quiz_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (public.quiz_now() at time zone 'Europe/Paris')::date;
$$;

-- ─── 2. Les tables ───────────────────────────────────────────────────────

-- Une à huit questions, toutes différentes.
create or replace function public.quiz_ids_ok(p_ids uuid[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(
    cardinality(p_ids) between 1 and 8
    and (select count(distinct x.id) from unnest(p_ids) as x(id)) = cardinality(p_ids),
    false);
$$;

-- Le quiz d'une date, le même pour tous (R18).
create table if not exists public.quiz_days (
  day date primary key,
  question_ids uuid[] not null
    check (public.quiz_ids_ok(question_ids) and cardinality(question_ids) = 8),
  -- Nul : composé tout seul. Sinon, le compte du back-office qui l'a choisi.
  composed_by uuid,
  -- Deux personnes qui changent le même jour ne s'écrasent pas.
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Un thème est une étiquette qu'on ouvre (D2).
create table if not exists public.quiz_themes (
  tag_key text primary key references public.quiz_tags (key) on delete restrict,
  is_open boolean not null default false,
  position smallint not null default 0,
  opened_at timestamptz,
  constraint quiz_theme_opened check (not is_open or opened_at is not null)
);

-- Une partie. Une ligne pour huit questions, pas huit lignes (§5.1).
--
-- Elle tient au compte et non au profil : on joue sans pseudo (D15).
create table if not exists public.quiz_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily', 'theme')),
  day date,
  theme text references public.quiz_tags (key) on delete restrict,
  level smallint check (level between 1 and 3),
  step smallint check (step between 1 and 10),
  question_ids uuid[] not null check (public.quiz_ids_ok(question_ids)),
  -- Pour chaque question : la première réponse, si elle était juste, et si la
  -- question ratée a été rattrapée. Nul : pas encore répondue.
  picked text[] not null,
  rights boolean[] not null,
  fixed boolean[] not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Celui du premier coup (D16).
  score smallint,
  constraint quiz_run_kind check (
    (kind = 'daily') = (day is not null)
    and (kind = 'theme') = (theme is not null)
    and (theme is null) = (level is null)
    and (theme is null) = (step is null)
  ),
  constraint quiz_run_aligned check (
    cardinality(picked) = cardinality(question_ids)
    and cardinality(rights) = cardinality(question_ids)
    and cardinality(fixed) = cardinality(question_ids)
  ),
  constraint quiz_run_score check (
    (finished_at is null) = (score is null)
    and (score is null or score between 0 and cardinality(question_ids))
  )
);

-- Une seule partie du jour (D9), une seule partie commencée par étape.
create unique index if not exists quiz_runs_one_a_day
  on public.quiz_runs (user_id, day) where kind = 'daily';
create unique index if not exists quiz_runs_one_open
  on public.quiz_runs (user_id, theme, level, step) where kind = 'theme' and finished_at is null;
create index if not exists quiz_runs_theme
  on public.quiz_runs (user_id, theme, level, step) where kind = 'theme';
-- Les nombres d'un jour, et le récap.
create index if not exists quiz_runs_day on public.quiz_runs (day) where kind = 'daily';
create index if not exists quiz_runs_finished
  on public.quiz_runs (finished_at) where finished_at is not null;

-- Ce qu'un compte a déjà vu, pour ne pas lui reposer la même question (D3).
create table if not exists public.quiz_memory (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  last_right boolean not null,
  last_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- Le vrai niveau d'une question. Des totaux, jamais qui. À part de
-- `quiz_questions`, dont la révision bougerait à chaque réponse.
create table if not exists public.quiz_tallies (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  asked integer not null default 0 check (asked >= 0),
  got_right integer not null default 0,
  constraint quiz_tally_possible check (got_right between 0 and asked)
);

-- « Signaler cette question » (R28). Un seul par compte et par question.
create table if not exists public.quiz_reports (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  reason text not null
    check (reason in ('wrong_answer', 'two_answers', 'unclear', 'other')),
  note text check (note is null or (note = btrim(note) and char_length(note) between 1 and 300)),
  created_at timestamptz not null default now(),
  -- Quand l'équipe a tranché.
  settled_at timestamptz,
  primary key (user_id, question_id)
);

create index if not exists quiz_reports_waiting
  on public.quiz_reports (question_id) where settled_at is null;

-- Les sept rayons et Emojis, dans l'ordre où l'app les montre ; puis ceux qui
-- attendent, dans l'ordre prévu (D2). Rejouée, la migration ne rouvre rien.
insert into public.quiz_themes (tag_key, is_open, position, opened_at)
select x.key, x.ord <= 8, x.ord, case when x.ord <= 8 then now() end
from unnest(array['cinema', 'series_tele', 'jeux_video', 'manga_anime', 'musique', 'livres_bd',
                  'internet', 'emojis', 'annees_80_90', 'frissons', 'voix_francaises',
                  'cosplay', 'resume', 'qui_a_dit']) with ordinality as x(key, ord)
on conflict (tag_key) do nothing;

alter table public.quiz_days enable row level security;
alter table public.quiz_themes enable row level security;
alter table public.quiz_runs enable row level security;
alter table public.quiz_memory enable row level security;
alter table public.quiz_tallies enable row level security;
alter table public.quiz_reports enable row level security;

-- Aucune politique, aucun droit, et pas même au back-office : qui a répondu
-- quoi, ou signalé quoi, ne regarde personne. Il lit des totaux (§7).
revoke all on public.quiz_days from public, anon, authenticated, service_role;
revoke all on public.quiz_themes from public, anon, authenticated, service_role;
revoke all on public.quiz_runs from public, anon, authenticated, service_role;
revoke all on public.quiz_memory from public, anon, authenticated, service_role;
revoke all on public.quiz_tallies from public, anon, authenticated, service_role;
revoke all on public.quiz_reports from public, anon, authenticated, service_role;

comment on table public.quiz_days is 'Le quiz du jour, composé sept jours d''avance ou choisi par l''équipe.';
comment on table public.quiz_themes is 'Les thèmes ouverts dans l''app, et leur ordre.';
comment on table public.quiz_runs is
  'Une partie de quiz : ses questions, la première réponse à chacune, le score. '
  'Cf. docs/UX-58-LES-QUIZ.md.';
comment on table public.quiz_memory is
  'La dernière fois qu''un compte a répondu à une question, et si c''était juste.';
comment on table public.quiz_tallies is
  'Combien de comptes ont découvert une question, et combien ont eu juste. Aucun nom.';
comment on table public.quiz_reports is 'Les questions signalées par les membres.';

-- ─── 3. Le quiz du jour ──────────────────────────────────────────────────

-- Le rayon sous lequel chaque question se montre. Quand elle en a plusieurs,
-- un que les autres n'ont pas pris, et d'abord le plus rare : un quiz de sept
-- rayons montre ses sept couleurs.
create or replace function public.quiz_shelves(p_ids uuid[])
returns text[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_shelves text[] := array_fill(null::text, array[cardinality(p_ids)]);
  v_row     record;
  v_key     text;
begin
  for v_row in
    with tagged as (
      select x.pos, g.key, g.position, count(*) over (partition by g.key) as rarity
      from unnest(p_ids) with ordinality as x(id, pos)
      join public.quiz_question_tags l on l.question_id = x.id
      join public.quiz_tags g on g.key = l.tag_key and g.kind = 'shelf'
    )
    select t.pos, array_agg(t.key order by t.rarity, t.position) as keys
    from tagged t group by t.pos order by count(*), t.pos
  loop
    select k.key into v_key
    from unnest(v_row.keys) with ordinality as k(key, ord)
    order by coalesce(k.key = any (v_shelves), false), k.ord
    limit 1;
    v_shelves[v_row.pos] := v_key;
  end loop;
  return v_shelves;
end;
$$;

-- La meilleure question pour une place du quiz du jour. Rien n'est jamais
-- refusé : ce qu'on ne peut pas tenir se relâche, de la droite vers la gauche.
--
--   1. le bon rayon ;
--   2. pas sortie à moins de soixante jours ;
--   3. ni la même œuvre, ni la même réponse qu'une autre du quiz ;
--   4. le bon niveau ;
--   5. jamais sortie, sinon la plus ancienne.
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
  where q.status = 'ready' and q.id <> all (p_taken)
  order by
    not exists (select 1 from public.quiz_question_tags l
                where l.question_id = q.id and l.tag_key = p_tag),
    coalesce(u.gap < 60, false),
    public.quiz_norm(q.good) = any (t.goods)
      or exists (select 1 from public.quiz_question_items l
                 where l.question_id = q.id and l.item_id = any (t.items)),
    q.level <> p_level,
    u.gap desc nulls first,
    random()
  limit 1;
$$;

-- Huit questions pour une date (D7) : une par rayon et une d'un angle. Quatre
-- douces, trois relevées, une épicée, dans cet ordre. Le rayon qui donne
-- l'épicée change chaque jour. Nul s'il n'y a pas huit questions prêtes.
create or replace function public.quiz_day_compose(p_day date)
returns uuid[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_shelves text[] := array(select g.key from public.quiz_tags g
                            where g.kind = 'shelf' order by g.position);
  v_angles  text[] := array['emojis', 'annees_80_90', 'frissons'];
  v_turn    integer := p_day - date '2020-01-01';
  v_ids     uuid[] := '{}';
  v_id      uuid;
  v_slot    record;
begin
  -- Les places les plus difficiles à remplir d'abord.
  for v_slot in
    select v_angles[1 + v_turn % 3] as tag, 1 as level, -1 as rank
    union all
    select v_shelves[1 + (v_turn + j) % cardinality(v_shelves)],
           case when j = 0 then 3 when j <= 3 then 2 else 1 end, j
    from generate_series(0, 6) as j
    order by rank
  loop
    v_id := public.quiz_pick(v_slot.tag, v_slot.level, p_day, v_ids);
    if v_id is null then
      return null;
    end if;
    v_ids := v_ids || v_id;
  end loop;

  return array(select q.id from public.quiz_questions q
               where q.id = any (v_ids) order by q.level, random());
end;
$$;

-- Le quiz d'une date, prêt à jouer : composé s'il manque, et réparé si une de
-- ses questions est sortie de la réserve (D8, D10). Nul si la réserve est vide.
create or replace function public.quiz_day_ready(p_day date)
returns uuid[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids     uuid[];
  v_taken   uuid[];
  v_shelves text[];
  v_row     record;
  v_new     uuid;
begin
  -- Le cas de tous les jours, sans rien verrouiller.
  select d.question_ids into v_ids from public.quiz_days d where d.day = p_day;
  if v_ids is not null and not exists (
    select 1 from unnest(v_ids) as x(id)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
  ) then
    return v_ids;
  end if;

  -- À minuit, plusieurs membres peuvent arriver ensemble : un seul compose.
  perform pg_advisory_xact_lock(hashtext('public.quiz_days'));
  select d.question_ids into v_ids from public.quiz_days d where d.day = p_day for update;

  if v_ids is null then
    v_ids := public.quiz_day_compose(p_day);
    if v_ids is not null then
      insert into public.quiz_days (day, question_ids) values (p_day, v_ids);
    end if;
    return v_ids;
  end if;

  v_shelves := public.quiz_shelves(v_ids);
  v_taken := v_ids;
  for v_row in
    select x.pos, q.level
    from unnest(v_ids) with ordinality as x(id, pos)
    left join public.quiz_questions q on q.id = x.id
    where q.status is distinct from 'ready'
    order by x.pos
  loop
    v_new := public.quiz_pick(
      v_shelves[v_row.pos],
      coalesce(v_row.level, case when v_row.pos <= 4 then 1 when v_row.pos <= 7 then 2 else 3 end),
      p_day, v_taken);
    if v_new is not null then
      v_ids[v_row.pos] := v_new;
      v_taken := v_taken || v_new;
    end if;
  end loop;

  update public.quiz_days d
  set question_ids = v_ids, revision = d.revision + 1, updated_at = now()
  where d.day = p_day and d.question_ids <> v_ids;
  return v_ids;
end;
$$;

-- Aujourd'hui et les six jours qui viennent. Rend le nombre de jours prêts.
create or replace function public.quiz_days_prepare()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  select count(public.quiz_day_ready(public.quiz_today() + j))::integer
  from generate_series(0, 6) as j;
$$;

-- ─── 4. Le tirage d'une étape ────────────────────────────────────────────

-- Une étape pour huit questions prêtes, dix au plus par niveau (D4).
create or replace function public.quiz_theme_steps()
returns table (tag_key text, level smallint, questions integer, steps integer)
language sql
stable
set search_path = ''
as $$
  select t.tag_key, v.level::smallint, count(q.id)::integer, least(10, count(q.id) / 8)::integer
  from public.quiz_themes t
  cross join generate_series(1, 3) as v(level)
  left join (
    public.quiz_question_tags l
    join public.quiz_questions q on q.id = l.question_id and q.status = 'ready'
  ) on l.tag_key = t.tag_key and q.level = v.level
  group by t.tag_key, v.level;
$$;

-- Des questions d'un niveau d'un thème, pour un compte (D3) : celles qu'il n'a
-- jamais vues, puis ses ratées d'au moins trois jours, puis les plus anciennes,
-- donc ses réussies d'il y a longtemps.
--
-- En dernier recours seulement : celles d'un quiz du jour qui arrive (D8), et
-- celles d'une autre étape qu'il a commencée. Une étape évite de reposer deux
-- fois la même réponse, ou plus de deux fois la même œuvre.
create or replace function public.quiz_draw(
  p_user uuid, p_theme text, p_level integer, p_count integer, p_exclude uuid[]
)
returns uuid[]
language sql
volatile
set search_path = ''
as $$
  with busy as (
    select x.id from public.quiz_days d cross join unnest(d.question_ids) as x(id)
    where d.day >= public.quiz_today()
    union
    select x.id from public.quiz_runs r cross join unnest(r.question_ids) as x(id)
    where r.user_id = p_user and r.kind = 'theme' and r.finished_at is null
  ),
  pool as (
    select q.id, m.last_at, public.quiz_norm(q.good) as good,
           coalesce((select min(i.item_id::text) from public.quiz_question_items i
                     where i.question_id = q.id), q.id::text) as work,
           exists (select 1 from busy b where b.id = q.id) as is_busy,
           case when m.question_id is null then 0
                when not m.last_right and m.last_at <= public.quiz_now() - interval '3 days' then 1
                else 2 end as rank
    from public.quiz_questions q
    join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = p_theme
    left join public.quiz_memory m on m.question_id = q.id and m.user_id = p_user
    where q.status = 'ready' and q.level = p_level and q.id <> all (p_exclude)
  ),
  sorted as (
    select p.*,
           row_number() over (partition by p.is_busy, p.rank, p.good order by random()) as nth_good,
           row_number() over (partition by p.is_busy, p.rank, p.work order by random()) as nth_work
    from pool p
  )
  select array(
    select c.id from (
      select s.id from sorted s
      order by s.is_busy, s.rank,
               greatest(s.nth_good - 1, 0) + greatest(s.nth_work - 2, 0),
               s.last_at nulls first, random()
      limit p_count
    ) c
    order by random()
  );
$$;

-- ─── 5. Une partie ───────────────────────────────────────────────────────

-- Écrit une partie, et la ferme si tout est répondu et rattrapé. À la
-- fermeture, la journée compte comme un geste dans la fréquentation (56).
create or replace function public.quiz_run_save(p_run public.quiz_runs)
returns public.quiz_runs
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_run public.quiz_runs := p_run;
begin
  if v_run.finished_at is null and not exists (
    select 1 from unnest(v_run.rights, v_run.fixed) as x(was_right, was_fixed)
    where x.was_right is null or not (x.was_right or x.was_fixed)
  ) then
    v_run.finished_at := public.quiz_now();
    v_run.score := (select count(*) from unnest(v_run.rights) as x(was_right) where x.was_right);
    perform public.quiz_member_day(v_run.user_id);
  end if;

  update public.quiz_runs r
  set question_ids = v_run.question_ids, picked = v_run.picked, rights = v_run.rights,
      fixed = v_run.fixed, finished_at = v_run.finished_at, score = v_run.score
  where r.id = v_run.id;
  return v_run;
end;
$$;

-- Un quiz fini est un geste du jour. Comme au remplacement d'un titre (56), la
-- date s'écrit tout de suite, et une erreur ici n'empêche personne de jouer.
create or replace function public.quiz_member_day(p_user uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  insert into public.member_days as d (user_id, day, acted)
  select p.user_id, public.quiz_today(), true
  from public.member_presence p
  where p.user_id = p_user and p.counted
  on conflict (user_id, day) do update
    set acted = true
    where not d.acted;
exception when others then
  raise warning 'quiz_member_day(%) : %', p_user, sqlerrm;
end;
$$;

-- Remet une partie d'aplomb quand une de ses questions est sortie de la
-- réserve. Pas encore répondue : une autre prend sa place, la même pour tous
-- dans le quiz du jour (D10). Ratée : elle ne se rejoue pas, c'était peut-être
-- elle qui était fausse. Rend une ligne vide si plus rien n'est jouable.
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
  v_day     uuid[];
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
    v_day := public.quiz_day_ready(v_run.day);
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
        where q.id = v_day[v_row.pos] and q.status = 'ready'
          and q.id <> all (v_run.question_ids || v_ids);
        v_new := coalesce(v_new, public.quiz_pick(
          v_shelves[v_row.pos], coalesce(v_row.level, 1), v_run.day, v_run.question_ids || v_ids));
      else
        v_new := (public.quiz_draw(v_run.user_id, v_run.theme, v_run.level, 1,
                                   v_run.question_ids || v_ids))[1];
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

-- Une partie, telle que l'app la reçoit.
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

-- ─── 6. Les portes de l'app ──────────────────────────────────────────────

-- Un refus attendu se rend, {"error": …}, et ne se lève pas : l'app en fait une
-- phrase. Une session qui manque, elle, se lève.

-- Le quiz du jour d'un compte : celui d'aujourd'hui. Jusqu'à minuit et demi,
-- celui de la veille s'il l'avait commencé (R22).
create or replace function public.quiz_player_day(p_user uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select public.quiz_today() - (
    (public.quiz_now() at time zone 'Europe/Paris')::time < time '00:30'
    and exists (
      select 1 from public.quiz_runs r
      where r.user_id = p_user and r.kind = 'daily'
        and r.day = public.quiz_today() - 1 and r.finished_at is null)
  )::integer;
$$;

-- Tout ce que montre l'onglet Quiz et la page d'un thème, en un appel. La seule
-- porte qui répond sans compte, pour une page ouverte dans un navigateur.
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
    with sizes as (
      select * from public.quiz_theme_steps()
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
      select s.tag_key, s.level, s.steps,
             count(m.step) filter (where m.done)::integer as done,
             coalesce(jsonb_agg(m.best order by m.step) filter (where m.done), '[]'::jsonb) as best,
             -- Une étape commencée et pas finie : neuve, ou rejouée.
             (select jsonb_agg(jsonb_build_object('step', o.step, 'answered', o.answered) order by o.step)
              from mine o where o.theme = s.tag_key and o.level = s.level
                and o.step <= s.steps and o.answered is not null) as started,
             max(m.last_at) as last_at
      from sizes s
      left join mine m on m.theme = s.tag_key and m.level = s.level and m.step <= s.steps
      where s.steps > 0
      group by s.tag_key, s.level, s.steps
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
          'steps', l.steps, 'done', l.done, 'levels', l.levels) order by t.position), '[]'::jsonb)
        from public.quiz_themes t
        join public.quiz_tags g on g.key = t.tag_key
        join (
          select v.tag_key, sum(v.steps)::integer as steps, sum(v.done)::integer as done,
                 max(v.last_at) as last_at,
                 (array_agg(v.level order by v.last_at desc nulls last)
                  filter (where v.last_at is not null))[1] as last_level,
                 jsonb_agg(jsonb_build_object('level', v.level, 'steps', v.steps, 'done', v.done,
                                              'best', v.best, 'started', coalesce(v.started, '[]'::jsonb))
                           order by v.level) as levels
          from levels v group by v.tag_key
        ) l on l.tag_key = t.tag_key
        where t.is_open
      ),
      -- « Le prochain thème ouvre bientôt » : le premier fermé qui a trois
      -- étapes (D6).
      'next', (
        select jsonb_build_object('key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint)
        from public.quiz_themes t
        join public.quiz_tags g on g.key = t.tag_key
        where not t.is_open
          and (select sum(s.steps) from sizes s where s.tag_key = t.tag_key) >= 3
        order by t.position limit 1
      )
    )
  );
end;
$$;

-- Commencer, reprendre ou rejouer. Rend {"run": …}. La même partie revient
-- tant qu'elle n'est pas finie, sur ce téléphone ou sur un autre.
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
  v_uid   uuid := (select auth.uid());
  v_run   public.quiz_runs;
  v_day   date;
  v_ids   uuid[];
  v_steps integer;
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
    if not exists (select 1 from public.quiz_themes t where t.tag_key = p_theme and t.is_open) then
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
      select s.steps into v_steps from public.quiz_theme_steps() s
      where s.tag_key = p_theme and s.level = p_level;
      -- Dans l'ordre, niveau par niveau (D1, D5).
      if p_step is null or p_step < 1 or p_step > coalesce(v_steps, 0)
         or (p_step > 1 and not exists (
           select 1 from public.quiz_runs r
           where r.user_id = v_uid and r.kind = 'theme' and r.finished_at is not null
             and r.theme = p_theme and r.level = p_level and r.step = p_step - 1)) then
        return jsonb_build_object('error', 'quiz_step_locked');
      end if;
      v_ids := public.quiz_draw(v_uid, p_theme, p_level, 8, '{}');
    end if;
    if coalesce(cardinality(v_ids), 0) = 0 then
      return jsonb_build_object('error', 'quiz_empty');
    end if;

    insert into public.quiz_runs (user_id, kind, day, theme, level, step, question_ids,
                                  picked, rights, fixed, started_at)
    values (v_uid, p_kind, v_day,
            case when p_kind = 'theme' then p_theme end,
            case when p_kind = 'theme' then p_level end,
            case when p_kind = 'theme' then p_step end,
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

-- Répondre (D12). `p_answer` est le texte touché, pas sa place : si la question
-- a été corrigée entre-temps, la base le voit et ne compte rien.
--
-- `counted` : 'first', la première réponse, la seule qui fait le score ;
-- 'again', une ratée qu'on rejoue ; 'already', déjà reçue, et le même verdict.
-- `{"changed": true, "run": …}` : la question a bougé, la partie à jour suit.
create or replace function public.quiz_answer(p_run uuid, p_question uuid, p_answer text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_run      public.quiz_runs;
  v_question public.quiz_questions;
  v_pos      integer;
  v_answer   text;
  v_right    boolean;
  v_counted  text;
  v_is_new   boolean;
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;
  if p_answer is null or p_question is null then
    raise exception 'quiz_answer_empty' using errcode = '22023';
  end if;

  -- Le verrou : la même réponse envoyée deux fois passe l'une après l'autre.
  select * into v_run from public.quiz_runs r
  where r.id = p_run and r.user_id = v_uid for update;
  if not found then
    return jsonb_build_object('error', 'quiz_run_not_found');
  end if;
  if not public.quiz_open() then
    return jsonb_build_object('error', 'quiz_closed');
  end if;

  v_run := public.quiz_run_refresh(v_run.id);
  if v_run.id is null then
    return jsonb_build_object('error', 'quiz_empty');
  end if;

  v_pos := array_position(v_run.question_ids, p_question);
  if v_pos is not null then
    select * into v_question from public.quiz_questions q where q.id = p_question;
    select a.answer into v_answer
    from unnest(v_question.wrong || v_question.good) as a(answer)
    where public.quiz_norm(a.answer) = public.quiz_norm(p_answer);
  end if;
  v_right := coalesce(v_answer = v_question.good, false);

  if v_pos is null then
    v_counted := null;
  elsif v_run.rights[v_pos]
        -- Déjà répondue, et le premier tour n'est pas fini : elle ne se rejoue
        -- pas encore. C'est la même réponse qui revient, ou un autre téléphone.
        or (v_run.rights[v_pos] is not null and array_position(v_run.rights, null) is not null) then
    v_counted := 'already';
    v_right := v_run.rights[v_pos];
    v_answer := v_run.picked[v_pos];
  elsif v_run.fixed[v_pos] then
    v_counted := 'already';
  elsif v_answer is null then
    v_counted := null;
  elsif v_run.rights[v_pos] is null then
    v_counted := 'first';
    v_run.picked[v_pos] := v_answer;
    v_run.rights[v_pos] := v_right;

    insert into public.quiz_memory as m (user_id, question_id, last_right, last_at)
    values (v_uid, p_question, v_right, public.quiz_now())
    on conflict (user_id, question_id) do update
      set last_right = excluded.last_right, last_at = excluded.last_at
    returning m.xmax = 0 into v_is_new;

    -- Le vrai niveau se mesure sur ceux qui la découvrent.
    if v_is_new then
      insert into public.quiz_tallies as t (question_id, asked, got_right)
      values (p_question, 1, v_right::integer)
      on conflict (question_id) do update
        set asked = t.asked + 1, got_right = t.got_right + excluded.got_right;
    end if;
    v_run := public.quiz_run_save(v_run);
  else
    v_counted := 'again';
    if v_right then
      v_run.fixed[v_pos] := true;
      v_run := public.quiz_run_save(v_run);
    end if;
  end if;

  if v_counted is null then
    return jsonb_build_object('changed', true, 'run', public.quiz_run_json(v_run.id));
  end if;

  return jsonb_build_object(
    'counted', v_counted,
    'right', v_right,
    'picked', v_answer,
    'good', v_question.good,
    'note', v_question.note,
    -- Ce qui reste : à découvrir, puis à rattraper.
    'unanswered', (select count(*) from unnest(v_run.rights) as x(was_right) where x.was_right is null),
    'again', (select coalesce(jsonb_agg(x.id order by x.pos), '[]'::jsonb)
              from unnest(v_run.question_ids, v_run.rights, v_run.fixed)
                with ordinality as x(id, was_right, was_fixed, pos)
              where not x.was_right and not x.was_fixed),
    'finished', v_run.finished_at is not null,
    'score', v_run.score,
    'total', cardinality(v_run.question_ids));
end;
$$;

-- Revoir ses réponses, ou retrouver une partie par son numéro.
create or replace function public.quiz_review(p_run uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;
  if not exists (select 1 from public.quiz_runs r where r.id = p_run and r.user_id = v_uid) then
    return jsonb_build_object('error', 'quiz_run_not_found');
  end if;
  return jsonb_build_object('run', public.quiz_run_json(p_run));
end;
$$;

-- « Signaler cette question » (R28), une fois qu'on y a répondu. Au deuxième
-- compte, elle sort des quiz et attend une décision (D14).
create or replace function public.quiz_report(p_question uuid, p_reason text, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_status text;
begin
  if v_uid is null then
    raise exception 'quiz_needs_session' using errcode = '42501';
  end if;

  -- La question d'abord : deux signalements au même instant se suivent, et le
  -- second voit le premier.
  select q.status into v_status from public.quiz_questions q where q.id = p_question for update;
  if not found or not exists (
    select 1 from public.quiz_memory m where m.user_id = v_uid and m.question_id = p_question
  ) then
    return jsonb_build_object('error', 'quiz_report_unseen');
  end if;

  if (select count(*) from public.quiz_reports r
      where r.user_id = v_uid and r.question_id <> p_question
        and r.created_at > public.quiz_now() - interval '24 hours') >= 20 then
    return jsonb_build_object('error', 'quiz_report_too_many');
  end if;

  insert into public.quiz_reports as r (user_id, question_id, reason, note, created_at)
  values (v_uid, p_question, p_reason,
          nullif(btrim(left(btrim(coalesce(p_note, '')), 300)), ''), public.quiz_now())
  on conflict (user_id, question_id) do update
    set reason = excluded.reason, note = excluded.note,
        created_at = excluded.created_at, settled_at = null;

  if v_status = 'ready' and (
    select count(*) from public.quiz_reports r
    where r.question_id = p_question and r.settled_at is null
  ) >= 2 then
    update public.quiz_questions q
    set status = 'doubt', doubt_reason = 'reported', reviewed_at = null, reviewed_by = null
    where q.id = p_question;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- « Exporter mes données » : les parties, les réponses, les signalements.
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
        'kind', r.kind, 'day', r.day, 'theme', r.theme, 'level', r.level, 'step', r.step,
        'started_at', r.started_at, 'finished_at', r.finished_at,
        'score', r.score, 'total', cardinality(r.question_ids),
        'answers', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'question', q.prompt, 'answer', x.answer, 'right', x.was_right) order by x.pos), '[]'::jsonb)
          from unnest(r.question_ids, r.picked, r.rights) with ordinality as x(id, answer, was_right, pos)
          join public.quiz_questions q on q.id = x.id
          where x.was_right is not null)
        ) order by r.started_at), '[]'::jsonb)
      from public.quiz_runs r where r.user_id = (select auth.uid())
    ),
    'reports', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'question', q.prompt, 'reason', r.reason, 'note', r.note, 'created_at', r.created_at)
        order by r.created_at), '[]'::jsonb)
      from public.quiz_reports r
      join public.quiz_questions q on q.id = r.question_id
      where r.user_id = (select auth.uid())
    )
  );
$$;

-- ─── 7. Quand l'équipe réécrit une question ──────────────────────────────

-- Une décision règle les signalements en attente : qui corrige, relit ou écarte
-- une question l'a sous les yeux. Changer le seul niveau n'en est pas une. Et
-- une question qui n'est plus la même repart sans passé.
create or replace function public.quiz_question_decided()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'doubt'
     and (new.status, new.prompt, new.emojis, new.good, new.wrong, new.note,
          new.checked_at, new.reviewed_at)
         is distinct from
         (old.status, old.prompt, old.emojis, old.good, old.wrong, old.note,
          old.checked_at, old.reviewed_at) then
    update public.quiz_reports r set settled_at = public.quiz_now()
    where r.question_id = new.id and r.settled_at is null;
  end if;

  if (new.prompt, new.emojis, new.good, new.wrong)
     is distinct from (old.prompt, old.emojis, old.good, old.wrong) then
    delete from public.quiz_tallies t where t.question_id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists quiz_questions_decided on public.quiz_questions;
create trigger quiz_questions_decided
  after update on public.quiz_questions
  for each row execute function public.quiz_question_decided();

-- ─── 8. Ce qui suit un compte ────────────────────────────────────────────

-- Un compte récupéré (50) retrouve ses parties, ce qu'il a déjà vu et ses
-- signalements. Deux comptes ont pu jouer le même jour : la partie finie
-- l'emporte, sinon celle du compte d'arrivée.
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
  where r.user_id = p_from and r.kind = 'theme' and r.finished_at is null
    and exists (select 1 from public.quiz_runs o
                where o.user_id = p_to and o.kind = 'theme' and o.finished_at is null
                  and o.theme = r.theme and o.level = r.level and o.step = r.step);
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
end;
$$;

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus les quiz.
create or replace function public.carry_account_rows(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codes uuid[];
begin
  -- Les cœurs. Aucun sur ses propres bentos (`set_like`, chantier 22), un
  -- seul par bento.
  delete from public.bento_likes l
  using public.bentos b
  where l.bento_id = b.id and b.user_id = p_to and l.user_id in (p_from, p_to);

  delete from public.bento_likes l
  where l.user_id = p_from
    and exists (
      select 1 from public.bento_likes k
      where k.bento_id = l.bento_id and k.user_id = p_to
    );

  update public.bento_likes set user_id = p_to where user_id = p_from;

  -- Les blocages, dans les deux sens, jamais de soi-même.
  delete from public.account_blocks k
  where k.blocker_id in (p_from, p_to) and k.blocked_id in (p_from, p_to);

  delete from public.account_blocks k
  where k.blocker_id = p_from
    and exists (
      select 1 from public.account_blocks o
      where o.blocker_id = p_to and o.blocked_id = k.blocked_id
    );
  update public.account_blocks set blocker_id = p_to where blocker_id = p_from;

  delete from public.account_blocks k
  where k.blocked_id = p_from
    and exists (
      select 1 from public.account_blocks o
      where o.blocked_id = p_to and o.blocker_id = k.blocker_id
    );
  update public.account_blocks set blocked_id = p_to where blocked_id = p_from;

  -- Les propositions au catalogue, et les signalements : ceux qu'il a faits,
  -- et ceux qui le visent, que récupérer son compte n'efface pas.
  update public.items set submitted_by = p_to where submitted_by = p_from;
  update public.reports set reporter_id = p_to where reporter_id = p_from;
  update public.reports set target_user_id = p_to where target_user_id = p_from;

  -- Les codes de vignettes mis de côté (chantier 45). Un usage ne change pas
  -- de compte : il se libère, puis se repose. Deux instructions, pour que le
  -- code soit libre quand il se repose. La carte d'une légendaire que le
  -- compte a déjà reçue ne se repose pas : elle est bonne pour quelqu'un
  -- d'autre (D32).
  select array_agg(c.code_id) into v_codes
  from public.vignette_code_claims c
  join public.vignette_codes k on k.id = c.code_id
  where c.user_id = p_from and c.delivered_at is null
    and not (k.serial is not null and exists (
      select 1 from public.vignette_event_receipts r
      where r.vignette_id = k.vignette_id and r.user_id = p_to
    ));

  delete from public.vignette_code_claims c
  where c.user_id = p_from and c.delivered_at is null;

  insert into public.vignette_code_claims (code_id, user_id)
  select x.code_id, p_to
  from unnest(v_codes) as x (code_id)
  on conflict do nothing;

  -- Les légendaires déjà reçues (chantier 46), une fois pour toutes.
  insert into public.vignette_event_receipts (vignette_id, user_id, received_at)
  select r.vignette_id, p_to, r.received_at
  from public.vignette_event_receipts r
  where r.user_id = p_from
  on conflict do nothing;

  -- Les quiz (chantier 58).
  perform public.quiz_carry(p_from, p_to);
end;
$$;

-- Les quiz finis depuis vingt-quatre heures, pour le récap Discord.
create or replace function public.daily_recap_quiz_counts(p_at timestamptz default now())
returns table (done bigint, daily bigint, average numeric, quiz_open boolean)
language sql
stable
set search_path = ''
as $$
  select count(*),
         count(*) filter (where r.kind = 'daily'),
         round(avg(r.score * 8.0 / cardinality(r.question_ids)) filter (where r.kind = 'daily'), 1),
         public.quiz_open()
  from public.quiz_runs r
  where r.finished_at > p_at - interval '24 hours'
    and r.finished_at <= p_at;
$$;

-- Reprise de 20261216100000_mesurer_le_retour.sql (chantier 56), plus les quiz.
create or replace function public.daily_recap_figures(p_at timestamptz default now())
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base record;
  v_more record;
  v_caps record;
  v_codes record;
  v_trades record;
  v_members record;
  v_quiz record;
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
  select * into v_codes from public.daily_recap_code_counts(p_at);
  select * into v_trades from public.daily_recap_trade_counts(p_at);
  select * into v_members from public.daily_recap_member_counts(p_at);
  select * into v_quiz from public.daily_recap_quiz_counts(p_at);
  v_figures := jsonb_build_object(
    -- Nul si le relevé est arrêté : un nombre incomplet passerait pour une
    -- mauvaise journée.
    'members_yesterday', case when v_members.fresh then v_members.came end,
    'members_idle',      case when v_members.fresh then v_members.idle end,
    'kept_accounts', v_base.kept_accounts,
    'comments',      v_base.comments,
    'achievements',  v_more.achievements,
    'to_validate',   v_base.to_validate,
    'without_image', v_base.without_image
  );
  if v_quiz.quiz_open then
    v_figures := v_figures || jsonb_build_object(
      'quiz_done',    v_quiz.done,
      'quiz_daily',   v_quiz.daily,
      'quiz_average', v_quiz.average
    );
  end if;
  if v_more.collection_open then
    v_figures := v_figures || jsonb_build_object(
      'vignettes_given', v_more.vignettes_given,
      'boxes_completed', v_more.boxes_completed
    );
  end if;
  if v_caps.capsules_open then
    v_figures := v_figures || jsonb_build_object(
      'capsules_given', v_caps.given_week + v_caps.given_achievement
                        + v_caps.given_edition + v_caps.given_gift,
      'capsules_week',        v_caps.given_week,
      'capsules_achievement', v_caps.given_achievement,
      'capsules_edition',     v_caps.given_edition,
      'capsules_gift',        v_caps.given_gift,
      'capsules_opened',      v_caps.opened
    );
  end if;
  if v_codes.collection_open then
    v_figures := v_figures || jsonb_build_object(
      'codes_given',      v_codes.given,
      'codes_set_aside',  v_codes.set_aside,
      'codes_by_episode', v_codes.by_episode
    );
  end if;
  if v_trades.trades_open then
    v_figures := v_figures || jsonb_build_object(
      'trades_done',   v_trades.remote + v_trades.live,
      'trades_remote', v_trades.remote,
      'trades_live',   v_trades.live
    );
  end if;
  return v_figures;
end;
$$;

-- Reprise de 20261216100000_mesurer_le_retour.sql (chantier 56), plus la ligne
-- des quiz, après les commentaires.
create or replace function public.daily_recap_text(p_at timestamptz, p_figures jsonb)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local  timestamp := p_at at time zone 'Europe/Paris';
  v_day    int       := extract(day from v_local)::int;
  v_days   text[]    := array['lundi', 'mardi', 'mercredi', 'jeudi',
                                'vendredi', 'samedi', 'dimanche'];
  v_months text[]    := array['janvier', 'février', 'mars', 'avril', 'mai',
                                'juin', 'juillet', 'août', 'septembre',
                                'octobre', 'novembre', 'décembre'];
  v_lines  text[];
  v_origins text[]   := '{}';
  v_origin record;
  v_parts  text[]    := '{}';
  v_part   jsonb;
begin
  v_lines := array[
    format('☀️ **Récap App Mon Bento Pop du %s %s %s**',
      v_days[extract(isodow from v_local)::int],
      case when v_day = 1 then '1er' else v_day::text end,
      v_months[extract(month from v_local)::int])
  ];
  if p_figures ? 'members_yesterday' then
    v_lines := array_append(v_lines,
      case when p_figures ->> 'members_yesterday' is null
           then '• 👀 Membres venus hier : le relevé ne tourne plus'
           else format('• 👀 Membres venus hier : **%s**%s',
             public.daily_recap_figure(p_figures -> 'members_yesterday'),
             case when coalesce((p_figures ->> 'members_idle')::bigint, 0) > 0
                  then format(', dont **%s** sans rien faire',
                              public.daily_recap_figure(p_figures -> 'members_idle'))
                  else '' end)
      end);
  end if;
  v_lines := v_lines || array[
    'Sur les dernières 24 h :',
    format('• 👤 Nouveaux comptes gardés : **%s**', public.daily_recap_figure(p_figures -> 'kept_accounts')),
    format('• 💬 Commentaires postés : **%s**', public.daily_recap_figure(p_figures -> 'comments'))
  ];
  if p_figures ? 'quiz_done' then
    v_lines := array_append(v_lines,
      format('• 💡 Quiz finis : **%s**%s',
        public.daily_recap_figure(p_figures -> 'quiz_done'),
        case when coalesce((p_figures ->> 'quiz_daily')::bigint, 0) > 0
             then format(', dont %s quiz du jour (%s sur 8 en moyenne)',
                         public.daily_recap_figure(p_figures -> 'quiz_daily'),
                         replace(p_figures ->> 'quiz_average', '.', ','))
             else '' end));
  end if;
  if p_figures ? 'achievements' then
    v_lines := array_append(v_lines,
      format('• 🏅 Succès débloqués : **%s**', public.daily_recap_figure(p_figures -> 'achievements')));
  end if;
  if p_figures ? 'vignettes_given' then
    v_lines := array_append(v_lines,
      format('• 🎴 Vignettes données : **%s**', public.daily_recap_figure(p_figures -> 'vignettes_given')));
  end if;
  if p_figures ? 'boxes_completed' then
    v_lines := array_append(v_lines,
      format('• 🍱 Boîtes complétées : **%s**', public.daily_recap_figure(p_figures -> 'boxes_completed')));
  end if;
  if p_figures ? 'capsules_given' then
    for v_origin in
      select o.key, o.label
      from (values (1, 'capsules_week', 'semaine'), (2, 'capsules_achievement', 'succès'),
                   (3, 'capsules_edition', 'édition'), (4, 'capsules_gift', 'offertes'))
        as o(rank, key, label)
      order by o.rank
    loop
      if coalesce((p_figures ->> v_origin.key)::bigint, 0) > 0 then
        v_origins := array_append(v_origins,
          format('%s %s', v_origin.label, public.daily_recap_figure(p_figures -> v_origin.key)));
      end if;
    end loop;
    v_lines := array_append(v_lines,
      format('• 🎁 Capsules données : **%s**%s',
        public.daily_recap_figure(p_figures -> 'capsules_given'),
        case when cardinality(v_origins) > 0
             then ' (' || array_to_string(v_origins, ', ') || ')' else '' end));
  end if;
  if p_figures ? 'capsules_opened' then
    v_lines := array_append(v_lines,
      format('• 🔓 Capsules ouvertes : **%s**', public.daily_recap_figure(p_figures -> 'capsules_opened')));
  end if;
  if p_figures ? 'codes_given' then
    for v_part in
      select x.value from jsonb_array_elements(coalesce(p_figures -> 'codes_by_episode', '[]'::jsonb)) x
    loop
      v_parts := array_append(v_parts,
        format('%s : %s', v_part ->> 0, public.daily_recap_figure(v_part -> 1)));
    end loop;
    v_lines := array_append(v_lines,
      format('• 🔑 Vignettes par code : **%s**%s%s',
        public.daily_recap_figure(p_figures -> 'codes_given'),
        case when cardinality(v_parts) > 0
             then ' (' || array_to_string(v_parts, ', ') || ')' else '' end,
        case when coalesce((p_figures ->> 'codes_set_aside')::bigint, 0) > 0
             then format(', en attente : **%s**', public.daily_recap_figure(p_figures -> 'codes_set_aside'))
             else '' end));
  end if;
  if p_figures ? 'trades_done' then
    v_lines := array_append(v_lines,
      format('• 🔁 Échanges faits : **%s**%s',
        public.daily_recap_figure(p_figures -> 'trades_done'),
        case when coalesce((p_figures ->> 'trades_done')::bigint, 0) > 0
             then format(' (à distance %s, en vrai %s)',
                         public.daily_recap_figure(p_figures -> 'trades_remote'),
                         public.daily_recap_figure(p_figures -> 'trades_live'))
             else '' end));
  end if;
  v_lines := array_append(v_lines, 'Catalogue en ce moment :');
  v_lines := array_append(v_lines,
    format('• 🗂️ À valider : **%s**', public.daily_recap_figure(p_figures -> 'to_validate')));
  v_lines := array_append(v_lines,
    format('• 🖼️ Sans illustration : **%s**', public.daily_recap_figure(p_figures -> 'without_image')));
  return array_to_string(v_lines, E'\n');
end;
$$;

-- ─── 9. Le back-office ───────────────────────────────────────────────────

-- Ces fonctions lisent des tables fermées même au back-office : elles rendent
-- des totaux, jamais un compte.

-- Un jour, ses huit questions, et combien l'ont fini.
create or replace function public.admin_quiz_day_json(p_day date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'day', d.day, 'composed_by', d.composed_by, 'revision', d.revision,
    'is_today', d.day = public.quiz_today(),
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'prompt', q.prompt, 'emojis', q.emojis, 'good', q.good,
        'level', q.level, 'status', q.status, 'shelf', s.shelves[x.pos],
        -- La dernière fois qu'elle est sortie avant ce jour-là.
        'last_day', (select max(o.day) from public.quiz_days o
                     where o.day < d.day and q.id = any (o.question_ids))) order by x.pos)
      from unnest(d.question_ids) with ordinality as x(id, pos)
      join public.quiz_questions q on q.id = x.id),
    'started', (select count(*) from public.quiz_runs r where r.kind = 'daily' and r.day = d.day),
    'finished', (select count(*) from public.quiz_runs r
                 where r.kind = 'daily' and r.day = d.day and r.finished_at is not null),
    -- Sur huit, même si une partie a perdu une question.
    'average', (select round(avg(r.score * 8.0 / cardinality(r.question_ids)), 1)
                from public.quiz_runs r
                where r.kind = 'daily' and r.day = d.day and r.finished_at is not null))
  from public.quiz_days d
  cross join lateral (select public.quiz_shelves(d.question_ids) as shelves) s
  where d.day = p_day;
$$;

-- Aujourd'hui et les six jours qui viennent, composés au besoin.
create or replace function public.admin_quiz_days()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.quiz_days_prepare();
  return (
    select coalesce(jsonb_agg(public.admin_quiz_day_json(d.day) order by d.day), '[]'::jsonb)
    from public.quiz_days d
    where d.day between public.quiz_today() and public.quiz_today() + 6
  );
end;
$$;

-- Choisir le quiz d'une date, ou le laisser se recomposer (`p_questions` nul).
-- Jamais celui d'aujourd'hui : des membres l'ont peut-être fini. Une question
-- fausse se retire dans la réserve, et sa remplaçante arrive toute seule (D10).
create or replace function public.admin_quiz_day_save(
  p_day date, p_revision integer, p_questions uuid[], p_by uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_revision integer;
begin
  if p_day is null or p_day <= public.quiz_today() then
    raise exception 'quiz_day_started' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.quiz_days'));
  select d.revision into v_revision from public.quiz_days d where d.day = p_day for update;
  if v_revision is distinct from p_revision then
    raise exception 'quiz_day_changed'
      using errcode = 'P0001', hint = 'Le quiz de ce jour a changé depuis qu''il a été lu.';
  end if;

  if p_questions is null then
    p_questions := public.quiz_day_compose(p_day);
    p_by := null;
  elsif p_by is null then
    raise exception 'quiz_day_needs_author' using errcode = '22023';
  end if;
  if not public.quiz_ids_ok(p_questions) or cardinality(p_questions) <> 8
     or (select count(*) from public.quiz_questions q
         where q.id = any (p_questions) and q.status = 'ready') <> 8 then
    raise exception 'quiz_day_needs_eight' using errcode = '23514';
  end if;

  insert into public.quiz_days as d (day, question_ids, composed_by)
  values (p_day, p_questions, p_by)
  on conflict (day) do update
    set question_ids = excluded.question_ids, composed_by = excluded.composed_by,
        revision = d.revision + 1, updated_at = now();
  return public.admin_quiz_day_json(p_day);
end;
$$;

-- De quoi remplacer une question d'un jour (`p_out`) : les prêtes qui n'y sont
-- pas déjà. D'abord celles que la composition prendrait, donc ni sorties ni
-- prévues à moins de 60 jours de là, ni sur la même œuvre qu'une des sept
-- autres. L'équipe peut quand même les choisir : elle voit pourquoi.
create or replace function public.admin_quiz_day_search(
  p_day date, p_out uuid, p_tag text default null, p_level integer default null,
  p_pattern text default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with planned as (
    select x.id from public.quiz_days d cross join unnest(d.question_ids) as x(id)
    where d.day = p_day
  ),
  used as (
    select x.id, min(abs(d.day - p_day)) as gap,
           max(d.day) filter (where d.day < p_day) as last_day,
           min(d.day) filter (where d.day > p_day) as next_day
    from public.quiz_days d cross join unnest(d.question_ids) as x(id)
    group by x.id
  ),
  kept as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 join planned p on p.id = q.id
                 where q.id is distinct from p_out and q.good is not null) as goods,
           array(select l.item_id from public.quiz_question_items l
                 join planned p on p.id = l.question_id
                 where l.question_id is distinct from p_out) as items
  ),
  found as (
    select q.id, q.prompt, q.emojis, q.good, q.level, u.last_day, u.next_day, u.gap,
           coalesce(u.gap < 60, false) as recent,
           public.quiz_norm(q.good) = any (k.goods)
             or exists (select 1 from public.quiz_question_items l
                        where l.question_id = q.id and l.item_id = any (k.items)) as twin
    from public.quiz_questions q
    cross join kept k
    left join used u on u.id = q.id
    where q.status = 'ready'
      and q.id not in (select p.id from planned p)
      and (p_level is null or q.level = p_level)
      and (p_pattern is null or q.search like p_pattern)
      and (p_tag is null or exists (
        select 1 from public.quiz_question_tags l
        where l.question_id = q.id and l.tag_key = p_tag))
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'questions', (
      select coalesce(jsonb_agg(to_jsonb(b) - 'rank' - 'gap' order by b.rank), '[]'::jsonb)
      from (
        -- À égalité, un ordre propre à chaque jour : pas toujours les mêmes en tête.
        select f.*, row_number() over (
          order by f.recent, f.twin, f.gap desc nulls first,
                   hashtext(f.id::text || p_day::text), f.id) as rank
        from found f
        order by rank
        limit 20
      ) b
    ));
$$;

-- Les thèmes, dans leur ordre, avec ce que la réserve leur permet.
create or replace function public.admin_quiz_themes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
    'key', g.key, 'kind', g.kind, 'label', g.label, 'tint', g.tint,
    'open', t.is_open, 'opened_at', t.opened_at, 'position', t.position,
    'steps', s.steps, 'levels', s.levels) order by t.position, g.key)
  from public.quiz_themes t
  join public.quiz_tags g on g.key = t.tag_key
  join (
    select z.tag_key, sum(z.steps)::integer as steps,
           jsonb_agg(jsonb_build_object('level', z.level, 'questions', z.questions, 'steps', z.steps)
                     order by z.level) as levels
    from public.quiz_theme_steps() z group by z.tag_key
  ) s on s.tag_key = t.tag_key;
$$;

-- Ouvrir ou fermer un thème. Trois étapes au moins pour ouvrir (D6).
create or replace function public.admin_quiz_theme_save(p_key text, p_open boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_open and coalesce(
    (select sum(s.steps) from public.quiz_theme_steps() s where s.tag_key = p_key), 0) < 3 then
    raise exception 'quiz_theme_too_short' using errcode = '23514';
  end if;
  update public.quiz_themes t
  set is_open = p_open, opened_at = case when p_open then coalesce(t.opened_at, now()) else t.opened_at end
  where t.tag_key = p_key;
  if not found then
    raise exception 'quiz_theme_unknown' using errcode = 'P0002';
  end if;
end;
$$;

-- Ranger les thèmes : la liste entière, dans le nouvel ordre.
create or replace function public.admin_quiz_themes_sort(p_keys text[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if array(select k from unnest(p_keys) as k order by k)
     is distinct from array(select t.tag_key from public.quiz_themes t order by t.tag_key) then
    raise exception 'quiz_themes_incomplete' using errcode = '22023';
  end if;
  update public.quiz_themes t set position = x.ord
  from unnest(p_keys) with ordinality as x(key, ord)
  where t.tag_key = x.key;
end;
$$;

-- Les questions signalées qui attendent : les motifs, leur nombre et les mots,
-- jamais le nom des membres (§6). Une question écartée ou à vérifier ne sort
-- plus : rien à trancher.
create or replace function public.admin_quiz_reports()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(w) order by w.count desc, w.first_at), '[]'::jsonb)
  from (
    select r.question_id, q.status, count(*)::integer as count, min(r.created_at) as first_at,
           (select jsonb_object_agg(m.reason, m.n)
            from (select o.reason, count(*) as n from public.quiz_reports o
                  where o.question_id = r.question_id and o.settled_at is null
                  group by o.reason) m) as reasons,
           coalesce(jsonb_agg(r.note order by r.created_at) filter (where r.note is not null),
                    '[]'::jsonb) as notes
    from public.quiz_reports r
    join public.quiz_questions q on q.id = r.question_id and q.status in ('ready', 'doubt')
    where r.settled_at is null
    group by r.question_id, q.status
  ) w;
$$;

-- « Annuler », après avoir tranché une question signalée : ses derniers
-- signalements réglés attendent de nouveau. Rend leur nombre.
create or replace function public.admin_quiz_reports_reopen(p_question uuid)
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with back as (
    update public.quiz_reports r set settled_at = null
    where r.question_id = p_question
      and r.settled_at = (select max(o.settled_at) from public.quiz_reports o
                          where o.question_id = p_question)
    returning 1
  )
  select count(*)::integer from back;
$$;

-- Le vrai niveau, après trente découvertes : trois réussites sur quatre ou
-- plus, doux ; moins de deux sur cinq, épicé ; relevé entre les deux. Seules
-- les questions dont le niveau ne colle pas.
create or replace function public.admin_quiz_levels()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(w) order by w.asked desc, w.id), '[]'::jsonb)
  from (
    select q.id, q.revision, q.prompt, q.good, q.level, t.asked, t.got_right,
           case when t.got_right >= t.asked * 0.75 then 1
                when t.got_right >= t.asked * 0.4 then 2 else 3 end as suggested
    from public.quiz_tallies t
    join public.quiz_questions q on q.id = t.question_id and q.status = 'ready'
    where t.asked >= 30
  ) w
  where w.suggested <> w.level;
$$;

-- Changer le niveau, et rien d'autre : ni la vérification, ni la relecture, ni
-- les signalements en attente ne bougent.
create or replace function public.admin_quiz_set_level(p_id uuid, p_revision integer, p_level integer)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_question public.quiz_questions;
begin
  update public.quiz_questions q set level = p_level
  where q.id = p_id and q.revision = p_revision
  returning q.* into v_question;
  if not found then
    raise exception 'quiz_question_changed'
      using errcode = 'P0001', hint = 'La question a changé depuis qu''elle a été lue.';
  end if;
  return jsonb_build_object('id', v_question.id, 'revision', v_question.revision,
                            'status', v_question.status);
end;
$$;

-- ─── 10. Les droits des fonctions ────────────────────────────────────────

-- Tout fermer, puis ouvrir une à une les portes de l'app et du back-office.
do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'quiz_open', 'quiz_now', 'quiz_today', 'quiz_ids_ok', 'quiz_shelves', 'quiz_pick',
        'quiz_day_compose', 'quiz_day_ready', 'quiz_days_prepare', 'quiz_theme_steps', 'quiz_draw',
        'quiz_run_save', 'quiz_member_day', 'quiz_run_refresh', 'quiz_run_json', 'quiz_player_day',
        'quiz_home', 'quiz_start', 'quiz_answer', 'quiz_review', 'quiz_report', 'my_quiz_export',
        'quiz_question_decided', 'quiz_carry', 'daily_recap_quiz_counts',
        'admin_quiz_day_json', 'admin_quiz_days', 'admin_quiz_day_save', 'admin_quiz_day_search',
        'admin_quiz_themes', 'admin_quiz_theme_save', 'admin_quiz_themes_sort',
        'admin_quiz_reports', 'admin_quiz_reports_reopen',
        'admin_quiz_levels', 'admin_quiz_set_level')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
  end loop;
end $$;

grant execute on function public.quiz_home() to anon, authenticated;
grant execute on function public.quiz_start(text, text, integer, integer) to authenticated;
grant execute on function public.quiz_answer(uuid, uuid, text) to authenticated;
grant execute on function public.quiz_review(uuid) to authenticated;
grant execute on function public.quiz_report(uuid, text, text) to authenticated;
grant execute on function public.my_quiz_export() to authenticated;

grant execute on function public.admin_quiz_days() to service_role;
grant execute on function public.admin_quiz_day_save(date, integer, uuid[], uuid) to service_role;
grant execute on function public.admin_quiz_day_search(date, uuid, text, integer, text) to service_role;
grant execute on function public.admin_quiz_themes() to service_role;
grant execute on function public.admin_quiz_theme_save(text, boolean) to service_role;
grant execute on function public.admin_quiz_themes_sort(text[]) to service_role;
grant execute on function public.admin_quiz_reports() to service_role;
grant execute on function public.admin_quiz_reports_reopen(uuid) to service_role;
grant execute on function public.admin_quiz_levels() to service_role;
grant execute on function public.admin_quiz_set_level(uuid, integer, integer) to service_role;

comment on function public.quiz_home() is
  'L''onglet Quiz : le quiz du jour, les thèmes et l''avancée du compte. Répond aussi sans compte.';
comment on function public.quiz_start(text, text, integer, integer) is
  'Commence, reprend ou rejoue une partie. Ne dit jamais quelle réponse est la bonne.';
comment on function public.quiz_answer(uuid, uuid, text) is
  'Corrige une réponse et la garde. La première seule fait le score ; la renvoyer ne compte pas deux fois.';
comment on function public.quiz_review(uuid) is 'Une partie du compte, avec ses réponses.';
comment on function public.quiz_report(uuid, text, text) is
  'Signale une question déjà répondue. À deux comptes, elle sort des quiz.';
comment on function public.my_quiz_export() is
  'Les parties, les réponses et les signalements du compte, pour « Exporter mes données ».';
comment on function public.quiz_run_json(uuid) is
  'Le seul endroit qui prépare une question pour l''app : la bonne réponse n''y entre qu''une fois répondue.';
comment on function public.quiz_now() is
  'L''horloge des quiz. Les contrôles la remplacent pour avancer le temps.';

-- ─── 11. Toutes les heures ───────────────────────────────────────────────

-- Le quiz du jour prépare les sept jours, et remplace une question sortie de la
-- réserve sans attendre le premier membre. Toutes les heures plutôt que la
-- nuit : minuit change d'heure deux fois par an, et une panne se rattrape.
-- `cron.schedule` remplace un travail du même nom.
select cron.schedule('quiz-days', '12 * * * *', 'select public.quiz_days_prepare()');

-- Résultat attendu : 7, ou 0 si la réserve est encore vide.
select public.quiz_days_prepare();

notify pgrst, 'reload schema';
