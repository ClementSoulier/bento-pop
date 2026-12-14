-- Textes des items saisis par les joueurs du 7 au 13 décembre 2026 (§16 de
-- docs/MON-BENTO-POP-CATALOG.md). Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   22 items mis à la règle du §11 et du §12 : casse, année pour un film ou une
--   série, artiste pour une chanson, rôle pour une personne, pays pour un lieu ;
--   13 alias : titre original, ancienne saisie quand elle diffère au-delà de la casse.
-- Mode d'emploi : A aperçu, B écriture tout ou rien, C contrôle, D retour arrière.

-- ════════════════════════════════════════════════════════════════════════
-- A. Aperçu (lecture seule) : attendu 22 / 22, 0
-- ════════════════════════════════════════════════════════════════════════
with t(id, ancien, titre, sous_titre, annee) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Une journée en enfer', 'Une journée en enfer', '1995', 1995::int),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa', 'Nausicaä de la vallée du vent', '1984', 1984::int),
    ('7befa171-2d2e-4022-85de-a26e0458c02d'::uuid, 'shaolin soccer', 'Shaolin Soccer', '2001', 2001::int),
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'fleabag', 'Fleabag', '2016', 2016::int),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire', 'Les Carnets de l''apothicaire', '2023', 2023::int),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION', 'NonStop', 'PASSION', null::int),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour', 'Hymne à l''amour', 'Édith Piaf', null::int),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good', 'Feel Good Inc.', 'Gorillaz', null::int),
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'clint eastwood', 'Clint Eastwood', 'Gorillaz', null::int),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down', 'Toxicity', 'System of a Down', null::int),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin', 'Demain, c''est loin', 'IAM', null::int),
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'almarita', 'Almarita', 'La Rue Kétanou', null::int),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies', 'Where Is My Mind?', 'Pixies', null::int),
    ('702e510b-615d-46eb-bedd-cde207ec6513'::uuid, 'thodalf', 'Thodalf', null, null::int),
    ('af42e458-e376-419c-ac59-66b5cab544dc'::uuid, 'keremasan', 'Keremasan', null, null::int),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat', 'Jean-Michel Basquiat', 'peintre américain', null::int),
    ('8d93d4d2-9651-448c-8c24-d121c0db618d'::uuid, 'raye', 'Raye', 'chanteuse britannique', null::int),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou', 'La Rue Kétanou', 'groupe de chanson française', null::int),
    ('3a5353d3-8a87-409d-976f-140080db61cf'::uuid, 'Bruno Cathala', 'Bruno Cathala', 'auteur de jeux français', null::int),
    ('dc0e4b0e-a344-42e1-9393-f274f0a9b696'::uuid, 'phoebe bridgers', 'Phoebe Bridgers', 'chanteuse américaine', null::int),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia', 'Murcie', 'Espagne', null::int),
    ('40208320-7d48-4a0b-be77-ad889268680c'::uuid, 'Amiens', 'Amiens', 'France', null::int)
  ),
  a(item_id, alias) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Die Hard with a Vengeance'),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Kusuriya no Hitorigoto'),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION'),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour'),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good'),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down'),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin'),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies'),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat'),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou'),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia')
  )
select 'items au titre d''origine, sans sous-titre ni année' as controle, 22 as attendu,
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
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Une journée en enfer', 'Une journée en enfer', '1995', 1995::int),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa', 'Nausicaä de la vallée du vent', '1984', 1984::int),
    ('7befa171-2d2e-4022-85de-a26e0458c02d'::uuid, 'shaolin soccer', 'Shaolin Soccer', '2001', 2001::int),
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'fleabag', 'Fleabag', '2016', 2016::int),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire', 'Les Carnets de l''apothicaire', '2023', 2023::int),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION', 'NonStop', 'PASSION', null::int),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour', 'Hymne à l''amour', 'Édith Piaf', null::int),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good', 'Feel Good Inc.', 'Gorillaz', null::int),
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'clint eastwood', 'Clint Eastwood', 'Gorillaz', null::int),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down', 'Toxicity', 'System of a Down', null::int),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin', 'Demain, c''est loin', 'IAM', null::int),
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'almarita', 'Almarita', 'La Rue Kétanou', null::int),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies', 'Where Is My Mind?', 'Pixies', null::int),
    ('702e510b-615d-46eb-bedd-cde207ec6513'::uuid, 'thodalf', 'Thodalf', null, null::int),
    ('af42e458-e376-419c-ac59-66b5cab544dc'::uuid, 'keremasan', 'Keremasan', null, null::int),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat', 'Jean-Michel Basquiat', 'peintre américain', null::int),
    ('8d93d4d2-9651-448c-8c24-d121c0db618d'::uuid, 'raye', 'Raye', 'chanteuse britannique', null::int),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou', 'La Rue Kétanou', 'groupe de chanson française', null::int),
    ('3a5353d3-8a87-409d-976f-140080db61cf'::uuid, 'Bruno Cathala', 'Bruno Cathala', 'auteur de jeux français', null::int),
    ('dc0e4b0e-a344-42e1-9393-f274f0a9b696'::uuid, 'phoebe bridgers', 'Phoebe Bridgers', 'chanteuse américaine', null::int),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia', 'Murcie', 'Espagne', null::int),
    ('40208320-7d48-4a0b-be77-ad889268680c'::uuid, 'Amiens', 'Amiens', 'France', null::int)
  )
  update public.items i set title = t.titre, subtitle = t.sous_titre, year = t.annee
    from t where i.id = t.id and i.title = t.ancien and i.subtitle is null and i.year is null;
  get diagnostics v_n = row_count;
  if v_n <> 22 then raise exception 'textes : % sur 22', v_n; end if;

  with a(item_id, alias) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Die Hard with a Vengeance'),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Kusuriya no Hitorigoto'),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION'),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour'),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good'),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down'),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin'),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies'),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat'),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou'),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia')
  )
  insert into public.item_aliases (item_id, alias)
  select a.item_id, a.alias from a
  on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n <> 13 then raise exception 'alias : % sur 13', v_n; end if;
  raise notice 'textes : 22, alias : 13';
end
$textes$;

-- ════════════════════════════════════════════════════════════════════════
-- C. Contrôle (lecture seule) : 22, 13
-- ════════════════════════════════════════════════════════════════════════
with t(id, ancien, titre, sous_titre, annee) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Une journée en enfer', 'Une journée en enfer', '1995', 1995::int),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa', 'Nausicaä de la vallée du vent', '1984', 1984::int),
    ('7befa171-2d2e-4022-85de-a26e0458c02d'::uuid, 'shaolin soccer', 'Shaolin Soccer', '2001', 2001::int),
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'fleabag', 'Fleabag', '2016', 2016::int),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire', 'Les Carnets de l''apothicaire', '2023', 2023::int),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION', 'NonStop', 'PASSION', null::int),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour', 'Hymne à l''amour', 'Édith Piaf', null::int),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good', 'Feel Good Inc.', 'Gorillaz', null::int),
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'clint eastwood', 'Clint Eastwood', 'Gorillaz', null::int),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down', 'Toxicity', 'System of a Down', null::int),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin', 'Demain, c''est loin', 'IAM', null::int),
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'almarita', 'Almarita', 'La Rue Kétanou', null::int),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies', 'Where Is My Mind?', 'Pixies', null::int),
    ('702e510b-615d-46eb-bedd-cde207ec6513'::uuid, 'thodalf', 'Thodalf', null, null::int),
    ('af42e458-e376-419c-ac59-66b5cab544dc'::uuid, 'keremasan', 'Keremasan', null, null::int),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat', 'Jean-Michel Basquiat', 'peintre américain', null::int),
    ('8d93d4d2-9651-448c-8c24-d121c0db618d'::uuid, 'raye', 'Raye', 'chanteuse britannique', null::int),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou', 'La Rue Kétanou', 'groupe de chanson française', null::int),
    ('3a5353d3-8a87-409d-976f-140080db61cf'::uuid, 'Bruno Cathala', 'Bruno Cathala', 'auteur de jeux français', null::int),
    ('dc0e4b0e-a344-42e1-9393-f274f0a9b696'::uuid, 'phoebe bridgers', 'Phoebe Bridgers', 'chanteuse américaine', null::int),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia', 'Murcie', 'Espagne', null::int),
    ('40208320-7d48-4a0b-be77-ad889268680c'::uuid, 'Amiens', 'Amiens', 'France', null::int)
  ),
  a(item_id, alias) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Die Hard with a Vengeance'),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Kusuriya no Hitorigoto'),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION'),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour'),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good'),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down'),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin'),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies'),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat'),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou'),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia')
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
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Une journée en enfer', 'Une journée en enfer', '1995', 1995::int),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa', 'Nausicaä de la vallée du vent', '1984', 1984::int),
    ('7befa171-2d2e-4022-85de-a26e0458c02d'::uuid, 'shaolin soccer', 'Shaolin Soccer', '2001', 2001::int),
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'fleabag', 'Fleabag', '2016', 2016::int),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire', 'Les Carnets de l''apothicaire', '2023', 2023::int),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION', 'NonStop', 'PASSION', null::int),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour', 'Hymne à l''amour', 'Édith Piaf', null::int),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good', 'Feel Good Inc.', 'Gorillaz', null::int),
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'clint eastwood', 'Clint Eastwood', 'Gorillaz', null::int),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down', 'Toxicity', 'System of a Down', null::int),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin', 'Demain, c''est loin', 'IAM', null::int),
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'almarita', 'Almarita', 'La Rue Kétanou', null::int),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies', 'Where Is My Mind?', 'Pixies', null::int),
    ('702e510b-615d-46eb-bedd-cde207ec6513'::uuid, 'thodalf', 'Thodalf', null, null::int),
    ('af42e458-e376-419c-ac59-66b5cab544dc'::uuid, 'keremasan', 'Keremasan', null, null::int),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat', 'Jean-Michel Basquiat', 'peintre américain', null::int),
    ('8d93d4d2-9651-448c-8c24-d121c0db618d'::uuid, 'raye', 'Raye', 'chanteuse britannique', null::int),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou', 'La Rue Kétanou', 'groupe de chanson française', null::int),
    ('3a5353d3-8a87-409d-976f-140080db61cf'::uuid, 'Bruno Cathala', 'Bruno Cathala', 'auteur de jeux français', null::int),
    ('dc0e4b0e-a344-42e1-9393-f274f0a9b696'::uuid, 'phoebe bridgers', 'Phoebe Bridgers', 'chanteuse américaine', null::int),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia', 'Murcie', 'Espagne', null::int),
    ('40208320-7d48-4a0b-be77-ad889268680c'::uuid, 'Amiens', 'Amiens', 'France', null::int)
  )
  update public.items i set title = t.ancien, subtitle = null, year = null
    from t where i.id = t.id and i.title = t.titre
      and i.subtitle is not distinct from t.sous_titre and i.year is not distinct from t.annee;
  get diagnostics v_n = row_count;

  with a(item_id, alias) as (values
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'Die Hard with a Vengeance'),
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'Nausicaa'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Les carnets de l’apothicaire'),
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'Kusuriya no Hitorigoto'),
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'NonStop - PASSION'),
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'l’hymne a lamour'),
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'feel good'),
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'Toxicity System of a down'),
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'demain c’est loin'),
    ('4596532f-4bf8-416c-9c56-62a59f5564a6'::uuid, 'Where is my mind des pixies'),
    ('630e019d-a8fd-4fa1-b9c3-6b384e9476c9'::uuid, 'jean michel basquiat'),
    ('dde1a78f-765c-4c3f-b538-8f49a0beca9f'::uuid, 'la rue ketanou'),
    ('9ad8b31e-0634-449b-badc-83bbaad6210f'::uuid, 'murcia')
  )
  delete from public.item_aliases x using a where x.item_id = a.item_id and x.alias = a.alias;
  get diagnostics v_m = row_count;
  raise notice 'textes rendus : %, alias retirés : %', v_n, v_m;
end
$annuler$;
