-- Contrôles de la base de la boutique (docs/BOUTIQUE.md, lots 1, 2, 4, 5 et 6, D28).
--
-- À rejouer sur un Supabase LOCAL de la landing, migrations du dépôt
-- appliquées. Tout se passe dans une transaction annulée à la fin : le script
-- ne laisse rien derrière lui (sauf l'avance de la séquence des numéros, qui
-- n'est jamais annulée par Postgres) et se relance autant de fois qu'on veut.
--
--   docker exec -i supabase_db_<project_id> \
--     psql -U postgres -d postgres -q < supabase/scripts/check-shop.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Il construit ses propres données :
-- après un `supabase db reset`, la base locale est vide.
--
-- La réservation concurrente du dernier exemplaire se contrôle à part, avec
-- deux connexions : `supabase/scripts/check-shop-concurrence.sh`.

begin;

create temporary table shop_check (ok boolean not null, label text not null);
grant all on shop_check to public;

create function pg_temp.chk(p_ok boolean, p_label text, p_detail text default null)
returns void language plpgsql as $$
begin
  insert into shop_check values (coalesce(p_ok, false), p_label);
  if coalesce(p_ok, false) then
    raise notice 'ok  %', p_label;
  else
    raise notice 'KO  %  (%)', p_label, coalesce(p_detail, 'null');
  end if;
end;
$$;

do $$
declare
  v_admin   uuid := gen_random_uuid();
  v_user    uuid := gen_random_uuid();
  v_paris   date := (now() at time zone 'Europe/Paris')::date;
  v_tshirt  uuid;
  v_draft   uuid;
  v_sticker uuid;
  v_s       uuid;
  v_m       uuid;
  v_l       uuid;
  v_tu      uuid;
  v_draft_v uuid;
  v_ev_ok   uuid;
  v_ev_near uuid;
  v_ev_edge uuid;
  v_ev_off  uuid;
  r         jsonb;
  r2        jsonb;
  v_o1      uuid;
  v_o2      uuid;
  v_o3      uuid;
  v_n       int;
  v_n2      int;
  v_txt     text;
  v_seq     bigint;
  v_called  boolean;
  v_err     text;
  v_p1      uuid;
  v_p2      uuid;
  v_x       uuid;
  v_y       uuid;
begin
  -- ── Données ─────────────────────────────────────────────────────────
  -- Un t-shirt publié (S : 2, M : 1, L masquée : 5), un article en
  -- brouillon, des stickers publiés (Taille unique : 50). Envoi à 5,90 €,
  -- offert dès 50 €, retrait jusqu'à 3 jours avant.
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
  values (v_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'admin-boutique@test.local', now(), now()),
         (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'membre-boutique@test.local', now(), now());
  delete from public.admin_users where user_id = v_user;
  insert into public.admin_users (user_id, role) values (v_admin, 'admin') on conflict do nothing;

  update public.shop_settings
  set is_open = true, shipping_fee_cents = 590, free_shipping_from_cents = 5000, pickup_cutoff_days = 3;

  insert into public.shop_products (slug, name, price_cents, status, display_order)
  values ('t-shirt-popy-test', 'T-shirt Popy', 2500, 'published', 1) returning id into v_tshirt;
  insert into public.shop_products (slug, name, price_cents, status)
  values ('brouillon-test', 'Brouillon', 1000, 'draft') returning id into v_draft;
  insert into public.shop_products (slug, name, price_cents, status, display_order)
  values ('stickers-test', 'Stickers', 300, 'published', 2) returning id into v_sticker;

  insert into public.shop_variants (product_id, label, stock, display_order)
  values (v_tshirt, 'S', 2, 1) returning id into v_s;
  insert into public.shop_variants (product_id, label, stock, display_order)
  values (v_tshirt, 'M', 1, 2) returning id into v_m;
  insert into public.shop_variants (product_id, label, stock, display_order, archived)
  values (v_tshirt, 'L', 5, 3, true) returning id into v_l;
  insert into public.shop_variants (product_id, label, stock)
  values (v_sticker, 'Taille unique', 50) returning id into v_tu;
  insert into public.shop_variants (product_id, label, stock)
  values (v_draft, 'Taille unique', 10) returning id into v_draft_v;

  insert into public.shop_product_images (product_id, url, width, height, display_order)
  values (v_tshirt, 'https://exemple.test/2.webp', 1600, 1600, 2),
         (v_tshirt, 'https://exemple.test/1.webp', 1600, 1600, 1);

  insert into public.landing_events (date, title, place, stand, shop_pickup)
  values (v_paris + 10, 'Salon test', 'Paris', 'B12', true) returning id into v_ev_ok;
  insert into public.landing_events (date, title, place, shop_pickup)
  values (v_paris + 1, 'Trop proche', 'Lyon', true) returning id into v_ev_near;
  insert into public.landing_events (date, title, place, shop_pickup)
  values (v_paris + 3, 'Pile à J-3', 'Lille', true) returning id into v_ev_edge;
  insert into public.landing_events (date, title, place, shop_pickup)
  values (v_paris + 10, 'Sans retrait', 'Nantes', false) returning id into v_ev_off;

  -- ── 1. Lecture publique (anon) ──────────────────────────────────────
  perform set_config('role', 'anon', true);
  select count(*) into v_n from public.shop_products where slug like '%-test';
  perform pg_temp.chk(v_n = 2, '1.1 anon voit les 2 fiches publiées, pas le brouillon', v_n::text);
  select count(*) into v_n from public.shop_variants where product_id in (v_tshirt, v_sticker, v_draft);
  perform pg_temp.chk(v_n = 3, '1.2 anon voit S, M et la taille unique, ni L masquée ni le brouillon', v_n::text);
  select count(*) into v_n from public.shop_product_images where product_id = v_tshirt;
  perform pg_temp.chk(v_n = 2, '1.3 anon voit les photos d''une fiche publiée', v_n::text);
  select count(*) into v_n from public.shop_settings;
  perform pg_temp.chk(v_n = 1, '1.4 anon lit les réglages', v_n::text);
  begin
    perform 1 from public.shop_orders limit 1;
    perform pg_temp.chk(false, '1.5 anon ne lit pas les commandes', 'lecture acceptée');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '1.5 anon ne lit pas les commandes');
  end;
  begin
    perform public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
    perform pg_temp.chk(false, '1.6 anon n''appelle pas shop_reserve_order', 'appel accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '1.6 anon n''appelle pas shop_reserve_order');
  end;
  begin
    update public.shop_variants set stock = 999 where id = v_tu;
    get diagnostics v_n = row_count;
    perform pg_temp.chk(v_n = 0, '1.7 anon ne change pas le stock', v_n::text);
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '1.7 anon ne change pas le stock');
  end;

  -- ── 2. Un membre connecté, non admin ────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v_n from public.shop_products where slug like '%-test';
  perform pg_temp.chk(v_n = 2, '2.1 un non-admin ne voit pas le brouillon', v_n::text);
  begin
    insert into public.shop_products (slug, name, price_cents) values ('pirate-test', 'Pirate', 100);
    perform pg_temp.chk(false, '2.2 un non-admin ne crée pas de fiche', 'insertion acceptée');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '2.2 un non-admin ne crée pas de fiche');
  end;
  begin
    update public.shop_settings set is_open = false;
    get diagnostics v_n = row_count;
    perform pg_temp.chk(v_n = 0, '2.3 un non-admin ne ferme pas la boutique', v_n::text);
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '2.3 un non-admin ne ferme pas la boutique');
  end;
  begin
    perform public.shop_mark_paid(gen_random_uuid(), 'cs_x', 'pi_x', 'x@test.local');
    perform pg_temp.chk(false, '2.4 un non-admin n''appelle pas shop_mark_paid', 'appel accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '2.4 un non-admin n''appelle pas shop_mark_paid');
  end;

  -- ── 3. Réservation (service-role) ───────────────────────────────────
  perform set_config('role', 'service_role', true);

  r := public.shop_reserve_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1),
                      jsonb_build_object('variant_id', v_s, 'quantity', 2)),
    'shipping');
  v_o1 := (r->>'order_id')::uuid;
  perform pg_temp.chk((r->>'ok')::boolean, '3.1 panier S ×2 + stickers ×1 réservé', r::text);
  perform pg_temp.chk((r->>'subtotal_cents')::int = 5300 and (r->>'shipping_cents')::int = 0
                      and (r->>'total_cents')::int = 5300,
                      '3.2 53 € d''articles : envoi offert dès 50 €', r::text);
  perform pg_temp.chk((r->>'vat_cents')::int = 883, '3.3 TVA comprise = total / 6 arrondi (883)', r->>'vat_cents');
  perform pg_temp.chk(r->>'number' ~ '^BP-[0-9]{4,}$', '3.4 numéro au format BP-0001', r->>'number');
  perform pg_temp.chk(r->'lines'->0->>'product_name' = 'T-shirt Popy'
                      and r->'lines'->1->>'product_name' = 'Stickers',
                      '3.5 lignes dans l''ordre du catalogue', r->>'lines');
  perform pg_temp.chk(r->'lines'->0->>'image_url' = 'https://exemple.test/1.webp'
                      and r->'lines'->1->'image_url' = 'null'::jsonb,
                      '3.6 première photo de la fiche, rien sans photo', r->>'lines');
  select stock into v_n from public.shop_variants where id = v_s;
  select stock into v_n2 from public.shop_variants where id = v_tu;
  perform pg_temp.chk(v_n = 0 and v_n2 = 49, '3.7 stock décompté (S 2 → 0, stickers 50 → 49)', v_n || ' / ' || v_n2);
  select count(*) into v_n from public.shop_orders where id = v_o1 and status = 'pending'
    and expires_at = created_at + interval '31 minutes';
  perform pg_temp.chk(v_n = 1, '3.8 commande en attente, expire 31 minutes après', v_n::text);

  select count(*) into v_n from public.shop_orders;
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_s, 'quantity', 1)), 'shipping');
  perform pg_temp.chk(r->>'error' = 'stock' and (r->'problems'->0->>'available')::int = 0,
                      '3.9 S épuisée : refus « stock », disponible 0', r::text);
  r := public.shop_reserve_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 2),
                      jsonb_build_object('variant_id', v_m, 'quantity', 2)),
    'shipping');
  select stock into v_n2 from public.shop_variants where id = v_tu;
  perform pg_temp.chk(r->>'error' = 'stock' and jsonb_array_length(r->'problems') = 1
                      and (r->'problems'->0->>'available')::int = 1 and v_n2 = 49,
                      '3.10 tout ou rien : M manque, les stickers ne sont pas décomptés', r::text || ' / ' || v_n2);
  r := public.shop_reserve_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_l, 'quantity', 1),
                      jsonb_build_object('variant_id', v_draft_v, 'quantity', 1),
                      jsonb_build_object('variant_id', gen_random_uuid(), 'quantity', 1)),
    'shipping');
  perform pg_temp.chk(r->>'error' = 'stock' and jsonb_array_length(r->'problems') = 3
                      and not exists (select 1 from jsonb_array_elements(r->'problems') p
                                      where (p->>'available')::int <> 0),
                      '3.11 variante masquée, fiche en brouillon, variante inconnue : disponibles 0', r::text);
  select count(*) into v_n2 from public.shop_orders;
  perform pg_temp.chk(v_n2 = v_n, '3.12 aucun refus ne crée de commande', v_n || ' → ' || v_n2);

  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  v_o2 := (r->>'order_id')::uuid;
  perform pg_temp.chk((r->>'shipping_cents')::int = 590 and (r->>'total_cents')::int = 890
                      and (r->>'vat_cents')::int = 148,
                      '3.13 3 € d''articles : forfait de 5,90 €, TVA sur le port comprise', r::text);

  begin
    perform public.shop_reserve_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 6),
                        jsonb_build_object('variant_id', v_tu, 'quantity', 5)),
      'shipping');
    perform pg_temp.chk(false, '3.14 deux lignes de la même variante s''additionnent (11 > 10 refusé)', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '3.14 deux lignes de la même variante s''additionnent (11 > 10 refusé)');
  end;
  begin
    perform public.shop_reserve_order('[]'::jsonb, 'shipping');
    perform pg_temp.chk(false, '3.15 panier vide refusé', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '3.15 panier vide refusé');
  end;
  begin
    perform public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 0)), 'shipping');
    perform pg_temp.chk(false, '3.16 quantité 0 refusée', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '3.16 quantité 0 refusée');
  end;
  begin
    perform public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'drone');
    perform pg_temp.chk(false, '3.17 mode de livraison inconnu refusé', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '3.17 mode de livraison inconnu refusé');
  end;
  begin
    perform public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping', v_ev_ok);
    perform pg_temp.chk(false, '3.18 un envoi avec événement de retrait refusé', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '3.18 un envoi avec événement de retrait refusé');
  end;

  -- ── 4. Retrait sur un événement ─────────────────────────────────────
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_m, 'quantity', 1)), 'pickup', v_ev_ok);
  v_o3 := (r->>'order_id')::uuid;
  perform pg_temp.chk((r->>'ok')::boolean and (r->>'shipping_cents')::int = 0
                      and r->'pickup_snapshot'->>'title' = 'Salon test'
                      and r->'pickup_snapshot'->>'stand' = 'B12',
                      '4.1 retrait à J+10 : port nul, copie de l''événement', r::text);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'pickup', v_ev_edge);
  perform pg_temp.chk((r->>'ok')::boolean, '4.2 retrait pile à J-3 accepté', r::text);
  perform public.shop_release_order((r->>'order_id')::uuid);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'pickup', v_ev_near);
  perform pg_temp.chk(r->>'error' = 'pickup_unavailable', '4.3 retrait à J+1 refusé (moins de 3 jours)', r::text);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'pickup', v_ev_off);
  perform pg_temp.chk(r->>'error' = 'pickup_unavailable', '4.4 événement sans « Retrait boutique » refusé', r::text);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'pickup');
  perform pg_temp.chk(r->>'error' = 'pickup_unavailable', '4.5 retrait sans événement refusé', r::text);

  -- ── 5. Boutique fermée ──────────────────────────────────────────────
  perform set_config('role', 'postgres', true);
  update public.shop_settings set is_open = false;
  perform set_config('role', 'service_role', true);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  perform pg_temp.chk(r->>'error' = 'closed', '5.1 boutique fermée : refus « closed »', r::text);
  perform set_config('role', 'postgres', true);
  update public.shop_settings set is_open = true;
  perform set_config('role', 'service_role', true);

  -- ── 6. Session, paiement, expiration ────────────────────────────────
  perform pg_temp.chk(public.shop_attach_session(v_o1, 'cs_test_1'), '6.1 session notée sur la commande');
  perform pg_temp.chk(not public.shop_attach_session(v_o1, 'cs_test_autre'), '6.2 une seconde session refusée');
  perform pg_temp.chk(not public.shop_release_order(v_o1, 'cs_test_autre'),
                      '6.3 l''expiration d''une autre session ne rend rien');

  r := public.shop_mark_paid(v_o1, 'cs_test_1', 'pi_test_1', 'acheteur@test.local', 'Ada Test', '0600000000',
                             '{"line1": "1 rue du Test", "postal_code": "75001", "city": "Paris", "country": "FR"}'::jsonb, true,
                             '{"name": "Ada Carte", "line1": "5 avenue du Client", "postal_code": "69001", "city": "Lyon", "country": "FR"}'::jsonb);
  perform pg_temp.chk((r->>'changed')::boolean and (r->>'items')::int = 3 and not (r->>'shortage')::boolean,
                      '6.4 paiement reçu : commande payée, 3 articles', r::text);
  select count(*) into v_n from public.shop_orders where id = v_o1 and status = 'paid'
    and paid_at is not null and email = 'acheteur@test.local' and terms_accepted_at is not null
    and shipping_address->>'city' = 'Paris' and stripe_payment_intent_id = 'pi_test_1';
  perform pg_temp.chk(v_n = 1, '6.5 acheteur, adresse, CGV et paiement enregistrés', v_n::text);
  r := public.shop_mark_paid(v_o1, 'cs_test_1', 'pi_test_1', 'acheteur@test.local');
  perform pg_temp.chk(not (r->>'changed')::boolean, '6.6 paiement rejoué : rien ne change', r::text);
  perform pg_temp.chk(not public.shop_release_order(v_o1), '6.7 une commande payée n''est jamais rendue');
  select stock into v_n from public.shop_variants where id = v_s;
  perform pg_temp.chk(v_n = 0, '6.8 son stock reste décompté', v_n::text);

  perform public.shop_attach_session(v_o3, 'cs_test_3');
  r := public.shop_mark_paid(v_o3, 'cs_test_3', 'pi_test_3', 'retrait@test.local', 'Bob Test', null,
                             '{"city": "Ailleurs"}'::jsonb, false);
  select count(*) into v_n from public.shop_orders where id = v_o3 and status = 'paid'
    and shipping_address is null and terms_accepted_at is null;
  perform pg_temp.chk(v_n = 1, '6.9 retrait payé : aucune adresse gardée', v_n::text);

  perform public.shop_attach_session(v_o2, 'cs_test_2');
  perform pg_temp.chk(public.shop_release_order(v_o2, 'cs_test_2'), '6.10 session expirée : commande rendue');
  select stock into v_n from public.shop_variants where id = v_tu;
  perform pg_temp.chk(v_n = 49, '6.11 son stock revient (stickers 48 → 49)', v_n::text);
  perform pg_temp.chk(not public.shop_release_order(v_o2, 'cs_test_2'), '6.12 expiration rejouée : rien ne change');
  select stock into v_n from public.shop_variants where id = v_tu;
  perform pg_temp.chk(v_n = 49, '6.13 le stock n''est rendu qu''une fois', v_n::text);

  -- ── 7. Ménage et paiement en retard ─────────────────────────────────
  -- Une commande restée sans session depuis deux heures est rendue à la
  -- réservation suivante ; une commande avec session, jamais.
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 4)), 'shipping');
  v_o2 := (r->>'order_id')::uuid;
  r2 := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  perform public.shop_attach_session((r2->>'order_id')::uuid, 'cs_test_vieille');
  perform set_config('role', 'postgres', true);
  update public.shop_orders set created_at = now() - interval '2 hours'
  where id in (v_o2, (r2->>'order_id')::uuid);
  perform set_config('role', 'service_role', true);
  perform public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  select status into v_txt from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_txt = 'expired', '7.1 sans session depuis 2 h : rendue au passage suivant', v_txt);
  select status into v_txt from public.shop_orders where id = (r2->>'order_id')::uuid;
  perform pg_temp.chk(v_txt = 'pending', '7.2 avec session : jamais rendue par le ménage', v_txt);

  -- Le webhook du paiement arrive après le ménage : la commande est payée
  -- quand même, et son stock repris.
  select stock into v_n from public.shop_variants where id = v_tu;
  r := public.shop_mark_paid(v_o2, 'cs_test_retard', 'pi_test_retard', 'retard@test.local');
  select stock into v_n2 from public.shop_variants where id = v_tu;
  perform pg_temp.chk((r->>'changed')::boolean and not (r->>'shortage')::boolean and v_n2 = v_n - 4,
                      '7.3 payée après le ménage : stock repris (' || v_n || ' → ' || v_n2 || ')', r::text);

  -- Même cas, mais le stock a été revendu entre-temps : jamais sous zéro,
  -- et `shortage` prévient l'équipe.
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_m, 'quantity', 1)), 'shipping');
  perform pg_temp.chk(r->>'error' = 'stock', '7.4 M est épuisée (le retrait l''a prise)', r::text);
  perform set_config('role', 'postgres', true);
  update public.shop_variants set stock = 1 where id = v_m;
  perform set_config('role', 'service_role', true);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_m, 'quantity', 1)), 'shipping');
  v_o2 := (r->>'order_id')::uuid;
  perform public.shop_release_order(v_o2);
  perform set_config('role', 'postgres', true);
  update public.shop_variants set stock = 0 where id = v_m;
  perform set_config('role', 'service_role', true);
  r := public.shop_mark_paid(v_o2, 'cs_test_m', 'pi_test_m', 'm@test.local');
  select stock into v_n from public.shop_variants where id = v_m;
  perform pg_temp.chk((r->>'changed')::boolean and (r->>'shortage')::boolean and v_n = 0,
                      '7.5 payée sur stock revendu : « shortage », stock à 0 et pas en dessous', r::text || ' / ' || v_n);

  -- ── 8. Remboursements ───────────────────────────────────────────────
  r := public.shop_record_refund('pi_test_1', 1000);
  perform pg_temp.chk((r->>'changed')::boolean and not (r->>'full')::boolean,
                      '8.1 remboursement partiel : 10 € notés, statut inchangé', r::text);
  r := public.shop_record_refund('pi_test_1', 1000);
  perform pg_temp.chk(not (r->>'changed')::boolean, '8.2 remboursement rejoué : rien ne change', r::text);
  r := public.shop_record_refund('pi_test_1', 500);
  perform pg_temp.chk(not (r->>'changed')::boolean, '8.3 un événement en retard ne fait pas reculer le montant', r::text);
  r := public.shop_record_refund('pi_test_1', 99999);
  select status || ' ' || refunded_cents into v_txt from public.shop_orders where id = v_o1;
  perform pg_temp.chk((r->>'full')::boolean and v_txt = 'refunded 5300',
                      '8.4 remboursement total : « remboursée », plafonné au total', v_txt);
  r := public.shop_record_refund('pi_inconnu', 100);
  perform pg_temp.chk(not (r->>'changed')::boolean, '8.5 paiement inconnu : rien ne change', r::text);

  -- ── 9. Le back-office (admin connecté) ──────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v_n from public.shop_orders where id in (v_o1, v_o3);
  perform pg_temp.chk(v_n = 2, '9.1 l''admin lit les commandes', v_n::text);
  select count(*) into v_n from public.shop_order_items where order_id = v_o3;
  perform pg_temp.chk(v_n = 1, '9.2 l''admin lit les lignes', v_n::text);
  select count(*) into v_n from public.shop_products where id = v_draft;
  perform pg_temp.chk(v_n = 1, '9.3 l''admin voit le brouillon', v_n::text);

  update public.shop_orders set status = 'ready' where id = v_o3;
  select ready_at is not null into v_called from public.shop_orders where id = v_o3;
  perform pg_temp.chk(v_called, '9.4 payée → prête au retrait, date posée');
  update public.shop_orders set status = 'handed' where id = v_o3;
  update public.shop_orders set status = 'ready' where id = v_o3;
  select handed_at is null and status = 'ready' into v_called from public.shop_orders where id = v_o3;
  perform pg_temp.chk(v_called, '9.5 remise annulée d''un cran : date effacée');

  -- Une commande d'envoi payée, pour l'expédition.
  perform set_config('role', 'service_role', true);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  v_o2 := (r->>'order_id')::uuid;
  perform public.shop_mark_paid(v_o2, 'cs_test_envoi', 'pi_test_envoi', 'envoi@test.local');
  perform set_config('role', 'authenticated', true);

  begin
    update public.shop_orders set status = 'ready' where id = v_o2;
    perform pg_temp.chk(false, '9.6 un envoi ne passe pas « prête au retrait »', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '9.6 un envoi ne passe pas « prête au retrait »');
  end;
  update public.shop_orders set status = 'shipped', tracking_number = '6A12345678901' where id = v_o2;
  select shipped_at is not null and tracking_number = '6A12345678901' into v_called
  from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_called, '9.7 payée → expédiée avec suivi, date posée');
  begin
    update public.shop_orders set status = 'refunded' where id = v_o2;
    perform pg_temp.chk(false, '9.8 le BO ne marque pas « remboursée » (seul Stripe le fait)', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '9.8 le BO ne marque pas « remboursée » (seul Stripe le fait)');
  end;
  begin
    update public.shop_orders set email = 'pirate@test.local' where id = v_o2;
    perform pg_temp.chk(false, '9.9 le BO ne change pas l''acheteur', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '9.9 le BO ne change pas l''acheteur');
  end;
  begin
    update public.shop_orders set total_cents = 1, subtotal_cents = 1 where id = v_o2;
    perform pg_temp.chk(false, '9.10 le BO ne change pas les montants', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '9.10 le BO ne change pas les montants');
  end;
  begin
    insert into public.shop_orders (delivery, subtotal_cents, shipping_cents, total_cents, vat_cents, expires_at)
    values ('shipping', 100, 0, 100, 17, now());
    perform pg_temp.chk(false, '9.11 le BO ne crée pas de commande', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '9.11 le BO ne crée pas de commande');
  end;
  begin
    delete from public.shop_orders where id = v_o2;
    perform pg_temp.chk(false, '9.12 le BO n''efface pas de commande', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '9.12 le BO n''efface pas de commande');
  end;
  select count(*) into v_n from public.shop_orders where status = 'pending' and id = (r2->>'order_id')::uuid;
  begin
    update public.shop_orders set status = 'paid' where id = (r2->>'order_id')::uuid;
    perform pg_temp.chk(false, '9.13 le BO ne marque pas « payée » une commande en attente', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(v_n = 1, '9.13 le BO ne marque pas « payée » une commande en attente');
  end;
  update public.shop_variants set stock = 7 where id = v_tu and stock = (select stock from public.shop_variants where id = v_tu);
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 1, '9.14 l''admin corrige le stock sous condition de l''ancienne valeur', v_n::text);
  update public.landing_events set shop_pickup = false where id = v_ev_ok;
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 1, '9.15 l''admin coche ou décoche « Retrait boutique »', v_n::text);

  -- Le non-admin connecté ne lit aucune commande.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.shop_orders;
  perform pg_temp.chk(v_n = 0, '9.16 un non-admin ne lit aucune commande', v_n::text);
  update public.shop_orders set status = 'paid' where id = v_o2;
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 0, '9.17 un non-admin ne change aucun statut', v_n::text);

  -- ── 10. Garde côté serveur, contraintes, numéros ────────────────────
  perform set_config('role', 'service_role', true);
  begin
    update public.shop_orders set status = 'paid' where id = v_o1;
    perform pg_temp.chk(false, '10.1 une commande remboursée le reste', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '10.1 une commande remboursée le reste');
  end;
  begin
    update public.shop_orders set status = 'shipped' where id = v_o3;
    perform pg_temp.chk(false, '10.2 un retrait ne passe pas « expédiée »', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '10.2 un retrait ne passe pas « expédiée »');
  end;

  perform set_config('role', 'postgres', true);
  begin
    insert into public.shop_products (slug, name, price_cents) values ('Pas Un Slug', 'X', 100);
    perform pg_temp.chk(false, '10.3 slug en minuscules et tirets seulement', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '10.3 slug en minuscules et tirets seulement');
  end;
  begin
    insert into public.shop_variants (product_id, label) values (v_tshirt, 'm');
    perform pg_temp.chk(false, '10.4 deux variantes visibles « M » et « m » refusées', 'accepté');
  exception when unique_violation then
    perform pg_temp.chk(true, '10.4 deux variantes visibles « M » et « m » refusées');
  end;
  begin
    update public.shop_variants set stock = -1 where id = v_tu;
    perform pg_temp.chk(false, '10.5 stock négatif refusé', 'accepté');
  exception when check_violation then
    perform pg_temp.chk(true, '10.5 stock négatif refusé');
  end;

  select last_value, is_called into v_seq, v_called from public.shop_order_number_seq;
  perform setval('public.shop_order_number_seq', 9999, true);
  v_txt := public.shop_next_order_number();
  perform setval('public.shop_order_number_seq', greatest(v_seq, 1), v_called);
  perform pg_temp.chk(v_txt = 'BP-10000', '10.6 après BP-9999 vient BP-10000, jamais tronqué', v_txt);

  perform set_config('role', 'anon', true);
  begin
    v_txt := public.shop_next_order_number();
    perform pg_temp.chk(false, '10.7 anon ne tire pas de numéro', v_txt);
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '10.7 anon ne tire pas de numéro');
  end;

  -- ── 11. Enregistrement d'une fiche au BO (lot 2) ────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  r := public.shop_admin_save_product(
    jsonb_build_object('slug', 'tote-bag-test', 'name', 'Tote bag', 'price_cents', 1800, 'status', 'published',
                       'description', '{"type":"doc","content":[]}'::jsonb, 'seo_description', ''),
    jsonb_build_array(jsonb_build_object('url', 'https://exemple.test/a.webp', 'alt', 'Face', 'width', 1600, 'height', 1600),
                      jsonb_build_object('url', 'https://exemple.test/b.webp', 'alt', 'Dos', 'width', 1600, 'height', 1600)),
    jsonb_build_array(jsonb_build_object('label', 'Naturel', 'stock', 5, 'archived', false),
                      jsonb_build_object('label', 'Noir', 'stock', 2, 'archived', false)));
  v_p1 := (r->>'id')::uuid;
  select string_agg(alt, ',' order by display_order) into v_txt from public.shop_product_images where product_id = v_p1;
  perform pg_temp.chk(v_txt = 'Face,Dos', '11.1 fiche créée avec ses photos dans l''ordre', v_txt);
  select string_agg(label || ':' || stock, ',' order by display_order) into v_txt
  from public.shop_variants where product_id = v_p1;
  perform pg_temp.chk(v_txt = 'Naturel:5,Noir:2', '11.2 et ses variantes dans l''ordre', v_txt);
  select display_order into v_n from public.shop_products where id = v_p1;
  select max(display_order) into v_n2 from public.shop_products;
  perform pg_temp.chk(v_n = v_n2 and (select seo_description from public.shop_products where id = v_p1) is null,
                      '11.3 nouvelle fiche rangée en dernier, description SEO vide = null', v_n || ' / ' || v_n2);
  select id into v_x from public.shop_variants where product_id = v_p1 and label = 'Naturel';
  select id into v_y from public.shop_variants where product_id = v_p1 and label = 'Noir';

  -- Un panier réserve 2 « Naturel » pendant que la fiche est ouverte au BO.
  perform set_config('role', 'service_role', true);
  r := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_x, 'quantity', 2)), 'shipping');
  perform set_config('role', 'authenticated', true);

  r := public.shop_admin_save_product(
    jsonb_build_object('id', v_p1, 'slug', 'tote-bag-test', 'name', 'Tote bag Popy', 'price_cents', 1900,
                       'status', 'published', 'description', '{"type":"doc","content":[]}'::jsonb),
    jsonb_build_array(jsonb_build_object('url', 'https://exemple.test/b.webp', 'alt', 'Dos', 'width', 1600, 'height', 1600)),
    jsonb_build_array(jsonb_build_object('id', v_x, 'label', 'Naturel', 'stock', 5, 'expected_stock', 5, 'archived', false),
                      jsonb_build_object('id', v_y, 'label', 'Noir', 'stock', 2, 'expected_stock', 2, 'archived', false)));
  select stock into v_n from public.shop_variants where id = v_x;
  select name || ' ' || price_cents into v_txt from public.shop_products where id = v_p1;
  perform pg_temp.chk(v_n = 3 and v_txt = 'Tote bag Popy 1900',
                      '11.4 stock laissé tel quel : la réservation reste (5 → 3), le reste s''enregistre', v_n || ' / ' || v_txt);
  select count(*) into v_n from public.shop_product_images where product_id = v_p1;
  perform pg_temp.chk(v_n = 1, '11.5 photos remplacées en bloc', v_n::text);

  begin
    perform public.shop_admin_save_product(
      jsonb_build_object('id', v_p1, 'slug', 'tote-bag-test', 'name', 'Nom perdu', 'price_cents', 1900, 'status', 'published'),
      '[]'::jsonb,
      jsonb_build_array(jsonb_build_object('id', v_x, 'label', 'Naturel', 'stock', 10, 'expected_stock', 5, 'archived', false),
                        jsonb_build_object('id', v_y, 'label', 'Noir', 'stock', 2, 'expected_stock', 2, 'archived', false)));
    perform pg_temp.chk(false, '11.6 stock changé sur une valeur périmée : tout est refusé', 'accepté');
  exception when sqlstate 'BPST1' then
    get stacked diagnostics v_err = pg_exception_detail;
    perform pg_temp.chk(v_err = 'Naturel', '11.6 stock changé sur une valeur périmée : tout est refusé', v_err);
  end;
  select name into v_txt from public.shop_products where id = v_p1;
  select stock into v_n from public.shop_variants where id = v_x;
  perform pg_temp.chk(v_txt = 'Tote bag Popy' and v_n = 3, '11.7 rien n''a bougé après le refus', v_txt || ' / ' || v_n);

  r := public.shop_admin_save_product(
    jsonb_build_object('id', v_p1, 'slug', 'tote-bag-test', 'name', 'Tote bag Popy', 'price_cents', 1900, 'status', 'published'),
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('id', v_x, 'label', 'Naturel', 'stock', 10, 'expected_stock', 3, 'archived', false),
                      jsonb_build_object('id', v_y, 'label', 'Noir', 'stock', 2, 'expected_stock', 2, 'archived', false)));
  select stock into v_n from public.shop_variants where id = v_x;
  perform pg_temp.chk(v_n = 10, '11.8 stock changé sur la valeur à jour : écrit (3 → 10)', v_n::text);

  -- « Naturel » a été commandée (réservée), « Noir » jamais : retirées toutes
  -- les deux du formulaire, la première se masque, la seconde s'efface.
  r := public.shop_admin_save_product(
    jsonb_build_object('id', v_p1, 'slug', 'tote-bag-test', 'name', 'Tote bag Popy', 'price_cents', 1900, 'status', 'published'),
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('label', 'Écru', 'stock', 4, 'archived', false)));
  select archived into v_called from public.shop_variants where id = v_x;
  perform pg_temp.chk(v_called and r->'archived' = '["Naturel"]'::jsonb,
                      '11.9 variante commandée retirée : masquée, et signalée', r::text);
  select count(*) into v_n from public.shop_variants where id = v_y;
  perform pg_temp.chk(v_n = 0, '11.10 variante jamais commandée retirée : effacée', v_n::text);
  select count(*) into v_n from public.shop_variants where product_id = v_p1 and label = 'Écru' and stock = 4;
  perform pg_temp.chk(v_n = 1, '11.11 nouvelle variante ajoutée', v_n::text);

  -- Une variante d'une autre fiche glissée dans le formulaire n'est pas touchée.
  r := public.shop_admin_save_product(
    jsonb_build_object('id', v_p1, 'slug', 'tote-bag-test', 'name', 'Tote bag Popy', 'price_cents', 1900, 'status', 'published'),
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('label', 'Écru', 'stock', 4, 'archived', false,
                                         'id', (select id from public.shop_variants where product_id = v_p1 and label = 'Écru'),
                                         'expected_stock', 4),
                      jsonb_build_object('id', v_tu, 'label', 'Volée', 'stock', 0, 'expected_stock', 7, 'archived', false)));
  select label || ':' || stock into v_txt from public.shop_variants where id = v_tu;
  perform pg_temp.chk(v_txt = 'Taille unique:7', '11.12 variante d''une autre fiche : ignorée', v_txt);

  begin
    perform public.shop_admin_save_product(
      jsonb_build_object('slug', 'stickers-test', 'name', 'Doublon', 'price_cents', 100, 'status', 'draft'),
      '[]'::jsonb, jsonb_build_array(jsonb_build_object('label', 'TU', 'stock', 1)));
    perform pg_temp.chk(false, '11.13 slug déjà pris refusé', 'accepté');
  exception when unique_violation then
    perform pg_temp.chk(true, '11.13 slug déjà pris refusé');
  end;
  begin
    perform public.shop_admin_save_product(
      jsonb_build_object('slug', 'sept-photos-test', 'name', 'Trop', 'price_cents', 100, 'status', 'draft'),
      (select jsonb_agg(jsonb_build_object('url', 'https://exemple.test/' || g || '.webp', 'alt', 'x', 'width', 1, 'height', 1))
       from generate_series(1, 7) g),
      jsonb_build_array(jsonb_build_object('label', 'TU', 'stock', 1)));
    perform pg_temp.chk(false, '11.14 sept photos refusées', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '11.14 sept photos refusées');
  end;
  begin
    perform public.shop_admin_save_product(
      jsonb_build_object('slug', 'sans-variante-test', 'name', 'Vide', 'price_cents', 100, 'status', 'draft'),
      '[]'::jsonb, '[]'::jsonb);
    perform pg_temp.chk(false, '11.15 fiche sans variante refusée', 'accepté');
  exception when invalid_parameter_value then
    perform pg_temp.chk(true, '11.15 fiche sans variante refusée');
  end;

  r := public.shop_admin_save_product(
    jsonb_build_object('slug', 'poster-test', 'name', 'Poster', 'price_cents', 1200, 'status', 'draft'),
    '[]'::jsonb, jsonb_build_array(jsonb_build_object('label', 'A3', 'stock', 3)));
  v_p2 := (r->>'id')::uuid;
  perform public.shop_admin_reorder_products(array[v_p2, v_p1]);
  select string_agg(slug, ',' order by display_order) into v_txt
  from public.shop_products where id in (v_p1, v_p2);
  perform pg_temp.chk(v_txt = 'poster-test,tote-bag-test', '11.16 réordonner les fiches', v_txt);

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  begin
    perform public.shop_admin_save_product(
      jsonb_build_object('slug', 'pirate-test', 'name', 'Pirate', 'price_cents', 100, 'status', 'draft'),
      '[]'::jsonb, jsonb_build_array(jsonb_build_object('label', 'TU', 'stock', 1)));
    perform pg_temp.chk(false, '11.17 un non-admin n''enregistre pas de fiche', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '11.17 un non-admin n''enregistre pas de fiche');
  end;
  begin
    perform public.shop_admin_reorder_products(array[v_p1, v_p2]);
    perform pg_temp.chk(false, '11.18 un non-admin ne réordonne pas', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '11.18 un non-admin ne réordonne pas');
  end;
  perform set_config('role', 'anon', true);
  begin
    perform public.shop_admin_reorder_products(array[v_p1, v_p2]);
    perform pg_temp.chk(false, '11.19 anon n''appelle pas les fonctions du BO', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '11.19 anon n''appelle pas les fonctions du BO');
  end;

  -- ── 12. Le mail de l'étape (lot 5) ──────────────────────────────────
  -- v_o2 est la commande d'envoi expédiée au contrôle 9.7.
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  update public.shop_orders set mail_error = 'Resend : 500' where id = v_o2;
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 1, '12.1 le BO note l''échec du mail', v_n::text);
  update public.shop_orders set mail_sent_at = now(), mail_error = null where id = v_o2;
  select mail_sent_at is not null and mail_error is null into v_called from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_called, '12.2 puis son envoi réussi');
  update public.shop_orders set status = 'paid' where id = v_o2;
  select mail_sent_at is null and mail_error is null and shipped_at is null and tracking_number is null into v_called
  from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_called, '12.3 annuler l''expédition efface le mail de l''étape et le numéro de suivi');
  update public.shop_orders set status = 'shipped' where id = v_o2;
  select mail_sent_at is null and shipped_at is not null into v_called from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_called, '12.4 une nouvelle expédition repart sans mail envoyé');
  update public.shop_orders set mail_sent_at = now(), tracking_number = '6A99999999999' where id = v_o2;
  select mail_sent_at is not null into v_called from public.shop_orders where id = v_o2;
  perform pg_temp.chk(v_called, '12.5 sans changement d''étape, le mail envoyé reste noté');
  -- v_o3 est le retrait « prête au retrait » du contrôle 9.5 : son mail parti
  -- reste noté quand il est remis, et quand on annule la remise.
  update public.shop_orders set mail_sent_at = now() where id = v_o3;
  update public.shop_orders set status = 'handed' where id = v_o3;
  update public.shop_orders set status = 'ready' where id = v_o3;
  select mail_sent_at is not null into v_called from public.shop_orders where id = v_o3;
  perform pg_temp.chk(v_called, '12.6 remise puis annulation : le mail « prête au retrait » reste noté');
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  update public.shop_orders set mail_error = 'pirate' where id = v_o2;
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 0, '12.7 un non-admin ne touche pas au mail', v_n::text);

  -- ── 13. Rétractations (lot 6, D21) ──────────────────────────────────
  -- v_o2 est la commande d'envoi payée par envoi@test.local.
  perform set_config('role', 'service_role', true);
  select number into v_txt from public.shop_orders where id = v_o2;
  r := public.shop_record_withdrawal(
    lower(replace(v_txt, 'BP-', 'bp ')), '  Ada Lovelace ', ' ENVOI@test.local ', 'all');
  perform pg_temp.chk((r->>'matched')::boolean and (r->>'order_id')::uuid = v_o2 and r->>'order_number' = v_txt,
    '13.1 numéro saisi « bp … » et adresse en capitales : rattachée à sa commande', r::text);
  select name = 'Ada Lovelace' and email = 'ENVOI@test.local' and items is null and submitted_at is not null
  into v_called from public.shop_withdrawals where id = (r->>'id')::uuid;
  perform pg_temp.chk(v_called, '13.2 la déclaration est gardée, nettoyée des espaces, avec sa date');

  r := public.shop_record_withdrawal(v_txt, 'Ada', 'autre@test.local', 'partial', ' Le t-shirt M ');
  perform pg_temp.chk(not (r->>'matched')::boolean and r->>'order_id' is null,
    '13.3 bonne commande, autre adresse : gardée sans commande', r::text);
  select items into v_txt from public.shop_withdrawals where id = (r->>'id')::uuid;
  perform pg_temp.chk(v_txt = 'Le t-shirt M', '13.4 une rétractation partielle garde ses articles', v_txt);

  r := public.shop_record_withdrawal('BP-99999', 'Ada', 'envoi@test.local', 'all');
  perform pg_temp.chk(not (r->>'matched')::boolean and r->>'order_number' = 'BP-99999',
    '13.5 numéro inconnu : gardée sans commande', r::text);
  r := public.shop_record_withdrawal('ma commande de mardi', 'Ada', 'envoi@test.local', 'all');
  perform pg_temp.chk(r->>'order_number' = 'MACOMMANDEDEMARDI' and not (r->>'matched')::boolean,
    '13.6 un numéro hors format est gardé tel quel, sans commande', r::text);

  r2 := public.shop_reserve_order(jsonb_build_array(jsonb_build_object('variant_id', v_tu, 'quantity', 1)), 'shipping');
  select number into v_txt from public.shop_orders where id = (r2->>'order_id')::uuid;
  r := public.shop_record_withdrawal(v_txt, 'Ada', 'envoi@test.local', 'all');
  perform pg_temp.chk(not (r->>'matched')::boolean, '13.7 une commande en attente de paiement n''est pas rattachée', r::text);
  perform public.shop_release_order((r2->>'order_id')::uuid);

  begin
    perform public.shop_record_withdrawal('BP-0001', 'Ada', 'envoi@test.local', 'partial', '  ');
    perform pg_temp.chk(false, '13.8 partielle sans article refusée', 'acceptée');
  exception when check_violation then
    perform pg_temp.chk(true, '13.8 partielle sans article refusée');
  end;
  begin
    perform public.shop_record_withdrawal('BP-0001', '   ', 'envoi@test.local', 'all');
    perform pg_temp.chk(false, '13.9 sans nom refusée', 'acceptée');
  exception when check_violation then
    perform pg_temp.chk(true, '13.9 sans nom refusée');
  end;

  perform set_config('role', 'anon', true);
  begin
    perform public.shop_record_withdrawal('BP-0001', 'Ada', 'envoi@test.local', 'all');
    perform pg_temp.chk(false, '13.10 anon n''appelle pas shop_record_withdrawal', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '13.10 anon n''appelle pas shop_record_withdrawal');
  end;
  begin
    select count(*) into v_n from public.shop_withdrawals;
    perform pg_temp.chk(false, '13.11 anon ne lit pas les rétractations', v_n::text);
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '13.11 anon ne lit pas les rétractations');
  end;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.shop_withdrawals;
  perform pg_temp.chk(v_n = 0, '13.12 un non-admin ne lit aucune rétractation', v_n::text);
  begin
    perform public.shop_record_withdrawal('BP-0001', 'Ada', 'envoi@test.local', 'all');
    perform pg_temp.chk(false, '13.13 un membre connecté n''en crée pas', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '13.13 un membre connecté n''en crée pas');
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.shop_withdrawals where order_id = v_o2;
  perform pg_temp.chk(v_n = 1, '13.14 l''admin lit la rétractation d''une commande', v_n::text);
  update public.shop_withdrawals set handled_at = now() where order_id = v_o2;
  get diagnostics v_n = row_count;
  perform pg_temp.chk(v_n = 1, '13.15 l''admin la marque traitée', v_n::text);
  begin
    update public.shop_withdrawals set items = 'réécrite' where order_id = v_o2;
    perform pg_temp.chk(false, '13.16 l''admin ne réécrit pas une déclaration', 'acceptée');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '13.16 l''admin ne réécrit pas une déclaration');
  end;
  begin
    delete from public.shop_withdrawals where order_id = v_o2;
    perform pg_temp.chk(false, '13.17 l''admin n''efface pas une déclaration', 'acceptée');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '13.17 l''admin n''efface pas une déclaration');
  end;

  -- ── 14. Factures et avoirs (lot 4, D25) ─────────────────────────────
  perform set_config('role', 'service_role', true);
  v_txt := 'F-BENTO-' || extract(year from (now() at time zone 'Europe/Paris'))::int || '-';
  select count(*) into v_n from public.shop_orders
  where status not in ('pending', 'expired') and (invoice_number is null or invoice_token is null or invoiced_at is null);
  perform pg_temp.chk(v_n = 0, '14.1 chaque commande payée a sa facture, son jeton et sa date', v_n::text);
  select count(*) into v_n from public.shop_orders
  where status in ('pending', 'expired') and (invoice_number is not null or invoice_token is not null);
  perform pg_temp.chk(v_n = 0, '14.2 une commande en attente ou expirée n''a pas de facture', v_n::text);
  select count(*), count(*) filter (where invoice_number like v_txt || '%'),
         max(substring(invoice_number from '[0-9]+$')::int) - min(substring(invoice_number from '[0-9]+$')::int) + 1
  into v_n, v_n2, v_seq
  from public.shop_orders where email like '%@test.local';
  perform pg_temp.chk(v_n = 5 and v_n2 = 5 and v_seq = 5,
    '14.3 cinq factures de l''année, numéros consécutifs malgré les paiements rejoués',
    v_n || ' factures, ' || v_n2 || ' de la série, étendue ' || v_seq);

  begin

    perform public.shop_next_document_number('F-BENTO');
    raise exception 'annulé exprès';
  exception when raise_exception then
    null;
  end;
  select max(substring(invoice_number from '[0-9]+$')::int) into v_n from public.shop_orders where invoice_number like v_txt || '%';
  select public.shop_next_document_number('F-BENTO') into v_err;
  perform pg_temp.chk(substring(v_err from '[0-9]+$')::int = v_n + 1,
    '14.4 un numéro tiré dans une transaction annulée n''est pas perdu', v_err || ' après ' || v_n);

  select count(*), sum(amount_cents), bool_and(vat_cents = round(amount_cents::numeric / 6)::int),
         string_agg(amount_cents::text, ',' order by number)
  into v_n, v_n2, v_called, v_err
  from public.shop_credit_notes where order_id = v_o1;
  perform pg_temp.chk(v_n = 2 and v_n2 = 5300 and v_called and v_err = '1000,4300',
    '14.5 deux avoirs pour les deux remboursements (10 € puis 43 €), TVA comprise, aucun pour les rejouées',
    v_n || ' / ' || v_err);
  select count(*) into v_n from public.shop_credit_notes
  where order_id = v_o1 and number like 'A-BENTO-' || extract(year from (now() at time zone 'Europe/Paris'))::int || '-%';
  perform pg_temp.chk(v_n = 2, '14.6 numéros d''avoir de la série A-BENTO de l''année', v_n::text);
  begin
    perform public.shop_record_refund('pi_test_1', 5300);
    select count(*) into v_n from public.shop_credit_notes where order_id = v_o1;
    perform pg_temp.chk(v_n = 2, '14.7 remboursement total rejoué : pas d''avoir de plus', v_n::text);
  end;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.shop_credit_notes where order_id = v_o1;
  perform pg_temp.chk(v_n = 2, '14.8 l''admin lit les avoirs', v_n::text);
  begin
    update public.shop_orders set invoice_number = 'F-BENTO-1999-0001' where id = v_o3;
    perform pg_temp.chk(false, '14.9 le BO ne change pas un numéro de facture', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '14.9 le BO ne change pas un numéro de facture');
  end;
  begin
    perform public.shop_next_document_number('F-BENTO');
    perform pg_temp.chk(false, '14.10 le BO ne tire pas de numéro', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '14.10 le BO ne tire pas de numéro');
  end;
  begin
    insert into public.shop_credit_notes (order_id, number, amount_cents, vat_cents) values (v_o3, 'A-PIRATE', 1, 0);
    perform pg_temp.chk(false, '14.11 le BO ne crée pas d''avoir', 'accepté');
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '14.11 le BO ne crée pas d''avoir');
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.shop_credit_notes;
  perform pg_temp.chk(v_n = 0, '14.12 un non-admin ne lit aucun avoir', v_n::text);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into v_n from public.shop_document_counters;
    perform pg_temp.chk(false, '14.13 anon ne lit pas les compteurs', v_n::text);
  exception when insufficient_privilege then
    perform pg_temp.chk(true, '14.13 anon ne lit pas les compteurs');
  end;

  perform set_config('role', 'postgres', true);

  -- ── 15. Adresse de facturation (D28) ───────────────────────────────
  select count(*) into v_n from public.shop_orders
  where id = v_o1 and billing_address->>'city' = 'Lyon' and billing_address->>'name' = 'Ada Carte'
    and shipping_address->>'city' = 'Paris';
  perform pg_temp.chk(v_n = 1, '15.1 envoi payé : adresse de facturation gardée à côté de celle de livraison', v_n::text);
  select count(*) into v_n from public.shop_orders where id = v_o3 and status <> 'pending' and billing_address is null;
  perform pg_temp.chk(v_n = 1, '15.2 appel à huit arguments (landing d''avant D28) toujours accepté, sans adresse', v_n::text);
  select count(*) into v_n from pg_proc
  where proname = 'shop_mark_paid' and pronamespace = 'public'::regnamespace;
  perform pg_temp.chk(v_n = 1, '15.3 une seule fonction shop_mark_paid (l''ancienne retirée)', v_n::text);
  perform pg_temp.chk(
    has_function_privilege('service_role', 'public.shop_mark_paid(uuid,text,text,text,text,text,jsonb,boolean,jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.shop_mark_paid(uuid,text,text,text,text,text,jsonb,boolean,jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.shop_mark_paid(uuid,text,text,text,text,text,jsonb,boolean,jsonb)', 'execute'),
    '15.4 shop_mark_paid réservée au service-role');
end;
$$;

select format('%s contrôles, %s manqués', count(*), count(*) filter (where not ok)) as bilan
from shop_check;

rollback;
