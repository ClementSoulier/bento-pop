-- ─────────────────────────────────────────────────────────────────────────
-- L'échange de vignettes
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 47, lot 1. Cf. `docs/UX-47-ECHANGE.md`, §3.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les
-- événements (`20261212200000_evenements.sql`) et la récupération d'un compte
-- (`20261213200000_recuperation_compte.sql`), dont elle reprend deux fonctions.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur des échanges, éteint (T4) ;
--   2. les échanges, les passages d'un exemplaire, les comptes coupés (§3.1) ;
--   3. les doubles libres et les refus, une fois pour toutes (§3.2, §3.4) ;
--   4. l'échange qui se fait (§3.3) ;
--   5. à distance (§3.5) ;
--   6. en vrai (§3.6) ;
--   7. l'histoire d'un exemplaire (x07, D40) ;
--   8. le ménage, les blocages (§3.7, T8) ;
--   9. Notifs et les push (§3.8, T9, T10) ;
--  10. le récap Discord et le compteur de succès (T12) ;
--  11. les gestes du back-office (§6) ;
--  12. la récupération d'un compte, avec ses échanges (§3.9).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0 ne lit rien de ceci. `push_social_message`, `push_social_take` et
-- `push_social_due` sont supprimées puis recréées, leur retour gagnant trois
-- colonnes : le back-office les lit par leur nom, l'ancien comme le nouveau.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : trois tables vides, une colonne par réglage.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-trades.sql`.

-- ─── 1. L'interrupteur (T4) ──────────────────────────────────────────────

alter table public.app_config
  add column if not exists trades_enabled boolean not null default false;

comment on column public.app_config.trades_enabled is
  'Les échanges de vignettes (chantier 47). Sans effet si la collection est éteinte.';

create or replace function public.trades_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.collection_open()
     and coalesce((select c.trades_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. Les tables (§3.1) ────────────────────────────────────────────────

create table if not exists public.vignette_trades (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('remote', 'live')),
  status text not null default 'open'
    check (status in ('open', 'done', 'refused', 'cancelled', 'expired', 'voided')),
  -- Un compte supprimé laisse l'échange aux yeux de l'autre, sans son nom.
  from_user uuid references public.users (id) on update cascade on delete set null,
  to_user uuid references public.users (id) on update cascade on delete set null,
  -- Ce que `from_user` donne, ce qu'il reçoit. En vrai, le second arrive avec
  -- le choix de l'autre.
  give_vignette uuid not null references public.vignettes (id) on delete cascade,
  get_vignette uuid references public.vignettes (id) on delete cascade,
  -- Les exemplaires, choisis au moment où l'échange se fait.
  give_copy uuid references public.vignette_copies (id) on delete set null,
  get_copy uuid references public.vignette_copies (id) on delete set null,
  -- L'empreinte du QR, jamais le jeton.
  token_hash bytea unique,
  from_ok_at timestamptz,
  to_ok_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  closed_at timestamptz,
  voided_at timestamptz,
  voided_by text,
  void_reason text check (void_reason is null or char_length(btrim(void_reason)) between 3 and 300),
  constraint vignette_trades_two_vignettes check (give_vignette <> get_vignette),
  constraint vignette_trades_token check ((mode = 'live') = (token_hash is not null)),
  constraint vignette_trades_remote check (mode = 'live' or get_vignette is not null),
  constraint vignette_trades_closed check ((status = 'open') = (closed_at is null)),
  constraint vignette_trades_voided check ((status = 'voided') = (voided_at is not null))
);

create index if not exists vignette_trades_from_idx
  on public.vignette_trades (from_user, status, created_at desc);
create index if not exists vignette_trades_to_idx
  on public.vignette_trades (to_user, status, created_at desc);
create index if not exists vignette_trades_open_idx
  on public.vignette_trades (expires_at) where status = 'open';

alter table public.vignette_trades enable row level security;
revoke all on table public.vignette_trades from anon, authenticated;

-- Chaque passage d'un exemplaire, et sa provenance d'avant : l'histoire
-- (x07), et de quoi revenir en arrière.
create table if not exists public.vignette_copy_moves (
  id uuid primary key default gen_random_uuid(),
  copy_id uuid not null references public.vignette_copies (id) on delete cascade,
  trade_id uuid not null references public.vignette_trades (id) on delete cascade,
  from_user uuid references public.users (id) on update cascade on delete set null,
  to_user uuid references public.users (id) on update cascade on delete set null,
  moved_at timestamptz not null default now(),
  prev_source text not null,
  prev_obtained_at timestamptz not null,
  undone_at timestamptz,
  constraint vignette_copy_moves_once unique (trade_id, copy_id)
);

create index if not exists vignette_copy_moves_copy_idx
  on public.vignette_copy_moves (copy_id, moved_at);

alter table public.vignette_copy_moves enable row level security;
revoke all on table public.vignette_copy_moves from anon, authenticated;

create table if not exists public.vignette_trade_bans (
  user_id uuid primary key references public.users (id) on update cascade on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  created_by text not null
);

alter table public.vignette_trade_bans enable row level security;
revoke all on table public.vignette_trade_bans from anon, authenticated;

-- Un échange fini le reste, sauf un échange fait que l'équipe annule. Un
-- compte supprimé ferme ceux qu'il avait ouverts.
create or replace function public.vignette_trades_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'open'
     and new.status is distinct from old.status
     and not (old.status = 'done' and new.status = 'voided') then
    raise exception 'vignette_trades : un échange fini le reste' using errcode = '22023';
  end if;
  if old.status = 'open' and new.status = 'open'
     and ((old.from_user is not null and new.from_user is null)
       or (old.to_user is not null and new.to_user is null)) then
    new.status := 'cancelled';
    new.closed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_trades_guard on public.vignette_trades;
create trigger vignette_trades_guard
  before update on public.vignette_trades
  for each row
  execute function public.vignette_trades_guard();

-- Le garde-fou des exemplaires (43, 46) : un exemplaire peut maintenant
-- changer de propriétaire, pour un compte gardé seulement.
--
-- Un compte récupéré (chantier 50) n'est pas un échange. Son profil change
-- d'identifiant, et la cascade suit : l'ancien propriétaire n'existe plus,
-- rien n'est à contrôler, même vers le profil qui attend à côté et n'a pas de
-- compte. Puis les deux profils se fondent : tout passe au compte gardé, les
-- exemplaires retirés aussi. Un passage, lui, change la provenance ou la date.
create or replace function public.vignette_copies_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_publish_at timestamptz;
  v_rarity text;
begin
  if tg_op = 'UPDATE' then
    if new.vignette_id is distinct from old.vignette_id then
      raise exception 'vignette_copies : un exemplaire ne change pas de vignette'
        using errcode = '22023';
    end if;
    if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
      raise exception 'vignette_copies : un exemplaire retiré le reste'
        using errcode = '22023';
    end if;
    if new.user_id is distinct from old.user_id
       and exists (select 1 from public.users u where u.id = old.user_id) then
      if old.revoked_at is not null
         and (new.source, new.obtained_at) is distinct from (old.source, old.obtained_at) then
        raise exception 'vignette_copies : un exemplaire retiré ne s''échange pas'
          using errcode = '22023';
      end if;
      if not public.is_kept_member(new.user_id) then
        raise exception 'vignette_copies : réservé aux comptes gardés'
          using errcode = '22023';
      end if;
    end if;
    return new;
  end if;

  if not public.is_kept_member(new.user_id) then
    raise exception 'vignette_copies : réservé aux comptes gardés'
      using errcode = '22023';
  end if;
  select s.status, s.publish_at, v.rarity
    into v_status, v_publish_at, v_rarity
  from public.vignettes v
  join public.vignette_series s on s.id = v.series_id
  where v.id = new.vignette_id;
  if not (v_status in ('published', 'retired') or (v_status = 'scheduled' and v_publish_at <= now())) then
    raise exception 'vignette_copies : la série n''est pas sortie'
      using errcode = '22023';
  end if;
  if v_rarity = 'legendary' and new.serial is null then
    raise exception 'vignette_copies : une légendaire porte son numéro, elle arrive avec les événements'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- ─── 3. Les doubles libres et les refus (§3.2, §3.4) ─────────────────────

-- Une seule fonction dit ce qu'un compte peut donner : ses exemplaires
-- moins un, moins ceux qu'il a déjà en jeu. Les légendaires suivent la même
-- règle (T1) : c'est ici qu'elle changerait.
create or replace function public.trade_spares(p_user uuid, p_except uuid default null)
returns table (vignette_id uuid, copies integer, spares integer)
language sql
stable
security definer
set search_path = ''
as $$
  with
  held as (
    select c.vignette_id, count(*)::integer as n
    from public.vignette_copies c
    where c.user_id = p_user and c.revoked_at is null
    group by c.vignette_id
    having count(*) > 1
  ),
  busy as (
    select x.vignette_id, count(*)::integer as n
    from (
      select t.give_vignette as vignette_id
      from public.vignette_trades t
      where t.from_user = p_user and t.status = 'open' and t.expires_at > now()
        and t.id is distinct from p_except
      union all
      select t.get_vignette
      from public.vignette_trades t
      where t.to_user = p_user and t.mode = 'live' and t.get_vignette is not null
        and t.status = 'open' and t.expires_at > now()
        and t.id is distinct from p_except
    ) x
    group by x.vignette_id
  )
  select h.vignette_id, h.n, greatest(h.n - 1 - coalesce(b.n, 0), 0)
  from held h
  left join busy b on b.vignette_id = h.vignette_id;
$$;

-- Minuit à Paris (D38).
create or replace function public.trade_day_start()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris';
$$;

create or replace function public.trades_done_today(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.vignette_trades t
  where t.status = 'done'
    and t.closed_at >= public.trade_day_start()
    and (t.from_user = p_user or t.to_user = p_user);
$$;

-- Les refus qui ne tiennent pas aux vignettes, dans l'ordre du §3.4. Sans
-- `p_other`, ceux qui ne tiennent qu'à soi. « impossible » ne dit jamais
-- pourquoi (x08).
create or replace function public.trade_refusal(p_me uuid, p_other uuid, p_mode text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.trades_open() then 'disabled'
    when not public.is_kept_member(p_me) then 'needs_account'
    when exists (select 1 from public.vignette_trade_bans b where b.user_id = p_me) then 'suspended'
    when p_other is not null and (
         not public.is_kept_member(p_other)
      or exists (select 1 from public.vignette_trade_bans b where b.user_id = p_other)
      or exists (select 1 from public.account_blocks k
                 where (k.blocker_id = p_me and k.blocked_id = p_other)
                    or (k.blocker_id = p_other and k.blocked_id = p_me))
    ) then 'impossible'
    when p_other is not null and p_mode = 'remote' and (
      select count(*) from public.account_follows f
      where f.status = 'accepted'
        and ((f.follower_id = p_me and f.followed_id = p_other)
          or (f.follower_id = p_other and f.followed_id = p_me))
    ) < 2 then 'not_mutual'
    when public.trades_done_today(p_me) >= 5 then 'daily_limit'
  end;
$$;

-- Mon double n'est plus libre : déjà proposé, ou pas de double du tout.
create or replace function public.trade_spare_refusal(p_me uuid, p_vignette uuid, p_except uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(s.spares, 0) > 0 then null
    when s.copies is null then jsonb_build_object('error', 'not_double')
    else jsonb_build_object(
      'error', 'in_play',
      'trade_id', t.id,
      'pseudo', t.pseudo
    )
  end
  from (select 1) one
  left join public.trade_spares(p_me, p_except) s on s.vignette_id = p_vignette
  left join lateral (
    select x.id, u.pseudo
    from public.vignette_trades x
    left join public.users u on u.id = x.to_user
    where x.from_user = p_me and x.give_vignette = p_vignette
      and x.status = 'open' and x.expires_at > now()
      and x.mode = 'remote'
      and x.id is distinct from p_except
    order by x.created_at desc
    limit 1
  ) t on true;
$$;

-- Les verrous d'un échange : un par compte, toujours dans le même ordre.
create or replace function public.trade_lock(p_a uuid, p_b uuid default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in
    select distinct x.id from (values (p_a), (p_b)) as x (id) where x.id is not null order by x.id
  loop
    perform pg_advisory_xact_lock(hashtextextended('vignette_trade:' || v_id::text, 0));
  end loop;
end;
$$;

-- Une vignette telle que l'app la dessine : les colonnes de
-- `collection_catalogue`, pour que l'app la relise par les mêmes contrôles.
-- Celle d'une série retirée de l'autre compte n'est pas dans mon catalogue.
create or replace function public.trade_vignette(p_vignette uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'series_id', s.id, 'series_name', s.name, 'series_intro', s.intro, 'series_kind', s.kind,
    'series_position', s.position, 'series_retired', s.status = 'retired',
    'series_cover_url', s.cover_url, 'series_tint', s.tint,
    'series_size', (select count(*)::integer from public.vignettes x where x.series_id = s.id),
    'vignette_id', v.id, 'number', v.number::integer, 'name', v.name, 'content', v.content,
    'popy', v.popy, 'image_url', v.image_url, 'quote_text', v.quote_text,
    'quote_episode', v.quote_episode, 'quote_date', v.quote_date, 'tint', v.tint,
    'rarity', v.rarity, 'provenance', v.provenance, 'back_text', v.back_text,
    'series_in_capsules', s.in_capsules, 'vignette_hidden', false,
    'event_name', ev.name, 'event_place', ev.place, 'event_stand', ev.stand,
    'event_starts_on', ev.starts_on, 'event_ends_on', ev.ends_on,
    'event_logo_url', ev.logo_url, 'event_day', d.day, 'event_total', d.total
  )
  from public.vignettes v
  join public.vignette_series s on s.id = v.series_id
  left join public.vignette_events ev on ev.series_id = s.id
  left join public.vignette_event_days d on d.vignette_id = v.id
  where v.id = p_vignette;
$$;

-- Un échange, vu par `p_me` : « tu donnes », « tu reçois », l'autre compte.
create or replace function public.trade_row(p_trade uuid, p_me uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id,
    'mode', t.mode,
    'status', case when t.status = 'open' and t.expires_at <= now() then 'expired' else t.status end,
    'mine', x.mine,
    'other', case when o.id is null then null else jsonb_build_object(
      'id', o.id, 'pseudo', o.pseudo, 'display_name', o.display_name, 'avatar', o.avatar) end,
    'give', public.trade_vignette(x.give),
    'get', public.trade_vignette(x.get),
    'give_copies', (select count(*)::integer from public.vignette_copies c
                    where c.user_id = p_me and c.vignette_id = x.give and c.revoked_at is null),
    'get_copies', (select count(*)::integer from public.vignette_copies c
                   where c.user_id = p_me and c.vignette_id = x.get and c.revoked_at is null),
    'other_has', exists (select 1 from public.vignette_copies c
                         where c.user_id = o.id and c.vignette_id = x.give and c.revoked_at is null),
    'me_ok', (case when x.mine then t.from_ok_at else t.to_ok_at end) is not null,
    'other_ok', (case when x.mine then t.to_ok_at else t.from_ok_at end) is not null,
    'created_at', t.created_at,
    'expires_at', t.expires_at,
    'closed_at', coalesce(t.voided_at, t.closed_at,
                          case when t.expires_at <= now() then t.expires_at end),
    -- L'heure de la base : en vrai, deux minutes se comptent avec elle, pas
    -- avec un téléphone mal réglé.
    'now', now()
  )
  from public.vignette_trades t
  cross join lateral (
    select t.from_user is not distinct from p_me as mine,
           case when t.from_user is not distinct from p_me then t.give_vignette else t.get_vignette end as give,
           case when t.from_user is not distinct from p_me then t.get_vignette else t.give_vignette end as get,
           case when t.from_user is not distinct from p_me then t.to_user else t.from_user end as other_id
  ) x
  left join public.users o on o.id = x.other_id
  where t.id = p_trade;
$$;

-- ─── 4. L'échange se fait (§3.3) ─────────────────────────────────────────

-- Les verrous pris et les conditions relues par l'appelant. Le plus récent
-- des exemplaires part (T2), avec son numéro (D19).
create or replace function public.trade_complete(p_trade uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.vignette_trades;
  v_give public.vignette_copies;
  v_get public.vignette_copies;
  v_at timestamptz := clock_timestamp();
begin
  select * into t from public.vignette_trades x where x.id = p_trade for update;

  select * into v_give from public.vignette_copies c
  where c.user_id = t.from_user and c.vignette_id = t.give_vignette and c.revoked_at is null
  order by c.obtained_at desc, c.id desc
  limit 1
  for update;
  select * into v_get from public.vignette_copies c
  where c.user_id = t.to_user and c.vignette_id = t.get_vignette and c.revoked_at is null
  order by c.obtained_at desc, c.id desc
  limit 1
  for update;
  if v_give.id is null or v_get.id is null then
    raise exception 'vignette_trades : un exemplaire manque' using errcode = '22023';
  end if;

  insert into public.vignette_copy_moves
    (copy_id, trade_id, from_user, to_user, moved_at, prev_source, prev_obtained_at)
  values
    (v_give.id, t.id, t.from_user, t.to_user, v_at, v_give.source, v_give.obtained_at),
    (v_get.id, t.id, t.to_user, t.from_user, v_at, v_get.source, v_get.obtained_at);

  update public.vignette_copies c
  set user_id = t.to_user, source = 'trade', obtained_at = v_at, seen_at = null
  where c.id = v_give.id;
  update public.vignette_copies c
  set user_id = t.from_user, source = 'trade', obtained_at = v_at, seen_at = null
  where c.id = v_get.id;

  update public.vignette_trades x
  set status = 'done', closed_at = v_at, give_copy = v_give.id, get_copy = v_get.id
  where x.id = t.id;

  perform public.award_achievements_safely(t.from_user);
  perform public.award_achievements_safely(t.to_user);
end;
$$;

-- ─── 5. À distance (§3.5) ────────────────────────────────────────────────

-- Les abonnés mutuels, gardés, avec ce qu'ils ont en double et qui me
-- manque (x02-2). `has_give` : l'autre a déjà la vignette que je propose.
create or replace function public.trade_partners(p_give uuid default null)
returns table (
  user_id uuid,
  pseudo text,
  display_name text,
  avatar text,
  vignettes integer,
  offers integer,
  has_give boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select u.id, u.pseudo, u.display_name, u.avatar,
         (select count(distinct c.vignette_id)::integer from public.vignette_copies c
          where c.user_id = u.id and c.revoked_at is null),
         o.n,
         exists (select 1 from public.vignette_copies c
                 where c.user_id = u.id and c.vignette_id = p_give and c.revoked_at is null)
  from me
  join public.account_follows f on f.follower_id = me.id and f.status = 'accepted'
  join public.account_follows b on b.follower_id = f.followed_id and b.followed_id = me.id
                               and b.status = 'accepted'
  join public.users u on u.id = f.followed_id
  cross join lateral (
    select count(*)::integer as n
    from public.trade_spares(u.id) s
    where s.spares > 0
      and not exists (select 1 from public.vignette_copies c
                      where c.user_id = me.id and c.vignette_id = s.vignette_id and c.revoked_at is null)
  ) o
  where public.trades_open()
    and public.is_kept_member(me.id)
    and public.is_kept_member(u.id)
    and not exists (select 1 from public.vignette_trade_bans x where x.user_id = u.id)
    and not exists (select 1 from public.account_blocks k
                    where (k.blocker_id = me.id and k.blocked_id = u.id)
                       or (k.blocker_id = u.id and k.blocked_id = me.id))
  order by (o.n > 0) desc, o.n desc, lower(u.pseudo)
  limit 200;
$$;

-- Les doubles d'un abonné mutuel qui me manquent (x02-3).
create or replace function public.trade_offers(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_refusal text;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  if p_user is null or p_user = v_uid then
    raise exception 'trade_invalid' using errcode = '22023';
  end if;
  v_refusal := public.trade_refusal(v_uid, p_user, 'remote');
  if v_refusal is not null then
    return jsonb_build_object('error', v_refusal);
  end if;
  return jsonb_build_object('offers', coalesce((
    select jsonb_agg(
      jsonb_build_object('vignette', public.trade_vignette(v.id), 'copies', s.copies)
      order by sr.position, sr.name, v.number
    )
    from public.trade_spares(p_user) s
    join public.vignettes v on v.id = s.vignette_id
    join public.vignette_series sr on sr.id = v.series_id
    where s.spares > 0
      and not exists (select 1 from public.vignette_copies c
                      where c.user_id = v_uid and c.vignette_id = s.vignette_id and c.revoked_at is null)
  ), '[]'::jsonb));
end;
$$;

create or replace function public.propose_trade(p_to uuid, p_give uuid, p_get uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_refusal text;
  v_spare jsonb;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  if p_to is null or p_give is null or p_get is null or p_to = v_uid or p_give = p_get then
    raise exception 'trade_invalid' using errcode = '22023';
  end if;

  perform public.trade_lock(v_uid, p_to);

  v_refusal := public.trade_refusal(v_uid, p_to, 'remote');
  if v_refusal is not null then
    return jsonb_build_object('error', v_refusal);
  end if;
  -- T6 : proposer puis annuler, vingt fois, n'est pas un échange.
  if (select count(*) from public.vignette_trades t
      where t.from_user = v_uid and t.mode = 'remote' and t.created_at >= public.trade_day_start()) >= 20 then
    return jsonb_build_object('error', 'proposal_limit');
  end if;
  v_spare := public.trade_spare_refusal(v_uid, p_give);
  if v_spare is not null then
    return v_spare;
  end if;
  if not exists (select 1 from public.trade_spares(p_to) s where s.vignette_id = p_get and s.spares > 0)
     or exists (select 1 from public.vignette_copies c
                where c.user_id = v_uid and c.vignette_id = p_get and c.revoked_at is null)
     -- La même demande, déjà faite à la même personne.
     or exists (select 1 from public.vignette_trades t
                where t.from_user = v_uid and t.to_user = p_to and t.get_vignette = p_get
                  and t.status = 'open' and t.expires_at > now()) then
    return jsonb_build_object('error', 'gone');
  end if;

  insert into public.vignette_trades (mode, from_user, to_user, give_vignette, get_vignette, expires_at)
  values ('remote', v_uid, p_to, p_give, p_get, now() + interval '3 days')
  returning id into v_id;

  perform public.push_trade_record('trade_offer', p_to, v_uid, v_id);
  return jsonb_build_object('result', 'proposed', 'trade', public.trade_row(v_id, v_uid));
end;
$$;

create or replace function public.answer_trade(p_trade uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  t public.vignette_trades;
  v_refusal text;
  v_spare jsonb;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  select * into t from public.vignette_trades x
  where x.id = p_trade and x.mode = 'remote' and x.to_user = v_uid;
  if not found then
    return jsonb_build_object('error', 'unknown');
  end if;

  perform public.trade_lock(v_uid, t.from_user);
  select * into t from public.vignette_trades x where x.id = p_trade for update;
  if t.status <> 'open' or t.expires_at <= now() then
    return jsonb_build_object('error', 'closed', 'trade', public.trade_row(t.id, v_uid));
  end if;

  -- Refuser reste possible interrupteur éteint, compte coupé, ou au bout de
  -- ses cinq échanges.
  if not coalesce(p_accept, false) then
    update public.vignette_trades x set status = 'refused', closed_at = now() where x.id = t.id;
    perform public.push_trade_record('trade_refused', t.from_user, v_uid, t.id);
    return jsonb_build_object('result', 'refused', 'trade', public.trade_row(t.id, v_uid));
  end if;

  v_refusal := public.trade_refusal(v_uid, t.from_user, 'remote');
  if v_refusal is not null then
    return jsonb_build_object('error', v_refusal);
  end if;
  if public.trades_done_today(t.from_user) >= 5 then
    return jsonb_build_object('error', 'other_limit');
  end if;
  v_spare := public.trade_spare_refusal(v_uid, t.get_vignette, t.id);
  if v_spare is not null then
    return v_spare;
  end if;
  if not exists (select 1 from public.trade_spares(t.from_user, t.id) s
                 where s.vignette_id = t.give_vignette and s.spares > 0) then
    return jsonb_build_object('error', 'gone');
  end if;

  perform public.trade_complete(t.id);
  perform public.push_trade_record('trade_accepted', t.from_user, v_uid, t.id);
  return jsonb_build_object('result', 'done', 'trade', public.trade_row(t.id, v_uid));
end;
$$;

-- Annuler : sa proposition à distance, ou un échange en vrai, des deux côtés.
create or replace function public.cancel_trade(p_trade uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  t public.vignette_trades;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  select * into t from public.vignette_trades x
  where x.id = p_trade
    and (x.from_user = v_uid or (x.mode = 'live' and x.to_user = v_uid))
  for update;
  if not found then
    return jsonb_build_object('error', 'unknown');
  end if;
  if t.status <> 'open' or t.expires_at <= now() then
    return jsonb_build_object('error', 'closed', 'trade', public.trade_row(t.id, v_uid));
  end if;
  update public.vignette_trades x set status = 'cancelled', closed_at = now() where x.id = t.id;
  return jsonb_build_object('result', 'cancelled', 'trade', public.trade_row(t.id, v_uid));
end;
$$;

-- Mes échanges (x04) : ceux qui attendent, puis les 50 derniers finis. En
-- vrai, seulement ceux qui se sont faits. Lisible interrupteur éteint : un
-- échange fait reste une chose faite, et l'app ne l'ouvre plus.
create or replace function public.my_trades()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select t.id, t.status = 'open' and t.expires_at > now() as waiting,
           coalesce(t.closed_at, t.expires_at) as ended_at, t.created_at
    from public.vignette_trades t
    where (select auth.uid()) is not null
      and (t.from_user = (select auth.uid()) or t.to_user = (select auth.uid()))
      and (t.mode = 'remote' or t.status in ('done', 'voided'))
      and public.trades_open()
  ),
  page as (
    select m.*, row_number() over (partition by m.waiting order by m.ended_at desc) as n
    from mine m
  )
  select coalesce(jsonb_agg(public.trade_row(p.id, (select auth.uid()))
                            order by p.waiting desc,
                                     case when p.waiting then p.created_at else p.ended_at end desc), '[]'::jsonb)
  from page p
  where p.waiting or p.n <= 50;
$$;

-- Un échange où je suis (x03, et ce que l'écran du QR relit).
create or replace function public.my_trade(p_trade uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.trade_row(t.id, (select auth.uid()))
  from public.vignette_trades t
  where t.id = p_trade
    and (t.from_user = (select auth.uid()) or t.to_user = (select auth.uid()))
    and public.trades_open();
$$;

-- ─── 6. En vrai (§3.6) ───────────────────────────────────────────────────

-- Un jeton de 12 signes, 60 bits, deux minutes (D39). Un nouveau annule le
-- précédent : un QR photographié avant ne vaut plus rien.
create or replace function public.start_live_trade(p_give uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_refusal text;
  v_spare jsonb;
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_value bigint := 0;
  v_token text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  if p_give is null then
    raise exception 'trade_invalid' using errcode = '22023';
  end if;

  perform public.trade_lock(v_uid);
  v_refusal := public.trade_refusal(v_uid, null, 'live');
  if v_refusal is not null then
    return jsonb_build_object('error', v_refusal);
  end if;

  update public.vignette_trades t
  set status = 'cancelled', closed_at = now()
  where t.from_user = v_uid and t.mode = 'live' and t.status = 'open';

  v_spare := public.trade_spare_refusal(v_uid, p_give);
  if v_spare is not null then
    return v_spare;
  end if;

  for i in 0..7 loop
    v_value := (v_value << 8) | get_byte(v_bytes, i);
  end loop;
  v_token := public.stand_signs(v_value, 12);

  insert into public.vignette_trades (mode, from_user, give_vignette, token_hash, expires_at)
  values ('live', v_uid, p_give, public.guest_code_hash(v_token), now() + interval '2 minutes')
  returning id into v_id;

  return jsonb_build_object('result', 'started', 'token', v_token, 'trade', public.trade_row(v_id, v_uid));
end;
$$;

-- Le QR lu : ce qu'il rend avant tout geste. Interne, aux deux fonctions qui
-- suivent : `null` quand l'échange est bien là, pour moi.
create or replace function public.live_trade_refusal(t public.vignette_trades, p_me uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.trades_open() then jsonb_build_object('error', 'disabled')
    when t.id is null then jsonb_build_object('error', 'unknown')
    when t.from_user = p_me then jsonb_build_object('error', 'own')
    when t.to_user is not null and t.to_user <> p_me then jsonb_build_object('error', 'taken')
    when t.status in ('done', 'voided') then
      jsonb_build_object('error', 'closed', 'trade', public.trade_row(t.id, p_me))
    when t.status <> 'open' or t.expires_at <= now() or t.from_user is null then
      jsonb_build_object('error', 'stale')
    when public.trade_refusal(p_me, t.from_user, 'live') is not null then
      jsonb_build_object('error', public.trade_refusal(p_me, t.from_user, 'live'))
    when public.trades_done_today(t.from_user) >= 5 then jsonb_build_object('error', 'other_limit')
  end;
$$;

-- Mes doubles, ceux qui manquent à l'autre d'abord (x05-2).
create or replace function public.live_trade_choices(p_trade uuid, p_me uuid, p_other uuid, p_not uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('vignette', public.trade_vignette(v.id), 'copies', s.copies, 'other_has', h.has)
    order by h.has, sr.position, sr.name, v.number
  ), '[]'::jsonb)
  from public.trade_spares(p_me, p_trade) s
  join public.vignettes v on v.id = s.vignette_id
  join public.vignette_series sr on sr.id = v.series_id
  cross join lateral (
    select exists (select 1 from public.vignette_copies c
                   where c.user_id = p_other and c.vignette_id = v.id and c.revoked_at is null) as has
  ) h
  where s.spares > 0 and v.id <> p_not;
$$;

create or replace function public.read_live_trade(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  t public.vignette_trades;
  v_refusal jsonb;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  select * into t from public.vignette_trades x
  where x.mode = 'live' and x.token_hash = public.guest_code_hash(p_token);
  v_refusal := public.live_trade_refusal(t, v_uid);
  if v_refusal is not null then
    return v_refusal;
  end if;
  return jsonb_build_object(
    'trade', public.trade_row(t.id, v_uid),
    'choices', public.live_trade_choices(t.id, v_uid, t.from_user, t.give_vignette)
  );
end;
$$;

create or replace function public.choose_live_trade(p_token text, p_give uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  t public.vignette_trades;
  v_refusal jsonb;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  select * into t from public.vignette_trades x
  where x.mode = 'live' and x.token_hash = public.guest_code_hash(p_token);
  if t.id is not null then
    perform public.trade_lock(v_uid, t.from_user);
    select * into t from public.vignette_trades x where x.id = t.id for update;
  end if;
  v_refusal := public.live_trade_refusal(t, v_uid);
  if v_refusal is not null then
    return v_refusal;
  end if;
  if p_give is null or p_give = t.give_vignette then
    raise exception 'trade_invalid' using errcode = '22023';
  end if;
  v_refusal := public.trade_spare_refusal(v_uid, p_give, t.id);
  if v_refusal is not null then
    return v_refusal;
  end if;

  -- T7 : deux minutes pour que chacun confirme. Changer d'avis efface les
  -- confirmations.
  update public.vignette_trades x
  set to_user = v_uid, get_vignette = p_give, from_ok_at = null, to_ok_at = null,
      expires_at = now() + interval '2 minutes'
  where x.id = t.id;
  return jsonb_build_object('result', 'chosen', 'trade', public.trade_row(t.id, v_uid));
end;
$$;

-- Chacun confirme (x05-3) ce qu'il voit : `p_get` est la vignette affichée,
-- celle que je reçois. La seconde confirmation fait l'échange.
create or replace function public.confirm_live_trade(p_trade uuid, p_get uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  t public.vignette_trades;
  v_mine boolean;
  v_other uuid;
  v_refusal text;
  v_spare jsonb;
begin
  if v_uid is null then
    raise exception 'trade_needs_session' using errcode = '42501';
  end if;
  select * into t from public.vignette_trades x
  where x.id = p_trade and x.mode = 'live' and (x.from_user = v_uid or x.to_user = v_uid);
  if not found then
    return jsonb_build_object('error', 'unknown');
  end if;

  perform public.trade_lock(t.from_user, t.to_user);
  select * into t from public.vignette_trades x where x.id = p_trade for update;
  if t.status <> 'open' or t.expires_at <= now() then
    return jsonb_build_object('error', 'closed', 'trade', public.trade_row(t.id, v_uid));
  end if;
  v_mine := t.from_user = v_uid;
  v_other := case when v_mine then t.to_user else t.from_user end;
  if v_other is null or t.get_vignette is null
     or p_get is distinct from (case when v_mine then t.get_vignette else t.give_vignette end) then
    return jsonb_build_object('error', 'changed', 'trade', public.trade_row(t.id, v_uid));
  end if;

  v_refusal := public.trade_refusal(v_uid, v_other, 'live');
  if v_refusal is not null then
    return jsonb_build_object('error', v_refusal);
  end if;
  if public.trades_done_today(v_other) >= 5 then
    return jsonb_build_object('error', 'other_limit');
  end if;
  v_spare := public.trade_spare_refusal(
    v_uid, case when v_mine then t.give_vignette else t.get_vignette end, t.id);
  if v_spare is not null then
    return v_spare;
  end if;
  if not exists (select 1 from public.trade_spares(v_other, t.id) s
                 where s.vignette_id = p_get and s.spares > 0) then
    return jsonb_build_object('error', 'gone');
  end if;

  update public.vignette_trades x
  set from_ok_at = case when v_mine then coalesce(x.from_ok_at, now()) else x.from_ok_at end,
      to_ok_at = case when v_mine then x.to_ok_at else coalesce(x.to_ok_at, now()) end
  where x.id = t.id
  returning * into t;
  if t.from_ok_at is null or t.to_ok_at is null then
    return jsonb_build_object('result', 'confirmed', 'trade', public.trade_row(t.id, v_uid));
  end if;

  perform public.trade_complete(t.id);
  return jsonb_build_object('result', 'done', 'trade', public.trade_row(t.id, v_uid));
end;
$$;

-- ─── 7. L'histoire d'un exemplaire (x07, D40) ────────────────────────────

-- Son pseudo, sauf s'il a éteint « apparaître dans Trouver » : « un autre
-- compte », comme un compte supprimé.
create or replace function public.trade_history_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.pseudo from public.users u where u.id = p_user and u.searchable;
$$;

-- L'exemplaire que montre la fiche de ma vignette : le premier arrivé.
create or replace function public.my_vignette_history(p_vignette uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with
  me as (select (select auth.uid()) as id),
  copy as (
    select c.*
    from public.vignette_copies c, me
    where c.user_id = me.id and c.vignette_id = p_vignette and c.revoked_at is null
      and public.collection_open()
    order by c.obtained_at, c.id
    limit 1
  ),
  moves as (
    select m.*, row_number() over (order by m.moved_at, m.id) as n
    from public.vignette_copy_moves m
    join copy on copy.id = m.copy_id
    where m.undone_at is null
  ),
  first_owner as (
    select coalesce(m.prev_source, copy.source) as source,
           coalesce(m.prev_obtained_at, copy.obtained_at) as at,
           case when m.id is null then copy.user_id else m.from_user end as user_id
    from copy left join moves m on m.n = 1
  ),
  code as (
    select k.episode_season, k.episode_number
    from public.vignette_code_claims cl
    join copy on copy.id = cl.copy_id
    join public.vignette_codes k on k.id = cl.code_id
    limit 1
  )
  select jsonb_build_object(
    'copy_id', copy.id,
    'serial', copy.serial,
    'origin', jsonb_build_object(
      'source', f.source,
      'at', f.at,
      'me', f.user_id is not distinct from me.id,
      'pseudo', public.trade_history_name(f.user_id),
      'event_name', case when copy.serial is null then null else ev.name end,
      'episode_season', code.episode_season,
      'episode_number', code.episode_number
    ),
    'moves', coalesce((
      select jsonb_agg(jsonb_build_object(
        'at', m.moved_at,
        'mode', t.mode,
        'from_me', m.from_user is not distinct from me.id,
        'from', public.trade_history_name(m.from_user),
        'to_me', m.to_user is not distinct from me.id,
        'to', public.trade_history_name(m.to_user)
      ) order by m.n)
      from moves m
      join public.vignette_trades t on t.id = m.trade_id
    ), '[]'::jsonb)
  )
  from copy
  cross join me
  cross join first_owner f
  join public.vignettes v on v.id = copy.vignette_id
  left join public.vignette_events ev on ev.series_id = v.series_id
  left join code on true;
$$;

-- « Exporter mes données » : la collection entière, qui y manquait depuis le
-- 43. Sans interrupteur : une pause de l'équipe ne retient pas les données
-- d'un compte. Le motif d'un cadeau ou d'un retrait reste à l'équipe.
create or replace function public.my_collection_export()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select jsonb_build_object(
    'vignettes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'series', s.name, 'number', v.number, 'name', v.name, 'rarity', v.rarity,
        'serial', c.serial, 'source', c.source, 'obtained_at', c.obtained_at
      ) order by c.obtained_at, c.id)
      from me
      join public.vignette_copies c on c.user_id = me.id and c.revoked_at is null
      join public.vignettes v on v.id = c.vignette_id
      join public.vignette_series s on s.id = v.series_id
    ), '[]'::jsonb),
    'capsules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'origin', p.origin, 'granted_at', p.granted_at, 'opened_at', p.opened_at
      ) order by p.granted_at, p.id)
      from me
      join public.capsules p on p.user_id = me.id
    ), '[]'::jsonb),
    'codes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', k.kind, 'word', k.word, 'vignette', v.name,
        'claimed_at', l.claimed_at, 'delivered_at', l.delivered_at
      ) order by l.claimed_at, l.id)
      from me
      join public.vignette_code_claims l on l.user_id = me.id
      join public.vignette_codes k on k.id = l.code_id
      join public.vignettes v on v.id = k.vignette_id
    ), '[]'::jsonb),
    'trades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mode', t.mode, 'status', t.status, 'with', o.pseudo,
        'gave', mine.name, 'received', theirs.name,
        'created_at', t.created_at, 'closed_at', t.closed_at
      ) order by t.created_at, t.id)
      from me
      join public.vignette_trades t on me.id in (t.from_user, t.to_user) and t.get_vignette is not null
      join public.vignettes mine
        on mine.id = case when t.from_user = me.id then t.give_vignette else t.get_vignette end
      join public.vignettes theirs
        on theirs.id = case when t.from_user = me.id then t.get_vignette else t.give_vignette end
      left join public.users o
        on o.id = case when t.from_user = me.id then t.to_user else t.from_user end
    ), '[]'::jsonb)
  );
$$;

-- ─── 8. Le ménage et les blocages (§3.7, T8) ─────────────────────────────

-- Ferme les échanges ouverts d'un compte, ou entre deux comptes : celui qui
-- part annule les siens, ceux qu'il avait reçus se lisent « refusés ».
create or replace function public.trades_close_for(p_user uuid, p_other uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.vignette_trades t
  set status = case when t.expires_at <= now() then 'expired'
                    when t.from_user = p_user then 'cancelled'
                    else 'refused' end,
      closed_at = least(now(), t.expires_at)
  where t.status = 'open'
    and (   (t.from_user = p_user and (p_other is null or t.to_user = p_other))
         or (t.to_user = p_user and (p_other is null or t.from_user = p_other)));
$$;

create or replace function public.account_blocks_close_trades()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.trades_close_for(new.blocker_id, new.blocked_id);
  return new;
end;
$$;

-- `update` : un compte récupéré apporte ses blocages (`carry_account_rows`).
drop trigger if exists account_blocks_close_trades on public.account_blocks;
create trigger account_blocks_close_trades
  after insert or update on public.account_blocks
  for each row
  execute function public.account_blocks_close_trades();

-- Toutes les cinq minutes : les propositions échues, et leur push ; les QR
-- jamais servis, effacés après un jour.
create or replace function public.trades_sweep()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
  v_count integer := 0;
begin
  for t in
    update public.vignette_trades x
    set status = 'expired', closed_at = x.expires_at
    where x.status = 'open' and x.expires_at <= now()
    returning x.id, x.mode, x.from_user, x.to_user
  loop
    v_count := v_count + 1;
    if t.mode = 'remote' then
      perform public.push_trade_record('trade_expired', t.from_user, t.to_user, t.id);
    end if;
  end loop;
  delete from public.vignette_trades x
  where x.mode = 'live' and x.status in ('expired', 'cancelled', 'refused')
    and x.created_at < now() - interval '1 day';
  return v_count;
end;
$$;

-- `cron.schedule` remplace un travail du même nom : la migration se rejoue.
select cron.schedule('trades-sweep', '*/5 * * * *', 'select public.trades_sweep()');

-- ─── 9. Notifs et les push (§3.8) ────────────────────────────────────────

-- Le réglage « Échanges » par appareil, allumé d'office (T9), remis à son
-- défaut au changement de propriétaire, comme les autres.
alter table public.push_tokens
  add column if not exists trades boolean not null default true;

comment on column public.push_tokens.trades is
  'Les push des échanges de vignettes (chantier 47).';

grant update (trades) on public.push_tokens to authenticated;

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
                                then t.trades else true end
  returning t.* into v_row;

  return v_row;
end;
$$;

-- Notifs : les quatre lignes de x09, et l'annulation de l'équipe (T10). Le
-- détail porte l'échange, ce que je donne et ce que je reçois. Une
-- proposition annulée disparaît ; celles d'un compte bloqué ne se montrent
-- pas, comme ses commentaires.
create or replace function public.notification_events_v2(p_viewer uuid)
returns table (
  kind text,
  group_key text,
  at timestamptz,
  actor_id uuid,
  bento_id uuid,
  item_id uuid,
  kept_item_id uuid,
  item_status text,
  detail text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.kind, e.group_key, e.at, e.actor_id, e.bento_id, e.item_id,
         e.kept_item_id, e.item_status, e.detail
  from public.notification_events(p_viewer) e

  -- Une vignette donnée par l'équipe (§6.5 du 43), la vignette en détail.
  union all
  select 'vignette_gift', 'vignette_gift:' || c.id::text, c.obtained_at, null::uuid,
         null::uuid, null::uuid, null::uuid, null::text, c.vignette_id::text
  from public.vignette_copies c
  where p_viewer is not null
    and c.user_id = p_viewer
    and c.source = 'gift'
    and c.revoked_at is null
    and public.collection_open()
    and public.notifications_open()
    and c.obtained_at > now() - interval '90 days'
    and c.obtained_at <= now()

  -- Une capsule qui arrive (chantier 44).
  union all
  select 'capsule', 'capsule:' || c.id::text, c.granted_at, null::uuid,
         null::uuid, null::uuid, null::uuid, null::text,
         c.origin || '|' || coalesce(e.title, '')
  from public.capsules c
  left join public.editions e on e.id = c.edition_id
  where p_viewer is not null
    and c.user_id = p_viewer
    and c.origin <> 'achievement'
    and public.capsules_open()
    and public.notifications_open()
    and c.granted_at > now() - interval '90 days'
    and c.granted_at <= now()

  -- Les échanges (chantier 47).
  union all
  select x.kind, 'trade:' || x.kind || ':' || t.id::text, x.at, x.actor_id,
         null::uuid, null::uuid, null::uuid, null::text,
         jsonb_build_array(t.id, mine.name, theirs.name)::text
  from public.vignette_trades t
  cross join lateral (
    values
      ('trade_offer', t.created_at, t.from_user,
       t.mode = 'remote' and t.to_user = p_viewer and t.status in ('open', 'done', 'refused', 'expired')),
      ('trade_accepted', t.closed_at, t.to_user,
       t.mode = 'remote' and t.from_user = p_viewer and t.status = 'done'),
      ('trade_refused', t.closed_at, t.to_user,
       t.from_user = p_viewer and t.status = 'refused'),
      ('trade_expired', t.expires_at, t.to_user,
       t.mode = 'remote' and t.from_user = p_viewer
         and (t.status = 'expired' or (t.status = 'open' and t.expires_at <= now()))),
      ('trade_voided', t.voided_at,
       case when t.from_user = p_viewer then t.to_user else t.from_user end,
       t.status = 'voided')
  ) as x (kind, at, actor_id, shown)
  join public.vignettes mine
    on mine.id = case when t.from_user = p_viewer then t.give_vignette else t.get_vignette end
  join public.vignettes theirs
    on theirs.id = case when t.from_user = p_viewer then t.get_vignette else t.give_vignette end
  where p_viewer is not null
    and (t.from_user = p_viewer or t.to_user = p_viewer)
    and x.shown
    and x.actor_id is not null
    and public.trades_open()
    and public.notifications_open()
    and x.at > now() - interval '90 days'
    and x.at <= now()
    and not exists (
      select 1 from public.account_blocks k
      where (k.blocker_id = p_viewer and k.blocked_id = x.actor_id)
         or (k.blocker_id = x.actor_id and k.blocked_id = p_viewer)
    );
$$;

-- Le journal des push (chantier 40) : quatre sortes de plus, reliées à leur
-- échange, une fois chacune.
alter table public.push_social_events
  add column if not exists trade_id uuid references public.vignette_trades (id) on delete cascade;

alter table public.push_social_events drop constraint if exists push_social_events_kind_check;
alter table public.push_social_events add constraint push_social_events_kind_check
  check (kind in ('follow', 'follow_request', 'like', 'comment', 'followed_bento',
                  'trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired'));

alter table public.push_social_events drop constraint if exists push_social_events_shape;
alter table public.push_social_events add constraint push_social_events_shape check (
     (kind in ('follow', 'follow_request') and bento_id is null and comment_id is null and trade_id is null)
  or (kind in ('like', 'followed_bento') and bento_id is not null and comment_id is null and trade_id is null)
  or (kind = 'comment' and bento_id is not null and comment_id is not null and trade_id is null)
  or (kind in ('trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired')
      and trade_id is not null and bento_id is null and comment_id is null)
);

-- Deux échanges entre les deux mêmes comptes sont deux gestes.
drop index if exists public.push_social_events_once_per_gesture;
create unique index push_social_events_once_per_gesture
  on public.push_social_events (kind, recipient_id, actor_id, bento_id) nulls not distinct
  where kind <> 'comment' and trade_id is null;
create unique index if not exists push_social_events_once_per_trade
  on public.push_social_events (kind, trade_id) where trade_id is not null;

-- Écrit le journal et prévient le back-office. Jamais bloquant, comme les
-- déclencheurs du 40 : un push raté ne refuse pas un échange.
create or replace function public.push_trade_record(p_kind text, p_recipient uuid, p_actor uuid, p_trade uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then
    return;
  end if;
  insert into public.push_social_events (kind, recipient_id, actor_id, trade_id)
  values (p_kind, p_recipient, p_actor, p_trade)
  on conflict do nothing
  returning id into v_id;
  perform public.push_social_post(array_remove(array[v_id], null));
exception when others then
  raise warning 'push_trade_record(%, %) : %', p_kind, p_trade, sqlerrm;
end;
$$;

create or replace function public.push_social_verdict(p_event uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  e public.push_social_events;
  v_owner uuid;
  v_published timestamptz;
  v_accept_likes boolean;
  v_accept_comments boolean;
  v_status text;
begin
  select * into e from public.push_social_events where id = p_event;
  if not found then
    return 'missing';
  end if;

  -- Devenu un geste vers soi par une réclamation (D25).
  if e.actor_id = e.recipient_id then
    return 'undone';
  end if;

  if not public.notifications_open() then
    return 'disabled';
  end if;

  if exists (
    select 1 from public.account_blocks k
    where (k.blocker_id = e.recipient_id and k.blocked_id = e.actor_id)
       or (k.blocker_id = e.actor_id and k.blocked_id = e.recipient_id)
  ) then
    return 'blocked';
  end if;

  -- Les échanges (chantier 47) : l'état a pu changer avant l'envoi.
  if e.trade_id is not null then
    if not public.trades_open() then
      return 'disabled';
    end if;
    select t.status into v_status from public.vignette_trades t where t.id = e.trade_id;
    if v_status is distinct from (case e.kind
         when 'trade_offer' then 'open'
         when 'trade_accepted' then 'done'
         when 'trade_refused' then 'refused'
         when 'trade_expired' then 'expired'
       end) then
      return 'undone';
    end if;
    return null;
  end if;

  if e.bento_id is not null then
    select b.user_id, b.published_at, u.accept_likes, u.accept_comments
      into v_owner, v_published, v_accept_likes, v_accept_comments
    from public.bentos b
    join public.users u on u.id = b.user_id
    where b.id = e.bento_id;
  end if;

  if e.kind = 'like' then
    if not exists (
      select 1 from public.bento_likes l
      where l.bento_id = e.bento_id and l.user_id = e.actor_id
    ) then
      return 'undone';
    end if;
    if v_published is null or v_owner is distinct from e.recipient_id then
      return 'unpublished';
    end if;
    if not coalesce(v_accept_likes, false) then
      return 'setting';
    end if;
    return null;
  end if;

  if e.kind = 'comment' then
    select c.status into v_status
    from public.bento_comments c
    where c.id = e.comment_id;
    if not found then
      return 'undone';
    end if;
    if not coalesce((select a.comments_enabled from public.app_config a where a.id = 1), true) then
      return 'disabled';
    end if;
    if v_status <> 'visible' then
      return 'hidden';
    end if;
    if v_published is null or v_owner is distinct from e.recipient_id then
      return 'unpublished';
    end if;
    if not coalesce(v_accept_comments, false) then
      return 'setting';
    end if;
    return null;
  end if;

  if e.kind in ('follow', 'follow_request') then
    if not public.follows_open() then
      return 'disabled';
    end if;
    select f.status into v_status
    from public.account_follows f
    where f.follower_id = e.actor_id and f.followed_id = e.recipient_id;
    -- Une demande acceptée avant l'envoi : le suivi a déjà répondu.
    if v_status is null
       or (e.kind = 'follow_request' and v_status <> 'pending')
       or (e.kind = 'follow' and v_status <> 'accepted') then
      return 'undone';
    end if;
    return null;
  end if;

  -- `followed_bento` : toujours publié, toujours à lui, toujours suivi.
  if not public.follows_open() then
    return 'disabled';
  end if;
  if v_published is null or v_owner is distinct from e.actor_id then
    return 'unpublished';
  end if;
  if not exists (
    select 1 from public.account_follows f
    where f.follower_id = e.recipient_id
      and f.followed_id = e.actor_id
      and f.status = 'accepted'
  ) then
    return 'undone';
  end if;
  return null;
end;
$$;

-- Ce que le back-office écrit : trois colonnes de plus, l'échange, ce que le
-- destinataire donne et ce qu'il reçoit. Leur retour change : supprimées puis
-- recréées, dans cet ordre.
drop function if exists public.push_social_due();
drop function if exists public.push_social_take(uuid[]);
drop function if exists public.push_social_message(uuid[], integer);

create function public.push_social_message(p_ids uuid[], p_likes integer)
returns table (
  kind text,
  event_ids uuid[],
  recipient_id uuid,
  actor_id uuid,
  actor_pseudo text,
  bento_id uuid,
  bento_slug text,
  bento_owner_pseudo text,
  edition_title text,
  cases integer,
  comment_id uuid,
  comment_body text,
  likes integer,
  trade_id uuid,
  trade_give text,
  trade_get text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.kind,
         p_ids,
         e.recipient_id,
         e.actor_id,
         -- Un j'aime ne nomme personne (D2, D7 du 24).
         case when e.kind = 'like' then null else a.pseudo end,
         e.bento_id,
         b.slug,
         o.pseudo,
         ed.title,
         case when e.bento_id is null then null
              else (select count(*)::int from public.bento_items bi where bi.bento_id = e.bento_id) end,
         e.comment_id,
         c.body,
         case when e.kind = 'like' then p_likes end,
         e.trade_id,
         case when t.from_user = e.recipient_id then gv.name else rv.name end,
         case when t.from_user = e.recipient_id then rv.name else gv.name end
  from public.push_social_events e
  left join public.users a on a.id = e.actor_id
  left join public.bentos b on b.id = e.bento_id
  left join public.users o on o.id = b.user_id
  left join public.editions ed on ed.id = b.edition_id
  left join public.bento_comments c on c.id = e.comment_id
  left join public.vignette_trades t on t.id = e.trade_id
  left join public.vignettes gv on gv.id = t.give_vignette
  left join public.vignettes rv on rv.id = t.get_vignette
  where e.id = p_ids[1];
$$;

create function public.push_social_take(p_ids uuid[])
returns table (
  kind text,
  event_ids uuid[],
  recipient_id uuid,
  actor_id uuid,
  actor_pseudo text,
  bento_id uuid,
  bento_slug text,
  bento_owner_pseudo text,
  edition_title text,
  cases integer,
  comment_id uuid,
  comment_body text,
  likes integer,
  trade_id uuid,
  trade_give text,
  trade_get text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_id uuid;
  e public.push_social_events;
  v_verdict text;
begin
  foreach v_id in array coalesce(p_ids, '{}') loop
    select * into e from public.push_social_events where id = v_id;
    if not found then
      continue;
    end if;

    -- Les j'aime d'un même bento passent un par un, battement compris.
    if e.kind = 'like' then
      perform pg_advisory_xact_lock(hashtextextended('push_social_like:' || e.bento_id::text, 0));
    end if;

    select * into e from public.push_social_events where id = v_id for update;
    if e.sent_at is not null or e.skipped is not null then
      continue;
    end if;

    v_verdict := public.push_social_verdict(v_id);
    if v_verdict is not null then
      update public.push_social_events set skipped = v_verdict where id = v_id;
      continue;
    end if;

    if e.kind = 'like' and exists (
      select 1 from public.push_social_events s
      where s.bento_id = e.bento_id
        and s.kind = 'like'
        and s.sent_at > now() - interval '1 hour'
    ) then
      continue;
    end if;

    update public.push_social_events set sent_at = now() where id = v_id;
    return query select * from public.push_social_message(array[v_id], 1);
  end loop;
end;
$$;

create function public.push_social_due()
returns table (
  kind text,
  event_ids uuid[],
  recipient_id uuid,
  actor_id uuid,
  actor_pseudo text,
  bento_id uuid,
  bento_slug text,
  bento_owner_pseudo text,
  edition_title text,
  cases integer,
  comment_id uuid,
  comment_body text,
  likes integer,
  trade_id uuid,
  trade_give text,
  trade_get text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_bento uuid;
  v_ids uuid[];
  v_kept uuid[];
  v_id uuid;
  v_verdict text;
  v_likes int;
begin
  update public.push_social_events
  set skipped = 'expired'
  where sent_at is null and skipped is null
    and created_at < now() - interval '24 hours';

  -- Les j'aime : un push par bento, dès que le dernier a plus d'une heure.
  for v_bento in
    select distinct s.bento_id
    from public.push_social_events s
    where s.kind = 'like' and s.sent_at is null and s.skipped is null
  loop
    perform pg_advisory_xact_lock(hashtextextended('push_social_like:' || v_bento::text, 0));

    if exists (
      select 1 from public.push_social_events s
      where s.bento_id = v_bento and s.kind = 'like'
        and s.sent_at > now() - interval '1 hour'
    ) then
      continue;
    end if;

    select array_agg(w.id order by w.created_at) into v_ids
    from (
      select s.id, s.created_at
      from public.push_social_events s
      where s.bento_id = v_bento and s.kind = 'like'
        and s.sent_at is null and s.skipped is null
      for update
    ) w;

    v_kept := '{}';
    foreach v_id in array coalesce(v_ids, '{}') loop
      v_verdict := public.push_social_verdict(v_id);
      if v_verdict is null then
        v_kept := v_kept || v_id;
      else
        update public.push_social_events set skipped = v_verdict where id = v_id;
      end if;
    end loop;

    if cardinality(v_kept) = 0 then
      continue;
    end if;

    update public.push_social_events set sent_at = now() where id = any (v_kept);
    select count(distinct s.actor_id)::int into v_likes
    from public.push_social_events s
    where s.id = any (v_kept);

    return query select * from public.push_social_message(v_kept, v_likes);
  end loop;

  -- Les autres sortes, que le déclencheur n'a pas pu passer.
  select array_agg(s.id order by s.created_at) into v_ids
  from public.push_social_events s
  where s.kind <> 'like' and s.sent_at is null and s.skipped is null
    and s.created_at < now() - interval '1 minute';

  return query select * from public.push_social_take(v_ids);
end;
$$;

-- ─── 10. Le récap Discord et le compteur de succès ───────────────────────

create or replace function public.daily_recap_trade_counts(p_at timestamptz default now())
returns table (remote bigint, live bigint, trades_open boolean)
language sql
stable
set search_path = ''
as $$
  select count(*) filter (where t.mode = 'remote'),
         count(*) filter (where t.mode = 'live'),
         public.trades_open()
  from public.vignette_trades t
  where t.status = 'done'
    and t.closed_at > p_at - interval '24 hours'
    and t.closed_at <= p_at;
$$;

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
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
  select * into v_codes from public.daily_recap_code_counts(p_at);
  select * into v_trades from public.daily_recap_trade_counts(p_at);
  v_figures := jsonb_build_object(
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
      v_months[extract(month from v_local)::int]),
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

alter table public.achievements drop constraint if exists achievements_counter_check;
alter table public.achievements add constraint achievements_counter_check
  check (counter in (
    'bentos_published', 'edition_bentos_published', 'items_validated', 'same_item_bentos',
    'followers', 'comments', 'account_days', 'distinct_vignettes', 'complete_boxes', 'trades'
  ));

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
    and public.trades_open();
$$;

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
  order by a.position, a.key;
$$;

-- ─── 11. Les gestes du back-office (§6) ──────────────────────────────────

-- Chaque exemplaire revient à son propriétaire, avec sa provenance et sa date
-- d'avant. Refusé si l'un des deux est reparti, ou n'existe plus.
create or replace function public.admin_void_trade(p_trade uuid, p_reason text, p_admin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.vignette_trades;
  v_back integer;
begin
  select * into t from public.vignette_trades x where x.id = p_trade;
  if not found then
    raise exception 'vignette_trades : échange introuvable' using errcode = '22023';
  end if;
  perform public.trade_lock(t.from_user, t.to_user);
  select * into t from public.vignette_trades x where x.id = p_trade for update;
  if t.status <> 'done' then
    raise exception 'vignette_trades : seul un échange fait s''annule' using errcode = '22023';
  end if;

  perform 1
  from public.vignette_copies c
  where c.id in (t.give_copy, t.get_copy)
  for update;
  select count(*) into v_back
  from public.vignette_copy_moves m
  join public.vignette_copies c on c.id = m.copy_id
  where m.trade_id = t.id
    and m.undone_at is null
    and c.revoked_at is null
    and c.user_id = m.to_user
    and m.from_user is not null
    and not exists (
      select 1 from public.vignette_copy_moves later
      where later.copy_id = m.copy_id and later.undone_at is null and later.moved_at > m.moved_at
    );
  if v_back <> 2 then
    raise exception 'vignette_trades : un des deux exemplaires est reparti ou n''existe plus'
      using errcode = '22023';
  end if;

  update public.vignette_copies c
  set user_id = m.from_user, source = m.prev_source, obtained_at = m.prev_obtained_at, seen_at = now()
  from public.vignette_copy_moves m
  where m.trade_id = t.id and m.copy_id = c.id;
  update public.vignette_copy_moves m set undone_at = now() where m.trade_id = t.id;
  update public.vignette_trades x
  set status = 'voided', voided_at = now(), voided_by = btrim(p_admin), void_reason = btrim(p_reason)
  where x.id = t.id;
end;
$$;

-- Couper l'échange d'un compte ferme aussi ce qu'il avait en cours.
create or replace function public.admin_set_trade_ban(p_user uuid, p_on boolean, p_reason text, p_admin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.users u where u.id = p_user) then
    raise exception 'vignette_trades : compte introuvable' using errcode = '22023';
  end if;
  if p_on then
    insert into public.vignette_trade_bans (user_id, reason, created_by)
    values (p_user, btrim(p_reason), btrim(p_admin))
    on conflict (user_id) do nothing;
    perform public.trades_close_for(p_user);
  else
    delete from public.vignette_trade_bans b where b.user_id = p_user;
  end if;
end;
$$;

-- ─── 12. La récupération d'un compte (§3.9) ──────────────────────────────
--
-- Reprises de `20261213200000_recuperation_compte.sql` (chantier 50), qui ne
-- connaissait ni les échanges, ni les légendaires d'un salon.

-- Les échanges s'ajoutent, et les capsules passent en premier : rangées après
-- les abonnés, elles faisaient échouer la récupération dès que les deux
-- profils avaient gagné le même succès, collection allumée.
create or replace function public.absorb_profile(p_source uuid, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.users%rowtype;
  v_target public.users%rowtype;
  v_has_primary boolean;
  v_bento  record;
  v_slug   text;
  v_base   text;
  v_suffix text;
  v_n      int;
  v_paths  jsonb := '[]'::jsonb;
begin
  select u.* into strict v_source from public.users u where u.id = p_source;
  select u.* into strict v_target from public.users u where u.id = p_target;

  v_has_primary := exists (
    select 1 from public.bentos b where b.user_id = p_target and b.is_primary
  );

  -- 1. Les exemplaires et les capsules, avant tout le reste : un bento, un
  --    abonné ou un succès qui arrive donne à la cible les capsules qui lui
  --    manquent, et elles se heurteraient à celles-ci (`capsules_week_key`,
  --    `capsules_achievement_key`). Un seul des deux profils en a : il faut un
  --    compte gardé (D6 du 43).
  update public.vignette_copies c
  set user_id = p_target
  where c.user_id = p_source;

  update public.capsules c
  set user_id = p_target
  where c.user_id = p_source;

  -- Les échanges (chantier 47) : ceux qu'il a proposés et reçus, ouverts
  -- ou finis, l'histoire de ses exemplaires, et l'échange que l'équipe lui
  -- a coupé. Sans cela, la suppression de la source les fermerait, et
  -- récupérer son compte rendrait l'échange à qui ne l'a plus.
  update public.vignette_trades t
  set from_user = p_target
  where t.from_user = p_source;

  update public.vignette_trades t
  set to_user = p_target
  where t.to_user = p_source;

  update public.vignette_copy_moves m
  set from_user = p_target
  where m.from_user = p_source;

  update public.vignette_copy_moves m
  set to_user = p_target
  where m.to_user = p_source;

  insert into public.vignette_trade_bans (user_id, reason, created_at, created_by)
  select p_target, b.reason, b.created_at, b.created_by
  from public.vignette_trade_bans b
  where b.user_id = p_source
  on conflict (user_id) do nothing;

  -- 2. Les bentos, un par un : chacun prend un slug libre chez la cible.
  for v_bento in
    select b.id, b.slug, b.is_primary, b.published_at
    from public.bentos b
    where b.user_id = p_source
    order by b.is_primary desc, b.created_at
  loop
    v_slug := v_bento.slug;
    v_n := 1;
    while exists (
      select 1 from public.bentos b where b.user_id = p_target and b.slug = v_slug
    ) loop
      v_n := v_n + 1;
      v_suffix := '-' || v_n;
      v_base := rtrim(left(v_bento.slug, 40 - length(v_suffix)), '-');
      v_slug := v_base || v_suffix;
    end loop;

    update public.bentos
    set user_id = p_target,
        slug = v_slug,
        is_primary = v_bento.is_primary and not v_has_primary
    where id = v_bento.id;

    if v_bento.is_primary and not v_has_primary then
      v_has_primary := true;
    end if;

    if v_bento.published_at is not null then
      v_paths := v_paths
        || jsonb_build_array('/u/' || lower(v_source.pseudo) || '/' || v_bento.slug,
                             '/u/' || lower(v_target.pseudo) || '/' || v_slug);
    end if;
  end loop;

  -- 3. Les abonnés : ceux de la source deviennent ceux de la cible, sans
  --    elle-même ; un abonnement accepté l'emporte sur une demande.
  delete from public.account_follows f
  where (f.follower_id = p_target and f.followed_id = p_source)
     or (f.follower_id = p_source and f.followed_id = p_target);

  insert into public.account_follows (follower_id, followed_id, status, created_at, accepted_at)
  select f.follower_id, p_target, f.status, f.created_at, f.accepted_at
  from public.account_follows f
  where f.followed_id = p_source
  on conflict (follower_id, followed_id) do update
    set status = case when excluded.status = 'accepted' then 'accepted'
                      else public.account_follows.status end,
        accepted_at = coalesce(public.account_follows.accepted_at, excluded.accepted_at);

  insert into public.account_follows (follower_id, followed_id, status, created_at, accepted_at)
  select p_target, f.followed_id, f.status, f.created_at, f.accepted_at
  from public.account_follows f
  where f.follower_id = p_source and f.followed_id <> p_target
  on conflict (follower_id, followed_id) do nothing;

  -- 4. Les commentaires écrits.
  update public.bento_comments c
  set author_id = p_target
  where c.author_id = p_source;

  -- 5. Les succès, réunis.
  insert into public.account_achievements (user_id, key, unlocked_at)
  select p_target, a.key, a.unlocked_at
  from public.account_achievements a
  where a.user_id = p_source
  on conflict (user_id, key) do nothing;

  -- 6. Les liens sociaux : ceux de la cible, à défaut ceux de la source.
  insert into public.account_links (user_id, instagram, tiktok, updated_at)
  select p_target, l.instagram, l.tiktok, l.updated_at
  from public.account_links l
  where l.user_id = p_source
  on conflict (user_id) do nothing;

  -- 7. Les anciens pseudos de la source.
  update public.pseudo_history h
  set user_id = p_target
  where h.user_id = p_source;

  -- 8. Le tampon d'invité et la date de réclamation.
  update public.users
  set guest_badge_at = coalesce(guest_badge_at, v_source.guest_badge_at),
      claimed_at = coalesce(claimed_at, v_source.claimed_at)
  where id = p_target;

  -- 9. La source disparaît ; son pseudo mène à la cible pour toujours, et
  --    lui reste réservé.
  delete from public.users where id = p_source;

  insert into public.pseudo_history (pseudo, user_id)
  values (v_source.pseudo, p_target);

  return v_paths
    || jsonb_build_array('/u/' || lower(v_source.pseudo),
                         '/u/' || lower(v_target.pseudo),
                         '/sitemap.xml');
end;
$$;

comment on function public.absorb_profile(uuid, uuid) is
  'Fond un profil dans un autre, qui garde son pseudo, ses réglages et son '
  'bento principal, puis supprime le premier. Les échanges suivent. Rend les '
  'pages web à revalider. Interne : claim_guest_profile.';

-- S'ajoutent les légendaires déjà reçues (46) : sans elles, un compte
-- récupéré aurait droit deux fois à la même.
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
end;
$$;

comment on function public.carry_account_rows(uuid, uuid) is
  'Passe d''un compte à un autre ce qui pointe vers auth.users : cœurs, '
  'blocages, propositions, signalements, codes mis de côté, légendaires déjà '
  'reçues. Interne : claim_guest_profile, pour un compte récupéré.';

-- ─── 13. Droits ──────────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à
-- `anon` et `authenticated` par ses droits par défaut.

revoke all on function public.trades_open() from public, anon, authenticated;
revoke all on function public.vignette_trades_guard() from public, anon, authenticated;
revoke all on function public.vignette_copies_guard() from public, anon, authenticated;
revoke all on function public.absorb_profile(uuid, uuid) from public, anon, authenticated;
revoke all on function public.carry_account_rows(uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_spares(uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_day_start() from public, anon, authenticated;
revoke all on function public.trades_done_today(uuid) from public, anon, authenticated;
revoke all on function public.trade_refusal(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.trade_spare_refusal(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_lock(uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_vignette(uuid) from public, anon, authenticated;
revoke all on function public.trade_row(uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_complete(uuid) from public, anon, authenticated;
revoke all on function public.live_trade_refusal(public.vignette_trades, uuid) from public, anon, authenticated;
revoke all on function public.live_trade_choices(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.trade_history_name(uuid) from public, anon, authenticated;
revoke all on function public.trades_close_for(uuid, uuid) from public, anon, authenticated;
revoke all on function public.account_blocks_close_trades() from public, anon, authenticated;
revoke all on function public.trades_sweep() from public, anon, authenticated;
revoke all on function public.push_trade_record(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.notification_events_v2(uuid) from public, anon, authenticated;
revoke all on function public.push_social_verdict(uuid) from public, anon, authenticated;
revoke all on function public.push_social_message(uuid[], integer) from public, anon, authenticated;
revoke all on function public.daily_recap_trade_counts(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_figures(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_text(timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.achievement_events(uuid) from public, anon, authenticated;
revoke all on function public.trade_partners(uuid) from public, anon, authenticated;
revoke all on function public.trade_offers(uuid) from public, anon, authenticated;
revoke all on function public.propose_trade(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.answer_trade(uuid, boolean) from public, anon, authenticated;
revoke all on function public.cancel_trade(uuid) from public, anon, authenticated;
revoke all on function public.my_trades() from public, anon, authenticated;
revoke all on function public.my_trade(uuid) from public, anon, authenticated;
revoke all on function public.start_live_trade(uuid) from public, anon, authenticated;
revoke all on function public.read_live_trade(text) from public, anon, authenticated;
revoke all on function public.choose_live_trade(text, uuid) from public, anon, authenticated;
revoke all on function public.confirm_live_trade(uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_vignette_history(uuid) from public, anon, authenticated;
revoke all on function public.my_collection_export() from public, anon, authenticated;
revoke all on function public.register_push_token(text, text) from public, anon, authenticated;
revoke all on function public.push_social_take(uuid[]) from public, anon, authenticated;
revoke all on function public.push_social_due() from public, anon, authenticated;
revoke all on function public.admin_void_trade(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_set_trade_ban(uuid, boolean, text, text) from public, anon, authenticated;

grant execute on function public.trade_partners(uuid) to authenticated;
grant execute on function public.trade_offers(uuid) to authenticated;
grant execute on function public.propose_trade(uuid, uuid, uuid) to authenticated;
grant execute on function public.answer_trade(uuid, boolean) to authenticated;
grant execute on function public.cancel_trade(uuid) to authenticated;
grant execute on function public.my_trades() to authenticated;
grant execute on function public.my_trade(uuid) to authenticated;
grant execute on function public.start_live_trade(uuid) to authenticated;
grant execute on function public.read_live_trade(text) to authenticated;
grant execute on function public.choose_live_trade(text, uuid) to authenticated;
grant execute on function public.confirm_live_trade(uuid, uuid) to authenticated;
grant execute on function public.my_vignette_history(uuid) to authenticated;
grant execute on function public.my_collection_export() to authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.achievement_catalogue() to anon, authenticated;
grant execute on function public.push_social_take(uuid[]) to service_role;
grant execute on function public.push_social_due() to service_role;
grant execute on function public.admin_void_trade(uuid, text, text) to service_role;
grant execute on function public.admin_set_trade_ban(uuid, boolean, text, text) to service_role;
