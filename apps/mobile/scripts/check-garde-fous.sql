-- Contrôles de la migration 20261201180000_garde_fous_clients.sql.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : rien ne reste.
-- Le script emprunte un compte qui a un bento, et une case du catalogue.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-garde-fous.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut.

begin;
\set QUIET on
\pset tuples_only on
\pset format unaligned

select b.user_id as u, b.id as bento
from public.bentos b join public.users us on us.id = b.user_id
order by b.created_at limit 1 \gset
select id as cat from public.bento_categories order by id limit 1 \gset
select updated_at as profil_avant from public.users where id = :'u' \gset

-- ---------- Le compte, par PostgREST ----------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', :'u')::text, true) \g /dev/null

-- 1. Une proposition d'item : rien d'autre que le titre et la case.
insert into public.items (category_id, external_source, title, subtitle, image_url, image_credit, metadata, external_id)
values (:cat, 'tmdb', '  ' || repeat('T', 300) || '  ', repeat('s', 300),
        'https://attaquant.example/i.jpg', 'crédit', '{"x": 1}', 'ext-1')
returning id as item1 \gset
select 'item : titre et sous-titre ramenés à 200 caractères : '
  || case when char_length(title) = 200 and char_length(subtitle) = 200 then 'ok' else 'KO' end
  from public.items where id = :'item1';
select 'item : image, crédit, métadonnées et identifiant externe ignorés : '
  || case when image_url is null and image_credit is null and metadata = '{}'::jsonb
             and external_id is null and external_source = 'user' then 'ok' else 'KO' end
  from public.items where id = :'item1';
select 'item : en attente, au nom du compte : '
  || case when status = 'pending' and submitted_by = :'u'::uuid then 'ok' else 'KO' end
  from public.items where id = :'item1';

do $$
declare
  deja int;
  refus boolean := false;
begin
  select count(*) into deja from public.items
   where submitted_by = auth.uid() and submitted_at > now() - interval '1 day';
  for i in deja + 1 .. 30 loop
    insert into public.items (category_id, external_source, title)
    values ((select min(id) from public.bento_categories), 'user', 'Contrôle ' || i);
  end loop;
  begin
    insert into public.items (category_id, external_source, title)
    values ((select min(id) from public.bento_categories), 'user', 'Contrôle 31');
  exception when sqlstate '54000' then
    refus := true;
  end;
  raise notice 'item : la 31e proposition du jour est refusée : %', case when refus then 'ok' else 'KO' end;
end $$;

-- 2. Un signalement direct : rattaché à son auteur, textes bornés.
insert into public.reports (reporter_id, target_kind, target_pseudo, reason)
values (gen_random_uuid(), 'account', repeat('p', 100), repeat('r', 1000));

do $$
declare
  refus boolean := false;
begin
  for i in 1 .. 25 loop
    begin
      insert into public.reports (reporter_id, target_kind, target_pseudo, reason)
      values (null, 'account', 'cible', 'Contrôle ' || i);
    exception when sqlstate '54000' then
      refus := true;
      exit;
    end;
  end loop;
  raise notice 'signalement : au-delà de 20 par jour, refusé : %', case when refus then 'ok' else 'KO' end;
end $$;

-- 3. Une date de publication posée par le client devient l'heure du serveur.
update public.bentos set published_at = '2999-01-01T00:00:00Z' where id = :'bento';

-- 4. La télémétrie seule ne fait pas avancer `updated_at`.
update public.users set last_seen_at = now(), app_version = 'controle' where id = :'u';
reset role;
select 'profil : la télémétrie de lancement ne touche pas updated_at : '
  || case when updated_at is not distinct from :'profil_avant'::timestamptz then 'ok' else 'KO' end
  from public.users where id = :'u';

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', :'u')::text, true) \g /dev/null
update public.users set searchable = not searchable where id = :'u';
reset role;
select 'profil : un vrai changement fait avancer updated_at : '
  || case when updated_at > :'profil_avant'::timestamptz then 'ok' else 'KO' end
  from public.users where id = :'u';

-- ---------- Relecture en postgres ----------
select 'signalement : auteur imposé, motif à 500 et pseudo à 40 caractères : '
  || case when reporter_id = :'u'::uuid and char_length(reason) = 500 and char_length(target_pseudo) = 40
          then 'ok' else 'KO' end
  from public.reports where reporter_id = :'u'::uuid and char_length(reason) = 500
  order by created_at desc limit 1;
select 'bento : publication à l’heure du serveur, pas en 2999 : '
  || case when published_at <= now() + interval '1 minute' then 'ok' else 'KO' end
  from public.bentos where id = :'bento';

-- ---------- Sans session ----------
do $$
declare
  refus boolean := false;
begin
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    insert into public.reports (reporter_id, target_kind, target_pseudo, reason)
    values (null, 'account', 'cible', 'anonyme');
  exception when others then
    refus := true;
  end;
  reset role;
  raise notice 'signalement : sans session, refusé : %', case when refus then 'ok' else 'KO' end;
end $$;

-- ---------- Structure ----------
select 'stockage : le bucket des illustrations n’est plus listable : '
  || case when not exists (select 1 from pg_policies where policyname = 'item_images_public_read') then 'ok' else 'KO' end;
select 'tables : aucun client ne peut les vider : '
  || case when not exists (
       select 1 from pg_class c
       where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
         and (has_table_privilege('anon', c.oid, 'truncate') or has_table_privilege('authenticated', c.oid, 'truncate'))
     ) then 'ok' else 'KO' end;
select 'hook : un compte anonyme se crée : '
  || case when public.hook_before_user_created('{"user": {"is_anonymous": true}}') = '{}'::jsonb then 'ok' else 'KO' end;
select 'hook : un compte par adresse est refusé : '
  || case when public.hook_before_user_created('{"user": {"is_anonymous": false, "email": "x@exemple.test"}}') ? 'error'
           and public.hook_before_user_created('{"user": {}}') ? 'error' then 'ok' else 'KO' end;
select 'hook : seul Auth peut l’appeler : '
  || case when not has_function_privilege('anon', 'public.hook_before_user_created(jsonb)', 'execute')
           and not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'execute')
           and has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'execute')
          then 'ok' else 'KO' end;

rollback;
