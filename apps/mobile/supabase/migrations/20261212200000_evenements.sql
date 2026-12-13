-- ─────────────────────────────────────────────────────────────────────────
-- Les événements
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 46, lot 1. Cf. `docs/UX-46-EVENEMENTS.md`, §3.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les codes
-- et leur saison (`20261211100000_codes.sql`, `20261211200000_codes_saison.sql`).
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'événement d'une série : le salon, ses jours, son écran (§3.1) ;
--   2. le jour et le tirage de chaque légendaire, la part des cartes, et qui
--      l'a déjà reçue (§3.2, D32, D33) ;
--   3. les lots de cartes, leur numéro sur le code et sur l'exemplaire
--      (§3.6) ;
--   4. le jeton du QR tournant, calculé, jamais écrit (§3.3) ;
--   5. l'usage d'un jeton, et les refus du stand (§3.4) ;
--   6. les codes du 45, qui reconnaissent le jeton et posent le numéro d'une
--      carte ;
--   7. ce que lit l'écran du stand (§3.5) ;
--   8. le catalogue et la collection d'un compte, avec le salon et le numéro
--      (§3.7) ;
--   9. les gestes du back-office (§6).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0 ne lit rien de ceci. `collection_catalogue` et
-- `account_collection_of` sont supprimées puis recréées, leur retour gagnant
-- des colonnes : seules la 2.5 et le site (48) les lisent, par leur nom.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : quatre tables vides, deux colonnes vides.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-events.sql`.

-- ─── 1. L'événement d'une série (§3.1) ───────────────────────────────────

create table if not exists public.vignette_events (
  series_id uuid primary key references public.vignette_series (id) on delete cascade,
  -- L'événement de l'agenda, dans la base du site (`landing_events.id`) :
  -- pour mémoire, les deux bases sont séparées. Son nom, son lieu et son
  -- stand sont recopiés ici.
  agenda_id uuid,
  -- 18 signes : la largeur du verso d'une carte (e05).
  name text not null check (name = btrim(name) and char_length(name) between 1 and 18),
  place text not null check (place = btrim(place) and char_length(place) between 1 and 60),
  stand text check (stand is null or (stand = btrim(stand) and char_length(stand) between 1 and 60)),
  starts_on date not null,
  ends_on date not null,
  logo_url text check (logo_url is null or logo_url ~ '^https?://'),
  stand_state text not null default 'off' check (stand_state in ('off', 'live', 'paused', 'stopped')),
  -- Le lien de l'écran, et ce qui signe les jetons : en clair, parce que le
  -- back-office rouvre l'écran et que la base recalcule la signature. Aucun
  -- droit client ; révoquer le lien change les trois.
  stand_key text not null unique check (stand_key ~ '^[A-Za-z0-9]{32}$'),
  stand_code text not null unique check (stand_code ~ '^[A-HJ-NP-Z2-9]{2}$'),
  stand_secret bytea not null check (octet_length(stand_secret) = 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vignette_events_dates check (ends_on >= starts_on and ends_on < starts_on + 9)
);

alter table public.vignette_events enable row level security;
revoke all on table public.vignette_events from anon, authenticated;

create or replace function public.vignette_events_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.vignette_series s where s.id = new.series_id and s.kind = 'event') then
    raise exception 'vignette_events : la série n''est pas une série d''événement'
      using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if exists (
      select 1 from public.vignette_event_days d
      where d.series_id = new.series_id and d.day not between new.starts_on and new.ends_on
    ) then
      raise exception 'vignette_events : une légendaire a son jour hors de ces dates'
        using errcode = '22023';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_events_guard on public.vignette_events;
create trigger vignette_events_guard
  before insert or update on public.vignette_events
  for each row
  execute function public.vignette_events_guard();

-- Une série qui a son événement reste une série d'événement.
create or replace function public.vignette_series_event_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind <> 'event' and old.kind = 'event'
     and exists (select 1 from public.vignette_events e where e.series_id = new.id) then
    raise exception 'vignette_series : une série qui a son salon reste une série d''événement'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_series_event_guard on public.vignette_series;
create trigger vignette_series_event_guard
  before update of kind on public.vignette_series
  for each row
  execute function public.vignette_series_event_guard();

-- ─── 2. Le jour et le tirage d'une légendaire (§3.2) ─────────────────────
--
-- Les numéros de 1 à `total - cards` au QR, dans l'ordre d'arrivée ; les
-- derniers aux cartes (D33). Une légendaire par jour et par salon (D32).

create table if not exists public.vignette_event_days (
  vignette_id uuid primary key references public.vignettes (id) on delete cascade,
  series_id uuid not null references public.vignette_events (series_id) on delete cascade,
  day date not null,
  total integer not null check (total between 1 and 9999),
  cards integer not null default 0 check (cards >= 0),
  qr_given integer not null default 0 check (qr_given >= 0),
  constraint vignette_event_days_one_per_day unique (series_id, day) deferrable initially deferred,
  constraint vignette_event_days_stock check (cards + qr_given <= total)
);

alter table public.vignette_event_days enable row level security;
revoke all on table public.vignette_event_days from anon, authenticated;

-- Un numéro n'existe qu'une fois, même retiré (D33, E7).
create unique index if not exists vignette_copies_serial_once
  on public.vignette_copies (vignette_id, serial)
  where serial is not null;

-- Qui a reçu quelle légendaire, une fois pour toutes : une vignette retirée
-- ou échangée plus tard ne rouvre pas le droit (D32). Le compte est celui
-- d'`auth.users`, comme un code mis de côté.
create table if not exists public.vignette_event_receipts (
  vignette_id uuid not null references public.vignettes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  received_at timestamptz not null default now(),
  primary key (vignette_id, user_id)
);
create index if not exists vignette_event_receipts_user_idx
  on public.vignette_event_receipts (user_id);

alter table public.vignette_event_receipts enable row level security;
revoke all on table public.vignette_event_receipts from anon, authenticated;

-- ─── 3. Les lots de cartes (§3.6) ────────────────────────────────────────

create table if not exists public.vignette_card_lots (
  id uuid primary key default gen_random_uuid(),
  -- Un lot par légendaire : ses numéros sont imprimés, un second les
  -- répéterait (E6).
  vignette_id uuid not null unique references public.vignettes (id) on delete restrict,
  first_serial integer not null check (first_serial >= 1),
  last_serial integer not null,
  created_at timestamptz not null default now(),
  created_by text not null
    check (created_by = btrim(created_by) and char_length(created_by) between 1 and 200),
  cut_at timestamptz,
  cut_reason text
    check (cut_reason is null or (cut_reason = btrim(cut_reason) and char_length(cut_reason) between 1 and 200)),
  constraint vignette_card_lots_range check (last_serial >= first_serial),
  constraint vignette_card_lots_cut_shape check ((cut_at is null) = (cut_reason is null))
);

alter table public.vignette_card_lots enable row level security;
revoke all on table public.vignette_card_lots from anon, authenticated;

alter table public.vignette_codes
  add column if not exists lot_id uuid references public.vignette_card_lots (id) on delete restrict,
  add column if not exists serial integer;

alter table public.vignette_codes drop constraint if exists vignette_codes_serial_shape;
alter table public.vignette_codes add constraint vignette_codes_serial_shape check (
  (serial is null) = (lot_id is null) and (serial is null or (serial >= 1 and kind = 'card'))
);
create unique index if not exists vignette_codes_lot_serial
  on public.vignette_codes (lot_id, serial)
  where lot_id is not null;

-- Le garde-fou du 45, où une légendaire se donne à présent par une carte,
-- avec son numéro, et où une carte garde son lot et son numéro.
create or replace function public.vignette_codes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_rarity text;
begin
  if tg_op = 'UPDATE'
     and (new.kind, new.created_at, new.created_by) is distinct from (old.kind, old.created_at, old.created_by) then
    raise exception 'vignette_codes : la sorte et l''auteur d''un code ne changent pas'
      using errcode = '22023';
  end if;

  if tg_op = 'INSERT' or new.vignette_id is distinct from old.vignette_id then
    select s.kind, v.rarity into v_kind, v_rarity
    from public.vignettes v
    join public.vignette_series s on s.id = v.series_id
    where v.id = new.vignette_id;
    if new.kind = 'episode' and v_kind is distinct from 'episode' then
      raise exception 'vignette_codes : un code d''épisode donne une vignette d''une série d''épisode'
        using errcode = '22023';
    end if;
    if new.kind = 'card' and (v_kind is null or v_kind = 'edition') then
      raise exception 'vignette_codes : une carte ne donne pas la vignette d''une édition'
        using errcode = '22023';
    end if;
    if v_rarity = 'legendary' and new.serial is null then
      raise exception 'vignette_codes : une légendaire porte son numéro'
        using errcode = '22023';
    end if;
  end if;

  if tg_op = 'UPDATE' and (new.lot_id, new.serial) is distinct from (old.lot_id, old.serial) then
    raise exception 'vignette_codes : une carte garde son lot et son numéro'
      using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    if old.opens_at <= now()
       and (new.code_hash, new.word, new.vignette_id, new.episode_id, new.episode_season,
            new.episode_number, new.episode_title, new.opens_at)
           is distinct from
           (old.code_hash, old.word, old.vignette_id, old.episode_id, old.episode_season,
            old.episode_number, old.episode_title, old.opens_at) then
      raise exception 'vignette_codes : un code ouvert garde son mot, sa vignette, son épisode et son ouverture'
        using errcode = '22023';
    end if;
    if old.ends_at is not null and old.ends_at <= now()
       and new.ends_at is distinct from old.ends_at then
      raise exception 'vignette_codes : un code fini ne change plus de fenêtre'
        using errcode = '22023';
    end if;
    if old.cut_at is not null
       and (new.cut_at, new.cut_reason) is distinct from (old.cut_at, old.cut_reason) then
      raise exception 'vignette_codes : un code coupé le reste'
        using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

-- Le tirage se fige au premier exemplaire donné ou au premier lot (E6), et
-- une légendaire de salon le reste.
create or replace function public.vignette_event_days_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_event public.vignette_events;
begin
  select * into v_event from public.vignette_events e where e.series_id = new.series_id;
  if not exists (
    select 1 from public.vignettes v
    where v.id = new.vignette_id and v.series_id = new.series_id and v.rarity = 'legendary'
  ) then
    raise exception 'vignette_event_days : il faut une légendaire de cette série'
      using errcode = '22023';
  end if;
  if new.day not between v_event.starts_on and v_event.ends_on then
    raise exception 'vignette_event_days : ce jour n''est pas un jour du salon'
      using errcode = '22023';
  end if;
  if tg_op = 'UPDATE'
     and (new.day, new.total, new.cards) is distinct from (old.day, old.total, old.cards)
     and (old.qr_given > 0
          or exists (select 1 from public.vignette_card_lots l where l.vignette_id = old.vignette_id)) then
    raise exception 'vignette_event_days : le tirage est figé, des numéros sont déjà partis'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_event_days_guard on public.vignette_event_days;
create trigger vignette_event_days_guard
  before insert or update on public.vignette_event_days
  for each row
  execute function public.vignette_event_days_guard();

create or replace function public.vignettes_event_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rarity <> 'legendary' and old.rarity = 'legendary'
     and exists (select 1 from public.vignette_event_days d where d.vignette_id = new.id) then
    raise exception 'vignettes : cette légendaire a son jour de salon'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignettes_event_guard on public.vignettes;
create trigger vignettes_event_guard
  before update of rarity on public.vignettes
  for each row
  execute function public.vignettes_event_guard();

-- ─── 4. Le jeton du QR tournant (§3.3) ───────────────────────────────────
--
-- 12 signes de l'alphabet des cartes : le stand (2), la tranche de 30 s
-- modulo 2¹⁵, soit 11 jours (3), et 35 bits de HMAC-SHA256 de la tranche
-- (7). Rien ne s'écrit à chaque tour.

create or replace function public.stand_signs(p_value bigint, p_length integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', ((p_value >> (5 * (p_length - i))) & 31)::integer + 1, 1),
    '' order by i)
  from generate_series(1, p_length) i;
$$;

create or replace function public.stand_window(p_at timestamptz)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select floor(extract(epoch from p_at) / 30)::bigint;
$$;

create or replace function public.stand_token(p_code text, p_secret bytea, p_window bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_code
      || public.stand_signs(p_window & 32767, 3)
      || public.stand_signs(
           ((get_byte(m, 0)::bigint << 27) | (get_byte(m, 1)::bigint << 19) | (get_byte(m, 2)::bigint << 11)
             | (get_byte(m, 3)::bigint << 3) | (get_byte(m, 4)::bigint >> 5)), 7)
  from (select extensions.hmac(convert_to(p_window::text, 'UTF8'), p_secret, 'sha256') as m) x;
$$;

-- Le salon et la tranche d'un jeton bien signé ; rien sinon. La tranche est
-- la plus récente qui finisse par ces trois signes.
create or replace function public.stand_token_read(p_token text)
returns table (series_id uuid, token_window bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with
  asked as (select upper(regexp_replace(coalesce(p_token, ''), '[^A-Za-z0-9]', '', 'g')) as token),
  guess as (
    select e.series_id, e.stand_code, e.stand_secret, a.token, w.n as token_window
    from asked a
    join public.vignette_events e on e.stand_code = left(a.token, 2)
    cross join lateral (
      select sum((position(substr(a.token, 2 + i, 1) in 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') - 1)::bigint
                 << (5 * (3 - i)))::bigint as tail
      from generate_series(1, 3) i
    ) t
    cross join lateral (select public.stand_window(now()) as now_window) c
    cross join lateral (select c.now_window - ((c.now_window - t.tail) & 32767) as n) w
    where a.token ~ '^[A-HJ-NP-Z2-9]{12}$'
  )
  select g.series_id, g.token_window
  from guess g
  where public.stand_token(g.stand_code, g.stand_secret, g.token_window) = g.token;
$$;

-- ─── 5. L'usage d'un jeton (§3.4) ────────────────────────────────────────

-- Ce que rend un refus « déjà la tienne » : l'exemplaire du compte et son
-- numéro, quand il l'a toujours ; `waiting` pour une carte mise de côté.
create or replace function public.event_owned_answer(
  p_uid uuid, p_vignette uuid, p_about jsonb, p_about_vignette jsonb
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'error', 'event_owned',
    'code', p_about || jsonb_build_object('serial', mine.serial, 'total', d.total),
    'vignette', p_about_vignette,
    'copy_id', mine.id,
    'waiting', mine.id is null and exists (
      select 1
      from public.vignette_code_claims c
      join public.vignette_codes k on k.id = c.code_id
      where c.user_id = p_uid and k.vignette_id = p_vignette and c.delivered_at is null
    )
  )
  from public.vignette_event_days d
  left join lateral (
    select c.id, c.serial
    from public.vignette_copies c
    where c.vignette_id = p_vignette and c.user_id = p_uid
      and c.revoked_at is null and c.serial is not null
    order by c.obtained_at
    limit 1
  ) mine on true
  where d.vignette_id = p_vignette;
$$;

-- L'ordre des refus : série pas sortie, salon fini, déjà reçue, QR changé,
-- plus rien, compte pas gardé (E4). Aucun n'est un raté : la signature dit
-- que le QR a bien été vu.
create or replace function public.stand_attempt(p_uid uuid, p_series uuid, p_window bigint, p_use boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_event public.vignette_events;
  v_day public.vignette_event_days;
  v_released boolean;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  -- Le jour de la tranche : un QR vu à 23 h 59 garde la vignette du jour.
  v_token_day date := (to_timestamp(p_window * 30) at time zone 'Europe/Paris')::date;
  v_about jsonb;
  v_vignette jsonb;
  v_copy uuid;
  v_standing record;
begin
  select * into v_event from public.vignette_events e where e.series_id = p_series;
  select s.status in ('published', 'retired') or (s.status = 'scheduled' and s.publish_at <= now())
    into v_released
  from public.vignette_series s
  where s.id = p_series;
  if not coalesce(v_released, false) then
    return jsonb_build_object('error', 'unknown');
  end if;

  v_about := jsonb_build_object('kind', 'event', 'event_name', v_event.name, 'series_id', p_series);
  if v_today > v_event.ends_on or v_event.stand_state = 'stopped' then
    return jsonb_build_object('error', 'event_over', 'code', v_about);
  end if;

  -- Verrouillé à l'usage : les numéros partent un par un, dans l'ordre.
  if p_use then
    select * into v_day from public.vignette_event_days d
    where d.series_id = p_series and d.day = v_token_day for update;
  else
    select * into v_day from public.vignette_event_days d
    where d.series_id = p_series and d.day = v_token_day;
  end if;
  if v_day.vignette_id is null then
    return jsonb_build_object('error', 'stand_stale', 'code', v_about);
  end if;

  select jsonb_build_object(
           'vignette_id', v.id,
           'series_id', s.id,
           'series_name', s.name,
           'series_kind', s.kind,
           'series_tint', s.tint,
           'series_size', (select count(*)::integer from public.vignettes x where x.series_id = s.id),
           'number', v.number::integer,
           'name', v.name,
           'rarity', v.rarity,
           'tint', v.tint,
           'provenance', v.provenance
         )
    into v_vignette
  from public.vignettes v
  join public.vignette_series s on s.id = v.series_id
  where v.id = v_day.vignette_id;

  if exists (select 1 from public.vignette_event_receipts r
             where r.vignette_id = v_day.vignette_id and r.user_id = p_uid) then
    return public.event_owned_answer(p_uid, v_day.vignette_id, v_about, v_vignette);
  end if;

  -- Sa tranche et la suivante (E3).
  if public.stand_window(now()) - p_window > 1 then
    return jsonb_build_object('error', 'stand_stale', 'code', v_about);
  end if;

  v_about := v_about || jsonb_build_object('serial', v_day.qr_given + 1, 'total', v_day.total);
  if v_day.qr_given >= v_day.total - v_day.cards then
    return jsonb_build_object('error', 'event_sold_out',
                              'code', v_about || jsonb_build_object('serial', null), 'vignette', v_vignette);
  end if;

  if not public.is_kept_member(p_uid) then
    return jsonb_build_object(
      'error', 'needs_account',
      'code', v_about || jsonb_build_object('serial', null),
      'vignette', v_vignette,
      'has_profile', exists (select 1 from public.users u where u.id = p_uid)
    );
  end if;

  if not p_use then
    return jsonb_build_object('code', v_about || jsonb_build_object('serial', null),
                              'vignette', v_vignette, 'kept', true, 'has_profile', true);
  end if;

  insert into public.vignette_event_receipts (vignette_id, user_id) values (v_day.vignette_id, p_uid);
  update public.vignette_event_days d set qr_given = d.qr_given + 1 where d.vignette_id = v_day.vignette_id;
  insert into public.vignette_copies (vignette_id, user_id, source, obtained_at, serial)
  values (v_day.vignette_id, p_uid, 'event', clock_timestamp(), v_day.qr_given + 1)
  returning id into v_copy;

  select * into v_standing from public.vignette_copy_standing(v_copy);
  return jsonb_build_object(
    'result', 'added',
    'code', v_about,
    'vignette', v_vignette,
    'copy_id', v_copy,
    'is_new', v_standing.is_new,
    'copies', v_standing.copies
  );
end;
$$;

-- ─── 6. Les codes du 45, avec le stand et les numéros ────────────────────

create or replace function public.vignette_code_attempt(p_uid uuid, p_code text, p_use boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hash bytea := public.guest_code_hash(p_code);
  v_code public.vignette_codes;
  v_claim public.vignette_code_claims;
  v_mine public.vignette_code_claims;
  v_released boolean;
  v_kept boolean;
  v_has_profile boolean;
  v_copy uuid;
  v_at timestamptz := now();
  v_about jsonb;
  v_vignette jsonb;
  v_standing record;
  v_stand record;
  v_total integer;
  v_event_name text;
begin
  if p_uid is null then
    raise exception 'vignette_code_needs_session' using errcode = '42501';
  end if;

  if not public.codes_open() then
    return jsonb_build_object('error', 'disabled');
  end if;

  if public.guest_claim_too_many(p_uid) then
    return jsonb_build_object('error', 'rate_limited', 'retry_at', public.code_attempts_retry_at(p_uid));
  end if;

  -- Le QR du stand d'abord (chantier 46, §3.3) : 12 signes signés par la
  -- base. Un mot de 12 lettres n'a pas la signature, et continue plus bas.
  select * into v_stand from public.stand_token_read(p_code);
  if v_stand.series_id is not null then
    return public.stand_attempt(p_uid, v_stand.series_id, v_stand.token_window, p_use);
  end if;

  -- Verrouillé à l'usage : deux usages d'une même carte, partis ensemble,
  -- n'en servent qu'un ; le second trouve la carte servie.
  if p_use then
    select * into v_code from public.vignette_codes k where k.code_hash = v_hash for update;
  else
    select * into v_code from public.vignette_codes k where k.code_hash = v_hash;
  end if;

  -- Inconnu, pas encore ouvert : la même réponse, et un raté (D12).
  -- Rien ne fuit avant l'épisode.
  if v_code.id is null or v_code.opens_at > now() then
    insert into public.guest_claim_attempts (user_id) values (p_uid);
    return jsonb_build_object('error', 'unknown');
  end if;

  -- Coupé : la même réponse, et un raté, sauf pour qui l'avait déjà utilisé
  -- ou mis de côté. Lui sait que le code existe, et sa vignette reste à lui
  -- (D18) : il lit « déjà utilisé » plus bas, sans raté.
  if v_code.cut_at is not null
     and not exists (select 1 from public.vignette_code_claims c
                     where c.code_id = v_code.id and c.user_id = p_uid) then
    insert into public.guest_claim_attempts (user_id) values (p_uid);
    return jsonb_build_object('error', 'unknown');
  end if;

  -- Un code ouvert dont la série n'est pas sortie ne donne rien : c'est un
  -- oubli de l'équipe, que le back-office signale. Il répond comme inconnu,
  -- sans compter de raté.
  select (s.status in ('published', 'retired') or (s.status = 'scheduled' and s.publish_at <= now())),
         jsonb_build_object(
           'vignette_id', v.id,
           'series_id', s.id,
           'series_name', s.name,
           'series_kind', s.kind,
           'series_tint', s.tint,
           'series_size', (select count(*)::integer from public.vignettes x where x.series_id = s.id),
           'number', v.number::integer,
           'name', v.name,
           'rarity', v.rarity,
           'tint', v.tint,
           'provenance', v.provenance
         )
    into v_released, v_vignette
  from public.vignettes v
  join public.vignette_series s on s.id = v.series_id
  where v.id = v_code.vignette_id;
  if not coalesce(v_released, false) then
    return jsonb_build_object('error', 'unknown');
  end if;

  -- Le numéro d'une carte de salon, et son tirage (chantier 46).
  select d.total, e.name into v_total, v_event_name
  from public.vignette_event_days d
  join public.vignette_events e on e.series_id = d.series_id
  where d.vignette_id = v_code.vignette_id;

  v_about := jsonb_build_object(
    'kind', v_code.kind,
    'serial', v_code.serial,
    'total', case when v_code.serial is null then null else v_total end,
    'event_name', case when v_code.serial is null then null else v_event_name end,
    'episode_season', v_code.episode_season,
    'episode_number', v_code.episode_number,
    'episode_title', v_code.episode_title,
    'opens_at', v_code.opens_at,
    'ends_at', v_code.ends_at
  );

  -- Déjà utilisé par ce compte, remis ou mis de côté : ne compte pas.
  select * into v_mine
  from public.vignette_code_claims c
  where c.code_id = v_code.id and c.user_id = p_uid;
  if v_mine.id is not null then
    return jsonb_build_object(
      'error', 'already_yours',
      'code', v_about,
      'vignette', v_vignette,
      'waiting', v_mine.delivered_at is null
    );
  end if;

  if v_code.ends_at is not null and v_code.ends_at <= now() then
    return jsonb_build_object('error', 'expired', 'code', v_about, 'vignette', v_vignette);
  end if;

  if v_code.kind = 'card'
     and exists (select 1 from public.vignette_code_claims c where c.code_id = v_code.id) then
    return jsonb_build_object('error', 'card_used');
  end if;

  -- Une légendaire de salon, une seule fois par compte, par le QR ou par une
  -- carte (D32) : la carte reste bonne, pour quelqu'un d'autre.
  if v_code.serial is not null
     and exists (select 1 from public.vignette_event_receipts r
                 where r.vignette_id = v_code.vignette_id and r.user_id = p_uid) then
    return public.event_owned_answer(p_uid, v_code.vignette_id, v_about, v_vignette);
  end if;

  v_kept := public.is_kept_member(p_uid);
  v_has_profile := exists (select 1 from public.users u where u.id = p_uid);

  if not p_use then
    return jsonb_build_object(
      'code', v_about,
      'vignette', v_vignette,
      'kept', v_kept,
      'has_profile', v_has_profile
    );
  end if;

  insert into public.vignette_code_claims (code_id, code_kind, user_id, claimed_at)
  values (v_code.id, v_code.kind, p_uid, v_at)
  on conflict do nothing
  returning * into v_claim;
  if v_claim.id is null then
    if exists (select 1 from public.vignette_code_claims c where c.code_id = v_code.id and c.user_id = p_uid) then
      return jsonb_build_object('error', 'already_yours', 'code', v_about, 'vignette', v_vignette,
                                'waiting', not v_kept);
    end if;
    return jsonb_build_object('error', 'card_used');
  end if;

  -- Deux cartes de la même légendaire, parties ensemble : la seconde attend
  -- la première sur cette clé, et reste bonne.
  if v_code.serial is not null then
    insert into public.vignette_event_receipts (vignette_id, user_id)
    values (v_code.vignette_id, p_uid)
    on conflict do nothing;
    if not found then
      delete from public.vignette_code_claims c where c.id = v_claim.id;
      return public.event_owned_answer(p_uid, v_code.vignette_id, v_about, v_vignette);
    end if;
  end if;

  -- Un compte pas encore gardé : le code est mis de côté (D3).
  if not v_kept then
    return jsonb_build_object(
      'result', 'set_aside',
      'code', v_about,
      'vignette', v_vignette,
      'has_profile', v_has_profile
    );
  end if;

  -- Un compte gardé : l'exemplaire tout de suite, un double si la vignette
  -- est déjà dans l'album (D23). Daté de l'instant exact, comme une capsule.
  insert into public.vignette_copies (vignette_id, user_id, source, obtained_at, serial)
  values (v_code.vignette_id, p_uid, 'code', clock_timestamp(), v_code.serial)
  returning id into v_copy;

  update public.vignette_code_claims c
  set copy_id = v_copy, delivered_at = v_at
  where c.id = v_claim.id;

  select * into v_standing from public.vignette_copy_standing(v_copy);
  return jsonb_build_object(
    'result', 'added',
    'code', v_about,
    'vignette', v_vignette,
    'copy_id', v_copy,
    'is_new', v_standing.is_new,
    'copies', v_standing.copies
  );
end;
$$;

-- Le lien ouvert par l'appareil photo (E8) : un QR du stand sert tout de
-- suite, il y a la queue derrière ; tout le reste s'annonce d'abord.
create or replace function public.open_vignette_link(p_code text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select public.vignette_code_attempt(
    (select auth.uid()), p_code,
    exists (select 1 from public.stand_token_read(p_code)));
$$;

-- La remise d'une carte mise de côté pose son numéro.
create or replace function public.my_code_claims()
returns table (
  claim_id uuid,
  code_kind text,
  episode_season integer,
  episode_number integer,
  episode_title text,
  vignette_id uuid,
  copy_id uuid,
  delivered_at timestamptz,
  is_new boolean,
  copies integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_claim record;
  v_copy uuid;
  v_at timestamptz;
  v_done uuid[] := '{}';
begin
  if v_uid is null or not public.collection_open() or not public.is_kept_member(v_uid) then
    return;
  end if;

  -- Verrouillés : deux lectures parties ensemble ne remettent qu'une fois.
  for v_claim in
    select c.id, k.vignette_id, k.serial
    from public.vignette_code_claims c
    join public.vignette_codes k on k.id = c.code_id
    join public.vignettes v on v.id = k.vignette_id
    join public.vignette_series s on s.id = v.series_id
    where c.user_id = v_uid
      and c.delivered_at is null
      and (s.status in ('published', 'retired') or (s.status = 'scheduled' and s.publish_at <= now()))
    order by c.claimed_at, c.id
    for update of c
  loop
    v_at := clock_timestamp();
    insert into public.vignette_copies (vignette_id, user_id, source, obtained_at, serial)
    values (v_claim.vignette_id, v_uid, 'code', v_at, v_claim.serial)
    returning id into v_copy;
    update public.vignette_code_claims c
    set copy_id = v_copy, delivered_at = v_at
    where c.id = v_claim.id;
    v_done := v_done || v_claim.id;
  end loop;

  return query
  select c.id, c.code_kind, k.episode_season, k.episode_number, k.episode_title, k.vignette_id,
         c.copy_id, c.delivered_at, st.is_new, st.copies
  from public.vignette_code_claims c
  join public.vignette_codes k on k.id = c.code_id
  cross join lateral public.vignette_copy_standing(c.copy_id) st
  where c.id = any (v_done)
  order by c.delivered_at, c.id;
end;
$$;

-- ─── 7. L'écran du stand (§3.5) ──────────────────────────────────────────
--
-- Lue par le site au rôle anonyme : sans la bonne clé, rien. Le jeton n'en
-- sort que quand l'écran est allumé et qu'il reste un numéro.

create or replace function public.stand_screen(p_key text)
returns table (
  state text,
  event_name text,
  logo_url text,
  vignette_name text,
  popy text,
  total integer,
  remaining integer,
  last_day boolean,
  token text,
  token_seconds_left numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with
  e as (
    select e.*, (now() at time zone 'Europe/Paris')::date as today,
           public.collection_open() and public.codes_open()
             and (s.status = 'published' or (s.status = 'scheduled' and s.publish_at <= now())) as open
    from public.vignette_events e
    join public.vignette_series s on s.id = e.series_id
    where e.stand_key = p_key
  ),
  f as (
    select e.*, d.vignette_id, d.total, d.total - d.cards - d.qr_given as remaining,
           v.name as vignette_name, v.popy,
           case
             when e.stand_state = 'stopped' or e.today > e.ends_on then 'over'
             when e.stand_state = 'off' or e.today < e.starts_on then 'soon'
             when e.stand_state = 'paused' or not e.open or d.vignette_id is null then 'paused'
             when d.qr_given >= d.total - d.cards then 'sold_out'
             else 'live'
           end as screen
    from e
    left join public.vignette_event_days d on d.series_id = e.series_id and d.day = e.today
    left join public.vignettes v on v.id = d.vignette_id
  )
  select f.screen, f.name, f.logo_url, f.vignette_name, f.popy, f.total, f.remaining,
         f.today >= f.ends_on,
         case when f.screen = 'live'
              then public.stand_token(f.stand_code, f.stand_secret, public.stand_window(now())) end,
         case when f.screen = 'live'
              then round(30 - (extract(epoch from now()) - public.stand_window(now()) * 30)::numeric, 3) end
  from f;
$$;

-- ─── 8. Le catalogue et la collection d'un compte (§3.7) ─────────────────

drop function if exists public.collection_catalogue(uuid);
create function public.collection_catalogue(p_owner uuid default null)
returns table (
  series_id uuid,
  series_name text,
  series_intro text,
  series_kind text,
  series_position integer,
  series_retired boolean,
  series_cover_url text,
  series_tint text,
  series_size integer,
  vignette_id uuid,
  number integer,
  name text,
  content text,
  popy text,
  image_url text,
  quote_text text,
  quote_episode text,
  quote_date date,
  tint text,
  rarity text,
  provenance text,
  back_text text,
  series_in_capsules boolean,
  edition_id smallint,
  edition_released_at timestamptz,
  vignette_hidden boolean,
  code_episode_season integer,
  code_episode_number integer,
  code_opens_at timestamptz,
  code_ends_at timestamptz,
  event_name text,
  event_place text,
  event_stand text,
  event_starts_on date,
  event_ends_on date,
  event_logo_url text,
  event_day date,
  event_total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with
  viewer as (select coalesce(p_owner, (select auth.uid())) as id),
  shown as (
    select s.id, s.name, s.intro, s.kind, s.position, false as retired, s.cover_url, s.tint, s.in_capsules
    from public.vignette_series s
    where s.status = 'published' or (s.status = 'scheduled' and s.publish_at <= now())
    union all
    select s.id, s.name, s.intro, s.kind, s.position, true, s.cover_url, s.tint, s.in_capsules
    from public.vignette_series s
    where s.status = 'retired'
      and exists (
        select 1
        from public.vignette_copies c
        join public.vignettes v on v.id = c.vignette_id
        cross join viewer w
        where v.series_id = s.id and c.user_id = w.id and c.revoked_at is null
      )
  ),
  cases as (
    select v.*, e.released_at as edition_released_at,
           k.episode_season as code_episode_season,
           k.episode_number as code_episode_number,
           k.opens_at as code_opens_at,
           k.ends_at as code_ends_at,
           ((v.edition_id is not null
              and (e.released_at is null or e.released_at > now()))
            or (sk.kind = 'episode'
              and not exists (
                select 1 from public.vignette_codes o
                where o.vignette_id = v.id
                  and o.opens_at <= now()
                  and (o.cut_at is null or o.cut_at > o.opens_at)
              ))) as hidden
    from public.vignettes v
    join public.vignette_series sk on sk.id = v.series_id
    left join public.editions e on e.id = v.edition_id
    left join lateral (
      select o.episode_season, o.episode_number, o.opens_at,
             case when o.cut_at is null then o.ends_at else least(o.ends_at, o.cut_at) end as ends_at
      from public.vignette_codes o
      where o.vignette_id = v.id
        and o.kind = 'episode'
        and (o.cut_at is null or o.cut_at > o.opens_at)
      order by (o.cut_at is null) desc, o.opens_at desc, o.created_at desc
      limit 1
    ) k on true
  )
  select s.id, s.name, s.intro, s.kind, s.position, s.retired, s.cover_url, s.tint,
         (count(*) over (partition by s.id))::integer,
         v.id, v.number::integer,
         case when v.hidden then null else v.name end,
         case when v.hidden then null else v.content end,
         case when v.hidden then null else v.popy end,
         case when v.hidden then null else v.image_url end,
         case when v.hidden then null else v.quote_text end,
         case when v.hidden then null else v.quote_episode end,
         case when v.hidden then null else v.quote_date end,
         v.tint, v.rarity,
         case when v.hidden then null else v.provenance end,
         case when v.hidden then null else v.back_text end,
         s.in_capsules, v.edition_id, v.edition_released_at, v.hidden,
         v.code_episode_season, v.code_episode_number, v.code_opens_at, v.code_ends_at,
         ev.name, ev.place, ev.stand, ev.starts_on, ev.ends_on, ev.logo_url, d.day, d.total
  from shown s
  join cases v on v.series_id = s.id
  left join public.vignette_events ev on ev.series_id = s.id
  left join public.vignette_event_days d on d.vignette_id = v.id
  where public.collection_open()
  order by s.position, s.name, s.id, v.number;
$$;

drop function if exists public.account_collection_of(uuid);
create function public.account_collection_of(p_user uuid)
returns table (vignette_id uuid, copies integer, first_obtained_at timestamptz, serial integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.vignette_id, count(*)::integer, min(c.obtained_at), min(c.serial)
  from public.vignette_copies c
  where c.user_id = p_user
    and c.revoked_at is null
    and public.collection_open()
    and public.is_kept_member(p_user)
  group by c.vignette_id
  order by c.vignette_id;
$$;

-- ─── 9. Les gestes du back-office (§6) ───────────────────────────────────
--
-- En service-role, côté serveur ; le journal est celui du back-office.

create or replace function public.stand_new_key()
returns text
language sql
volatile
set search_path = ''
as $$
  select encode(extensions.gen_random_bytes(16), 'hex');
$$;

-- Deux signes libres : 1 024 stands possibles.
create or replace function public.stand_new_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_code text;
begin
  for i in 1..200 loop
    v_code := public.stand_signs((get_byte(extensions.gen_random_bytes(2), 0) << 8
                                  | get_byte(extensions.gen_random_bytes(2), 1))::bigint & 1023, 2);
    if not exists (select 1 from public.vignette_events e where e.stand_code = v_code) then
      return v_code;
    end if;
  end loop;
  raise exception 'vignette_events : plus de signes libres pour un stand' using errcode = '54000';
end;
$$;

-- Créer ou changer l'événement d'une série. L'écran garde son état et son
-- lien. `p_days`, quand il est donné, est le tableau de tous les jours du
-- salon, `[{vignette_id, day, total, cards}]` : la fiche et les stocks
-- s'enregistrent ensemble, ou pas du tout. C'est ce qui permet de décaler un
-- salon entier, ou d'échanger deux jours : séparés, les garde-fous refusent.
drop function if exists public.admin_save_event(uuid, uuid, text, text, text, date, date, text);
create or replace function public.admin_save_event(
  p_series uuid, p_agenda uuid, p_name text, p_place text, p_stand text,
  p_starts_on date, p_ends_on date, p_logo_url text, p_days jsonb default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day record;
begin
  -- Un jour dont aucun numéro n'est parti n'a rien à garder : il se récrit.
  -- Un jour figé reste, et son garde-fou refuse qu'il change.
  if p_days is not null then
    delete from public.vignette_event_days d
    where d.series_id = p_series and d.qr_given = 0
      and not exists (select 1 from public.vignette_card_lots l where l.vignette_id = d.vignette_id);
  end if;

  update public.vignette_events e
  set agenda_id = p_agenda, name = btrim(p_name), place = btrim(p_place),
      stand = nullif(btrim(p_stand), ''), starts_on = p_starts_on, ends_on = p_ends_on,
      logo_url = nullif(btrim(p_logo_url), '')
  where e.series_id = p_series;
  if not found then
    insert into public.vignette_events (
      series_id, agenda_id, name, place, stand, starts_on, ends_on, logo_url,
      stand_key, stand_code, stand_secret
    )
    values (
      p_series, p_agenda, btrim(p_name), btrim(p_place), nullif(btrim(p_stand), ''), p_starts_on,
      p_ends_on, nullif(btrim(p_logo_url), ''),
      public.stand_new_key(), public.stand_new_code(), extensions.gen_random_bytes(32)
    );
  end if;

  for v_day in
    select * from jsonb_to_recordset(coalesce(p_days, '[]'::jsonb))
      as d (vignette_id uuid, day date, total integer, cards integer)
  loop
    if not exists (
      select 1 from public.vignettes v where v.id = v_day.vignette_id and v.series_id = p_series
    ) then
      raise exception 'vignette_event_days : il faut une légendaire de cette série'
        using errcode = '22023';
    end if;
    perform public.admin_set_event_day(v_day.vignette_id, v_day.day, v_day.total, v_day.cards);
  end loop;
end;
$$;

-- Le jour et le tirage d'une légendaire ; le garde-fou fige ce qui est parti.
create or replace function public.admin_set_event_day(
  p_vignette uuid, p_day date, p_total integer, p_cards integer
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_series uuid;
begin
  select v.series_id into v_series from public.vignettes v where v.id = p_vignette;
  if not exists (select 1 from public.vignette_events e where e.series_id = v_series) then
    raise exception 'vignette_event_days : la série n''a pas encore son salon'
      using errcode = '22023';
  end if;
  if p_cards > p_total then
    raise exception 'vignette_event_days : plus de cartes que d''exemplaires'
      using errcode = '22023';
  end if;
  insert into public.vignette_event_days as d (vignette_id, series_id, day, total, cards)
  values (p_vignette, v_series, p_day, p_total, p_cards)
  on conflict (vignette_id) do update
  set day = excluded.day, total = excluded.total, cards = excluded.cards;
end;
$$;

create or replace function public.admin_set_stand_state(p_series uuid, p_state text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_state = 'live' and not exists (
    select 1 from public.vignette_event_days d where d.series_id = p_series
  ) then
    raise exception 'vignette_events : aucune légendaire n''a son jour'
      using errcode = '22023';
  end if;
  update public.vignette_events e set stand_state = p_state where e.series_id = p_series;
  if not found then
    raise exception 'vignette_events : salon introuvable' using errcode = '22023';
  end if;
end;
$$;

-- Révoquer le lien : l'écran s'éteint, les jetons déjà vus ne valent plus.
create or replace function public.admin_rotate_stand(p_series uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.vignette_events e
  set stand_key = public.stand_new_key(), stand_code = public.stand_new_code(),
      stand_secret = extensions.gen_random_bytes(32)
  where e.series_id = p_series;
  if not found then
    raise exception 'vignette_events : salon introuvable' using errcode = '22023';
  end if;
end;
$$;

-- Le lot d'une légendaire : les codes arrivent en clair du back-office, qui
-- les a déjà rangés dans son bucket privé (E2) ; la base n'en garde que
-- l'empreinte. Le premier code porte le premier numéro des cartes. Ouvert
-- le jour de la vignette, sans fin (E5).
create or replace function public.admin_create_card_lot(p_vignette uuid, p_codes text[], p_admin text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day public.vignette_event_days;
  v_lot uuid;
begin
  select * into v_day from public.vignette_event_days d where d.vignette_id = p_vignette for update;
  if not found or v_day.cards = 0 then
    raise exception 'vignette_card_lots : cette vignette n''a pas de cartes prévues'
      using errcode = '22023';
  end if;
  if exists (select 1 from public.vignette_card_lots l where l.vignette_id = p_vignette) then
    raise exception 'vignette_card_lots : le lot existe déjà, réimprime-le'
      using errcode = '22023';
  end if;
  if cardinality(p_codes) is distinct from v_day.cards then
    raise exception 'vignette_card_lots : il faut % codes', v_day.cards
      using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_codes) c where c !~ '^[A-HJ-NP-Z2-9]{8}$') then
    raise exception 'vignette_card_lots : un code n''a pas la forme d''une carte'
      using errcode = '22023';
  end if;

  insert into public.vignette_card_lots (vignette_id, first_serial, last_serial, created_by)
  values (p_vignette, v_day.total - v_day.cards + 1, v_day.total, btrim(p_admin))
  returning id into v_lot;
  insert into public.vignette_codes (kind, code_hash, vignette_id, opens_at, created_by, lot_id, serial)
  select 'card', public.guest_code_hash(c.code), p_vignette,
         v_day.day::timestamp at time zone 'Europe/Paris', btrim(p_admin), v_lot,
         (v_day.total - v_day.cards + c.n)::integer
  from unnest(p_codes) with ordinality as c (code, n);
  return v_lot;
end;
$$;

-- Couper un lot : ses cartes pas encore utilisées. Les autres restent données.
create or replace function public.admin_cut_card_lot(p_lot uuid, p_reason text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cut integer;
begin
  update public.vignette_card_lots l
  set cut_at = now(), cut_reason = btrim(p_reason)
  where l.id = p_lot and l.cut_at is null;
  if not found then
    raise exception 'vignette_card_lots : lot introuvable ou déjà coupé'
      using errcode = '22023';
  end if;
  update public.vignette_codes k
  set cut_at = now(), cut_reason = btrim(p_reason)
  where k.lot_id = p_lot and k.cut_at is null
    and not exists (select 1 from public.vignette_code_claims c where c.code_id = k.id);
  get diagnostics v_cut = row_count;
  return v_cut;
end;
$$;

-- Le suivi : une ligne par légendaire d'un salon.
create or replace function public.admin_event_stats(p_series uuid)
returns table (
  vignette_id uuid, day date, total integer, cards integer, qr_given integer,
  lot_id uuid, lot_created_at timestamptz, lot_created_by text, lot_cut_at timestamptz,
  cards_used integer, cards_waiting integer, cards_cut integer, last_given_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.vignette_id, d.day, d.total, d.cards, d.qr_given,
         l.id, l.created_at, l.created_by, l.cut_at,
         coalesce(k.used, 0), coalesce(k.waiting, 0), coalesce(k.cut, 0),
         (select max(c.obtained_at) from public.vignette_copies c where c.vignette_id = d.vignette_id)
  from public.vignette_event_days d
  left join public.vignette_card_lots l on l.vignette_id = d.vignette_id
  left join lateral (
    select count(*) filter (where c.delivered_at is not null)::integer as used,
           count(*) filter (where c.id is not null and c.delivered_at is null)::integer as waiting,
           count(*) filter (where k.cut_at is not null and c.id is null)::integer as cut
    from public.vignette_codes k
    left join public.vignette_code_claims c on c.code_id = k.id
    where k.lot_id = l.id
  ) k on true
  where d.series_id = p_series
  order by d.day;
$$;

-- L'état de chaque carte d'un lot : libre, utilisée par qui et quand, mise de
-- côté, coupée. Le code n'en sort pas : la base ne l'a pas.
create or replace function public.admin_card_lot(p_lot uuid)
returns table (
  code_id uuid, serial integer, used_at timestamptz, delivered_at timestamptz,
  user_id uuid, pseudo text, cut_at timestamptz, cut_reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, k.serial, c.claimed_at, c.delivered_at, c.user_id, u.pseudo, k.cut_at, k.cut_reason
  from public.vignette_codes k
  left join public.vignette_code_claims c on c.code_id = k.id
  left join public.users u on u.id = c.user_id
  where k.lot_id = p_lot
  order by k.serial;
$$;

-- ─── Les droits ──────────────────────────────────────────────────────────

revoke all on function public.vignette_events_guard() from public, anon, authenticated;
revoke all on function public.vignette_series_event_guard() from public, anon, authenticated;
revoke all on function public.vignette_codes_guard() from public, anon, authenticated;
revoke all on function public.vignette_event_days_guard() from public, anon, authenticated;
revoke all on function public.vignettes_event_guard() from public, anon, authenticated;
revoke all on function public.stand_signs(bigint, integer) from public, anon, authenticated;
revoke all on function public.stand_window(timestamptz) from public, anon, authenticated;
revoke all on function public.stand_token(text, bytea, bigint) from public, anon, authenticated;
revoke all on function public.stand_token_read(text) from public, anon, authenticated;
revoke all on function public.event_owned_answer(uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.stand_attempt(uuid, uuid, bigint, boolean) from public, anon, authenticated;
revoke all on function public.vignette_code_attempt(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.stand_new_key() from public, anon, authenticated;
revoke all on function public.stand_new_code() from public, anon, authenticated;
revoke all on function public.open_vignette_link(text) from public, anon, authenticated;
revoke all on function public.my_code_claims() from public, anon, authenticated;
revoke all on function public.stand_screen(text) from public, anon, authenticated;
revoke all on function public.collection_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.account_collection_of(uuid) from public, anon, authenticated;
revoke all on function public.admin_save_event(uuid, uuid, text, text, text, date, date, text, jsonb) from public, anon, authenticated;
revoke all on function public.admin_set_event_day(uuid, date, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_set_stand_state(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_rotate_stand(uuid) from public, anon, authenticated;
revoke all on function public.admin_create_card_lot(uuid, text[], text) from public, anon, authenticated;
revoke all on function public.admin_cut_card_lot(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_event_stats(uuid) from public, anon, authenticated;
revoke all on function public.admin_card_lot(uuid) from public, anon, authenticated;

grant execute on function public.open_vignette_link(text) to authenticated;
grant execute on function public.my_code_claims() to authenticated;
grant execute on function public.stand_screen(text) to anon, authenticated;
grant execute on function public.collection_catalogue(uuid) to anon, authenticated;
grant execute on function public.account_collection_of(uuid) to anon, authenticated;
grant execute on function public.admin_save_event(uuid, uuid, text, text, text, date, date, text, jsonb) to service_role;
grant execute on function public.admin_set_event_day(uuid, date, integer, integer) to service_role;
grant execute on function public.admin_set_stand_state(uuid, text) to service_role;
grant execute on function public.admin_rotate_stand(uuid) to service_role;
grant execute on function public.admin_create_card_lot(uuid, text[], text) to service_role;
grant execute on function public.admin_cut_card_lot(uuid, text) to service_role;
grant execute on function public.admin_event_stats(uuid) to service_role;
grant execute on function public.admin_card_lot(uuid) to service_role;

comment on table public.vignette_events is
  'Chantier 46 (§3.1) : le salon d''une série d''événement, ses jours, et l''écran du stand. Sans droit client.';
comment on column public.vignette_events.stand_secret is
  'Signe les jetons du QR tournant (§3.3). Ne sort jamais de la base.';
comment on table public.vignette_event_days is
  'Chantier 46 (§3.2) : le jour et le tirage de chaque légendaire. Les premiers numéros au QR, les derniers aux cartes (D33).';
comment on table public.vignette_event_receipts is
  'Chantier 46 (D32) : qui a reçu quelle légendaire, une fois pour toutes.';
comment on table public.vignette_card_lots is
  'Chantier 46 (§3.6) : les lots de cartes imprimées, un par légendaire. Les codes en clair vivent dans le bucket privé du site.';
comment on column public.vignette_codes.serial is
  'Chantier 46 : le numéro imprimé sur la carte, posé sur l''exemplaire.';
comment on function public.stand_token(text, bytea, bigint) is
  'Chantier 46 (§3.3) : le jeton de 12 signes d''une tranche de 30 secondes. Interne.';
comment on function public.stand_attempt(uuid, uuid, bigint, boolean) is
  'Chantier 46 (§3.4) : l''usage d''un QR du stand, et ses refus. Interne.';
comment on function public.vignette_code_attempt(uuid, text, boolean) is
  'Chantiers 45 et 46 : l''aperçu ou l''usage d''un code, d''une carte ou d''un QR du stand, et leurs refus. Interne.';
comment on function public.open_vignette_link(text) is
  'Chantier 46 (E8) : le lien ouvert par l''appareil photo ; un QR du stand sert tout de suite, le reste s''annonce d''abord.';
comment on function public.my_code_claims() is
  'Chantiers 45 et 46 : remet au compte gardé ses codes mis de côté, avec le numéro d''une carte, et rend ce qui vient d''être remis.';
comment on function public.stand_screen(text) is
  'Chantier 46 (§3.5) : ce que montre l''écran du stand, lu par le site avec la clé de son lien ; rien sans elle.';
comment on function public.collection_catalogue(uuid) is
  'Chantiers 43 à 46 : les séries sorties et leurs vignettes, plus les séries retirées que possède le compte donné ; l''édition à venir et l''épisode sans code ouvert masqués ; le salon d''une série d''événement ; rien collection éteinte.';
comment on function public.account_collection_of(uuid) is
  'Chantiers 43 et 46 : les vignettes d''un compte gardé, leur nombre, leur première date, et le numéro d''une légendaire.';
comment on function public.admin_save_event(uuid, uuid, text, text, text, date, date, text, jsonb) is
  'Chantier 46 (§6) : crée ou change le salon d''une série, avec ses jours et ses tirages, d''un seul geste. Back-office seulement.';
comment on function public.admin_set_event_day(uuid, date, integer, integer) is
  'Chantier 46 (§6) : le jour et le tirage d''une légendaire. Back-office seulement.';
comment on function public.admin_set_stand_state(uuid, text) is
  'Chantier 46 (§6) : ouvre, met en pause ou arrête l''écran. Back-office seulement.';
comment on function public.admin_rotate_stand(uuid) is
  'Chantier 46 (§6) : révoque le lien de l''écran. Back-office seulement.';
comment on function public.admin_create_card_lot(uuid, text[], text) is
  'Chantier 46 (§6) : tire le lot de cartes d''une légendaire. Back-office seulement.';
comment on function public.admin_cut_card_lot(uuid, text) is
  'Chantier 46 (§6) : coupe les cartes pas encore utilisées d''un lot. Back-office seulement.';
comment on function public.admin_event_stats(uuid) is
  'Chantier 46 (§6) : le suivi d''un salon. Back-office seulement.';
comment on function public.admin_card_lot(uuid) is
  'Chantier 46 (§6) : l''état de chaque carte d''un lot. Back-office seulement.';

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=… node apps/mobile/scripts/check-events.mjs
--
-- En production, en lecture seule : `apps/mobile/scripts/check-events.sql`.
