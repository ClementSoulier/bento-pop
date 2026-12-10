-- ─────────────────────────────────────────────────────────────────────────
-- Les capsules
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 44, lot 1. Cf. `docs/UX-44-CAPSULES.md`, §6 et §14.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après le socle
-- de la collection (`20261208200000_collection_socle.sql`).
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur `capsules_enabled`, allumé par défaut, qui ne compte
--      que la collection allumée (§6.7, D15) ;
--   2. la vignette d'une édition, `vignettes.edition_id`, et ses garde-fous :
--      seulement dans une série d'édition, jamais dans les capsules (§6.6,
--      D12) ;
--   3. la table des capsules, une par semaine, une par succès, une par
--      édition, réservées aux comptes gardés (§6.1) ;
--   4. leur arrivée, au geste et à la lecture, sans jamais bloquer un geste,
--      celles du passé comprises (§6.2, D1, D2, D6, D7, D13, D18) ;
--   5. le tirage, 85 / 12 / 3 et le report, et l'ouverture rejouable (§6.3,
--      §6.4, D8 à D10, D19, D22) ;
--   6. les lectures : ses capsules, sa semaine, et le catalogue qui masque
--      la vignette d'une édition à venir (§6.5, D3, D20) ;
--   7. Notifs : la sorte `capsule`, par les fonctions de la 2.5 (§6.8, D17) ;
--   8. les gestes du back-office : offrir une capsule, choisir la vignette
--      d'une édition (§6.10) ;
--   9. l'annonce d'une série : son type de push, et l'heure de l'annonce,
--      une seule par série (§6.9) ;
--  10. le récap Discord : les capsules données, par provenance, et celles
--      ouvertes dans les 24 h (§9).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0, avec ou sans la mise à jour du 42, ne lit aucune table neuve, et
-- `list_notifications`, `notification_badge` et `notification_events` ne
-- changent pas. Les déclencheurs neufs sur ses gestes ne font rien tant que
-- la collection est éteinte, et avalent toute erreur.
--
-- ─── Après le socle de la collection ─────────────────────────────────────
--
-- `collection_catalogue` est supprimée puis recréée, son retour gagnant
-- quatre colonnes : aucun client publié ne la lit encore. `notification_events_v2`
-- est redéfinie, celle du 43. Les contraintes `push_tickets_kind_check` et
-- `push_health_last_sent_kind_check` sont élargies. `daily_recap_figures` et
-- `daily_recap_text`, celles du 43 (`20261209100000_recap_discord_collection.sql`),
-- sont redéfinies, mêmes signatures.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : une table vide, deux colonnes vides, un interrupteur.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en
-- lecture seule : `apps/mobile/scripts/check-capsules.sql`.

-- ─── 1. L'interrupteur ───────────────────────────────────────────────────

alter table public.app_config
  add column if not exists capsules_enabled boolean not null default true;

comment on column public.app_config.capsules_enabled is
  'Chantier 44 (§6.7) : les capsules. Ne compte que la collection allumée ; '
  'fermées, aucune n''arrive ni ne s''ouvre, celles reçues attendent.';

create or replace function public.capsules_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.collection_open()
     and coalesce((select c.capsules_enabled from public.app_config c where c.id = 1), false);
$$;

-- La semaine des capsules, du lundi 0 h au dimanche 24 h, heure de Paris
-- (D6).
create or replace function public.paris_week_start(p_at timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', p_at at time zone 'Europe/Paris')::date;
$$;

-- ─── 2. La vignette d'une édition (§6.6, D12) ────────────────────────────

alter table public.vignettes
  add column if not exists edition_id smallint references public.editions (id) on delete restrict;

create unique index if not exists vignettes_edition_key
  on public.vignettes (edition_id)
  where edition_id is not null;

-- Seule une série permanente entre dans les capsules : une série d'édition,
-- d'épisode ou d'événement se gagne autrement.
alter table public.vignette_series drop constraint if exists vignette_series_capsules_permanent;
alter table public.vignette_series
  add constraint vignette_series_capsules_permanent
  check (not in_capsules or kind = 'permanent');

-- Une vignette d'édition vit dans une série d'édition, et ne change plus
-- d'édition une fois qu'elle a des exemplaires.
create or replace function public.vignettes_edition_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  if new.edition_id is not null then
    select s.kind into v_kind from public.vignette_series s where s.id = new.series_id;
    if v_kind is distinct from 'edition' then
      raise exception 'vignettes : la vignette d''une édition vit dans une série d''édition'
        using errcode = '22023';
    end if;
  end if;
  if tg_op = 'UPDATE'
     and new.edition_id is distinct from old.edition_id
     and exists (select 1 from public.vignette_copies c where c.vignette_id = old.id) then
    raise exception 'vignettes : édition figée, la vignette a des exemplaires'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignettes_edition_guard on public.vignettes;
create trigger vignettes_edition_guard
  before insert or update of edition_id, series_id on public.vignettes
  for each row
  execute function public.vignettes_edition_guard();

-- Une série qui porte les vignettes d'éditions reste une série d'édition.
create or replace function public.vignette_series_edition_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind <> 'edition' and old.kind = 'edition'
     and exists (select 1 from public.vignettes v where v.series_id = new.id and v.edition_id is not null) then
    raise exception 'vignette_series : une série qui porte des vignettes d''éditions reste une série d''édition'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists vignette_series_edition_guard on public.vignette_series;
create trigger vignette_series_edition_guard
  before update of kind on public.vignette_series
  for each row
  execute function public.vignette_series_edition_guard();

-- ─── 3. Les capsules (§6.1) ──────────────────────────────────────────────

create table if not exists public.capsules (
  id uuid primary key default gen_random_uuid(),
  -- La réclamation d'un invité (35) change l'identifiant d'un profil.
  user_id uuid not null references public.users (id) on delete cascade on update cascade,
  origin text not null check (origin in ('week', 'achievement', 'edition', 'gift')),
  week_start date,
  week_trigger text check (week_trigger is null or week_trigger in ('publish', 'retouch', 'comment', 'item')),
  achievement_key text references public.achievements (key) on delete restrict,
  edition_id smallint references public.editions (id) on delete restrict,
  gift_reason text
    check (gift_reason is null or (gift_reason = btrim(gift_reason) and char_length(gift_reason) between 1 and 200)),
  granted_at timestamptz not null default now(),
  opened_at timestamptz,
  copy_id uuid references public.vignette_copies (id),
  constraint capsules_origin_shape check (
    case origin
      when 'week' then week_start is not null and week_trigger is not null
        and achievement_key is null and edition_id is null and gift_reason is null
      when 'achievement' then achievement_key is not null
        and week_start is null and week_trigger is null and edition_id is null and gift_reason is null
      when 'edition' then edition_id is not null
        and week_start is null and week_trigger is null and achievement_key is null and gift_reason is null
      when 'gift' then gift_reason is not null
        and week_start is null and week_trigger is null and achievement_key is null and edition_id is null
      else false
    end
  ),
  constraint capsules_opened_shape check ((opened_at is null) = (copy_id is null))
);

create unique index if not exists capsules_week_key
  on public.capsules (user_id, week_start) where origin = 'week';
create unique index if not exists capsules_achievement_key
  on public.capsules (user_id, achievement_key) where origin = 'achievement';
create unique index if not exists capsules_edition_key
  on public.capsules (user_id, edition_id) where origin = 'edition';
create index if not exists capsules_waiting_idx
  on public.capsules (user_id) where opened_at is null;
create unique index if not exists capsules_copy_key
  on public.capsules (copy_id) where copy_id is not null;

alter table public.capsules enable row level security;
revoke all on table public.capsules from anon, authenticated;

-- Une capsule va à un membre gardé (D6 du 43) ; sa provenance ne change
-- plus ; une capsule ouverte le reste. Son compte peut changer d'identifiant
-- (réclamation d'un invité, en cascade).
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
      new.gift_reason, new.granted_at)
     is distinct from
     (old.origin, old.week_start, old.week_trigger, old.achievement_key, old.edition_id,
      old.gift_reason, old.granted_at) then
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

drop trigger if exists capsules_guard on public.capsules;
create trigger capsules_guard
  before insert or update on public.capsules
  for each row
  execute function public.capsules_guard();

-- ─── 4. L'arrivée des capsules (§6.2) ────────────────────────────────────

-- Pose ce qui manque à un compte, sans rien enlever ni dupliquer ; rend le
-- nombre de capsules posées. `p_trigger` nomme le geste qui l'appelle ;
-- sans lui (à la lecture, au back-office), la semaine se cherche dans les
-- gestes datés de la semaine en cours. Rien si les capsules sont fermées ou
-- si le compte n'est pas un membre gardé.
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

  return v_total;
end;
$$;

-- Un geste ne doit jamais échouer à cause d'une capsule : l'erreur se
-- consigne et le geste passe, comme pour les succès (D15 du 27).
create or replace function public.grant_capsules_safely(p_user uuid, p_trigger text default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_user is null then
    return 0;
  end if;
  return public.grant_capsules(p_user, p_trigger);
exception when others then
  raise warning 'grant_capsules(%) : %', p_user, sqlerrm;
  return 0;
end;
$$;

-- Les gestes qui comptent (D6) : publier un bento, en changer une case une
-- fois publié, commenter, proposer un item ; et un succès débloqué.
create or replace function public.capsules_on_bento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or old.published_at is null then
    perform public.grant_capsules_safely(new.user_id, 'publish');
  end if;
  return null;
end;
$$;

create or replace function public.capsules_on_bento_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.grant_capsules_safely(
    (select b.user_id from public.bentos b where b.id = new.bento_id and b.published_at is not null),
    'retouch'
  );
  return null;
end;
$$;

create or replace function public.capsules_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.grant_capsules_safely(new.author_id, 'comment');
  return null;
end;
$$;

create or replace function public.capsules_on_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.grant_capsules_safely(new.submitted_by, 'item');
  return null;
end;
$$;

create or replace function public.capsules_on_achievement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.grant_capsules_safely(new.user_id, null);
  return null;
end;
$$;

drop trigger if exists bentos_capsules on public.bentos;
create trigger bentos_capsules
  after insert or update of published_at on public.bentos
  for each row
  when (new.published_at is not null)
  execute function public.capsules_on_bento();

drop trigger if exists bento_items_capsules on public.bento_items;
create trigger bento_items_capsules
  after insert or update of item_id on public.bento_items
  for each row
  execute function public.capsules_on_bento_item();

drop trigger if exists bento_comments_capsules on public.bento_comments;
create trigger bento_comments_capsules
  after insert on public.bento_comments
  for each row
  when (new.status = 'visible')
  execute function public.capsules_on_comment();

drop trigger if exists items_capsules on public.items;
create trigger items_capsules
  after insert on public.items
  for each row
  when (new.submitted_by is not null)
  execute function public.capsules_on_item();

drop trigger if exists account_achievements_capsules on public.account_achievements;
create trigger account_achievements_capsules
  after insert on public.account_achievements
  for each row
  execute function public.capsules_on_achievement();

-- ─── 5. Le tirage et l'ouverture (§6.3, §6.4) ────────────────────────────

-- Les chances, fixées dans le code (D17 de la roadmap) et écrites ici une
-- seule fois pour la base ; `bento.ts` les redit, un test compare (D22).
-- Jamais de légendaire.
create or replace function public.capsule_odds()
returns table (rarity text, rank integer, chance numeric)
language sql
immutable
set search_path = ''
as $$
  values ('common'::text, 1, 0.85::numeric), ('rare', 2, 0.12), ('shiny', 3, 0.03);
$$;

-- Les vignettes en jeu : celles des séries permanentes sorties, cochées
-- « dans les capsules ».
create or replace function public.capsule_pool()
returns table (vignette_id uuid, rarity text, series_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id, v.rarity, v.series_id
  from public.vignettes v
  join public.vignette_series s on s.id = v.series_id
  where s.kind = 'permanent'
    and s.in_capsules
    and (s.status = 'published' or (s.status = 'scheduled' and s.publish_at <= now()))
    and v.rarity in ('common', 'rare', 'shiny');
$$;

-- Le tirage : `p_roll` choisit la rareté, `p_pick` la vignette, deux nombres
-- de [0, 1). Une rareté sans vignette reporte sa part sur celle du dessous,
-- sinon sur celle du dessus (D9). Rend `null` quand rien n'est en jeu.
create or replace function public.capsule_draw(p_roll double precision, p_pick double precision)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rarity text;
  v_order text[];
  v_try text;
  v_count integer;
  v_id uuid;
begin
  select o.rarity into v_rarity
  from (
    select x.rarity, x.rank, sum(x.chance) over (order by x.rank) as upto
    from public.capsule_odds() x
  ) o
  where p_roll::numeric < o.upto
  order by o.rank
  limit 1;
  v_rarity := coalesce(v_rarity, 'shiny');

  v_order := case v_rarity
    when 'common' then array['common', 'rare', 'shiny']
    when 'rare' then array['rare', 'common', 'shiny']
    else array['shiny', 'rare', 'common']
  end;

  foreach v_try in array v_order loop
    select count(*)::integer into v_count from public.capsule_pool() p where p.rarity = v_try;
    if v_count > 0 then
      select p.vignette_id into v_id
      from public.capsule_pool() p
      where p.rarity = v_try
      order by p.vignette_id
      offset least(greatest(floor(p_pick * v_count)::integer, 0), v_count - 1)
      limit 1;
      return v_id;
    end if;
  end loop;
  return null;
end;
$$;

-- Ouvrir une capsule (§6.4) : la base tire (D19), pose l'exemplaire et la
-- date d'un coup. Rappelée, elle rend le même résultat sans tirer deux fois
-- (D10). `is_new` : le premier exemplaire vivant de cette vignette ;
-- `copies` : combien le compte en a. L'exemplaire est daté de l'instant
-- exact, pas du début de la transaction : deux ouvertures d'une même
-- transaction restent dans l'ordre, et « Nouvelle » ne va qu'à la première.
create or replace function public.open_capsule(p_capsule uuid)
returns table (
  capsule_id uuid,
  vignette_id uuid,
  copy_id uuid,
  opened_at timestamptz,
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
  v_capsule public.capsules;
  v_vignette uuid;
  v_copy uuid;
  v_at timestamptz := clock_timestamp();
begin
  if v_uid is null then
    raise exception 'capsules : il faut être connecté'
      using errcode = '42501';
  end if;

  select * into v_capsule
  from public.capsules c
  where c.id = p_capsule and c.user_id = v_uid
  for update;
  if not found then
    raise exception 'capsules : capsule introuvable'
      using errcode = '22023';
  end if;

  if v_capsule.opened_at is null then
    if not public.capsules_open() then
      raise exception 'capsules : fermées'
        using errcode = '22023';
    end if;

    if v_capsule.origin = 'edition' then
      select v.id into v_vignette
      from public.vignettes v
      join public.vignette_series s on s.id = v.series_id
      where v.edition_id = v_capsule.edition_id
        and (s.status in ('published', 'retired') or (s.status = 'scheduled' and s.publish_at <= now()));
    else
      v_vignette := public.capsule_draw(random(), random());
    end if;
    if v_vignette is null then
      raise exception 'capsules : aucune vignette en jeu'
        using errcode = '22023';
    end if;

    insert into public.vignette_copies (vignette_id, user_id, source, obtained_at)
    values (v_vignette, v_uid, 'capsule', v_at)
    returning id into v_copy;

    update public.capsules c
    set opened_at = v_at, copy_id = v_copy
    where c.id = v_capsule.id
    returning * into v_capsule;
  end if;

  return query
  select v_capsule.id, k.vignette_id, k.id, v_capsule.opened_at,
         not exists (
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
  where k.id = v_capsule.copy_id;
end;
$$;

-- ─── 6. Les lectures (§6.5) ──────────────────────────────────────────────

-- Ses capsules fermées, la plus ancienne d'abord, après avoir posé ce qui
-- manque (D1, D24). Rien quand les capsules sont fermées.
create or replace function public.my_capsules()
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
  edition_vignette_id uuid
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
  perform public.grant_capsules_safely(v_uid, null);

  return query
  select c.id, c.origin, c.granted_at, c.week_start, c.week_trigger,
         c.achievement_key, a.title, c.edition_id, e.title, e.released_at, v.id
  from public.capsules c
  left join public.achievements a on a.key = c.achievement_key
  left join public.editions e on e.id = c.edition_id
  left join public.vignettes v on v.edition_id = c.edition_id
  where c.user_id = v_uid and c.opened_at is null
  order by c.granted_at, c.id;
end;
$$;

-- La capsule de la semaine en cours : reçue ou pas, ouverte ou pas (k09).
-- Une ligne, toujours, sauf capsules fermées.
create or replace function public.my_capsule_week()
returns table (week_start date, received_at timestamptz, opened_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select w.week_start, c.granted_at, c.opened_at
  from (select public.paris_week_start(now()) as week_start) w
  left join public.capsules c
    on c.user_id = (select auth.uid()) and c.origin = 'week' and c.week_start = w.week_start
  where (select auth.uid()) is not null
    and public.capsules_open();
$$;

-- Le catalogue du 43, plus, par série, `in_capsules` ; par vignette, son
-- édition et la date de sortie de celle-ci. La vignette d'une édition pas
-- encore sortie est masquée ici, par la base (D3, D20) : ni nom, ni contenu,
-- ni dos ; seulement sa case, sa rareté, sa teinte et sa date.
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
  vignette_hidden boolean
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
           (v.edition_id is not null
             and (e.released_at is null or e.released_at > now())) as hidden
    from public.vignettes v
    left join public.editions e on e.id = v.edition_id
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
         s.in_capsules, v.edition_id, v.edition_released_at, v.hidden
  from shown s
  join cases v on v.series_id = s.id
  where public.collection_open()
  order by s.position, s.name, s.id, v.number;
$$;

-- ─── 7. Notifs (§6.8, D17) ───────────────────────────────────────────────
--
-- Celles du 43, plus une capsule de la semaine, d'une édition ou offerte,
-- sa provenance et le titre de l'édition en détail (`week|`,
-- `edition|Le Bento du Nouvel An`, `gift|`). La capsule d'un succès ne fait
-- pas de ligne à part : la ligne du succès la dit, dans la 2.5.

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
    and c.granted_at <= now();
$$;

-- ─── 8. Les gestes du back-office (§6.10) ────────────────────────────────

-- Offrir une capsule (§12.3 de la roadmap) : tirée comme celle de la
-- semaine (D16). Le garde-fou refuse un compte non gardé ; le motif est
-- aussi au journal du back-office.
create or replace function public.admin_give_capsule(p_user uuid, p_reason text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.capsules (user_id, origin, gift_reason)
  values (p_user, 'gift', btrim(p_reason))
  returning id into v_id;
  return v_id;
end;
$$;

-- Choisir la vignette d'une édition (`p_vignette` à null pour la retirer),
-- puis donner sa capsule à ceux qui l'ont publiée à temps. Rend le nombre de
-- capsules posées.
create or replace function public.admin_set_edition_vignette(p_edition smallint, p_vignette uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_total integer := 0;
begin
  if not exists (select 1 from public.editions e where e.id = p_edition) then
    raise exception 'editions : édition introuvable'
      using errcode = '22023';
  end if;

  update public.vignettes v
  set edition_id = null
  where v.edition_id = p_edition
    and v.id is distinct from p_vignette;

  if p_vignette is not null then
    update public.vignettes v
    set edition_id = p_edition
    where v.id = p_vignette;
    if not found then
      raise exception 'vignettes : vignette introuvable'
        using errcode = '22023';
    end if;

    for v_user in
      select distinct b.user_id
      from public.bentos b
      where b.edition_id = p_edition and b.first_published_at is not null
    loop
      v_total := v_total + public.grant_capsules_safely(v_user, null);
    end loop;
  end if;
  return v_total;
end;
$$;

-- ─── 9. Le push de l'annonce d'une série (§6.9) ──────────────────────────

-- Une série s'annonce une fois : le back-office pose l'heure avant l'envoi,
-- seulement si personne ne l'a fait, et l'efface si Expo était injoignable.
alter table public.vignette_series add column if not exists announced_at timestamptz;

alter table public.push_tickets drop constraint if exists push_tickets_kind_check;
alter table public.push_tickets
  add constraint push_tickets_kind_check
  check (kind in ('item_moderated', 'edition_released', 'social', 'achievement', 'collection_series'));

alter table public.push_health drop constraint if exists push_health_last_sent_kind_check;
alter table public.push_health
  add constraint push_health_last_sent_kind_check
  check (last_sent_kind in ('item_moderated', 'edition_released', 'social', 'achievement', 'collection_series'));

-- ─── 10. Le récap Discord (§9) ───────────────────────────────────────────
--
-- Le récap de 8 h du 43 gagne deux lignes, capsules ouvertes
-- (`capsules_open()`, la collection et son interrupteur) : les capsules
-- données dans les 24 h, avec leur provenance, et celles ouvertes. Une
-- capsule compte à son arrivée (`granted_at`), celles du passé posées à
-- l'allumage comprises (D1). Rien que des nombres.

create or replace function public.daily_recap_capsule_counts(p_at timestamptz default now())
returns table (
  given_week        bigint,
  given_achievement bigint,
  given_edition     bigint,
  given_gift        bigint,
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
    (select count(*) from c where c.opened),
    public.capsules_open();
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
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  select * into v_caps from public.daily_recap_capsule_counts(p_at);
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
  return v_figures;
end;
$$;

-- Le texte du 43, deux lignes de plus après les boîtes : « Capsules
-- données : **7** (semaine 3, succès 2, édition 1, offertes 1) », les
-- provenances à zéro tues, et « Capsules ouvertes : **5** ».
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

revoke all on function public.capsules_open() from public, anon, authenticated;
revoke all on function public.paris_week_start(timestamptz) from public, anon, authenticated;
revoke all on function public.vignettes_edition_guard() from public, anon, authenticated;
revoke all on function public.vignette_series_edition_guard() from public, anon, authenticated;
revoke all on function public.capsules_guard() from public, anon, authenticated;
revoke all on function public.grant_capsules(uuid, text) from public, anon, authenticated;
revoke all on function public.grant_capsules_safely(uuid, text) from public, anon, authenticated;
revoke all on function public.capsules_on_bento() from public, anon, authenticated;
revoke all on function public.capsules_on_bento_item() from public, anon, authenticated;
revoke all on function public.capsules_on_comment() from public, anon, authenticated;
revoke all on function public.capsules_on_item() from public, anon, authenticated;
revoke all on function public.capsules_on_achievement() from public, anon, authenticated;
revoke all on function public.capsule_odds() from public, anon, authenticated;
revoke all on function public.capsule_pool() from public, anon, authenticated;
revoke all on function public.capsule_draw(double precision, double precision) from public, anon, authenticated;
revoke all on function public.open_capsule(uuid) from public, anon, authenticated;
revoke all on function public.my_capsules() from public, anon, authenticated;
revoke all on function public.my_capsule_week() from public, anon, authenticated;
revoke all on function public.collection_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.notification_events_v2(uuid) from public, anon, authenticated;
revoke all on function public.admin_give_capsule(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_set_edition_vignette(smallint, uuid) from public, anon, authenticated;
revoke all on function public.daily_recap_capsule_counts(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_figures(timestamptz) from public, anon, authenticated;
revoke all on function public.daily_recap_text(timestamptz, jsonb) from public, anon, authenticated;

grant execute on function public.collection_catalogue(uuid) to anon, authenticated;
grant execute on function public.open_capsule(uuid) to authenticated;
grant execute on function public.my_capsules() to authenticated;
grant execute on function public.my_capsule_week() to authenticated;
grant execute on function public.admin_give_capsule(uuid, text) to service_role;
grant execute on function public.admin_set_edition_vignette(smallint, uuid) to service_role;

comment on table public.capsules is
  'Chantier 44 (§6.1) : les capsules d''un compte gardé, une par semaine, une '
  'par succès, une par édition, et celles offertes. Sans droit client.';
comment on column public.capsules.week_trigger is
  'Le geste qui a donné la capsule de la semaine : publish, retouch, comment, item (D6).';
comment on column public.capsules.gift_reason is
  'Le motif d''une capsule offerte par l''équipe ; jamais montré au compte.';
comment on column public.capsules.copy_id is
  'L''exemplaire donné à l''ouverture ; posé avec `opened_at`, une seule fois (D10).';
comment on column public.vignette_series.announced_at is
  'Chantier 44 (§6.9) : quand la série a été annoncée par push, une seule fois. '
  'Posée par le back-office.';
comment on column public.vignettes.edition_id is
  'Chantier 44 (§6.6) : l''édition dont c''est la vignette, dans une série '
  'd''édition ; masquée au catalogue avant la sortie de l''édition (D3).';
comment on function public.capsules_open() is
  'Chantier 44 : les capsules sont-elles ouvertes ? La collection et son interrupteur.';
comment on function public.paris_week_start(timestamptz) is
  'Chantier 44 (D6) : le lundi de la semaine, heure de Paris. Interne.';
comment on function public.grant_capsules(uuid, text) is
  'Chantier 44 (§6.2) : pose les capsules qui manquent à un compte gardé. Interne.';
comment on function public.grant_capsules_safely(uuid, text) is
  'Chantier 44 : `grant_capsules` qui ne bloque jamais un geste. Interne.';
comment on function public.capsule_odds() is
  'Chantier 44 (D17 de la roadmap, D22) : les chances, 85 / 12 / 3. Interne.';
comment on function public.capsule_pool() is
  'Chantier 44 (§6.3) : les vignettes en jeu dans les capsules. Interne.';
comment on function public.capsule_draw(double precision, double precision) is
  'Chantier 44 (§6.3, D9) : le tirage, deux nombres de [0, 1) ; null sans '
  'vignette en jeu. Interne.';
comment on function public.open_capsule(uuid) is
  'Chantier 44 (§6.4, D10) : ouvre une capsule du compte connecté ; rejouable.';
comment on function public.my_capsules() is
  'Chantier 44 (§6.5) : les capsules fermées du compte connecté, après avoir '
  'posé ce qui manque.';
comment on function public.my_capsule_week() is
  'Chantier 44 (§6.5) : la capsule de la semaine en cours du compte connecté (k09).';
comment on function public.collection_catalogue(uuid) is
  'Chantiers 43 et 44 : les séries sorties et leurs vignettes, plus les séries '
  'retirées que possède le compte donné ; la vignette d''une édition à venir '
  'masquée (D3) ; rien collection éteinte.';
comment on function public.notification_events_v2(uuid) is
  'Chantiers 43 et 44 (D14 du 43, D17) : les évènements de Notifs, plus ceux '
  'de la collection et des capsules. Interne.';
comment on function public.admin_give_capsule(uuid, text) is
  'Chantier 44 (§6.10) : offre une capsule à un membre gardé. Back-office seulement.';
comment on function public.admin_set_edition_vignette(smallint, uuid) is
  'Chantier 44 (§6.10) : choisit la vignette d''une édition et donne sa '
  'capsule à ceux qui l''ont publiée à temps. Back-office seulement.';
comment on function public.daily_recap_capsule_counts(timestamptz) is
  'Chantier 44 (§9) : capsules données par provenance et capsules ouvertes '
  'sur 24 h, pour le récap Discord (docs/RECAP-DISCORD.md).';

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=… node apps/mobile/scripts/check-capsules.mjs
--
-- En production, en lecture seule : `apps/mobile/scripts/check-capsules.sql`.
