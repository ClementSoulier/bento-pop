-- ─────────────────────────────────────────────────────────────────────────
-- Les codes : la saison de l'épisode
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 45, après la mise en service. Cf. `docs/UX-45-CODES.md`, D25.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les codes
-- (`20261211100000_codes.sql`).
--
-- ─── Pourquoi ─────────────────────────────────────────────────────────
--
-- Sur le site, les numéros d'épisode recommencent à chaque saison : il y a
-- deux épisodes 11, un par saison. Le code ne recopiait que le numéro, et
-- « Code de l'épisode 11 » reste pour toujours dans l'album. Il recopie
-- aussi la saison, et l'app dit « Code de l'épisode 11, saison 2 ».
--
-- ─── Ce que cette migration pose ──────────────────────────────────────
--
--   1. la colonne `vignette_codes.episode_season`, vide pour une carte ;
--   2. la saison figée comme le numéro une fois le code ouvert ;
--   3. la saison dans ce que l'app lit : l'aperçu et l'usage d'un code, la
--      remise, le catalogue ;
--   4. la saison dans les gestes et le suivi du back-office, et dans la
--      provenance que la création d'un code écrit sur sa vignette ;
--   5. la saison dans la ligne des codes du récap Discord.
--
-- ─── Compatible avec les versions publiées ────────────────────────────
--
-- La 2.0.0 n'appelle aucune de ces fonctions. Le back-office d'avant crée
-- encore un code : la saison est le dernier argument, vide par défaut.
-- Quatre fonctions sont supprimées puis recréées, leur retour ou leurs
-- arguments changeant : `my_code_claims`, `collection_catalogue`,
-- `admin_code_stats`, `admin_create_episode_code`.
--
-- ─── Des écritures de données ─────────────────────────────────────────
--
-- Aucune : une colonne vide.
--
-- ─── Appliquée par ────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-codes.sql`.

-- ─── 1. La colonne ────────────────────────────────────────────────────

alter table public.vignette_codes
  add column if not exists episode_season integer;

alter table public.vignette_codes drop constraint if exists vignette_codes_season_shape;
alter table public.vignette_codes add constraint vignette_codes_season_shape check (
  episode_season is null or (episode_season >= 1 and kind = 'episode')
);

comment on column public.vignette_codes.episode_season is
  'La saison de l''épisode sur le site (`landing_show_episodes.season`) : les '
  'numéros recommencent à chaque saison (D25). Vide pour une carte.';

-- ─── 2. Le garde-fou : la saison se fige avec le numéro ───────────────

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
    if v_rarity = 'legendary' then
      raise exception 'vignette_codes : une légendaire arrive avec son numéro, au chantier 46'
        using errcode = '22023';
    end if;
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

-- ─── 3. Ce que lit l'app ──────────────────────────────────────────────
--
-- `vignette_code_attempt` du 45, la saison en plus dans ce qu'il dit du code.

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

  v_about := jsonb_build_object(
    'kind', v_code.kind,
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
  insert into public.vignette_copies (vignette_id, user_id, source, obtained_at)
  values (v_code.vignette_id, p_uid, 'code', clock_timestamp())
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

-- La remise, la saison en plus dans ce qu'elle rend.
drop function if exists public.my_code_claims();
create function public.my_code_claims()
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
    select c.id, k.vignette_id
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
    insert into public.vignette_copies (vignette_id, user_id, source, obtained_at)
    values (v_claim.vignette_id, v_uid, 'code', v_at)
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

-- Le catalogue, la saison de l'épisode à côté de son numéro.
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
  code_ends_at timestamptz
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
         v.code_episode_season, v.code_episode_number, v.code_opens_at, v.code_ends_at
  from shown s
  join cases v on v.series_id = s.id
  where public.collection_open()
  order by s.position, s.name, s.id, v.number;
$$;

-- ─── 4. Le back-office ────────────────────────────────────────────────

-- « Code de l'épisode 11, saison 2 » : ce que la création d'un code écrit
-- sur une vignette sans provenance. Le back-office l'écrit pareil
-- (`autoProvenance`, `apps/admin/src/lib/codes.ts`).
create or replace function public.episode_code_provenance(p_season integer, p_number integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_number is null then 'Code d''un épisode'
    when p_season is null then 'Code de l''épisode ' || p_number
    else 'Code de l''épisode ' || p_number || ', saison ' || p_season
  end;
$$;

-- Créer un code : la saison en dernier, vide par défaut, pour le
-- back-office d'avant.
drop function if exists public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz);
drop function if exists public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz, integer);
create function public.admin_create_episode_code(
  p_word text,
  p_vignette uuid,
  p_episode_id uuid,
  p_episode_number integer,
  p_episode_title text,
  p_admin text,
  p_opens_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_episode_season integer default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_word text := public.episode_code_word(p_word);
  v_opens timestamptz := coalesce(p_opens_at, now());
  v_id uuid;
begin
  if v_word is null then
    raise exception 'vignette_codes : le mot fait de 4 à 12 lettres sans accent ou chiffres'
      using errcode = '22023';
  end if;
  if exists (select 1 from public.vignette_codes k where k.code_hash = public.guest_code_hash(v_word)) then
    raise exception 'vignette_codes : ce mot a déjà servi'
      using errcode = '22023';
  end if;
  if exists (
    select 1 from public.vignette_codes k
    where k.vignette_id = p_vignette and k.kind = 'episode' and k.cut_at is null
  ) then
    raise exception 'vignette_codes : cette vignette a déjà son code'
      using errcode = '22023';
  end if;
  if exists (
    select 1 from public.vignette_codes k
    where k.episode_id = p_episode_id and k.kind = 'episode' and k.cut_at is null
  ) then
    raise exception 'vignette_codes : cet épisode a déjà son code'
      using errcode = '22023';
  end if;

  insert into public.vignette_codes (
    kind, code_hash, word, vignette_id, episode_id, episode_season, episode_number,
    episode_title, opens_at, ends_at, created_by
  )
  values (
    'episode', public.guest_code_hash(v_word), v_word, p_vignette, p_episode_id, p_episode_season,
    p_episode_number, btrim(p_episode_title), v_opens, coalesce(p_ends_at, public.episode_code_default_end(v_opens)),
    btrim(p_admin)
  )
  returning id into v_id;

  update public.vignettes v
  set provenance = public.episode_code_provenance(p_episode_season, p_episode_number)
  where v.id = p_vignette and v.provenance is null;
  return v_id;
end;
$$;

create or replace function public.admin_update_episode_code(
  p_code uuid,
  p_word text default null,
  p_vignette uuid default null,
  p_opens_at timestamptz default null,
  p_ends_at timestamptz default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code public.vignette_codes;
  v_word text;
begin
  select * into v_code from public.vignette_codes k where k.id = p_code and k.kind = 'episode' for update;
  if not found then
    raise exception 'vignette_codes : code d''épisode introuvable'
      using errcode = '22023';
  end if;

  if p_word is not null then
    v_word := public.episode_code_word(p_word);
    if v_word is null then
      raise exception 'vignette_codes : le mot fait de 4 à 12 lettres sans accent ou chiffres'
        using errcode = '22023';
    end if;
    if exists (
      select 1 from public.vignette_codes k
      where k.code_hash = public.guest_code_hash(v_word) and k.id <> p_code
    ) then
      raise exception 'vignette_codes : ce mot a déjà servi'
        using errcode = '22023';
    end if;
  end if;
  if p_vignette is not null and p_vignette is distinct from v_code.vignette_id
     and exists (
       select 1 from public.vignette_codes k
       where k.vignette_id = p_vignette and k.kind = 'episode' and k.cut_at is null
     ) then
    raise exception 'vignette_codes : cette vignette a déjà son code'
      using errcode = '22023';
  end if;

  update public.vignette_codes k
  set word = coalesce(v_word, k.word),
      code_hash = case when v_word is null then k.code_hash else public.guest_code_hash(v_word) end,
      vignette_id = coalesce(p_vignette, k.vignette_id),
      opens_at = coalesce(p_opens_at, k.opens_at),
      ends_at = coalesce(p_ends_at, k.ends_at)
  where k.id = p_code;

  if p_vignette is not null then
    update public.vignettes v
    set provenance = public.episode_code_provenance(v_code.episode_season, v_code.episode_number)
    where v.id = p_vignette and v.provenance is null;
  end if;
end;
$$;

drop function if exists public.admin_code_stats();
create function public.admin_code_stats()
returns table (
  code_id uuid,
  word text,
  vignette_id uuid,
  episode_id uuid,
  episode_season integer,
  episode_number integer,
  episode_title text,
  opens_at timestamptz,
  ends_at timestamptz,
  cut_at timestamptz,
  cut_reason text,
  created_at timestamptz,
  created_by text,
  used integer,
  waiting integer,
  first_used_at timestamptz,
  last_used_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, k.word, k.vignette_id, k.episode_id, k.episode_season, k.episode_number,
         k.episode_title, k.opens_at, k.ends_at, k.cut_at, k.cut_reason, k.created_at, k.created_by,
         (count(c.id) filter (where c.delivered_at is not null))::integer,
         (count(c.id) filter (where c.delivered_at is null))::integer,
         min(c.claimed_at), max(c.claimed_at)
  from public.vignette_codes k
  left join public.vignette_code_claims c on c.code_id = k.id
  where k.kind = 'episode'
  group by k.id
  order by k.created_at desc, k.id;
$$;

-- ─── 5. Le récap Discord ──────────────────────────────────────────────
--
-- « 🔑 Vignettes par code : 14 (épisode 11 de la saison 2 : 12, cartes : 2) ».

create or replace function public.daily_recap_code_counts(p_at timestamptz default now())
returns table (
  given           bigint,
  set_aside       bigint,
  by_episode      jsonb,
  collection_open boolean
)
language sql
stable
set search_path = ''
as $$
  with d as (
    select k.kind, k.episode_season, k.episode_number
    from public.vignette_code_claims c
    join public.vignette_codes k on k.id = c.code_id
    where c.delivered_at > p_at - interval '24 hours'
      and c.delivered_at <= p_at
  )
  select
    (select count(*) from d),
    (select count(*) from public.vignette_code_claims c
      where c.claimed_at > p_at - interval '24 hours'
        and c.claimed_at <= p_at
        and c.delivered_at is distinct from c.claimed_at),
    (select coalesce(jsonb_agg(jsonb_build_array(g.label, g.n) order by g.n desc, g.label), '[]'::jsonb)
       from (
         select case when d.kind = 'card' then 'cartes'
                     when d.episode_number is null then 'épisode sans numéro'
                     when d.episode_season is null then 'épisode ' || d.episode_number
                     else 'épisode ' || d.episode_number || ' de la saison ' || d.episode_season end as label,
                count(*) as n
         from d
         group by 1
       ) g),
    public.collection_open();
$$;

-- ─── Les droits ───────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à
-- `anon` et `authenticated` par des privilèges par défaut.

revoke all on function public.vignette_codes_guard() from public, anon, authenticated;
revoke all on function public.vignette_code_attempt(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.my_code_claims() from public, anon, authenticated;
revoke all on function public.collection_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.episode_code_provenance(integer, integer) from public, anon, authenticated;
revoke all on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz, integer)
  from public, anon, authenticated;
revoke all on function public.admin_update_episode_code(uuid, text, uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.admin_code_stats() from public, anon, authenticated;
revoke all on function public.daily_recap_code_counts(timestamptz) from public, anon, authenticated;

grant execute on function public.collection_catalogue(uuid) to anon, authenticated;
grant execute on function public.my_code_claims() to authenticated;
grant execute on function public.episode_code_provenance(integer, integer) to service_role;
grant execute on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz, integer)
  to service_role;
grant execute on function public.admin_update_episode_code(uuid, text, uuid, timestamptz, timestamptz)
  to service_role;
grant execute on function public.admin_code_stats() to service_role;

comment on function public.my_code_claims() is
  'Chantier 45 (§6.4, D15) : remet au compte gardé ses codes mis de côté et '
  'rend ce qui vient d''être remis.';
comment on function public.collection_catalogue(uuid) is
  'Chantiers 43 à 45 : les séries sorties et leurs vignettes, plus les séries '
  'retirées que possède le compte donné ; la vignette d''une édition à venir '
  'et celle d''un épisode dont aucun code ne s''est ouvert masquées (D3 du 44, '
  'D16 du 45) ; rien collection éteinte.';
comment on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz, integer) is
  'Chantier 45 (§6.7) : crée le code d''un épisode. Back-office seulement.';
comment on function public.admin_code_stats() is
  'Chantier 45 (§6.7) : le suivi des codes d''épisode. Back-office seulement.';
comment on function public.episode_code_provenance(integer, integer) is
  'Chantier 45 (D25) : « Code de l''épisode 11, saison 2 », la provenance '
  'd''une vignette d''épisode. Interne et back-office.';

notify pgrst, 'reload schema';

-- ─── Contrôle ─────────────────────────────────────────────────────────
-- En production, en lecture seule : `apps/mobile/scripts/check-codes.sql`.
