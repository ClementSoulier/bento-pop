-- ─────────────────────────────────────────────────────────────────────────
-- Les codes
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 45, lot 1. Cf. `docs/UX-45-CODES.md`, §6 et §14.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les
-- capsules (`20261209200000_capsules.sql`).
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur `codes_enabled`, allumé par défaut, qui ne compte que
--      la collection allumée (§6.6, D17) ;
--   2. la table des codes : le code d'épisode, un mot dit à l'antenne, et la
--      carte à usage unique du 46 ; leurs garde-fous (§6.1, D1, D2, D7 à
--      D10) ;
--   3. la table des usages, qui garde aussi les codes mis de côté par un
--      compte pas encore gardé (§6.1, §6.4, D3) ;
--   4. l'heure de reprise après dix essais ratés, le plafond étant celui des
--      codes d'invité (§6.3, D11) ;
--   5. prévisualiser et utiliser un code, et les refus (§6.2, §6.3, D12,
--      D13, D23) ;
--   6. la remise des codes mis de côté au compte gardé (§6.4, D15) ;
--   7. le catalogue, qui masque la vignette d'épisode dont aucun code ne
--      s'est ouvert et dit la date de son code (§6.5, D4, D16) ;
--   8. les gestes du back-office : créer, changer, couper un code, le suivi
--      (§6.7, D6, D18, D21) ;
--   9. le récap Discord : les vignettes données par code, par épisode, et
--      celles en attente d'un compte gardé (§6.8, D19).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0, avec ou sans la mise à jour du 42, ne lit aucune table neuve ni
-- aucune des fonctions changées. Aucun push, aucune ligne de Notifs (D19).
--
-- ─── Après les capsules ──────────────────────────────────────────────────
--
-- `collection_catalogue` est supprimée puis recréée, son retour gagnant
-- trois colonnes : seule la 2.5, pas encore publiée, la lit. `daily_recap_figures`
-- et `daily_recap_text`, celles du 44, sont redéfinies, mêmes signatures.
-- Le plafond des essais reprend `guest_claim_attempts` et
-- `guest_claim_too_many` du 35 sans les changer ; l'empreinte d'un code
-- reprend `guest_code_hash`.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : deux tables vides, un interrupteur.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-codes.sql`.

-- ─── 1. L'interrupteur (§6.6, D17) ───────────────────────────────────────

alter table public.app_config
  add column if not exists codes_enabled boolean not null default true;

comment on column public.app_config.codes_enabled is
  'Chantier 45 (§6.6) : les codes. Ne compte que la collection allumée ; '
  'éteints, aucun code ne marche ni ne se met de côté, ceux déjà mis de côté '
  'arrivent quand même.';

create or replace function public.codes_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.collection_open()
     and coalesce((select c.codes_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. Les codes (§6.1) ─────────────────────────────────────────────────
--
-- Le code d'épisode porte un mot, gardé en clair pour le back-office (D9),
-- son empreinte, l'épisode du site recopié (D5) et sa fenêtre. La carte du
-- 46 ne garde que son empreinte, sans épisode, sans fin obligée. Une
-- empreinte ne revient jamais, même code coupé (D8) : `guest_code_hash` lit
-- O comme 0, I et L comme 1 (D1).

create table if not exists public.vignette_codes (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('episode', 'card')),
  code_hash bytea not null,
  word text,
  vignette_id uuid not null references public.vignettes (id) on delete restrict,
  episode_id uuid,
  episode_number integer check (episode_number is null or episode_number >= 0),
  episode_title text
    check (episode_title is null or (episode_title = btrim(episode_title) and char_length(episode_title) between 1 and 200)),
  opens_at timestamptz not null default now(),
  ends_at timestamptz,
  cut_at timestamptz,
  cut_reason text
    check (cut_reason is null or (cut_reason = btrim(cut_reason) and char_length(cut_reason) between 1 and 200)),
  created_at timestamptz not null default now(),
  created_by text not null
    check (created_by = btrim(created_by) and char_length(created_by) between 1 and 200),
  constraint vignette_codes_hash_key unique (code_hash),
  constraint vignette_codes_kind_shape check (
    case kind
      when 'episode' then word is not null and episode_id is not null
        and episode_title is not null and ends_at is not null
      when 'card' then word is null and episode_id is null
        and episode_number is null and episode_title is null
      else false
    end
  ),
  -- Le mot : de 4 à 12 lettres sans accent ou chiffres, en capitales (D10),
  -- et son empreinte est la sienne.
  constraint vignette_codes_word_shape check (
    word is null or (word ~ '^[A-Z0-9]{4,12}$' and code_hash = public.guest_code_hash(word))
  ),
  constraint vignette_codes_window check (ends_at is null or ends_at > opens_at),
  constraint vignette_codes_cut_shape check ((cut_at is null) = (cut_reason is null))
);

-- Un code d'épisode vivant par vignette et par épisode (D7) ; un code coupé
-- laisse la place à un autre.
create unique index if not exists vignette_codes_episode_vignette_live
  on public.vignette_codes (vignette_id)
  where kind = 'episode' and cut_at is null;
create unique index if not exists vignette_codes_episode_live
  on public.vignette_codes (episode_id)
  where kind = 'episode' and cut_at is null;
create index if not exists vignette_codes_vignette_idx
  on public.vignette_codes (vignette_id);

alter table public.vignette_codes enable row level security;
revoke all on table public.vignette_codes from anon, authenticated;

-- Un code d'épisode donne une vignette d'une série d'épisode ; une carte,
-- celle de n'importe quelle série sauf une édition, jamais une légendaire
-- tant que le 46 ne pose pas leurs numéros. Une fois ouvert, un code garde
-- son mot, sa vignette, son épisode et son ouverture ; fini, sa fenêtre ;
-- coupé, il le reste.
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
       and (new.code_hash, new.word, new.vignette_id, new.episode_id, new.episode_number,
            new.episode_title, new.opens_at)
           is distinct from
           (old.code_hash, old.word, old.vignette_id, old.episode_id, old.episode_number,
            old.episode_title, old.opens_at) then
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

drop trigger if exists vignette_codes_guard on public.vignette_codes;
create trigger vignette_codes_guard
  before insert or update on public.vignette_codes
  for each row
  execute function public.vignette_codes_guard();

-- Une série qui porte des codes d'épisode reste une série d'épisode ; celle
-- qui porte des cartes ne devient pas une série d'édition.
create or replace function public.vignette_series_codes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind <> 'episode' and old.kind = 'episode'
     and exists (
       select 1 from public.vignette_codes k
       join public.vignettes v on v.id = k.vignette_id
       where v.series_id = new.id and k.kind = 'episode'
     ) then
    raise exception 'vignette_series : une série qui porte des codes d''épisode reste une série d''épisode'
      using errcode = '22023';
  end if;
  if new.kind = 'edition' and old.kind <> 'edition'
     and exists (
       select 1 from public.vignette_codes k
       join public.vignettes v on v.id = k.vignette_id
       where v.series_id = new.id and k.kind = 'card'
     ) then
    raise exception 'vignette_series : une série qui porte des cartes ne devient pas une série d''édition'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_series_codes_guard on public.vignette_series;
create trigger vignette_series_codes_guard
  before update of kind on public.vignette_series
  for each row
  execute function public.vignette_series_codes_guard();

-- ─── 3. Les usages, et les codes mis de côté (§6.1, §6.4) ────────────────
--
-- Une ligne par compte et par code ; une seule par carte, quel que soit le
-- compte. Le compte est celui d'`auth.users` : un compte anonyme, même sans
-- profil, peut mettre un code de côté (D3). `delivered_at` dit la remise,
-- `copy_id` l'exemplaire, qui peut disparaître avec son profil.

create table if not exists public.vignette_code_claims (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.vignette_codes (id) on delete restrict,
  -- Recopiée du code par le garde-fou : elle porte l'index d'une carte.
  code_kind text not null check (code_kind in ('episode', 'card')),
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  copy_id uuid references public.vignette_copies (id) on delete set null,
  delivered_at timestamptz,
  constraint vignette_code_claims_once unique (code_id, user_id),
  constraint vignette_code_claims_delivery check (copy_id is null or delivered_at is not null)
);

create unique index if not exists vignette_code_claims_card_once
  on public.vignette_code_claims (code_id)
  where code_kind = 'card';
create index if not exists vignette_code_claims_user_idx
  on public.vignette_code_claims (user_id);
create index if not exists vignette_code_claims_waiting_idx
  on public.vignette_code_claims (user_id)
  where delivered_at is null;

alter table public.vignette_code_claims enable row level security;
revoke all on table public.vignette_code_claims from anon, authenticated;

-- La sorte du code se recopie ; un usage ne change ni de code, ni de
-- compte, ni de date ; une remise ne s'annule pas. L'exemplaire ne se pose
-- qu'avec la remise, et ne s'efface qu'avec son profil.
create or replace function public.vignette_code_claims_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select k.kind into new.code_kind from public.vignette_codes k where k.id = new.code_id;
    return new;
  end if;

  if (new.code_id, new.code_kind, new.user_id, new.claimed_at)
     is distinct from (old.code_id, old.code_kind, old.user_id, old.claimed_at) then
    raise exception 'vignette_code_claims : un usage ne change ni de code, ni de compte, ni de date'
      using errcode = '22023';
  end if;
  if old.delivered_at is not null and new.delivered_at is distinct from old.delivered_at then
    raise exception 'vignette_code_claims : une remise ne s''annule pas'
      using errcode = '22023';
  end if;
  if new.copy_id is not null and new.copy_id is distinct from old.copy_id
     and old.delivered_at is not null then
    raise exception 'vignette_code_claims : l''exemplaire se pose avec la remise'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_code_claims_guard on public.vignette_code_claims;
create trigger vignette_code_claims_guard
  before insert or update on public.vignette_code_claims
  for each row
  execute function public.vignette_code_claims_guard();

-- ─── 4. Le plafond et l'heure de reprise (§6.3, D11) ─────────────────────
--
-- Le plafond est celui des codes d'invité : `guest_claim_attempts`, 10 ratés
-- par heure en tout, `guest_claim_too_many` (35). L'heure de reprise est
-- celle où le plafond se lève : l'heure du dixième raté avant le dernier,
-- plus une heure. Rien quand le compte n'est pas bloqué.

create or replace function public.code_attempts_retry_at(p_user uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select r.at + interval '1 hour'
  from (
    select a.at,
           count(*) over () as n,
           row_number() over (order by a.at) as k
    from public.guest_claim_attempts a
    where a.user_id = p_user
      and a.at > now() - interval '1 hour'
  ) r
  where r.n >= 10
    and r.k = r.n - 9;
$$;

-- ─── 5. Prévisualiser et utiliser un code (§6.2, §6.3) ───────────────────

-- Ce que rend `open_capsule` pour un exemplaire : « Nouvelle » s'il est le
-- premier vivant de sa vignette, et combien le compte en a.
create or replace function public.vignette_copy_standing(p_copy uuid)
returns table (is_new boolean, copies integer)
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
           select 1 from public.vignette_copies o
           where o.user_id = k.user_id
             and o.vignette_id = k.vignette_id
             and o.revoked_at is null
             and o.id <> k.id
             and (o.obtained_at, o.id) < (k.obtained_at, k.id)
         ),
         (select count(*)::integer from public.vignette_copies o
          where o.user_id = k.user_id and o.vignette_id = k.vignette_id and o.revoked_at is null)
  from public.vignette_copies k
  where k.id = p_copy;
$$;

-- Le cœur des deux fonctions de l'app : `p_use` faux, l'aperçu ; vrai,
-- l'usage. Un refus attendu se rend en `{"error": …}`, jamais en erreur.
-- Le mot ne sort jamais (D9). L'ordre des refus : éteints, plafond, inconnu
-- (raté), coupé (raté, sauf pour qui l'avait déjà), déjà à soi, fini, carte
-- servie.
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

-- Ce que donnerait le code, sans rien consommer : la feuille du lien (q04).
-- Un code inconnu y compte aussi comme un raté.
create or replace function public.preview_vignette_code(p_code text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select public.vignette_code_attempt((select auth.uid()), p_code, false);
$$;

-- Utilise le code : l'exemplaire pour un compte gardé, la mise de côté
-- sinon (§6.2, §6.4).
create or replace function public.use_vignette_code(p_code text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select public.vignette_code_attempt((select auth.uid()), p_code, true);
$$;

-- ─── 6. La remise des codes mis de côté (§6.4, D15) ──────────────────────
--
-- À la lecture de l'album et juste après « Garder mon compte » : un compte
-- gardé, la collection allumée, reçoit ce qu'il a mis de côté, même code
-- fini, coupé ou codes éteints. Rend ce qui vient d'être remis, le plus
-- ancien d'abord ; rappelée, rien. Une vignette dont la série n'est pas
-- sortie attend.

create or replace function public.my_code_claims()
returns table (
  claim_id uuid,
  code_kind text,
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
  select c.id, c.code_kind, k.episode_number, k.episode_title, k.vignette_id, c.copy_id,
         c.delivered_at, st.is_new, st.copies
  from public.vignette_code_claims c
  join public.vignette_codes k on k.id = c.code_id
  cross join lateral public.vignette_copy_standing(c.copy_id) st
  where c.id = any (v_done)
  order by c.delivered_at, c.id;
end;
$$;

-- ─── 7. Le catalogue : les cases d'épisode à venir (§6.5) ────────────────
--
-- Celui du 44, plus, par vignette, le code d'épisode de la case : le vivant,
-- sinon le dernier coupé après son ouverture ; un code coupé finit à sa
-- coupure. La vignette d'une série d'épisode est masquée par la base tant
-- qu'aucun code ne s'est ouvert pour elle (D16), comme l'édition à venir :
-- ni nom, ni contenu, ni dos ; sa case, sa rareté, sa teinte, le numéro de
-- l'épisode et la date de son code. Ouverte une fois, elle reste visible. Le
-- mot n'en sort jamais.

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
      select o.episode_number, o.opens_at,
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
         v.code_episode_number, v.code_opens_at, v.code_ends_at
  from shown s
  join cases v on v.series_id = s.id
  where public.collection_open()
  order by s.position, s.name, s.id, v.number;
$$;

-- ─── 8. Les gestes du back-office (§6.7) ─────────────────────────────────
--
-- En service-role, côté serveur ; le journal est celui du back-office. Les
-- garde-fous de la table refusent le reste.

-- La fin d'un code d'épisode (D21) : 23 h 59 min 59 s, heure de Paris, le
-- septième jour, celui de l'ouverture compris (« dit à l'antenne le
-- 14 janvier […] jusqu'au mercredi 20 janvier », v07).
create or replace function public.episode_code_default_end(p_opens_at timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (((p_opens_at at time zone 'Europe/Paris')::date + 6) + time '23:59:59')
         at time zone 'Europe/Paris';
$$;

-- Le mot tel que l'équipe le tape : capitales, sans espace ni tiret. Rend
-- `null` s'il ne fait pas de 4 à 12 lettres sans accent ou chiffres (D10).
create or replace function public.episode_code_word(p_word text)
returns text
language sql
immutable
set search_path = ''
as $$
  select w
  from (select upper(regexp_replace(coalesce(p_word, ''), '[[:space:]-]', '', 'g')) as w) x
  where w ~ '^[A-Z0-9]{4,12}$';
$$;

-- Créer le code d'un épisode : le mot, la vignette, l'épisode du site
-- recopié, la fenêtre (par défaut, de maintenant à la fin du septième
-- jour). Refuse un mot déjà servi, même coupé (D8), une vignette ou un
-- épisode qui ont déjà leur code. Remplit la provenance vide de la vignette.
create or replace function public.admin_create_episode_code(
  p_word text,
  p_vignette uuid,
  p_episode_id uuid,
  p_episode_number integer,
  p_episode_title text,
  p_admin text,
  p_opens_at timestamptz default null,
  p_ends_at timestamptz default null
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
    kind, code_hash, word, vignette_id, episode_id, episode_number, episode_title,
    opens_at, ends_at, created_by
  )
  values (
    'episode', public.guest_code_hash(v_word), v_word, p_vignette, p_episode_id, p_episode_number,
    btrim(p_episode_title), v_opens, coalesce(p_ends_at, public.episode_code_default_end(v_opens)),
    btrim(p_admin)
  )
  returning id into v_id;

  update public.vignettes v
  set provenance = case when p_episode_number is null then 'Code d''un épisode'
                        else 'Code de l''épisode ' || p_episode_number end
  where v.id = p_vignette and v.provenance is null;
  return v_id;
end;
$$;

-- Changer un code d'épisode : la fenêtre tant qu'il n'est pas fini, le mot
-- et la vignette tant qu'il n'est pas ouvert (le garde-fou de la table).
-- Un argument à `null` garde la valeur.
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
    set provenance = case when v_code.episode_number is null then 'Code d''un épisode'
                          else 'Code de l''épisode ' || v_code.episode_number end
    where v.id = p_vignette and v.provenance is null;
  end if;
end;
$$;

-- Couper un code qui a fui, avec son motif : les usages s'arrêtent, ce qui
-- est donné ou mis de côté reste (D18).
create or replace function public.admin_cut_code(p_code uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.vignette_codes k
  set cut_at = now(), cut_reason = btrim(p_reason)
  where k.id = p_code and k.cut_at is null;
  if not found then
    raise exception 'vignette_codes : code introuvable ou déjà coupé'
      using errcode = '22023';
  end if;
end;
$$;

-- Le suivi des codes d'épisode, le plus récent d'abord : les comptes qui
-- l'ont utilisé, ceux qui l'ont mis de côté, le premier et le dernier usage.
-- Les cartes auront le leur, par lot, au 46.
create or replace function public.admin_code_stats()
returns table (
  code_id uuid,
  word text,
  vignette_id uuid,
  episode_id uuid,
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
  select k.id, k.word, k.vignette_id, k.episode_id, k.episode_number, k.episode_title,
         k.opens_at, k.ends_at, k.cut_at, k.cut_reason, k.created_at, k.created_by,
         (count(c.id) filter (where c.delivered_at is not null))::integer,
         (count(c.id) filter (where c.delivered_at is null))::integer,
         min(c.claimed_at), max(c.claimed_at)
  from public.vignette_codes k
  left join public.vignette_code_claims c on c.code_id = k.id
  where k.kind = 'episode'
  group by k.id
  order by k.created_at desc, k.id;
$$;

-- Les essais ratés, codes d'invité et codes de vignette ensemble (D11) :
-- ceux de la journée, et les comptes bloqués à cette heure.
create or replace function public.admin_code_attempts()
returns table (failed_last_day integer, blocked_now integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.guest_claim_attempts a
      where a.at > now() - interval '1 day'),
    (select count(*)::integer from (
       select a.user_id from public.guest_claim_attempts a
       where a.at > now() - interval '1 hour'
       group by a.user_id
       having count(*) >= 10
     ) b);
$$;

-- ─── 9. Le récap Discord (§6.8, D19) ─────────────────────────────────────
--
-- Le récap de 8 h du 44 gagne, collection allumée, une ligne : les
-- vignettes remises par code dans les 24 h, par épisode, et les codes mis
-- de côté par un compte pas encore gardé. Rien que des nombres et des
-- numéros d'épisode.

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
    select k.kind, k.episode_number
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
                     else 'épisode ' || d.episode_number end as label,
                count(*) as n
         from d
         group by 1
       ) g),
    public.collection_open();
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
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
  select * into v_codes from public.daily_recap_code_counts(p_at);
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
  return v_figures;
end;
$$;

-- Le texte du 44, une ligne de plus après les capsules : « Vignettes par
-- code : **14** (épisode 142 : 12, cartes : 2), en attente : **3** », le
-- détail tu à zéro, l'attente tue à zéro.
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
  v_lines := array_append(v_lines, 'Catalogue en ce moment :');
  v_lines := array_append(v_lines,
    format('• 🗂️ À valider : **%s**', public.daily_recap_figure(p_figures -> 'to_validate')));
  v_lines := array_append(v_lines,
    format('• 🖼️ Sans illustration : **%s**', public.daily_recap_figure(p_figures -> 'without_image')));
  return array_to_string(v_lines, E'\n');
end;
$$;

-- ─── Les droits ──────────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à
-- `anon` et `authenticated` par des privilèges par défaut.

revoke all on function public.codes_open() from public, anon, authenticated;
revoke all on function public.vignette_codes_guard() from public, anon, authenticated;
revoke all on function public.vignette_series_codes_guard() from public, anon, authenticated;
revoke all on function public.vignette_code_claims_guard() from public, anon, authenticated;
revoke all on function public.code_attempts_retry_at(uuid) from public, anon, authenticated;
revoke all on function public.vignette_copy_standing(uuid) from public, anon, authenticated;
revoke all on function public.vignette_code_attempt(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.preview_vignette_code(text) from public, anon, authenticated;
revoke all on function public.use_vignette_code(text) from public, anon, authenticated;
revoke all on function public.my_code_claims() from public, anon, authenticated;
revoke all on function public.collection_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.episode_code_default_end(timestamptz) from public, anon, authenticated;
revoke all on function public.episode_code_word(text) from public, anon, authenticated;
revoke all on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.admin_update_episode_code(uuid, text, uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.admin_cut_code(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_code_stats() from public, anon, authenticated;
revoke all on function public.admin_code_attempts() from public, anon, authenticated;
revoke all on function public.daily_recap_code_counts(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_figures(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_text(timestamptz, jsonb) from public, anon, authenticated;

grant execute on function public.collection_catalogue(uuid) to anon, authenticated;
grant execute on function public.preview_vignette_code(text) to authenticated;
grant execute on function public.use_vignette_code(text) to authenticated;
grant execute on function public.my_code_claims() to authenticated;
grant execute on function public.episode_code_default_end(timestamptz) to service_role;
grant execute on function public.episode_code_word(text) to service_role;
grant execute on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz)
  to service_role;
grant execute on function public.admin_update_episode_code(uuid, text, uuid, timestamptz, timestamptz)
  to service_role;
grant execute on function public.admin_cut_code(uuid, text) to service_role;
grant execute on function public.admin_code_stats() to service_role;
grant execute on function public.admin_code_attempts() to service_role;

comment on table public.vignette_codes is
  'Chantier 45 (§6.1) : les codes d''épisode, un mot dit à l''antenne, et les '
  'cartes à usage unique du 46. Sans droit client ; le mot ne sort que vers '
  'le back-office.';
comment on column public.vignette_codes.code_hash is
  'L''empreinte de `guest_code_hash` : O lu 0, I et L lus 1. Unique pour '
  'toujours, même code coupé (D8).';
comment on column public.vignette_codes.word is
  'Le mot d''un code d''épisode, en capitales ; jamais rendu à l''app (D9).';
comment on column public.vignette_codes.episode_id is
  'L''épisode dans la base du site (`landing_show_episodes.id`), recopié avec '
  'son numéro et son titre : les deux bases sont séparées (D5).';
comment on table public.vignette_code_claims is
  'Chantier 45 (§6.1, §6.4) : les usages des codes, une ligne par compte et '
  'par code, une seule par carte ; sans remise, un code mis de côté par un '
  'compte pas encore gardé. Sans droit client.';
comment on function public.codes_open() is
  'Chantier 45 : les codes marchent-ils ? La collection et leur interrupteur.';
comment on function public.code_attempts_retry_at(uuid) is
  'Chantier 45 (§6.3) : l''heure où le plafond des essais ratés se lève ; '
  'null si le compte n''est pas bloqué. Interne.';
comment on function public.vignette_copy_standing(uuid) is
  'Chantier 45 : « Nouvelle » et le nombre d''exemplaires, pour un exemplaire. Interne.';
comment on function public.vignette_code_attempt(uuid, text, boolean) is
  'Chantier 45 (§6.2, §6.3) : l''aperçu ou l''usage d''un code, et ses refus. Interne.';
comment on function public.preview_vignette_code(text) is
  'Chantier 45 (§6.2) : ce que donnerait le code, sans rien consommer ; '
  '{"error": …} pour un refus attendu. Un code inconnu compte comme un raté.';
comment on function public.use_vignette_code(text) is
  'Chantier 45 (§6.2, §6.4) : utilise le code ; l''exemplaire pour un compte '
  'gardé, la mise de côté sinon ; {"error": …} pour un refus attendu.';
comment on function public.my_code_claims() is
  'Chantier 45 (§6.4, D15) : remet au compte gardé ses codes mis de côté et '
  'rend ce qui vient d''être remis.';
comment on function public.collection_catalogue(uuid) is
  'Chantiers 43 à 45 : les séries sorties et leurs vignettes, plus les séries '
  'retirées que possède le compte donné ; la vignette d''une édition à venir '
  'et celle d''un épisode dont aucun code ne s''est ouvert masquées (D3 du 44, '
  'D16 du 45) ; rien collection éteinte.';
comment on function public.episode_code_default_end(timestamptz) is
  'Chantier 45 (D21) : la fin par défaut d''un code d''épisode, 23 h 59 heure '
  'de Paris le septième jour, celui de l''ouverture compris.';
comment on function public.episode_code_word(text) is
  'Chantier 45 (D10) : le mot en capitales, sans espace ni tiret ; null s''il '
  'ne fait pas de 4 à 12 lettres sans accent ou chiffres.';
comment on function public.admin_create_episode_code(text, uuid, uuid, integer, text, text, timestamptz, timestamptz) is
  'Chantier 45 (§6.7) : crée le code d''un épisode. Back-office seulement.';
comment on function public.admin_update_episode_code(uuid, text, uuid, timestamptz, timestamptz) is
  'Chantier 45 (§6.7) : change la fenêtre, et le mot ou la vignette tant que le '
  'code n''est pas ouvert. Back-office seulement.';
comment on function public.admin_cut_code(uuid, text) is
  'Chantier 45 (§6.7, D18) : coupe un code ; ce qui est donné ou mis de côté '
  'reste. Back-office seulement.';
comment on function public.admin_code_stats() is
  'Chantier 45 (§6.7) : le suivi des codes d''épisode. Back-office seulement.';
comment on function public.admin_code_attempts() is
  'Chantier 45 (§6.7) : les essais ratés de la journée et les comptes bloqués, '
  'codes d''invité compris. Back-office seulement.';
comment on function public.daily_recap_code_counts(timestamptz) is
  'Chantier 45 (§6.8) : vignettes remises par code et codes mis de côté sur '
  '24 h, pour le récap Discord (docs/RECAP-DISCORD.md).';

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=… node apps/mobile/scripts/check-codes.mjs
--
-- En production, en lecture seule : `apps/mobile/scripts/check-codes.sql`.
