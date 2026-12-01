-- Jeux vidéo restés en brouillon après l'enrichissement : une image officielle
-- et la validation (1er décembre 2026, suite du §13 de MON-BENTO-POP-CATALOG.md).
-- Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   6 jaquettes Steam servies par Steam (image posée directement) ;
--   38 images Nintendo eShop, App Store ou sites officiels, proposées en
--      suggestion et copiées dans le bucket par /catalogue/illustrations ;
--   44 jeux passés de brouillon à validé.

-- ═══ A. Aperçu (lecture seule) ═══
with g(xid, mode, url, credit) as (values
    ('starter:video_game:super-mario-bros', 'copie', 'https://www.nintendo.com/eu/media/images/migration/games_7/packshot/gameboyadvance_1/other_5/super_mario_bros_small_rdax_90x90_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-64', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMario3DAllstars_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-odyssey', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMarioOdyssey_Alt01_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-bros-wonder', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_SuperMarioBrosWonder_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-8-deluxe', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_MarioKart8Deluxe_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-world', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/mariokartworld/1x1_NSwitch2_MarioKartWorld_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-smash-bros-ultimate', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperSmashBrosUltimate_02_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-ocarina-of-time', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_3ds_26/SQ_3DS_TheLegendofZeldaOcarinaofTime3D_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-breath-of-the-wild', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_u_20/SQ_WiiU_TheLegendOfZeldaBreathOfTheWild_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-tears-of-the-kingdom', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_TloZTearsOfTheKingdom_BASE_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:animal-crossing-new-horizons', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_AnimalCrossingNewHorizons_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-bananza', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/donkey_kong_bananza/1x1_NSwitch2_DonkeyKongBananza_Launch_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:wii-sports', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_25/SQ_Wii_WiiSports_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:splatoon-3', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_nswitch_splatoon3_old/1x1_NSwitch_Splatoon3_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:kirby-et-le-monde-oublie', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_KirbyAndTheForgottenLand_onlylogo_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-country', 'copie', 'https://www.nintendo.com/eu/media/images/05_packshots/games_13/game_boy_advance_1/PS_GBA_DonkeyKongCountry_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:goldeneye-007', 'copie', 'https://www.nintendo.com/eu/media/images/03_teaser_module_1_square/games_3/wii_2/TM_Wii_GoldenEye007_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-rouge-et-bleu', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/virtual_console_nintendo_3ds_8/SQ_3DSVC_PokemonRed_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-ecarlate-et-violet', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Scarlet_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:legendes-pokemon-z-a', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/pokemonlegendsza/1x1_NSwitch2_PokemonLegendsZA_KV_FR_fr_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:just-dance', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/justdancedecadesofhits/1x1_JustDanceDecadesOfHits_Standard_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-go', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c4/3e/70/c43e70cc-d9b3-1f8e-9316-65e52b16534f/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:professeur-layton-et-l-etrange-village', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple122/v4/85/e3/62/85e362dc-1b0d-63b6-7e2a-05f702b5273e/AppIcon-1x_U007emarketing-0-7-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:tetris', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/cf/bc/5a/cfbc5a40-4f85-cb0b-6b34-ea55d8823e75/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:pac-man', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1665130/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:minecraft', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/fb/a7/be/fba7bef5-248f-e255-da11-dd06a30e3828/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:roblox', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/05/b8/b8/05b8b8cc-1410-a32b-eb2c-3e24acd99189/AppIcon-0-0-1x_U007epad-0-1-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:genshin-impact', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/15/9e/b1/159eb1a7-fc58-2b43-b330-c5e619a77e2d/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:clash-of-clans', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/01/a1/b9/01a1b9e9-7dd8-8978-8379-0f08843ae829/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:candy-crush-saga', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/3e/e6/d7/3ee6d7de-cb24-69af-7916-192b0d62e194/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:halo-combat-evolved', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/976730/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:tomb-raider', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2478970/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:doom', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2280/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:les-sims', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3314060/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:rocket-league', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/252950/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:bloodborne', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/0713/WSZqsrnejjt85wYmUqeBQvMQ.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:ghost-of-yotei', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202607/2723/890df32c227f619c5bd80e9f34ba2be53d0fea4b1615adee.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:uncharted-2-among-thieves', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/1101/zC3kulm2Ho3ZE38ZUYHW7WMK.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:astro-bot', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202406/0500/8f15268257b878597757fcc5f2c9545840867bc71fc863b1.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:shadow-of-the-colossus', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202010/2319/XtqYrG2LWer39eExYBsh9J5x.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:fortnite', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/fortnite/1x1_Fortnite_20261001_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:world-of-warcraft', 'copie', 'https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/bltb5a24e5ab1e2cfb0/6a88e3589b942efdb6f74110/wow-thumbnail-homepage.jpg', 'Image : site officiel (worldofwarcraft.blizzard.com)'),
    ('starter:video_game:league-of-legends', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/content_organization_live/bdc123b2cae1ff76fea465b287240cab8f3208a7-1200x630.jpg?accountingTag=LoL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (www.leagueoflegends.com)'),
    ('starter:video_game:valorant', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (playvalorant.com)')
  )
select count(*) as attendus,
       count(i.id) as trouves,
       count(*) filter (where i.status = 'draft' and i.image_url is null) as brouillons_sans_image
  from g left join public.items i on i.external_source = 'admin' and i.external_id = g.xid;

-- ═══ B. Écriture (tout ou rien) ═══
do $jeux$
declare v_n int;
begin
  with g(xid, mode, url, credit) as (values
    ('starter:video_game:super-mario-bros', 'copie', 'https://www.nintendo.com/eu/media/images/migration/games_7/packshot/gameboyadvance_1/other_5/super_mario_bros_small_rdax_90x90_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-64', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMario3DAllstars_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-odyssey', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMarioOdyssey_Alt01_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-bros-wonder', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_SuperMarioBrosWonder_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-8-deluxe', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_MarioKart8Deluxe_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-world', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/mariokartworld/1x1_NSwitch2_MarioKartWorld_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-smash-bros-ultimate', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperSmashBrosUltimate_02_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-ocarina-of-time', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_3ds_26/SQ_3DS_TheLegendofZeldaOcarinaofTime3D_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-breath-of-the-wild', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_u_20/SQ_WiiU_TheLegendOfZeldaBreathOfTheWild_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-tears-of-the-kingdom', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_TloZTearsOfTheKingdom_BASE_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:animal-crossing-new-horizons', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_AnimalCrossingNewHorizons_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-bananza', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/donkey_kong_bananza/1x1_NSwitch2_DonkeyKongBananza_Launch_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:wii-sports', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_25/SQ_Wii_WiiSports_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:splatoon-3', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_nswitch_splatoon3_old/1x1_NSwitch_Splatoon3_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:kirby-et-le-monde-oublie', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_KirbyAndTheForgottenLand_onlylogo_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-country', 'copie', 'https://www.nintendo.com/eu/media/images/05_packshots/games_13/game_boy_advance_1/PS_GBA_DonkeyKongCountry_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:goldeneye-007', 'copie', 'https://www.nintendo.com/eu/media/images/03_teaser_module_1_square/games_3/wii_2/TM_Wii_GoldenEye007_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-rouge-et-bleu', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/virtual_console_nintendo_3ds_8/SQ_3DSVC_PokemonRed_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-ecarlate-et-violet', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Scarlet_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:legendes-pokemon-z-a', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/pokemonlegendsza/1x1_NSwitch2_PokemonLegendsZA_KV_FR_fr_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:just-dance', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/justdancedecadesofhits/1x1_JustDanceDecadesOfHits_Standard_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-go', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c4/3e/70/c43e70cc-d9b3-1f8e-9316-65e52b16534f/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:professeur-layton-et-l-etrange-village', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple122/v4/85/e3/62/85e362dc-1b0d-63b6-7e2a-05f702b5273e/AppIcon-1x_U007emarketing-0-7-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:tetris', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/cf/bc/5a/cfbc5a40-4f85-cb0b-6b34-ea55d8823e75/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:pac-man', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1665130/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:minecraft', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/fb/a7/be/fba7bef5-248f-e255-da11-dd06a30e3828/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:roblox', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/05/b8/b8/05b8b8cc-1410-a32b-eb2c-3e24acd99189/AppIcon-0-0-1x_U007epad-0-1-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:genshin-impact', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/15/9e/b1/159eb1a7-fc58-2b43-b330-c5e619a77e2d/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:clash-of-clans', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/01/a1/b9/01a1b9e9-7dd8-8978-8379-0f08843ae829/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:candy-crush-saga', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/3e/e6/d7/3ee6d7de-cb24-69af-7916-192b0d62e194/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:halo-combat-evolved', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/976730/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:tomb-raider', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2478970/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:doom', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2280/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:les-sims', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3314060/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:rocket-league', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/252950/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:bloodborne', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/0713/WSZqsrnejjt85wYmUqeBQvMQ.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:ghost-of-yotei', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202607/2723/890df32c227f619c5bd80e9f34ba2be53d0fea4b1615adee.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:uncharted-2-among-thieves', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/1101/zC3kulm2Ho3ZE38ZUYHW7WMK.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:astro-bot', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202406/0500/8f15268257b878597757fcc5f2c9545840867bc71fc863b1.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:shadow-of-the-colossus', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202010/2319/XtqYrG2LWer39eExYBsh9J5x.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:fortnite', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/fortnite/1x1_Fortnite_20261001_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:world-of-warcraft', 'copie', 'https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/bltb5a24e5ab1e2cfb0/6a88e3589b942efdb6f74110/wow-thumbnail-homepage.jpg', 'Image : site officiel (worldofwarcraft.blizzard.com)'),
    ('starter:video_game:league-of-legends', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/content_organization_live/bdc123b2cae1ff76fea465b287240cab8f3208a7-1200x630.jpg?accountingTag=LoL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (www.leagueoflegends.com)'),
    ('starter:video_game:valorant', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (playvalorant.com)')
  )
  update public.items i set image_url = g.url, image_credit = g.credit
    from g where g.mode = 'direct' and i.external_source = 'admin' and i.external_id = g.xid and i.image_url is null;
  get diagnostics v_n = row_count;
  if v_n <> 6 then raise exception 'images directes : % sur 6', v_n; end if;

  with g(xid, mode, url, credit) as (values
    ('starter:video_game:super-mario-bros', 'copie', 'https://www.nintendo.com/eu/media/images/migration/games_7/packshot/gameboyadvance_1/other_5/super_mario_bros_small_rdax_90x90_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-64', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMario3DAllstars_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-odyssey', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMarioOdyssey_Alt01_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-bros-wonder', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_SuperMarioBrosWonder_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-8-deluxe', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_MarioKart8Deluxe_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-world', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/mariokartworld/1x1_NSwitch2_MarioKartWorld_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-smash-bros-ultimate', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperSmashBrosUltimate_02_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-ocarina-of-time', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_3ds_26/SQ_3DS_TheLegendofZeldaOcarinaofTime3D_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-breath-of-the-wild', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_u_20/SQ_WiiU_TheLegendOfZeldaBreathOfTheWild_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-tears-of-the-kingdom', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_TloZTearsOfTheKingdom_BASE_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:animal-crossing-new-horizons', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_AnimalCrossingNewHorizons_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-bananza', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/donkey_kong_bananza/1x1_NSwitch2_DonkeyKongBananza_Launch_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:wii-sports', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_25/SQ_Wii_WiiSports_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:splatoon-3', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_nswitch_splatoon3_old/1x1_NSwitch_Splatoon3_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:kirby-et-le-monde-oublie', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_KirbyAndTheForgottenLand_onlylogo_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-country', 'copie', 'https://www.nintendo.com/eu/media/images/05_packshots/games_13/game_boy_advance_1/PS_GBA_DonkeyKongCountry_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:goldeneye-007', 'copie', 'https://www.nintendo.com/eu/media/images/03_teaser_module_1_square/games_3/wii_2/TM_Wii_GoldenEye007_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-rouge-et-bleu', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/virtual_console_nintendo_3ds_8/SQ_3DSVC_PokemonRed_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-ecarlate-et-violet', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Scarlet_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:legendes-pokemon-z-a', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/pokemonlegendsza/1x1_NSwitch2_PokemonLegendsZA_KV_FR_fr_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:just-dance', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/justdancedecadesofhits/1x1_JustDanceDecadesOfHits_Standard_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-go', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c4/3e/70/c43e70cc-d9b3-1f8e-9316-65e52b16534f/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:professeur-layton-et-l-etrange-village', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple122/v4/85/e3/62/85e362dc-1b0d-63b6-7e2a-05f702b5273e/AppIcon-1x_U007emarketing-0-7-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:tetris', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/cf/bc/5a/cfbc5a40-4f85-cb0b-6b34-ea55d8823e75/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:pac-man', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1665130/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:minecraft', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/fb/a7/be/fba7bef5-248f-e255-da11-dd06a30e3828/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:roblox', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/05/b8/b8/05b8b8cc-1410-a32b-eb2c-3e24acd99189/AppIcon-0-0-1x_U007epad-0-1-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:genshin-impact', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/15/9e/b1/159eb1a7-fc58-2b43-b330-c5e619a77e2d/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:clash-of-clans', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/01/a1/b9/01a1b9e9-7dd8-8978-8379-0f08843ae829/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:candy-crush-saga', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/3e/e6/d7/3ee6d7de-cb24-69af-7916-192b0d62e194/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:halo-combat-evolved', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/976730/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:tomb-raider', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2478970/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:doom', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2280/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:les-sims', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3314060/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:rocket-league', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/252950/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:bloodborne', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/0713/WSZqsrnejjt85wYmUqeBQvMQ.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:ghost-of-yotei', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202607/2723/890df32c227f619c5bd80e9f34ba2be53d0fea4b1615adee.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:uncharted-2-among-thieves', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/1101/zC3kulm2Ho3ZE38ZUYHW7WMK.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:astro-bot', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202406/0500/8f15268257b878597757fcc5f2c9545840867bc71fc863b1.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:shadow-of-the-colossus', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202010/2319/XtqYrG2LWer39eExYBsh9J5x.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:fortnite', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/fortnite/1x1_Fortnite_20261001_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:world-of-warcraft', 'copie', 'https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/bltb5a24e5ab1e2cfb0/6a88e3589b942efdb6f74110/wow-thumbnail-homepage.jpg', 'Image : site officiel (worldofwarcraft.blizzard.com)'),
    ('starter:video_game:league-of-legends', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/content_organization_live/bdc123b2cae1ff76fea465b287240cab8f3208a7-1200x630.jpg?accountingTag=LoL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (www.leagueoflegends.com)'),
    ('starter:video_game:valorant', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (playvalorant.com)')
  )
  insert into public.item_image_suggestions (item_id, source_url, thumbnail_url, attribution)
  select i.id, g.url, g.url, g.credit
    from g join public.items i on i.external_source = 'admin' and i.external_id = g.xid
   where g.mode = 'copie'
  on conflict (item_id, source_url) do nothing;
  get diagnostics v_n = row_count;
  if v_n <> 38 then raise exception 'suggestions : % sur 38', v_n; end if;

  with g(xid, mode, url, credit) as (values
    ('starter:video_game:super-mario-bros', 'copie', 'https://www.nintendo.com/eu/media/images/migration/games_7/packshot/gameboyadvance_1/other_5/super_mario_bros_small_rdax_90x90_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-64', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMario3DAllstars_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-odyssey', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperMarioOdyssey_Alt01_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-mario-bros-wonder', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_SuperMarioBrosWonder_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-8-deluxe', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_MarioKart8Deluxe_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:mario-kart-world', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/mariokartworld/1x1_NSwitch2_MarioKartWorld_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:super-smash-bros-ultimate', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_SuperSmashBrosUltimate_02_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-ocarina-of-time', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_3ds_26/SQ_3DS_TheLegendofZeldaOcarinaofTime3D_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-breath-of-the-wild', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_u_20/SQ_WiiU_TheLegendOfZeldaBreathOfTheWild_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:the-legend-of-zelda-tears-of-the-kingdom', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_TloZTearsOfTheKingdom_BASE_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:animal-crossing-new-horizons', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_AnimalCrossingNewHorizons_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-bananza', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/donkey_kong_bananza/1x1_NSwitch2_DonkeyKongBananza_Launch_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:wii-sports', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/wii_25/SQ_Wii_WiiSports_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:splatoon-3', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_nswitch_splatoon3_old/1x1_NSwitch_Splatoon3_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:kirby-et-le-monde-oublie', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_KirbyAndTheForgottenLand_onlylogo_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:donkey-kong-country', 'copie', 'https://www.nintendo.com/eu/media/images/05_packshots/games_13/game_boy_advance_1/PS_GBA_DonkeyKongCountry_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:goldeneye-007', 'copie', 'https://www.nintendo.com/eu/media/images/03_teaser_module_1_square/games_3/wii_2/TM_Wii_GoldenEye007_image500w.png', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-rouge-et-bleu', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/virtual_console_nintendo_3ds_8/SQ_3DSVC_PokemonRed_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-ecarlate-et-violet', 'copie', 'https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Scarlet_frFR_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:legendes-pokemon-z-a', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/pokemonlegendsza/1x1_NSwitch2_PokemonLegendsZA_KV_FR_fr_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:just-dance', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/justdancedecadesofhits/1x1_JustDanceDecadesOfHits_Standard_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:pokemon-go', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c4/3e/70/c43e70cc-d9b3-1f8e-9316-65e52b16534f/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:professeur-layton-et-l-etrange-village', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple122/v4/85/e3/62/85e362dc-1b0d-63b6-7e2a-05f702b5273e/AppIcon-1x_U007emarketing-0-7-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:tetris', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/cf/bc/5a/cfbc5a40-4f85-cb0b-6b34-ea55d8823e75/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:pac-man', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1665130/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:minecraft', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/fb/a7/be/fba7bef5-248f-e255-da11-dd06a30e3828/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:roblox', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/05/b8/b8/05b8b8cc-1410-a32b-eb2c-3e24acd99189/AppIcon-0-0-1x_U007epad-0-1-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:genshin-impact', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/15/9e/b1/159eb1a7-fc58-2b43-b330-c5e619a77e2d/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:clash-of-clans', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/01/a1/b9/01a1b9e9-7dd8-8978-8379-0f08843ae829/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:candy-crush-saga', 'copie', 'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/3e/e6/d7/3ee6d7de-cb24-69af-7916-192b0d62e194/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg', 'Icône : App Store'),
    ('starter:video_game:halo-combat-evolved', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/976730/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:tomb-raider', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2478970/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:doom', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2280/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:les-sims', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3314060/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:rocket-league', 'direct', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/252950/library_600x900.jpg', 'Jaquette : Steam'),
    ('starter:video_game:bloodborne', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/0713/WSZqsrnejjt85wYmUqeBQvMQ.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:ghost-of-yotei', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202607/2723/890df32c227f619c5bd80e9f34ba2be53d0fea4b1615adee.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:uncharted-2-among-thieves', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202011/1101/zC3kulm2Ho3ZE38ZUYHW7WMK.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:astro-bot', 'copie', 'https://image.api.playstation.com/vulcan/ap/rnd/202406/0500/8f15268257b878597757fcc5f2c9545840867bc71fc863b1.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:shadow-of-the-colossus', 'copie', 'https://image.api.playstation.com/vulcan/img/rnd/202010/2319/XtqYrG2LWer39eExYBsh9J5x.png', 'Image : site officiel (www.playstation.com)'),
    ('starter:video_game:fortnite', 'copie', 'https://www.nintendo.com/eu/media/images/assets/nintendo_switch_games/fortnite/1x1_Fortnite_20261001_image500w.jpg', 'Image : Nintendo eShop'),
    ('starter:video_game:world-of-warcraft', 'copie', 'https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/bltb5a24e5ab1e2cfb0/6a88e3589b942efdb6f74110/wow-thumbnail-homepage.jpg', 'Image : site officiel (worldofwarcraft.blizzard.com)'),
    ('starter:video_game:league-of-legends', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/content_organization_live/bdc123b2cae1ff76fea465b287240cab8f3208a7-1200x630.jpg?accountingTag=LoL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (www.leagueoflegends.com)'),
    ('starter:video_game:valorant', 'copie', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL?w=1200&h=630&fm=webp&fit=crop&crop=center', 'Image : site officiel (playvalorant.com)')
  )
  update public.items i set status = 'validated', validated_at = now()
    from g where i.external_source = 'admin' and i.external_id = g.xid and i.status = 'draft';
  get diagnostics v_n = row_count;
  if v_n <> 44 then raise exception 'validations : % sur 44', v_n; end if;
end
$jeux$;


-- ═══ C. Images servies par leur vitrine (feu vert de Clément, après le refus du back-office) ═══
-- Le back-office n'accepte plus que des images de Wikimedia Commons (durcissement
-- du 1er décembre 2026) : les 38 images officielles sont servies par leur
-- vitrine, comme les jaquettes Steam, et leur suggestion passe acceptée.
-- Base : « My Bento Pop ».
with s as (
  select x.id, x.item_id, x.source_url, x.attribution
    from public.item_image_suggestions x
    join public.items i on i.id = x.item_id
   where x.status = 'pending'
     and i.external_source = 'admin'
     and i.external_id like 'starter:video_game:%'
     and i.image_url is null
),
u as (
  update public.items i
     set image_url = s.source_url, image_credit = s.attribution
    from s
   where i.id = s.item_id and i.image_url is null
  returning i.id
),
m as (
  update public.item_image_suggestions x
     set status = 'accepted'
    from s
   where x.id = s.id
  returning x.id
)
select (select count(*) from u) as images_posees, (select count(*) from m) as suggestions_acceptees;
