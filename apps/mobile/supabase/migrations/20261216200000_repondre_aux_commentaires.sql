-- ─────────────────────────────────────────────────────────────────────────
-- Répondre à un commentaire
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 62. Cf. `docs/UX-62-REPONDRE-AUX-COMMENTAIRES.md`, §5.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les
-- échanges (`20261214100000_echanges.sql`), dont elle reprend deux fonctions ;
-- sans lien avec `20261216100000_mesurer_le_retour.sql`.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. trois colonnes sur `bento_comments` : le fil, sa date, le commentaire
--      visé ;
--   2. `post_comment`, avec un commentaire auquel répondre ;
--   3. `list_bento_threads`, la liste de l'app, rangée par fils ;
--   4. la sorte `comment_reply`, dans Notifs et au journal des push.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0 appelle `post_comment` avec `p_bento` et `p_body`, et lit
-- `list_bento_comments` : le troisième paramètre a une valeur par défaut, la
-- liste ne change pas et rend les réponses à plat. `notification_events`, que
-- lit sa zone Notifs, ne change pas non plus.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : les commentaires existants gardent leurs colonnes neuves vides.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément, **avant** la fusion
-- (§7). Avant, sur une pile locale : `apps/mobile/scripts/check-replies.mjs`.
-- Après, en lecture seule : `apps/mobile/scripts/check-replies.sql`.

-- ─── 1. Le fil (R1, R7) ──────────────────────────────────────────────────

alter table public.bento_comments
  -- Le commentaire en tête du fil. Sans clé étrangère, exprès : les réponses
  -- restent ensemble quand il est supprimé.
  add column if not exists thread_id uuid,
  -- Sa date, pour ranger et paginer les fils sans lui.
  add column if not exists thread_at timestamptz,
  -- Le commentaire visé, lui-même une réponse ou non. Il dit le « @pseudo » et
  -- qui l'on prévient ; supprimé, il emporte les deux.
  add column if not exists reply_to uuid
    references public.bento_comments (id) on delete set null;

alter table public.bento_comments drop constraint if exists bento_comments_thread_shape;
alter table public.bento_comments add constraint bento_comments_thread_shape check (
  (thread_id is null) = (thread_at is null)
  and (reply_to is null or thread_id is not null)
);

create index if not exists bento_comments_reply_to
  on public.bento_comments (reply_to) where reply_to is not null;

comment on table public.bento_comments is
  'Chantier 22 : les commentaires d''un bento. Écrits par `post_comment`, lus '
  'par `list_bento_threads` (chantier 62) et, pour la 2.0.0, par '
  '`list_bento_comments` ; supprimés par `delete_comment` ; masqués par le '
  'back-office, avec un motif que seul l''auteur voit (D8). Une réponse porte '
  'son fil ; un commentaire, rien.';
comment on column public.bento_comments.thread_id is
  'Chantier 62 : le commentaire en tête du fil, vide pour lui. Sans clé étrangère : '
  'le fil survit à sa tête.';
comment on column public.bento_comments.thread_at is
  'Chantier 62 : la date de la tête du fil.';
comment on column public.bento_comments.reply_to is
  'Chantier 62 : le commentaire auquel celui-ci répond ; vide s''il a été supprimé.';

-- ─── 2. Répondre (R5, R6) ────────────────────────────────────────────────

-- `post_comment` du 22, et le commentaire visé. Supprimée puis recréée : une
-- seconde version à côté rendrait l'appel à deux paramètres ambigu.
drop function if exists public.post_comment(uuid, text);
drop function if exists public.post_comment(uuid, text, uuid);

create function public.post_comment(p_bento uuid, p_body text, p_reply_to uuid default null)
returns table (
  id uuid,
  bento_id uuid,
  body text,
  status text,
  hidden_reason text,
  created_at timestamptz,
  author_id uuid,
  author_pseudo text,
  author_avatar text,
  is_mine boolean,
  can_delete boolean,
  thread_id uuid,
  thread_at timestamptz,
  reply_to uuid,
  reply_to_pseudo text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid           uuid := auth.uid();
  v_owner         uuid;
  v_published     timestamptz;
  v_accepts       boolean;
  v_kept          boolean;
  v_body          text;
  v_id            uuid;
  v_target_author uuid;
  v_thread        uuid;
  v_thread_at     timestamptz;
begin
  if v_uid is null then
    raise exception 'comment_needs_session' using errcode = '42501';
  end if;

  if not coalesce((select c.comments_enabled from public.app_config c where c.id = 1), true) then
    raise exception 'comments_closed' using errcode = '55000';
  end if;

  select b.user_id, b.published_at, u.accept_comments
    into v_owner, v_published, v_accepts
  from public.bentos b
  join public.users u on u.id = b.user_id
  where b.id = p_bento;

  if not found or v_published is null then
    raise exception 'bento_not_found' using errcode = 'P0002';
  end if;
  if not v_accepts then
    raise exception 'comments_closed' using errcode = '55000';
  end if;

  -- D3 du 22, dans l'ordre où l'app les demande : un bento publié, donc un
  -- profil et ses règles acceptées, puis un compte gardé.
  if not exists (
    select 1 from public.bentos b
    where b.user_id = v_uid and b.published_at is not null
  ) then
    raise exception 'comment_needs_bento' using errcode = '42501';
  end if;
  if (select u.terms_accepted_at from public.users u where u.id = v_uid) is null then
    raise exception 'comment_needs_terms' using errcode = '42501';
  end if;
  select (not coalesce(a.is_anonymous, true)) and a.email is not null
    into v_kept
  from auth.users a
  where a.id = v_uid;
  if not coalesce(v_kept, false) then
    raise exception 'comment_needs_kept_account' using errcode = '42501';
  end if;

  -- D9 du 22 : bloqué par le propriétaire.
  if exists (
    select 1 from public.account_blocks k
    where k.blocker_id = v_owner and k.blocked_id = v_uid
  ) then
    raise exception 'comment_not_allowed' using errcode = '42501';
  end if;

  -- On ne répond qu'à un commentaire que l'on voit, sur le même bento, et pas à
  -- qui nous a bloqué. Répondre à une réponse garde le fil de celle-ci.
  -- `for key share` : il ne peut plus être supprimé avant la fin de l'écriture.
  if p_reply_to is not null then
    select c.author_id, coalesce(c.thread_id, c.id), coalesce(c.thread_at, c.created_at)
      into v_target_author, v_thread, v_thread_at
    from public.bento_comments c
    where c.id = p_reply_to
      and c.bento_id = p_bento
      and c.status = 'visible'
      and not exists (
        select 1 from public.account_blocks k
        where k.blocked_id = c.author_id and k.blocker_id in (v_owner, v_uid)
      )
    for key share of c;
    if not found then
      raise exception 'comment_reply_gone' using errcode = 'P0002';
    end if;
    if exists (
      select 1 from public.account_blocks k
      where k.blocker_id = v_target_author and k.blocked_id = v_uid
    ) then
      raise exception 'comment_reply_not_allowed' using errcode = '42501';
    end if;
  end if;

  -- D6 du 22 : une ligne, 1 à 280 caractères, ni lien ni mot refusé. Les blancs
  -- réduits d'abord : `btrim` seul ne retire que les espaces, et un texte
  -- fait de sauts de ligne devenait un commentaire d'un espace.
  v_body := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(v_body) = 0 or char_length(v_body) > 280 or v_body ~ '[[:cntrl:]]' then
    raise exception 'comment_invalid' using errcode = '22023';
  end if;
  if public.comment_filter_hit(v_body) is not null then
    raise exception 'comment_refused_filter' using errcode = '23514';
  end if;

  -- D7 du 22 : 5 par minute, 50 par jour, réponses comprises.
  if (select count(*) from public.bento_comments c
      where c.author_id = v_uid and c.created_at > now() - interval '1 minute') >= 5
     or (select count(*) from public.bento_comments c
         where c.author_id = v_uid and c.created_at > now() - interval '1 day') >= 50 then
    raise exception 'comment_too_fast' using errcode = '54000';
  end if;

  insert into public.bento_comments (bento_id, author_id, body, thread_id, thread_at, reply_to)
  values (p_bento, v_uid, v_body, v_thread, v_thread_at, p_reply_to)
  returning bento_comments.id into v_id;

  return query
    select c.id, c.bento_id, c.body, c.status, c.hidden_reason, c.created_at,
           c.author_id, u.pseudo, u.avatar, true, true,
           c.thread_id, c.thread_at, c.reply_to,
           (select t.pseudo from public.users t where t.id = v_target_author)
    from public.bento_comments c
    join public.users u on u.id = c.author_id
    where c.id = v_id;
end;
$$;

-- ─── 3. Lire par fils (R4, R7) ───────────────────────────────────────────

-- Les mêmes commentaires que `list_bento_comments`, sous les mêmes règles (D8,
-- D9, D14, D15 du 22), rangés : une page est faite des `p_limit` fils les plus
-- récents avant `p_before`, la date de leur tête, avec toutes leurs réponses,
-- dans l'ordre où l'app les montre. Un fil dont la tête n'est pas visible du
-- lecteur commence par une réponse : l'app le dit. Le pseudo visé ne se rend
-- que si le commentaire visé se voit.
create or replace function public.list_bento_threads(
  p_bento uuid,
  p_before timestamptz default null,
  p_limit int default 50
)
returns table (
  id uuid,
  bento_id uuid,
  body text,
  status text,
  hidden_reason text,
  created_at timestamptz,
  author_id uuid,
  author_pseudo text,
  author_avatar text,
  is_mine boolean,
  can_delete boolean,
  thread_id uuid,
  thread_at timestamptz,
  reply_to uuid,
  reply_to_pseudo text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid       uuid := auth.uid();
  v_owner     uuid;
  v_published timestamptz;
  v_accepts   boolean;
begin
  if not coalesce((select c.comments_enabled from public.app_config c where c.id = 1), true) then
    return;
  end if;

  select b.user_id, b.published_at, u.accept_comments
    into v_owner, v_published, v_accepts
  from public.bentos b
  join public.users u on u.id = b.user_id
  where b.id = p_bento;

  if not found or v_published is null or not v_accepts then
    return;
  end if;

  return query
    with seen as (
      select c.*,
             coalesce(c.thread_id, c.id) as head,
             coalesce(c.thread_at, c.created_at) as head_at
      from public.bento_comments c
      where c.bento_id = p_bento
        and (c.status = 'visible' or c.author_id = v_uid)
        and not exists (
          select 1 from public.account_blocks k
          where k.blocked_id = c.author_id
            and (k.blocker_id = v_owner or k.blocker_id = v_uid)
        )
    ),
    page as (
      select s.head, min(s.head_at) as head_at
      from seen s
      group by s.head
      having p_before is null or min(s.head_at) < p_before
      order by min(s.head_at) desc, s.head desc
      limit least(greatest(coalesce(p_limit, 50), 1), 100)
    )
    select s.id, s.bento_id, s.body, s.status,
           case when s.author_id = v_uid then s.hidden_reason end,
           s.created_at, s.author_id, u.pseudo, u.avatar,
           s.author_id = v_uid,
           s.author_id = v_uid or v_owner = v_uid,
           s.thread_id, s.thread_at, t.id, tu.pseudo
    from page p
    join seen s on s.head = p.head
    join public.users u on u.id = s.author_id
    left join seen t on t.id = s.reply_to
    left join public.users tu on tu.id = t.author_id
    order by p.head_at, p.head, (s.thread_id is not null), s.created_at, s.id;
end;
$$;

-- ─── 4. Notifs (R2) ──────────────────────────────────────────────────────

-- Celle des échanges, plus les réponses. Seule la 2.5 la lit.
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
  -- Chantier 62 (R2) : qui me répond ne me « commente » pas en plus. Un compte
  -- n'écrit pas deux commentaires au même instant : la date le désigne.
  where e.kind <> 'comment'
     or not exists (
       select 1
       from public.bento_comments c
       join public.bento_comments t on t.id = c.reply_to
       where c.bento_id = e.bento_id
         and c.author_id = e.actor_id
         and c.created_at = e.at
         and t.author_id = p_viewer
     )

  -- Une réponse à mon commentaire (chantier 62), groupées par commentaire. Les
  -- règles de la liste : ni masquée, ni d'un compte bloqué par moi ou par le
  -- propriétaire du bento, ni sur un bento qui ne montre plus ses commentaires.
  union all
  select 'comment_reply', 'comment_reply:' || t.id::text, c.created_at, c.author_id,
         c.bento_id, null::uuid, null::uuid, null::text, c.body
  from public.bento_comments t
  join public.bento_comments c on c.reply_to = t.id
  join public.bentos b on b.id = c.bento_id
  join public.users o on o.id = b.user_id
  where p_viewer is not null
    and t.author_id = p_viewer
    and c.author_id <> p_viewer
    and c.status = 'visible'
    and b.published_at is not null
    and o.accept_comments
    and coalesce((select a.comments_enabled from public.app_config a where a.id = 1), true)
    and public.notifications_open()
    and c.created_at > now() - interval '90 days'
    and c.created_at <= now()
    and not exists (
      select 1 from public.account_blocks k
      where (k.blocker_id in (p_viewer, b.user_id) and k.blocked_id = c.author_id)
         or (k.blocker_id = c.author_id and k.blocked_id = p_viewer)
    )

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

-- ─── 5. Le journal des push (R2) ─────────────────────────────────────────

alter table public.push_social_events drop constraint if exists push_social_events_kind_check;
alter table public.push_social_events add constraint push_social_events_kind_check
  check (kind in ('follow', 'follow_request', 'like', 'comment', 'comment_reply', 'followed_bento',
                  'trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired'));

alter table public.push_social_events drop constraint if exists push_social_events_shape;
alter table public.push_social_events add constraint push_social_events_shape check (
     (kind in ('follow', 'follow_request') and bento_id is null and comment_id is null and trade_id is null)
  or (kind in ('like', 'followed_bento') and bento_id is not null and comment_id is null and trade_id is null)
  or (kind in ('comment', 'comment_reply')
      and bento_id is not null and comment_id is not null and trade_id is null)
  or (kind in ('trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired')
      and trade_id is not null and bento_id is null and comment_id is null)
);

-- Une réponse prévient deux personnes : une fois par commentaire et par
-- personne, plus une fois par commentaire. Deux réponses du même compte au même
-- sont deux gestes.
drop index if exists public.push_social_events_once_per_comment;
create unique index push_social_events_once_per_comment
  on public.push_social_events (comment_id, recipient_id);
drop index if exists public.push_social_events_once_per_gesture;
create unique index push_social_events_once_per_gesture
  on public.push_social_events (kind, recipient_id, actor_id, bento_id) nulls not distinct
  where kind not in ('comment', 'comment_reply') and trade_id is null;

-- La personne à qui l'on répond, puis le propriétaire du bento s'il est un
-- autre. `push_social_record` écarte qui se répond à soi-même ou commente son
-- propre bento. Jamais bloquant, comme au 40.
create or replace function public.push_social_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids    uuid[] := '{}';
  v_owner  uuid;
  v_target uuid;
begin
  select b.user_id into v_owner from public.bentos b where b.id = new.bento_id;

  if new.reply_to is not null then
    select t.author_id into v_target from public.bento_comments t where t.id = new.reply_to;
    v_ids := array_append(
      v_ids,
      public.push_social_record('comment_reply', v_target, new.author_id, new.bento_id, new.id)
    );
  end if;

  if v_owner is distinct from v_target then
    v_ids := array_append(
      v_ids,
      public.push_social_record('comment', v_owner, new.author_id, new.bento_id, new.id)
    );
  end if;

  perform public.push_social_post(array_remove(v_ids, null));
  return null;

exception when others then
  return null;
end;
$$;

-- Celle des échanges, plus les réponses.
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
  v_target uuid;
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

  -- Une réponse (chantier 62) : le commentaire visé est encore là et toujours à
  -- lui, la réponse encore visible sur ce bento, qui n'est pas le sien.
  if e.kind = 'comment_reply' then
    select c.status, t.author_id into v_status, v_target
    from public.bento_comments c
    left join public.bento_comments t on t.id = c.reply_to
    where c.id = e.comment_id;
    if not found or v_target is distinct from e.recipient_id then
      return 'undone';
    end if;
    if not coalesce((select a.comments_enabled from public.app_config a where a.id = 1), true) then
      return 'disabled';
    end if;
    if v_status <> 'visible' then
      return 'hidden';
    end if;
    if v_published is null then
      return 'unpublished';
    end if;
    if not coalesce(v_accept_comments, false) then
      return 'setting';
    end if;
    if exists (
      select 1 from public.account_blocks k
      where k.blocker_id = v_owner and k.blocked_id = e.actor_id
    ) then
      return 'blocked';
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

-- ─── 6. Les droits ───────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à `anon`
-- et `authenticated` par des privilèges par défaut. La table reste fermée aux
-- clients.

revoke all on function public.post_comment(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.post_comment(uuid, text, uuid) to authenticated;
revoke all on function public.list_bento_threads(uuid, timestamptz, int) from public, anon, authenticated;
grant execute on function public.list_bento_threads(uuid, timestamptz, int) to authenticated;

revoke all on function public.notification_events_v2(uuid) from public, anon, authenticated;
revoke all on function public.push_social_on_comment() from public, anon, authenticated;
revoke all on function public.push_social_verdict(uuid) from public, anon, authenticated;
grant execute on function public.push_social_verdict(uuid) to service_role;
