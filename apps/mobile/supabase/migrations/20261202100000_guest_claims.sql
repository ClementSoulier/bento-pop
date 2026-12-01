-- Migration : réclamer un profil invité, et le tampon d'invité. Chantier 35,
-- lot 1.
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- Sept choses :
--   1. les neuf clés étrangères vers `public.users(id)` passent en
--      `on update cascade` : réclamer donne au profil invité l'identifiant du
--      compte de l'app, et tout suit en une instruction (D10) ;
--   2. le tampon (`users.guest_badge_at`) et la date de réclamation
--      (`users.claimed_at`), fermés aux clients ; le tampon posé d'office sur
--      tout profil invité, existant ou à venir (D6, D15, D16) ;
--   3. l'interrupteur `app_config.guest_claims_enabled` (D27) ;
--   4. les codes et les essais ratés, deux tables sans accès client (D9, D13) ;
--   5. tirer et révoquer un code, au seul rôle de service (D9) ;
--   6. l'aperçu et la réclamation, aux comptes connectés, fusion comprise
--      (D2, D11, D12, D14) ;
--   7. le déclencheur des pages web de `users` suit aussi `kind`, le tampon
--      et l'identifiant.
--
-- Compatible avec la 1.1, la 0.1.0 et la 2.0.0 : deux colonnes en plus dans
-- `users`, qu'elles lisent en `select('*')` ou par des sélections qui ne les
-- nomment pas ; aucune fonction qu'elles appellent ne change ; une clé en
-- cascade ne change rien tant que personne ne change un identifiant.
--
-- À appliquer par Clément dans l'éditeur SQL du projet, une fois
-- `apps/mobile/scripts/check-guest-claims.mjs` passé sur le Supabase local ;
-- puis `apps/mobile/scripts/check-guest-claims.sql`, en lecture seule.
--
-- Cf. `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md`.

-- ─── 1. Les clés vers users, en cascade (D10) ────────────────────────────
--
-- Recréées à l'identique, sous leur nom, `on update cascade` en plus. Toutes
-- sont `on delete cascade` en production, relevé le 1er décembre 2026.
-- `check-guest-claims.sql` exige qu'aucune clé vers `users` n'y échappe : une
-- table ajoutée plus tard qui l'oublierait ferait échouer toute réclamation
-- d'un profil qui y a une ligne.

alter table public.bentos
  drop constraint if exists bentos_user_id_fkey,
  add constraint bentos_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.user_telemetry
  drop constraint if exists user_telemetry_user_id_fkey,
  add constraint user_telemetry_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.pseudo_history
  drop constraint if exists pseudo_history_user_id_fkey,
  add constraint pseudo_history_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.bento_comments
  drop constraint if exists bento_comments_author_id_fkey,
  add constraint bento_comments_author_id_fkey foreign key (author_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.account_follows
  drop constraint if exists account_follows_follower_id_fkey,
  add constraint account_follows_follower_id_fkey foreign key (follower_id)
    references public.users(id) on delete cascade on update cascade,
  drop constraint if exists account_follows_followed_id_fkey,
  add constraint account_follows_followed_id_fkey foreign key (followed_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.notification_reads
  drop constraint if exists notification_reads_user_id_fkey,
  add constraint notification_reads_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.account_links
  drop constraint if exists account_links_user_id_fkey,
  add constraint account_links_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

alter table public.account_achievements
  drop constraint if exists account_achievements_user_id_fkey,
  add constraint account_achievements_user_id_fkey foreign key (user_id)
    references public.users(id) on delete cascade on update cascade;

-- ─── 2. Le tampon et la date de réclamation (D6, D15, D16) ───────────────
--
-- Aucun `grant update` : depuis `20260915000000_close_privilege_gaps.sql`,
-- les clients n'écrivent dans `users` que les colonnes qu'on leur nomme. Une
-- colonne neuve leur est donc fermée ; elle se lit comme le reste de `users`.

alter table public.users
  add column if not exists guest_badge_at timestamptz,
  add column if not exists claimed_at timestamptz;

comment on column public.users.guest_badge_at is
  'Chantier 35 : le tampon d''invité, posé depuis cette date ; vide, pas de '
  'tampon. Posé d''office sur un profil invité (users_guest_badge_on_insert), '
  'gardé à la réclamation, posé ou retiré par le back-office sur tout compte. '
  'Écrit par le rôle de service seul.';

comment on column public.users.claimed_at is
  'Chantier 35 : la date à laquelle un invité a réclamé ce profil, par '
  'claim_guest_profile. Vide pour tout autre compte.';

-- La liste des comptes à tampon, que l'app lit d'un coup (D17).
create index if not exists users_guest_badge_idx
  on public.users (id) where guest_badge_at is not null;

-- Un profil invité naît avec son tampon, quel que soit le chemin qui le crée.
create or replace function public.users_guest_badge_on_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'editorial' and new.guest_badge_at is null then
    new.guest_badge_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.users_guest_badge_on_insert() from public, anon, authenticated;

drop trigger if exists users_guest_badge_on_insert on public.users;
create trigger users_guest_badge_on_insert
  before insert on public.users
  for each row execute function public.users_guest_badge_on_insert();

-- Les profils invités déjà là. Aucun en production au 1er décembre 2026.
update public.users
set guest_badge_at = now()
where kind = 'editorial' and guest_badge_at is null;

-- ─── 3. L'interrupteur (D27) ─────────────────────────────────────────────

alter table public.app_config
  add column if not exists guest_claims_enabled boolean not null default true;

comment on column public.app_config.guest_claims_enabled is
  'Chantier 35 : éteint, l''aperçu et la réclamation d''un profil invité sont '
  'refusés et l''app retire ses deux entrées. Le tampon reste.';

-- ─── 4. Les codes et les essais ratés (D9, D13) ──────────────────────────

create table if not exists public.guest_claim_codes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade on update cascade,
  pseudo text not null,
  code_hash bytea not null unique,
  created_at timestamptz not null default now(),
  created_by text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  used_at timestamptz,
  used_by uuid
);

-- Un seul code vivant par profil : en tirer un autre révoque le précédent.
create unique index if not exists guest_claim_codes_one_live
  on public.guest_claim_codes (user_id)
  where used_at is null and revoked_at is null;

alter table public.guest_claim_codes enable row level security;
revoke all on public.guest_claim_codes from anon, authenticated;

comment on table public.guest_claim_codes is
  'Chantier 35 (D9) : les codes de récupération des profils invités. Seule '
  'l''empreinte sha256 du code est rangée. Sans accès client : '
  'admin_issue_guest_code, admin_revoke_guest_code, preview_guest_claim et '
  'claim_guest_profile en sont le seul chemin.';

create table if not exists public.guest_claim_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);

create index if not exists guest_claim_attempts_user
  on public.guest_claim_attempts (user_id, at);

alter table public.guest_claim_attempts enable row level security;
revoke all on public.guest_claim_attempts from anon, authenticated;

comment on table public.guest_claim_attempts is
  'Chantier 35 (D13) : les essais ratés de la dernière journée, pour le '
  'plafond de 10 par heure. Sans accès client.';

-- ─── 5. Tirer et révoquer un code (D9) ───────────────────────────────────

-- L'empreinte d'un code tel qu'on l'a tapé : majuscules, sans tiret ni
-- espace, et les lettres que Crockford confond lues comme leur chiffre
-- (O pour 0, I et L pour 1).
create or replace function public.guest_code_hash(p_code text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(
    translate(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'OIL', '011'),
    'sha256'
  );
$$;
revoke all on function public.guest_code_hash(text) from public, anon, authenticated;

create or replace function public.admin_issue_guest_code(p_user uuid, p_admin text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Base 32 de Crockford : ni I, ni L, ni O, ni U.
  c_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_kind   text;
  v_pseudo text;
  v_bytes  bytea;
  v_code   text;
  v_try    int := 0;
begin
  select u.kind, u.pseudo into v_kind, v_pseudo
  from public.users u
  where u.id = p_user
  for update;

  if v_kind is null then
    raise exception 'guest_profile_not_found' using errcode = 'P0002';
  end if;
  if v_kind <> 'editorial' then
    raise exception 'guest_profile_not_editorial' using errcode = '22023';
  end if;

  update public.guest_claim_codes c
  set revoked_at = now()
  where c.user_id = p_user and c.used_at is null and c.revoked_at is null;

  loop
    v_try := v_try + 1;
    -- 8 octets, 5 bits chacun : 256 est un multiple de 32, le tirage est
    -- uniforme.
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(c_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;

    begin
      insert into public.guest_claim_codes (user_id, pseudo, code_hash, created_by, expires_at)
      values (
        p_user,
        v_pseudo,
        public.guest_code_hash(v_code),
        coalesce(nullif(btrim(p_admin), ''), 'inconnu'),
        now() + interval '30 days'
      );
      exit;
    exception when unique_violation then
      -- Une empreinte déjà rangée : 1 chance sur 2⁴⁰ par code vivant.
      if v_try >= 5 then
        raise;
      end if;
    end;
  end loop;

  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
end;
$$;
revoke all on function public.admin_issue_guest_code(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_issue_guest_code(uuid, text) to service_role;

comment on function public.admin_issue_guest_code(uuid, text) is
  'Chantier 35 (D9) : tire un code de récupération pour un profil invité, '
  'révoque le précédent, et le rend en clair une seule fois (XXXX-XXXX). '
  'Rôle de service seul : le back-office.';

create or replace function public.admin_revoke_guest_code(p_user uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  with revoked as (
    update public.guest_claim_codes c
    set revoked_at = now()
    where c.user_id = p_user and c.used_at is null and c.revoked_at is null
    returning 1
  )
  select count(*)::integer from revoked;
$$;
revoke all on function public.admin_revoke_guest_code(uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_guest_code(uuid) to service_role;

-- ─── 6. L'aperçu et la réclamation (D2, D11, D12, D13, D14) ──────────────
--
-- Une erreur de code est **rendue**, pas levée : lever annulerait
-- l'enregistrement de l'essai raté, et le plafond ne compterait rien. Les
-- deux fonctions rendent donc `{"error": "…"}` pour tout refus attendu, et
-- l'objet demandé sinon. Un appel sans session lève, il ne peut venir que
-- d'un client cassé.

-- Les pages web d'une liste de chemins, comme les déclencheurs le font.
create or replace function public.revalidate_landing_paths(p_paths jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base  text;
  v_token text;
begin
  if p_paths is null or jsonb_array_length(p_paths) = 0 then
    return;
  end if;

  select decrypted_secret into v_base
  from vault.decrypted_secrets where name = 'landing_base_url';
  select decrypted_secret into v_token
  from vault.decrypted_secrets where name = 'landing_revalidate_token';

  if v_base is null or v_token is null then
    return;
  end if;

  perform net.http_post(
    url     := v_base || '/api/revalidate',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_token
    ),
    body    := jsonb_build_object('paths', p_paths),
    timeout_milliseconds := 3000
  );
exception when others then
  -- Jamais au détriment de la réclamation : la landing rattrapera au plus
  -- tard à la régénération suivante.
  return;
end;
$$;
revoke all on function public.revalidate_landing_paths(jsonb) from public, anon, authenticated;

-- Le plafond : vrai quand le compte a déjà raté 10 fois dans l'heure. Les
-- essais de plus d'un jour sont effacés à chaque appel, ceux de tous les
-- comptes : la politique de confidentialité n'en promet pas plus.
create or replace function public.guest_claim_too_many(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.guest_claim_attempts a
  where a.at < now() - interval '1 day';
  return (
    select count(*) from public.guest_claim_attempts a
    where a.user_id = p_user and a.at > now() - interval '1 hour'
  ) >= 10;
end;
$$;
revoke all on function public.guest_claim_too_many(uuid) from public, anon, authenticated;

create or replace function public.preview_guest_claim(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_guest public.users%rowtype;
  v_bento record;
begin
  if v_uid is null then
    raise exception 'guest_claim_needs_session' using errcode = '42501';
  end if;

  if not coalesce((select c.guest_claims_enabled from public.app_config c where c.id = 1), true) then
    return jsonb_build_object('error', 'guest_claims_disabled');
  end if;

  if public.guest_claim_too_many(v_uid) then
    return jsonb_build_object('error', 'guest_claim_rate_limited');
  end if;

  select u.* into v_guest
  from public.guest_claim_codes c
  join public.users u on u.id = c.user_id
  where c.code_hash = public.guest_code_hash(p_code)
    and c.used_at is null
    and c.revoked_at is null
    and c.expires_at > now()
    and u.kind = 'editorial';

  if v_guest.id is null then
    insert into public.guest_claim_attempts (user_id) values (v_uid);
    return jsonb_build_object('error', 'guest_code_invalid');
  end if;

  select b.id, b.slug into v_bento
  from public.bentos b
  where b.user_id = v_guest.id
  order by b.is_primary desc, b.published_at desc nulls last, b.created_at desc
  limit 1;

  return jsonb_build_object(
    'pseudo', v_guest.pseudo,
    'display_name', v_guest.display_name,
    'avatar', v_guest.avatar,
    'guest_badge', v_guest.guest_badge_at is not null,
    'bento_id', v_bento.id,
    'bento_slug', v_bento.slug,
    'has_profile', exists (select 1 from public.users u where u.id = v_uid)
  );
end;
$$;
revoke all on function public.preview_guest_claim(text) from public, anon, authenticated;
grant execute on function public.preview_guest_claim(text) to authenticated;

comment on function public.preview_guest_claim(text) is
  'Chantier 35 (D12) : l''aperçu du profil invité qu''un code ouvre, sans '
  'rien consommer. Rend {"error": …} pour un refus attendu ; un code inconnu, '
  'échu, révoqué ou servi rend toujours guest_code_invalid, et compte dans le '
  'plafond de 10 essais ratés par heure.';

create or replace function public.claim_guest_profile(
  p_code text,
  p_terms_accepted_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_kept      boolean;
  v_code_id   bigint;
  v_guest     public.users%rowtype;
  v_member    public.users%rowtype;
  v_has_primary boolean;
  v_bento     record;
  v_slug      text;
  v_base      text;
  v_suffix    text;
  v_n         int;
  v_paths     jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'guest_claim_needs_session' using errcode = '42501';
  end if;

  if not coalesce((select c.guest_claims_enabled from public.app_config c where c.id = 1), true) then
    return jsonb_build_object('error', 'guest_claims_disabled');
  end if;

  -- D11 : un compte gardé, lu comme pour commenter (chantier 22).
  select (not coalesce(a.is_anonymous, true)) and a.email is not null
    into v_kept
  from auth.users a
  where a.id = v_uid;
  if not coalesce(v_kept, false) then
    return jsonb_build_object('error', 'guest_claim_needs_kept_account');
  end if;

  if public.guest_claim_too_many(v_uid) then
    return jsonb_build_object('error', 'guest_claim_rate_limited');
  end if;

  -- Le code et le profil, verrouillés : deux réclamations parties ensemble
  -- n'en servent qu'une, la seconde trouve un code déjà servi.
  select c.id into v_code_id
  from public.guest_claim_codes c
  join public.users u on u.id = c.user_id
  where c.code_hash = public.guest_code_hash(p_code)
    and c.used_at is null
    and c.revoked_at is null
    and c.expires_at > now()
    and u.kind = 'editorial'
  for update of c, u;

  if v_code_id is null then
    insert into public.guest_claim_attempts (user_id) values (v_uid);
    return jsonb_build_object('error', 'guest_code_invalid');
  end if;

  select u.* into v_guest
  from public.users u
  join public.guest_claim_codes c on c.user_id = u.id
  where c.id = v_code_id;

  select u.* into v_member
  from public.users u
  where u.id = v_uid
  for update;

  -- Les refus qui ne tiennent pas au code, avant toute écriture : le code
  -- reste vivant, et l'essai ne compte pas.
  if v_member.id is null and p_terms_accepted_at is null then
    return jsonb_build_object('error', 'guest_claim_needs_terms');
  end if;

  -- Une édition composée des deux côtés : on ne tranche pas en silence.
  if v_member.id is not null and exists (
    select 1
    from public.bentos g
    join public.bentos m on m.edition_id = g.edition_id and m.user_id = v_uid
    where g.user_id = v_guest.id and g.edition_id is not null
  ) then
    return jsonb_build_object('error', 'guest_claim_edition_conflict');
  end if;

  -- Le code est servi avant tout déplacement : dans la fusion, la cascade de
  -- la suppression du profil invité l'emporte ensuite.
  update public.guest_claim_codes
  set used_at = now(), used_by = v_uid
  where id = v_code_id;

  -- Un cœur posé sur un bento qui devient le sien n'a plus de sens : on
  -- n'aime pas son propre bento (`set_like`, chantier 22).
  delete from public.bento_likes l
  using public.bentos b
  where l.bento_id = b.id and b.user_id = v_guest.id and l.user_id = v_uid;

  if v_member.id is null then
    -- ── Sans profil : le profil invité prend l'identifiant du compte. ──
    update public.users
    set id = v_uid,
        kind = 'member',
        terms_accepted_at = least(p_terms_accepted_at, now()),
        claimed_at = now()
    where id = v_guest.id;
  else
    -- ── Avec un profil : la fusion (§6.5 de la spécification). ──
    v_has_primary := exists (
      select 1 from public.bentos b where b.user_id = v_uid and b.is_primary
    );

    -- 1. Les bentos, un par un : chacun prend un slug libre chez le membre.
    for v_bento in
      select b.id, b.slug, b.is_primary, b.published_at
      from public.bentos b
      where b.user_id = v_guest.id
      order by b.is_primary desc, b.created_at
    loop
      v_slug := v_bento.slug;
      v_n := 1;
      while exists (
        select 1 from public.bentos b where b.user_id = v_uid and b.slug = v_slug
      ) loop
        v_n := v_n + 1;
        v_suffix := '-' || v_n;
        v_base := rtrim(left(v_bento.slug, 40 - length(v_suffix)), '-');
        v_slug := v_base || v_suffix;
      end loop;

      update public.bentos
      set user_id = v_uid,
          slug = v_slug,
          is_primary = v_bento.is_primary and not v_has_primary
      where id = v_bento.id;

      if v_bento.is_primary and not v_has_primary then
        v_has_primary := true;
      end if;

      if v_bento.published_at is not null then
        v_paths := v_paths
          || jsonb_build_array('/u/' || lower(v_guest.pseudo) || '/' || v_bento.slug,
                               '/u/' || lower(v_member.pseudo) || '/' || v_slug);
      end if;
    end loop;

    -- 2. Les abonnés : ceux de l'invité deviennent ceux du membre, sans
    --    lui-même ; un abonnement accepté l'emporte sur une demande.
    delete from public.account_follows f
    where (f.follower_id = v_uid and f.followed_id = v_guest.id)
       or (f.follower_id = v_guest.id and f.followed_id = v_uid);

    insert into public.account_follows (follower_id, followed_id, status, created_at, accepted_at)
    select f.follower_id, v_uid, f.status, f.created_at, f.accepted_at
    from public.account_follows f
    where f.followed_id = v_guest.id
    on conflict (follower_id, followed_id) do update
      set status = case when excluded.status = 'accepted' then 'accepted'
                        else public.account_follows.status end,
          accepted_at = coalesce(public.account_follows.accepted_at, excluded.accepted_at);

    insert into public.account_follows (follower_id, followed_id, status, created_at, accepted_at)
    select v_uid, f.followed_id, f.status, f.created_at, f.accepted_at
    from public.account_follows f
    where f.follower_id = v_guest.id and f.followed_id <> v_uid
    on conflict (follower_id, followed_id) do nothing;

    -- 3. Les succès, réunis.
    insert into public.account_achievements (user_id, key, unlocked_at)
    select v_uid, a.key, a.unlocked_at
    from public.account_achievements a
    where a.user_id = v_guest.id
    on conflict (user_id, key) do nothing;

    -- 4. Les liens sociaux : ceux du membre, à défaut ceux de l'invité.
    insert into public.account_links (user_id, instagram, tiktok, updated_at)
    select v_uid, l.instagram, l.tiktok, l.updated_at
    from public.account_links l
    where l.user_id = v_guest.id
    on conflict (user_id) do nothing;

    -- 5. Les anciens pseudos de l'invité.
    update public.pseudo_history h
    set user_id = v_uid
    where h.user_id = v_guest.id;

    -- 6. Le tampon et la date.
    update public.users
    set guest_badge_at = coalesce(guest_badge_at, v_guest.guest_badge_at),
        claimed_at = now()
    where id = v_uid;

    -- 7. Le profil invité disparaît, et le registre le dit.
    insert into public.user_deletions (deleted_user_id, kind, reason, deleted_by)
    values (v_guest.id, 'editorial', 'Fusionné avec un compte', 'reclamation');

    delete from public.users where id = v_guest.id;

    -- 8. Son pseudo mène au membre pour toujours, et lui reste réservé.
    insert into public.pseudo_history (pseudo, user_id)
    values (v_guest.pseudo, v_uid);

    v_paths := v_paths
      || jsonb_build_array('/u/' || lower(v_guest.pseudo),
                           '/u/' || lower(v_member.pseudo),
                           '/sitemap.xml');
  end if;

  -- Un abonné que le compte a bloqué, ou qui l'a bloqué, ne le suit pas
  -- (chantier 22, D10 du 23) : il ne le devient pas par la réclamation.
  delete from public.account_follows f
  where f.followed_id = v_uid
    and exists (
      select 1 from public.account_blocks k
      where (k.blocker_id = v_uid and k.blocked_id = f.follower_id)
         or (k.blocker_id = f.follower_id and k.blocked_id = v_uid)
    );

  -- Sans profil, le déclencheur de `users` revalide déjà, l'identifiant
  -- ayant changé ; en fusion, aucun déclencheur ne voit les deux pseudos.
  perform public.revalidate_landing_paths(
    (select jsonb_agg(distinct p) from jsonb_array_elements_text(v_paths) p)
  );

  return jsonb_build_object(
    'pseudo', (select u.pseudo from public.users u where u.id = v_uid),
    'merged', v_member.id is not null
  );
end;
$$;
revoke all on function public.claim_guest_profile(text, timestamptz) from public, anon, authenticated;
grant execute on function public.claim_guest_profile(text, timestamptz) to authenticated;

comment on function public.claim_guest_profile(text, timestamptz) is
  'Chantier 35 : réclame le profil invité qu''un code ouvre. Sans profil, le '
  'profil invité prend l''identifiant du compte ; avec un profil, il s''y '
  'fusionne puis disparaît, son pseudo redirigé. Compte gardé exigé (D11). '
  'Rend {"pseudo", "merged"}, ou {"error": …} pour un refus attendu.';

-- ─── 7. Le déclencheur des pages web de users ────────────────────────────
--
-- Repris de `20261024100000_profile.sql`, plus trois colonnes : l'étiquette
-- « Invité » suit `kind`, le tampon suit `guest_badge_at`, et un identifiant
-- qui change (la réclamation) ne change rien d'autre qu'on verrait.
create or replace function public.revalidate_landing_visits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paths jsonb;
  v_base  text;
  v_token text;
begin
  if new.show_visits is not distinct from old.show_visits
     and new.searchable is not distinct from old.searchable
     and new.pseudo is not distinct from old.pseudo
     and new.display_name is not distinct from old.display_name
     and new.avatar is not distinct from old.avatar
     and new.kind is not distinct from old.kind
     and new.guest_badge_at is not distinct from old.guest_badge_at
     and new.id is not distinct from old.id then
    return new;
  end if;

  select jsonb_agg(distinct p.path) into v_paths
  from public.bentos b
  cross join lateral (
    values ('/u/' || lower(new.pseudo)), ('/u/' || lower(new.pseudo) || '/' || b.slug),
           ('/u/' || lower(old.pseudo)), ('/u/' || lower(old.pseudo) || '/' || b.slug)
  ) as p(path)
  where b.user_id = new.id
    and b.published_at is not null;

  if v_paths is null then
    return new;
  end if;

  if new.searchable is distinct from old.searchable
     or lower(new.pseudo) is distinct from lower(old.pseudo) then
    v_paths := v_paths || '["/sitemap.xml"]'::jsonb;
  end if;

  select decrypted_secret into v_base
  from vault.decrypted_secrets where name = 'landing_base_url';
  select decrypted_secret into v_token
  from vault.decrypted_secrets where name = 'landing_revalidate_token';

  if v_base is null or v_token is null then
    return new;
  end if;

  perform net.http_post(
    url     := v_base || '/api/revalidate',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_token
    ),
    body    := jsonb_build_object('paths', v_paths),
    timeout_milliseconds := 3000
  );

  return new;

exception when others then
  -- Jamais au détriment du réglage : la landing rattrapera au plus tard à la
  -- régénération suivante, 5 minutes après.
  return new;
end;
$$;

drop trigger if exists users_revalidate_landing_visits on public.users;
create trigger users_revalidate_landing_visits
  after update of show_visits, searchable, pseudo, display_name, avatar, kind, guest_badge_at, id
  on public.users
  for each row execute function public.revalidate_landing_visits();
