-- Migration : récupérer un compte perdu avec un code de l'équipe.
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- ─── Le besoin ───────────────────────────────────────────────────────────
--
-- Un compte qui n'a pas été gardé par une adresse tient à son téléphone :
-- l'app réinstallée, ou le téléphone changé, et personne ne peut plus
-- l'ouvrir. 89 membres sur 101 sont dans ce cas au 13 décembre 2026. Le
-- chantier 35 sait déjà donner un profil invité à un compte de l'app, par un
-- code tiré au back-office. Cette migration ouvre le même chemin aux membres.
--
-- ─── Ce qui change ───────────────────────────────────────────────────────
--
--   1. `admin_issue_guest_code` accepte un membre sans adresse, code de
--      7 jours au lieu de 30 ; un compte gardé est refusé, il se retrouve par
--      « J'ai déjà un compte » (chantier 28) ;
--   2. `preview_guest_claim` et `claim_guest_profile` ouvrent ces codes ;
--   3. la fusion sort de `claim_guest_profile`, dans `absorb_profile`, pour
--      servir aux deux, sans rien changer à celle d'un invité ;
--   4. `carry_account_rows` porte ce qui tient au compte et non au profil :
--      cœurs posés, blocages, propositions, signalements. Un invité n'en a
--      pas, un membre si.
--
-- ─── Qui l'emporte ───────────────────────────────────────────────────────
--
-- Un invité qui a déjà un profil garde le sien (D2 du 35). Un membre qui
-- récupère son compte veut l'ancien : pseudo, Popy, nom, réglages, bento
-- principal et ancienneté restent ceux du profil perdu, et le profil refait
-- entre-temps s'y fond. Arbitré par Clément le 13 décembre 2026.
--
-- ─── Compatible avec la 2.0.0 ────────────────────────────────────────────
--
-- Mêmes fonctions, mêmes signatures. L'aperçu d'une récupération rend
-- `has_profile` faux même quand le compte a déjà un profil : la 2.0.0 dirait
-- sinon « Ses bentos rejoignent ton profil », l'inverse de ce qui se passe.
-- L'app suivante lit `recovery` et `merge_pseudo`.
--
-- À appliquer après `20261209200000_capsules.sql`, une fois
-- `apps/mobile/scripts/check-account-recovery.mjs` et `check-guest-claims.mjs`
-- passés sur une pile locale ; puis `check-account-recovery.sql`, en lecture
-- seule. Celle des codes (`20261211100000_codes.sql`) peut venir avant ou
-- après : sa table n'est touchée que si elle existe.
--
-- Cf. `docs/UX-50-RECUPERER-UN-COMPTE.md`.

-- ─── 1. Ce qu'un code peut ouvrir ────────────────────────────────────────

-- Un profil invité, ou un membre que personne ne peut retrouver seul. Relu à
-- la saisie : un compte gardé après le tirage du code n'est plus perdu.
create or replace function public.is_claimable_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = p_user
      and (u.kind = 'editorial' or not public.is_kept_member(u.id))
  );
$$;
revoke all on function public.is_claimable_profile(uuid) from public, anon, authenticated;

comment on function public.is_claimable_profile(uuid) is
  'Un code de récupération peut-il ouvrir ce profil ? Un invité, ou un membre '
  'qui n''a pas gardé son compte. Interne.';

-- ─── 2. Tirer un code ────────────────────────────────────────────────────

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
  if not public.is_claimable_profile(p_user) then
    raise exception 'guest_profile_kept' using errcode = '22023';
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
        -- Un invité reçoit son code sans l'avoir demandé, il lui faut du
        -- temps ; un membre attend le sien, et il ouvre un compte déjà habité.
        now() + case when v_kind = 'editorial' then interval '30 days' else interval '7 days' end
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
  'Chantier 35 (D9) : tire un code de récupération pour un profil invité '
  '(30 jours) ou un membre sans adresse (7 jours), révoque le précédent, et '
  'le rend en clair une seule fois (XXXX-XXXX). Rôle de service seul : le '
  'back-office.';

comment on table public.guest_claim_codes is
  'Chantier 35 (D9) : les codes de récupération, des profils invités et des '
  'membres qui ont perdu leur compte. Seule l''empreinte sha256 du code est '
  'rangée. Sans accès client : admin_issue_guest_code, '
  'admin_revoke_guest_code, preview_guest_claim et claim_guest_profile en '
  'sont le seul chemin.';

-- ─── 3. La fusion de deux profils ────────────────────────────────────────

-- Fond `p_source` dans `p_target`, puis supprime `p_source`. La cible garde
-- son pseudo, son Popy, son nom, ses réglages et son bento principal ; elle
-- gagne tout le reste. Rend les pages web à revalider.
--
-- Reprise de `claim_guest_profile` (§6.5 du 35). S'y ajoutent les
-- commentaires, les capsules et les exemplaires, qu'un profil invité n'a
-- jamais. L'édition composée des deux côtés se refuse avant l'appel.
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

  -- 1. Les bentos, un par un : chacun prend un slug libre chez la cible.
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

  -- 2. Les abonnés : ceux de la source deviennent ceux de la cible, sans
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

  -- 3. Les commentaires écrits.
  update public.bento_comments c
  set author_id = p_target
  where c.author_id = p_source;

  -- 4. Les capsules et les exemplaires, avant les succès : un succès qui
  --    arrive donne la capsule qui manque, et ne doit pas doubler celle-ci.
  --    Un seul des deux profils en a : il faut un compte gardé (D6 du 43).
  update public.vignette_copies c
  set user_id = p_target
  where c.user_id = p_source;

  update public.capsules c
  set user_id = p_target
  where c.user_id = p_source;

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
revoke all on function public.absorb_profile(uuid, uuid) from public, anon, authenticated;

comment on function public.absorb_profile(uuid, uuid) is
  'Fond un profil dans un autre, qui garde son pseudo, ses réglages et son '
  'bento principal, puis supprime le premier. Rend les pages web à '
  'revalider. Interne : claim_guest_profile.';

-- ─── 4. Ce qui tient au compte, pas au profil ────────────────────────────

-- Les lignes qui pointent vers `auth.users` ne suivent pas le profil quand il
-- change d'identifiant. Passe au nouveau compte celles qui comptent ; les
-- autres (appareils, rythmes d'écriture, essais ratés) partent avec l'ancien
-- compte. `check-account-recovery.sql` nomme toutes ces clés : une table
-- ajoutée plus tard y fait échouer le contrôle tant qu'on n'a pas tranché.
create or replace function public.carry_account_rows(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

  -- Les codes de vignettes mis de côté (chantier 45), si leur table est là.
  -- Un usage ne change pas de compte : il se libère, puis se repose. Deux
  -- instructions, pour que le code soit libre quand il se repose.
  if to_regclass('public.vignette_code_claims') is not null then
    declare
      v_codes uuid[];
    begin
      select array_agg(c.code_id) into v_codes
      from public.vignette_code_claims c
      where c.user_id = p_from and c.delivered_at is null;

      if v_codes is not null then
        delete from public.vignette_code_claims c
        where c.user_id = p_from and c.delivered_at is null;

        insert into public.vignette_code_claims (code_id, user_id)
        select code_id, p_to from unnest(v_codes) as code_id
        on conflict do nothing;
      end if;
    end;
  end if;
end;
$$;
revoke all on function public.carry_account_rows(uuid, uuid) from public, anon, authenticated;

comment on function public.carry_account_rows(uuid, uuid) is
  'Passe d''un compte à un autre ce qui pointe vers auth.users : cœurs, '
  'blocages, propositions, signalements, codes mis de côté. Interne : '
  'claim_guest_profile, pour un compte récupéré.';

-- ─── 5. L'aperçu ─────────────────────────────────────────────────────────

create or replace function public.preview_guest_claim(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_owner    uuid;
  v_profile  public.users%rowtype;
  v_recovery boolean;
  v_mine     text;
  v_bento    record;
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

  select c.user_id into v_owner
  from public.guest_claim_codes c
  where c.code_hash = public.guest_code_hash(p_code)
    and c.used_at is null
    and c.revoked_at is null
    and c.expires_at > now();

  -- Son propre compte, qui n'est donc pas perdu : ni un raté, ni un code
  -- invalide.
  if v_owner = v_uid then
    return jsonb_build_object('error', 'guest_claim_own_profile');
  end if;

  if v_owner is null or not public.is_claimable_profile(v_owner) then
    insert into public.guest_claim_attempts (user_id) values (v_uid);
    return jsonb_build_object('error', 'guest_code_invalid');
  end if;

  select u.* into v_profile from public.users u where u.id = v_owner;
  v_recovery := v_profile.kind = 'member';
  select u.pseudo into v_mine from public.users u where u.id = v_uid;

  select b.id, b.slug into v_bento
  from public.bentos b
  where b.user_id = v_profile.id
  order by b.is_primary desc, b.published_at desc nulls last, b.created_at desc
  limit 1;

  return jsonb_build_object(
    'pseudo', v_profile.pseudo,
    'display_name', v_profile.display_name,
    'avatar', v_profile.avatar,
    'guest_badge', v_profile.guest_badge_at is not null,
    'bento_id', v_bento.id,
    'bento_slug', v_bento.slug,
    -- Faux pour une récupération, cf. l'en-tête : la 2.0.0 en tire une
    -- phrase qui dirait l'inverse.
    'has_profile', v_mine is not null and not v_recovery,
    'recovery', v_recovery,
    'merge_pseudo', case when v_recovery then v_mine end
  );
end;
$$;
revoke all on function public.preview_guest_claim(text) from public, anon, authenticated;
grant execute on function public.preview_guest_claim(text) to authenticated;

comment on function public.preview_guest_claim(text) is
  'Chantier 35 (D12) : l''aperçu du profil qu''un code ouvre, sans rien '
  'consommer. `recovery` dit un compte perdu, `merge_pseudo` le pseudo du '
  'profil refait qui s''y fondra. Rend {"error": …} pour un refus attendu ; '
  'un code inconnu, échu, révoqué ou servi rend toujours guest_code_invalid, '
  'et compte dans le plafond de 10 essais ratés par heure.';

-- ─── 6. La réclamation, et la récupération ───────────────────────────────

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
  v_uid      uuid := (select auth.uid());
  v_kept     boolean;
  v_code_id  bigint;
  v_profile  public.users%rowtype;
  v_member   public.users%rowtype;
  v_recovery boolean;
  v_aside    uuid;
  v_paths    jsonb := '[]'::jsonb;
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
  for update of c, u;

  select u.* into v_profile
  from public.users u
  join public.guest_claim_codes c on c.user_id = u.id
  where c.id = v_code_id;

  if v_profile.id = v_uid then
    return jsonb_build_object('error', 'guest_claim_own_profile');
  end if;

  if v_profile.id is null or not public.is_claimable_profile(v_profile.id) then
    insert into public.guest_claim_attempts (user_id) values (v_uid);
    return jsonb_build_object('error', 'guest_code_invalid');
  end if;

  v_recovery := v_profile.kind = 'member';

  select u.* into v_member
  from public.users u
  where u.id = v_uid
  for update;

  -- Les refus qui ne tiennent pas au code, avant toute écriture : le code
  -- reste vivant, et l'essai ne compte pas.
  if v_member.id is null
     and p_terms_accepted_at is null
     and v_profile.terms_accepted_at is null then
    return jsonb_build_object('error', 'guest_claim_needs_terms');
  end if;

  -- Une édition composée des deux côtés : on ne tranche pas en silence.
  if v_member.id is not null and exists (
    select 1
    from public.bentos g
    join public.bentos m on m.edition_id = g.edition_id and m.user_id = v_uid
    where g.user_id = v_profile.id and g.edition_id is not null
  ) then
    return jsonb_build_object('error', 'guest_claim_edition_conflict');
  end if;

  -- Le code est servi avant tout déplacement : dans la fusion d'un invité, la
  -- cascade de la suppression du profil invité l'emporte ensuite.
  update public.guest_claim_codes
  set used_at = now(), used_by = v_uid
  where id = v_code_id;

  if v_recovery then
    -- ── Un compte perdu : l'ancien profil revient, et l'emporte. ──
    -- Rien ici n'est un évènement neuf : aucun push de succès.
    perform set_config('bento.achievements_silent', 'on', true);

    -- Le profil refait cède son identifiant et attend à côté.
    if v_member.id is not null then
      v_aside := gen_random_uuid();
      update public.users set id = v_aside where id = v_uid;
    end if;

    update public.users
    set id = v_uid,
        terms_accepted_at = coalesce(terms_accepted_at, v_member.terms_accepted_at,
                                     least(p_terms_accepted_at, now()))
    where id = v_profile.id;

    if v_aside is not null then
      v_paths := public.absorb_profile(v_aside, v_uid);
    end if;

    perform public.carry_account_rows(v_profile.id, v_uid);

    -- L'ancien compte n'ouvre plus rien : il part avec ses appareils et ses
    -- sessions.
    delete from auth.users where id = v_profile.id;
  else
    -- ── Un profil invité. ──
    -- Un cœur posé sur un bento qui devient le sien n'a plus de sens : on
    -- n'aime pas son propre bento (`set_like`, chantier 22).
    delete from public.bento_likes l
    using public.bentos b
    where l.bento_id = b.id and b.user_id = v_profile.id and l.user_id = v_uid;

    if v_member.id is null then
      -- Sans profil : le profil invité prend l'identifiant du compte.
      update public.users
      set id = v_uid,
          kind = 'member',
          terms_accepted_at = least(p_terms_accepted_at, now()),
          claimed_at = now()
      where id = v_profile.id;
    else
      -- Avec un profil : la fusion (§6.5 du 35), inscrite au registre.
      insert into public.user_deletions (deleted_user_id, kind, reason, deleted_by)
      values (v_profile.id, 'editorial', 'Fusionné avec un compte', 'reclamation');

      v_paths := public.absorb_profile(v_profile.id, v_uid);

      update public.users set claimed_at = now() where id = v_uid;
    end if;
  end if;

  -- Deux comptes dont l'un a bloqué l'autre ne se suivent pas (chantier 22,
  -- D10 du 23) : la réclamation ne l'y ramène pas.
  delete from public.account_follows f
  where v_uid in (f.follower_id, f.followed_id)
    and exists (
      select 1 from public.account_blocks k
      where (k.blocker_id = f.followed_id and k.blocked_id = f.follower_id)
         or (k.blocker_id = f.follower_id and k.blocked_id = f.followed_id)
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
  'Chantier 35 : réclame le profil qu''un code ouvre. Un profil invité prend '
  'l''identifiant du compte, ou se fond dans le profil déjà là. Un compte '
  'perdu revient tel quel, et le profil refait se fond dans lui. Compte gardé '
  'exigé (D11). Rend {"pseudo", "merged"}, ou {"error": …} pour un refus '
  'attendu.';

notify pgrst, 'reload schema';
