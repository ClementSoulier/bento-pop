-- ─────────────────────────────────────────────────────────────────────────
-- Le socle de la collection
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 43, lot 1. Cf. `docs/UX-43-ALBUM-VIGNETTES.md`, §6 et §14.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur `collection_enabled`, éteint par défaut (§6.7, D2) ;
--   2. les séries, les vignettes et les exemplaires, et leurs garde-fous :
--      publication refusée tant qu'une case est incomplète, rareté figée au
--      premier exemplaire, composition figée hors brouillon, exemplaires
--      réservés aux comptes gardés (§6.1 à §6.3, D5, D6, D10) ;
--   3. les lectures : le catalogue, sa collection, celle d'un autre, et
--      « Nouvelle » qu'on éteint (§6.4, D20) ;
--   4. les gestes du back-office : donner une vignette, retirer un
--      exemplaire, réordonner les cases d'une série (§6.5, §7.1) ;
--   5. deux compteurs de succès et Collectionneur, caché tant que la
--      collection est éteinte (§6.6, D11) ;
--   6. Notifs : le don d'une vignette, par des fonctions nouvelles que seule
--      la 2.5 lit (§6.8, D14) ;
--   7. la série « Les Popys », en brouillon (D3).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0, avec ou sans la mise à jour du 42, ne lit aucune table neuve.
-- `list_notifications`, `notification_badge` et `notification_events` ne
-- changent pas : une sorte inconnue ferait planter Notifs dans la 2.0.0
-- (§4.2). `achievement_events` garde ses six compteurs à l'identique, et les
-- deux nouveaux ne rendent rien tant que la collection est éteinte ;
-- `achievement_catalogue` cache Collectionneur jusque-là. La 1.1 et la
-- 0.1.0 sont renvoyées au store (versions minimales 2.0.0).
--
-- ─── Après les succès en base ────────────────────────────────────────────
--
-- `achievement_events` et `achievement_catalogue` sont redéfinies, celles
-- du 42 ; la contrainte `achievements_counter_check` est élargie.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Une ligne au catalogue des succès (Collectionneur), une série et ses neuf
-- vignettes en brouillon. Aucune donnée existante n'est modifiée.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-collection.sql`.

-- ─── 1. L'interrupteur ───────────────────────────────────────────────────

alter table public.app_config
  add column if not exists collection_enabled boolean not null default false;

comment on column public.app_config.collection_enabled is
  'Chantier 43 (§6.7) : la collection entière. Éteinte, l''onglet disparaît, '
  'Notifs revient dans la barre, les lectures ne rendent rien.';

create or replace function public.collection_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.collection_enabled from public.app_config c where c.id = 1), false);
$$;

-- Un membre gardé : un compte qui a confirmé son adresse (chantier 28), avec
-- un profil de membre. Jamais un profil éditorial ni un invité sans compte.
create or replace function public.is_kept_member(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    join auth.users a on a.id = u.id
    where u.id = p_user
      and u.kind = 'member'
      and not coalesce(a.is_anonymous, true)
      and a.email is not null
  );
$$;

-- ─── 2. Les tables ───────────────────────────────────────────────────────

create table if not exists public.vignette_series (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  intro text
    check (intro is null or (intro = btrim(intro) and char_length(intro) between 1 and 280)),
  kind text not null default 'permanent'
    check (kind in ('permanent', 'edition', 'episode', 'event')),
  position integer not null default 0,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'retired')),
  publish_at timestamptz,
  cover_url text
    check (cover_url is null or cover_url ~ '^https?://'),
  tint text not null default 'yolk'
    check (tint in ('yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi')),
  in_capsules boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vignette_series_scheduled_has_date
    check (status <> 'scheduled' or publish_at is not null)
);

create table if not exists public.vignettes (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.vignette_series (id) on delete cascade,
  number smallint not null check (number between 1 and 9),
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  -- Une Popy, une photo détourée, une photo pleine (qui remplit la fenêtre),
  -- une image 16:9 ou une réplique.
  content text not null default 'popy'
    check (content in ('popy', 'cutout', 'full', 'wide', 'quote')),
  popy text
    check (popy is null or popy in (
      'content', 'intello', 'fille', 'gene', 'nani', 'diable', 'enerve', 'intello-enerve', 'malade'
    )),
  image_url text
    check (image_url is null or image_url ~ '^https?://'),
  quote_text text
    check (quote_text is null or (quote_text = btrim(quote_text) and char_length(quote_text) between 1 and 120)),
  quote_episode text
    check (quote_episode is null or (quote_episode = btrim(quote_episode) and char_length(quote_episode) between 1 and 40)),
  quote_date date,
  tint text not null default 'yolk'
    check (tint in ('yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi')),
  rarity text not null default 'common'
    check (rarity in ('common', 'rare', 'shiny', 'legendary')),
  provenance text
    check (provenance is null or (provenance = btrim(provenance) and char_length(provenance) between 1 and 60)),
  back_text text
    check (back_text is null or (back_text = btrim(back_text) and char_length(back_text) between 1 and 220)),
  is_guest boolean not null default false,
  guest_consent_at date,
  guest_consent_note text
    check (guest_consent_note is null or (guest_consent_note = btrim(guest_consent_note) and char_length(guest_consent_note) between 1 and 200)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Différée : réordonner les cases échange deux numéros dans une même
  -- transaction.
  constraint vignettes_series_number unique (series_id, number) deferrable initially deferred
);

create index if not exists vignettes_series_idx on public.vignettes (series_id);

create table if not exists public.vignette_copies (
  id uuid primary key default gen_random_uuid(),
  -- `restrict` : une vignette qui a des exemplaires ne se supprime plus
  -- (§12.2 de la roadmap).
  vignette_id uuid not null references public.vignettes (id) on delete restrict,
  -- La réclamation d'un invité (35) change l'identifiant d'un profil.
  user_id uuid not null references public.users (id) on delete cascade on update cascade,
  source text not null check (source in ('gift', 'capsule', 'code', 'event', 'trade')),
  obtained_at timestamptz not null default now(),
  seen_at timestamptz,
  serial integer check (serial is null or serial >= 1),
  revoked_at timestamptz
);

create index if not exists vignette_copies_user_idx on public.vignette_copies (user_id);
create index if not exists vignette_copies_vignette_idx on public.vignette_copies (vignette_id);

alter table public.vignette_series enable row level security;
alter table public.vignettes enable row level security;
alter table public.vignette_copies enable row level security;

revoke all on table public.vignette_series from anon, authenticated;
revoke all on table public.vignettes from anon, authenticated;
revoke all on table public.vignette_copies from anon, authenticated;

-- ─── 3. Les garde-fous ───────────────────────────────────────────────────

-- Une case complète : un nom, son contenu, et l'accord écrit d'un invité.
create or replace function public.vignette_complete(v public.vignettes)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.name is not null
    and case v.content
      when 'popy' then v.popy is not null
      when 'cutout' then v.image_url is not null
      when 'full' then v.image_url is not null
      when 'wide' then v.image_url is not null
      when 'quote' then v.quote_text is not null
      else false
    end
    and (not v.is_guest or (v.guest_consent_at is not null and v.guest_consent_note is not null));
$$;

-- Une série se publie, ou se programme, complète : de 1 à 9 vignettes,
-- numérotées de 1 à N, chacune complète. Publiée, elle prend l'heure de sa
-- sortie. Avec des exemplaires, elle ne revient plus en brouillon ; avec une
-- légendaire, elle reste une série d'événement.
create or replace function public.vignette_series_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
  v_incomplete integer;
  v_max integer;
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.publish_at := least(coalesce(new.publish_at, now()), now());
  end if;

  if new.status in ('scheduled', 'published')
     and (tg_op = 'INSERT' or old.status not in ('scheduled', 'published')) then
    select count(*)::integer,
           count(*) filter (where not public.vignette_complete(v))::integer,
           coalesce(max(v.number), 0)::integer
      into v_count, v_incomplete, v_max
    from public.vignettes v
    where v.series_id = new.id;
    if v_count = 0 then
      raise exception 'vignette_series : une série sans vignette ne se publie pas'
        using errcode = '22023';
    end if;
    if v_incomplete > 0 then
      raise exception 'vignette_series : une case est incomplète, nom, contenu ou accord de l''invité'
        using errcode = '22023';
    end if;
    if v_max <> v_count then
      raise exception 'vignette_series : les cases se suivent, de 1 à %', v_count
        using errcode = '22023';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.status = 'draft' and old.status <> 'draft'
       and exists (
         select 1
         from public.vignette_copies c
         join public.vignettes v on v.id = c.vignette_id
         where v.series_id = new.id
       ) then
      raise exception 'vignette_series : une série qui a des exemplaires ne revient pas en brouillon'
        using errcode = '22023';
    end if;
    if new.kind <> 'event' and old.kind = 'event'
       and exists (select 1 from public.vignettes v where v.series_id = new.id and v.rarity = 'legendary') then
      raise exception 'vignette_series : une série qui a une légendaire reste une série d''événement'
        using errcode = '22023';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_series_guard on public.vignette_series;
create trigger vignette_series_guard
  before insert or update on public.vignette_series
  for each row
  execute function public.vignette_series_guard();

-- Une case s'ajoute ou se retire d'une série en brouillon seulement ; une
-- vignette ne change pas de série ; sa rareté se fige au premier exemplaire ;
-- hors brouillon, elle reste complète ; la légendaire est réservée aux
-- séries d'événement. Image, textes et ordre restent libres.
create or replace function public.vignettes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_kind text;
begin
  if tg_op = 'DELETE' then
    select s.status into v_status from public.vignette_series s where s.id = old.series_id;
    -- Introuvable : la série elle-même est supprimée, ses cases la suivent.
    if found and v_status <> 'draft' then
      raise exception 'vignettes : une case se retire seulement d''une série en brouillon'
        using errcode = '22023';
    end if;
    return old;
  end if;

  select s.status, s.kind into v_status, v_kind from public.vignette_series s where s.id = new.series_id;

  if tg_op = 'INSERT' then
    if v_status is distinct from 'draft' then
      raise exception 'vignettes : une case s''ajoute seulement à une série en brouillon'
        using errcode = '22023';
    end if;
  else
    if new.series_id is distinct from old.series_id then
      raise exception 'vignettes : une vignette ne change pas de série'
        using errcode = '22023';
    end if;
    if new.rarity is distinct from old.rarity
       and exists (select 1 from public.vignette_copies c where c.vignette_id = old.id) then
      raise exception 'vignettes : rareté figée, la vignette a des exemplaires'
        using errcode = '22023';
    end if;
    if v_status <> 'draft' and not public.vignette_complete(new) then
      raise exception 'vignette_series : une case est incomplète, nom, contenu ou accord de l''invité'
        using errcode = '22023';
    end if;
    new.updated_at := now();
  end if;

  if new.rarity = 'legendary' and v_kind is distinct from 'event' then
    raise exception 'vignettes : la légendaire est réservée aux séries d''événement'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignettes_guard on public.vignettes;
create trigger vignettes_guard
  before insert or update or delete on public.vignettes
  for each row
  execute function public.vignettes_guard();

-- Un exemplaire : à un membre gardé (D6), d'une série sortie ou retirée,
-- numéroté s'il est légendaire (46). Il ne change pas de vignette, et un
-- retrait ne s'annule pas (D10).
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

drop trigger if exists vignette_copies_guard on public.vignette_copies;
create trigger vignette_copies_guard
  before insert or update on public.vignette_copies
  for each row
  execute function public.vignette_copies_guard();

-- ─── 4. Les lectures ─────────────────────────────────────────────────────

-- Le catalogue, pour l'app et le site : les séries sorties (publiées, ou
-- programmées dont l'heure est passée, D7) et leurs vignettes, plus les
-- séries retirées que possède `p_owner`, le compte connecté par défaut. Une
-- ligne par vignette, dans l'ordre de l'album. Rien collection éteinte. Ni
-- l'accord d'un invité ni les brouillons n'en sortent.
create or replace function public.collection_catalogue(p_owner uuid default null)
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
  back_text text
)
language sql
stable
security definer
set search_path = ''
as $$
  with
  viewer as (select coalesce(p_owner, (select auth.uid())) as id),
  shown as (
    select s.id, s.name, s.intro, s.kind, s.position, false as retired, s.cover_url, s.tint
    from public.vignette_series s
    where s.status = 'published' or (s.status = 'scheduled' and s.publish_at <= now())
    union all
    select s.id, s.name, s.intro, s.kind, s.position, true, s.cover_url, s.tint
    from public.vignette_series s
    where s.status = 'retired'
      and exists (
        select 1
        from public.vignette_copies c
        join public.vignettes v on v.id = c.vignette_id
        cross join viewer w
        where v.series_id = s.id and c.user_id = w.id and c.revoked_at is null
      )
  )
  select s.id, s.name, s.intro, s.kind, s.position, s.retired, s.cover_url, s.tint,
         (count(*) over (partition by s.id))::integer,
         v.id, v.number::integer, v.name, v.content, v.popy, v.image_url,
         v.quote_text, v.quote_episode, v.quote_date, v.tint, v.rarity,
         v.provenance, v.back_text
  from shown s
  join public.vignettes v on v.series_id = s.id
  where public.collection_open()
  order by s.position, s.name, s.id, v.number;
$$;

-- Ses exemplaires vivants, un par ligne : la 2.5 compte les doubles et
-- montre la provenance et la date de chacun.
create or replace function public.my_collection()
returns table (
  copy_id uuid,
  vignette_id uuid,
  source text,
  obtained_at timestamptz,
  seen_at timestamptz,
  serial integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.vignette_id, c.source, c.obtained_at, c.seen_at, c.serial
  from public.vignette_copies c
  where c.user_id = (select auth.uid())
    and c.revoked_at is null
    and public.collection_open()
  order by c.obtained_at, c.id;
$$;

-- La collection d'un autre (v10) et celle du site (48) : ce qu'il possède,
-- par vignette. Publique, comme ses succès (D7 de la roadmap).
create or replace function public.account_collection_of(p_user uuid)
returns table (vignette_id uuid, copies integer, first_obtained_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.vignette_id, count(*)::integer, min(c.obtained_at)
  from public.vignette_copies c
  where c.user_id = p_user
    and c.revoked_at is null
    and public.collection_open()
    and public.is_kept_member(p_user)
  group by c.vignette_id
  order by c.vignette_id;
$$;

-- « Nouvelle » s'éteint à l'ouverture de la série (D20).
create or replace function public.mark_vignettes_seen(p_series uuid)
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with seen as (
    update public.vignette_copies c
    set seen_at = now()
    from public.vignettes v
    where v.id = c.vignette_id
      and v.series_id = p_series
      and c.user_id = (select auth.uid())
      and c.seen_at is null
      and c.revoked_at is null
      and public.collection_open()
    returning 1
  )
  select count(*)::integer from seen;
$$;

-- ─── 5. Les gestes du back-office ────────────────────────────────────────

-- Donner une vignette (§12.8 de la roadmap) : les garde-fous de la table
-- refusent un compte non gardé, une série pas sortie, une légendaire. Le
-- motif est au journal du back-office.
create or replace function public.admin_give_vignette(p_user uuid, p_vignette uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.vignettes v where v.id = p_vignette) then
    raise exception 'vignette_copies : vignette introuvable'
      using errcode = '22023';
  end if;
  insert into public.vignette_copies (vignette_id, user_id, source)
  values (p_vignette, p_user, 'gift')
  returning id into v_id;
  return v_id;
end;
$$;

-- Retirer un exemplaire obtenu par fraude : la ligne reste, il ne compte
-- plus ; un succès gagné reste (D10).
create or replace function public.admin_revoke_copy(p_copy uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.vignette_copies c
  set revoked_at = now()
  where c.id = p_copy and c.revoked_at is null;
  if not found then
    raise exception 'vignette_copies : exemplaire introuvable ou déjà retiré'
      using errcode = '22023';
  end if;
end;
$$;

-- Réordonner les cases d'une série, au glisser-déposer du back-office : un
-- seul UPDATE, la contrainte d'unicité différée le permet. L'ordre reste libre
-- quel que soit le statut ; `p_order` doit nommer chaque vignette de la série,
-- une fois. Rend le nombre de cases dont le numéro change.
create or replace function public.admin_reorder_vignettes(p_series uuid, p_order uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_changed integer;
begin
  select count(*)::integer into v_count from public.vignettes v where v.series_id = p_series;
  if v_count = 0
     or coalesce(cardinality(p_order), 0) <> v_count
     or (select count(distinct x) from unnest(p_order) x) <> v_count
     or exists (
       select 1 from unnest(p_order) x
       where not exists (select 1 from public.vignettes v where v.id = x and v.series_id = p_series)
     ) then
    raise exception 'vignettes : l''ordre doit nommer chaque case de la série, une fois'
      using errcode = '22023';
  end if;
  update public.vignettes v
  set number = array_position(p_order, v.id)
  where v.series_id = p_series
    and v.number is distinct from array_position(p_order, v.id);
  get diagnostics v_changed = row_count;
  return v_changed;
end;
$$;

-- ─── 6. Les compteurs et Collectionneur ──────────────────────────────────

alter table public.achievements drop constraint if exists achievements_counter_check;
alter table public.achievements add constraint achievements_counter_check
  check (counter in (
    'bentos_published', 'edition_bentos_published', 'items_validated', 'same_item_bentos',
    'followers', 'comments', 'account_days', 'distinct_vignettes', 'complete_boxes'
  ));

-- Les six compteurs du 42 à l'identique, puis les deux de la collection,
-- muets tant qu'elle est éteinte : les vignettes différentes, datées du
-- premier exemplaire ; les boîtes complètes, datées de la dernière case
-- obtenue. Un exemplaire retiré ne compte plus.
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
  having bool_and(f.first_at is not null);
$$;

-- Le catalogue des succès du 42, qui cache ceux de la collection tant
-- qu'elle est éteinte (D11).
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
  order by a.position, a.key;
$$;

-- Un exemplaire reçu pose les succès de son propriétaire, sans jamais
-- bloquer le geste (D15 du 27).
create or replace function public.achievements_on_vignette_copy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.award_achievements_safely(new.user_id);
  return null;
end;
$$;

drop trigger if exists vignette_copies_achievements on public.vignette_copies;
create trigger vignette_copies_achievements
  after insert on public.vignette_copies
  for each row
  execute function public.achievements_on_vignette_copy();

-- Collectionneur (D9 de la roadmap), textes de `succes-12.json`. Le titre du
-- push porte une espace insécable avant les deux-points, comme les onze
-- autres.
insert into public.achievements (
  key, counter, threshold, title, rule, reward, tip, push_title, push_body, popy, tint, position, active
)
values (
  'first_complete_box', 'complete_boxes', 1, 'Collectionneur',
  'Complète ta première boîte de vignettes.',
  'Ta première boîte est complète.',
  'Les capsules de la semaine et les codes de l’émission remplissent tes boîtes.',
  'Succès débloqué' || chr(160) || ': Collectionneur',
  'Ta première boîte est complète. Une capsule t’attend.',
  'diable', 'ume', 120, true
)
on conflict (key) do nothing;

-- ─── 7. Notifs (D14) ─────────────────────────────────────────────────────
--
-- Les évènements de la 2.0.0, plus ceux de la collection. Seule la 2.5 lit
-- `list_notifications_v2` et `notification_badge_v2` ; les fonctions de la
-- 2.0.0 ne changent pas.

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

  -- Une vignette donnée par l'équipe (§6.5), la vignette en détail.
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
    and c.obtained_at <= now();
$$;

-- `list_notifications` du 40, sur les évènements ci-dessus.
create or replace function public.list_notifications_v2(
  p_before timestamptz default null,
  p_before_key text default null,
  p_limit integer default 30
)
returns table (
  kind text,
  group_key text,
  is_new boolean,
  latest_at timestamptz,
  events integer,
  actors integer,
  actor_pseudos text[],
  actor_avatar text,
  bento_id uuid,
  bento_slug text,
  bento_primary boolean,
  edition_title text,
  owner_pseudo text,
  item_id uuid,
  kept_item_id uuid,
  item_status text,
  item_titles text[],
  detail text
)
language sql
stable
security definer
set search_path = ''
as $$
  with
  ev as (
    select e.*, e.at > public.notifications_seen_at() as fresh
    from public.notification_events_v2(auth.uid()) e
  ),
  grouped as (
    select
      ev.kind,
      ev.group_key,
      ev.fresh,
      max(ev.at) as latest_at,
      count(*)::integer as events,
      count(distinct ev.actor_id)::integer as actors,
      array_agg(ev.actor_id order by ev.at desc) filter (where ev.actor_id is not null) as actor_ids,
      array_agg(ev.item_id order by ev.at desc) filter (where ev.item_id is not null) as item_ids,
      (array_agg(ev.bento_id order by ev.at desc))[1] as bento_id,
      (array_agg(ev.item_id order by ev.at desc))[1] as item_id,
      (array_agg(ev.kept_item_id order by ev.at desc))[1] as kept_item_id,
      (array_agg(ev.item_status order by ev.at desc))[1] as item_status,
      (array_agg(ev.detail order by ev.at desc))[1] as detail
    from ev
    group by ev.kind, ev.group_key, ev.fresh
  ),
  page as (
    select g.*
    from grouped g
    where p_before is null
       or (g.latest_at, g.group_key) < (p_before, coalesce(p_before_key, g.group_key))
    order by g.latest_at desc, g.group_key desc
    limit least(greatest(coalesce(p_limit, 30), 1), 50)
  )
  select
    p.kind,
    p.group_key,
    p.fresh,
    p.latest_at,
    p.events,
    p.actors,
    array(
      select u.pseudo
      from unnest(p.actor_ids) with ordinality as a(id, n)
      join public.users u on u.id = a.id
      group by u.pseudo
      order by min(a.n)
      limit 2
    ),
    (select u.avatar from public.users u where u.id = p.actor_ids[1]),
    p.bento_id,
    b.slug,
    b.is_primary,
    ed.title,
    o.pseudo,
    p.item_id,
    p.kept_item_id,
    p.item_status,
    array(
      select coalesce(k.title, i.title)
      from unnest(p.item_ids) with ordinality as a(id, n)
      join public.items i on i.id = a.id
      left join public.items k on k.id = i.merged_into_id and i.status = 'merged'
      order by a.n
      limit 2
    ),
    p.detail
  from page p
  left join public.bentos b on b.id = p.bento_id
  left join public.editions ed on ed.id = b.edition_id
  left join public.users o on o.id = b.user_id
  order by p.latest_at desc, p.group_key desc;
$$;

create or replace function public.notification_badge_v2()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct e.group_key)::integer
  from public.notification_events_v2(auth.uid()) e
  where e.at > public.notifications_seen_at();
$$;

-- ─── 8. Les Popys, en brouillon (D3) ─────────────────────────────────────
--
-- Les neuf Popys de l'app, raretés, teintes et dos du design (v04, v06).
-- L'équipe relit les textes et publie au back-office.

do $$
declare
  v_series uuid;
begin
  if exists (select 1 from public.vignette_series s where s.name = 'Les Popys') then
    return;
  end if;
  insert into public.vignette_series (name, intro, kind, position, status, tint)
  values ('Les Popys', 'Les neuf humeurs de Popy, la mascotte de Bento Pop.', 'permanent', 10, 'draft', 'sakura')
  returning id into v_series;

  insert into public.vignettes (series_id, number, name, content, popy, tint, rarity, provenance, back_text)
  select v_series, x.number, x.name, 'popy', x.popy, x.tint, x.rarity, 'Dans les capsules', x.back_text
  from (values
    (1, 'Popy content', 'content', 'yolk', 'common',
     'La première Popy. C’est elle qui sourit sur l’icône de l’app.'),
    (2, 'Popy diable', 'diable', 'ume', 'rare',
     'Elle a toujours un plan. Rarement un bon.'),
    (3, 'Popy énervé', 'enerve', 'thon', 'common',
     'Il vient de voir un film rangé dans la case Série.'),
    (4, 'Popy fille', 'fille', 'sakura', 'common',
     'Un bisou à chaque bento publié. Même le tien.'),
    (5, 'Popy gêné', 'gene', 'sakura', 'common',
     'Il rougit dès qu’on aime son bento. Il en publie quand même un par semaine.'),
    (6, 'Popy intello', 'intello', 'ramune', 'rare',
     'Elle a lu le livre avant de voir le film. Elle te le dira.'),
    (7, 'Popy intello énervé', 'intello-enerve', 'shiso', 'common',
     'Elle a lu le livre, et le film l’a déçue.'),
    (8, 'Popy malade', 'malade', 'wasabi', 'common',
     'Trop de ramen à minuit. Ça valait le coup.'),
    (9, 'Popy nani', 'nani', 'shiso', 'shiny',
     'Le générique de fin vient de tomber, et elle n’a rien vu venir.')
  ) as x(number, name, popy, tint, rarity, back_text);
end;
$$;

-- ─── Les droits ──────────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à
-- `anon` et `authenticated` par des privilèges par défaut.

revoke all on function public.collection_open() from public, anon, authenticated;
revoke all on function public.is_kept_member(uuid) from public, anon, authenticated;
revoke all on function public.vignette_complete(public.vignettes) from public, anon, authenticated;
revoke all on function public.vignette_series_guard() from public, anon, authenticated;
revoke all on function public.vignettes_guard() from public, anon, authenticated;
revoke all on function public.vignette_copies_guard() from public, anon, authenticated;
revoke all on function public.collection_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.my_collection() from public, anon, authenticated;
revoke all on function public.account_collection_of(uuid) from public, anon, authenticated;
revoke all on function public.mark_vignettes_seen(uuid) from public, anon, authenticated;
revoke all on function public.admin_give_vignette(uuid, uuid) from public, anon, authenticated;
revoke all on function public.admin_revoke_copy(uuid) from public, anon, authenticated;
revoke all on function public.admin_reorder_vignettes(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.achievement_events(uuid) from public, anon, authenticated;
revoke all on function public.achievement_catalogue() from public, anon, authenticated;
revoke all on function public.achievements_on_vignette_copy() from public, anon, authenticated;
revoke all on function public.notification_events_v2(uuid) from public, anon, authenticated;
revoke all on function public.list_notifications_v2(timestamptz, text, integer) from public, anon, authenticated;
revoke all on function public.notification_badge_v2() from public, anon, authenticated;

grant execute on function public.collection_catalogue(uuid) to anon, authenticated;
grant execute on function public.account_collection_of(uuid) to anon, authenticated;
grant execute on function public.my_collection() to authenticated;
grant execute on function public.mark_vignettes_seen(uuid) to authenticated;
grant execute on function public.list_notifications_v2(timestamptz, text, integer) to authenticated;
grant execute on function public.notification_badge_v2() to authenticated;
grant execute on function public.achievement_catalogue() to anon, authenticated;
grant execute on function public.admin_give_vignette(uuid, uuid) to service_role;
grant execute on function public.admin_revoke_copy(uuid) to service_role;
grant execute on function public.admin_reorder_vignettes(uuid, uuid[]) to service_role;

comment on table public.vignette_series is
  'Chantier 43 (§6.1) : une série de vignettes, une boîte de l''album. '
  'Créée et publiée au back-office. Sans droit client.';
comment on table public.vignettes is
  'Chantier 43 (§6.2) : une vignette, une case de sa série (1 à 9). Rareté '
  'figée au premier exemplaire. Sans droit client.';
comment on table public.vignette_copies is
  'Chantier 43 (§6.3) : les exemplaires d''un compte gardé ; un retrait garde '
  'la ligne (D10). Sans droit client.';
comment on column public.vignette_series.publish_at is
  'L''heure de sortie : une série programmée est sortie dès qu''elle est passée (D7).';
comment on column public.vignette_series.tint is
  'La teinte du couvercle d''une boîte complète sans illustration (§6.1).';
comment on column public.vignette_series.in_capsules is
  'Dans les capsules ou non (§12.3 de la roadmap), lu par le chantier 44.';
comment on column public.vignettes.image_url is
  'L''adresse brute sur le Supabase du site, bucket `vignettes` ; l''app la lit '
  'par l''optimiseur de bento-pop.com (D8).';
comment on column public.vignette_copies.seen_at is
  '« Nouvelle » tant qu''elle est vide ; posée à l''ouverture de la série (D20).';
comment on column public.vignette_copies.serial is
  'Le numéro d''une légendaire, « 37/200 » (chantier 46).';
comment on function public.collection_open() is
  'Chantier 43 : la collection est-elle allumée ? Éteinte par défaut.';
comment on function public.is_kept_member(uuid) is
  'Chantier 43 (D6) : un membre qui a gardé son compte. Interne.';
comment on function public.collection_catalogue(uuid) is
  'Chantier 43 : les séries sorties et leurs vignettes, plus les séries '
  'retirées que possède le compte donné ; rien collection éteinte.';
comment on function public.my_collection() is
  'Chantier 43 : les exemplaires vivants du compte connecté.';
comment on function public.account_collection_of(uuid) is
  'Chantier 43 : ce que possède un membre gardé, par vignette ; public.';
comment on function public.mark_vignettes_seen(uuid) is
  'Chantier 43 (D20) : éteint « Nouvelle » sur les exemplaires d''une série.';
comment on function public.admin_give_vignette(uuid, uuid) is
  'Chantier 43 (§6.5) : donne une vignette à un membre gardé. Back-office seulement.';
comment on function public.admin_revoke_copy(uuid) is
  'Chantier 43 (D10) : retire un exemplaire, sans le supprimer. Back-office seulement.';
comment on function public.admin_reorder_vignettes(uuid, uuid[]) is
  'Chantier 43 (§7.1) : réordonne les cases d''une série. Back-office seulement.';
comment on function public.achievement_events(uuid) is
  'Chantiers 42 et 43 (D6) : les évènements datés de chaque compteur d''un '
  'compte, ceux de la collection muets tant qu''elle est éteinte. Interne.';
comment on function public.achievement_catalogue() is
  'Chantiers 42 et 43 : le catalogue des succès, pour l''app et le site ; '
  'rien interrupteur éteint ; ceux de la collection cachés tant qu''elle est '
  'éteinte (D11).';
comment on function public.notification_events_v2(uuid) is
  'Chantier 43 (D14) : les évènements de Notifs, plus ceux de la collection. '
  'Interne.';
comment on function public.list_notifications_v2(timestamptz, text, integer) is
  'Chantier 43 (D14) : Notifs de la 2.5. La 2.0.0 lit `list_notifications`, '
  'qui ne change pas.';
comment on function public.notification_badge_v2() is
  'Chantier 43 (D14) : le compteur de la cloche de la 2.5.';

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=… node apps/mobile/scripts/check-collection.mjs
--
-- En production, en lecture seule : `apps/mobile/scripts/check-collection.sql`.
