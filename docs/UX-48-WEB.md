# Chantier 48 · Le web

> Spécification et planification écrites dans la nuit du 11 au 12 décembre
> 2026, à partir de la tête du 45 (`3c4b072`, `feat/ux-45-codes`, pas encore
> fusionnée) et de lectures de la production en lecture seule, projet « My
> Bento Pop ». Aucune écriture en production.
>
> **Ce que demande la roadmap** ([`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md),
> chantier 48, jalon B) : l'album sur la page d'un compte de bento-pop.com,
> l'image de partage d'une boîte complète, la page `/vignette/…` sans l'app.
> Écrans w01 à w03 livrés le 7 décembre, recalés sur le vrai site (D41 à
> D43 de la roadmap). Effort S, sortie par redéploiement du site.
>
> **Planifié en l'absence de Clément**, sur sa consigne du 11 décembre au
> soir : « continue tout ce que tu peux sans moi, en enchaînant un maximum
> de développement (je suis tes recommandations) ». Chaque point qu'il
> aurait tranché en QCM est pris à l'option recommandée et marqué
> **(à relire)** au §14 : il peut en changer chacun à son retour, rien
> n'étant en production.
>
> Cf. [le chantier 43](./UX-43-ALBUM-VIGNETTES.md) pour le catalogue, la
> boîte et le cadre de la vignette ; [le chantier 45](./UX-45-CODES.md) pour
> les codes et le lien `/vignette/…` ; [le chantier 42](./UX-42-SUCCES-VISIBLES.md)
> pour la section « Succès » du site, que « Sa collection » imite.

---

## 1. Intention

### 1.1 Le besoin

Dans l'app, la page d'un autre compte montre sa collection (v10). Sur
bento-pop.com, la page d'un compte montre son bento, ses succès et ses
autres bentos, mais pas encore sa collection : c'est le premier écran du
48 (w01). Les deux autres servent les liens qui sortent de l'app :

- **w03** : le lien `bento-pop.com/vignette/<code>`, imprimé en QR sur une
  carte ou posé sous une vidéo, ouvre l'app quand elle est installée
  (build 2.5). Sinon, il ouvre cette page, qui dit quoi faire : installer
  l'app, garder son compte, saisir le code.
- **w02** : l'aperçu de lien d'une boîte complète partagée.

### 1.2 Mesuré le 12 décembre 2026, en production

- **139 profils, dont 11 comptes gardés.**
- **La collection est éteinte** ; une seule série, « Les Popys », en
  brouillon, 9 vignettes ; aucun exemplaire donné.
- Le site lit déjà la base de l'app pour la page d'un compte : le bento,
  les visites, les abonnés, les réseaux et les succès.

### 1.3 Ce qui rend le chantier simple

- **La base a tout prévu au 43** : `collection_catalogue(p_owner)` et
  `account_collection_of(p_user)` sont ouvertes aux visiteurs, « la
  collection d'un autre (v10) et celle du site (48) ». La seconde ne rend
  rien pour un compte pas gardé, et toutes deux ne rendent rien collection
  éteinte. Le 45 y a ajouté les cases d'épisode à venir, masquées aux
  visiteurs. **Aucune migration.**
- **Le paquet partagé** `@bento-pop/supabase-mobile/bento` lit déjà le
  catalogue (`parseCollectionCatalogue`) et donne les libellés (« 23
  vignettes sur 42 », « 7/9 », ceux du lecteur d'écran), pour l'app, le
  back-office et le site.
- **Le dessin existe en web** : le back-office dessine la vignette et la
  boîte au cadre du design (`lib/vignette/core.ts`, `app/vignette.css`,
  `VignetteFrame`), repris du noyau que le design a livré « pour l'app, le
  back-office, le site et l'impression ».
- **La section « Succès » du site** (42) est le modèle de « Sa
  collection » : même intitulé, même compte à droite, même carte crème.

## 2. Objectif et critères de succès

1. Sur la page d'un compte gardé, collection allumée, « Sa collection »
   suit « Succès » : « 31 vignettes sur 42 », la barre, les boîtes
   complètes, puis l'étagère, trois boîtes par rangée sur ordinateur, deux
   sur téléphone (w01).
2. « Compose le tien » gagne sa phrase sur les vignettes, collection
   allumée seulement.
3. `bento-pop.com/vignette/<code>` affiche la page w03 : le dos d'une
   vignette, « Une vignette t'attend », les trois étapes, le code en grand
   et « Copier le code ».
4. Une boîte complète a son adresse sur le site, avec son aperçu de lien
   1200 × 630 (w02) ; « Partager la boîte » s'en sert quand l'image ne part
   pas.
5. Collection éteinte, le site est exactement celui d'aujourd'hui, sauf la
   page `/vignette/…`, qui n'existait pas.
6. Rien ne change pour la 2.0.0 : aucun lien qu'elle ouvre ne mène à un
   écran qu'elle ne connaît pas.

## 3. Périmètre

**Dans le 48 :**

- w01 : « Sa collection » et la phrase de « Compose le tien » ;
- w03 : la page `/vignette/<code>` ;
- w02 : la page d'une boîte complète et son aperçu de lien ; le repli de
  « Partager la boîte » dans l'app (2.5) ;
- le dessin de la vignette et de la boîte, partagé entre le back-office et
  le site ;
- les tests et la recette au navigateur.

**Hors du 48 :**

- **les badges officiels d'Apple et de Google** (D42 de la roadmap) : leurs
  fichiers viennent des kits d'Apple et de Google, que Clément télécharge
  (D2) ; d'ici là, les boutons du site restent ceux d'aujourd'hui. Posés
  le 14 décembre 2026, voir la fin de ce document ;
- **la déclaration de `/vignette/*` dans le fichier d'association d'iOS**
  (`apple-app-site-association`) : au 49, avec la sortie de la 2.5 (D6) ;
- la carte imprimée et sa page (46), l'échange (47).

## 4. Ce que disent le code et la base

### 4.1 La base de l'app

- `collection_catalogue(p_owner uuid)` : les séries sorties, et les
  retirées chez qui en possède une vignette, avec leurs vignettes ; rien
  collection éteinte. Les cases d'épisode à venir y sont masquées
  (`vignette_hidden`) pour qui n'est pas de l'équipe.
- `account_collection_of(p_user uuid)` : ce que possède un compte, par
  vignette (`copies`, `first_obtained_at`) ; rien pour un compte pas gardé,
  rien collection éteinte.
- Les images des vignettes sont sur le Supabase du site (bucket
  `vignettes`, public), servies par bento-pop.com. Le contenu « photo
  pleine » (43, lot 4 bis) est à connaître du site.

### 4.2 Le site

- **La page d'un compte** (`src/app/u/[pseudo]/page.tsx`) : rendue au
  serveur, revalidée toutes les 5 minutes, elle lit en parallèle les
  visites, les abonnés, les réseaux et les succès
  (`src/lib/bento/queries.ts`, client anonyme de la base de l'app). Une
  fonction absente répond comme vide (`MISSING_FUNCTION`), la page tient
  sans la migration d'un chantier.
- **L'ordre de la page** (`BentoPublishedView`) : l'identité, le bento,
  « Compose le tien » (`BentoCallToAction`, deux boutons maison vers les
  stores), les pourquoi, les crédits, « Succès » (`BentoAchievements`),
  « Ses autres bentos », « Signaler ce bento ».
- **Les aperçus de lien** : `opengraph-image.tsx` par route, en
  `ImageResponse`, Gasoek One lue sur le disque et convertie en JPEG par
  sharp ; chaque route d'image déclare sa police dans
  `outputFileTracingIncludes` (`next.config.ts`), sinon la build autonome
  ne l'embarque pas.
- **Les boutons des stores** : deux boutons maison (`StampLink`), sans
  lecture de l'agent du navigateur, pour garder la page en cache
  (`lib/bento/stores.ts`). Aucun badge officiel dans le dépôt.
- **Les tests** : `tsx --test` sur `src/**/*.test.ts` ; l'e2e construit le
  site contre un bouchon de PostgREST (`e2e/stub.ts`, port 4599), qui
  répond 404 à une fonction qu'il ne connaît pas.
- **Les liens de l'app** : le fichier d'association d'iOS déclare `/u/*`
  seulement ; l'app Android 2.0.0 prend `/u/`, la 2.5 aussi `/vignette/`
  (45, lot 4).

### 4.3 L'app

- « Partager la boîte » (43, D38) partage une image au format story ;
  quand la capture échoue ou qu'aucune feuille de partage n'existe, elle se
  replie sur l'adresse du profil (`shareCollectionImage`).

## 5. Le design

Écrans `docs/design-2-5/ecrans/png/w01-page-compte-ordinateur.png`,
`w01-page-compte-mobile.png`, `w02-apercu-lien.png`,
`w03-page-vignette.png` ; règles au chantier 48 de
[`LISEZMOI-2-5.md`](./design-2-5/LISEZMOI-2-5.md).

- **w01** : « Sa collection » juste après « Succès », dans une carte crème
  comme elle : « 31 vignettes sur 42 », la barre, « 2 boîtes complètes »,
  puis l'étagère. Pas de bouton. La phrase de « Compose le tien » :
  « Garde ton compte, et tu gagnes aussi des vignettes : une capsule par
  semaine, les codes de l'émission, les éditions et les salons. »
  Depuis le 17 décembre 2026 : « … une capsule par semaine, et une de plus à
  chaque succès. » Les codes, les salons et les vignettes d'édition ne sont pas
  ouverts au lancement : la phrase ne promet que ce qui se gagne dès le premier jour.
- **w03** : aux couleurs du site, même en-tête et même pied de page ; le
  dos de la vignette, « Une vignette t'attend », trois étapes (installer,
  garder son compte, saisir le code), le code en grand avec « Copier le
  code » en secondaire, et l'encadré : le lien ne survit pas à
  l'installation, le code ne marche qu'une fois. Pas de lien différé (D43
  de la roadmap).
- **w02** : la boîte complète, le logo, « Boîte complète », le nom de la
  série, « 5 sur 5 dans la collection de @theo.pixel », l'adresse du
  profil. Ni doubles ni « Nouvelle ».

## 6. La collection sur la page d'un compte (w01)

- **La lecture** : `readCollection(userId)` lit ensemble
  `collection_catalogue(p_owner)` et `account_collection_of(p_user)`, comme
  `readAchievements`. Une erreur ou une fonction absente donne une
  collection vide, la page ne change pas.
- **L'album** : la fonction de l'app qui fait l'album (`buildAlbum`, sans
  React ni réseau) passe dans le paquet partagé, pour que l'app et le site
  comptent de la même façon : une série retirée sans vignette ne paraît
  pas, une boîte est complète quand toutes ses cases sont obtenues.
- **Quand la section paraît** : collection allumée, compte gardé, au moins
  une vignette (D3, qui reprend D31 du 43 : « une carte « 0 vignette »
  n'apprend rien au visiteur »). Sinon rien, comme « Succès » sans succès.
- **L'étagère** : chaque boîte au dessin du back-office, son nom et sa
  progression (« 4/6 », ou « Complète » avec la coche) ; une boîte
  complète montre son couvercle, les autres leurs cases, vides ou pleines.
  Trois par rangée sur ordinateur, deux sur téléphone. Les cases d'épisode
  à venir restent des silhouettes, comme la base les rend.
- **Le lecteur d'écran** : la section « Sa collection », « 31 vignettes
  sur 42 », chaque boîte lue par son libellé du paquet partagé (« Les
  Popys, 7 vignettes sur 9 »).
- **« Compose le tien »** : sa phrase sur les vignettes, collection allumée
  seulement (D4). Le site le sait sans appel de plus : le catalogue est
  vide collection éteinte.

## 7. La page d'une vignette (w03)

- **L'adresse** : `/vignette/<code>`. Le code est nettoyé comme dans l'app
  (`codeFromLink` du 45 : décodé, majuscules, sans espace ni tiret, 4 à 12
  signes). Cette règle passe dans le paquet partagé, l'app et le site la
  lisent au même endroit. Un code mal formé mène à la page 404.
- **Aucune lecture de la base** (D1) : la page ne vérifie pas le code. Le
  site n'a pas de session, donc pas de plafond d'essais par compte : une
  page qui dirait la série d'un code rendrait la liste des codes
  devinable, contre D11 et D12 du 45. Le dos est donc celui d'une vignette
  anonyme (le logo, « Une vignette t'attend »), sans série ni rareté ; la
  phrase dit « Une vignette à garder dans l'app Mon Bento Pop. ». L'app,
  elle, dit la vérité dès que le code est saisi.
- **Le code** s'écrit en grand, par groupes de quatre quand il en a huit
  (« K7MX-2QPA »), tel quel sinon (« RAMUNE ») ; « Copier le code » le
  copie sans le tiret, et dit « Code copié » à l'écran et au lecteur
  d'écran.
- **Les étapes** : 1. Installe Mon Bento Pop (les boutons des stores) ; 2. Garde ton compte ; 3. Saisis ce code (« Dans l'app : Collection, puis
  « J'ai un code » »).
- **Le bouton du store** : les deux sur ordinateur ; sur téléphone,
  seulement celui du téléphone, lu dans l'agent du navigateur au rendu.
- **Pas indexée** (`noindex`), jamais dans le plan du site ; son aperçu de
  lien est celui du site, sans le code dans le titre.
- **Pas de « Ouvrir dans l'app »** avant le 49 (D11) : la 2.0.0 ne connaît
  pas `/vignette/…`, le lien l'ouvrirait sur un écran d'erreur. La bannière
  de Safari ouvre l'app sans adresse ; la personne saisit le code.

## 8. La boîte partagée (w02)

- **L'adresse** : `/boite/<pseudo>/<série>`, hors de `/u/` (D5). Le
  fichier d'association d'iOS déclare `/u/*` et l'app Android prend
  `/u/` : une adresse sous `/u/` ouvrirait la 2.0.0 sur un écran qu'elle ne
  connaît pas.
- **La page** : rendue au serveur, revalidée toutes les 5 minutes. Pour une
  boîte complète d'un compte gardé : son nom, « Boîte complète », « 5 sur
  5 dans la collection de @theo.pixel », la boîte ouverte, « Voir sa
  collection » vers la page du compte, et « Compose le tien ». Une boîte
  pas complète, un compte pas gardé, la collection éteinte : la page 404.
  Un compte gardé sans bento publié a sa boîte aussi, sans « Voir sa
  collection » : sa page ne la montre pas.
- **L'aperçu de lien** : `opengraph-image.tsx` de la route, 1200 × 630,
  d'après w02 ; ni doubles ni « Nouvelle ».
- **Dans l'app (2.5)** : le repli de « Partager la boîte » partage cette
  adresse plutôt que celle du profil (D10, qui amende D38 du 43). L'image
  story reste le partage normal.
- **Le bouton du store** de la page w03 lit l'agent du navigateur : la page
  est rendue à chaque visite, ce qui ne coûte rien, elle ne lit pas la
  base. La page d'un compte, elle, garde ses deux boutons et son cache.

## 9. Le dessin partagé

Le noyau du back-office (`apps/admin/src/lib/vignette/core.ts`) et sa
feuille (`apps/admin/src/app/vignette.css`) passent dans `@bento-pop/ui`
(`vignette/core.ts`, `vignette/vignette.css`), que le back-office et le
site importent (D7). Un seul dessin, celui du design, au lieu de deux
copies qui divergeraient. Le back-office ne change pas d'un pixel : ses
écrans de collection se comparent avant et après.

## 10. Compatibilité et mise en service

- **Aucune migration**, aucune variable nouvelle.
- **Collection éteinte** (la production aujourd'hui) : la page d'un compte
  et « Compose le tien » ne changent pas ; `/boite/…` répond 404 ;
  `/vignette/…` s'affiche, ce qui est voulu : la 2.0.0 ne prend pas ce
  lien.
- **La 2.0.0** : les liens qu'elle ouvre ne changent pas (`/u/*`).
- **L'ordre** : le 45 fusionné d'abord (cette branche part de lui), puis la
  PR du 48 ; à la fusion, le site et le back-office se reconstruisent
  seuls. Vérifier en lecture la page d'un compte et `/vignette/TEST` en
  production, collection éteinte. Un accord de Clément à chaque étape.
- **Au 49** : `/vignette/*` dans le fichier d'association d'iOS, avec la
  sortie de la 2.5.

## 11. Le banc

- La pile locale de l'app (c42), collection allumée, une série complète et
  une incomplète, un compte gardé, un compte pas gardé ; le site en
  développement contre elle.
- Les e2e du site (`apps/landing/e2e`), étendus à « Sa collection », à
  `/vignette/…` et à `/boite/…` ; le bouchon apprend
  `collection_catalogue` et `account_collection_of`, et garde un compte
  « avant la migration » qui ne les a pas.
- Chromium et WebKit, ordinateur et téléphone, zoom à 200 % ; VoiceOver de
  Safari sur le simulateur iPhone.

## 12. Les lots

Enchaînés sans validation intermédiaire, sur la consigne du 11 décembre ;
les captures de chaque lot sont à relire au retour de Clément.

1. **Le dessin partagé et la collection sur la page d'un compte** :
   `@bento-pop/ui/vignette`, le back-office sur lui (comparé au pixel),
   `buildAlbum` dans le paquet partagé, `readCollection`, « Sa
   collection », la phrase de « Compose le tien » ; tests, e2e, captures.
2. **La page d'une vignette** : la règle du code dans le paquet partagé,
   `/vignette/<code>`, « Copier le code », le bouton du store selon le
   téléphone ; tests, e2e, captures.
3. **La boîte partagée** : `/boite/<pseudo>/<série>`, son aperçu de lien,
   le repli de « Partager la boîte » dans l'app ; tests, e2e, captures.
4. **La recette d'ensemble** : Chromium et WebKit, téléphone et
   ordinateur, 200 %, VoiceOver ; collection éteinte puis allumée ; la CI
   rejouée en local.

## 13. Définition de terminé

1. « Sa collection » paraît sur la page d'un compte gardé qui a des
   vignettes, collection allumée, et nulle part ailleurs.
2. La phrase de « Compose le tien » suit la collection.
3. `/vignette/<code>` montre w03, sans lire la base ; un code mal formé
   donne 404.
4. `/boite/<pseudo>/<série>` montre une boîte complète et son aperçu
   1200 × 630 ; tout autre cas donne 404.
5. Le back-office dessine ses vignettes comme avant, au pixel.
6. Collection éteinte, la page d'un compte est identique à aujourd'hui.
7. Lecteur d'écran, 200 %, téléphone et ordinateur ; la CI locale verte.
8. La fusion et la vérification en production, sur les accords de Clément.

## 14. Décisions

| #       | Décision                                                                                                                                                                                                                    |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | La page `/vignette/…` ne lit pas la base : un dos anonyme, sans série ni rareté, pour que le site ne rende pas les codes devinables (D11, D12 du 45). **(à relire)** : w03 montrait la série et la rareté                   |
| **D2**  | Les badges officiels des stores attendent leurs fichiers, téléchargés par Clément depuis les kits d'Apple et de Google ; d'ici là, les boutons d'aujourd'hui. **(à relire)**                                                |
| **D3**  | « Sa collection » ne paraît qu'avec au moins une vignette (D31 du 43)                                                                                                                                                       |
| **D4**  | La phrase sur les vignettes de « Compose le tien » ne paraît que collection allumée, pour ne rien promettre avant la 2.5                                                                                                    |
| **D5**  | L'adresse d'une boîte partagée est `/boite/<pseudo>/<série>`, hors de `/u/`, que la 2.0.0 ouvre                                                                                                                             |
| **D6**  | `/vignette/*` entre dans le fichier d'association d'iOS au 49, avec la sortie de la 2.5 : déclaré plus tôt, il ouvrirait la 2.0.0 sur un écran qu'elle ne connaît pas                                                       |
| **D7**  | Le dessin de la vignette et de la boîte passe du back-office à `@bento-pop/ui`, partagé avec le site ; le back-office ne change pas                                                                                         |
| **D8**  | `buildAlbum` et la règle du code d'un lien passent dans `@bento-pop/supabase-mobile/bento`, lus par l'app et le site                                                                                                        |
| **D9**  | Les quatre lots s'enchaînent sans validation intermédiaire, sur la consigne de Clément du 11 décembre ; tout se relit à son retour, rien ne part en production sans son accord                                              |
| **D10** | Le repli de « Partager la boîte » partage l'adresse de la boîte, `/boite/<pseudo>/<série>`, et non plus celle du profil (amende D38 du 43). **(à relire)**                                                                  |
| **D11** | La page `/vignette/…` n'a ni « Ouvrir dans l'app » ni l'adresse dans la bannière de Safari avant le 49 : la 2.0.0 s'ouvrirait sur un écran d'erreur. **(à relire)**                                                         |
| **D12** | Dans `/boite/<pseudo>/<série>`, la série est son identifiant, comme l'écran d'une boîte dans l'app : l'adresse survit à un changement de nom. Un nom lisible dans l'adresse demanderait une colonne de plus. **(à relire)** |
| **D13** | La page d'une boîte ne s'indexe pas : c'est une page de partage, la page du compte garde sa propre règle. **(à relire)**                                                                                                    |

## 15. Livraisons

### Lot 1, le dessin partagé et « Sa collection » (12 décembre 2026)

- **Le dessin partagé** : le noyau et la feuille du back-office passent dans
  `@bento-pop/ui` (`@bento-pop/ui/vignette`, `@bento-pop/ui/vignette.css`),
  avec la conversion d'une vignette de la base vers le dessin
  (`toCoreVignette`). Le paquet dépend désormais de
  `@bento-pop/supabase-mobile` (trois lignes au fichier de verrouillage). Le
  back-office les importe de là, sans rien changer : la feuille est identique
  hors commentaires, et l'ancien noyau et le nouveau rendent le même HTML sur
  402 vignettes et boîtes comparées (contenus, raretés, faces, cases vides,
  tailles, couvercles).
- **L'album partagé** : `Holding`, `parseAccountCollection`,
  `holdingsFromAccount`, `copiesBadge` et `buildAlbum` passent de l'app au
  paquet partagé ; l'app les réexporte, ses écrans ne changent pas (1 652
  tests verts).
- **Le site** : `readCollection` lit le catalogue et ce que possède le compte
  avec les succès ; `siteCollection` (`lib/bento/collection.ts`) les compte
  par `buildAlbum`. Les cases à venir, masquées par la base, prennent un nom
  simple pour garder leur boîte. « Sa collection » (`BentoCollection`) suit
  « Succès », sur les deux routes d'un compte ; « Compose le tien » gagne sa
  phrase collection allumée.
- **L'étagère** : chaque boîte au dessin du design, en petit, couvercle fermé
  quand elle est complète, sans doubles ni « Nouvelle ». Le dessin se mesure
  en points fixes (140) ; `zoom` le cale sur sa colonne, par paliers de
  largeur (`BentoCollection.module.css`) : mesuré de 320 à 1 440 points, la
  boîte remplit sa colonne à un point près (8 points de jeu à 430), sans
  débordement. Les images des vignettes passent par l'optimiseur du site.
- **Le lecteur d'écran** : l'intitulé « Sa collection », « 20 vignettes sur
  25 », « 2 boîtes complètes », puis chaque boîte par son libellé, « La
  bande, 5 vignettes sur 5, complète » ; le dessin est muet.
- **Vérifié sur le banc** (pile locale c42, `~/.cache/bento-recette/c48`,
  `banc.sql` et son retour `banc-retour.sql`) : un compte gardé, deux boîtes
  complètes, deux incomplètes et une vide ; collection allumée, la section et
  la phrase ; compte pas gardé, la phrase seule ; collection éteinte, ni l'une
  ni l'autre, pour les deux comptes. Captures téléphone et ordinateur dans
  `~/.cache/bento-recette/c48/lot1`.
- **Tests** : 6 unitaires sur `siteCollection` ; le bouchon de l'e2e apprend
  les deux fonctions et un compte d'avant la migration du 43
  (`avant.quarantehuit`) ; 3 e2e de plus, 98 sur 98.

### Lot 2, la page d'une vignette (12 décembre 2026)

- **La règle du code** : `normalizeCodeInput`, `codeFromLink`,
  `codeDisplay`, `codeSpokenValue` et leurs bornes passent de l'app au
  paquet partagé ; l'app les réexporte, ses tests ne changent pas.
- **La page** `src/app/vignette/[code]/page.tsx` : le dos d'une vignette
  anonyme (le dessin du design, sans la pastille de rareté), « Une vignette
  t'attend », l'encadré, les trois étapes, le code en grand (« K7MX-2QPA »,
  lu signe par signe) et « Copier le code ». Rendue à chaque visite, sans
  lire la base ; un code mal formé donne 404, un lien mal encodé est refusé
  par Next (400). Pas indexée, le code jamais dans l'en-tête.
- **Les stores** : celui du téléphone (iPhone, Android), les deux ailleurs,
  par l'agent du navigateur (`storeChoice`). Les boutons d'aujourd'hui en
  attendant les badges officiels (D2), posés le 14 décembre 2026.
- **« Copier le code »** copie le code sans tiret ; sans presse-papiers, il
  copie une sélection, que les navigateurs intégrés laissent souvent passer ;
  sinon il dit de le recopier. « Code copié » se lit au lecteur d'écran par
  une zone polie. Vu au banc : la copie par sélection a pris le relais.
- **Tests** : 3 unitaires (le code, les stores) ; 4 e2e (le code nettoyé
  sans lecture de la base, l'en-tête, les 404, le store du téléphone).
  Captures dans `~/.cache/bento-recette/c48/lot2`.

### Lot 3, la boîte partagée (12 décembre 2026)

- **L'adresse** : `sharedBoxPath`, dans le paquet partagé, pour que l'app
  partage ce que le site sert. La série par son identifiant (D12). Une
  autre casse et un ancien pseudo redirigent vers la bonne adresse.
- **La page** `src/app/boite/[pseudo]/[serie]/page.tsx` : « Boîte
  complète », le nom, « 5 sur 5 dans la collection de @theo.pixel », la
  boîte ouverte au dessin du design, « Voir sa collection », « Compose le
  tien ». Revalidée toutes les 5 minutes, pas indexée (D13).
- **L'aperçu de lien** (w02) : 1200 × 630, en JPEG. Satori ne lit pas la
  feuille du dessin : la boîte est redessinée à la même géométrie, de 1 à 9
  cases, avec les teintes et les pictogrammes du noyau. Les cinq contenus
  d'une vignette y sont ; les images viennent du Supabase du site, ajouté
  aux hôtes permis. Un échec rend l'image de marque, partagée avec l'aperçu
  d'un compte. Vu au banc
  avec une photo pleine, une photo posée comme une détourée, une image 16:9
  et des répliques ; les grandes cases portent leur nom, comme le dessin.
- **L'app** : le repli de « Partager la boîte » partage l'adresse de la
  boîte (D10), pour un compte gardé seulement ; les autres et une vignette
  seule partagent le profil, comme avant. L'image reste le partage normal.
- **Tests** : 7 unitaires, 5 e2e. Captures et aperçus dans
  `~/.cache/bento-recette/c48/lot3`.

### Lot 4, la recette d'ensemble (12 décembre 2026)

- **Corrigé, à 320 points** : le titre de la page d'une vignette et un code
  long (jusqu'à 12 signes) sortaient de l'écran. Le dos se réduit sous 375
  points, et le code prend la taille qui tient sur une ligne, d'après son
  nombre de signes (`page.module.css`). Le défaut échappait à la mesure du
  défilement horizontal, que la page coupe : on mesure désormais le bord du
  texte lui-même.
- **Corrigé, au lecteur d'écran** : React fait un texte par variable, et
  Safari les présentait un par un (« 20 », « vignette », « 25 »). Les
  phrases de « Sa collection », d'une boîte et des étapes tiennent chacune
  dans un seul texte ; « , complète » est lu avec sa boîte. La légende cachée
  d'une boîte, qui répétait la phrase du haut, est retirée.
- **Les écrans** : Chromium à 320, 360, 390, 640, 768 et 1 024 points ; la
  largeur de 640 points vaut un écran de 1 280 agrandi à 200 %. Aucun texte
  ne dépasse.
- **Safari**, sur le simulateur iPhone SE : les trois pages, le bouton de
  l'App Store seul, « Copier le code », et le presse-papiers relu
  (`K7MX2QPA`). L'ordre et les libellés ont été relevés avec `idb`, dans
  l'arbre que VoiceOver lit ; **VoiceOver lui-même n'a pas été écouté**.
- **Au clavier** : « Copier le code » montre le contour du site.
- **Collection éteinte** : « Sa collection » et la phrase de « Compose le
  tien » disparaissent, `/boite/…` donne 404, son aperçu devient l'image de
  marque, `/vignette/…` reste. Rallumée, tout revient.
- **L'app** : le repli de « Partager la boîte », forcé le temps du contrôle
  sur la build de développement iOS, partage bien
  `bento-pop.com/boite/<pseudo>/<série>`, que le site du banc sert.
- **La 2.0.0** : ce chantier ne touche ni au fichier d'association d'iOS ni
  aux liens d'Android. `/vignette/` côté Android vient du 45, et n'existe
  que dans une build 2.5.
- **En cache depuis le 12 décembre** : il manquait `generateStaticParams`,
  même vide, et chaque visite relisait la base. Trouvé au 49 ; l'e2e tient
  désormais la deuxième visite à zéro lecture.
- **Les lectures** : une boîte trouvée coûte 3 lectures de la base. Une
  redirection ou une page introuvable fait les siennes deux fois, comme
  `/u/<ancien pseudo>` avant ce chantier ; l'e2e qui compte les lectures de
  `/vignette/…` passe donc avant ceux de la boîte.
- **La CI rejouée en local** : lint, types et tests de tout le dépôt, 408
  tests du site, 107 e2e, la build du site et celle du back-office, verts.

### La mise en service (13 décembre 2026)

- **`main` reporté**, sans conflit : la saison d'un épisode (PR #181), les
  comptes du back-office (PR #179), la récupération d'un compte (PR #180) et
  la newsletter (PR #182).
- **Rejoué sur l'ensemble** : lint, types, tests et builds de tout le dépôt
  (1 657 tests de l'app, 572 du back-office, 408 du site), puis 108 e2e,
  verts.
- **L'image du back-office** : `@bento-pop/ui` dépend désormais de
  `@bento-pop/supabase-mobile`, dont le `Dockerfile` ne copie pas le
  manifeste à sa première étape. Ses deux étapes rejouées dans une copie
  propre : pnpm pose le lien, la copie des sources le remplit, la build
  passe. Rien à changer.
- **En production, en lecture** : la clé anonyme peut lire
  `collection_catalogue` et `account_collection_of` ; collection éteinte.

### Les badges officiels (14 décembre 2026)

Ce que D2 attendait. Les deux boutons texte laissent la place aux badges
d'Apple et de Google sur les cinq pages qui en portaient : un compte, un
compte introuvable, une boîte partagée, une vignette, un échange.

- **Les fichiers** : `packages/brand/assets/stores/`, en français, posés
  tels quels. Apple par son outil (« Télécharger dans l'App Store », noir) ;
  Google par le Partner Marketing Hub (« Disponible sur Google Play »), dont
  l'engagement d'usage a été accepté avec l'accord de Clément.
- **Leurs règles** : Apple d'abord, 40 px de haut au moins, Google à la même
  hauteur ou plus grand, un quart de leur hauteur de vide autour, ni ombre,
  ni rotation, ni animation, ni autre couleur. Google ne demande pas de
  validation sous un million d'affichages estimés ; au-delà, ou pour la
  télévision et l'affichage, il faut la lui demander.
- **Un seul composant**, `StoreBadges` : 40 px côte à côte sur un téléphone,
  48 px dès 430 points, et 48 px pour un badge seul. Sous 360 points, ils
  s'empilent.
- **La mention des marques**, une fois par page, sous le contenu
  (`StoreTrademarks`) : la phrase de Google sort de son générateur, celle
  d'Apple suit le modèle de ses règles.
- **Vérifié** : cinq pages à dix largeurs, de 320 à 1 440 points, mesurées
  dans Chromium ; un compte et une vignette dans le moteur de Safari. L'e2e
  tient l'ordre, la mention et le service des deux fichiers.
