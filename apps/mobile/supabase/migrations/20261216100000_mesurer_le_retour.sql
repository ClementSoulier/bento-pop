-- ─────────────────────────────────────────────────────────────────────────
-- Mesurer le retour : un jour par membre et par jour de visite
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 56. Cf. `docs/UX-56-MESURER-LE-RETOUR.md`, §3 et §6.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS la mise en ligne de la politique de confidentialité (§8) :
-- la dernière ligne reprend les jours passés, depuis le 11 mai 2026.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `member_presence`, une ligne par membre : son premier jour, compté ou
--      non ; `member_days`, une ligne par jour de visite ; `member_days_state`,
--      une seule ligne, l'heure du dernier relevé ;
--   2. `member_days_sweep()`, le relevé, toutes les heures par `pg_cron` ;
--   3. un déclencheur sur `bento_items` : remplacer un titre ne laissait
--      aucune date ;
--   4. l'interrupteur « Compter dans la fréquentation » ;
--   5. les totaux et les jours d'affilée que lit le back-office ;
--   6. la ligne « Membres venus hier » du récap Discord ;
--   7. la reprise du passé.
--
-- ─── Pourquoi un relevé, et pas une écriture de l'app ────────────────────
--
-- `user_telemetry` ne garde que la dernière visite, et rate le jour de
-- l'inscription : au lancement, le pseudo n'existe pas encore. Supabase, lui,
-- date chaque renouvellement de connexion, donc chaque ouverture et chaque
-- retour au premier plan après une heure. Le relevé réunit ces dates et celles
-- des gestes : toutes les versions publiées sont mesurées sans y toucher, et
-- la même fonction reprend le passé.
--
-- Plusieurs sources exprès : si Supabase change sa façon de garder les
-- connexions, les autres tiennent le compte le temps de corriger.
--
-- ─── Pas `bento_visit_days` ──────────────────────────────────────────────
--
-- Celle-là compte les visites REÇUES par un bento (chantier 8), sans dire de
-- qui. `member_days` dit quel jour un membre est venu dans l'app.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune ne lit ni n'écrit ces tables. La seule chose ajoutée au chemin de
-- leurs écritures est le déclencheur du §3, dont toute erreur est avalée.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-member-days.sql`. Les comportements se
-- contrôlent en local : `apps/mobile/scripts/check-member-days-local.sql`.

-- ─── 1. Les tables ───────────────────────────────────────────────────────

-- Le premier jour se note une fois et ne bouge plus : réclamer un profil ou
-- récupérer un compte change l'identifiant, que la cascade suit, pas la date.
create table if not exists public.member_presence (
  user_id uuid primary key
    references public.users (id) on update cascade on delete cascade,
  arrived_on date not null,
  counted boolean not null default true,
  -- Le premier jour relevé : celui de l'arrivée, sauf pour un compte éteint
  -- puis rallumé, dont les jours d'avant ont été effacés.
  counted_since date not null
);

create table if not exists public.member_days (
  user_id uuid not null
    references public.users (id) on update cascade on delete cascade,
  day date not null,
  -- A fait quelque chose ce jour-là (D5). Ne redevient jamais faux.
  acted boolean not null default false,
  primary key (user_id, day)
);

-- La clé primaire commence par le membre ; la page, elle, lit par jour.
create index if not exists member_days_day on public.member_days (day);

create table if not exists public.member_days_state (
  id smallint primary key default 1 check (id = 1),
  -- Avant ce jour, un titre remplacé ne laissait pas de date : les jours
  -- « sans geste » y sont un maximum.
  started_on date not null default (now() at time zone 'Europe/Paris')::date,
  swept_at timestamptz
);

insert into public.member_days_state (id) values (1) on conflict (id) do nothing;

alter table public.member_presence enable row level security;
alter table public.member_days enable row level security;
alter table public.member_days_state enable row level security;

-- Aucune politique, aucun droit : qu'un membre se soit opposé à la mesure ne
-- regarde que l'équipe, d'où une table à part plutôt qu'une colonne de `users`,
-- que toute l'app peut lire.
revoke all on public.member_presence from public, anon, authenticated;
revoke all on public.member_days from public, anon, authenticated;
revoke all on public.member_days_state from public, anon, authenticated;

comment on table public.member_presence is
  'Premier jour de chaque membre, et s''il est compté dans la fréquentation. '
  'Cf. 20261216100000_mesurer_le_retour.sql.';
comment on table public.member_days is
  'Un jour où un membre est venu dans l''app, heure de Paris, et s''il y a fait '
  'quelque chose. Écrite par member_days_sweep(). À ne pas confondre avec '
  'bento_visit_days, les visites reçues par un bento.';
comment on table public.member_days_state is
  'Une ligne : le jour de la mise en service, et l''heure du dernier relevé.';

-- ─── 2. Le relevé ────────────────────────────────────────────────────────

-- Le premier jour d'un membre (D4) : celui de son pseudo. Un profil composé
-- par l'équipe puis réclamé est plus vieux que le compte qui l'a pris : son
-- premier jour est celui de la réclamation.
create or replace function public.member_arrived_on(p_user uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (
    case when u.claimed_at is not null and a.created_at > u.created_at
         then u.claimed_at else u.created_at end
    at time zone 'Europe/Paris'
  )::date
  from public.users u
  left join auth.users a on a.id = u.id
  where u.id = p_user and u.kind = 'member';
$$;

-- Rend le nombre de lignes ajoutées ou changées. Rejouer ne change rien.
--
-- `p_since` : le premier jour relu. Sans lui, trois jours ; et si le relevé
-- s'est arrêté plus longtemps, depuis la veille de son dernier passage : une
-- panne se rattrape d'elle-même.
create or replace function public.member_days_sweep(p_since date default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_since date;
  v_from  timestamptz;
  v_rows  integer;
begin
  -- `least` ignore les nuls.
  select least(
    p_since,
    v_today - 2,
    (select (s.swept_at at time zone 'Europe/Paris')::date - 1 from public.member_days_state s)
  ) into v_since;
  v_from := v_since::timestamp at time zone 'Europe/Paris';

  insert into public.member_presence (user_id, arrived_on, counted_since)
  select x.id, x.arrived_on, x.arrived_on
  from (
    select u.id, public.member_arrived_on(u.id) as arrived_on
    from public.users u
    where u.kind = 'member'
      and not exists (select 1 from public.member_presence p where p.user_id = u.id)
  ) x
  on conflict (user_id) do nothing;

  insert into public.member_days as d (user_id, day, acted)
  select p.user_id, s.day, bool_or(s.acted)
  from (
    select x.user_id, (x.at at time zone 'Europe/Paris')::date as day, x.acted
    from (
      -- Venir : la connexion et ses renouvellements, téléphone et navigateur.
      select se.user_id, rt.created_at as at, false as acted
      from auth.refresh_tokens rt
      join auth.sessions se on se.id = rt.session_id
      union all
      select se.user_id, se.created_at, false from auth.sessions se
      union all
      -- `refreshed_at` est une heure UTC sans fuseau.
      select se.user_id, se.refreshed_at at time zone 'UTC', false from auth.sessions se
      union all
      -- Le lancement, à l'heure du serveur : `last_seen_at` est celle du
      -- téléphone, qui peut se tromper de jour.
      select t.user_id, t.updated_at, false from public.user_telemetry t
      union all
      select k.user_id, k.last_seen_at, false from public.push_tokens k

      -- Faire quelque chose (D5). S'inscrire d'abord.
      union all
      select p.user_id, (p.arrived_on + time '12:00') at time zone 'Europe/Paris', true
      from public.member_presence p
      union all
      -- Remplir une case, publier. Un bento composé par l'équipe garde ses
      -- dates après la réclamation : rien ne compte avant elle.
      select b.user_id, i.added_at, true
      from public.bento_items i
      join public.bentos b on b.id = i.bento_id
      join public.users u on u.id = b.user_id
      where u.claimed_at is null or i.added_at >= u.claimed_at
      union all
      select b.user_id, t.at, true
      from public.bentos b
      join public.users u on u.id = b.user_id
      cross join lateral (values (b.first_published_at), (b.published_at)) as t(at)
      where t.at is distinct from b.auto_published_at
        and (u.claimed_at is null or t.at >= u.claimed_at)
      union all
      select l.user_id, l.created_at, true from public.bento_likes l
      union all
      select c.author_id, c.created_at, true from public.bento_comments c
      union all
      select f.follower_id, f.created_at, true from public.account_follows f
      union all
      select b.user_id, t.at, true
      from public.bento_whys w
      join public.bentos b on b.id = w.bento_id
      cross join lateral (values (w.created_at), (w.updated_at)) as t(at)
      union all
      select i.submitted_by, i.submitted_at, true from public.items i where i.submitted_by is not null
      union all
      select c.user_id, c.opened_at, true from public.capsules c
      union all
      select v.user_id, v.claimed_at, true from public.vignette_code_claims v
      union all
      select t.from_user, t.created_at, true from public.vignette_trades t
      union all
      select t.from_user, t.from_ok_at, true from public.vignette_trades t
      union all
      select t.to_user, t.to_ok_at, true from public.vignette_trades t
      union all
      select r.reporter_id, r.created_at, true from public.reports r
      union all
      select k.blocker_id, k.created_at, true from public.account_blocks k
    ) x
    where x.at >= v_from
  ) s
  -- Un compte sans pseudo n'a pas de ligne ici : il n'est pas compté (D3).
  join public.member_presence p on p.user_id = s.user_id
  where p.counted
    and s.day between greatest(p.arrived_on, p.counted_since) and v_today
  group by p.user_id, s.day
  on conflict (user_id, day) do update
    set acted = true
    where excluded.acted and not d.acted;
  get diagnostics v_rows = row_count;

  -- Un compte éteint pendant un relevé peut en recevoir un jour : il ne reste
  -- pas, et les totaux l'ignorent de toute façon.
  delete from public.member_days d
  using public.member_presence p
  where p.user_id = d.user_id and not p.counted;

  update public.member_days_state set swept_at = now() where id = 1;
  return v_rows;
end;
$$;

-- ─── 3. Remplacer un titre ───────────────────────────────────────────────

-- `bento_items.added_at` ne bouge pas au remplacement : ce jour-là passait
-- pour une visite sans geste (D6). Seulement si c'est le membre qui remplace :
-- l'équipe qui fusionne deux items n'a pas de session.
--
-- ⚠️ Rien ici ne doit empêcher un membre de changer son titre : toute erreur
-- est avalée, comme pour les capsules (chantier 44). Un membre que le relevé
-- n'a pas encore vu est dans son premier jour, qui compte déjà comme un geste.
create or replace function public.member_day_on_replace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.member_days as d (user_id, day, acted)
  select p.user_id, (now() at time zone 'Europe/Paris')::date, true
  from public.bentos b
  join public.member_presence p on p.user_id = b.user_id
  where b.id = new.bento_id
    and b.user_id = (select auth.uid())
    and p.counted
  on conflict (user_id, day) do update
    set acted = true
    where not d.acted;
  return null;
exception when others then
  raise warning 'member_day_on_replace(%) : %', new.bento_id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists bento_items_member_day on public.bento_items;
create trigger bento_items_member_day
  after update of item_id on public.bento_items
  for each row
  when (new.item_id is distinct from old.item_id)
  execute function public.member_day_on_replace();

-- ─── 4. L'interrupteur ───────────────────────────────────────────────────

-- « Compter dans la fréquentation » (D10). Éteint : les jours s'effacent et ne
-- se relèvent plus. Rallumé : le compte repart d'aujourd'hui, sans son passé.
-- Rend faux si rien n'a changé : rallumer un compte déjà compté ne doit pas
-- lui ôter son passé.
create or replace function public.admin_set_member_counted(p_user uuid, p_counted boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_today   date := (now() at time zone 'Europe/Paris')::date;
  v_arrived date := public.member_arrived_on(p_user);
begin
  if v_arrived is null or p_counted is null then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  insert into public.member_presence (user_id, arrived_on, counted_since)
  values (p_user, v_arrived, v_arrived)
  on conflict (user_id) do nothing;

  update public.member_presence p
  set counted = p_counted, counted_since = v_today
  where p.user_id = p_user and p.counted is distinct from p_counted;
  if not found then
    return false;
  end if;

  if not p_counted then
    delete from public.member_days d where d.user_id = p_user;
  end if;
  return true;
end;
$$;

-- ─── 5. Ce que lit le back-office ────────────────────────────────────────

-- Toute la page « Fréquentation », en totaux : ni pseudo ni identifiant n'en
-- sort (D16). Un jsonb, hors du plafond de mille lignes de PostgREST.
--
-- `p_from` est ramené au lundi ; sans lui, depuis le premier jour relevé. Les
-- retours, eux, couvrent toujours tous les mois.
create or replace function public.admin_frequentation(p_from date default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    select (now() at time zone 'Europe/Paris')::date as today
  ),
  span as (
    select t.today,
           date_trunc('week',
             coalesce(p_from, (select min(d.day) from public.member_days d), t.today)::timestamp
           )::date as since
    from t
  ),
  visits as (
    select d.user_id, d.day, d.acted,
           date_trunc('week', d.day::timestamp)::date as week,
           date_trunc('week', p.arrived_on::timestamp)::date as arrived_week
    from public.member_days d
    join public.member_presence p on p.user_id = d.user_id and p.counted
    where d.day >= (select span.since from span)
  ),
  days as (
    select v.day, count(*) as came, count(*) filter (where v.acted) as acted
    from visits v
    group by v.day
  ),
  weeks as (
    select v.week,
           count(distinct v.user_id) as members,
           count(distinct v.user_id) filter (where v.acted) as members_acted,
           count(distinct v.user_id) filter (where v.arrived_week = v.week) as newcomers,
           count(*) as visits,
           count(*) filter (where not v.acted) as visits_idle
    from visits v
    group by v.week
  ),
  -- Un compte éteint puis rallumé a perdu ses premiers jours : le compter
  -- « pas revenu » serait faux. Il sort des retours.
  arrivals as (
    select p.user_id, p.arrived_on,
           date_trunc('month', p.arrived_on::timestamp)::date as month
    from public.member_presence p
    where p.counted and p.counted_since <= p.arrived_on
  ),
  -- Un délai n'est passé qu'une fois son dernier jour fini (D13).
  returns as (
    select a.month,
           a.arrived_on + 1  < t.today as d1_due,
           a.arrived_on + 13 < t.today as w1_due,
           a.arrived_on + 59 < t.today as m2_due,
           exists (select 1 from public.member_days d
                   where d.user_id = a.user_id and d.day = a.arrived_on + 1) as d1,
           exists (select 1 from public.member_days d
                   where d.user_id = a.user_id
                     and d.day between a.arrived_on + 7 and a.arrived_on + 13) as w1,
           exists (select 1 from public.member_days d
                   where d.user_id = a.user_id
                     and d.day between a.arrived_on + 30 and a.arrived_on + 59) as m2
    from arrivals a
    cross join t
  ),
  months as (
    select r.month,
           count(*) as arrived,
           count(*) filter (where r.d1_due) as d1_of,
           count(*) filter (where r.d1_due and r.d1) as d1_back,
           count(*) filter (where r.w1_due) as w1_of,
           count(*) filter (where r.w1_due and r.w1) as w1_back,
           count(*) filter (where r.m2_due) as m2_of,
           count(*) filter (where r.m2_due and r.m2) as m2_back
    from returns r
    group by r.month
  ),
  -- Au bout de combien de jours le premier retour, depuis l'ouverture de l'app.
  first_returns as (
    select a.arrived_on + 6 >= t.today as recent,
           (select min(d.day) from public.member_days d
            where d.user_id = a.user_id and d.day > a.arrived_on) - a.arrived_on as after
    from arrivals a
    cross join t
  ),
  firsts as (
    select count(*) as members,
           count(*) filter (where f.after = 1) as d1,
           count(*) filter (where f.after between 2 and 6) as d2_6,
           count(*) filter (where f.after between 7 and 13) as d7_13,
           count(*) filter (where f.after between 14 and 29) as d14_29,
           count(*) filter (where f.after >= 30) as d30,
           count(*) filter (where f.after is null) as none,
           -- Inscrits depuis moins d'une semaine : leur silence ne dit encore rien.
           count(*) filter (where f.after is null and f.recent) as none_recent
    from first_returns f
  )
  select jsonb_build_object(
    'today', span.today,
    'since', span.since,
    'started_on', s.started_on,
    'swept_at', s.swept_at,
    'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from days d), '[]'::jsonb),
    'weeks', coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weeks w), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(to_jsonb(m) order by m.month desc) from months m), '[]'::jsonb),
    'firsts', (select to_jsonb(f) from firsts f)
  )
  from span
  cross join public.member_days_state s;
$$;

-- Les jours d'affilée (D15) : un nombre et un record, jamais la liste des
-- dates. Une suite est en cours si elle finit aujourd'hui ou hier : la journée
-- n'est pas finie.
create or replace function public.admin_member_streaks(p_users uuid[])
returns table (
  user_id uuid,
  counted boolean,
  last_day date,
  current_days integer,
  best_days integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with numbered as (
    -- Deux jours qui se suivent donnent la même date une fois leur rang ôté.
    select d.user_id, d.day,
           d.day - (row_number() over (partition by d.user_id order by d.day))::int as run
    from public.member_days d
    where d.user_id = any (p_users)
  ),
  runs as (
    select n.user_id, max(n.day) as ended_on, count(*)::int as length
    from numbered n
    group by n.user_id, n.run
  )
  select p.user_id,
         p.counted,
         max(r.ended_on),
         coalesce(max(r.length) filter (
           where r.ended_on >= (now() at time zone 'Europe/Paris')::date - 1), 0),
         coalesce(max(r.length), 0)
  from public.member_presence p
  left join runs r on r.user_id = p.user_id and p.counted
  where p.user_id = any (p_users)
  group by p.user_id, p.counted;
$$;

-- ─── 6. Le récap Discord ─────────────────────────────────────────────────

-- D12 de `docs/RECAP-DISCORD.md` : hier, de minuit à minuit, et non les 24 h
-- du reste du récap : la table ne connaît que des jours. `fresh` : le relevé a
-- passé depuis minuit, donc la journée d'hier est complète.
create or replace function public.daily_recap_member_counts(p_at timestamptz default now())
returns table (fresh boolean, came bigint, idle bigint)
language sql
stable
set search_path = ''
as $$
  with y as (
    select (p_at at time zone 'Europe/Paris')::date as today
  )
  select coalesce(
           (select s.swept_at >= y.today::timestamp at time zone 'Europe/Paris'
            from public.member_days_state s), false),
         count(d.user_id),
         count(d.user_id) filter (where not d.acted)
  from y
  left join (
    public.member_days d
    join public.member_presence p on p.user_id = d.user_id and p.counted
  ) on d.day = y.today - 1
  group by y.today;
$$;

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus les membres venus.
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
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
  select * into v_codes from public.daily_recap_code_counts(p_at);
  select * into v_trades from public.daily_recap_trade_counts(p_at);
  select * into v_members from public.daily_recap_member_counts(p_at);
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

-- Reprise de 20261214100000_echanges.sql (chantier 47), plus la ligne des
-- membres venus, avant « Sur les dernières 24 h » puisqu'elle parle d'hier.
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

-- ─── 7. Les droits ───────────────────────────────────────────────────────

revoke all on function public.member_arrived_on(uuid) from public, anon, authenticated;
revoke all on function public.member_days_sweep(date) from public, anon, authenticated;
revoke all on function public.member_day_on_replace() from public, anon, authenticated;
revoke all on function public.admin_set_member_counted(uuid, boolean) from public, anon, authenticated;
revoke all on function public.admin_frequentation(date) from public, anon, authenticated;
revoke all on function public.admin_member_streaks(uuid[]) from public, anon, authenticated;
revoke all on function public.daily_recap_member_counts(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_figures(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_text(timestamptz, jsonb) from public, anon, authenticated;

grant execute on function public.admin_set_member_counted(uuid, boolean) to service_role;
grant execute on function public.admin_frequentation(date) to service_role;
grant execute on function public.admin_member_streaks(uuid[]) to service_role;

comment on function public.member_days_sweep(date) is
  'Relève les jours de visite des membres. Toutes les heures par pg_cron ; '
  'rejouable, avec un premier jour pour remonter plus loin.';
comment on function public.admin_frequentation(date) is
  'Les totaux de la page « Fréquentation » du back-office, sans aucun nom.';
comment on function public.admin_member_streaks(uuid[]) is
  'Jours de visite d''affilée, en cours et record, des comptes demandés.';
comment on function public.admin_set_member_counted(uuid, boolean) is
  'Compte ou non un membre dans la fréquentation. Éteindre efface ses jours.';

-- ─── 8. Toutes les heures ────────────────────────────────────────────────

-- À la minute 7 : le passage de 7 h 07 a fini la veille avant le récap de 8 h.
-- `cron.schedule` remplace un travail du même nom.
select cron.schedule('member-days', '7 * * * *', 'select public.member_days_sweep()');

-- ─── 9. Le passé ─────────────────────────────────────────────────────────

-- Depuis l'ouverture de l'app (D8). Résultat attendu : le nombre de jours
-- repris. Rejouer la migration rend 0.
select public.member_days_sweep('2026-05-11');
