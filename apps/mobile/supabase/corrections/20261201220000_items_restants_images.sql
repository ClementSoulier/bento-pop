-- Items validés restés sans image (1er décembre 2026, suite du §13 de
-- docs/MON-BENTO-POP-CATALOG.md). Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   10 photos Commons en suggestion, copiées dans le bucket par /catalogue/illustrations ;
--   3 images servies par leur fournisseur (Cover Art Archive, rockstargames.com).
do $restants$
declare v_n int;
begin
  with d(id, url, credit) as (values
    ('0f0e75ba-57a6-4875-a207-a2fe0ebf6128'::uuid, 'https://coverartarchive.org/release/6e968741-6f43-491f-bf71-2f0d00ecc69b/front-500', 'Pochette : Cover Art Archive'),
    ('149aa030-73e1-4426-9549-a8dc63855502'::uuid, 'https://coverartarchive.org/release/9ed6da11-140b-4212-b02a-515f2c0c2636/front-500', 'Pochette : Cover Art Archive'),
    ('b9b59796-4e37-45d3-8274-e52f12e4d1a1'::uuid, 'https://www.rockstargames.com/VI/_next/static/media/meta.0t8ty~nlmxq2s.jpg?ibq8LvYPOTFfFz2InOvCR', 'Image : site officiel (www.rockstargames.com)')
  )
  update public.items i set image_url = d.url, image_credit = d.credit
    from d where i.id = d.id and i.status = 'validated' and i.image_url is null;
  get diagnostics v_n = row_count;
  if v_n <> 3 then raise exception 'images directes : % sur 3', v_n; end if;

  with s(item_id, source_url, attribution, license_code, page_url) as (values
    ('2e2be938-ab10-41a4-a118-26c712936d0d'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Voltaire_-_Candide_-_Delignon_-_Moreau.jpg/960px-Voltaire_-_Candide_-_Delignon_-_Moreau.jpg', 'Photo : Jean-Louis Delignon / After Jean-Michel Moreau (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Voltaire_-_Candide_-_Delignon_-_Moreau.jpg'),
    ('f386f96b-9518-4566-85e6-9d72f21e488a'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Albert_de_Morcerf.jpg/960px-Albert_de_Morcerf.jpg', 'Photo : «Masson» d''après Paul Gavarni (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Albert_de_Morcerf.jpg'),
    ('d50b5cfa-953b-4a1e-9cae-43efef5453c7'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Cosette-sweeping-les-miserables-emile-bayard-1862.jpg/960px-Cosette-sweeping-les-miserables-emile-bayard-1862.jpg', 'Photo : Émile Bayard (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Cosette-sweeping-les-miserables-emile-bayard-1862.jpg'),
    ('522ce929-40d6-45e1-a9cd-76e3ce6038f4'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Les_Trois_Mousquetaires%2C_Leloir_-_Porthos_and_Aramis_arguing_on_the_stairs%E2%81%A0.jpg', 'Photo : Maurice Leloir (1853–1940)⁠ (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Les_Trois_Mousquetaires%2C_Leloir_-_Porthos_and_Aramis_arguing_on_the_stairs%E2%81%A0.jpg'),
    ('c2a6f5d5-2763-4f35-a66b-69e079d5a32b'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/94/Panorama_of_Rovaniemi%27s_central_square.jpg/960px-Panorama_of_Rovaniemi%27s_central_square.jpg', 'Photo : WanderingTrad (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Panorama_of_Rovaniemi''s_central_square.jpg'),
    ('1f5bf63a-7f00-42eb-8b6a-a9f099c4ca28'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/Panini_broodje_2.jpg/960px-Panini_broodje_2.jpg', 'Photo : Jari Asselman (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Panini_broodje_2.jpg'),
    ('31938de2-a163-4931-ae1a-25d8f90f323f'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Geocaching_Container_-_Regular.jpg/960px-Geocaching_Container_-_Regular.jpg', 'Photo : cachemania (CC BY-SA 2.0), via Wikimedia Commons', 'cc-by-sa-2.0', 'https://commons.wikimedia.org/wiki/File:Geocaching_Container_-_Regular.jpg'),
    ('c0a44217-09dc-4c05-acbc-eb1cbff635a8'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Attractive_man_lifting_dumbbell_weight_for_exercise_in_fitness_gym.jpg/960px-Attractive_man_lifting_dumbbell_weight_for_exercise_in_fitness_gym.jpg', 'Photo : Nenad Stojkovic (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Attractive_man_lifting_dumbbell_weight_for_exercise_in_fitness_gym.jpg'),
    ('9fcb2bff-0103-4a3a-a76f-6beb822d53c5'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Hiking_trail_at_N%C3%A1mafjall_Mountain%2C_Iceland%2C_20240716_1140_1373.jpg/960px-Hiking_trail_at_N%C3%A1mafjall_Mountain%2C_Iceland%2C_20240716_1140_1373.jpg', 'Photo : Jakub Hałun (CC BY 4.0), via Wikimedia Commons', 'cc-by-4.0', 'https://commons.wikimedia.org/wiki/File:Hiking_trail_at_N%C3%A1mafjall_Mountain%2C_Iceland%2C_20240716_1140_1373.jpg'),
    ('714a2b5c-292b-4cbd-b14a-4f1f0b4493ed'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/61/Samsung_old_logo_before_year_2015.svg/960px-Samsung_old_logo_before_year_2015.svg.png', 'Photo : Samsung (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Samsung_old_logo_before_year_2015.svg')
  )
  insert into public.item_image_suggestions (item_id, source_url, thumbnail_url, attribution, license_code, wikipedia_page_url)
  select s.item_id, s.source_url, s.source_url, s.attribution, s.license_code, s.page_url
    from s join public.items i on i.id = s.item_id and i.status = 'validated' and i.image_url is null
  on conflict (item_id, source_url) do nothing;
  get diagnostics v_n = row_count;
  if v_n <> 10 then raise exception 'suggestions : % sur 10', v_n; end if;
end
$restants$;
