-- Illustration des items validés restés sans image (6 décembre 2026, §15 de
-- docs/MON-BENTO-POP-CATALOG.md). Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   81 items validés sans image au relevé du 6 décembre ;
--   52 images servies par leur fournisseur : 37 couvertures Open Library, 5 affiches TMDb,
--      7 pochettes et 1 photo d'artiste Deezer, 2 jaquettes Steam ;
--   12 photos Commons en suggestion, copiées dans le bucket par /catalogue/illustrations ;
--   17 items restent sans image, faute d'image sûre (liste au §15).
-- Mode d'emploi : A aperçu, B écriture tout ou rien, C contrôle, D retour arrière.
-- Une requête par exécution : l'éditeur SQL n'affiche que le dernier résultat.

-- ════════════════════════════════════════════════════════════════════════
-- A. Aperçu (lecture seule) : attendu 52 / 52, 12 / 12, 0
-- ════════════════════════════════════════════════════════════════════════
with d(id, url, credit) as (values
    ('82629117-7005-4ce9-b4fc-ea96404562a8'::uuid, 'https://covers.openlibrary.org/b/id/2137625-L.jpg', 'Couverture : Open Library'), -- À la croisée des mondes
    ('d825e902-dd62-4cef-abd7-833f284d98a1'::uuid, 'https://covers.openlibrary.org/b/id/14656082-L.jpg', 'Couverture : Open Library'), -- La Ligne verte
    ('73453677-94dc-4478-99e7-69821ef48aa0'::uuid, 'https://covers.openlibrary.org/b/id/844977-L.jpg', 'Couverture : Open Library'), -- Invincible
    ('471118d5-9343-47d0-9435-4b59ebfe7008'::uuid, 'https://covers.openlibrary.org/b/id/10692670-L.jpg', 'Couverture : Open Library'), -- Solo Leveling
    ('9fedc259-0a3f-4c55-b629-268da83823e8'::uuid, 'https://covers.openlibrary.org/b/id/987377-L.jpg', 'Couverture : Open Library'), -- Thorgal
    ('014dddea-a31b-40bf-82cd-8b9904ef0b9d'::uuid, 'https://covers.openlibrary.org/b/id/10779429-L.jpg', 'Couverture : Open Library'), -- Millénium
    ('b20a297b-b624-45e0-b969-d0b532c05d6a'::uuid, 'https://covers.openlibrary.org/b/id/10641294-L.jpg', 'Couverture : Open Library'), -- Le Seigneur des anneaux
    ('60243b31-399f-43ee-ad4b-ca4035918036'::uuid, 'https://covers.openlibrary.org/b/id/2183410-L.jpg', 'Couverture : Open Library'), -- Blake et Mortimer
    ('b56ee0e3-be1b-4e68-9c0f-7d0e4b0188b1'::uuid, 'https://covers.openlibrary.org/b/id/15221139-L.jpg', 'Couverture : Open Library'), -- Demon Slayer
    ('f55bda9d-ab3d-481a-95e0-5131475da1b5'::uuid, 'https://covers.openlibrary.org/b/id/15287498-L.jpg', 'Couverture : Open Library'), -- Mortelle Adèle
    ('06b2ab05-a1f7-47bf-9752-95797f1ac443'::uuid, 'https://covers.openlibrary.org/b/id/12450748-L.jpg', 'Couverture : Open Library'), -- Fullmetal Alchemist
    ('f7de416b-1236-4041-80ad-33bf9ee9c016'::uuid, 'https://covers.openlibrary.org/b/id/11567631-L.jpg', 'Couverture : Open Library'), -- Les Apparences
    ('e8b0f6a2-0675-4edf-9f5b-c0ddefe6737f'::uuid, 'https://covers.openlibrary.org/b/id/13194710-L.jpg', 'Couverture : Open Library'), -- Le Problème à trois corps
    ('ed373ec4-b14f-4513-a139-d5d9ca5419df'::uuid, 'https://covers.openlibrary.org/b/id/987940-L.jpg', 'Couverture : Open Library'), -- Nana
    ('0e28fe44-afdf-4bd9-8717-5b8abfc0f70b'::uuid, 'https://covers.openlibrary.org/b/id/13219706-L.jpg', 'Couverture : Open Library'), -- Le Hobbit
    ('c3b00ab1-d49a-4290-8690-2fa80bc2ad8e'::uuid, 'https://covers.openlibrary.org/b/id/13114859-L.jpg', 'Couverture : Open Library'), -- La Servante écarlate
    ('ada3fb17-39b4-42b2-99b5-6cfa26743dab'::uuid, 'https://covers.openlibrary.org/b/id/991886-L.jpg', 'Couverture : Open Library'), -- XIII
    ('95a29bba-fa79-437c-b40a-e56419d0a7fd'::uuid, 'https://covers.openlibrary.org/b/id/14576938-L.jpg', 'Couverture : Open Library'), -- Nos étoiles contraires
    ('991e9c8e-0f81-4534-8163-3c4a4437dd1c'::uuid, 'https://covers.openlibrary.org/b/id/11528602-L.jpg', 'Couverture : Open Library'), -- Watchmen
    ('200d82ec-f8c3-445d-844f-d5f8ce294443'::uuid, 'https://covers.openlibrary.org/b/id/10612193-L.jpg', 'Couverture : Open Library'), -- Le Silence des agneaux
    ('9e5ff67f-cb34-48c6-9d68-148589dd5b12'::uuid, 'https://covers.openlibrary.org/b/id/10867646-L.jpg', 'Couverture : Open Library'), -- Les Vieux Fourneaux
    ('140f9373-5563-4dc5-b163-76b46f05f0a2'::uuid, 'https://covers.openlibrary.org/b/id/981913-L.jpg', 'Couverture : Open Library'), -- Shining
    ('1f3cb497-e8c7-4735-bd00-ee331922fa08'::uuid, 'https://covers.openlibrary.org/b/id/11299227-L.jpg', 'Couverture : Open Library'), -- L'Amie prodigieuse
    ('86bad133-2512-4f5a-a097-84ed77245a86'::uuid, 'https://covers.openlibrary.org/b/id/13107192-L.jpg', 'Couverture : Open Library'), -- Harry Potter à l'école des sorciers
    ('8ca4d198-edbc-480f-85f8-6000b3053a23'::uuid, 'https://covers.openlibrary.org/b/id/8380541-L.jpg', 'Couverture : Open Library'), -- L'Attaque des Titans
    ('97169ca5-bd63-49bf-bb10-9135ae7f07d0'::uuid, 'https://covers.openlibrary.org/b/id/12372155-L.jpg', 'Couverture : Open Library'), -- Kafka sur le rivage
    ('beb5e8ad-c46f-4e22-90db-8c8a0bc1a625'::uuid, 'https://covers.openlibrary.org/b/id/973280-L.jpg', 'Couverture : Open Library'), -- Astérix
    ('9d6fabbf-f26f-4616-8cc1-b84323c3ff9e'::uuid, 'https://covers.openlibrary.org/b/id/15241066-L.jpg', 'Couverture : Open Library'), -- Frieren
    ('a6077cad-f9fb-4b71-bd4f-76beaa9fb1aa'::uuid, 'https://covers.openlibrary.org/b/id/15249113-L.jpg', 'Couverture : Open Library'), -- V pour Vendetta
    ('331dc7c8-cf35-4ec6-a569-bf55d1692979'::uuid, 'https://covers.openlibrary.org/b/id/15260568-L.jpg', 'Couverture : Open Library'), -- One Piece
    ('d510c068-2596-4323-a701-e7d7c559eef2'::uuid, 'https://covers.openlibrary.org/b/id/991941-L.jpg', 'Couverture : Open Library'), -- Hunter × Hunter
    ('ff767d07-3e42-43e9-be57-4173e1988d41'::uuid, 'https://covers.openlibrary.org/b/id/13739319-L.jpg', 'Couverture : Open Library'), -- JoJo's Bizarre Adventure
    ('a10d2ceb-ad04-42a4-a1fa-559482052503'::uuid, 'https://covers.openlibrary.org/b/id/15062434-L.jpg', 'Couverture : Open Library'), -- Le Guide du voyageur galactique
    ('0f401eda-cab4-4b13-a336-02439de7d37f'::uuid, 'https://covers.openlibrary.org/b/id/987130-L.jpg', 'Couverture : Open Library'), -- Largo Winch
    ('60845f0f-828d-4427-a8c9-f938bffe1d31'::uuid, 'https://covers.openlibrary.org/b/id/14576705-L.jpg', 'Couverture : Open Library'), -- Des souris et des hommes
    ('3223efbb-7e9c-4b2b-b975-c51de9e07727'::uuid, 'https://covers.openlibrary.org/b/id/12447519-L.jpg', 'Couverture : Open Library'), -- Berserk
    ('f88f24ba-4362-4e3a-af6a-4e01e017229f'::uuid, 'https://covers.openlibrary.org/b/id/15269190-L.jpg', 'Couverture : Open Library'), -- Cinquante nuances de Grey
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'https://image.tmdb.org/t/p/w500/cn7mFB0sCeQJO8MAyl15yFp0rpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Comme des bêtes
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'https://image.tmdb.org/t/p/w500/fzhdn6roB62p7AwkbisWxtysZSH.jpg', 'Affiche : The Movie Database (TMDb)'), -- Tout ce qui brille
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'https://image.tmdb.org/t/p/w500/berKaNhug7HHl5RHVeI2ksfwKOX.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Enfants de Timpelbach
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'https://image.tmdb.org/t/p/w500/uRHsiw1wLxPHFXkkv4Ix1s0O6f4.jpg', 'Affiche : The Movie Database (TMDb)'), -- Ted Lasso
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'https://image.tmdb.org/t/p/w500/dGRoQRWjGac97wqp6WuLnRsZDpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- mentalist
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'https://cdn-images.dzcdn.net/images/cover/21268dbc5bac4bc302201dd5e9cc5e2d/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Love me Forever (Ado)
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- The Man Taylor Swift
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Cornelia Street Taylor Swift
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'https://cdn-images.dzcdn.net/images/cover/49b073f55550d41055e02c493f9a7d39/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- the zephyr song
    ('485e7552-70df-4847-8551-ee5dc87338bc'::uuid, 'https://cdn-images.dzcdn.net/images/cover/d65b86256d78c37fd1572511c600862b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Snake Eater
    ('4da54c67-0ee9-4d34-bc3a-e47fb5b7cf17'::uuid, 'https://cdn-images.dzcdn.net/images/cover/c3c7f3ad31158cafa01e56272c111d50/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Wolven Storm
    ('6932792e-4afe-4ff3-a806-c21981baf915'::uuid, 'https://cdn-images.dzcdn.net/images/cover/53ca8b063c15c90a11562f5646a89608/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Rules of Nature
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'https://cdn-images.dzcdn.net/images/artist/858e14d0f8ee062253851aaf3b31daef/1000x1000-000000-80-0-0.jpg', 'Photo : Deezer'), -- Ado
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/535930/library_600x900.jpg', 'Jaquette : Steam'), -- Two Point Hospital
    ('9b325d15-a84f-4115-a047-85cb9c54e01c'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3454980/2d6a1358d97213c46e04a96063a5ec84c5590e6f/library_600x900.jpg', 'Jaquette : Steam') -- Mortal Kombat
  ),
  s(item_id, source_url, attribution, license_code, page_url) as (values
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Alan_Moore_%282%29.jpg/960px-Alan_Moore_%282%29.jpg', 'Photo : Fimb (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Alan_Moore_(2).jpg'), -- alan moore
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/2018-06_Bob_Lennon_11_%28cropped%29.jpg/960px-2018-06_Bob_Lennon_11_%28cropped%29.jpg', 'Photo : Antoine Lamielle (CC BY 4.0), via Wikimedia Commons', 'cc-by-4.0', 'https://commons.wikimedia.org/wiki/File:2018-06_Bob_Lennon_11_(cropped).jpg'), -- Bob lennon
    ('2a8d465b-e8fb-46b9-aa4a-107483baae46'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Edgar-Yves_au_Quai54_2025_%281%29.jpg/960px-Edgar-Yves_au_Quai54_2025_%281%29.jpg', 'Photo : Like tears in rain (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Edgar-Yves_au_Quai54_2025_(1).jpg'), -- Edgar-Yves
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/6/6b/DiabloX9_%28cropped%29.png', 'Photo : Zack Nani (CC BY 3.0), via Wikimedia Commons', 'cc-by-3.0', 'https://commons.wikimedia.org/wiki/File:DiabloX9_(cropped).png'), -- diablox9
    ('f8e020db-d376-4350-8374-5bdf8a569d84'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Disneyland_Park_05%2C_Paris_22_August_2013.jpg/960px-Disneyland_Park_05%2C_Paris_22_August_2013.jpg', 'Photo : flightlog (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Disneyland_Park_05,_Paris_22_August_2013.jpg'), -- Disneyland Paris
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Strasbourg_Christmas_Market_2017.jpg/960px-Strasbourg_Christmas_Market_2017.jpg', 'Photo : Romynine (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Strasbourg_Christmas_Market_2017.jpg'), -- Marché de noel
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Role_playing_gamers.jpg/960px-Role_playing_gamers.jpg', 'Photo : Diacritica (CC BY-SA 3.0), via Wikimedia Commons', 'cc-by-sa-3.0', 'https://commons.wikimedia.org/wiki/File:Role_playing_gamers.jpg'), -- table de jeu de role
    ('46187aca-3c84-4b80-8a9d-83f155e52760'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Leftie_crochet.jpg/960px-Leftie_crochet.jpg', 'Photo : Kravk (CC0), via Wikimedia Commons', 'cc0', 'https://commons.wikimedia.org/wiki/File:Leftie_crochet.jpg'), -- Crochet
    ('014cf7bb-a6a7-41cc-94af-4e48a9bb88bd'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Figuras_de_accion_varias.jpg/960px-Figuras_de_accion_varias.jpg', 'Photo : Fernando Martello (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Figuras_de_accion_varias.jpg'), -- Collection de figurines
    ('99b7fce5-202e-405a-90cb-e5fdf5cab040'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg/960px-Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg', 'Photo : Shixart1985 (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg'), -- Marathon de films
    ('f679315c-d5a7-446c-b8e7-ea108d3df8d9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Buzz_Buzzer.jpg/960px-Buzz_Buzzer.jpg', 'Photo : X201 (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Buzz_Buzzer.jpg'), -- Blind test
    ('425a658a-393f-442f-acbe-c8da3704db64'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Choc-Chip-Cookie.jpg/960px-Choc-Chip-Cookie.jpg', 'Photo : Evan-Amos (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Choc-Chip-Cookie.jpg') -- Cookie
  )
select 'images directes sur des items validés sans image' as controle, 52 as attendu,
       (select count(*) from d join public.items i on i.id = d.id
         where i.status = 'validated' and i.image_url is null) as trouve
union all
select 'suggestions Commons sur des items validés sans image', 12,
       (select count(*) from s join public.items i on i.id = s.item_id
         where i.status = 'validated' and i.image_url is null)
union all
select 'suggestions déjà présentes (attendu 0)', 0,
       (select count(*) from s join public.item_image_suggestions x
         on x.item_id = s.item_id and x.source_url = s.source_url);

-- ════════════════════════════════════════════════════════════════════════
-- B. Écriture (tout ou rien)
-- ════════════════════════════════════════════════════════════════════════
do $illustration$
declare v_n int;
begin
  with d(id, url, credit) as (values
    ('82629117-7005-4ce9-b4fc-ea96404562a8'::uuid, 'https://covers.openlibrary.org/b/id/2137625-L.jpg', 'Couverture : Open Library'), -- À la croisée des mondes
    ('d825e902-dd62-4cef-abd7-833f284d98a1'::uuid, 'https://covers.openlibrary.org/b/id/14656082-L.jpg', 'Couverture : Open Library'), -- La Ligne verte
    ('73453677-94dc-4478-99e7-69821ef48aa0'::uuid, 'https://covers.openlibrary.org/b/id/844977-L.jpg', 'Couverture : Open Library'), -- Invincible
    ('471118d5-9343-47d0-9435-4b59ebfe7008'::uuid, 'https://covers.openlibrary.org/b/id/10692670-L.jpg', 'Couverture : Open Library'), -- Solo Leveling
    ('9fedc259-0a3f-4c55-b629-268da83823e8'::uuid, 'https://covers.openlibrary.org/b/id/987377-L.jpg', 'Couverture : Open Library'), -- Thorgal
    ('014dddea-a31b-40bf-82cd-8b9904ef0b9d'::uuid, 'https://covers.openlibrary.org/b/id/10779429-L.jpg', 'Couverture : Open Library'), -- Millénium
    ('b20a297b-b624-45e0-b969-d0b532c05d6a'::uuid, 'https://covers.openlibrary.org/b/id/10641294-L.jpg', 'Couverture : Open Library'), -- Le Seigneur des anneaux
    ('60243b31-399f-43ee-ad4b-ca4035918036'::uuid, 'https://covers.openlibrary.org/b/id/2183410-L.jpg', 'Couverture : Open Library'), -- Blake et Mortimer
    ('b56ee0e3-be1b-4e68-9c0f-7d0e4b0188b1'::uuid, 'https://covers.openlibrary.org/b/id/15221139-L.jpg', 'Couverture : Open Library'), -- Demon Slayer
    ('f55bda9d-ab3d-481a-95e0-5131475da1b5'::uuid, 'https://covers.openlibrary.org/b/id/15287498-L.jpg', 'Couverture : Open Library'), -- Mortelle Adèle
    ('06b2ab05-a1f7-47bf-9752-95797f1ac443'::uuid, 'https://covers.openlibrary.org/b/id/12450748-L.jpg', 'Couverture : Open Library'), -- Fullmetal Alchemist
    ('f7de416b-1236-4041-80ad-33bf9ee9c016'::uuid, 'https://covers.openlibrary.org/b/id/11567631-L.jpg', 'Couverture : Open Library'), -- Les Apparences
    ('e8b0f6a2-0675-4edf-9f5b-c0ddefe6737f'::uuid, 'https://covers.openlibrary.org/b/id/13194710-L.jpg', 'Couverture : Open Library'), -- Le Problème à trois corps
    ('ed373ec4-b14f-4513-a139-d5d9ca5419df'::uuid, 'https://covers.openlibrary.org/b/id/987940-L.jpg', 'Couverture : Open Library'), -- Nana
    ('0e28fe44-afdf-4bd9-8717-5b8abfc0f70b'::uuid, 'https://covers.openlibrary.org/b/id/13219706-L.jpg', 'Couverture : Open Library'), -- Le Hobbit
    ('c3b00ab1-d49a-4290-8690-2fa80bc2ad8e'::uuid, 'https://covers.openlibrary.org/b/id/13114859-L.jpg', 'Couverture : Open Library'), -- La Servante écarlate
    ('ada3fb17-39b4-42b2-99b5-6cfa26743dab'::uuid, 'https://covers.openlibrary.org/b/id/991886-L.jpg', 'Couverture : Open Library'), -- XIII
    ('95a29bba-fa79-437c-b40a-e56419d0a7fd'::uuid, 'https://covers.openlibrary.org/b/id/14576938-L.jpg', 'Couverture : Open Library'), -- Nos étoiles contraires
    ('991e9c8e-0f81-4534-8163-3c4a4437dd1c'::uuid, 'https://covers.openlibrary.org/b/id/11528602-L.jpg', 'Couverture : Open Library'), -- Watchmen
    ('200d82ec-f8c3-445d-844f-d5f8ce294443'::uuid, 'https://covers.openlibrary.org/b/id/10612193-L.jpg', 'Couverture : Open Library'), -- Le Silence des agneaux
    ('9e5ff67f-cb34-48c6-9d68-148589dd5b12'::uuid, 'https://covers.openlibrary.org/b/id/10867646-L.jpg', 'Couverture : Open Library'), -- Les Vieux Fourneaux
    ('140f9373-5563-4dc5-b163-76b46f05f0a2'::uuid, 'https://covers.openlibrary.org/b/id/981913-L.jpg', 'Couverture : Open Library'), -- Shining
    ('1f3cb497-e8c7-4735-bd00-ee331922fa08'::uuid, 'https://covers.openlibrary.org/b/id/11299227-L.jpg', 'Couverture : Open Library'), -- L'Amie prodigieuse
    ('86bad133-2512-4f5a-a097-84ed77245a86'::uuid, 'https://covers.openlibrary.org/b/id/13107192-L.jpg', 'Couverture : Open Library'), -- Harry Potter à l'école des sorciers
    ('8ca4d198-edbc-480f-85f8-6000b3053a23'::uuid, 'https://covers.openlibrary.org/b/id/8380541-L.jpg', 'Couverture : Open Library'), -- L'Attaque des Titans
    ('97169ca5-bd63-49bf-bb10-9135ae7f07d0'::uuid, 'https://covers.openlibrary.org/b/id/12372155-L.jpg', 'Couverture : Open Library'), -- Kafka sur le rivage
    ('beb5e8ad-c46f-4e22-90db-8c8a0bc1a625'::uuid, 'https://covers.openlibrary.org/b/id/973280-L.jpg', 'Couverture : Open Library'), -- Astérix
    ('9d6fabbf-f26f-4616-8cc1-b84323c3ff9e'::uuid, 'https://covers.openlibrary.org/b/id/15241066-L.jpg', 'Couverture : Open Library'), -- Frieren
    ('a6077cad-f9fb-4b71-bd4f-76beaa9fb1aa'::uuid, 'https://covers.openlibrary.org/b/id/15249113-L.jpg', 'Couverture : Open Library'), -- V pour Vendetta
    ('331dc7c8-cf35-4ec6-a569-bf55d1692979'::uuid, 'https://covers.openlibrary.org/b/id/15260568-L.jpg', 'Couverture : Open Library'), -- One Piece
    ('d510c068-2596-4323-a701-e7d7c559eef2'::uuid, 'https://covers.openlibrary.org/b/id/991941-L.jpg', 'Couverture : Open Library'), -- Hunter × Hunter
    ('ff767d07-3e42-43e9-be57-4173e1988d41'::uuid, 'https://covers.openlibrary.org/b/id/13739319-L.jpg', 'Couverture : Open Library'), -- JoJo's Bizarre Adventure
    ('a10d2ceb-ad04-42a4-a1fa-559482052503'::uuid, 'https://covers.openlibrary.org/b/id/15062434-L.jpg', 'Couverture : Open Library'), -- Le Guide du voyageur galactique
    ('0f401eda-cab4-4b13-a336-02439de7d37f'::uuid, 'https://covers.openlibrary.org/b/id/987130-L.jpg', 'Couverture : Open Library'), -- Largo Winch
    ('60845f0f-828d-4427-a8c9-f938bffe1d31'::uuid, 'https://covers.openlibrary.org/b/id/14576705-L.jpg', 'Couverture : Open Library'), -- Des souris et des hommes
    ('3223efbb-7e9c-4b2b-b975-c51de9e07727'::uuid, 'https://covers.openlibrary.org/b/id/12447519-L.jpg', 'Couverture : Open Library'), -- Berserk
    ('f88f24ba-4362-4e3a-af6a-4e01e017229f'::uuid, 'https://covers.openlibrary.org/b/id/15269190-L.jpg', 'Couverture : Open Library'), -- Cinquante nuances de Grey
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'https://image.tmdb.org/t/p/w500/cn7mFB0sCeQJO8MAyl15yFp0rpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Comme des bêtes
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'https://image.tmdb.org/t/p/w500/fzhdn6roB62p7AwkbisWxtysZSH.jpg', 'Affiche : The Movie Database (TMDb)'), -- Tout ce qui brille
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'https://image.tmdb.org/t/p/w500/berKaNhug7HHl5RHVeI2ksfwKOX.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Enfants de Timpelbach
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'https://image.tmdb.org/t/p/w500/uRHsiw1wLxPHFXkkv4Ix1s0O6f4.jpg', 'Affiche : The Movie Database (TMDb)'), -- Ted Lasso
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'https://image.tmdb.org/t/p/w500/dGRoQRWjGac97wqp6WuLnRsZDpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- mentalist
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'https://cdn-images.dzcdn.net/images/cover/21268dbc5bac4bc302201dd5e9cc5e2d/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Love me Forever (Ado)
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- The Man Taylor Swift
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Cornelia Street Taylor Swift
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'https://cdn-images.dzcdn.net/images/cover/49b073f55550d41055e02c493f9a7d39/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- the zephyr song
    ('485e7552-70df-4847-8551-ee5dc87338bc'::uuid, 'https://cdn-images.dzcdn.net/images/cover/d65b86256d78c37fd1572511c600862b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Snake Eater
    ('4da54c67-0ee9-4d34-bc3a-e47fb5b7cf17'::uuid, 'https://cdn-images.dzcdn.net/images/cover/c3c7f3ad31158cafa01e56272c111d50/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Wolven Storm
    ('6932792e-4afe-4ff3-a806-c21981baf915'::uuid, 'https://cdn-images.dzcdn.net/images/cover/53ca8b063c15c90a11562f5646a89608/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Rules of Nature
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'https://cdn-images.dzcdn.net/images/artist/858e14d0f8ee062253851aaf3b31daef/1000x1000-000000-80-0-0.jpg', 'Photo : Deezer'), -- Ado
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/535930/library_600x900.jpg', 'Jaquette : Steam'), -- Two Point Hospital
    ('9b325d15-a84f-4115-a047-85cb9c54e01c'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3454980/2d6a1358d97213c46e04a96063a5ec84c5590e6f/library_600x900.jpg', 'Jaquette : Steam') -- Mortal Kombat
  )
  update public.items i set image_url = d.url, image_credit = d.credit
    from d where i.id = d.id and i.status = 'validated' and i.image_url is null;
  get diagnostics v_n = row_count;
  if v_n <> 52 then raise exception 'images directes : % sur 52', v_n; end if;

  with s(item_id, source_url, attribution, license_code, page_url) as (values
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Alan_Moore_%282%29.jpg/960px-Alan_Moore_%282%29.jpg', 'Photo : Fimb (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Alan_Moore_(2).jpg'), -- alan moore
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/2018-06_Bob_Lennon_11_%28cropped%29.jpg/960px-2018-06_Bob_Lennon_11_%28cropped%29.jpg', 'Photo : Antoine Lamielle (CC BY 4.0), via Wikimedia Commons', 'cc-by-4.0', 'https://commons.wikimedia.org/wiki/File:2018-06_Bob_Lennon_11_(cropped).jpg'), -- Bob lennon
    ('2a8d465b-e8fb-46b9-aa4a-107483baae46'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Edgar-Yves_au_Quai54_2025_%281%29.jpg/960px-Edgar-Yves_au_Quai54_2025_%281%29.jpg', 'Photo : Like tears in rain (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Edgar-Yves_au_Quai54_2025_(1).jpg'), -- Edgar-Yves
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/6/6b/DiabloX9_%28cropped%29.png', 'Photo : Zack Nani (CC BY 3.0), via Wikimedia Commons', 'cc-by-3.0', 'https://commons.wikimedia.org/wiki/File:DiabloX9_(cropped).png'), -- diablox9
    ('f8e020db-d376-4350-8374-5bdf8a569d84'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Disneyland_Park_05%2C_Paris_22_August_2013.jpg/960px-Disneyland_Park_05%2C_Paris_22_August_2013.jpg', 'Photo : flightlog (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Disneyland_Park_05,_Paris_22_August_2013.jpg'), -- Disneyland Paris
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Strasbourg_Christmas_Market_2017.jpg/960px-Strasbourg_Christmas_Market_2017.jpg', 'Photo : Romynine (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Strasbourg_Christmas_Market_2017.jpg'), -- Marché de noel
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Role_playing_gamers.jpg/960px-Role_playing_gamers.jpg', 'Photo : Diacritica (CC BY-SA 3.0), via Wikimedia Commons', 'cc-by-sa-3.0', 'https://commons.wikimedia.org/wiki/File:Role_playing_gamers.jpg'), -- table de jeu de role
    ('46187aca-3c84-4b80-8a9d-83f155e52760'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Leftie_crochet.jpg/960px-Leftie_crochet.jpg', 'Photo : Kravk (CC0), via Wikimedia Commons', 'cc0', 'https://commons.wikimedia.org/wiki/File:Leftie_crochet.jpg'), -- Crochet
    ('014cf7bb-a6a7-41cc-94af-4e48a9bb88bd'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Figuras_de_accion_varias.jpg/960px-Figuras_de_accion_varias.jpg', 'Photo : Fernando Martello (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Figuras_de_accion_varias.jpg'), -- Collection de figurines
    ('99b7fce5-202e-405a-90cb-e5fdf5cab040'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg/960px-Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg', 'Photo : Shixart1985 (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg'), -- Marathon de films
    ('f679315c-d5a7-446c-b8e7-ea108d3df8d9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Buzz_Buzzer.jpg/960px-Buzz_Buzzer.jpg', 'Photo : X201 (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Buzz_Buzzer.jpg'), -- Blind test
    ('425a658a-393f-442f-acbe-c8da3704db64'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Choc-Chip-Cookie.jpg/960px-Choc-Chip-Cookie.jpg', 'Photo : Evan-Amos (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Choc-Chip-Cookie.jpg') -- Cookie
  )
  insert into public.item_image_suggestions (item_id, source_url, thumbnail_url, attribution, license_code, wikipedia_page_url)
  select s.item_id, s.source_url, s.source_url, s.attribution, s.license_code, s.page_url
    from s join public.items i on i.id = s.item_id and i.status = 'validated' and i.image_url is null
  on conflict (item_id, source_url) do nothing;
  get diagnostics v_n = row_count;
  if v_n <> 12 then raise exception 'suggestions : % sur 12', v_n; end if;
  raise notice 'images directes : 52, suggestions : 12';
end
$illustration$;

-- ════════════════════════════════════════════════════════════════════════
-- C. Contrôle (lecture seule) : 52, 12, puis 29 items sans image
--    avant /catalogue/illustrations, 17 après
-- ════════════════════════════════════════════════════════════════════════
with d(id, url, credit) as (values
    ('82629117-7005-4ce9-b4fc-ea96404562a8'::uuid, 'https://covers.openlibrary.org/b/id/2137625-L.jpg', 'Couverture : Open Library'), -- À la croisée des mondes
    ('d825e902-dd62-4cef-abd7-833f284d98a1'::uuid, 'https://covers.openlibrary.org/b/id/14656082-L.jpg', 'Couverture : Open Library'), -- La Ligne verte
    ('73453677-94dc-4478-99e7-69821ef48aa0'::uuid, 'https://covers.openlibrary.org/b/id/844977-L.jpg', 'Couverture : Open Library'), -- Invincible
    ('471118d5-9343-47d0-9435-4b59ebfe7008'::uuid, 'https://covers.openlibrary.org/b/id/10692670-L.jpg', 'Couverture : Open Library'), -- Solo Leveling
    ('9fedc259-0a3f-4c55-b629-268da83823e8'::uuid, 'https://covers.openlibrary.org/b/id/987377-L.jpg', 'Couverture : Open Library'), -- Thorgal
    ('014dddea-a31b-40bf-82cd-8b9904ef0b9d'::uuid, 'https://covers.openlibrary.org/b/id/10779429-L.jpg', 'Couverture : Open Library'), -- Millénium
    ('b20a297b-b624-45e0-b969-d0b532c05d6a'::uuid, 'https://covers.openlibrary.org/b/id/10641294-L.jpg', 'Couverture : Open Library'), -- Le Seigneur des anneaux
    ('60243b31-399f-43ee-ad4b-ca4035918036'::uuid, 'https://covers.openlibrary.org/b/id/2183410-L.jpg', 'Couverture : Open Library'), -- Blake et Mortimer
    ('b56ee0e3-be1b-4e68-9c0f-7d0e4b0188b1'::uuid, 'https://covers.openlibrary.org/b/id/15221139-L.jpg', 'Couverture : Open Library'), -- Demon Slayer
    ('f55bda9d-ab3d-481a-95e0-5131475da1b5'::uuid, 'https://covers.openlibrary.org/b/id/15287498-L.jpg', 'Couverture : Open Library'), -- Mortelle Adèle
    ('06b2ab05-a1f7-47bf-9752-95797f1ac443'::uuid, 'https://covers.openlibrary.org/b/id/12450748-L.jpg', 'Couverture : Open Library'), -- Fullmetal Alchemist
    ('f7de416b-1236-4041-80ad-33bf9ee9c016'::uuid, 'https://covers.openlibrary.org/b/id/11567631-L.jpg', 'Couverture : Open Library'), -- Les Apparences
    ('e8b0f6a2-0675-4edf-9f5b-c0ddefe6737f'::uuid, 'https://covers.openlibrary.org/b/id/13194710-L.jpg', 'Couverture : Open Library'), -- Le Problème à trois corps
    ('ed373ec4-b14f-4513-a139-d5d9ca5419df'::uuid, 'https://covers.openlibrary.org/b/id/987940-L.jpg', 'Couverture : Open Library'), -- Nana
    ('0e28fe44-afdf-4bd9-8717-5b8abfc0f70b'::uuid, 'https://covers.openlibrary.org/b/id/13219706-L.jpg', 'Couverture : Open Library'), -- Le Hobbit
    ('c3b00ab1-d49a-4290-8690-2fa80bc2ad8e'::uuid, 'https://covers.openlibrary.org/b/id/13114859-L.jpg', 'Couverture : Open Library'), -- La Servante écarlate
    ('ada3fb17-39b4-42b2-99b5-6cfa26743dab'::uuid, 'https://covers.openlibrary.org/b/id/991886-L.jpg', 'Couverture : Open Library'), -- XIII
    ('95a29bba-fa79-437c-b40a-e56419d0a7fd'::uuid, 'https://covers.openlibrary.org/b/id/14576938-L.jpg', 'Couverture : Open Library'), -- Nos étoiles contraires
    ('991e9c8e-0f81-4534-8163-3c4a4437dd1c'::uuid, 'https://covers.openlibrary.org/b/id/11528602-L.jpg', 'Couverture : Open Library'), -- Watchmen
    ('200d82ec-f8c3-445d-844f-d5f8ce294443'::uuid, 'https://covers.openlibrary.org/b/id/10612193-L.jpg', 'Couverture : Open Library'), -- Le Silence des agneaux
    ('9e5ff67f-cb34-48c6-9d68-148589dd5b12'::uuid, 'https://covers.openlibrary.org/b/id/10867646-L.jpg', 'Couverture : Open Library'), -- Les Vieux Fourneaux
    ('140f9373-5563-4dc5-b163-76b46f05f0a2'::uuid, 'https://covers.openlibrary.org/b/id/981913-L.jpg', 'Couverture : Open Library'), -- Shining
    ('1f3cb497-e8c7-4735-bd00-ee331922fa08'::uuid, 'https://covers.openlibrary.org/b/id/11299227-L.jpg', 'Couverture : Open Library'), -- L'Amie prodigieuse
    ('86bad133-2512-4f5a-a097-84ed77245a86'::uuid, 'https://covers.openlibrary.org/b/id/13107192-L.jpg', 'Couverture : Open Library'), -- Harry Potter à l'école des sorciers
    ('8ca4d198-edbc-480f-85f8-6000b3053a23'::uuid, 'https://covers.openlibrary.org/b/id/8380541-L.jpg', 'Couverture : Open Library'), -- L'Attaque des Titans
    ('97169ca5-bd63-49bf-bb10-9135ae7f07d0'::uuid, 'https://covers.openlibrary.org/b/id/12372155-L.jpg', 'Couverture : Open Library'), -- Kafka sur le rivage
    ('beb5e8ad-c46f-4e22-90db-8c8a0bc1a625'::uuid, 'https://covers.openlibrary.org/b/id/973280-L.jpg', 'Couverture : Open Library'), -- Astérix
    ('9d6fabbf-f26f-4616-8cc1-b84323c3ff9e'::uuid, 'https://covers.openlibrary.org/b/id/15241066-L.jpg', 'Couverture : Open Library'), -- Frieren
    ('a6077cad-f9fb-4b71-bd4f-76beaa9fb1aa'::uuid, 'https://covers.openlibrary.org/b/id/15249113-L.jpg', 'Couverture : Open Library'), -- V pour Vendetta
    ('331dc7c8-cf35-4ec6-a569-bf55d1692979'::uuid, 'https://covers.openlibrary.org/b/id/15260568-L.jpg', 'Couverture : Open Library'), -- One Piece
    ('d510c068-2596-4323-a701-e7d7c559eef2'::uuid, 'https://covers.openlibrary.org/b/id/991941-L.jpg', 'Couverture : Open Library'), -- Hunter × Hunter
    ('ff767d07-3e42-43e9-be57-4173e1988d41'::uuid, 'https://covers.openlibrary.org/b/id/13739319-L.jpg', 'Couverture : Open Library'), -- JoJo's Bizarre Adventure
    ('a10d2ceb-ad04-42a4-a1fa-559482052503'::uuid, 'https://covers.openlibrary.org/b/id/15062434-L.jpg', 'Couverture : Open Library'), -- Le Guide du voyageur galactique
    ('0f401eda-cab4-4b13-a336-02439de7d37f'::uuid, 'https://covers.openlibrary.org/b/id/987130-L.jpg', 'Couverture : Open Library'), -- Largo Winch
    ('60845f0f-828d-4427-a8c9-f938bffe1d31'::uuid, 'https://covers.openlibrary.org/b/id/14576705-L.jpg', 'Couverture : Open Library'), -- Des souris et des hommes
    ('3223efbb-7e9c-4b2b-b975-c51de9e07727'::uuid, 'https://covers.openlibrary.org/b/id/12447519-L.jpg', 'Couverture : Open Library'), -- Berserk
    ('f88f24ba-4362-4e3a-af6a-4e01e017229f'::uuid, 'https://covers.openlibrary.org/b/id/15269190-L.jpg', 'Couverture : Open Library'), -- Cinquante nuances de Grey
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'https://image.tmdb.org/t/p/w500/cn7mFB0sCeQJO8MAyl15yFp0rpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Comme des bêtes
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'https://image.tmdb.org/t/p/w500/fzhdn6roB62p7AwkbisWxtysZSH.jpg', 'Affiche : The Movie Database (TMDb)'), -- Tout ce qui brille
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'https://image.tmdb.org/t/p/w500/berKaNhug7HHl5RHVeI2ksfwKOX.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Enfants de Timpelbach
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'https://image.tmdb.org/t/p/w500/uRHsiw1wLxPHFXkkv4Ix1s0O6f4.jpg', 'Affiche : The Movie Database (TMDb)'), -- Ted Lasso
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'https://image.tmdb.org/t/p/w500/dGRoQRWjGac97wqp6WuLnRsZDpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- mentalist
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'https://cdn-images.dzcdn.net/images/cover/21268dbc5bac4bc302201dd5e9cc5e2d/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Love me Forever (Ado)
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- The Man Taylor Swift
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Cornelia Street Taylor Swift
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'https://cdn-images.dzcdn.net/images/cover/49b073f55550d41055e02c493f9a7d39/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- the zephyr song
    ('485e7552-70df-4847-8551-ee5dc87338bc'::uuid, 'https://cdn-images.dzcdn.net/images/cover/d65b86256d78c37fd1572511c600862b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Snake Eater
    ('4da54c67-0ee9-4d34-bc3a-e47fb5b7cf17'::uuid, 'https://cdn-images.dzcdn.net/images/cover/c3c7f3ad31158cafa01e56272c111d50/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Wolven Storm
    ('6932792e-4afe-4ff3-a806-c21981baf915'::uuid, 'https://cdn-images.dzcdn.net/images/cover/53ca8b063c15c90a11562f5646a89608/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Rules of Nature
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'https://cdn-images.dzcdn.net/images/artist/858e14d0f8ee062253851aaf3b31daef/1000x1000-000000-80-0-0.jpg', 'Photo : Deezer'), -- Ado
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/535930/library_600x900.jpg', 'Jaquette : Steam'), -- Two Point Hospital
    ('9b325d15-a84f-4115-a047-85cb9c54e01c'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3454980/2d6a1358d97213c46e04a96063a5ec84c5590e6f/library_600x900.jpg', 'Jaquette : Steam') -- Mortal Kombat
  ),
  s(item_id, source_url, attribution, license_code, page_url) as (values
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Alan_Moore_%282%29.jpg/960px-Alan_Moore_%282%29.jpg', 'Photo : Fimb (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Alan_Moore_(2).jpg'), -- alan moore
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/2018-06_Bob_Lennon_11_%28cropped%29.jpg/960px-2018-06_Bob_Lennon_11_%28cropped%29.jpg', 'Photo : Antoine Lamielle (CC BY 4.0), via Wikimedia Commons', 'cc-by-4.0', 'https://commons.wikimedia.org/wiki/File:2018-06_Bob_Lennon_11_(cropped).jpg'), -- Bob lennon
    ('2a8d465b-e8fb-46b9-aa4a-107483baae46'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Edgar-Yves_au_Quai54_2025_%281%29.jpg/960px-Edgar-Yves_au_Quai54_2025_%281%29.jpg', 'Photo : Like tears in rain (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Edgar-Yves_au_Quai54_2025_(1).jpg'), -- Edgar-Yves
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/6/6b/DiabloX9_%28cropped%29.png', 'Photo : Zack Nani (CC BY 3.0), via Wikimedia Commons', 'cc-by-3.0', 'https://commons.wikimedia.org/wiki/File:DiabloX9_(cropped).png'), -- diablox9
    ('f8e020db-d376-4350-8374-5bdf8a569d84'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Disneyland_Park_05%2C_Paris_22_August_2013.jpg/960px-Disneyland_Park_05%2C_Paris_22_August_2013.jpg', 'Photo : flightlog (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Disneyland_Park_05,_Paris_22_August_2013.jpg'), -- Disneyland Paris
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Strasbourg_Christmas_Market_2017.jpg/960px-Strasbourg_Christmas_Market_2017.jpg', 'Photo : Romynine (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Strasbourg_Christmas_Market_2017.jpg'), -- Marché de noel
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Role_playing_gamers.jpg/960px-Role_playing_gamers.jpg', 'Photo : Diacritica (CC BY-SA 3.0), via Wikimedia Commons', 'cc-by-sa-3.0', 'https://commons.wikimedia.org/wiki/File:Role_playing_gamers.jpg'), -- table de jeu de role
    ('46187aca-3c84-4b80-8a9d-83f155e52760'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Leftie_crochet.jpg/960px-Leftie_crochet.jpg', 'Photo : Kravk (CC0), via Wikimedia Commons', 'cc0', 'https://commons.wikimedia.org/wiki/File:Leftie_crochet.jpg'), -- Crochet
    ('014cf7bb-a6a7-41cc-94af-4e48a9bb88bd'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Figuras_de_accion_varias.jpg/960px-Figuras_de_accion_varias.jpg', 'Photo : Fernando Martello (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Figuras_de_accion_varias.jpg'), -- Collection de figurines
    ('99b7fce5-202e-405a-90cb-e5fdf5cab040'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg/960px-Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg', 'Photo : Shixart1985 (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg'), -- Marathon de films
    ('f679315c-d5a7-446c-b8e7-ea108d3df8d9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Buzz_Buzzer.jpg/960px-Buzz_Buzzer.jpg', 'Photo : X201 (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Buzz_Buzzer.jpg'), -- Blind test
    ('425a658a-393f-442f-acbe-c8da3704db64'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Choc-Chip-Cookie.jpg/960px-Choc-Chip-Cookie.jpg', 'Photo : Evan-Amos (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Choc-Chip-Cookie.jpg') -- Cookie
  )
select 'images directes posées' as controle,
       (select count(*) from d join public.items i on i.id = d.id and i.image_url = d.url) as nombre
union all
select 'suggestions Commons en attente',
       (select count(*) from s join public.item_image_suggestions x
         on x.item_id = s.item_id and x.source_url = s.source_url and x.status = 'pending')
union all
select 'items validés encore sans image',
       (select count(*) from public.items where status = 'validated' and image_url is null);

-- ════════════════════════════════════════════════════════════════════════
-- D. Retour arrière : retire les images directes encore en place et les
--    suggestions pas encore retenues (une image retenue au back-office se
--    retire depuis la fiche de l'item)
-- ════════════════════════════════════════════════════════════════════════
do $annuler$
declare v_n int; v_m int;
begin
  with d(id, url, credit) as (values
    ('82629117-7005-4ce9-b4fc-ea96404562a8'::uuid, 'https://covers.openlibrary.org/b/id/2137625-L.jpg', 'Couverture : Open Library'), -- À la croisée des mondes
    ('d825e902-dd62-4cef-abd7-833f284d98a1'::uuid, 'https://covers.openlibrary.org/b/id/14656082-L.jpg', 'Couverture : Open Library'), -- La Ligne verte
    ('73453677-94dc-4478-99e7-69821ef48aa0'::uuid, 'https://covers.openlibrary.org/b/id/844977-L.jpg', 'Couverture : Open Library'), -- Invincible
    ('471118d5-9343-47d0-9435-4b59ebfe7008'::uuid, 'https://covers.openlibrary.org/b/id/10692670-L.jpg', 'Couverture : Open Library'), -- Solo Leveling
    ('9fedc259-0a3f-4c55-b629-268da83823e8'::uuid, 'https://covers.openlibrary.org/b/id/987377-L.jpg', 'Couverture : Open Library'), -- Thorgal
    ('014dddea-a31b-40bf-82cd-8b9904ef0b9d'::uuid, 'https://covers.openlibrary.org/b/id/10779429-L.jpg', 'Couverture : Open Library'), -- Millénium
    ('b20a297b-b624-45e0-b969-d0b532c05d6a'::uuid, 'https://covers.openlibrary.org/b/id/10641294-L.jpg', 'Couverture : Open Library'), -- Le Seigneur des anneaux
    ('60243b31-399f-43ee-ad4b-ca4035918036'::uuid, 'https://covers.openlibrary.org/b/id/2183410-L.jpg', 'Couverture : Open Library'), -- Blake et Mortimer
    ('b56ee0e3-be1b-4e68-9c0f-7d0e4b0188b1'::uuid, 'https://covers.openlibrary.org/b/id/15221139-L.jpg', 'Couverture : Open Library'), -- Demon Slayer
    ('f55bda9d-ab3d-481a-95e0-5131475da1b5'::uuid, 'https://covers.openlibrary.org/b/id/15287498-L.jpg', 'Couverture : Open Library'), -- Mortelle Adèle
    ('06b2ab05-a1f7-47bf-9752-95797f1ac443'::uuid, 'https://covers.openlibrary.org/b/id/12450748-L.jpg', 'Couverture : Open Library'), -- Fullmetal Alchemist
    ('f7de416b-1236-4041-80ad-33bf9ee9c016'::uuid, 'https://covers.openlibrary.org/b/id/11567631-L.jpg', 'Couverture : Open Library'), -- Les Apparences
    ('e8b0f6a2-0675-4edf-9f5b-c0ddefe6737f'::uuid, 'https://covers.openlibrary.org/b/id/13194710-L.jpg', 'Couverture : Open Library'), -- Le Problème à trois corps
    ('ed373ec4-b14f-4513-a139-d5d9ca5419df'::uuid, 'https://covers.openlibrary.org/b/id/987940-L.jpg', 'Couverture : Open Library'), -- Nana
    ('0e28fe44-afdf-4bd9-8717-5b8abfc0f70b'::uuid, 'https://covers.openlibrary.org/b/id/13219706-L.jpg', 'Couverture : Open Library'), -- Le Hobbit
    ('c3b00ab1-d49a-4290-8690-2fa80bc2ad8e'::uuid, 'https://covers.openlibrary.org/b/id/13114859-L.jpg', 'Couverture : Open Library'), -- La Servante écarlate
    ('ada3fb17-39b4-42b2-99b5-6cfa26743dab'::uuid, 'https://covers.openlibrary.org/b/id/991886-L.jpg', 'Couverture : Open Library'), -- XIII
    ('95a29bba-fa79-437c-b40a-e56419d0a7fd'::uuid, 'https://covers.openlibrary.org/b/id/14576938-L.jpg', 'Couverture : Open Library'), -- Nos étoiles contraires
    ('991e9c8e-0f81-4534-8163-3c4a4437dd1c'::uuid, 'https://covers.openlibrary.org/b/id/11528602-L.jpg', 'Couverture : Open Library'), -- Watchmen
    ('200d82ec-f8c3-445d-844f-d5f8ce294443'::uuid, 'https://covers.openlibrary.org/b/id/10612193-L.jpg', 'Couverture : Open Library'), -- Le Silence des agneaux
    ('9e5ff67f-cb34-48c6-9d68-148589dd5b12'::uuid, 'https://covers.openlibrary.org/b/id/10867646-L.jpg', 'Couverture : Open Library'), -- Les Vieux Fourneaux
    ('140f9373-5563-4dc5-b163-76b46f05f0a2'::uuid, 'https://covers.openlibrary.org/b/id/981913-L.jpg', 'Couverture : Open Library'), -- Shining
    ('1f3cb497-e8c7-4735-bd00-ee331922fa08'::uuid, 'https://covers.openlibrary.org/b/id/11299227-L.jpg', 'Couverture : Open Library'), -- L'Amie prodigieuse
    ('86bad133-2512-4f5a-a097-84ed77245a86'::uuid, 'https://covers.openlibrary.org/b/id/13107192-L.jpg', 'Couverture : Open Library'), -- Harry Potter à l'école des sorciers
    ('8ca4d198-edbc-480f-85f8-6000b3053a23'::uuid, 'https://covers.openlibrary.org/b/id/8380541-L.jpg', 'Couverture : Open Library'), -- L'Attaque des Titans
    ('97169ca5-bd63-49bf-bb10-9135ae7f07d0'::uuid, 'https://covers.openlibrary.org/b/id/12372155-L.jpg', 'Couverture : Open Library'), -- Kafka sur le rivage
    ('beb5e8ad-c46f-4e22-90db-8c8a0bc1a625'::uuid, 'https://covers.openlibrary.org/b/id/973280-L.jpg', 'Couverture : Open Library'), -- Astérix
    ('9d6fabbf-f26f-4616-8cc1-b84323c3ff9e'::uuid, 'https://covers.openlibrary.org/b/id/15241066-L.jpg', 'Couverture : Open Library'), -- Frieren
    ('a6077cad-f9fb-4b71-bd4f-76beaa9fb1aa'::uuid, 'https://covers.openlibrary.org/b/id/15249113-L.jpg', 'Couverture : Open Library'), -- V pour Vendetta
    ('331dc7c8-cf35-4ec6-a569-bf55d1692979'::uuid, 'https://covers.openlibrary.org/b/id/15260568-L.jpg', 'Couverture : Open Library'), -- One Piece
    ('d510c068-2596-4323-a701-e7d7c559eef2'::uuid, 'https://covers.openlibrary.org/b/id/991941-L.jpg', 'Couverture : Open Library'), -- Hunter × Hunter
    ('ff767d07-3e42-43e9-be57-4173e1988d41'::uuid, 'https://covers.openlibrary.org/b/id/13739319-L.jpg', 'Couverture : Open Library'), -- JoJo's Bizarre Adventure
    ('a10d2ceb-ad04-42a4-a1fa-559482052503'::uuid, 'https://covers.openlibrary.org/b/id/15062434-L.jpg', 'Couverture : Open Library'), -- Le Guide du voyageur galactique
    ('0f401eda-cab4-4b13-a336-02439de7d37f'::uuid, 'https://covers.openlibrary.org/b/id/987130-L.jpg', 'Couverture : Open Library'), -- Largo Winch
    ('60845f0f-828d-4427-a8c9-f938bffe1d31'::uuid, 'https://covers.openlibrary.org/b/id/14576705-L.jpg', 'Couverture : Open Library'), -- Des souris et des hommes
    ('3223efbb-7e9c-4b2b-b975-c51de9e07727'::uuid, 'https://covers.openlibrary.org/b/id/12447519-L.jpg', 'Couverture : Open Library'), -- Berserk
    ('f88f24ba-4362-4e3a-af6a-4e01e017229f'::uuid, 'https://covers.openlibrary.org/b/id/15269190-L.jpg', 'Couverture : Open Library'), -- Cinquante nuances de Grey
    ('cd4af3b9-773a-4c97-864a-69aeb34253ab'::uuid, 'https://image.tmdb.org/t/p/w500/cn7mFB0sCeQJO8MAyl15yFp0rpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Comme des bêtes
    ('c97310d9-e039-4b5a-adfb-ca89bda167ce'::uuid, 'https://image.tmdb.org/t/p/w500/fzhdn6roB62p7AwkbisWxtysZSH.jpg', 'Affiche : The Movie Database (TMDb)'), -- Tout ce qui brille
    ('6bf1444f-95db-4443-a2c2-18adf4a57530'::uuid, 'https://image.tmdb.org/t/p/w500/berKaNhug7HHl5RHVeI2ksfwKOX.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Enfants de Timpelbach
    ('fb4232fe-a375-4533-a43a-e4a471dac2ac'::uuid, 'https://image.tmdb.org/t/p/w500/uRHsiw1wLxPHFXkkv4Ix1s0O6f4.jpg', 'Affiche : The Movie Database (TMDb)'), -- Ted Lasso
    ('6b03b87c-0db4-4f77-a474-e8fac37238a9'::uuid, 'https://image.tmdb.org/t/p/w500/dGRoQRWjGac97wqp6WuLnRsZDpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- mentalist
    ('3295a9e4-ce80-4f2d-838d-8911c9b500a3'::uuid, 'https://cdn-images.dzcdn.net/images/cover/21268dbc5bac4bc302201dd5e9cc5e2d/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Love me Forever (Ado)
    ('4a83f899-65f2-4d7e-9d0e-19372946685b'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- The Man Taylor Swift
    ('5b784c6d-4a5d-4a4a-b1f1-18fd47c377da'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6111c5ab9729c8eac47883e4e50e9cf8/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Cornelia Street Taylor Swift
    ('ad2bd6ef-6c20-4fd5-bf9f-ca5325ad8776'::uuid, 'https://cdn-images.dzcdn.net/images/cover/49b073f55550d41055e02c493f9a7d39/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- the zephyr song
    ('485e7552-70df-4847-8551-ee5dc87338bc'::uuid, 'https://cdn-images.dzcdn.net/images/cover/d65b86256d78c37fd1572511c600862b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Snake Eater
    ('4da54c67-0ee9-4d34-bc3a-e47fb5b7cf17'::uuid, 'https://cdn-images.dzcdn.net/images/cover/c3c7f3ad31158cafa01e56272c111d50/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Wolven Storm
    ('6932792e-4afe-4ff3-a806-c21981baf915'::uuid, 'https://cdn-images.dzcdn.net/images/cover/53ca8b063c15c90a11562f5646a89608/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Rules of Nature
    ('06401017-56c3-453e-a59e-20d5f07def7b'::uuid, 'https://cdn-images.dzcdn.net/images/artist/858e14d0f8ee062253851aaf3b31daef/1000x1000-000000-80-0-0.jpg', 'Photo : Deezer'), -- Ado
    ('de970682-f99d-4983-bac4-485f34fb7807'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/535930/library_600x900.jpg', 'Jaquette : Steam'), -- Two Point Hospital
    ('9b325d15-a84f-4115-a047-85cb9c54e01c'::uuid, 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3454980/2d6a1358d97213c46e04a96063a5ec84c5590e6f/library_600x900.jpg', 'Jaquette : Steam') -- Mortal Kombat
  )
  update public.items i set image_url = null, image_credit = null
    from d where i.id = d.id and i.image_url = d.url;
  get diagnostics v_n = row_count;

  with s(item_id, source_url, attribution, license_code, page_url) as (values
    ('58acfb0e-5aa6-40ee-9c5a-8bb12531cfd9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Alan_Moore_%282%29.jpg/960px-Alan_Moore_%282%29.jpg', 'Photo : Fimb (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Alan_Moore_(2).jpg'), -- alan moore
    ('bab15199-e1d4-4776-a9ff-bd9312038ec9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/2018-06_Bob_Lennon_11_%28cropped%29.jpg/960px-2018-06_Bob_Lennon_11_%28cropped%29.jpg', 'Photo : Antoine Lamielle (CC BY 4.0), via Wikimedia Commons', 'cc-by-4.0', 'https://commons.wikimedia.org/wiki/File:2018-06_Bob_Lennon_11_(cropped).jpg'), -- Bob lennon
    ('2a8d465b-e8fb-46b9-aa4a-107483baae46'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Edgar-Yves_au_Quai54_2025_%281%29.jpg/960px-Edgar-Yves_au_Quai54_2025_%281%29.jpg', 'Photo : Like tears in rain (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Edgar-Yves_au_Quai54_2025_(1).jpg'), -- Edgar-Yves
    ('66899ecd-7338-48bc-a96a-a2a77767c485'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/6/6b/DiabloX9_%28cropped%29.png', 'Photo : Zack Nani (CC BY 3.0), via Wikimedia Commons', 'cc-by-3.0', 'https://commons.wikimedia.org/wiki/File:DiabloX9_(cropped).png'), -- diablox9
    ('f8e020db-d376-4350-8374-5bdf8a569d84'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Disneyland_Park_05%2C_Paris_22_August_2013.jpg/960px-Disneyland_Park_05%2C_Paris_22_August_2013.jpg', 'Photo : flightlog (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Disneyland_Park_05,_Paris_22_August_2013.jpg'), -- Disneyland Paris
    ('b71c2b5d-af78-4ef3-9c37-bbdafbb72bcf'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Strasbourg_Christmas_Market_2017.jpg/960px-Strasbourg_Christmas_Market_2017.jpg', 'Photo : Romynine (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Strasbourg_Christmas_Market_2017.jpg'), -- Marché de noel
    ('2cde33c3-70d3-46e5-883f-bb91fe20f104'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Role_playing_gamers.jpg/960px-Role_playing_gamers.jpg', 'Photo : Diacritica (CC BY-SA 3.0), via Wikimedia Commons', 'cc-by-sa-3.0', 'https://commons.wikimedia.org/wiki/File:Role_playing_gamers.jpg'), -- table de jeu de role
    ('46187aca-3c84-4b80-8a9d-83f155e52760'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Leftie_crochet.jpg/960px-Leftie_crochet.jpg', 'Photo : Kravk (CC0), via Wikimedia Commons', 'cc0', 'https://commons.wikimedia.org/wiki/File:Leftie_crochet.jpg'), -- Crochet
    ('014cf7bb-a6a7-41cc-94af-4e48a9bb88bd'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Figuras_de_accion_varias.jpg/960px-Figuras_de_accion_varias.jpg', 'Photo : Fernando Martello (CC BY-SA 4.0), via Wikimedia Commons', 'cc-by-sa-4.0', 'https://commons.wikimedia.org/wiki/File:Figuras_de_accion_varias.jpg'), -- Collection de figurines
    ('99b7fce5-202e-405a-90cb-e5fdf5cab040'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg/960px-Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg', 'Photo : Shixart1985 (CC BY 2.0), via Wikimedia Commons', 'cc-by-2.0', 'https://commons.wikimedia.org/wiki/File:Child_enjoys_movie_night_at_home_with_popcorn_and_a_gaming_console_in_a_cozy_living_room_setting.jpg'), -- Marathon de films
    ('f679315c-d5a7-446c-b8e7-ea108d3df8d9'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Buzz_Buzzer.jpg/960px-Buzz_Buzzer.jpg', 'Photo : X201 (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Buzz_Buzzer.jpg'), -- Blind test
    ('425a658a-393f-442f-acbe-c8da3704db64'::uuid, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Choc-Chip-Cookie.jpg/960px-Choc-Chip-Cookie.jpg', 'Photo : Evan-Amos (Public domain), via Wikimedia Commons', 'public-domain', 'https://commons.wikimedia.org/wiki/File:Choc-Chip-Cookie.jpg') -- Cookie
  )
  delete from public.item_image_suggestions x using s
   where x.item_id = s.item_id and x.source_url = s.source_url and x.status = 'pending';
  get diagnostics v_m = row_count;
  raise notice 'images retirées : %, suggestions retirées : %', v_n, v_m;
end
$annuler$;
