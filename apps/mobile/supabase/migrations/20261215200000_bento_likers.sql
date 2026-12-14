-- ─────────────────────────────────────────────────────────────────────────
-- Voir qui a aimé son bento
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 54. Cf. `docs/UX-54-QUI-A-AIME.md`, §6.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Après les
-- échanges (`20261214100000_echanges.sql`), sans en dépendre.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. l'interrupteur `app_config.likers_enabled`, éteint (D13) ;
--   2. `bento_likes.named` : ce cœur peut-il donner le nom de son auteur ? Non
--      pour tous ceux d'aujourd'hui (D3) ;
--   3. `set_like_named`, le cœur d'une app qui a prévenu (D3, D4) ;
--   4. `bento_likers`, la liste, au seul propriétaire du bento (D1, D2) ;
--   5. l'export de ses données : chaque cœur dit s'il donne un nom (D12).
--
-- ─── La promesse faite aux membres ───────────────────────────────────────
--
-- Jusqu'ici, « le nombre est public, la liste non » (D5 du chantier 22), et la
-- politique de confidentialité le dit. Un cœur ne donne donc un nom que si la
-- version de l'app qui l'a posé l'avait annoncé : elle appelle
-- `set_like_named`. Les versions d'avant appellent `set_like`, inchangée, et
-- leurs cœurs restent comptés sans nom, même posés après cette migration.
-- Aucune date à choisir, et rien à reprendre si la sortie glisse.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0 lit `bento_social` et appelle `set_like` : ni l'une ni l'autre ne
-- change. Son export reçoit une clé de plus par cœur, recopiée telle quelle.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : deux colonnes neuves, à faux partout, sans réécrire les tables.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Avant, sur une pile
-- locale : `apps/mobile/scripts/check-likers.mjs`. Après, en lecture seule :
-- `apps/mobile/scripts/check-likers.sql`.

-- ─── 1. L'interrupteur (D13) ─────────────────────────────────────────────

alter table public.app_config
  add column if not exists likers_enabled boolean not null default false;

comment on column public.app_config.likers_enabled is
  'Voir qui a aimé son bento (chantier 54). Éteint, personne ne lit la liste et '
  'aucun cœur neuf ne donne de nom. À n''allumer qu''une fois la politique de '
  'confidentialité en ligne.';

create or replace function public.likers_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.likers_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. Un cœur qui donne un nom, ou non (D3) ────────────────────────────

alter table public.bento_likes
  add column if not exists named boolean not null default false;

comment on column public.bento_likes.named is
  'Vrai quand l''app avait prévenu que le propriétaire du bento verrait le '
  'pseudo (`set_like_named`). Faux pour tous les cœurs d''avant le chantier 54 '
  'et ceux des versions plus anciennes : comptés, jamais nommés.';

comment on table public.bento_likes is
  'Chantier 22 (D1, D5) : un cœur par compte et par bento publié, jamais le '
  'sien. Écrit par `set_like` et `set_like_named`, compté par `bento_social`. '
  'Le nombre est public ; la liste, au seul propriétaire du bento, et sans les '
  'cœurs qui ne donnent pas de nom (chantier 54).';

-- ─── 3. Aimer en donnant son nom (D3, D4) ────────────────────────────────

-- Les règles restent à `set_like` : bento publié, jamais le sien, jamais chez
-- qui refuse les cœurs ou vous a bloqué. Seul un cœur neuf prend le nom : un
-- cœur déjà posé sans nom le reste, tant qu'il n'est pas retiré puis redonné.
create or replace function public.set_like_named(p_bento uuid, p_liked boolean)
returns table (likes int, liked boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid   uuid := auth.uid();
  v_had   boolean;
  v_likes int;
  v_liked boolean;
begin
  v_had := exists (
    select 1 from public.bento_likes l
    where l.bento_id = p_bento and l.user_id = v_uid
  );

  select s.likes, s.liked into v_likes, v_liked
  from public.set_like(p_bento, p_liked) s;

  if v_liked and not v_had and public.likers_open() then
    update public.bento_likes l
    set named = true
    where l.bento_id = p_bento and l.user_id = v_uid;
  end if;

  return query select v_likes, v_liked;
end;
$$;

-- ─── 4. La liste (D1, D2, D5, D6, D7, D9) ────────────────────────────────

-- `null` pour qui n'est pas le propriétaire, pour un bento hors ligne, pour un
-- propriétaire qui n'affiche pas les j'aime, interrupteur éteint : un seul
-- refus, muet, qui n'apprend rien de plus.
--
-- Au propriétaire : `total`, le nombre du cœur, celui de `bento_social`, et
-- `people`, une page de ceux qui donnent un nom, du plus récent au plus
-- ancien. L'écart entre les deux se dit sans détail : cœurs d'avant, comptes
-- sans pseudo et comptes bloqués y sont mêlés, pour que personne ne lise dans
-- la liste qu'on l'a bloqué (D7).
--
-- La clé de `bento_likes` commence par le bento : les cœurs d'un bento se
-- lisent par elle, sans autre index.
create or replace function public.bento_likers(
  p_bento uuid,
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.likers_open() then
    return null;
  end if;

  if not exists (
    select 1
    from public.bentos b
    join public.users u on u.id = b.user_id
    where b.id = p_bento
      and b.user_id = v_uid
      and b.published_at is not null
      and u.accept_likes
  ) then
    return null;
  end if;

  return (
    with page as (
      select u.id, u.pseudo, u.display_name, u.avatar, l.created_at
      from public.bento_likes l
      join public.users u on u.id = l.user_id
      where l.bento_id = p_bento
        and l.named
        and not exists (
          select 1 from public.account_blocks k
          where (k.blocker_id = v_uid and k.blocked_id = l.user_id)
             or (k.blocker_id = l.user_id and k.blocked_id = v_uid)
        )
        and (p_before is null
             or (l.created_at, l.user_id) < (p_before, coalesce(p_before_id, l.user_id)))
      order by l.created_at desc, l.user_id desc
      limit least(greatest(coalesce(p_limit, 50), 1), 50)
    )
    select jsonb_build_object(
      'total', (select count(*) from public.bento_likes l where l.bento_id = p_bento),
      'people', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'user_id', p.id,
                 'pseudo', p.pseudo,
                 'display_name', p.display_name,
                 'avatar', p.avatar,
                 'liked_at', p.created_at)
               order by p.created_at desc, p.id desc)
        from page p), '[]'::jsonb)
    )
  );
end;
$$;

-- ─── 5. L'export de ses données (D12) ────────────────────────────────────

-- L'export du 27, chaque cœur disant en plus s'il donne un nom.
create or replace function public.my_social_export()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'bento_id', c.bento_id, 'body', c.body,
               'status', c.status, 'created_at', c.created_at)
             order by c.created_at)
      from public.bento_comments c
      where c.author_id = auth.uid()), '[]'::jsonb),
    'likes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'bento_id', l.bento_id, 'created_at', l.created_at, 'named', l.named)
             order by l.created_at)
      from public.bento_likes l
      where l.user_id = auth.uid()), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object('blocked_id', k.blocked_id, 'created_at', k.created_at)
             order by k.created_at)
      from public.account_blocks k
      where k.blocker_id = auth.uid()), '[]'::jsonb),
    'whys', coalesce((
      select jsonb_agg(jsonb_build_object(
               'bento_id', w.bento_id, 'case', g.key, 'body', w.body,
               'status', w.status, 'hidden_reason', w.hidden_reason,
               'updated_at', w.updated_at)
             order by w.bento_id, g.display_order)
      from public.bento_whys w
      join public.bentos b on b.id = w.bento_id
      join public.bento_categories g on g.id = w.category_id
      where b.user_id = auth.uid()), '[]'::jsonb),
    'follows', jsonb_build_object(
      'following', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'user_id', f.followed_id, 'pseudo', u.pseudo, 'status', f.status,
                 'created_at', f.created_at, 'accepted_at', f.accepted_at)
               order by f.created_at)
        from public.account_follows f
        left join public.users u on u.id = f.followed_id
        where f.follower_id = auth.uid()), '[]'::jsonb),
      'followers', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'user_id', f.follower_id, 'pseudo', u.pseudo, 'status', f.status,
                 'created_at', f.created_at, 'accepted_at', f.accepted_at)
               order by f.created_at)
        from public.account_follows f
        left join public.users u on u.id = f.follower_id
        where f.followed_id = auth.uid()), '[]'::jsonb)
    ),
    'notifications', jsonb_build_object(
      'seen_at', (select r.seen_at from public.notification_reads r where r.user_id = auth.uid())
    ),
    'social_links', jsonb_build_object(
      'instagram', (select l.instagram from public.account_links l where l.user_id = auth.uid()),
      'tiktok', (select l.tiktok from public.account_links l where l.user_id = auth.uid()),
      'visible', (select u.social_visible from public.users u where u.id = auth.uid())
    ),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object('key', a.key, 'unlocked_at', a.unlocked_at)
             order by a.unlocked_at, a.key)
      from public.account_achievements a
      where a.user_id = auth.uid()), '[]'::jsonb)
  );
$$;

-- ─── 6. Les droits ───────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à `anon`
-- et `authenticated` par des privilèges par défaut. La table, elle, reste
-- fermée aux clients : ni lecture ni écriture directe, colonne neuve comprise.

revoke all on function public.likers_open() from public, anon, authenticated;
revoke all on function public.set_like_named(uuid, boolean) from public, anon, authenticated;
revoke all on function public.bento_likers(uuid, timestamptz, uuid, integer) from public, anon, authenticated;
revoke all on function public.my_social_export() from public, anon, authenticated;

grant execute on function public.set_like_named(uuid, boolean) to authenticated;
grant execute on function public.bento_likers(uuid, timestamptz, uuid, integer) to authenticated;
grant execute on function public.my_social_export() to authenticated;

comment on function public.likers_open() is
  'Chantier 54 (D13) : l''interrupteur `app_config.likers_enabled`, éteint par '
  'défaut. Interne.';
comment on function public.set_like_named(uuid, boolean) is
  'Chantier 54 (D3) : aimer depuis une app qui a prévenu que le propriétaire '
  'verrait le pseudo. Les règles et le retour de `set_like`.';
comment on function public.bento_likers(uuid, timestamptz, uuid, integer) is
  'Chantier 54 (D1, D2, D7) : qui a aimé son bento, au seul propriétaire, par '
  'pages de 50 ; sans les cœurs sans nom ni les comptes bloqués, dans un sens '
  'ou dans l''autre, que seul le total compte. `null` pour tous les autres.';
comment on function public.my_social_export() is
  'Ses commentaires, cœurs, blocages, pourquoi, abonnements, lecture de Notifs, '
  'réseaux et succès, pour l''export de ses données (chantiers 22 à 27) ; '
  'chaque cœur dit s''il donne un nom (54).';

notify pgrst, 'reload schema';
