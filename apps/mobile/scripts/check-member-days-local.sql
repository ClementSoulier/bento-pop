-- Contrôles « mesurer le retour », chantier 56, lot 1.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui et peut se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-member-days-local.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Pour la production, en lecture
-- seule : `check-member-days.sql`.
--
-- Ce que ces contrôles gardent, §3 et §9 de la spécification :
--
--   1. un jour par membre, quel que soit le nombre d'ouvertures, et chaque
--      source de visite suffit seule (D1, §6.2) ;
--   2. minuit est celui de Paris, été comme hiver (D2) ;
--   3. ni un compte sans pseudo ni un profil invité ne compte, et le premier
--      jour vaut un geste (D3, D5) ;
--   4. chaque geste marque son jour ; une publication automatique, non (D5) ;
--   5. rejouer ne change rien, un geste ne s'efface pas, une panne se
--      rattrape (D7) ;
--   6. remplacer un titre marque le jour, si c'est le membre ; un marquage en
--      échec n'empêche jamais le remplacement (D6) ;
--   7. un invité arrive le jour de sa réclamation, un compte récupéré garde
--      ses jours et son premier jour, par les vraies fonctions (D4) ;
--   8. l'interrupteur efface, tient, et repart du jour même (D10) ;
--   9. les totaux, et « trop tôt » jusqu'au dernier jour du délai (D11, D13) ;
--  10. les jours d'affilée (D15) ;
--  11. la ligne Discord (D17) ;
--  12. supprimer un compte emporte ses jours (D9) ;
--  13. aucun client ne lit les tables ni n'appelle les fonctions ;
--  14. le relevé est programmé une seule fois.

begin;

-- ─── Outils du contrôle ──────────────────────────────────────────────────

create temp table tally (ok boolean) on commit drop;

create function pg_temp.expect(p_label text, p_ok boolean, p_detail text default null)
returns void language plpgsql as $$
begin
  insert into pg_temp.tally values (coalesce(p_ok, false));
  if coalesce(p_ok, false) then
    raise notice 'ok  %', p_label;
  else
    raise warning 'KO  %  →  %', p_label, coalesce(p_detail, '');
  end if;
end $$;

-- Aujourd'hui à Paris, moins n jours.
create function pg_temp.d(p_ago int) returns date language sql as $$
  select (now() at time zone 'Europe/Paris')::date - p_ago;
$$;

-- Ce jour-là, à midi à Paris.
create function pg_temp.noon(p_day date) returns timestamptz language sql as $$
  select (p_day + time '12:00') at time zone 'Europe/Paris';
$$;

create function pg_temp.account(p_at timestamptz, p_kept boolean default false)
returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          case when p_kept then 'controle-56-' || v_id || '@exemple.test' end, not p_kept, p_at, p_at);
  return v_id;
end $$;

-- Un membre arrivé ce jour-là à midi, et son bento vide.
create function pg_temp.member(p_pseudo text, p_day date, p_kept boolean default false)
returns uuid language plpgsql as $$
declare v_id uuid := pg_temp.account(pg_temp.noon(p_day), p_kept);
begin
  insert into public.users (id, pseudo, terms_accepted_at, created_at)
  values (v_id, p_pseudo, pg_temp.noon(p_day), pg_temp.noon(p_day));
  insert into public.bentos (user_id, created_at) values (v_id, pg_temp.noon(p_day));
  return v_id;
end $$;

-- Une connexion renouvelée à cette heure.
create function pg_temp.opens(p_user uuid, p_at timestamptz) returns void language plpgsql as $$
declare v_session uuid;
begin
  select id into v_session from auth.sessions where user_id = p_user limit 1;
  if v_session is null then
    -- Une session ancienne, hors de tout ce qui se mesure ici.
    v_session := gen_random_uuid();
    insert into auth.sessions (id, user_id, created_at, updated_at)
    values (v_session, p_user, '2026-01-01', '2026-01-01');
  end if;
  insert into auth.refresh_tokens (instance_id, token, user_id, revoked, session_id, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', 'controle-' || gen_random_uuid(), p_user::text,
          true, v_session, p_at, p_at);
end $$;

-- « 2026-07-01+ 2026-07-02- » : les jours d'un membre, + s'il a agi.
create function pg_temp.days(p_user uuid, p_since date default '2026-01-01') returns text language sql as $$
  select coalesce(string_agg(d.day || case when d.acted then '+' else '-' end, ' ' order by d.day), '')
  from public.member_days d where d.user_id = p_user and d.day >= p_since;
$$;

create function pg_temp.as_member(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when p_user is null then '' else json_build_object('sub', p_user, 'role', 'authenticated')::text end, true);
$$;

-- Les totaux d'avant le contrôle : la base locale peut avoir ses propres
-- membres. Tout se compare en différence.
create function pg_temp.total(p_list text, p_key text, p_value text, p_field text, p_json jsonb)
returns bigint language sql as $$
  select coalesce((select (x ->> p_field)::bigint from jsonb_array_elements(p_json -> p_list) x
                   where x ->> p_key = p_value), 0);
$$;

select public.member_days_sweep('2026-01-01') \g /dev/null

do $$
declare
  v_film  smallint;
  v_type  smallint;
  v_i1    uuid;
  v_i2    uuid;
  v_i3    uuid;
  v_a     uuid;
  v_b     uuid;
  v_c     uuid;
  v_x     uuid;
  v_bento uuid;
  v_id    uuid;
  v_n     int;
  v_code  text;
  v_res   jsonb;
  v_json0 jsonb;
  v_json1 jsonb;
  v_text  text;
  v_row   record;
  v_week  date;
  v_month date;
  v_series uuid;
  v_va    uuid;
  v_vb    uuid;
  v_copy  uuid;
begin
  select id, type_id into v_film, v_type
  from public.bento_categories where key = 'film' and edition_id is null;
  insert into public.items (category_id, type_id, external_source, title, status)
  values (v_film, v_type, 'admin', 'Contrôle 56 un', 'validated') returning id into v_i1;
  insert into public.items (category_id, type_id, external_source, title, status)
  values (v_film, v_type, 'admin', 'Contrôle 56 deux', 'validated') returning id into v_i2;
  insert into public.items (category_id, type_id, external_source, title, status)
  values (v_film, v_type, 'admin', 'Contrôle 56 trois', 'validated') returning id into v_i3;

  -- ── 1. Un jour par membre, et chaque source seule ───────────────────
  v_a := pg_temp.member('c56.ouvre', pg_temp.d(40));
  for v_n in 0..9 loop
    perform pg_temp.opens(v_a, pg_temp.noon(pg_temp.d(30)) + v_n * interval '1 hour');
  end loop;
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('1a  dix ouvertures dans la journée : une seule visite, sans geste',
    pg_temp.days(v_a, pg_temp.d(39)) = pg_temp.d(30) || '-', pg_temp.days(v_a));

  v_b := pg_temp.member('c56.sources', pg_temp.d(40));
  insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at)
  values (gen_random_uuid(), v_b, pg_temp.noon(pg_temp.d(29)), now(),
          pg_temp.noon(pg_temp.d(28)) at time zone 'UTC');
  insert into public.user_telemetry (user_id, last_seen_at, updated_at)
  values (v_b, pg_temp.noon(pg_temp.d(10)), pg_temp.noon(pg_temp.d(27)));
  insert into public.push_tokens (user_id, token, platform, last_seen_at)
  values (v_b, 'ExponentPushToken[controle56]', 'ios', pg_temp.noon(pg_temp.d(26)));
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('1b  connexion, renouvellement, lancement (à l''heure du serveur) et notifications comptent chacun',
    pg_temp.days(v_b, pg_temp.d(39))
      = concat_ws(' ', pg_temp.d(29) || '-', pg_temp.d(28) || '-', pg_temp.d(27) || '-', pg_temp.d(26) || '-'),
    pg_temp.days(v_b));

  -- ── 2. Minuit à Paris ───────────────────────────────────────────────
  v_c := pg_temp.member('c56.minuit', '2026-06-20');
  perform pg_temp.opens(v_c, '2026-07-01 23:59:00 Europe/Paris');
  perform pg_temp.opens(v_c, '2026-07-03 00:01:00 Europe/Paris');
  perform pg_temp.opens(v_c, '2026-12-01 23:59:00 Europe/Paris');
  perform pg_temp.opens(v_c, '2026-12-03 00:01:00 Europe/Paris');
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('2   23 h 59 et 0 h 01 tombent le bon jour, été comme hiver',
    pg_temp.days(v_c, '2026-06-21') = '2026-07-01- 2026-07-03- 2026-12-01- 2026-12-03-', pg_temp.days(v_c));

  -- ── 3. Qui compte ───────────────────────────────────────────────────
  perform pg_temp.expect('3a  le premier jour vaut un geste',
    pg_temp.days(v_a) like pg_temp.d(40) || '+%', pg_temp.days(v_a));
  v_x := pg_temp.account(pg_temp.noon(pg_temp.d(5)));
  perform pg_temp.opens(v_x, pg_temp.noon(pg_temp.d(4)));
  insert into public.users (id, pseudo, kind, created_at)
  values (gen_random_uuid(), 'c56.invite.seul', 'editorial', pg_temp.noon(pg_temp.d(5))) returning id into v_id;
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('3b  ni un compte sans pseudo, ni un profil invité',
    not exists (select 1 from public.member_presence where user_id in (v_x, v_id))
    and not exists (select 1 from public.member_days where user_id in (v_x, v_id)));
  -- Le pseudo vient après la première ouverture : rien ne compte avant lui.
  insert into public.users (id, pseudo, terms_accepted_at, created_at)
  values (v_x, 'c56.tardif', now(), pg_temp.noon(pg_temp.d(2)));
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('3c  une ouverture d''avant le pseudo ne compte pas',
    pg_temp.days(v_x) = pg_temp.d(2) || '+', pg_temp.days(v_x));

  -- ── 4. Les gestes ───────────────────────────────────────────────────
  -- Gardé : la collection l'exige.
  v_x := pg_temp.member('c56.gestes', pg_temp.d(60), true);
  select id into v_bento from public.bentos where user_id = v_x;
  insert into public.bento_items (bento_id, category_id, item_id, added_at)
  values (v_bento, v_film, v_i1, pg_temp.noon(pg_temp.d(50)));
  insert into public.bento_whys (bento_id, category_id, body, created_at, updated_at)
  values (v_bento, v_film, 'Contrôle', pg_temp.noon(pg_temp.d(49)), pg_temp.noon(pg_temp.d(48)));
  insert into public.bento_likes (bento_id, user_id, created_at)
  select id, v_x, pg_temp.noon(pg_temp.d(47)) from public.bentos where user_id = v_a;
  insert into public.bento_comments (bento_id, author_id, body, created_at)
  select id, v_x, 'Contrôle 56', pg_temp.noon(pg_temp.d(46)) from public.bentos where user_id = v_a;
  insert into public.account_follows (follower_id, followed_id, status, created_at, accepted_at)
  values (v_x, v_a, 'accepted', pg_temp.noon(pg_temp.d(45)), pg_temp.noon(pg_temp.d(45)));
  insert into public.items (category_id, type_id, external_source, title, status, submitted_by, submitted_at)
  values (v_film, v_type, 'user', 'Contrôle 56 proposé', 'pending', v_x, pg_temp.noon(pg_temp.d(44)));
  insert into public.reports (reporter_id, target_kind, target_pseudo, created_at)
  values (v_x, 'pseudo', 'c56.ouvre', pg_temp.noon(pg_temp.d(43)));
  insert into public.account_blocks (blocker_id, blocked_id, created_at)
  values (v_x, v_c, pg_temp.noon(pg_temp.d(42)));

  -- Une capsule ouverte, un code validé, un échange proposé et accepté.
  insert into public.vignette_series (name, tint) values ('Contrôle 56', 'ume') returning id into v_series;
  insert into public.vignettes (series_id, number, name, content, popy)
  values (v_series, 1, 'Contrôle A', 'popy', 'content') returning id into v_va;
  insert into public.vignettes (series_id, number, name, content, popy)
  values (v_series, 2, 'Contrôle B', 'popy', 'nani') returning id into v_vb;
  update public.vignette_series set status = 'published' where id = v_series;
  insert into public.vignette_copies (vignette_id, user_id, source, obtained_at)
  values (v_va, v_x, 'capsule', pg_temp.noon(pg_temp.d(41))) returning id into v_copy;
  insert into public.capsules (user_id, origin, gift_reason, granted_at)
  values (v_x, 'gift', 'Contrôle 56', pg_temp.noon(pg_temp.d(41))) returning id into v_id;
  update public.capsules set opened_at = pg_temp.noon(pg_temp.d(41)), copy_id = v_copy where id = v_id;
  insert into public.vignette_codes (kind, code_hash, vignette_id, created_by)
  values ('card', extensions.gen_random_bytes(32), v_vb, 'contrôle') returning id into v_id;
  insert into public.vignette_code_claims (code_id, code_kind, user_id, claimed_at)
  values (v_id, 'card', v_x, pg_temp.noon(pg_temp.d(39)));
  insert into public.vignette_trades (mode, from_user, to_user, give_vignette, get_vignette,
                                      from_ok_at, to_ok_at, created_at, expires_at)
  values ('remote', v_x, v_a, v_va, v_vb, pg_temp.noon(pg_temp.d(38)), pg_temp.noon(pg_temp.d(37)),
          pg_temp.noon(pg_temp.d(38)), now() + interval '1 day');

  perform public.member_days_sweep('2026-01-01');
  select string_agg(pg_temp.d(n) || '+', ' ' order by n desc) into v_text
  from unnest(array[60, 50, 49, 48, 47, 46, 45, 44, 43, 42, 41, 39, 38]) n;
  perform pg_temp.expect('4a  case, pourquoi écrit puis réécrit, j''aime, commentaire, abonnement, item proposé, signalement, blocage, capsule, code, échange',
    pg_temp.days(v_x) = v_text, pg_temp.days(v_x));
  perform pg_temp.expect('4b  accepter un échange est un geste de celui qui accepte',
    exists (select 1 from public.member_days where user_id = v_a and day = pg_temp.d(37) and acted));

  update public.bentos set published_at = pg_temp.noon(pg_temp.d(36)),
                           first_published_at = pg_temp.noon(pg_temp.d(36)),
                           auto_published_at = pg_temp.noon(pg_temp.d(36)) where id = v_bento;
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('4c  une publication faite par l''app toute seule ne compte pas',
    not exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(36)), pg_temp.days(v_x));
  update public.bentos set published_at = pg_temp.noon(pg_temp.d(35)) where id = v_bento;
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('4d  publier soi-même compte',
    exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(35) and acted), pg_temp.days(v_x));

  -- ── 5. Rejouer, et rattraper ────────────────────────────────────────
  perform pg_temp.expect('5a  rejouer le relevé ne change aucune ligne',
    public.member_days_sweep('2026-01-01') = 0);
  delete from public.bento_likes where user_id = v_x;
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('5b  un j''aime retiré laisse le jour tel quel',
    exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(47) and acted));
  perform pg_temp.opens(v_a, pg_temp.noon(pg_temp.d(20)));
  perform public.member_days_sweep();
  perform pg_temp.expect('5c  sans date, le relevé ne relit que les derniers jours',
    not exists (select 1 from public.member_days where user_id = v_a and day = pg_temp.d(20)));
  update public.member_days_state set swept_at = pg_temp.noon(pg_temp.d(19)) where id = 1;
  perform public.member_days_sweep();
  perform pg_temp.expect('5d  arrêté dix-neuf jours, il reprend seul depuis la veille de son dernier passage',
    exists (select 1 from public.member_days where user_id = v_a and day = pg_temp.d(20))
    and (select swept_at = now() from public.member_days_state));

  -- ── 6. Remplacer un titre ───────────────────────────────────────────
  perform pg_temp.as_member(null);
  update public.bento_items set item_id = v_i2 where bento_id = v_bento and category_id = v_film;
  perform pg_temp.expect('6a  l''équipe qui remplace un item ne fait pas venir le membre',
    not exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(0)));
  perform pg_temp.as_member(v_a);
  update public.bento_items set item_id = v_i3 where bento_id = v_bento and category_id = v_film;
  perform pg_temp.expect('6b  ni un autre membre',
    not exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(0)));
  perform pg_temp.as_member(v_x);
  update public.bento_items set item_id = v_i3 where bento_id = v_bento and category_id = v_film;
  perform pg_temp.expect('6c  reposer le même titre ne marque rien',
    not exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(0)));
  update public.bento_items set item_id = v_i1 where bento_id = v_bento and category_id = v_film;
  perform pg_temp.expect('6d  le membre qui remplace son titre a fait quelque chose aujourd''hui, sans attendre le relevé',
    exists (select 1 from public.member_days where user_id = v_x and day = pg_temp.d(0) and acted));
  alter table public.member_days rename to member_days_absente;
  update public.bento_items set item_id = v_i2 where bento_id = v_bento and category_id = v_film;
  alter table public.member_days_absente rename to member_days;
  perform pg_temp.expect('6e  ⚠️ marquage en échec : le titre est remplacé quand même',
    (select item_id = v_i2 from public.bento_items where bento_id = v_bento and category_id = v_film));
  perform pg_temp.as_member(null);

  -- ── 7. Réclamer, récupérer ──────────────────────────────────────────
  update public.app_config set guest_claims_enabled = true where id = 1;

  -- Un invité sans profil : l'équipe a composé son bento il y a deux jours.
  insert into public.users (id, pseudo, kind, created_at)
  values (gen_random_uuid(), 'c56.invite', 'editorial', pg_temp.noon(pg_temp.d(2))) returning id into v_id;
  insert into public.bentos (user_id, created_at, published_at, first_published_at)
  values (v_id, pg_temp.noon(pg_temp.d(2)), pg_temp.noon(pg_temp.d(2)), pg_temp.noon(pg_temp.d(2)))
  returning id into v_bento;
  insert into public.bento_items (bento_id, category_id, item_id, added_at)
  values (v_bento, v_film, v_i1, pg_temp.noon(pg_temp.d(2)));
  v_code := public.admin_issue_guest_code(v_id, 'contrôle');
  v_b := pg_temp.account(now(), true);
  perform pg_temp.as_member(v_b);
  v_res := public.claim_guest_profile(v_code, now());
  perform pg_temp.as_member(null);
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('7a  un invité arrive le jour de sa réclamation, pas celui du bento composé par l''équipe',
    v_res ->> 'error' is null and pg_temp.days(v_b) = pg_temp.d(0) || '+',
    v_res || jsonb_build_object('jours', pg_temp.days(v_b)) #>> '{}');

  -- Un membre déjà là qui réclame un profil composé avant-hier : pas une visite.
  insert into public.users (id, pseudo, kind, created_at)
  values (gen_random_uuid(), 'c56.invite.deux', 'editorial', pg_temp.noon(pg_temp.d(2))) returning id into v_id;
  insert into public.bentos (user_id, created_at, published_at, first_published_at)
  values (v_id, pg_temp.noon(pg_temp.d(2)), pg_temp.noon(pg_temp.d(2)), pg_temp.noon(pg_temp.d(2)))
  returning id into v_bento;
  insert into public.bento_items (bento_id, category_id, item_id, added_at)
  values (v_bento, v_film, v_i1, pg_temp.noon(pg_temp.d(2)));
  v_code := public.admin_issue_guest_code(v_id, 'contrôle');
  v_b := pg_temp.account(pg_temp.noon(pg_temp.d(15)), true);
  insert into public.users (id, pseudo, terms_accepted_at, created_at)
  values (v_b, 'c56.deja.la', now(), pg_temp.noon(pg_temp.d(15)));
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.as_member(v_b);
  v_res := public.claim_guest_profile(v_code, now());
  perform pg_temp.as_member(null);
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.expect('7b  un membre qui réclame garde son premier jour, et le bento de l''équipe ne le fait pas venir',
    v_res ->> 'merged' = 'true' and pg_temp.days(v_b) = pg_temp.d(15) || '+',
    v_res || jsonb_build_object('jours', pg_temp.days(v_b)) #>> '{}');

  -- Un compte perdu, récupéré depuis un compte neuf où un profil a été refait.
  v_c := pg_temp.member('c56.perdu', pg_temp.d(33));
  perform pg_temp.opens(v_c, pg_temp.noon(pg_temp.d(32)));
  perform public.member_days_sweep('2026-01-01');
  v_code := public.admin_issue_guest_code(v_c, 'contrôle');
  v_b := pg_temp.account(pg_temp.noon(pg_temp.d(1)), true);
  insert into public.users (id, pseudo, terms_accepted_at, created_at)
  values (v_b, 'c56.refait', now(), pg_temp.noon(pg_temp.d(1)));
  perform pg_temp.opens(v_b, pg_temp.noon(pg_temp.d(1)));
  perform public.member_days_sweep('2026-01-01');
  perform pg_temp.as_member(v_b);
  v_res := public.claim_guest_profile(v_code, now());
  perform pg_temp.as_member(null);
  perform public.member_days_sweep();
  perform pg_temp.expect('7c  un compte récupéré garde ses jours et son premier jour, et retrouve ceux du profil refait',
    v_res ->> 'error' is null
    and pg_temp.days(v_b) = concat_ws(' ', pg_temp.d(33) || '+', pg_temp.d(32) || '-', pg_temp.d(1) || '-')
    and (select arrived_on = pg_temp.d(33) from public.member_presence where user_id = v_b)
    and not exists (select 1 from public.member_presence where user_id = v_c),
    v_res || jsonb_build_object('jours', pg_temp.days(v_b)) #>> '{}');

  -- ── 8. L'interrupteur ───────────────────────────────────────────────
  v_c := pg_temp.member('c56.eteint', pg_temp.d(9));
  perform pg_temp.opens(v_c, pg_temp.noon(pg_temp.d(1)));
  perform public.member_days_sweep('2026-01-01');
  v_json0 := public.admin_frequentation('2026-01-01');
  perform pg_temp.expect('8a  rallumer un compte déjà compté ne change rien et garde son passé',
    not public.admin_set_member_counted(v_c, true)
    and pg_temp.days(v_c) = concat_ws(' ', pg_temp.d(9) || '+', pg_temp.d(1) || '-'), pg_temp.days(v_c));
  perform pg_temp.expect('8b  éteindre efface les jours, et une seconde fois ne fait rien',
    public.admin_set_member_counted(v_c, false) and pg_temp.days(v_c) = ''
    and not public.admin_set_member_counted(v_c, false));
  perform pg_temp.opens(v_c, pg_temp.noon(pg_temp.d(0)) - interval '11 hours 59 minutes');
  perform public.member_days_sweep('2026-01-01');
  v_json1 := public.admin_frequentation('2026-01-01');
  perform pg_temp.expect('8c  éteint, le relevé ne lui redonne aucun jour, et il sort des visites et des inscrits',
    pg_temp.days(v_c) = ''
    and pg_temp.total('days', 'day', pg_temp.d(1)::text, 'came', v_json1)
        = pg_temp.total('days', 'day', pg_temp.d(1)::text, 'came', v_json0) - 1
    and pg_temp.total('months', 'month', date_trunc('month', pg_temp.d(9)::timestamp)::date::text, 'arrived', v_json1)
        = pg_temp.total('months', 'month', date_trunc('month', pg_temp.d(9)::timestamp)::date::text, 'arrived', v_json0) - 1,
    pg_temp.days(v_c));
  insert into public.member_days values (v_c, pg_temp.d(3), true);
  perform public.member_days_sweep();
  perform pg_temp.expect('8d  un jour resté par mégarde est retiré au passage suivant', pg_temp.days(v_c) = '');
  perform pg_temp.expect('8e  rallumé, il repart du jour même, sans son passé',
    public.admin_set_member_counted(v_c, true)
    and public.member_days_sweep('2026-01-01') >= 1
    and pg_temp.days(v_c) = pg_temp.d(0) || '-', pg_temp.days(v_c));
  v_json1 := public.admin_frequentation('2026-01-01');
  perform pg_temp.expect('8f  rallumé, il ne compte pas comme « pas revenu » : il reste hors des retours',
    pg_temp.total('months', 'month', date_trunc('month', pg_temp.d(9)::timestamp)::date::text, 'arrived', v_json1)
      = pg_temp.total('months', 'month', date_trunc('month', pg_temp.d(9)::timestamp)::date::text, 'arrived', v_json0) - 1);
  begin
    perform public.admin_set_member_counted(gen_random_uuid(), false);
    perform pg_temp.expect('8g  un compte inconnu est refusé', false);
  exception when no_data_found then
    perform pg_temp.expect('8g  un compte inconnu est refusé', true);
  end;

  -- ── 9. Les totaux ───────────────────────────────────────────────────
  v_json0 := public.admin_frequentation('2026-01-01');
  -- Un lundi d'il y a trois à quatre semaines, et des membres arrivés en mars.
  v_week := date_trunc('week', pg_temp.d(21)::timestamp)::date;
  v_a := pg_temp.member('c56.total.un', v_week + 1);
  v_b := pg_temp.member('c56.total.deux', '2026-03-10');
  perform pg_temp.opens(v_a, pg_temp.noon(v_week + 2));
  perform pg_temp.opens(v_a, pg_temp.noon(v_week + 6));
  perform pg_temp.opens(v_b, pg_temp.noon(v_week + 2));
  perform pg_temp.opens(v_b, pg_temp.noon('2026-03-11'));
  perform pg_temp.opens(v_b, pg_temp.noon('2026-03-23'));
  perform pg_temp.opens(v_b, pg_temp.noon('2026-04-09'));
  v_c := pg_temp.member('c56.total.trois', '2026-03-10');
  perform pg_temp.opens(v_c, pg_temp.noon('2026-03-12'));
  perform pg_temp.opens(v_c, pg_temp.noon('2026-03-16'));
  perform pg_temp.opens(v_c, pg_temp.noon('2026-03-24'));
  perform pg_temp.opens(v_c, pg_temp.noon('2026-04-08'));
  perform pg_temp.opens(v_c, pg_temp.noon('2026-05-09'));
  perform public.member_days_sweep('2026-01-01');
  v_json1 := public.admin_frequentation('2026-01-01');
  perform pg_temp.expect('9a  la semaine : membres, nouveaux, visites et sans geste',
    array[
      pg_temp.total('weeks', 'week', v_week::text, 'members', v_json1) - pg_temp.total('weeks', 'week', v_week::text, 'members', v_json0),
      pg_temp.total('weeks', 'week', v_week::text, 'members_acted', v_json1) - pg_temp.total('weeks', 'week', v_week::text, 'members_acted', v_json0),
      pg_temp.total('weeks', 'week', v_week::text, 'newcomers', v_json1) - pg_temp.total('weeks', 'week', v_week::text, 'newcomers', v_json0),
      pg_temp.total('weeks', 'week', v_week::text, 'visits', v_json1) - pg_temp.total('weeks', 'week', v_week::text, 'visits', v_json0),
      pg_temp.total('weeks', 'week', v_week::text, 'visits_idle', v_json1) - pg_temp.total('weeks', 'week', v_week::text, 'visits_idle', v_json0)
    ] = array[2, 1, 1, 4, 3]::bigint[], (v_json1 -> 'weeks')::text);
  perform pg_temp.expect('9b  le jour : venus, et combien ont agi',
    pg_temp.total('days', 'day', (v_week + 2)::text, 'came', v_json1)
      - pg_temp.total('days', 'day', (v_week + 2)::text, 'came', v_json0) = 2
    and pg_temp.total('days', 'day', (v_week + 1)::text, 'acted', v_json1)
      - pg_temp.total('days', 'day', (v_week + 1)::text, 'acted', v_json0) = 1);
  select x.* into v_row from jsonb_to_recordset(v_json1 -> 'months')
    as x(month date, arrived int, d1_back int, d1_of int, w1_back int, w1_of int, m2_back int, m2_of int)
  where x.month = '2026-03-01';
  perform pg_temp.expect('9c  les retours : le lendemain, de 7 à 13 jours, de 30 à 59 jours, bornes comprises',
    (v_row.arrived, v_row.d1_back, v_row.d1_of, v_row.w1_back, v_row.w1_of, v_row.m2_back, v_row.m2_of)
      = (2, 1, 2, 1, 2, 1, 2), v_row::text);
  -- v_b : 13 jours (23 mars) et 30 jours (9 avril) ; v_c : 6, 14, 29 et 60
  -- jours, tous hors des plages. Un jour de plus ou de moins se verrait.

  perform pg_temp.expect('9d  la page part d''un lundi, et sans date du premier jour relevé',
    extract(isodow from (public.admin_frequentation(pg_temp.d(3)) ->> 'since')::date) = 1
    and (public.admin_frequentation() ->> 'since')::date
        = date_trunc('week', (select min(day) from public.member_days)::timestamp)::date);

  -- « Trop tôt » : chaque délai bascule le lendemain de son dernier jour.
  for v_row in select * from (values (1, 2, 'd1_of'), (13, 14, 'w1_of'), (59, 60, 'm2_of')) x(tot, passe, champ) loop
    v_json0 := public.admin_frequentation('2026-01-01');
    v_b := pg_temp.member('c56.tot.' || v_row.tot, pg_temp.d(v_row.tot));
    perform public.member_days_sweep('2026-01-01');
    v_json1 := public.admin_frequentation('2026-01-01');
    v_month := date_trunc('month', pg_temp.d(v_row.tot)::timestamp)::date;
    v_n := pg_temp.total('months', 'month', v_month::text, v_row.champ, v_json1)
         - pg_temp.total('months', 'month', v_month::text, v_row.champ, v_json0);
    v_c := pg_temp.member('c56.passe.' || v_row.passe, pg_temp.d(v_row.passe));
    perform public.member_days_sweep('2026-01-01');
    v_month := date_trunc('month', pg_temp.d(v_row.passe)::timestamp)::date;
    perform pg_temp.expect(format('9e  délai : %s jour(s) après l''arrivée, trop tôt ; %s, compté', v_row.tot, v_row.passe),
      v_n = 0
      and pg_temp.total('months', 'month', v_month::text, v_row.champ, public.admin_frequentation('2026-01-01'))
        - pg_temp.total('months', 'month', v_month::text, v_row.champ, v_json1) = 1);
  end loop;

  perform pg_temp.expect('9f  aucun pseudo ni identifiant ne sort des totaux',
    v_json1::text !~ 'c56' and v_json1::text !~ '[0-9a-f]{8}-[0-9a-f]{4}-');

  -- Le premier retour : le plus proche, rangé aux bornes de chaque délai.
  v_json0 := public.admin_frequentation('2026-01-01') -> 'firsts';
  foreach v_n in array array[1, 2, 6, 7, 13, 14, 29, 30, null] loop
    v_b := pg_temp.member('c56.retour.' || coalesce(v_n::text, 'jamais'), pg_temp.d(100));
    if v_n is not null then
      perform pg_temp.opens(v_b, pg_temp.noon(pg_temp.d(100 - v_n)));
      perform pg_temp.opens(v_b, pg_temp.noon(pg_temp.d(40)));
    end if;
  end loop;
  perform pg_temp.member('c56.retour.recent', pg_temp.d(6));
  perform pg_temp.member('c56.retour.semaine', pg_temp.d(7));
  perform public.member_days_sweep('2026-01-01');
  -- La période choisie ne change rien à ce bloc.
  v_json1 := public.admin_frequentation(pg_temp.d(3)) -> 'firsts';
  select string_agg(k || ' ' || ((v_json1 ->> k)::int - (v_json0 ->> k)::int), ', ' order by o) into v_text
  from unnest(array['members', 'd1', 'd2_6', 'd7_13', 'd14_29', 'd30', 'none', 'none_recent'])
       with ordinality x(k, o);
  perform pg_temp.expect('9g  le premier retour, aux bornes de chaque délai, quelle que soit la période',
    v_text = 'members 11, d1 1, d2_6 2, d7_13 2, d14_29 2, d30 1, none 3, none_recent 1', v_text);

  -- ── 10. Les jours d'affilée ─────────────────────────────────────────
  v_a := pg_temp.member('c56.suite', pg_temp.d(30));
  foreach v_n in array array[29, 28, 27, 10, 2, 1] loop
    perform pg_temp.opens(v_a, pg_temp.noon(pg_temp.d(v_n)));
  end loop;
  v_b := pg_temp.member('c56.suite.finie', pg_temp.d(4));
  perform pg_temp.opens(v_b, pg_temp.noon(pg_temp.d(3)));
  perform pg_temp.opens(v_b, pg_temp.noon(pg_temp.d(2)));
  perform public.member_days_sweep('2026-01-01');
  select * into v_row from public.admin_member_streaks(array[v_a]);
  perform pg_temp.expect('10a deux jours en cours, venu hier et pas encore aujourd''hui ; record de quatre',
    v_row.counted and v_row.last_day = pg_temp.d(1) and v_row.current_days = 2 and v_row.best_days = 4, v_row::text);
  select * into v_row from public.admin_member_streaks(array[v_b]);
  perform pg_temp.expect('10b une suite finie avant-hier n''est plus en cours',
    v_row.current_days = 0 and v_row.best_days = 3, v_row::text);
  perform public.admin_set_member_counted(v_b, false);
  select * into v_row from public.admin_member_streaks(array[v_b]);
  perform pg_temp.expect('10c un compte éteint le dit, sans aucun nombre',
    not v_row.counted and v_row.last_day is null and v_row.current_days = 0 and v_row.best_days = 0, v_row::text);

  -- ── 11. Discord ─────────────────────────────────────────────────────
  select * into v_row from public.daily_recap_member_counts(now());
  perform pg_temp.expect('11a hier : autant que la page',
    v_row.fresh
    and v_row.came = pg_temp.total('days', 'day', pg_temp.d(1)::text, 'came', public.admin_frequentation())
    and v_row.idle = v_row.came
        - pg_temp.total('days', 'day', pg_temp.d(1)::text, 'acted', public.admin_frequentation()), v_row::text);
  v_text := public.daily_recap_text('2026-12-07 07:00+00',
    '{"members_yesterday": 6, "members_idle": 2, "kept_accounts": 1, "comments": 0}');
  perform pg_temp.expect('11b la ligne, en tête, avant les 24 heures',
    v_text like '☀️ **Récap App Mon Bento Pop du lundi 7 décembre**' || E'\n'
      || '• 👀 Membres venus hier : **6**, dont **2** sans rien faire' || E'\n'
      || 'Sur les dernières 24 h :' || E'\n' || '%', v_text);
  v_text := public.daily_recap_text('2026-12-07 07:00+00', '{"members_yesterday": 3, "members_idle": 0}');
  perform pg_temp.expect('11c personne sans geste : rien après le nombre',
    v_text like '%• 👀 Membres venus hier : **3**' || E'\n' || '%', v_text);
  v_text := public.daily_recap_text('2026-12-07 07:00+00', '{"members_yesterday": 0, "members_idle": 0}');
  perform pg_temp.expect('11d personne hier : la ligne part quand même, à zéro',
    v_text like '%• 👀 Membres venus hier : **0**' || E'\n' || '%', v_text);
  update public.member_days_state
  set swept_at = pg_temp.d(0)::timestamp at time zone 'Europe/Paris' - interval '1 minute' where id = 1;
  v_text := public.daily_recap_text(now(), public.daily_recap_figures());
  perform pg_temp.expect('11e relevé arrêté depuis hier : le récap le dit, au lieu d''un nombre incomplet',
    v_text like '%• 👀 Membres venus hier : le relevé ne tourne plus' || E'\n' || '%', v_text);
  perform public.member_days_sweep();

  -- ── 12. Supprimer un compte ─────────────────────────────────────────
  delete from auth.users where id = v_a;
  delete from public.users where id = v_a;
  perform pg_temp.expect('12  un compte supprimé emporte ses jours et son premier jour',
    not exists (select 1 from public.member_days where user_id = v_a)
    and not exists (select 1 from public.member_presence where user_id = v_a));

  -- ── 13. Les droits ──────────────────────────────────────────────────
  perform pg_temp.expect('13a aucun client ne lit ni n''écrit les tables, protection par ligne allumée',
    not exists (
      select 1 from unnest(array['member_presence', 'member_days', 'member_days_state']) t,
                    unnest(array['anon', 'authenticated']) r,
                    unnest(array['select', 'insert', 'update', 'delete']) d
      where has_table_privilege(r, 'public.' || t, d))
    and (select bool_and(c.relrowsecurity) from pg_class c
         where c.oid in ('public.member_presence'::regclass, 'public.member_days'::regclass, 'public.member_days_state'::regclass)));
  select string_agg(p.proname, ', ') into v_text
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('member_arrived_on', 'member_days_sweep', 'member_day_on_replace', 'admin_set_member_counted',
                      'admin_frequentation', 'admin_member_streaks', 'daily_recap_member_counts',
                      'daily_recap_figures', 'daily_recap_text')
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));
  perform pg_temp.expect('13b ni n''appelle aucune des fonctions', v_text is null, v_text);
  perform pg_temp.expect('13c le back-office appelle les trois siennes',
    has_function_privilege('service_role', 'public.admin_set_member_counted(uuid, boolean)', 'execute')
    and has_function_privilege('service_role', 'public.admin_frequentation(date)', 'execute')
    and has_function_privilege('service_role', 'public.admin_member_streaks(uuid[])', 'execute'));
  perform pg_temp.expect('13d toute clé vers users suit l''identifiant et la suppression',
    (select count(*) = 2 and bool_and(c.confupdtype = 'c' and c.confdeltype = 'c') from pg_constraint c
     where c.contype = 'f' and c.confrelid = 'public.users'::regclass
       and c.conrelid in ('public.member_presence'::regclass, 'public.member_days'::regclass)));

  -- ── 14. L'heure ─────────────────────────────────────────────────────
  perform pg_temp.expect('14  un seul travail, toutes les heures',
    (select count(*) = 1 and bool_and(j.schedule = '7 * * * *' and j.active) from cron.job j
     where j.command like '%member_days_sweep%'));
end $$;

-- Le client pour de vrai, et non ses seuls droits.
set local role authenticated;
do $$
begin
  begin
    perform 1 from public.member_days;
    perform pg_temp.expect('13e un membre qui lit la table est refusé', false);
  exception when insufficient_privilege then
    raise notice 'ok  13e un membre qui lit la table est refusé';
  end;
end $$;
reset role;

do $$
declare v_ok int; v_ko int;
begin
  select count(*) filter (where ok), count(*) filter (where not ok) into v_ok, v_ko from pg_temp.tally;
  raise notice '════ % tenus, % manqués ════', v_ok, v_ko;
  if v_ko > 0 then
    raise exception '% contrôles manqués', v_ko;
  end if;
end $$;

rollback;
