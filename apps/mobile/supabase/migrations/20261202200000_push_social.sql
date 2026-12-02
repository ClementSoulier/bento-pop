-- ─────────────────────────────────────────────────────────────────────────
-- Les push des abonnés, des j'aime et des commentaires
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 40, lot 1. Cf. `docs/UX-40-PUSH-SOCIAUX.md`, §5.2, §5.3, §6 et
-- D2, D7 à D13, D17, D21 à D25.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. quatre réglages par appareil sur `push_tokens`, allumés d'office (D3),
--      remis à leur défaut au changement de propriétaire ;
--   2. `push_social_events`, le journal des envois sociaux (D7) : une ligne
--      par geste et par destinataire, qui dédoublonne (D9) ;
--   3. les déclencheurs des j'aime, des commentaires, des abonnements et des
--      premières publications, qui écrivent le journal et préviennent le
--      back-office (§6.2) ;
--   4. `push_social_verdict`, les règles de §5.3 relues avant chaque envoi
--      (D10, D12) ;
--   5. `push_social_take` et `push_social_due`, ce que le back-office appelle
--      au geste et au battement : elles décident, marquent et rendent de quoi
--      écrire le push, le rythme des j'aime compris (D2, D8, D17, D21) ;
--   6. `push_tickets` et `push_health` acceptent la sorte `social` ;
--   7. la purge de nuit efface aussi le journal de plus de 30 jours (D9).
--
-- ─── Inerte tant que les secrets manquent ────────────────────────────────
--
-- Les déclencheurs passent par `push_webhook_post` (chantier 17), qui ne
-- poste rien sans les secrets de coffre. Sans back-office à jour, le journal
-- se remplit et rien ne part ; le battement l'efface au bout de 24 heures
-- (`expired`), la purge au bout de 30 jours.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 1.1 et la 0.1.0 n'enregistrent aucun jeton et ne lisent ni le journal ni
-- les nouvelles colonnes. Les gestes qu'elles font passent par les mêmes
-- fonctions qu'avant : les déclencheurs ne font qu'ajouter au journal, et
-- avalent toute erreur, un geste ne doit jamais échouer à cause d'un push.

-- ─── 1. Les réglages par appareil (D3, §6.3) ─────────────────────────────

alter table public.push_tokens
  add column if not exists social_followers boolean not null default true,
  add column if not exists social_likes     boolean not null default true,
  add column if not exists social_comments  boolean not null default true,
  add column if not exists social_following boolean not null default true;

comment on column public.push_tokens.social_followers is
  'Chantier 40 (D3) : « Abonnés », quand quelqu''un suit ou demande à suivre.';
comment on column public.push_tokens.social_likes is
  'Chantier 40 (D3) : « J''aime », au plus un push par bento et par heure.';
comment on column public.push_tokens.social_comments is
  'Chantier 40 (D3) : « Commentaires », quand quelqu''un commente son bento.';
comment on column public.push_tokens.social_following is
  'Chantier 40 (D3) : « Comptes suivis », quand un compte suivi publie.';

-- Réglés par leur titulaire, comme `transactional` : la règle
-- `push_tokens_update_own` borne les lignes, ce droit borne les colonnes.
grant update (social_followers, social_likes, social_comments, social_following)
  on public.push_tokens to authenticated;

-- L'enregistrement d'un appareil, repris du chantier 17 : au changement de
-- propriétaire, les quatre réglages reviennent aussi à leur défaut.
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
                                then t.social_following else true end
  returning t.* into v_row;

  return v_row;
end;
$$;

revoke all on function public.register_push_token(text, text) from public, anon, authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;

-- ─── 2. Le journal des envois sociaux (D7, §6.1) ─────────────────────────
--
-- `actor_id` n'a pas de clé (D22) : l'auteur d'un j'aime peut être un compte
-- sans profil (D5 du 22), celui d'une publication un profil éditorial sans
-- compte (D6 du 23). Un auteur parti emporte son geste, que `push_social_verdict`
-- ne retrouve plus (`undone`) ; la ligne part avec la purge.
--
-- Pas de contrainte `actor_id <> recipient_id` (D25) : `push_social_record`
-- n'écrit jamais un geste vers soi, mais la réclamation d'un profil invité
-- sans profil (chantier 35) lui donne l'identifiant du compte, et un j'aime
-- que ce compte lui avait laissé le devient par la cascade. Une contrainte
-- ferait échouer la réclamation ; `push_social_verdict` le range en `undone`.

create table if not exists public.push_social_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null
    check (kind in ('follow', 'follow_request', 'like', 'comment', 'followed_bento')),
  recipient_id uuid not null
    references public.users(id) on delete cascade on update cascade,
  actor_id uuid not null,
  bento_id uuid references public.bentos(id) on delete cascade,
  comment_id uuid references public.bento_comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Pris pour l'envoi. Le back-office pose l'erreur d'Expo dans `push_health`.
  sent_at timestamptz,
  -- Pourquoi il n'est pas parti : le geste relu (`push_social_verdict`), trop
  -- vieux pour sonner (`expired`), ou aucun appareil à prévenir (`no_device`,
  -- posé par le back-office).
  skipped text
    check (skipped in ('missing', 'disabled', 'blocked', 'undone', 'hidden',
                       'unpublished', 'setting', 'expired', 'no_device')),
  constraint push_social_events_shape check (
       (kind in ('follow', 'follow_request') and bento_id is null and comment_id is null)
    or (kind in ('like', 'followed_bento') and bento_id is not null and comment_id is null)
    or (kind = 'comment' and bento_id is not null and comment_id is not null)
  ),
  constraint push_social_events_one_outcome check (sent_at is null or skipped is null)
);

-- Le même geste ne sonne qu'une fois (D9) : un j'aime retiré puis remis, un
-- abonnement défait puis refait, retombent sur la même ligne tant que la
-- purge ne l'a pas effacée. `nulls not distinct` : un abonnement n'a pas de
-- bento, et deux `null` doivent se heurter.
create unique index if not exists push_social_events_once_per_gesture
  on public.push_social_events (kind, recipient_id, actor_id, bento_id) nulls not distinct
  where kind <> 'comment';

-- Un commentaire est un geste à lui seul ; l'index sert aussi la clé.
create unique index if not exists push_social_events_once_per_comment
  on public.push_social_events (comment_id);

create index if not exists push_social_events_recipient
  on public.push_social_events (recipient_id);
create index if not exists push_social_events_bento
  on public.push_social_events (bento_id, kind, sent_at)
  where bento_id is not null;
create index if not exists push_social_events_waiting
  on public.push_social_events (created_at)
  where sent_at is null and skipped is null;

comment on table public.push_social_events is
  'Chantier 40 (D7) : une ligne par geste social et par destinataire, écrite '
  'par les déclencheurs, prise par push_social_take et push_social_due. '
  'Dédoublonne (D9), garde l''heure du dernier push de j''aime d''un bento '
  '(D8) et dit pourquoi un push n''est pas parti. Sans accès client.';

alter table public.push_social_events enable row level security;
revoke all on public.push_social_events from anon, authenticated;

-- ─── 3. Écrire le journal, prévenir le back-office (§6.2) ────────────────

-- Une ligne neuve, ou rien : un geste vers soi, ou déjà au journal (D9).
create or replace function public.push_social_record(
  p_kind text,
  p_recipient uuid,
  p_actor uuid,
  p_bento uuid,
  p_comment uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then
    return null;
  end if;

  insert into public.push_social_events (kind, recipient_id, actor_id, bento_id, comment_id)
  values (p_kind, p_recipient, p_actor, p_bento, p_comment)
  on conflict do nothing
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.push_social_record(text, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;

-- Un seul appel par geste, toutes ses lignes ensemble (D23) : une
-- publication en écrit une par abonné.
create or replace function public.push_social_post(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_ids), 0) > 0 then
    perform public.push_webhook_post(
      '/api/push',
      jsonb_build_object('type', 'social', 'ids', to_jsonb(p_ids))
    );
  end if;
end;
$$;

revoke all on function public.push_social_post(uuid[]) from public, anon, authenticated;

-- Les quatre déclencheurs. Chacun avale toute erreur : un j'aime, un
-- commentaire, un abonnement ou une publication ne doivent jamais échouer à
-- cause d'un push. Et chacun ne retient qu'un geste qui vient d'avoir lieu
-- (D11, D24) : la fusion d'un profil invité (chantier 35) réinsère des
-- abonnements à leur date d'origine, qui ne doivent pas sonner.

create or replace function public.push_social_on_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select public.push_social_record('like', b.user_id, new.user_id, new.bento_id, null)
    into v_id
  from public.bentos b
  where b.id = new.bento_id;

  perform public.push_social_post(array_remove(array[v_id], null));
  return null;

exception when others then
  return null;
end;
$$;

revoke all on function public.push_social_on_like() from public, anon, authenticated;

drop trigger if exists bento_likes_push_social on public.bento_likes;
create trigger bento_likes_push_social
  after insert on public.bento_likes
  for each row
  when (new.created_at > now() - interval '1 minute')
  execute function public.push_social_on_like();

-- Le propriétaire du bento seul (D4) ; un commentaire sur son propre bento
-- ne sonne pas (`push_social_record`).
create or replace function public.push_social_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select public.push_social_record('comment', b.user_id, new.author_id, new.bento_id, new.id)
    into v_id
  from public.bentos b
  where b.id = new.bento_id;

  perform public.push_social_post(array_remove(array[v_id], null));
  return null;

exception when others then
  return null;
end;
$$;

revoke all on function public.push_social_on_comment() from public, anon, authenticated;

drop trigger if exists bento_comments_push_social on public.bento_comments;
create trigger bento_comments_push_social
  after insert on public.bento_comments
  for each row
  when (new.status = 'visible' and new.created_at > now() - interval '1 minute')
  execute function public.push_social_on_comment();

-- Un abonnement accepté d'office sonne « te suit », une demande « demande à
-- te suivre ». Accepter une demande ne sonne pas : c'est le geste du suivi.
create or replace function public.push_social_on_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  v_id := public.push_social_record(
    case when new.status = 'pending' then 'follow_request' else 'follow' end,
    new.followed_id, new.follower_id, null, null
  );

  perform public.push_social_post(array_remove(array[v_id], null));
  return null;

exception when others then
  return null;
end;
$$;

revoke all on function public.push_social_on_follow() from public, anon, authenticated;

drop trigger if exists account_follows_push_social on public.account_follows;
create trigger account_follows_push_social
  after insert on public.account_follows
  for each row
  when (new.created_at > now() - interval '1 minute')
  execute function public.push_social_on_follow();

-- Une première publication (D13), à chaque abonné accepté. Le déclencheur
-- `bentos_set_first_published_at` pose `first_published_at` avant celui-ci :
-- une republication le trouve déjà posé et ne sonne pas.
create or replace function public.push_social_on_publish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select array_agg(r.id) into v_ids
  from (
    select public.push_social_record('followed_bento', f.follower_id, new.user_id, new.id, null) as id
    from public.account_follows f
    where f.followed_id = new.user_id
      and f.status = 'accepted'
  ) r
  where r.id is not null;

  perform public.push_social_post(v_ids);
  return null;

exception when others then
  return null;
end;
$$;

revoke all on function public.push_social_on_publish() from public, anon, authenticated;

-- `published_at` et non `first_published_at` : une colonne posée par un
-- déclencheur `before` ne réveille pas un `after update of` qui la nomme.
drop trigger if exists bentos_push_social_insert on public.bentos;
create trigger bentos_push_social_insert
  after insert on public.bentos
  for each row
  when (new.published_at is not null
        and new.first_published_at > now() - interval '1 minute')
  execute function public.push_social_on_publish();

drop trigger if exists bentos_push_social_update on public.bentos;
create trigger bentos_push_social_update
  after update of published_at on public.bentos
  for each row
  when (old.first_published_at is null
        and new.published_at is not null
        and new.first_published_at > now() - interval '1 minute')
  execute function public.push_social_on_publish();

-- ─── 4. Le geste relu avant l'envoi (§5.3, D10, D12) ─────────────────────
--
-- `null` : il peut partir. Sinon, la raison, que `skipped` gardera. Les
-- appareils (réglage de la sorte, régime, 60 jours) sont choisis ensuite par
-- le back-office, comme au 17.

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

revoke all on function public.push_social_verdict(uuid) from public, anon, authenticated;
grant execute on function public.push_social_verdict(uuid) to service_role;

-- ─── 5. Prendre pour l'envoi (D2, D8, D17, D21) ──────────────────────────
--
-- Ce que rendent les deux fonctions : un push à écrire par ligne, avec tout
-- ce que ses textes (§5.1) et son tap demandent. `likes` compte les auteurs
-- distincts d'un push de j'aime, 1 pour un j'aime seul.

create or replace function public.push_social_message(p_ids uuid[], p_likes int)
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
  cases int,
  comment_id uuid,
  comment_body text,
  likes int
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
         case when e.kind = 'like' then p_likes end
  from public.push_social_events e
  left join public.users a on a.id = e.actor_id
  left join public.bentos b on b.id = e.bento_id
  left join public.users o on o.id = b.user_id
  left join public.editions ed on ed.id = b.edition_id
  left join public.bento_comments c on c.id = e.comment_id
  where e.id = p_ids[1];
$$;

revoke all on function public.push_social_message(uuid[], int) from public, anon, authenticated;

-- Au geste : le back-office reçoit les identifiants du déclencheur. Chaque
-- ligne n'est prise qu'une fois, même par deux appels simultanés. Un j'aime
-- attend s'il est déjà parti un push de j'aime pour ce bento dans l'heure.
create or replace function public.push_social_take(p_ids uuid[])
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
  cases int,
  comment_id uuid,
  comment_body text,
  likes int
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

revoke all on function public.push_social_take(uuid[]) from public, anon, authenticated;
grant execute on function public.push_social_take(uuid[]) to service_role;

-- Au battement (§7) : ce qui a trop attendu se range, les j'aime de l'heure
-- partent groupés, et les gestes que le déclencheur n'a pas pu passer sont
-- repris dans les 24 heures (D17).
create or replace function public.push_social_due()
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
  cases int,
  comment_id uuid,
  comment_body text,
  likes int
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

revoke all on function public.push_social_due() from public, anon, authenticated;
grant execute on function public.push_social_due() to service_role;

-- ─── 6. Les tickets et la santé acceptent la sorte `social` (§6.4) ───────

alter table public.push_tickets drop constraint if exists push_tickets_kind_check;
alter table public.push_tickets
  add constraint push_tickets_kind_check
  check (kind in ('item_moderated', 'edition_released', 'social'));

alter table public.push_tickets
  add column if not exists social_event_id uuid
    references public.push_social_events(id) on delete set null;

create index if not exists push_tickets_social_event_id
  on public.push_tickets (social_event_id) where social_event_id is not null;

comment on column public.push_tickets.social_event_id is
  'Le geste social notifié (social), le premier pour un push de j''aime groupé.';

alter table public.push_health drop constraint if exists push_health_last_sent_kind_check;
alter table public.push_health
  add constraint push_health_last_sent_kind_check
  check (last_sent_kind in ('item_moderated', 'edition_released', 'social'));

-- ─── 7. La purge de nuit (D9) ────────────────────────────────────────────
--
-- Reprise du chantier 17, plus le journal : passé 30 jours, un geste refait
-- peut sonner de nouveau.

create or replace function public.push_purge()
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.push_tickets
  where checked_at < now() - interval '30 days'
     or (checked_at is null and created_at < now() - interval '31 days');

  delete from public.push_social_events
  where created_at < now() - interval '30 days';

  delete from cron.job_run_details
  where end_time < now() - interval '7 days';
end;
$$;

revoke all on function public.push_purge() from public, anon, authenticated;

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=supabase_db_<project_id> \
--     node apps/mobile/scripts/check-push-social.mjs
--
-- En production, en lecture seule, juste après l'avoir appliquée :
-- `apps/mobile/scripts/check-push-social.sql`.
