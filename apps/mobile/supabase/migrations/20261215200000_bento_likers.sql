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
--   2. `bento_likers`, la liste, au seul propriétaire du bento (D1, D2).
--
-- ─── La règle qui change ─────────────────────────────────────────────────
--
-- Jusqu'ici, « le nombre est public, la liste non » (D5 du chantier 22), et la
-- politique de confidentialité le dit. La liste s'ouvre au propriétaire du
-- bento, cœurs déjà donnés compris (D3, arbitré par Clément le 15 décembre
-- 2026). C'est la politique qui prévient les membres (D4) : sa nouvelle version
-- est en ligne avant que l'interrupteur s'allume.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- La 2.0.0 lit `bento_social` et appelle `set_like` : ni l'une ni l'autre ne
-- change.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Aucune : une colonne neuve sur la ligne de réglages, à faux.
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
  'Voir qui a aimé son bento (chantier 54). Éteint, personne ne lit la liste. À '
  'n''allumer qu''une fois la politique de confidentialité en ligne.';

create or replace function public.likers_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.likers_enabled from public.app_config c where c.id = 1), false);
$$;

-- ─── 2. La liste (D1, D2, D5, D6, D7, D9) ────────────────────────────────

-- `null` pour qui n'est pas le propriétaire, pour un bento hors ligne, pour un
-- propriétaire qui n'affiche pas les j'aime, interrupteur éteint : un seul
-- refus, muet, qui n'apprend rien de plus.
--
-- Au propriétaire : `total`, le nombre du cœur, celui de `bento_social`, et
-- `people`, une page de ceux qui ont un nom, du plus récent au plus ancien.
-- L'écart entre les deux se dit sans détail : comptes sans pseudo et comptes
-- bloqués y sont mêlés, pour que personne ne lise dans la liste qu'on l'a
-- bloqué (D7).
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
      -- Un compte sans pseudo n'a pas de ligne dans `users` (D5).
      join public.users u on u.id = l.user_id
      where l.bento_id = p_bento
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

-- ─── 3. Les droits ───────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à `anon`
-- et `authenticated` par des privilèges par défaut. La table `bento_likes`,
-- elle, reste fermée aux clients.

revoke all on function public.likers_open() from public, anon, authenticated;
revoke all on function public.bento_likers(uuid, timestamptz, uuid, integer) from public, anon, authenticated;

grant execute on function public.bento_likers(uuid, timestamptz, uuid, integer) to authenticated;

comment on function public.likers_open() is
  'Chantier 54 (D13) : l''interrupteur `app_config.likers_enabled`, éteint par '
  'défaut. Interne.';
comment on function public.bento_likers(uuid, timestamptz, uuid, integer) is
  'Chantier 54 (D1, D2, D7) : qui a aimé son bento, au seul propriétaire, par '
  'pages de 50 ; sans les comptes sans pseudo ni les comptes bloqués, dans un '
  'sens ou dans l''autre, que seul le total compte. `null` pour tous les autres.';
comment on table public.bento_likes is
  'Chantier 22 (D1, D5) : un cœur par compte et par bento publié, jamais le '
  'sien. Écrit par `set_like`, compté par `bento_social`. Le nombre est public ; '
  'la liste, au seul propriétaire du bento (`bento_likers`, chantier 54).';

notify pgrst, 'reload schema';
