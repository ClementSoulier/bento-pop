-- Affiches et pochettes des items validés sans image (13 décembre 2026, §16 de
-- docs/MON-BENTO-POP-CATALOG.md). Base : « My Bento Pop », ref ggjgktbcqumfxrixcdyx.
--   12 images servies par leur fournisseur : 4 affiches TMDb, 7 pochettes Deezer,
--   1 pochette Cover Art Archive. Les 14 autres images du jour sont passées par le
--   back-office (fiche de l'item, envoi de fichier).
-- Mode d'emploi : A aperçu, B écriture tout ou rien, C contrôle, D retour arrière.
-- Une requête par exécution : l'éditeur SQL n'affiche que le dernier résultat.

-- ════════════════════════════════════════════════════════════════════════
-- A. Aperçu (lecture seule) : attendu 12, trouvé 12
-- ════════════════════════════════════════════════════════════════════════
with d(id, url, credit) as (values
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'https://image.tmdb.org/t/p/w500/sIcv6IiaL6Ad2KGUOdRyJHIZpgC.jpg', 'Affiche : The Movie Database (TMDb)'), -- Nausicaä de la vallée du vent (1984)
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f88fb9b5b64fb71425aed0a70679aba0/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Almarita, La Rue Ketanou
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'https://image.tmdb.org/t/p/w500/5AObtYoyodZluhmJVcidvzzKfiv.jpg', 'Affiche : The Movie Database (TMDb)'), -- Une journée en enfer (1995)
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'https://image.tmdb.org/t/p/w500/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Fleabag (2016)
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'https://image.tmdb.org/t/p/w500/7OP79b0y9vDWOkPEJj9KNh9UVpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Carnets de l'apothicaire (2023)
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f4d581f4b86c869547704d7db9aa2c43/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Clint Eastwood, Gorillaz
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'https://cdn-images.dzcdn.net/images/cover/564dd3853a925bcd433b4e9846e78d09/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Demain, c'est loin, IAM
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'https://cdn-images.dzcdn.net/images/cover/3dc29a565149240729afc08e1f251b46/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Feel Good Inc., Gorillaz
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'https://cdn-images.dzcdn.net/images/cover/707d3d1e231c8caed4506f10ddfb795c/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Hymne à l'amour, Édith Piaf
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'https://cdn-images.dzcdn.net/images/cover/711ac3b763127546a213668a80a55d5b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- NonStop, PASSION
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6baa3ad626e859f67bbddae6528fd949/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Toxicity, System of a Down
    ('ec943282-ac56-4035-bba3-daa53cf8176b'::uuid, 'https://coverartarchive.org/release/b2557432-de53-4a2f-b6f7-95aa3b0e2832/front-500', 'Pochette : Cover Art Archive') -- Fight Together, Namie Amuro
  )
select 12 as attendu, count(*) as trouve
  from d join public.items i on i.id = d.id
 where i.status = 'validated' and i.image_url is null;

-- ════════════════════════════════════════════════════════════════════════
-- B. Écriture (tout ou rien)
-- ════════════════════════════════════════════════════════════════════════
do $illustration$
declare v_n int;
begin
  with d(id, url, credit) as (values
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'https://image.tmdb.org/t/p/w500/sIcv6IiaL6Ad2KGUOdRyJHIZpgC.jpg', 'Affiche : The Movie Database (TMDb)'), -- Nausicaä de la vallée du vent (1984)
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f88fb9b5b64fb71425aed0a70679aba0/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Almarita, La Rue Ketanou
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'https://image.tmdb.org/t/p/w500/5AObtYoyodZluhmJVcidvzzKfiv.jpg', 'Affiche : The Movie Database (TMDb)'), -- Une journée en enfer (1995)
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'https://image.tmdb.org/t/p/w500/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Fleabag (2016)
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'https://image.tmdb.org/t/p/w500/7OP79b0y9vDWOkPEJj9KNh9UVpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Carnets de l'apothicaire (2023)
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f4d581f4b86c869547704d7db9aa2c43/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Clint Eastwood, Gorillaz
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'https://cdn-images.dzcdn.net/images/cover/564dd3853a925bcd433b4e9846e78d09/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Demain, c'est loin, IAM
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'https://cdn-images.dzcdn.net/images/cover/3dc29a565149240729afc08e1f251b46/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Feel Good Inc., Gorillaz
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'https://cdn-images.dzcdn.net/images/cover/707d3d1e231c8caed4506f10ddfb795c/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Hymne à l'amour, Édith Piaf
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'https://cdn-images.dzcdn.net/images/cover/711ac3b763127546a213668a80a55d5b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- NonStop, PASSION
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6baa3ad626e859f67bbddae6528fd949/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Toxicity, System of a Down
    ('ec943282-ac56-4035-bba3-daa53cf8176b'::uuid, 'https://coverartarchive.org/release/b2557432-de53-4a2f-b6f7-95aa3b0e2832/front-500', 'Pochette : Cover Art Archive') -- Fight Together, Namie Amuro
  )
  update public.items i set image_url = d.url, image_credit = d.credit
    from d where i.id = d.id and i.status = 'validated' and i.image_url is null;
  get diagnostics v_n = row_count;
  if v_n <> 12 then raise exception 'images posées : % sur 12, rien n''est écrit', v_n; end if;
end
$illustration$;

-- ════════════════════════════════════════════════════════════════════════
-- C. Contrôle (lecture seule) : 12 posées
-- ════════════════════════════════════════════════════════════════════════
with d(id, url, credit) as (values
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'https://image.tmdb.org/t/p/w500/sIcv6IiaL6Ad2KGUOdRyJHIZpgC.jpg', 'Affiche : The Movie Database (TMDb)'), -- Nausicaä de la vallée du vent (1984)
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f88fb9b5b64fb71425aed0a70679aba0/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Almarita, La Rue Ketanou
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'https://image.tmdb.org/t/p/w500/5AObtYoyodZluhmJVcidvzzKfiv.jpg', 'Affiche : The Movie Database (TMDb)'), -- Une journée en enfer (1995)
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'https://image.tmdb.org/t/p/w500/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Fleabag (2016)
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'https://image.tmdb.org/t/p/w500/7OP79b0y9vDWOkPEJj9KNh9UVpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Carnets de l'apothicaire (2023)
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f4d581f4b86c869547704d7db9aa2c43/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Clint Eastwood, Gorillaz
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'https://cdn-images.dzcdn.net/images/cover/564dd3853a925bcd433b4e9846e78d09/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Demain, c'est loin, IAM
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'https://cdn-images.dzcdn.net/images/cover/3dc29a565149240729afc08e1f251b46/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Feel Good Inc., Gorillaz
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'https://cdn-images.dzcdn.net/images/cover/707d3d1e231c8caed4506f10ddfb795c/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Hymne à l'amour, Édith Piaf
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'https://cdn-images.dzcdn.net/images/cover/711ac3b763127546a213668a80a55d5b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- NonStop, PASSION
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6baa3ad626e859f67bbddae6528fd949/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Toxicity, System of a Down
    ('ec943282-ac56-4035-bba3-daa53cf8176b'::uuid, 'https://coverartarchive.org/release/b2557432-de53-4a2f-b6f7-95aa3b0e2832/front-500', 'Pochette : Cover Art Archive') -- Fight Together, Namie Amuro
  )
select count(*) as posees,
       (select count(*) from public.items where status = 'validated' and image_url is null) as encore_sans_image
  from d join public.items i on i.id = d.id and i.image_url = d.url and i.image_credit = d.credit;

-- ════════════════════════════════════════════════════════════════════════
-- D. Retour arrière : retire les images encore en place
-- ════════════════════════════════════════════════════════════════════════
do $annuler$
declare v_n int;
begin
  with d(id, url, credit) as (values
    ('da5b6400-ec36-4e24-93dc-ce2fc6653211'::uuid, 'https://image.tmdb.org/t/p/w500/sIcv6IiaL6Ad2KGUOdRyJHIZpgC.jpg', 'Affiche : The Movie Database (TMDb)'), -- Nausicaä de la vallée du vent (1984)
    ('b7addbeb-338a-4d7a-973a-914e1804a10a'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f88fb9b5b64fb71425aed0a70679aba0/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Almarita, La Rue Ketanou
    ('02cc0201-ec37-448e-b49c-41144ab7710e'::uuid, 'https://image.tmdb.org/t/p/w500/5AObtYoyodZluhmJVcidvzzKfiv.jpg', 'Affiche : The Movie Database (TMDb)'), -- Une journée en enfer (1995)
    ('b274a7c5-9e45-462b-9088-f0191afddee8'::uuid, 'https://image.tmdb.org/t/p/w500/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Fleabag (2016)
    ('385e23c5-93ab-40be-b5fe-d9352cc4605b'::uuid, 'https://image.tmdb.org/t/p/w500/7OP79b0y9vDWOkPEJj9KNh9UVpc.jpg', 'Affiche : The Movie Database (TMDb)'), -- Les Carnets de l'apothicaire (2023)
    ('bb2c15ce-bb2c-4b40-bf19-1156796ca35f'::uuid, 'https://cdn-images.dzcdn.net/images/cover/f4d581f4b86c869547704d7db9aa2c43/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Clint Eastwood, Gorillaz
    ('6fa72e00-e790-4958-a65c-c06c24afec2e'::uuid, 'https://cdn-images.dzcdn.net/images/cover/564dd3853a925bcd433b4e9846e78d09/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Demain, c'est loin, IAM
    ('1f204b90-04f1-4683-8aeb-89b1536f0770'::uuid, 'https://cdn-images.dzcdn.net/images/cover/3dc29a565149240729afc08e1f251b46/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Feel Good Inc., Gorillaz
    ('35614dc4-7717-4d13-984e-a79ab29501e9'::uuid, 'https://cdn-images.dzcdn.net/images/cover/707d3d1e231c8caed4506f10ddfb795c/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Hymne à l'amour, Édith Piaf
    ('08f7ae4b-e01a-4251-b04a-966fac5b8ecb'::uuid, 'https://cdn-images.dzcdn.net/images/cover/711ac3b763127546a213668a80a55d5b/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- NonStop, PASSION
    ('d92d5eba-0682-4119-977a-7d24711f1c36'::uuid, 'https://cdn-images.dzcdn.net/images/cover/6baa3ad626e859f67bbddae6528fd949/1000x1000-000000-80-0-0.jpg', 'Pochette : Deezer'), -- Toxicity, System of a Down
    ('ec943282-ac56-4035-bba3-daa53cf8176b'::uuid, 'https://coverartarchive.org/release/b2557432-de53-4a2f-b6f7-95aa3b0e2832/front-500', 'Pochette : Cover Art Archive') -- Fight Together, Namie Amuro
  )
  update public.items i set image_url = null, image_credit = null
    from d where i.id = d.id and i.image_url = d.url;
  get diagnostics v_n = row_count;
  raise notice 'images retirées : %', v_n;
end
$annuler$;
