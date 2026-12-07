-- Contrôles du récap Discord quotidien (docs/RECAP-DISCORD.md).
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui, ni compte, ni item, ni secret de coffre, ni appel
-- en file, et peut donc se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-recap-discord.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué.
--
-- **Aucun appel ne part.** `net.http_post` ne fait que mettre une requête en
-- file dans `net.http_request_queue`, que le travailleur de `pg_net` ne lit
-- qu'après validation de la transaction. Le script lit cette file, puis
-- annule tout. Le webhook du contrôle est inventé.
--
-- Ce que ces contrôles gardent :
--
--   1. un compte compte le jour où il est gardé, pas le jour où l'app l'a
--      créé ; un compte anonyme ou gardé il y a plus de 24 h ne compte pas ;
--   2. tous les commentaires postés dans les 24 h comptent, masqués compris,
--      et pas ceux de la veille ;
--   3. « à valider » réunit propositions et brouillons ; « sans
--      illustration » ne garde que les validés sans image, vide ou absente ;
--   4. chaque jour de 2026 et 2027, un seul des deux passages de `pg_cron`
--      tombe à 8 h de Paris, heure d'été comme d'hiver ;
--   5. sans secret, ou avec une adresse qui n'est pas un webhook Discord,
--      rien ne part ;
--   6. avec le secret, un envoi met exactement une requête en file, au bon
--      webhook, avec le texte attendu et aucune mention possible ;
--   7. le texte : jour et mois en français, « 1er », milliers séparés ;
--   8. aucune des trois fonctions n'est ouverte aux clients ;
--   9. `pg_cron` programme le récap à 6 h et 7 h UTC, une seule fois.

begin;

do $$
declare
  v_ok       int := 0;
  v_ko       int := 0;
  v_now      timestamptz := now();
  v_k1       uuid := gen_random_uuid();
  v_k2       uuid := gen_random_uuid();
  v_k3       uuid := gen_random_uuid();
  v_k4       uuid := gen_random_uuid();
  v_bento    uuid;
  v_film     smallint;
  v_type     smallint;
  v_canon    uuid;
  v_before   record;
  v_after    record;
  v_n        int;
  v_text     text;
  v_expected text;
  v_req      record;
  v_hook     text := 'https://discord.com/api/webhooks/123456789/controle-recap_discord';
  v_secret   uuid;
begin
  select * into v_before from public.daily_recap_counts(v_now);

  -- ── Données du contrôle ─────────────────────────────────────────────
  -- k1 gardé il y a 2 h ; k2 gardé il y a 25 h ; k3 anonyme ouvert il y a
  -- 1 h ; k4 ouvert il y a 10 jours, gardé il y a 1 h.
  insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at)
  values
    (v_k1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'controle-recap-1@exemple.test', false, v_now - interval '2 hours', v_now),
    (v_k2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'controle-recap-2@exemple.test', false, v_now - interval '3 days', v_now),
    (v_k3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     null, true, v_now - interval '1 hour', v_now),
    (v_k4, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'controle-recap-4@exemple.test', false, v_now - interval '10 days', v_now);

  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values
    (v_k1::text, v_k1, jsonb_build_object('sub', v_k1::text, 'email', 'controle-recap-1@exemple.test'),
     'email', v_now - interval '2 hours', v_now),
    (v_k2::text, v_k2, jsonb_build_object('sub', v_k2::text, 'email', 'controle-recap-2@exemple.test'),
     'email', v_now - interval '25 hours', v_now),
    (v_k4::text, v_k4, jsonb_build_object('sub', v_k4::text, 'email', 'controle-recap-4@exemple.test'),
     'email', v_now - interval '1 hour', v_now);

  -- Trois commentaires de k1 sur son bento : visible il y a 1 h, masqué il
  -- y a 3 h, visible il y a 25 h.
  insert into public.users (id, pseudo, terms_accepted_at)
  values (v_k1, 'controle.recap', v_now);
  insert into public.bentos (user_id) values (v_k1) returning id into v_bento;
  insert into public.bento_comments (bento_id, author_id, body, status, created_at)
  values
    (v_bento, v_k1, 'Commentaire de contrôle récent', 'visible', v_now - interval '1 hour'),
    (v_bento, v_k1, 'Commentaire de contrôle masqué', 'hidden', v_now - interval '3 hours'),
    (v_bento, v_k1, 'Commentaire de contrôle d''avant-hier', 'visible', v_now - interval '25 hours');

  -- Le catalogue : une proposition et un brouillon sans image, quatre
  -- validés (sans image, image vide, image, image d'espaces), un refusé et un
  -- fusionné sans image.
  select id, type_id into v_film, v_type
  from public.bento_categories
  where key = 'film' and edition_id is null;

  insert into public.items (category_id, type_id, external_source, title, status, image_url)
  values (v_film, v_type, 'admin', 'Contrôle récap conservé', 'validated', 'https://exemple.test/a.jpg')
  returning id into v_canon;

  insert into public.items (category_id, type_id, external_source, title, status, image_url, merged_into_id)
  values
    (v_film, v_type, 'admin', 'Contrôle récap proposition', 'pending', null, null),
    (v_film, v_type, 'admin', 'Contrôle récap brouillon', 'draft', null, null),
    (v_film, v_type, 'admin', 'Contrôle récap sans image', 'validated', null, null),
    (v_film, v_type, 'admin', 'Contrôle récap image vide', 'validated', '', null),
    (v_film, v_type, 'admin', 'Contrôle récap refusé', 'rejected', null, null),
    (v_film, v_type, 'admin', 'Contrôle récap fusionné', 'merged', null, v_canon);

  select * into v_after from public.daily_recap_counts(v_now);

  -- ── 1. Les comptes gardés ───────────────────────────────────────────
  if v_after.kept_accounts - v_before.kept_accounts = 2 then
    raise notice 'ok  1 deux comptes gardés dans les 24 h (k1, k4), ni l''anonyme ni celui de la veille';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  1 comptes gardés : % de plus au lieu de 2',
      v_after.kept_accounts - v_before.kept_accounts;
    v_ko := v_ko + 1;
  end if;

  -- ── 2. Les commentaires ─────────────────────────────────────────────
  if v_after.comments - v_before.comments = 2 then
    raise notice 'ok  2 deux commentaires dans les 24 h, le masqué compris';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  2 commentaires : % de plus au lieu de 2',
      v_after.comments - v_before.comments;
    v_ko := v_ko + 1;
  end if;

  -- ── 3. Le catalogue ─────────────────────────────────────────────────
  if v_after.to_validate - v_before.to_validate = 2 then
    raise notice 'ok  3a à valider : la proposition et le brouillon';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  3a à valider : % de plus au lieu de 2',
      v_after.to_validate - v_before.to_validate;
    v_ko := v_ko + 1;
  end if;

  if v_after.without_image - v_before.without_image = 2 then
    raise notice 'ok  3b sans illustration : les deux validés sans image, vide ou absente';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  3b sans illustration : % de plus au lieu de 2',
      v_after.without_image - v_before.without_image;
    v_ko := v_ko + 1;
  end if;

  -- ── 4. 8 h de Paris, été comme hiver ────────────────────────────────
  select count(*) into v_n
  from generate_series('2026-01-01'::date, '2027-12-31'::date, interval '1 day') as d
  where (
    select count(*)
    from unnest(array[6, 7]) as h
    where extract(hour from (d::date + make_interval(hours => h))::timestamp
                            at time zone 'UTC' at time zone 'Europe/Paris') = 8
  ) <> 1;
  if v_n = 0 then
    raise notice 'ok  4a chaque jour de 2026 et 2027, un seul passage tombe à 8 h de Paris';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  4a % jours sans passage unique à 8 h de Paris', v_n;
    v_ko := v_ko + 1;
  end if;

  if public.daily_recap_send(false, '2026-12-07 06:00+00') like 'Pas 8 h%'
     and public.daily_recap_send(false, '2026-07-15 07:00+00') like 'Pas 8 h%'
     and public.daily_recap_send(false, '2026-12-07 07:00+00') not like 'Pas 8 h%'
     and public.daily_recap_send(false, '2026-07-15 06:00+00') not like 'Pas 8 h%' then
    raise notice 'ok  4b 7 h UTC passe en hiver, 6 h UTC en été, l''autre passage s''abstient';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  4b le choix du passage se trompe d''heure';
    v_ko := v_ko + 1;
  end if;

  -- ── 5. Sans secret, ou avec une autre adresse, rien ne part ─────────
  if exists (select 1 from vault.secrets where name = 'recap_discord_webhook_url') then
    raise warning 'KO  5a un secret recap_discord_webhook_url existe déjà en local : contrôle impossible';
    v_ko := v_ko + 1;
  else
    select count(*) into v_n from net.http_request_queue;
    v_text := public.daily_recap_send(true, v_now);
    if v_text like 'Pas de secret%'
       and (select count(*) from net.http_request_queue) = v_n then
      raise notice 'ok  5a sans secret, rien en file : %', v_text;
      v_ok := v_ok + 1;
    else
      raise warning 'KO  5a sans secret : %', v_text;
      v_ko := v_ko + 1;
    end if;
  end if;

  v_secret := vault.create_secret('https://exemple.test/api/webhooks/1/x', 'recap_discord_webhook_url');
  select count(*) into v_n from net.http_request_queue;
  v_text := public.daily_recap_send(true, v_now);
  if v_text like '%pas une adresse de webhook Discord%'
     and (select count(*) from net.http_request_queue) = v_n then
    raise notice 'ok  5b une adresse qui n''est pas un webhook Discord est refusée';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  5b adresse étrangère : %', v_text;
    v_ko := v_ko + 1;
  end if;

  -- ── 6. Avec le secret, une requête en file ──────────────────────────
  perform vault.update_secret(v_secret, '  ' || v_hook || '  ');

  v_text := public.daily_recap_send(false, '2026-12-07 08:00+00');
  if v_text like 'Pas 8 h%'
     and not exists (select 1 from net.http_request_queue where url = v_hook) then
    raise notice 'ok  6a avec le secret, le passage de 9 h ne poste rien';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  6a passage de 9 h : %', v_text;
    v_ko := v_ko + 1;
  end if;

  v_text := public.daily_recap_send(true, v_now);
  select count(*) into v_n from net.http_request_queue where url = v_hook;
  select * into v_req from net.http_request_queue where url = v_hook order by id desc limit 1;
  v_expected := public.daily_recap_message(
    v_now, v_after.kept_accounts, v_after.comments, v_after.to_validate, v_after.without_image
  );
  if v_text = format('Envoyé : requête pg_net %s.', v_req.id)
     and v_n = 1
     and v_req.method = 'POST'
     and v_req.headers ->> 'Content-Type' = 'application/json'
     and convert_from(v_req.body, 'UTF8')::jsonb = jsonb_build_object(
       'content', v_expected,
       'allowed_mentions', jsonb_build_object('parse', jsonb_build_array())
     ) then
    raise notice 'ok  6b un envoi forcé : une requête au webhook, le texte attendu, aucune mention';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  6b envoi forcé : %, % requête(s), corps %',
      v_text, v_n, convert_from(v_req.body, 'UTF8');
    v_ko := v_ko + 1;
  end if;

  v_text := public.daily_recap_send(false, '2026-12-07 07:00+00');
  if v_text like 'Envoyé%'
     and (select count(*) from net.http_request_queue where url = v_hook) = 2 then
    raise notice 'ok  6c le passage de 8 h poste sans être forcé';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  6c passage de 8 h : %', v_text;
    v_ko := v_ko + 1;
  end if;

  -- ── 7. Le texte ─────────────────────────────────────────────────────
  v_expected := concat_ws(E'\n',
    '☀️ **Récap App Mon Bento Pop du lundi 7 décembre**',
    'Sur les dernières 24 h :',
    '• 👤 Nouveaux comptes gardés : **2**',
    '• 💬 Commentaires postés : **15**',
    'Catalogue en ce moment :',
    '• 🗂️ À valider : **0**',
    '• 🖼️ Sans illustration : **1' || chr(8239) || '387**');
  v_text := public.daily_recap_message('2026-12-07 07:00+00', 2, 15, 0, 1387);
  if v_text = v_expected then
    raise notice 'ok  7a le texte du lundi 7 décembre, milliers séparés';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  7a texte : %', v_text;
    v_ko := v_ko + 1;
  end if;

  if split_part(public.daily_recap_message('2026-12-01 07:00+00', 0, 0, 0, 0), E'\n', 1)
       = '☀️ **Récap App Mon Bento Pop du mardi 1er décembre**'
     and split_part(public.daily_recap_message('2026-07-15 06:00+00', 0, 0, 0, 0), E'\n', 1)
       = '☀️ **Récap App Mon Bento Pop du mercredi 15 juillet**'
     -- 23 h 30 UTC le 6, c'est déjà le 7 à Paris.
     and split_part(public.daily_recap_message('2026-12-06 23:30+00', 0, 0, 0, 0), E'\n', 1)
       = '☀️ **Récap App Mon Bento Pop du lundi 7 décembre**'
     and public.daily_recap_message(v_now, null, null, null, 1234567) like '%: **0**%: **1' || chr(8239) || '234' || chr(8239) || '567**' then
    raise notice 'ok  7b « 1er », la date de Paris, l''été, un chiffre absent vaut 0';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  7b en-têtes : % / % / %',
      split_part(public.daily_recap_message('2026-12-01 07:00+00', 0, 0, 0, 0), E'\n', 1),
      split_part(public.daily_recap_message('2026-07-15 06:00+00', 0, 0, 0, 0), E'\n', 1),
      split_part(public.daily_recap_message('2026-12-06 23:30+00', 0, 0, 0, 0), E'\n', 1);
    v_ko := v_ko + 1;
  end if;

  -- ── 8. Fermé aux clients ────────────────────────────────────────────
  select count(*) into v_n
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array[
         'public.daily_recap_counts(timestamptz)',
         'public.daily_recap_message(timestamptz, bigint, bigint, bigint, bigint)',
         'public.daily_recap_send(boolean, timestamptz)'
       ]) as f
  where has_function_privilege(r, f, 'execute');
  if v_n = 0 then
    raise notice 'ok  8a aucune des trois fonctions n''est exécutable par anon ou authenticated';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  8a % droits d''exécution ouverts aux clients', v_n;
    v_ko := v_ko + 1;
  end if;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_k1, 'role', 'authenticated')::text,
    true
  );
  set local role authenticated;
  begin
    perform public.daily_recap_send(true);
    raise warning 'KO  8b un client a pu appeler daily_recap_send';
    v_ko := v_ko + 1;
  exception when insufficient_privilege then
    raise notice 'ok  8b un client qui appelle daily_recap_send est refusé';
    v_ok := v_ok + 1;
  end;
  reset role;

  -- ── 9. Le travail planifié ──────────────────────────────────────────
  if (select count(*) from cron.job where command like '%daily_recap_send%') = 1
     and exists (
       select 1 from cron.job
       where jobname = 'recap-discord'
         and schedule = '0 6,7 * * *'
         and command = 'select public.daily_recap_send()'
         and active
     ) then
    raise notice 'ok  9 recap-discord programmé à 6 h et 7 h UTC, une seule fois';
    v_ok := v_ok + 1;
  else
    raise warning 'KO  9 travaux : %',
      (select array_agg(jobname || ' ' || schedule) from cron.job);
    v_ko := v_ko + 1;
  end if;

  raise notice '════ % tenus, % manqués ════', v_ok, v_ko;
  if v_ko > 0 then
    raise exception '% contrôles manqués', v_ko;
  end if;
end $$;

rollback;
