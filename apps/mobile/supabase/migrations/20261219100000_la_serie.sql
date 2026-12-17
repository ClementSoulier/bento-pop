-- ─────────────────────────────────────────────────────────────────────────
-- La série : les jours d'affilée, les jokers, les boîtes
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 59. Cf. `docs/UX-59-LA-SERIE.md`, §3 et §5.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS celles des chantiers 56, 57 et 58, dont elle reprend des
-- fonctions.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `app_config.streak_enabled`, éteint ; la série demande aussi les quiz ;
--   2. trois tables, fermées à l'app : les jours joués, une ligne par compte,
--      les journées protégées ;
--   3. le calcul d'une série, en un seul endroit (`streak_run`) ;
--   4. ce qui fait une journée : un quiz fini, ou le bento de l'édition ;
--   5. les portes de l'app : ma série, un mois, celle d'un profil ;
--   6. les récompenses : capsules de provenance `streak`, trois succès ;
--   7. le rappel du soir, son réglage par téléphone, et qui prévenir ;
--   8. ce qui suit un compte : export, compte récupéré, récap Discord ;
--   9. les fonctions du back-office.
--
-- ─── Rien ne se compte à la main ─────────────────────────────────────────
--
-- La base garde les jours joués, et rien d'autre : ni « série : 12 », ni
-- « jokers : 1 ». Tout se refait à partir d'eux. Ajouter un jour, en protéger
-- un, ou réunir deux comptes remet tout d'aplomb (D2).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune ne connaît la série. Une app qui ne connaît pas la provenance
-- `streak` ou le compteur `streak_days` passe la ligne. Éteinte, rien ne se
-- compte, et les trois succès restent cachés.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-streak.sql`. Les comportements se
-- contrôlent en local : `apps/mobile/scripts/check-streak-local.sql`.

-- ─── 1. L'interrupteur ───────────────────────────────────────────────────

alter table public.app_config
  add column if not exists streak_enabled boolean not null default false;

comment on column public.app_config.streak_enabled is
  'La série (chantier 59). Ne compte que les quiz allumés. Éteinte par défaut.';

create or replace function public.streak_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.quiz_open()
     and coalesce((select c.streak_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. Les tables ───────────────────────────────────────────────────────

-- Un jour joué. Elle tient au compte, comme les parties de quiz : un compte
-- récupéré change de profil, pas de jours.
create table if not exists public.streak_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  source text not null check (source in ('quiz', 'edition')),
  -- La partie qui a fait la journée : une partie n'en fait qu'une.
  run_id uuid references public.quiz_runs (id) on delete set null,
  -- L'édition publiée : elle ne compte qu'une fois, même supprimée et refaite.
  edition_id smallint references public.editions (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, day),
  constraint streak_day_source check (
    (source = 'quiz' or run_id is null) and (source = 'edition' or edition_id is null)
  )
);

create unique index if not exists streak_days_one_per_run
  on public.streak_days (run_id) where run_id is not null;
create unique index if not exists streak_days_one_per_edition
  on public.streak_days (user_id, edition_id) where edition_id is not null;
create index if not exists streak_days_day on public.streak_days (day);

-- Ce que les jours ne disent pas d'un compte.
create table if not exists public.streaks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Le premier jour où la série a vu le compte gardé (D1). Ne s'efface pas.
  kept_on date,
  -- Le rappel du soir : le dernier, et combien sont restés sans effet (R12).
  reminded_on date,
  reminders_ignored smallint not null default 0 check (reminders_ignored >= 0)
);

-- Les journées qui ne comptent pour personne (D4) : celles où la série ou les
-- quiz étaient éteints, même un moment, et celles que l'équipe protège.
create table if not exists public.streak_pauses (
  id integer primary key generated always as identity,
  first_day date not null,
  -- Nul : encore éteinte.
  last_day date,
  -- Nul : l'interrupteur. Sinon, ce que l'équipe a écrit.
  reason text check (reason is null or (reason = btrim(reason) and char_length(reason) between 1 and 200)),
  created_at timestamptz not null default now(),
  constraint streak_pause_order check (last_day is null or last_day >= first_day),
  constraint streak_pause_team check (reason is null or last_day is not null)
);

create unique index if not exists streak_pauses_one_open
  on public.streak_pauses ((true)) where last_day is null;

alter table public.streak_days enable row level security;
alter table public.streaks enable row level security;
alter table public.streak_pauses enable row level security;

-- Aucune politique, aucun droit, et pas même au back-office : il lit des
-- totaux (§7).
revoke all on public.streak_days from public, anon, authenticated, service_role;
revoke all on public.streaks from public, anon, authenticated, service_role;
revoke all on public.streak_pauses from public, anon, authenticated, service_role;

comment on table public.streak_days is
  'Les jours joués d''un compte. Série, record, jokers et boîtes s''en déduisent : '
  'cf. docs/UX-59-LA-SERIE.md, §5.';
comment on table public.streaks is
  'Quand la série a vu le compte gardé, et où en est le rappel du soir.';
comment on table public.streak_pauses is
  'Les journées protégées : interrupteur éteint, ou protégées par l''équipe.';

-- Éteindre ouvre une pause, rallumer la ferme : ces deux journées comprises.
create or replace function public.streak_on_switch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_was  boolean := old.quiz_enabled and old.streak_enabled;
  v_open boolean := new.quiz_enabled and new.streak_enabled;
begin
  if v_open and not v_was then
    update public.streak_pauses p
    set last_day = greatest(p.first_day, public.quiz_today())
    where p.last_day is null;
  elsif v_was and not v_open then
    insert into public.streak_pauses (first_day) values (public.quiz_today())
    on conflict do nothing;
  end if;
  return null;
end;
$$;

drop trigger if exists app_config_streak on public.app_config;
create trigger app_config_streak
  after update of quiz_enabled, streak_enabled on public.app_config
  for each row
  execute function public.streak_on_switch();

-- Éteinte le jour où elle arrive. Rejouée, la migration n'y revient pas.
insert into public.streak_pauses (first_day)
select public.quiz_today()
where not public.streak_open()
  and not exists (select 1 from public.streak_pauses);

-- Toutes les journées protégées, en une seule valeur.
create or replace function public.streak_protected()
returns datemultirange
language sql
stable
set search_path = ''
as $$
  select coalesce(range_agg(daterange(p.first_day, p.last_day, '[]')), '{}'::datemultirange)
  from public.streak_pauses p;
$$;

-- ─── 3. Le calcul (D2) ───────────────────────────────────────────────────

-- Une série, à partir de ses jours joués, rangés et sans doublon.
--
--   `p_kept_on` : le jour où le compte a été gardé, nul sinon ;
--   `p_until`   : la première journée pas encore finie. D'ordinaire,
--                 aujourd'hui ; la veille jusqu'à 0 h 30 quand un quiz y est
--                 resté ouvert (R22).
--
-- Les règles, dans l'ordre de la feuille de route :
--
--   un jour joué ajoute un jour ; un jour raté dépense un joker, sinon la série
--   repart de zéro et les jokers restent (D3) ; un joker au 3e jour, une seule
--   fois, puis tous les quinze jours de série, trois au plus ; au 3e jour, sans
--   compte gardé, la série attend : elle ne monte pas, elle ne tombe pas (D1).
create or replace function public.streak_run(
  p_days date[],
  p_kept_on date,
  p_protected datemultirange,
  p_until date,
  out streak integer,
  out best integer,
  out jokers integer,
  out boxes integer,
  -- Le 3e jour a donné sa capsule et son joker.
  out rewarded boolean,
  -- Arrêtée à trois jours, le temps que le compte soit gardé.
  out waiting boolean,
  out first_day date,
  out last_day date,
  -- La dernière série arrêtée : sa longueur, et son dernier jour.
  out ended integer,
  out ended_on date,
  -- Les jours qui ont compté, ceux d'un joker, et ceux d'un nouveau record.
  out counted date[],
  out joker_days date[],
  out best_days date[],
  -- Le jour qui a donné le dernier joker.
  out joker_on date
)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_count  integer := coalesce(cardinality(p_days), 0);
  v_day    date;
  v_from   date;
  v_missed date[];
begin
  streak := 0; best := 0; jokers := 0; boxes := 0; ended := 0;
  rewarded := false; waiting := false;
  counted := '{}'; joker_days := '{}'; best_days := '{}';

  -- Un tour de plus que de jours joués : le dernier règle ce qui a été raté
  -- depuis, sans ajouter de jour.
  for i in 1..v_count + 1 loop
    v_day := case when i > v_count then p_until else p_days[i] end;

    if streak > 0 then
      v_from := last_day;
      -- Le 3e jour se règle au tour d'après, avec le compte gardé ou pas.
      if streak = 3 and not rewarded then
        waiting := p_kept_on is null or (i <= v_count and p_kept_on > v_day);
        continue when waiting;
        rewarded := true;
        jokers := jokers + 1;
        joker_on := last_day;
        -- Rien n'a été raté pendant l'attente, le jour où elle cesse compris.
        v_from := greatest(v_from, p_kept_on);
      end if;

      v_missed := '{}';
      if v_day - v_from > 1 then
        select coalesce(array_agg(g.day::date order by g.day), '{}') into v_missed
        from unnest(datemultirange(daterange(v_from, v_day, '()')) - p_protected) as r(span)
        cross join lateral generate_series(lower(r.span), upper(r.span) - 1, interval '1 day') as g(day);
      end if;

      if cardinality(v_missed) > jokers then
        ended := streak;
        ended_on := last_day;
        streak := 0;
        first_day := null;
      else
        jokers := jokers - cardinality(v_missed);
        joker_days := joker_days || v_missed;
      end if;
    end if;
    exit when i > v_count;

    streak := streak + 1;
    last_day := v_day;
    counted := counted || v_day;
    if streak = 1 then
      first_day := v_day;
    end if;
    if streak % 15 = 0 and jokers < 3 then
      jokers := jokers + 1;
      joker_on := v_day;
    end if;
    if streak % 7 = 0 then
      boxes := boxes + 1;
    end if;
    if streak > best then
      best := streak;
      best_days := best_days || v_day;
    end if;
  end loop;
end;
$$;

-- La première journée pas encore finie d'un compte : aujourd'hui. Jusqu'à
-- minuit et demi, la veille s'il n'y a rien et qu'un quiz y est resté ouvert.
create or replace function public.streak_until(p_user uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select public.quiz_today() - (
    (public.quiz_now() at time zone 'Europe/Paris')::time < time '00:30'
    and not exists (
      select 1 from public.streak_days d
      where d.user_id = p_user and d.day = public.quiz_today() - 1)
    and exists (
      select 1 from public.quiz_runs r
      where r.user_id = p_user and r.finished_at is null
        and (r.started_at at time zone 'Europe/Paris')::date = public.quiz_today() - 1)
  )::integer;
$$;

-- La série d'un compte, maintenant.
create or replace function public.streak_state(
  p_user uuid,
  out streak integer, out best integer, out jokers integer, out boxes integer,
  out rewarded boolean, out waiting boolean, out first_day date, out last_day date,
  out ended integer, out ended_on date,
  out counted date[], out joker_days date[], out best_days date[], out joker_on date
)
language sql
stable
set search_path = ''
as $$
  select r.*
  from public.streak_run(
    (select array_agg(d.day order by d.day) from public.streak_days d where d.user_id = p_user),
    (select s.kept_on from public.streaks s where s.user_id = p_user),
    public.streak_protected(),
    public.streak_until(p_user)
  ) r;
$$;

-- ─── 4. Ce qui fait une journée (R1) ─────────────────────────────────────

-- Pose une journée, une seule fois, puis ses succès et ses capsules. Les
-- membres seuls : ni profil d'invité, ni compte sans pseudo (R8, D6). Rend
-- vrai si la journée vient d'être gagnée.
create or replace function public.streak_mark(
  p_user uuid, p_day date, p_source text, p_run uuid default null, p_edition smallint default null
)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
begin
  if p_user is null or not public.streak_open()
     or not exists (select 1 from public.users u where u.id = p_user and u.kind = 'member') then
    return false;
  end if;

  insert into public.streaks as s (user_id, kept_on)
  values (p_user, case when public.is_kept_member(p_user) then p_day end)
  on conflict (user_id) do update
    set kept_on = coalesce(s.kept_on, excluded.kept_on),
        -- Revenue jouer : les rappels peuvent reprendre (R12).
        reminders_ignored = 0;

  insert into public.streak_days (user_id, day, source, run_id, edition_id, created_at)
  values (p_user, p_day, p_source, p_run, p_edition, public.quiz_now())
  on conflict do nothing;
  if not found then
    return false;
  end if;

  perform public.award_achievements_safely(p_user);
  perform public.grant_capsules_safely(p_user, null);
  return true;
end;
$$;

-- Un quiz fini, quel qu'il soit et quel que soit le score. Commencé avant
-- minuit et fini avant 0 h 30, il compte pour la veille si elle n'a rien (R22).
create or replace function public.streak_mark_quiz(p_run public.quiz_runs)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_day date := public.quiz_today();
begin
  if (public.quiz_now() at time zone 'Europe/Paris')::time < time '00:30'
     and (p_run.started_at at time zone 'Europe/Paris')::date < v_day
     and not exists (
       select 1 from public.streak_days d
       where d.user_id = p_run.user_id and d.day = v_day - 1) then
    v_day := v_day - 1;
  end if;
  return public.streak_mark(p_run.user_id, v_day, 'quiz', p_run.id);
exception when others then
  -- Un quiz se finit même si la série a un problème : l'app la rattrape à la
  -- lecture suivante (`streak_catch_up`).
  raise warning 'streak_mark_quiz(%) : %', p_run.user_id, sqlerrm;
  return false;
end;
$$;

-- Le bento de l'édition en cours, à sa première publication. Une édition
-- passée ne compte pas ; la même, supprimée puis refaite, non plus
-- (`streak_days_one_per_edition`).
create or replace function public.streak_on_bento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.edition_id = (
    select e.id from public.editions e
    where e.released_at <= public.quiz_now()
    order by e.released_at desc, e.id desc limit 1
  ) then
    perform public.streak_mark(new.user_id, public.quiz_today(), 'edition', null, new.edition_id);
  end if;
  return null;
exception when others then
  raise warning 'streak_on_bento(%) : %', new.user_id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists bentos_streak_insert on public.bentos;
create trigger bentos_streak_insert
  after insert on public.bentos
  for each row
  when (new.published_at is not null and new.edition_id is not null)
  execute function public.streak_on_bento();

drop trigger if exists bentos_streak_update on public.bentos;
create trigger bentos_streak_update
  after update of published_at on public.bentos
  for each row
  when (old.first_published_at is null and new.published_at is not null and new.edition_id is not null)
  execute function public.streak_on_bento();

-- À la lecture : un quiz fini aujourd'hui et pas encore compté. Celui qui a
-- déjà fait la veille n'en fait pas une autre (`streak_days_one_per_run`). C'est le cas
-- de qui choisit son pseudo juste après (D6). Et le compte gardé, vu au plus
-- tôt.
create or replace function public.streak_catch_up(p_user uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_run public.quiz_runs;
begin
  if public.is_kept_member(p_user) then
    insert into public.streaks as s (user_id, kept_on)
    values (p_user, public.quiz_today())
    on conflict (user_id) do update
      set kept_on = excluded.kept_on
      where s.kept_on is null;
    -- Le 3e jour attendait peut-être derrière : sa capsule arrive.
    if found then
      perform public.grant_capsules_safely(p_user, null);
    end if;
  end if;

  for v_run in
    select r.* from public.quiz_runs r
    where r.user_id = p_user
      and r.finished_at >= public.quiz_today()::timestamp at time zone 'Europe/Paris'
    order by r.finished_at
  loop
    exit when exists (
      select 1 from public.streak_days d where d.user_id = p_user and d.day = public.quiz_today());
    perform public.streak_mark_quiz(v_run);
  end loop;
exception when others then
  raise warning 'streak_catch_up(%) : %', p_user, sqlerrm;
end;
$$;

-- ─── 5. Les portes de l'app ──────────────────────────────────────────────

-- Ma série, en un appel. Sans pseudo, elle le dit : l'app propose d'en choisir
-- un (D6).
create or replace function public.my_streak()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_today date := public.quiz_today();
  v_state record;
begin
  if v_uid is null then
    raise exception 'streak_needs_session' using errcode = '42501';
  end if;
  if not public.streak_open() then
    return jsonb_build_object('open', false);
  end if;
  if not exists (select 1 from public.users u where u.id = v_uid and u.kind = 'member') then
    return jsonb_build_object('open', true, 'member', false, 'today', v_today);
  end if;

  perform public.streak_catch_up(v_uid);
  select * into v_state from public.streak_state(v_uid);

  return jsonb_build_object(
    'open', true,
    'member', true,
    'kept', public.is_kept_member(v_uid),
    'visible', (select u.streak_visible from public.users u where u.id = v_uid),
    'today', v_today,
    'streak', v_state.streak,
    'best', v_state.best,
    'jokers', v_state.jokers,
    'boxes', v_state.boxes,
    'rewarded', v_state.rewarded,
    'waiting', v_state.waiting,
    'first_day', v_state.first_day,
    'last_day', v_state.last_day,
    -- Ce qui a fait la dernière journée : l'app ne fête que le quiz qui vient
    -- de finir (D7).
    'last', (
      select jsonb_build_object('source', d.source, 'run', d.run_id)
      from public.streak_days d where d.user_id = v_uid and d.day = v_state.last_day),
    -- Ce que cette journée a apporté : un joker, un nouveau record.
    'joker_won', coalesce(v_state.streak > 0 and v_state.joker_on = v_state.last_day, false),
    'record', coalesce(v_state.streak > 0 and v_state.best_days[v_state.best] = v_state.last_day, false),
    -- Les jokers partis depuis la dernière journée, et la série arrêtée.
    'spent', (
      select coalesce(jsonb_agg(x.day order by x.day), '[]'::jsonb)
      from unnest(v_state.joker_days) as x(day)
      where v_state.streak > 0 and x.day >= v_today - 7),
    'ended', case when v_state.streak = 0 and v_state.ended > 0 then
      jsonb_build_object('streak', v_state.ended, 'on', v_state.ended_on) end
  );
end;
$$;

-- Un mois de « Ma série » : les jours qui ont compté, ceux d'un joker, et les
-- journées protégées passées en route. `p_month` : n'importe quel jour du mois.
create or replace function public.my_streak_month(p_month date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_first date := date_trunc('month', p_month)::date;
  v_next  date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_state record;
begin
  if v_uid is null then
    raise exception 'streak_needs_session' using errcode = '42501';
  end if;
  if p_month is null or not public.streak_open() then
    return jsonb_build_object('open', public.streak_open());
  end if;
  -- Un mois sans fin, ou trop loin, compterait ses jours sans s'arrêter.
  if p_month < date '2026-01-01' or p_month > public.quiz_today() + 31 then
    raise exception 'streak_month_out_of_range' using errcode = '22023';
  end if;
  select * into v_state from public.streak_state(v_uid);

  return jsonb_build_object(
    'open', true,
    'month', v_first,
    'since', v_state.counted[1],
    'played', (
      select coalesce(jsonb_agg(x.day order by x.day), '[]'::jsonb)
      from unnest(v_state.counted) as x(day) where x.day >= v_first and x.day < v_next),
    'jokers', (
      select coalesce(jsonb_agg(x.day order by x.day), '[]'::jsonb)
      from unnest(v_state.joker_days) as x(day) where x.day >= v_first and x.day < v_next),
    'protected', (
      select coalesce(jsonb_agg(g.day::date order by g.day), '[]'::jsonb)
      from generate_series(greatest(v_first, v_state.counted[1]), v_next - 1, interval '1 day') as g(day)
      where g.day::date <@ public.streak_protected() and g.day::date <> all (v_state.counted))
  );
end;
$$;

-- « Afficher ma série » (R11), allumé : un réglage du compte, comme les autres.
alter table public.users
  add column if not exists streak_visible boolean not null default true;

comment on column public.users.streak_visible is
  'Afficher la série et le record sur le profil (chantier 59).';

grant update (streak_visible) on public.users to authenticated;

-- La série d'un profil : rien si elle est masquée, trop courte, ou si l'un des
-- deux comptes a bloqué l'autre (D8).
create or replace function public.account_streak(p_user uuid)
returns table (streak integer, best integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.streak, s.best
  from public.users u
  cross join lateral public.streak_state(u.id) s
  where u.id = p_user
    and u.streak_visible
    and public.streak_open()
    and s.best >= 3
    and not exists (
      select 1 from public.account_blocks k
      where (k.blocker_id = p_user and k.blocked_id = (select auth.uid()))
         or (k.blocked_id = p_user and k.blocker_id = (select auth.uid())));
$$;

-- ─── 6. Les récompenses (R10) ────────────────────────────────────────────

-- Une capsule de plus dans sa boîte : 0 pour celle du 3e jour, puis le rang de
-- la boîte pleine, compté depuis toujours. Pas de n° 1 : la première boîte
-- pleine, c'est le succès « Sept d'affilée », qui donne déjà sa capsule.
alter table public.capsules
  add column if not exists streak_box smallint;

comment on column public.capsules.streak_box is
  'Chantier 59 : 0 pour la capsule du 3e jour, sinon le rang de la boîte pleine (2 et plus).';

alter table public.capsules drop constraint if exists capsules_origin_check;
alter table public.capsules add constraint capsules_origin_check
  check (origin in ('week', 'achievement', 'edition', 'gift', 'streak'));

alter table public.capsules drop constraint if exists capsules_origin_shape;
alter table public.capsules add constraint capsules_origin_shape check (
  (origin = 'streak') = (streak_box is not null)
  and case origin
    when 'week' then week_start is not null and week_trigger is not null
      and achievement_key is null and edition_id is null and gift_reason is null
    when 'achievement' then achievement_key is not null
      and week_start is null and week_trigger is null and edition_id is null and gift_reason is null
    when 'edition' then edition_id is not null
      and week_start is null and week_trigger is null and achievement_key is null and gift_reason is null
    when 'gift' then gift_reason is not null
      and week_start is null and week_trigger is null and achievement_key is null and edition_id is null
    when 'streak' then (streak_box = 0 or streak_box >= 2)
      and week_start is null and week_trigger is null and achievement_key is null
      and edition_id is null and gift_reason is null
    else false
  end
);

create unique index if not exists capsules_streak_key
  on public.capsules (user_id, streak_box) where origin = 'streak';

-- Reprise de 20261209200000_capsules.sql (chantier 44) : la boîte de la série
-- fait partie de la provenance.
create or replace function public.capsules_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_kept_member(new.user_id) then
      raise exception 'capsules : réservé aux comptes gardés'
        using errcode = '22023';
    end if;
    if new.opened_at is not null then
      raise exception 'capsules : une capsule arrive fermée'
        using errcode = '22023';
    end if;
    return new;
  end if;

  if (new.origin, new.week_start, new.week_trigger, new.achievement_key, new.edition_id,
      new.gift_reason, new.streak_box, new.granted_at)
     is distinct from
     (old.origin, old.week_start, old.week_trigger, old.achievement_key, old.edition_id,
      old.gift_reason, old.streak_box, old.granted_at) then
    raise exception 'capsules : la provenance d''une capsule ne change pas'
      using errcode = '22023';
  end if;
  if old.opened_at is not null
     and (new.opened_at is distinct from old.opened_at or new.copy_id is distinct from old.copy_id) then
    raise exception 'capsules : une capsule ouverte le reste'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Reprise de 20261209200000_capsules.sql (chantier 44), plus la série.
create or replace function public.grant_capsules(p_user uuid, p_trigger text default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_week date := public.paris_week_start(now());
  v_since timestamptz;
  v_trigger text := p_trigger;
  v_total integer := 0;
  v_n integer;
  v_streak record;
begin
  if p_user is null or not public.capsules_open() or not public.is_kept_member(p_user) then
    return 0;
  end if;

  -- La semaine (D6, D7) : seule la semaine en cours se donne.
  if not exists (
    select 1 from public.capsules c
    where c.user_id = p_user and c.origin = 'week' and c.week_start = v_week
  ) then
    if v_trigger is null then
      v_since := v_week::timestamp at time zone 'Europe/Paris';
      select g.what into v_trigger
      from (
        select 'publish'::text as what, b.first_published_at as at
        from public.bentos b
        where b.user_id = p_user and b.first_published_at >= v_since
        -- Une case posée sur un bento publié : `added_at` ne bouge pas au
        -- remplacement d'un item, que seul le déclencheur voit.
        union all
        select 'retouch', bi.added_at
        from public.bento_items bi
        join public.bentos b on b.id = bi.bento_id
        where b.user_id = p_user and b.published_at is not null
          and bi.added_at >= v_since and bi.added_at > b.first_published_at
        union all
        select 'comment', c.created_at
        from public.bento_comments c
        where c.author_id = p_user and c.status = 'visible' and c.created_at >= v_since
        union all
        select 'item', coalesce(i.submitted_at, i.created_at)
        from public.items i
        where i.submitted_by = p_user and coalesce(i.submitted_at, i.created_at) >= v_since
      ) g
      order by g.at
      limit 1;
    end if;
    if v_trigger is not null then
      insert into public.capsules (user_id, origin, week_start, week_trigger)
      values (p_user, 'week', v_week, v_trigger)
      on conflict (user_id, week_start) where origin = 'week' do nothing;
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
    end if;
  end if;

  -- Un succès, quelle que soit sa date (D1, D13).
  if public.achievements_open() then
    insert into public.capsules (user_id, origin, achievement_key)
    select p_user, 'achievement', a.key
    from public.account_achievements a
    where a.user_id = p_user
      and not exists (
        select 1 from public.capsules c
        where c.user_id = p_user and c.origin = 'achievement' and c.achievement_key = a.key
      )
    order by a.unlocked_at, a.key
    on conflict (user_id, achievement_key) where origin = 'achievement' do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;
  end if;

  -- Une édition : publiée avant la sortie de la suivante (D2), sa vignette
  -- dans une série sortie (D1).
  insert into public.capsules (user_id, origin, edition_id)
  select distinct p_user, 'edition', e.id
  from public.bentos b
  join public.editions e on e.id = b.edition_id
  join public.vignettes v on v.edition_id = e.id
  join public.vignette_series s on s.id = v.series_id
  where b.user_id = p_user
    and b.first_published_at is not null
    and e.released_at is not null
    and e.released_at <= now()
    and (s.status = 'published' or (s.status = 'scheduled' and s.publish_at <= now()))
    and b.first_published_at < coalesce(
      (select min(n.released_at) from public.editions n where n.released_at > e.released_at),
      'infinity'::timestamptz
    )
    and not exists (
      select 1 from public.capsules c
      where c.user_id = p_user and c.origin = 'edition' and c.edition_id = e.id
    )
  on conflict (user_id, edition_id) where origin = 'edition' do nothing;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;

  -- La série (chantier 59) : le 3e jour, puis chaque boîte pleine après la
  -- première, que le succès « Sept d'affilée » donne déjà.
  if public.streak_open() then
    select s.rewarded, s.boxes into v_streak from public.streak_state(p_user) s;
    insert into public.capsules (user_id, origin, streak_box)
    select p_user, 'streak', x.box
    from (
      select 0 as box where v_streak.rewarded
      union all
      select g.n from generate_series(2, v_streak.boxes) as g(n)
    ) x
    order by x.box
    on conflict (user_id, streak_box) where origin = 'streak' do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;
  end if;

  return v_total;
end;
$$;

-- Reprise de 20261209200000_capsules.sql (chantier 44), plus `streak_box`. Une
-- colonne de plus change le type rendu : elle se supprime d'abord.
drop function if exists public.my_capsules();
create function public.my_capsules()
returns table (
  capsule_id uuid,
  origin text,
  granted_at timestamptz,
  week_start date,
  week_trigger text,
  achievement_key text,
  achievement_title text,
  edition_id smallint,
  edition_title text,
  edition_released_at timestamptz,
  edition_vignette_id uuid,
  streak_box smallint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.capsules_open() then
    return;
  end if;
  -- Chantier 59 : un compte gardé à l'instant, la série le sait avant de donner.
  if public.streak_open() and public.is_kept_member(v_uid) then
    perform public.streak_catch_up(v_uid);
  end if;
  perform public.grant_capsules_safely(v_uid, null);

  return query
  select c.id, c.origin, c.granted_at, c.week_start, c.week_trigger,
         c.achievement_key, a.title, c.edition_id, e.title, e.released_at, v.id, c.streak_box
  from public.capsules c
  left join public.achievements a on a.key = c.achievement_key
  left join public.editions e on e.id = c.edition_id
  left join public.vignettes v on v.edition_id = c.edition_id
  where c.user_id = v_uid and c.opened_at is null
  order by c.granted_at, c.id;
end;
$$;

-- Trois succès, et leur compteur : la plus longue série (D9). La plus longue,
-- et non celle en cours : un succès ne se reprend pas.
alter table public.achievements drop constraint if exists achievements_counter_check;
alter table public.achievements add constraint achievements_counter_check
  check (counter in (
    'bentos_published', 'edition_bentos_published', 'items_validated', 'same_item_bentos',
    'followers', 'comments', 'account_days', 'distinct_vignettes', 'complete_boxes', 'trades',
    'streak_days'
  ));

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus la série.
create or replace function public.achievement_events(p_user uuid)
returns table (counter text, grp text, at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select 'bentos_published'::text, ''::text, b.published_at
  from public.bentos b
  where b.user_id = p_user and b.published_at is not null

  union all
  select 'edition_bentos_published', '', b.published_at
  from public.bentos b
  where b.user_id = p_user and b.published_at is not null and b.edition_id is not null

  union all
  select 'same_item_bentos', bi.item_id::text, b.published_at
  from public.bento_items bi
  join public.bentos b on b.id = bi.bento_id
  where b.user_id = p_user and b.published_at is not null

  -- Une fusion d'avant le 24 n'a pas de date : la proposition la remplace.
  union all
  select 'items_validated', '', coalesce(i.validated_at, i.merged_at, i.submitted_at, i.created_at)
  from public.items i
  where i.submitted_by = p_user and i.status in ('validated', 'merged')

  union all
  select 'followers', '', coalesce(f.accepted_at, f.created_at)
  from public.account_follows f
  where f.followed_id = p_user and f.status = 'accepted'

  union all
  select 'comments', '', c.created_at
  from public.bento_comments c
  join public.bentos b on b.id = c.bento_id
  where c.author_id = p_user and c.status = 'visible' and b.user_id <> p_user

  -- Chantier 43 (§6.6).
  union all
  select 'distinct_vignettes', '', min(c.obtained_at)
  from public.vignette_copies c
  where c.user_id = p_user and c.revoked_at is null and public.collection_open()
  group by c.vignette_id

  union all
  select 'complete_boxes', '', max(f.first_at)
  from (
    select v.series_id, v.id, min(c.obtained_at) as first_at
    from public.vignettes v
    left join public.vignette_copies c
      on c.vignette_id = v.id and c.user_id = p_user and c.revoked_at is null
    where v.series_id in (
      select v2.series_id
      from public.vignette_copies c2
      join public.vignettes v2 on v2.id = c2.vignette_id
      where c2.user_id = p_user and c2.revoked_at is null
    )
    group by v.series_id, v.id
  ) f
  where public.collection_open()
  group by f.series_id
  having bool_and(f.first_at is not null)

  -- Chantier 47 (T12) : les échanges faits, un échange annulé par l'équipe
  -- ne compte plus.
  union all
  select 'trades', '', t.closed_at
  from public.vignette_trades t
  where t.status = 'done'
    and (t.from_user = p_user or t.to_user = p_user)
    and public.trades_open()

  -- Chantier 59 (D9) : un évènement par jour où le record a monté, daté de
  -- l'instant où la journée a été gagnée.
  union all
  select 'streak_days', '', d.created_at
  from public.streak_state(p_user) s
  cross join lateral unnest(s.best_days) as x(day)
  join public.streak_days d on d.user_id = p_user and d.day = x.day
  where public.streak_open();
$$;

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus la série.
create or replace function public.achievement_catalogue()
returns table (
  key text,
  counter text,
  threshold integer,
  title text,
  rule text,
  reward text,
  tip text,
  popy text,
  tint text,
  "position" integer,
  active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.key, a.counter, a.threshold, a.title, a.rule, a.reward, a.tip,
         a.popy, a.tint, a.position, a.active
  from public.achievements a
  where public.achievements_open()
    and (a.active or exists (select 1 from public.account_achievements x where x.key = a.key))
    and (a.counter not in ('distinct_vignettes', 'complete_boxes') or public.collection_open())
    and (a.counter <> 'trades' or public.trades_open())
    and (a.counter <> 'streak_days' or public.streak_open())
  order by a.position, a.key;
$$;

insert into public.achievements (
  key, counter, threshold, title, rule, reward, tip, push_title, push_body, popy, tint, position, active
)
values
  ('streak_seven', 'streak_days', 7, 'Sept d’affilée',
   'Joue sept jours de suite.',
   'Sept jours de suite, et une première boîte pleine.',
   'Un quiz fini par jour suffit, et un joker couvre un oubli.',
   'Succès débloqué' || chr(160) || ': Sept d’affilée',
   'Sept jours de suite, ta boîte est pleine. Va voir ta médaille.',
   'content', 'thon', 130, true),
  ('streak_thirty', 'streak_days', 30, 'Trente d’affilée',
   'Joue trente jours de suite.',
   'Trente jours de suite. Le quiz du jour fait partie de ta journée.',
   'Tous les quinze jours de série, tu gagnes un joker de plus.',
   'Succès débloqué' || chr(160) || ': Trente d’affilée',
   'Trente jours de suite. Va voir ta médaille.',
   'nani', 'wasabi', 140, true),
  ('streak_hundred', 'streak_days', 100, 'Cent d’affilée',
   'Joue cent jours de suite.',
   'Cent jours de suite, sans en rater un de trop.',
   'Jusqu’à trois jokers d’avance : de quoi partir en week-end sans y penser.',
   'Succès débloqué' || chr(160) || ': Cent d’affilée',
   'Cent jours de suite. Va voir ta médaille.',
   'intello-enerve', 'ume', 150, true)
on conflict (key) do nothing;

-- ─── 7. Le rappel du soir (R12, D12) ─────────────────────────────────────

-- Par téléphone, éteint tant qu'on ne l'a pas accepté dans l'app. Une version
-- qui ne connaît pas la série n'en reçoit donc jamais.
alter table public.push_tokens
  add column if not exists streak boolean not null default false;

comment on column public.push_tokens.streak is
  'Le rappel de la série, vers 19 h (chantier 59). Éteint par défaut.';

grant update (streak) on public.push_tokens to authenticated;

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus la série.
create or replace function public.register_push_token(p_token text, p_platform text)
returns public.push_tokens
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.push_tokens;
begin
  if v_uid is null then
    raise exception 'register_push_token : session requise'
      using errcode = '42501';
  end if;

  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'register_push_token : plateforme inconnue'
      using errcode = '22023';
  end if;

  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^]]+\]$' then
    raise exception 'register_push_token : jeton Expo attendu'
      using errcode = '22023';
  end if;

  insert into public.push_tokens as t (user_id, token, platform)
  values (v_uid, p_token, p_platform)
  on conflict (token) do update
    set user_id          = excluded.user_id,
        platform         = excluded.platform,
        last_seen_at     = now(),
        revoked_at       = null,
        transactional    = case when t.user_id = excluded.user_id
                                then t.transactional else true end,
        editorial        = case when t.user_id = excluded.user_id
                                then t.editorial else false end,
        social_followers = case when t.user_id = excluded.user_id
                                then t.social_followers else true end,
        social_likes     = case when t.user_id = excluded.user_id
                                then t.social_likes else true end,
        social_comments  = case when t.user_id = excluded.user_id
                                then t.social_comments else true end,
        social_following = case when t.user_id = excluded.user_id
                                then t.social_following else true end,
        achievements     = case when t.user_id = excluded.user_id
                                then t.achievements else true end,
        trades           = case when t.user_id = excluded.user_id
                                then t.trades else true end,
        streak           = case when t.user_id = excluded.user_id
                                then t.streak else false end
  returning t.* into v_row;

  return v_row;
end;
$$;

alter table public.push_tickets drop constraint if exists push_tickets_kind_check;
alter table public.push_tickets
  add constraint push_tickets_kind_check
  check (kind in ('item_moderated', 'edition_released', 'social', 'achievement', 'collection_series',
                  'streak_reminder'));

alter table public.push_health drop constraint if exists push_health_last_sent_kind_check;
alter table public.push_health
  add constraint push_health_last_sent_kind_check
  check (last_sent_kind in ('item_moderated', 'edition_released', 'social', 'achievement', 'collection_series',
                            'streak_reminder'));

-- Qui prévenir ce soir, entre 19 h et 21 h à Paris, et le noter aussitôt : deux
-- passages en même temps ne préviennent personne deux fois. Ceux qui ont une
-- série d'au moins deux jours, n'ont rien fait aujourd'hui, l'ont accepté sur
-- un téléphone, et n'ont pas laissé deux rappels sans suite.
create or replace function public.streak_reminders_take(p_limit integer default 500)
returns table (user_id uuid, streak integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_today date := public.quiz_today();
  v_hour  integer := extract(hour from public.quiz_now() at time zone 'Europe/Paris');
  v_row   record;
  v_state record;
begin
  if not public.streak_open() or v_hour not between 19 and 20
     or v_today <@ public.streak_protected() then
    return;
  end if;

  for v_row in
    select s.user_id as id
    from public.streaks s
    where s.reminders_ignored < 2
      and s.reminded_on is distinct from v_today
      and not exists (
        select 1 from public.streak_days d where d.user_id = s.user_id and d.day = v_today)
      and exists (
        select 1 from public.push_tokens t
        where t.user_id = s.user_id and t.streak and t.revoked_at is null)
    order by s.user_id
    for update of s skip locked
  loop
    select * into v_state from public.streak_state(v_row.id);
    continue when v_state.streak < 2 or v_state.waiting;

    update public.streaks s
    set reminded_on = v_today, reminders_ignored = s.reminders_ignored + 1
    where s.user_id = v_row.id;
    user_id := v_row.id;
    streak := v_state.streak;
    return next;
    p_limit := p_limit - 1;
    exit when p_limit <= 0;
  end loop;
end;
$$;

-- L'envoi n'est pas parti : ils se préviennent au passage suivant.
create or replace function public.streak_reminders_release(p_users uuid[])
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.streaks s
  set reminded_on = null, reminders_ignored = greatest(0, s.reminders_ignored - 1)
  where s.user_id = any (p_users) and s.reminded_on = public.quiz_today();
$$;

-- ─── 8. Ce qui suit un compte ────────────────────────────────────────────

-- Un compte récupéré retrouve ses jours : ceux des deux comptes, réunis. Le
-- calcul se refait tout seul.
create or replace function public.streak_carry(p_from uuid, p_to uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  with moved as (
    delete from public.streak_days d where d.user_id = p_from returning d.*
  )
  insert into public.streak_days (user_id, day, source, run_id, edition_id, created_at)
  select p_to, m.day, m.source, m.run_id, m.edition_id, m.created_at
  from moved m
  on conflict do nothing;

  insert into public.streaks as s (user_id, kept_on, reminded_on, reminders_ignored)
  select p_to, o.kept_on, o.reminded_on, o.reminders_ignored
  from public.streaks o where o.user_id = p_from
  on conflict (user_id) do update
    set kept_on = least(s.kept_on, excluded.kept_on),
        reminded_on = greatest(s.reminded_on, excluded.reminded_on);
  delete from public.streaks s where s.user_id = p_from;

  -- Les capsules, elles, se posent à la lecture.
  perform public.award_achievements_safely(p_to);
end;
$$;

-- Reprise de 20261218100000_les_quiz.sql (chantier 58), plus la série.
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

  -- La série (chantier 59), une fois les parties arrivées.
  perform public.streak_carry(p_from, p_to);
end;
$$;

-- Reprise de 20261218100000_les_quiz.sql (chantier 58), plus la série.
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

-- Reprise de 20261218100000_les_quiz.sql (chantier 58) : un quiz fini fait la
-- journée.
create or replace function public.quiz_run_save(p_run public.quiz_runs)
returns public.quiz_runs
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_run public.quiz_runs := p_run;
  v_done boolean := false;
begin
  if v_run.finished_at is null and not exists (
    select 1 from unnest(v_run.rights, v_run.fixed) as x(was_right, was_fixed)
    where x.was_right is null or not (x.was_right or x.was_fixed)
  ) then
    v_run.finished_at := public.quiz_now();
    v_run.score := (select count(*) from unnest(v_run.rights) as x(was_right) where x.was_right);
    perform public.quiz_member_day(v_run.user_id);
    v_done := true;
  end if;

  update public.quiz_runs r
  set question_ids = v_run.question_ids, picked = v_run.picked, rights = v_run.rights,
      fixed = v_run.fixed, finished_at = v_run.finished_at, score = v_run.score
  where r.id = v_run.id;

  -- Une fois la partie écrite : la série la désigne.
  if v_done then
    perform public.streak_mark_quiz(v_run);
  end if;
  return v_run;
end;
$$;

-- Les séries en cours d'au moins trois jours, pour le récap Discord (R31).
create or replace function public.daily_recap_streak_counts()
returns table (running bigint, streak_open boolean)
language sql
stable
set search_path = ''
as $$
  select count(*) filter (where s.streak >= 3), public.streak_open()
  from (select distinct d.user_id from public.streak_days d) u
  cross join lateral public.streak_state(u.user_id) s
  where public.streak_open();
$$;

-- Reprise de 20261209200000_capsules.sql (chantier 44), plus la série. Une
-- colonne de plus change le type rendu : elle se supprime d'abord.
drop function if exists public.daily_recap_capsule_counts(timestamptz);
create function public.daily_recap_capsule_counts(p_at timestamptz default now())
returns table (
  given_week        bigint,
  given_achievement bigint,
  given_edition     bigint,
  given_gift        bigint,
  given_streak      bigint,
  opened            bigint,
  capsules_open     boolean
)
language sql
stable
set search_path = ''
as $$
  with c as (
    select
      c.origin,
      c.granted_at > p_at - interval '24 hours' and c.granted_at <= p_at as given,
      coalesce(c.opened_at > p_at - interval '24 hours' and c.opened_at <= p_at, false) as opened
    from public.capsules c
    where c.granted_at > p_at - interval '24 hours'
       or c.opened_at > p_at - interval '24 hours'
  )
  select
    (select count(*) from c where c.given and c.origin = 'week'),
    (select count(*) from c where c.given and c.origin = 'achievement'),
    (select count(*) from c where c.given and c.origin = 'edition'),
    (select count(*) from c where c.given and c.origin = 'gift'),
    (select count(*) from c where c.given and c.origin = 'streak'),
    (select count(*) from c where c.opened),
    public.capsules_open();
$$;

-- Reprise de 20261218100000_les_quiz.sql (chantier 58), plus la série.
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
  v_streak record;
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
  select * into v_codes from public.daily_recap_code_counts(p_at);
  select * into v_trades from public.daily_recap_trade_counts(p_at);
  select * into v_members from public.daily_recap_member_counts(p_at);
  select * into v_quiz from public.daily_recap_quiz_counts(p_at);
  select * into v_streak from public.daily_recap_streak_counts();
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
  if v_streak.streak_open then
    v_figures := v_figures || jsonb_build_object('streaks_running', v_streak.running);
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
                        + v_caps.given_edition + v_caps.given_gift + v_caps.given_streak,
      'capsules_week',        v_caps.given_week,
      'capsules_achievement', v_caps.given_achievement,
      'capsules_edition',     v_caps.given_edition,
      'capsules_gift',        v_caps.given_gift,
      'capsules_streak',      v_caps.given_streak,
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

-- Reprise de 20261218100000_les_quiz.sql (chantier 58), plus la série.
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
  if p_figures ? 'streaks_running' then
    v_lines := array_append(v_lines,
      format('• 🍙 Séries de trois jours ou plus : **%s**',
        public.daily_recap_figure(p_figures -> 'streaks_running')));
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
                   (3, 'capsules_edition', 'édition'), (4, 'capsules_streak', 'série'), (5, 'capsules_gift', 'offertes'))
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

-- Des totaux, jamais un compte (§6).
create or replace function public.admin_streak_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.quiz_today();
  v_evening date := (select max(s.reminded_on) from public.streaks s);
begin
  return (
    with states as (
      select s.*
      from (select distinct d.user_id from public.streak_days d) u
      cross join lateral public.streak_state(u.user_id) s
    )
    select jsonb_build_object(
      'open', public.streak_open(),
      'today', v_today,
      'players', count(*),
      'running', count(*) filter (where s.streak >= 1),
      'three', count(*) filter (where s.streak >= 3),
      'seven', count(*) filter (where s.streak >= 7),
      'thirty', count(*) filter (where s.streak >= 30),
      'longest', coalesce(max(s.streak), 0),
      'best', coalesce(max(s.best), 0),
      'waiting', count(*) filter (where s.waiting),
      'jokers_yesterday', count(*) filter (where v_today - 1 = any (s.joker_days)),
      'played_today', (select count(*) from public.streak_days d where d.day = v_today),
      'played_yesterday', (select count(*) from public.streak_days d where d.day = v_today - 1),
      'reminders_on', (
        select count(distinct t.user_id) from public.push_tokens t
        where t.streak and t.revoked_at is null),
      'reminders', case when v_evening is not null then (
        select jsonb_build_object(
          'day', v_evening,
          'sent', count(*),
          'played', count(*) filter (where exists (
            select 1 from public.streak_days d where d.user_id = r.user_id and d.day = v_evening)))
        from public.streaks r where r.reminded_on = v_evening) end,
      'protected', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'first_day', p.first_day, 'last_day', p.last_day, 'reason', p.reason) order by p.first_day desc, p.id desc), '[]'::jsonb)
        from (select * from public.streak_pauses x order by x.first_day desc, x.id desc limit 12) p)
    )
    from states s
  );
end;
$$;

-- Protéger une journée passée, ou celle d'aujourd'hui (D4).
create or replace function public.admin_protect_day(p_day date, p_reason text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if p_day is null or p_day > public.quiz_today() or p_day < public.quiz_today() - 30 then
    return jsonb_build_object('error', 'streak_day_out_of_range');
  end if;
  if char_length(v_reason) not between 1 and 200 then
    return jsonb_build_object('error', 'streak_reason_needed');
  end if;
  if p_day <@ public.streak_protected() then
    return jsonb_build_object('error', 'streak_day_already_protected');
  end if;
  insert into public.streak_pauses (first_day, last_day, reason) values (p_day, p_day, v_reason);
  return jsonb_build_object('ok', true);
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
        'streak_open', 'streak_on_switch', 'streak_protected', 'streak_run', 'streak_until',
        'streak_state', 'streak_mark', 'streak_mark_quiz', 'streak_on_bento', 'streak_catch_up',
        'my_streak', 'my_streak_month', 'account_streak', 'my_capsules',
        'streak_reminders_take', 'streak_reminders_release', 'streak_carry',
        'daily_recap_streak_counts', 'daily_recap_capsule_counts',
        'admin_streak_overview', 'admin_protect_day')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
  end loop;
end $$;

grant execute on function public.my_streak() to authenticated;
grant execute on function public.my_streak_month(date) to authenticated;
grant execute on function public.my_capsules() to authenticated;
grant execute on function public.account_streak(uuid) to anon, authenticated;

grant execute on function public.streak_reminders_take(integer) to service_role;
grant execute on function public.streak_reminders_release(uuid[]) to service_role;
grant execute on function public.admin_streak_overview() to service_role;
grant execute on function public.admin_protect_day(date, text) to service_role;

comment on function public.streak_run(date[], date, datemultirange, date) is
  'Toutes les règles de la série, à partir des jours joués. Le seul endroit qui compte (D2).';
comment on function public.streak_state(uuid) is 'La série d''un compte, maintenant. Interne.';
comment on function public.my_streak() is
  'La série du compte connecté. Rattrape un quiz fini aujourd''hui et pas encore compté.';
comment on function public.my_streak_month(date) is 'Un mois de « Ma série ».';
comment on function public.account_streak(uuid) is
  'La série et le record d''un profil, s''il les montre.';
comment on function public.my_capsules() is
  'Chantiers 44 et 59 : les capsules à ouvrir du compte connecté ; celles qui manquent se posent à la lecture.';
comment on function public.streak_reminders_take(integer) is
  'Qui prévenir ce soir, et le noter. Back-office seulement.';
comment on function public.admin_protect_day(date, text) is
  'Protège une journée : elle ne compte pour personne. Back-office seulement.';

notify pgrst, 'reload schema';
