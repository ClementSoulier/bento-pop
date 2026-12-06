-- Textes des items saisis par les joueurs du 4 au 6 décembre 2026 (§15 de
-- docs/MON-BENTO-POP-CATALOG.md). Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   16 items mis à la règle du §11 et du §12 : casse, année pour un film ou une
--   série, artiste pour une chanson, rôle pour une personne, studio pour un jeu ;
--   7 alias : titre original, ancienne saisie quand elle diffère au-delà de la casse.
-- Mode d'emploi : A aperçu, B écriture tout ou rien, C contrôle, D retour arrière.

-- ════════════════════════════════════════════════════════════════════════
-- A. Aperçu (lecture seule) : attendu 16 / 16, 0
-- ════════════════════════════════════════════════════════════════════════
with t(id, ancien, titre, sous_titre, annee) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'Comme des bêtes', 'Comme des bêtes', '2016', 2016::int),
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'Tout ce qui brille', 'Tout ce qui brille', '2010', 2010::int),
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'Les Enfants de Timpelbach', 'Les Enfants de Timpelbach', '2008', 2008::int),
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'Ted Lasso', 'Ted Lasso', '2020', 2020::int),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'mentalist', 'Mentalist', '2008', 2008::int),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)', 'Love me forever!', 'Ado', null::int),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift', 'The Man', 'Taylor Swift', null::int),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift', 'Cornelia Street', 'Taylor Swift', null::int),
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'the zephyr song', 'The Zephyr Song', 'Red Hot Chili Peppers', null::int),
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'Ado', 'Ado', 'chanteuse japonaise', null::int),
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'alan moore', 'Alan Moore', 'scénariste britannique', null::int),
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'Bob lennon', 'Bob Lennon', 'vidéaste français', null::int),
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'diablox9', 'Diablox9', 'vidéaste', null::int),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel', 'Marché de Noël', null, null::int),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role', 'Table de jeu de rôle', null, null::int),
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'Two Point Hospital', 'Two Point Hospital', 'Two Point Studios', null::int)
  ),
  a(item_id, alias) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'The Secret Life of Pets'),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'The Mentalist'),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)'),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift'),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift'),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel'),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role')
  )
select 'items au titre d''origine, sans sous-titre ni année' as controle, 16 as attendu,
       (select count(*) from t join public.items i on i.id = t.id
         where i.title = t.ancien and i.subtitle is null and i.year is null) as trouve
union all
select 'alias déjà présents (attendu 0)', 0,
       (select count(*) from a join public.item_aliases x
         on x.item_id = a.item_id and lower(x.alias) = lower(a.alias));

-- ════════════════════════════════════════════════════════════════════════
-- B. Écriture (tout ou rien)
-- ════════════════════════════════════════════════════════════════════════
do $textes$
declare v_n int;
begin
  with t(id, ancien, titre, sous_titre, annee) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'Comme des bêtes', 'Comme des bêtes', '2016', 2016::int),
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'Tout ce qui brille', 'Tout ce qui brille', '2010', 2010::int),
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'Les Enfants de Timpelbach', 'Les Enfants de Timpelbach', '2008', 2008::int),
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'Ted Lasso', 'Ted Lasso', '2020', 2020::int),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'mentalist', 'Mentalist', '2008', 2008::int),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)', 'Love me forever!', 'Ado', null::int),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift', 'The Man', 'Taylor Swift', null::int),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift', 'Cornelia Street', 'Taylor Swift', null::int),
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'the zephyr song', 'The Zephyr Song', 'Red Hot Chili Peppers', null::int),
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'Ado', 'Ado', 'chanteuse japonaise', null::int),
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'alan moore', 'Alan Moore', 'scénariste britannique', null::int),
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'Bob lennon', 'Bob Lennon', 'vidéaste français', null::int),
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'diablox9', 'Diablox9', 'vidéaste', null::int),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel', 'Marché de Noël', null, null::int),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role', 'Table de jeu de rôle', null, null::int),
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'Two Point Hospital', 'Two Point Hospital', 'Two Point Studios', null::int)
  )
  update public.items i set title = t.titre, subtitle = t.sous_titre, year = t.annee
    from t where i.id = t.id and i.title = t.ancien and i.subtitle is null and i.year is null;
  get diagnostics v_n = row_count;
  if v_n <> 16 then raise exception 'textes : % sur 16', v_n; end if;

  with a(item_id, alias) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'The Secret Life of Pets'),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'The Mentalist'),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)'),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift'),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift'),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel'),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role')
  )
  insert into public.item_aliases (item_id, alias)
  select a.item_id, a.alias from a
  on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n <> 7 then raise exception 'alias : % sur 7', v_n; end if;
  raise notice 'textes : 16, alias : 7';
end
$textes$;

-- ════════════════════════════════════════════════════════════════════════
-- C. Contrôle (lecture seule) : 16, 7
-- ════════════════════════════════════════════════════════════════════════
with t(id, ancien, titre, sous_titre, annee) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'Comme des bêtes', 'Comme des bêtes', '2016', 2016::int),
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'Tout ce qui brille', 'Tout ce qui brille', '2010', 2010::int),
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'Les Enfants de Timpelbach', 'Les Enfants de Timpelbach', '2008', 2008::int),
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'Ted Lasso', 'Ted Lasso', '2020', 2020::int),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'mentalist', 'Mentalist', '2008', 2008::int),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)', 'Love me forever!', 'Ado', null::int),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift', 'The Man', 'Taylor Swift', null::int),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift', 'Cornelia Street', 'Taylor Swift', null::int),
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'the zephyr song', 'The Zephyr Song', 'Red Hot Chili Peppers', null::int),
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'Ado', 'Ado', 'chanteuse japonaise', null::int),
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'alan moore', 'Alan Moore', 'scénariste britannique', null::int),
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'Bob lennon', 'Bob Lennon', 'vidéaste français', null::int),
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'diablox9', 'Diablox9', 'vidéaste', null::int),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel', 'Marché de Noël', null, null::int),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role', 'Table de jeu de rôle', null, null::int),
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'Two Point Hospital', 'Two Point Hospital', 'Two Point Studios', null::int)
  ),
  a(item_id, alias) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'The Secret Life of Pets'),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'The Mentalist'),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)'),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift'),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift'),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel'),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role')
  )
select 'items aux textes corrigés' as controle,
       (select count(*) from t join public.items i on i.id = t.id
         where i.title = t.titre and i.subtitle is not distinct from t.sous_titre
           and i.year is not distinct from t.annee) as nombre
union all
select 'alias posés',
       (select count(*) from a join public.item_aliases x
         on x.item_id = a.item_id and x.alias = a.alias);

-- ════════════════════════════════════════════════════════════════════════
-- D. Retour arrière
-- ════════════════════════════════════════════════════════════════════════
do $annuler$
declare v_n int; v_m int;
begin
  with t(id, ancien, titre, sous_titre, annee) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'Comme des bêtes', 'Comme des bêtes', '2016', 2016::int),
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'Tout ce qui brille', 'Tout ce qui brille', '2010', 2010::int),
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'Les Enfants de Timpelbach', 'Les Enfants de Timpelbach', '2008', 2008::int),
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'Ted Lasso', 'Ted Lasso', '2020', 2020::int),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'mentalist', 'Mentalist', '2008', 2008::int),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)', 'Love me forever!', 'Ado', null::int),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift', 'The Man', 'Taylor Swift', null::int),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift', 'Cornelia Street', 'Taylor Swift', null::int),
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'the zephyr song', 'The Zephyr Song', 'Red Hot Chili Peppers', null::int),
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'Ado', 'Ado', 'chanteuse japonaise', null::int),
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'alan moore', 'Alan Moore', 'scénariste britannique', null::int),
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'Bob lennon', 'Bob Lennon', 'vidéaste français', null::int),
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'diablox9', 'Diablox9', 'vidéaste', null::int),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel', 'Marché de Noël', null, null::int),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role', 'Table de jeu de rôle', null, null::int),
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'Two Point Hospital', 'Two Point Hospital', 'Two Point Studios', null::int)
  )
  update public.items i set title = t.ancien, subtitle = null, year = null
    from t where i.id = t.id and i.title = t.titre
      and i.subtitle is not distinct from t.sous_titre and i.year is not distinct from t.annee;
  get diagnostics v_n = row_count;

  with a(item_id, alias) as (values
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'The Secret Life of Pets'),
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'The Mentalist'),
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'Love me Forever (Ado)'),
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'The Man Taylor Swift'),
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'Cornelia Street Taylor Swift'),
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'Marché de noel'),
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'table de jeu de role')
  )
  delete from public.item_aliases x using a where x.item_id = a.item_id and x.alias = a.alias;
  get diagnostics v_m = row_count;
  raise notice 'textes rendus : %, alias retirés : %', v_n, v_m;
end
$annuler$;
