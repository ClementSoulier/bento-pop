# Chantier 44 · Les capsules

> Spécification et planification écrites le 9 décembre 2026, à partir du code
> de `main` (`f2aaefd`, le 43 fusionné par la PR #174) et de lectures de la
> production en lecture seule, projet « My Bento Pop ». Aucune écriture en
> production.
>
> **Ce que demande la roadmap** ([`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md),
> chantier 44, jalon B) : la capsule de la semaine, celle des succès, la
> vignette d'édition ; le tirage et ses chances affichées, fixées dans le
> code (D2, D17) ; trois emballages tirés au hasard et leur ouverture (D14) ;
> au back-office, les séries dans les capsules, la simulation, la capsule
> offerte, la vignette d'une édition (§12.3). Rob valide les emballages.
> Sortie avec la 2.5 du store.
>
> **Le design est livré** : écrans k01 à k09, k11, u04-25 et u05-25 de
> `docs/design-2-5/ecrans/`, composants `CapsuleCard`, `CapsuleOdds`,
> `CapsuleRow` et `CapsuleWrap` de `docs/design-2-5/design-system/`, règles
> et animations dans [`LISEZMOI-2-5.md`](./design-2-5/LISEZMOI-2-5.md)
> (chantier 44), décisions D14, D17, D19, D26 et D28 de la roadmap.
>
> **Arbitré le même jour par Clément**, en QCM, D1 à D3 (§14), l'option
> recommandée chaque fois : les succès déjà gagnés et les bentos d'édition
> déjà publiés donnent leur capsule à l'allumage, ou quand un compte est
> gardé plus tard ; un bento d'édition donne sa capsule s'il est publié
> avant la sortie de l'édition suivante ; la case d'une édition pas encore
> sortie est une silhouette datée. D4 à D24 sont pris par la spécification.
> Effort L, six lots (§12), chacun validé avant le suivant, sur
> `feat/ux-44-capsules`, partie de `main`.
>
> Cf. [le chantier 43](./UX-43-ALBUM-VIGNETTES.md) pour les séries, les
> vignettes, les exemplaires et l'album ; [le chantier 42](./UX-42-SUCCES-VISIBLES.md)
> pour les succès en base et leur push ; [la mise à jour à distance](./MISES-A-JOUR-APP.md).

---

## 1. Intention

### 1.1 Le besoin

Le 43 a posé l'album, mais seule l'équipe y met des vignettes. Le 44 donne
la première vraie façon d'en gagner : **une capsule**, gagnée par un geste
dans l'app, qui s'ouvre sur une vignette.

Trois provenances :

- **la semaine** : une capsule par semaine où le compte a fait un geste qui
  compte ;
- **un succès** : une capsule par succès débloqué ;
- **une édition** : publier le bento de l'édition donne sa vignette, au
  contenu connu.

Le hasard est affiché, fixé dans le code, et rien ne s'achète (§9 de la
roadmap).

### 1.2 Mesuré le 9 décembre 2026, en production

- **99 comptes membres, dont 8 gardés** et 91 anonymes.
- **Les succès** : 21 pour les 8 comptes gardés (de 1 à 4 chacun), 108 pour
  les anonymes (de 0 à 4).
- **Les comptes actifs par semaine** (un geste qui compte) : de 1 à 11 sur
  les dix dernières semaines ; 11, dont 7 gardés, la semaine de la 2.0.0.
- **Les éditions** : une sortie (l'Avent, le 1er décembre, 6 bentos publiés,
  dont 5 par des comptes gardés) et sept programmées, chaque lundi à 18 h,
  du 14 décembre au 25 janvier. Décembre en compte quatre, janvier quatre.
- Une édition sortie reste composable pour toujours (`create_edition_bento`).
- Le catalogue de la collection est vide, « Les Popys » en brouillon,
  l'interrupteur éteint.

À ce rythme, un compte fidèle reçoit 4 à 6 capsules par mois (D3 de la
roadmap). Avec D1, les 8 comptes gardés trouveront 21 capsules à l'allumage.

### 1.3 Ce qui rend le chantier simple

- Le 43 a déjà les exemplaires (`vignette_copies.source = 'capsule'`
  prévu), la colonne `vignette_series.in_capsules`, les sortes nouvelles de
  Notifs par `notification_events_v2`, la confetti de Collectionneur, la
  fiche d'un compte au back-office.
- Le 42 pose les succès en base et sonne leur push : la capsule d'un succès
  s'y branche.
- Tout ce que l'ouverture anime existe : Reanimated, react-native-svg,
  expo-haptics. **Rien de natif à ajouter.**

## 2. Objectif et critères de succès

1. Un compte gardé qui publie, retouche son bento, commente ou propose un
   item reçoit la capsule de la semaine, une seule par semaine : le toast,
   le point sur Collection, la carte de l'album (k01).
2. Chaque succès débloqué donne une capsule ; un succès débloqué app fermée
   par le geste de quelqu'un d'autre le dit dans son push (D28 de la
   roadmap).
3. Le bento d'une édition publié à temps donne la capsule de l'édition, au
   contenu connu (u04-25, u05-25).
4. Plusieurs capsules se listent avec leur provenance (k02) ; chacune
   s'ouvre d'un appui maintenu ou d'un toucher sur « Ouvrir », dans l'un des
   trois emballages (k03 à k07).
5. Le tirage suit les chances affichées (k08), tirées par la base, jamais
   par l'app.
6. L'équipe coche les séries des capsules, voit ce qui peut sortir et ce
   que donneraient 1 000 capsules, choisit la vignette d'une édition, offre
   une capsule, annonce une série par push : sans développeur.
7. La 2.0.0 marche comme avant ; la collection éteinte, rien n'est donné.

## 3. Périmètre

**Dans le chantier** : la base (capsules, dons, tirage, ouverture, lien
d'une vignette à une édition, catalogue, interrupteur, Notifs, push), le
back-office (onglet Capsules, séries, éditions, fiche d'un compte, annonce
d'une série par push, suivi), l'app (carte, point, toast, « Tes
capsules », ouverture et emballages, chances, éditions, Notifs), le récap
Discord, la recette.

**Hors du chantier** :

- « J'ai un code », le lien `/vignette/…` : 45 ;
- la légendaire, les séries d'événement, « 37/200 » : 46 ;
- les doubles proposés à l'échange : 47 ;
- l'album sur bento-pop.com : 48 ;
- la version minimale relevée à la sortie : 49.

## 4. Ce que disent le code et la base

### 4.1 La base

- `vignette_copies.source` accepte déjà `capsule` ; `vignette_series` a
  `in_capsules` (lu nulle part encore) et `kind = 'edition'`.
- `collection_open()`, `is_kept_member(p_user)` ; les fonctions de lecture
  du 43 (`collection_catalogue`, `my_collection`, `account_collection_of`).
- **Aucun lien entre une vignette et une édition** : les séries d'édition
  existent, sans rien qui dise quelle case va avec quelle édition.
- Les succès gagnés sont dans `account_achievements (user_id, key,
unlocked_at)` ; leur push part du déclencheur `account_achievements_push`
  vers `/api/push` du back-office, type `achievement`.
- Les gestes : `bentos.first_published_at`, `bento_items.added_at`,
  `bento_comments.created_at`, `items.submitted_by` et `submitted_at`.
- `users.app_version` dit la dernière version de l'app vue pour un compte.
- `editions.released_at` : une édition programmée n'est lue par personne
  avant sa sortie (RLS `editions_read_released`).

### 4.2 L'app

- L'album du 43 (`src/lib/collection.ts`, `CollectionSection`,
  `use-collection`) laisse la place de la carte de la capsule en tête (D22
  du 43).
- La barre d'onglets du 43 porte l'onglet Collection ; il n'a pas encore de
  point.
- Composer et le bento publié d'une édition (`u04`, `u05`) n'annoncent rien.
- Les notifications de succès existent depuis le 27 (`achievement`).

### 4.3 Le back-office

- `/collection` a trois onglets (Séries, Succès, Suivi), l'interrupteur de
  la collection en tête.
- La fiche d'une série n'affiche pas `in_capsules`, ni d'annonce par push.
- `/editions/[id]` existe, sans vignette.
- `/utilisateurs/[id]` montre l'album, donne et retire une vignette.
- `/api/push` envoie les push des succès, d'après les réglages de chaque
  appareil (`push_tokens.achievements`).

## 5. Le design

Livré et arbitré. Ce que l'app en reprend :

- **k01** : « Une capsule t'attend », le toast après le geste qui la donne,
  le point sur l'onglet Collection, la carte en tête de l'album
  (`CapsuleCard`) avec ses chances.
- **k02** : « 3 capsules t'attendent », puis la feuille « Tes capsules »,
  une ligne par capsule avec sa provenance (`CapsuleRow`).
- **k03** : l'écran d'ouverture, au repos, dans l'un des trois emballages ;
  sur-titre de provenance (« Cette semaine », « Succès débloqué »,
  « Édition du Nouvel An »), titre de la raison (« Pour ton bento retouché
  lundi », « Commentateur »), « Maintiens pour ouvrir », le bouton
  « Ouvrir » ; sur iPhone SE.
- **k04** : l'appui maintenu, 600 ms, l'anneau qui se remplit, un tic à 200,
  400 et 600 ms ; lâcher le vide en 200 ms ; un toucher bref fait gigoter
  l'emballage et clignoter « Maintiens pour ouvrir ».
- **k05** : les trois ouvertures, image par image : la capsule se dévisse
  puis saute, le furoshiki se dénoue puis tombe à plat, l'onigiri s'ouvre
  en 1-2-3 ; puis le dos, la série et la rareté d'abord.
- **k06** : la révélation, nouvelle, double (« ×4 »), brillante avec les
  confettis.
- **k07** : sans animation, la même pour les trois : le bouton, puis un
  fondu.
- **k08** : « Ce que contient une capsule », les chances (`CapsuleOdds`),
  le tirage, d'où viennent les capsules.
- **k09** : la capsule de la semaine déjà reçue : quand vient la prochaine.
- **u04-25, u05-25** : la capsule de l'édition, en toast sur le bento
  publié, en ligne au-dessus du bento dans Composer.
- **k11** : les lignes de Notifs et les push.
- **La capsule redessinée** : coque ovale, dessus translucide, bague à pas
  de vis, autocollant de provenance ; rien d'une Poké Ball.
- **La provenance** : un autocollant (calendrier SEMAINE en ramune, trophée
  SUCCÈS en wasabi, étoile ÉDITION en sakura) sur la coque, au nœud du
  furoshiki ou sur le film de l'onigiri.
- **Le mot** : « capsule » partout où l'emballage ne se voit pas encore ;
  sur l'écran d'ouverture, l'objet n'est pas nommé ; le lecteur d'écran
  dit « Capsule de la semaine, emballage furoshiki ».
- **Aucun prix, aucune monnaie, aucun mot d'achat.**

## 6. La base

Une migration mobile, `2026121…_capsules.sql`. Rien sur la base du site.

### 6.1 Les capsules

Table `capsules` :

| Colonne           | Rôle                                                              |
| ----------------- | ----------------------------------------------------------------- |
| `id`              | identifiant                                                       |
| `user_id`         | le compte, `on delete cascade` et `on update cascade` (D24 du 43) |
| `origin`          | `week`, `achievement`, `edition`, `gift`                          |
| `week_start`      | le lundi de la semaine, pour `week`                               |
| `week_trigger`    | le geste qui l'a donnée : `publish`, `retouch`, `comment`, `item` |
| `achievement_key` | le succès, pour `achievement`                                     |
| `edition_id`      | l'édition, pour `edition`                                         |
| `gift_reason`     | le motif, pour `gift`                                             |
| `granted_at`      | quand elle est arrivée                                            |
| `opened_at`       | quand elle a été ouverte                                          |
| `copy_id`         | l'exemplaire qu'elle a donné, vers `vignette_copies`              |

- **Une par semaine** (`user_id`, `week_start`), **une par succès**
  (`user_id`, `achievement_key`), **une par édition** (`user_id`,
  `edition_id`) : trois index uniques partiels. Les capsules offertes ne
  sont pas limitées.
- **Seuls les comptes gardés en reçoivent** (D6 du 43).
- **Une capsule ne se perd pas** : pas d'expiration, pas de plafond (D26 de
  la roadmap, D21).
- Aucun droit des clients sur la table ; tout passe par des fonctions.

### 6.2 Quand une capsule arrive

Une seule fonction, `grant_capsules(p_user)`, pose ce qui manque, sans
jamais rien enlever ni dupliquer. Elle ne fait rien si le compte n'est pas
un membre gardé, ou si les capsules sont fermées (§6.7).

- **La semaine** (D6, D7) : un geste qui compte dans la semaine en cours,
  du lundi 0 h au dimanche 24 h, heure de Paris : publier un bento, en
  changer une case une fois publié, commenter, proposer un item. Le geste
  fait avant de garder son compte compte, s'il date de la même semaine.
  Seule la semaine en cours se donne : une semaine passée sans capsule ne se
  rattrape pas.
- **Un succès** (D1, D13) : chaque ligne de `account_achievements`, quelle
  que soit sa date. Les succès gagnés avant l'allumage, ou avant d'avoir
  gardé son compte, donnent donc leur capsule à ce moment-là. Collectionneur,
  Ancien et un succès accordé à tous par le back-office en donnent une aussi.
- **Une édition** (D1, D2) : un bento de l'édition, publié **avant la sortie
  de l'édition suivante** (sans édition suivante, à tout moment), dont la
  vignette existe dans une série publiée. Une vignette choisie plus tard par
  l'équipe donne sa capsule à ceux qui avaient publié à temps.

Elle est appelée :

- **au geste**, par des déclencheurs sur `bentos`, `bento_items`,
  `bento_comments`, `items` et `account_achievements`, qui avalent toute
  erreur : un geste ne doit jamais échouer à cause d'une capsule ;
- **à la lecture**, par `my_capsules()` : c'est ce qui pose les capsules du
  passé (D1) quand la collection s'allume ou quand un compte devient gardé,
  et celles d'une vignette d'édition choisie après coup ;
- **par le back-office**, quand il choisit la vignette d'une édition.

**Une capsule donnée reste** (D18) : un commentaire supprimé ou un bento
retiré ne la reprend pas, comme un succès gagné.

### 6.3 Le tirage

Une capsule de la semaine, d'un succès ou offerte est **tirée à
l'ouverture** (D8), par la base :

1. la rareté : **85 % courante, 12 % rare, 3 % brillante**, jamais de
   légendaire (D2, D17 et D19 de la roadmap) ;
2. une vignette de cette rareté, chacune avec la même chance, parmi les
   vignettes des **séries permanentes visibles cochées « dans les
   capsules »**.

- **Une rareté sans vignette** reporte sa part sur la rareté du dessous ;
  s'il n'y en a pas, sur celle du dessus (D9). Le back-office l'annonce.
- **Aucune vignette en jeu** : la capsule reste fermée, l'app dit « Les
  vignettes arrivent bientôt », le back-office alerte (D9).
- Les chances sont dans le code, à deux endroits relus par un test : la
  fonction SQL et `bento.ts`, que l'app et le back-office lisent (§8.1).
- Le hasard est celui de Postgres, côté serveur ; l'app ne choisit rien
  (D19).

La capsule d'une édition donne la vignette de son édition, sans hasard.

### 6.4 L'ouverture

`open_capsule(p_capsule)`, au compte connecté :

- refuse une capsule d'un autre compte, un compte non gardé, des capsules
  fermées ;
- verrouille la ligne, tire, pose l'exemplaire (`source = 'capsule'`),
  `opened_at` et `copy_id` d'un seul coup ;
- **rend le même résultat si on la rappelle** (D10) : une ouverture perdue
  par le réseau se rejoue sans tirer deux fois ;
- rend la vignette, l'exemplaire, et si c'est la première de cette vignette
  pour le compte (« Nouvelle ») ou un double, avec le nombre qu'il en a
  (« ×4 »).

L'exemplaire compte pour les succès du 43 (`distinct_vignettes`,
`complete_boxes`), comme un don.

### 6.5 Les lectures

- `my_capsules()`, au compte connecté : pose ce qui manque (§6.2), puis rend
  les capsules fermées, la plus ancienne d'abord, avec leur provenance et
  leur raison (le geste et son jour, le titre du succès, le titre de
  l'édition et sa vignette).
- `my_capsule_week()`, au compte connecté : l'état de la semaine en cours,
  déjà reçue ou pas, ouverte ou pas, pour k09. À part de `my_capsules()`,
  qui ne rend rien quand aucune capsule n'attend.
- `collection_catalogue()` gagne, par série, `series_in_capsules` ; par
  vignette, `edition_id`, `edition_released_at` et `vignette_hidden`. **La
  vignette d'une édition pas encore sortie est masquée par la base** (D3,
  D20) : ni nom, ni image, ni dos, seulement sa case, sa rareté et la date
  de son édition. La fonction est ouverte aux visiteurs : c'est la base qui
  garde le secret, pas l'écran. Aucun client publié ne lit encore cette
  fonction ; son retour change.

### 6.6 Les éditions

- `vignettes.edition_id`, unique, vers `editions(id)` : la vignette d'une
  édition (D12). Seulement dans une série de type `edition`.
- **Une boîte par mois** (D24 de la roadmap) : la série « Éditions de
  janvier » réunit les vignettes des éditions sorties en janvier, heure de
  Paris. Le back-office la crée quand on choisit la première vignette du
  mois.
- **Une série d'édition n'entre jamais dans les capsules** : la base
  refuse `in_capsules` sur elle.
- La silhouette d'une édition à venir (D3) montre la date de l'édition, sans
  rien de son thème.

### 6.7 L'interrupteur

`app_config.capsules_enabled`, **allumé par défaut** : il ne compte que la
collection allumée. `capsules_open()` vaut `collection_open()` et lui.
Fermées, aucune capsule n'arrive ni ne s'ouvre, la carte disparaît ; celles
déjà reçues attendent (D15).

### 6.8 Notifs

Une sorte nouvelle, `capsule`, dans `notification_events_v2`, pour une
capsule de la semaine, d'une édition ou offerte ; la 2.0.0 ne la voit
jamais (D14 du 43). La ligne d'un succès, dans la 2.5, ajoute « Une capsule
t'attend. » quand la collection est allumée (D17). Les textes sont ceux du
design :

- « Une capsule t'attend : **la capsule de la semaine** » ;
- « Succès débloqué : **Dix abonnés**. Une capsule t'attend. » ;
- « La capsule de l'édition **Le Bento du Nouvel An** t'attend » ;
- « L'équipe t'a offert une capsule ».

### 6.9 Les push

- **Pas de push propre à une capsule** (D28 de la roadmap) : elle arrive
  presque toujours au geste, app ouverte. Le push d'un succès du 42 dit
  « Une capsule t'attend dans ta collection. » quand le compte a une app 2.5
  ou plus (`users.app_version`) et la collection allumée ; sinon, son texte
  du 42 (D14).
- **L'annonce d'une série**, depuis le back-office, à sa publication : une
  fois, case décochée par défaut, aperçu avant l'envoi (D25). Elle ne part
  qu'aux comptes d'une app 2.5 ou plus (`user_telemetry.app_version`, la
  dernière version vue), sur les appareils qui acceptent les nouveautés
  (`push_tokens.editorial`), par le canal Android des éditions. Type
  `collection_series` dans `push_tickets` et `push_health` ;
  `vignette_series.announced_at` la garde unique.

### 6.10 Les gestes du back-office

`admin_give_capsule(p_user, p_reason)`, `admin_set_edition_vignette(p_edition,
p_vignette)`, réservées au rôle de service. Le don refuse un compte non
gardé ; il pose une ligne dans Notifs.

## 7. Le back-office

### 7.1 L'onglet Capsules

Un quatrième onglet de « Collection (mobile) », `/collection/capsules` :

- **l'interrupteur des capsules**, sous celui de la collection ;
- **les chances** du code, les mêmes que dans l'app, non réglables (D17 de
  la roadmap) ;
- **les séries en jeu** : celles cochées « dans les capsules », et rareté
  par rareté le nombre de vignettes qui peuvent sortir ; une alerte quand
  une rareté n'en a aucune, avec la règle du report, et quand aucune
  vignette n'est en jeu ;
- **sur 1 000 capsules**, vignette par vignette, ce qui sortirait : calculé
  exactement d'après la règle du tirage, la même fonction que la base
  (`bento.ts`), sans bruit de simulation ;
- les capsules données et ouvertes, par provenance, cette semaine et la
  précédente.

### 7.2 La fiche d'une série

- **« Dans les capsules »**, pour une série permanente ; décoché et
  grisé pour une série d'édition, d'épisode ou d'événement.
- **« Annoncer par push »** à la publication (§6.9) : décochée par défaut,
  l'aperçu du texte et le nombre d'appareils, une seule fois par série ;
  journalisée. Une série déjà sortie s'annonce par un bouton de sa fiche
  (D25).

### 7.3 La fiche d'une édition

`/editions/[id]` gagne **« La vignette de l'édition »** :

- choisir une vignette de la boîte du mois, ou en créer une (nom proposé
  d'après le titre de l'édition, provenance « Édition du lundi 18 janvier ») ;
- la boîte du mois est créée à la première vignette, en brouillon, et
  retrouvée ensuite par ses vignettes, même renommée (D26) ;
- un rappel quand la boîte du mois n'est pas publiée : ses vignettes ne
  donnent rien tant qu'elle ne l'est pas.

### 7.4 La fiche d'un compte

`/utilisateurs/[id]` montre ses capsules (en attente, ouvertes, avec ce
qu'elles ont donné) et **« Offrir une capsule »** : motif en liste fermée
plus une précision (support, concours, geste de l'équipe), au journal
(`collection.capsule_offerte`).

### 7.5 Les règles

`requireAdmin` sur chaque page et chaque action ; projet mobile en rôle de
service côté serveur ; chaque action au journal et dans
`audit-coverage.test.ts` ; les fonctions pures testées ; un script de
contrôle contre la pile locale, comme `check-collection-bo.ts`.

## 8. L'app

### 8.1 Les données

- `packages/supabase-mobile/src/bento.ts`, section « Chantier 44 » : les
  chances, les provenances, les emballages, la règle du tirage et du report
  (pour l'écran des chances et la simulation du back-office), la semaine de
  Paris, `parseMyCapsules` tolérant.
- `src/lib/capsules.ts` : la carte (une, plusieurs, aucune, la semaine déjà
  reçue), les lignes de « Tes capsules », les textes de provenance et de
  raison, les libellés du lecteur d'écran ; pur et testé.
- `src/lib/paris-time.ts` : l'heure de Paris sans `Intl` (règle de l'heure
  d'été européenne), pour « aujourd'hui », « lundi », « le 7 décembre » et
  la prochaine semaine, quel que soit le fuseau du téléphone (D6).
- L'app ne parle des capsules que si `collection_enabled` et
  `capsules_enabled` sont allumés (`useCapsulesOpen`) ; éteint, rien ne
  s'affiche et les capsules reçues attendent (D15).
- `my_capsules()` se relit après chaque geste qui peut en donner (publier,
  retoucher, commenter, proposer, ouvrir l'album) : c'est ce qui fait le
  toast et le point.
- **L'emballage** se tire d'après l'identifiant de la capsule (D11) : au
  hasard pour l'œil, le même si on quitte l'écran et qu'on revient, sans
  rien garder.

### 8.2 Les écrans

- **L'album** : la carte en tête (k01, k02, k09), les chances à côté ; la
  feuille « Tes capsules » ; « Ce que contient une capsule » (k08). Jusqu'au
  lot 4, « Ouvrir » ouvre la capsule sans écran : la boîte de la vignette
  et un toast, « Nouvelle vignette : Popy content ».
- **Le point** sur l'onglet Collection tant qu'une capsule attend ; **le
  toast** au geste qui la donne, même ailleurs que dans l'album.
- **L'ouverture** (k03 à k07) : un écran poussé, les trois emballages en
  react-native-svg animés par Reanimated, l'anneau de l'appui, les tics
  d'expo-haptics, le dos, la révélation, la confetti du 43 pour une
  brillante nouvelle ; la version sans animation. À la fin, « Voir dans ma
  collection » ouvre la boîte de la vignette.
- **La case vide** (v07) dit « Dans les capsules », avec les chances,
  quand sa série est en jeu.
- **Les éditions** : la silhouette datée d'une édition à venir (D3) ; la
  ligne de la capsule dans Composer (u05-25) et le toast sur le bento
  publié (u04-25).
- **Notifs** : les lignes de k11.
- Le catalogue de développement montre les trois emballages dans chacun de
  leurs états.

### 8.3 Accessibilité

- L'emballage est décrit, « Capsule de la semaine, emballage furoshiki » ;
  le bouton « Ouvrir » fait l'action, d'un toucher, pour VoiceOver,
  TalkBack et l'accès par contacteur.
- La révélation se lit : « Nouvelle vignette : Popy intello, Les Popys,
  rare ».
- Les chances se lisent en phrases, pas en tableau de pourcentages muets.
- 130 et 200 % de texte, iPhone SE compris.

## 9. Le récap Discord

Le récap de 8 h gagne, collection allumée, les capsules données la veille
par provenance et les capsules ouvertes.

## 10. Compatibilité et mise en service

**Ce que voient les versions publiées** :

- **2.0.0, avec ou sans la mise à jour du 42** : rien ne change. Ses
  fonctions de Notifs gardent leurs sortes ; le push d'un succès garde son
  texte, faute d'app 2.5 ; aucune capsule n'arrive tant que la collection
  est éteinte.
- **Après la sortie de la 2.5**, un compte gardé resté en 2.0.0 reçoit ses
  capsules en base ; elles l'attendent jusqu'à sa mise à jour.

**L'ordre de mise en service**, comme le 43 (D4) : la fusion ; la migration
mobile en production ; le back-office redéployé, l'interrupteur de la
collection toujours éteint : l'équipe coche les séries des capsules et
choisit les vignettes des éditions ; l'app part dans la build 2.5 du store
(49). Le back-office peut repartir à la fusion, avant la migration : ses
pages se lisent, l'onglet Capsules dit que la migration manque, le push
d'un succès part sans parler de capsule (vérifié au lot 6).

**Écritures en production** : une table neuve, deux colonnes
(`vignettes.edition_id`, `vignette_series.announced_at`), un interrupteur,
des déclencheurs qui ne font rien tant que la collection est éteinte.
Aucune donnée existante modifiée.

## 11. Le banc

Celui du 43, dans `~/.cache/bento-recette/c42`, après avoir vérifié ce que
tiennent les autres sessions :

- la pile mobile `bento-pop-c42` (API 54441), remise à niveau par la
  migration ;
- la pile du site `bento-pop-c43site` pour les images des vignettes ;
- le back-office local en session simulée, la landing locale (son
  optimiseur sert les images à l'app) ;
- Metro et les builds de développement (17 Pro, SE, Pixel 8) ;
- pour la compatibilité, le JavaScript de la 2.0.0 servi à la même build,
  prouvé chargé, contre la base migrée.

## 12. Les lots

Chacun validé par Clément avant le suivant.

1. **La base** : la migration, `check-capsules.mjs` (chaque provenance, une
   par semaine, la semaine de Paris, les capsules du passé à l'allumage et
   au compte gardé, l'édition à temps ou en retard, la silhouette masquée
   aux visiteurs, le tirage sur 20 000 ouvertures dans les marges des
   chances, le report, aucune vignette en jeu, l'ouverture rejouée, les
   comptes gardés seuls, l'interrupteur, Notifs de la 2.0.0 intactes, les
   droits), les défauts introduits exprès, `check-capsules.sql` pour la
   mise en service, les types.
2. **Le back-office** : l'onglet Capsules, les séries dans les capsules,
   l'annonce par push, la vignette d'une édition et la boîte du mois, la
   capsule offerte, le suivi, le journal ; recette au navigateur contre la
   pile locale.
3. **Les données et l'album** : la bibliothèque des capsules, la carte, le
   point, le toast, « Tes capsules », les chances, la semaine déjà reçue,
   la case vide, Notifs ; testés, captures k01, k02, k08, k09, k11.
4. **Les emballages et l'ouverture** : les trois emballages et leurs états,
   l'appui maintenu, les tics, le dos, la révélation, la confetti, la
   version sans animation ; captures et films à valider par Clément, puis
   par Rob en un passage (D5).
5. **Les éditions et les push** : la silhouette datée, Composer et le bento
   publié (u04-25, u05-25), le texte du push d'un succès, l'annonce d'une
   série, le récap Discord.
6. **La recette d'ensemble** : 17 Pro, SE, Pixel 8, 130 et 200 %, VoiceOver
   et TalkBack ; la 2.0.0 contre la base migrée ; du back-office à
   l'ouverture : une série cochée, une capsule gagnée par un geste, par un
   succès, par une édition, une offerte, ouvertes ; la CI rejouée en local ;
   puis la mise en service du §10.

## 13. Définition de terminé

1. Un geste qui compte donne la capsule de la semaine, une seule ; un succès
   en donne une ; un bento d'édition publié à temps donne celle de
   l'édition ; l'équipe en offre une.
2. Les succès et les éditions d'avant donnent leur capsule à l'allumage et
   au compte gardé plus tard (D1).
3. Le toast, le point, la carte, « Tes capsules », les chances, la semaine
   déjà reçue.
4. Les trois emballages s'ouvrent d'un appui maintenu ou d'un toucher ; la
   révélation dit nouvelle, double ou brillante ; sans animation aussi.
5. Le tirage suit les chances affichées, le report compris, mesuré sur
   20 000 ouvertures au banc.
6. La silhouette d'une édition à venir ne dit rien de son thème, même aux
   visiteurs.
7. Au back-office : séries en jeu, alertes, 1 000 capsules, vignette d'une
   édition, capsule offerte, annonce d'une série, suivi.
8. La 2.0.0 marche comme avant ; 130 et 200 %, VoiceOver et TalkBack.
9. La migration en production, le back-office redéployé, la collection
   toujours éteinte ; la CI locale verte.

## 14. Décisions

| #       | Décision                                                                                                                                                                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Les succès déjà gagnés et les bentos d'édition déjà publiés (si l'édition a une vignette) donnent chacun leur capsule, à l'allumage ou quand un compte anonyme est gardé plus tard ; arbitré par Clément le 9 décembre                                                                                  |
| **D2**  | Un bento d'édition donne sa capsule s'il est publié avant la sortie de l'édition suivante ; l'édition reste composable ensuite, sans capsule ; arbitré par Clément le 9 décembre                                                                                                                        |
| **D3**  | Dans la boîte du mois, la case d'une édition pas encore sortie est une silhouette datée, « Édition du lundi 18 janvier », sans nom ni image ; arbitré par Clément le 9 décembre                                                                                                                         |
| **D4**  | Le 44 est fusionné éteint, comme le 43 : base et back-office en service, la collection éteinte, l'app dans la build 2.5                                                                                                                                                                                 |
| **D5**  | Les trois emballages sont codés d'après le design (SVG et Reanimated) ; Rob les valide sur captures et films, en un passage, et peut les retoucher plus tard, comme le cadre (D1 du 43)                                                                                                                 |
| **D6**  | La semaine va du lundi 0 h au dimanche 24 h, heure de Paris ; les gestes qui comptent : publier un bento, en changer une case une fois publié, commenter, proposer un item                                                                                                                              |
| **D7**  | Un geste fait avant de garder son compte compte pour la semaine en cours ; une semaine passée ne se rattrape pas                                                                                                                                                                                        |
| **D8**  | La capsule se tire à l'ouverture, pas à son arrivée : une série publiée entre-temps entre dans le tirage                                                                                                                                                                                                |
| **D9**  | Une rareté sans vignette reporte sa part sur celle du dessous, sinon sur celle du dessus ; sans aucune vignette en jeu, la capsule reste fermée                                                                                                                                                         |
| **D10** | L'ouverture se rejoue sans tirer deux fois                                                                                                                                                                                                                                                              |
| **D11** | L'emballage se tire d'après l'identifiant de la capsule : le même à chaque retour sur l'écran, sans rien garder en base                                                                                                                                                                                 |
| **D12** | Une vignette d'édition par édition, dans la boîte de son mois, créée par le back-office ; une série d'édition n'entre jamais dans les capsules                                                                                                                                                          |
| **D13** | Tous les succès donnent une capsule : Collectionneur, Ancien, et un succès accordé à tous par le back-office                                                                                                                                                                                            |
| **D14** | Pas de push propre à une capsule ; celui d'un succès dit « Une capsule t'attend » pour une app 2.5 ou plus ; l'annonce d'une série ne part qu'aux apps 2.5 ou plus                                                                                                                                      |
| **D15** | `capsules_enabled`, allumé par défaut, ne compte que la collection allumée ; fermé, les capsules reçues attendent                                                                                                                                                                                       |
| **D16** | La capsule offerte se tire comme celle de la semaine ; son autocollant dit OFFERTE, à faire valider avec les emballages                                                                                                                                                                                 |
| **D17** | Notifs gagne la sorte `capsule` par les fonctions de la 2.5 ; la ligne d'un succès y ajoute « Une capsule t'attend. »                                                                                                                                                                                   |
| **D18** | Une capsule donnée reste, même si le geste est défait                                                                                                                                                                                                                                                   |
| **D19** | Le tirage se fait dans la base ; l'app n'envoie que l'identifiant de la capsule                                                                                                                                                                                                                         |
| **D20** | La vignette d'une édition pas encore sortie est masquée par la base, dans le catalogue ouvert aux visiteurs                                                                                                                                                                                             |
| **D21** | Une capsule ne s'efface jamais et le nombre en attente n'est pas plafonné                                                                                                                                                                                                                               |
| **D22** | Les chances sont écrites deux fois, dans la fonction SQL et dans `bento.ts`, relues par un test qui compare les deux                                                                                                                                                                                    |
| **D23** | « 1 000 capsules » au back-office est un calcul exact d'après la règle du tirage, pas un tirage au hasard                                                                                                                                                                                               |
| **D24** | Le toast et le point viennent de `my_capsules()`, relu après chaque geste qui peut donner une capsule                                                                                                                                                                                                   |
| **D25** | L'annonce d'une série part du back-office, une fois : une case de la confirmation de publication, décochée par défaut, ou un bouton de la fiche une fois la série sortie ; une série programmée s'annonce ainsi après sa sortie. Elle prend le canal Android des éditions, présent dans toutes les apps |
| **D26** | La boîte du mois se retrouve par les vignettes de ses éditions, même renommée, sinon par son nom (« Éditions de janvier 2027 », « Éditions d’avril 2027 ») ; sinon le back-office la crée en brouillon à la première vignette                                                                           |
| **D27** | Le geste sur la vignette d'une édition ne compte que les capsules de cette édition : la base pose au passage celles de la semaine ou d'un succès que les mêmes comptes n'avaient pas encore reçues                                                                                                      |

## 15. Livraisons

### Lot 1, la base (9 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **La migration** `20261209200000_capsules.sql`, jouée et rejouée sur la
  pile `bento-pop-c42` (API 54441) : l'interrupteur, la table des capsules
  et ses garde-fous, leur arrivée au geste et à la lecture, le tirage et
  l'ouverture, les deux lectures, le catalogue qui masque la silhouette,
  Notifs en `_v2`, les deux gestes du back-office, le type de push de
  l'annonce d'une série. L'état de la semaine se lit à part, par
  `my_capsule_week()` (§6.5). L'exemplaire d'une capsule est daté de
  l'instant exact (`clock_timestamp()`) : sans cela, deux ouvertures d'une
  même transaction se disputaient « Nouvelle ».
- **`check-capsules.mjs`** : 130 contrôles verts en 16 parties, dont
  20 000 ouvertures dans une transaction annulée (une dizaine de secondes),
  chaque rareté et chaque vignette dans une marge de 4,5 écarts types. Il
  met de côté les séries de la pile déjà en jeu, remet les interrupteurs
  comme il les a trouvés et efface tout ce qu'il crée.
- **Les défauts introduits exprès** (`~/.cache/bento-recette/c44/defauts.py`) :
  32 sur 32 attrapés. Un changement de provenance passait d'abord
  inaperçu : le contrôle tombait sur la contrainte de forme avant le
  garde-fou ; il change maintenant la semaine et la date d'arrivée, des
  changements de forme valide.
- **La 2.0.0 ne voit rien** : l'empreinte des huit fonctions qu'elle lit
  reste `113e881275a68316cea2b0ca20d1ddfb`, la même qu'en production le
  8 décembre ; `list_notifications` ne rend jamais de capsule. Les scripts
  voisins passent contre la base migrée : collection 102, succès 128,
  réclamation des invités 85, Notifs 79, push sociaux 95 (ces derniers
  demandent deux items au catalogue de la pile, posés le temps du passage).
- **`check-capsules.sql`**, pour la mise en service : la partie A avant la
  migration, le reste après ; empreinte des fonctions du 44 sur la pile :
  `63919d7de929572b1a0e8ec4ac8b69db`. L'empreinte du 43 (partie 8 de `check-collection.sql`)
  change avec cette migration, qui redéfinit `collection_catalogue` et
  `notification_events_v2`.
- **Les types** du paquet partagé : `app_config.capsules_enabled`,
  `vignettes.edition_id`, la table `capsules`, les cinq fonctions et leurs
  lignes, les quatre colonnes nouvelles du catalogue (nom et contenu
  nullables pour une silhouette). La sorte `capsule` de Notifs entre au
  lot 3, avec l'écran qui la dit : l'ajouter fait tomber les `switch`
  exhaustifs de Notifs, et `isKnownNotification` la tait d'ici là. Le type
  de push `collection_series` entre au lot 5, avec l'annonce.
- **Les chances dans `bento.ts`** (D22) : `CAPSULE_ODDS`, `CAPSULE_REPORT`,
  `capsuleShares`, `vignetteCapsuleChance` et `capsulesOutOf` (D23) ;
  `capsule-odds.test.ts` relit le SQL et tombe si une chance ou un report
  change d'un côté seulement. Typage, lint et tests verts pour le paquet,
  l'app (1 563 tests), le back-office (476) et le site.

**À retenir pour la suite.** Une boîte d'édition ne reçoit une case qu'en
brouillon (garde du 43) : le back-office (lot 2) compose la boîte du mois
avec toutes ses éditions avant de la publier, la silhouette cachant celles à
venir. L'analyseur du catalogue de l'app (`parseCollectionCatalogue`) saute
encore une boîte qui contient une silhouette : c'est le lot 5. Une édition
qui a une vignette ou des capsules ne se supprime plus (`restrict`).

### Lot 2, le back-office (9 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **L'onglet Capsules** (`/collection/capsules`) : l'interrupteur, les
  chances et leur report, les séries permanentes et ce qui les garde hors du
  tirage, les alertes, « sur 1 000 capsules » vignette par vignette, les
  capsules données et ouvertes par provenance, cette semaine et la
  précédente, et celles en attente.
- **La fiche d'une série** : « Dans les capsules », grisée hors des séries
  permanentes ; une série cochée ne change plus de type. L'annonce : une case
  dans la confirmation de publication, ou un bouton une fois sortie, avec le
  texte et le nombre d'appareils ; refusée collection éteinte, pas sortie,
  déjà annoncée ou sans appareil ; rendue si Expo est injoignable. Colonne
  `vignette_series.announced_at`, ajoutée à la migration du lot 1 (§9).
- **La fiche d'une édition** : choisir, créer ou retirer sa vignette ; la
  boîte du mois naît en brouillon, se retrouve même renommée ; un rappel
  tant qu'elle n'est pas sortie.
- **La fiche d'un compte** : ses capsules, en attente ou ouvertes avec ce
  qu'elles ont donné, et « Offrir une capsule », motif en liste fermée et
  précision, bornés ensemble à 200 caractères comme la base.
- **Le journal** : `collection.serie_capsules`, `collection.serie_annoncee`,
  `collection.vignette_edition`, `collection.capsule_offerte`, et
  `reglages.app` pour l'interrupteur ; `audit-coverage.test.ts` en compte 63.
- **Les contrôles** : `capsules.test.ts` et les tests des push (le texte,
  le canal, les destinataires d'une app 2.5 ou plus, l'envoi unique, la
  panne d'Expo), 506 tests verts au back-office ; `check-capsules-bo.ts`,
  41 contrôles verts contre la pile `bento-pop-c42` ; `check-capsules.mjs`
  passe à 132 avec la colonne de l'annonce, et `check-capsules.sql` la lit.
  App (1 563 tests) et paquet partagé typés et verts.
- **La recette au navigateur**, session simulée contre la pile locale et
  faux Expo : chaque geste joué et relu en base et au journal. Elle a
  trouvé quatre défauts, corrigés : des guillemets imbriqués et pas de
  nombre d'appareils dans la confirmation de publication ; un rappel orange
  sur blanc trop peu lisible ; le geste sur une édition comptait les
  capsules de la semaine et des succès comme celles de l'édition (D27) ; le
  compteur de la précision ignorait la longueur du motif.

**À retenir pour la suite.** Le push d'annonce porte `data.type =
collection_series` et `seriesId` : l'app ne l'ouvre sur la série qu'au lot 5.
Une capsule d'édition arrive au compte à sa prochaine lecture une fois la
boîte sortie ; le back-office ne la pose qu'au choix de la vignette.

### Lot 3, les données et l'album (9 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **La bibliothèque** : `src/lib/capsules.ts` (la carte, la raison datée,
  le résumé, l'ordre, le toast, les chances, la case vide, les libellés du
  lecteur d'écran), `src/lib/paris-time.ts`, `src/lib/capsule-actions.ts`
  (lectures et ouverture, erreurs en français) ; `capsules.test.ts`,
  32 tests.
- **L'album** : la carte en tête (une capsule, plusieurs, la semaine
  ouverte, pas encore cette semaine, « Tes premières vignettes »), « Tes
  capsules », « Ce que contient une capsule », la case vide « Dans les
  capsules » avec ses chances et son bouton (v07).
- **Le point et le toast** : le point sur Collection tant qu'une capsule
  attend ; le toast après un geste (publier, retoucher, commenter,
  proposer), dans la file partagée des toasts, aussi au-dessus des modales
  (commentaires, recherche, sondage). Une capsule vue dans l'album n'est
  plus annoncée.
- **Notifs** : la sorte `capsule` (semaine, édition, offerte), la ligne d'un
  succès qui ajoute « Une capsule t'attend. », le médaillon de l'emballage,
  le toucher qui mène à Collection.
- **Le catalogue de développement** : les emballages, la carte, la ligne et
  les chances dans chacun de leurs états.
- **Les contrôles** : 1 595 tests verts dans l'app, typage du dépôt vert,
  lint sans erreur (deux avertissements anciens, hors du lot).
- **La recette au simulateur** (iPhone 17 Pro, pile `bento-pop-c42`, compte
  gardé de recette) : un commentaire donne la capsule de la semaine et le
  succès Premier bento ; trois capsules listées ; ouvertes une à une, un
  double compris ; la vignette de l'édition complète sa boîte, ce qui
  débloque Collectionneur et sa capsule. Captures dans
  `~/.cache/bento-recette/c44/lot3/captures` (k01, k02, k08, k09, k11, v02,
  v07), comparées aux maquettes. Elle a trouvé trois défauts, corrigés :
  - pas de toast après un geste : l'onglet Collection, resté monté derrière
    les autres, marquait les capsules vues avant leur annonce ; il ne les
    marque plus qu'à l'écran ;
  - « Tes capsules » rangées par date, le résumé par provenance : les deux
    suivent maintenant l'ordre de k02 (semaine, succès, édition, cadeau),
    puis la date ;
  - la boîte s'ouvrait avant que l'album soit relu : ni « Nouvelle » ni
    arrivée animée, et le ruban ressortait au double suivant ; l'ouverture
    attend la relecture.

**Choix à faire valider.**

- La carte « Pas encore cette semaine » (aucune capsule, celle de la semaine
  pas reçue) n'est pas dessinée : même carte que k09, sans bouton.
- La raison dit le jour, « Pour ton commentaire d'aujourd'hui », « … de
  lundi », comme k02 (« retouché lundi »), là où k01 dit « de la semaine ».
- Le résumé nomme l'édition par son titre, sans virgule avant « et » : « De
  la semaine, d'un succès et du Bento du Nouvel An. »
- « Tes premières vignettes » (v02) n'a pas la ligne des codes, qui
  viennent avec le chantier 45.
- Notifs garde les apostrophes droites, comme ses autres lignes.

**À retenir pour la suite.** Un toucher très rapide sur une ligne de « Tes
capsules », juste après la croix, a ouvert une capsule pendant que la
feuille se fermait ; à revoir avec l'écran d'ouverture du lot 4, qui
remplacera le passage direct à la boîte.

### Lot 4, les emballages et l'ouverture (9 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **Les emballages** : `CapsuleWrap` (fixe : l'album, Notifs, le catalogue)
  et `AnimatedCapsuleWrap` (l'écran d'ouverture), menés par une seule
  valeur de 0 à 2 dont les états du design (fermé, temps 1, ouvert) sont
  les points fixes. La capsule se dévisse puis son dôme saute ; le
  furoshiki se dénoue puis s'ouvre à plat ; sur l'onigiri, la languette 1
  descend, puis les deux moitiés du film tombent. Le dessin dans
  `capsule-geometry.ts`, les temps dans `capsule-motion.ts`, 6 tests.
- **L'écran d'ouverture** (`app/capsule/[id].tsx`, k03 à k07) : il monte
  par le bas. En-tête selon la provenance, l'emballage, « Maintiens pour
  ouvrir », les chances (la phrase de l'édition pour une capsule
  d'édition), « Ce que contient une capsule », « Ouvrir ». L'appui
  maintenu remplit l'anneau en 600 ms, avec trois tics ; l'emballage
  penche et tremble. Relâché avant, tout revient ; un toucher bref fait
  gigoter l'emballage et clignoter l'indice. Le tirage part dès le premier
  temps ; le dos monte, vole vers sa place, attend 500 ms (« Touche pour
  passer ») et se retourne. La révélation : l'autocollant (« Nouvelle »,
  « Double · ×N »), le nom, la série, la phrase, « Voir dans l'album » qui
  ouvre la boîte de la série ; confettis pour une brillante nouvelle.
- **Les chemins vers l'écran** : « Ouvrir » sur la carte de l'album, une
  ligne de « Tes capsules » (la feuille se ferme d'abord), le toast quand
  une seule capsule arrive, le lien `bentopop://capsule/<id>`. Une capsule
  déjà ouverte ou inconnue donne « Cette capsule n'est plus là ». Rien ne
  s'ouvre sans l'appui ou le bouton : le toucher trop rapide du lot 3 ne
  fait plus qu'ouvrir l'écran.
- **Sans animation** (k07) : rien ne bouge ni ne tremble ; l'anneau se
  remplit, puis la vignette arrive en fondu, avec sa pastille de rareté.
- **Accessibilité** : l'emballage est une image décrite (« Capsule offerte,
  emballage furoshiki ») ; « Ouvrir » est le geste du lecteur d'écran, qui
  ne lit pas l'indice de l'appui ; pendant l'ouverture, « Passer
  l'ouverture » ; la révélation est annoncée, le nom est un titre.
- **Le catalogue de développement** : chaque emballage dans ses quatre
  états.
- **Les contrôles** : 1 608 tests verts dans l'app, typage du dépôt vert,
  lint sans erreur (deux avertissements anciens, hors du lot).
- **La recette au simulateur** (iPhone 17 Pro et iPhone SE, pile
  `bento-pop-c42`, compte gardé de recette) : les trois emballages filmés
  de bout en bout ; les quatre provenances ; nouvelle, double, la vignette
  d'une édition ; une brillante (chances forcées sur le banc le temps d'un
  tirage, puis remises) ; le toucher bref ; « Passer » ; l'erreur (droit
  d'ouvrir retiré le temps du test : la capsule reste fermée, un second
  essai l'ouvre) ; le mode réduit ; l'iPhone SE (emballage de 236 points,
  vignette de 196) ; l'arbre d'accessibilité ; le catalogue. Films et
  captures dans `~/.cache/bento-recette/c44/lot4/captures`. Défauts
  trouvés et corrigés :
  - l'écran restait au temps 1 en développement : le double montage
    croyait l'écran démonté ;
  - un lien direct concluait « plus là » sur une liste en cache : l'écran
    relit la liste avant l'état vide ;
  - « Chances » écrit deux fois ;
  - le dos dans l'emballage, à la taille de la grande vignette ;
  - la pastille du mode réduit, calée à gauche.

**Choix à faire valider.**

- Capsule d'édition : sur-titre « Édition », titre « Pour ton bento
  d'édition », et la phrase nomme l'édition ; la maquette met le nom de
  l'édition en sur-titre.
- Capsule offerte : « Offerte », « L'équipe te l'a offerte ».
- Sur l'onigiri, la vignette sort de derrière le riz.
- Les retours au doigt : le tic de l'appui est celui d'un sélecteur, le
  temps qui ouvre un choc moyen, la révélation un succès.
- L'écran se ferme par la croix seule, sans glisser vers le bas, pour ne
  pas le fermer pendant l'appui.
- Le dos montre la série et la rareté avant le retournement (dos du
  chantier 43).
- Le toast « Ouvrir » mène droit à l'écran quand une seule capsule arrive,
  à Collection sinon.
- En cas d'erreur, le message couvre « Ouvrir » 5 secondes, comme ailleurs
  dans l'app ; un toucher le ferme, et l'appui reste possible.

**À retenir pour la suite.** Rob voit les films en un passage (D5). Les
avertissements « onAnimatedValueUpdate with no listeners » de Metro ne
viennent pas de ce lot.

### Lot 5, les éditions et les push (10 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **La silhouette datée** (D3) : la base masque toujours la vignette d'une
  édition à venir ; l'app en fait une case « Édition du lundi 18 janvier »,
  à l'heure de Paris, la même phrase que la provenance du back-office. Dans
  la boîte, la case porte « 18 JANV. » au-dessus de son numéro ; sa feuille
  dit « À venir » et « Elle sort avec l'édition du lundi 18 janvier, à
  18 h. Publie ton bento de cette édition avant la suivante : sa capsule te
  la donne. » ; le lecteur d'écran dit « pas encore sortie ». Une date
  illisible saute la série, comme avant.
- **Le toast d'une capsule d'édition** (u04-25) : publier un bento
  d'édition à temps montre « La capsule de l'édition t'attend », le titre
  de l'édition et « Ouvrir ».
- **Composer** (u05-25) : un bento d'édition en ligne dont la capsule est
  fermée montre sa ligne au-dessus du bento (« Elle contient la vignette du
  Bento du Réveillon. ») ; elle ouvre l'écran de la capsule, et « Voir mon
  bento public » passe en secondaire tant qu'elle est là. Ouverte, la
  ligne s'en va.
- **Le push d'un succès** (§6.9) : quand le succès donne une capsule, que
  les capsules sont ouvertes et que l'app est en 2.5 ou plus, son texte
  devient « Une capsule t'attend dans ta collection. », sauf si celui du
  back-office parle déjà de capsule. Le titre et le tap ne changent pas.
- **L'annonce d'une série** : le tap d'un push `collection_series` ouvre
  la boîte dans l'album, avec ou sans profil. La boîte relit l'album avant
  de dire « Cette boîte n'est plus dans l'album ».
- **Le récap Discord** : deux lignes après les boîtes, « 🎁 Capsules
  données : **19** (semaine 3, succès 4, édition 2, offertes 10) » et
  « 🔓 Capsules ouvertes : **15** » ; les provenances à zéro se taisent,
  rien quand les capsules ou la collection sont éteintes
  (`daily_recap_capsule_counts`, `docs/RECAP-DISCORD.md`).
- **Les contrôles** : 1 616 tests verts dans l'app, 510 au back-office,
  typage du dépôt vert, lint sans erreur (avertissements anciens, hors du
  lot) ; `check-capsules.mjs` 132 sur 132, `check-recap-discord.sql` 24 sur
  24, `check-capsules-bo.ts` 46 sur 46 contre la pile `bento-pop-c42`.
  L'empreinte des huit fonctions de la 2.0.0 ne bouge pas
  (`113e881275a68316cea2b0ca20d1ddfb`).
- **La recette au simulateur** (iPhone 17 Pro et iPhone SE, pile
  `bento-pop-c42`, compte gardé de recette) : publier « Le Bento du
  Réveillon » et voir le toast ; la ligne de Composer, puis la capsule
  ouverte depuis elle ; la ligne partie ; la boîte de janvier et ses trois
  silhouettes datées, sa feuille ; le push d'annonce touché depuis « La
  table ». Captures dans `~/.cache/bento-recette/c44/lot5/captures`.
  Défauts trouvés et corrigés :
  - la date n'apparaissait que dans la feuille : la case S l'imprime ;
  - le nettoyage de `check-capsules.mjs` tombait sur un `.catch` absent et
    laissait ses données sur la pile ;
  - un bento d'édition du contrôle tombait dans la fenêtre d'une édition
    de la pile : il est publié huit jours avant, et la fenêtre vérifiée
    va jusque-là.

**Choix à faire valider.**

- Le push d'un succès qui donne une capsule remplace le texte du
  back-office par « Une capsule t'attend dans ta collection. ».
- Les deux lignes du récap, et leur place après les boîtes.
- La silhouette garde le paysage d'attente et sa rareté ; elle ajoute
  « 18 JANV. » ; la pastille de sa feuille dit « À venir ».
- Composer garde « tes modifications sont visibles tout de suite » ; la
  maquette dit « ton bento d'édition est visible ».
- Le tap d'une annonce ouvre la boîte même pour un compte sans profil.

### Lot 6, la recette d'ensemble (10 décembre 2026)

Sur `feat/ux-44-capsules`, rien en production.

- **Du back-office à l'ouverture** (iPhone 17 Pro, pile `bento-pop-c42`,
  compte gardé de recette) : au back-office, l'onglet Capsules (chances,
  1 000 capsules) et la vignette de l'édition choisie ; dans l'app, un item
  proposé donne la capsule de la semaine ; au back-office, l'item validé
  publie le bento qui l'attendait, et la même transaction donne deux succès
  (Trois bentos, Défricheur) et l'édition, donc trois capsules ; une
  capsule offerte. La carte et « Tes capsules » montrent les cinq
  provenances ; toutes ouvertes, d'un appui maintenu ou par « Ouvrir »
  (l'édition rare et nouvelle, les autres en double).
- **La compatibilité** : le JavaScript de la 2.0.0 et celui de la mise à
  jour du 42, servis à la même build contre la base migrée, collection
  allumée et vingt capsules au compte : La table, Notifs et le profil comme
  avant, aucune ligne de capsule dans Notifs.
- **Le back-office avant la migration** : pile remise à neuf avec les
  seules migrations du 42 et du 43. Séries, fiche de série, Suivi, Succès
  et fiche d'un compte s'affichent ; l'onglet Capsules dit que la migration
  n'est pas jouée ; le push d'un succès part, sans parler de capsule ;
  « Offrir une capsule » le dit en clair ; « Dans les capsules », colonne
  du 43, s'enregistre déjà.
- **Tailles et lecteurs d'écran** : 17 Pro à 130 %, SE au plus grand texte,
  Pixel 8 à 100 et 200 %. Arbres de VoiceOver (`idb ui describe-all`) et de
  TalkBack (`uiautomator dump --compressed`) : la carte d'une traite, puis
  les chances, le lien et le bouton ; « Maintiens pour ouvrir » masqué au
  lecteur d'écran, qui ouvre par « Ouvrir » ; à la révélation, l'étiquette,
  le nom, la série, la note et « Voir dans l'album », l'annonce parlée
  passant par `useAnnouncement` (pas de session parlée enregistrée).
- **Défauts trouvés et corrigés** :
  - **sous Android, aucune capsule ne s'ouvrait** : la couche de la
    révélation, en plein écran sur l'emballage, porte `pointerEvents`
    « none » avant la révélation ; la ScrollView d'Android l'ignore et
    prenait tous les touchers (appui maintenu, « Ouvrir », lien). Elle
    passe dans une vue qui porte ce réglage ; vérifié au Pixel 8 :
    « Ouvrir », l'appui maintenu, « Voir dans l'album » ;
  - au plus grand texte sur le SE, la carte coupait « t'attendent » au
    milieu : dès 130 %, la capsule passe au-dessus du texte
    (`reachesWrapScale`, comme les bandeaux) ;
  - « Ce que contient une capsule », passé à la ligne sous les chances de
    l'ouverture, se calait à gauche : il est centré (`TextLink`,
    `align="center"`) ;
  - tirer l'album ne relisait que l'album, et une capsule offerte n'y
    paraissait qu'au retour au premier plan : le geste relit aussi les
    capsules (`useRefetchCapsules`, qui saute la requête quand les
    capsules sont fermées) ;
  - le back-office redéployé avant la migration : le push d'un succès lit
    la capsule à part (`achievementCapsule`), et rien en cas d'erreur ; les
    séries se relisent sans `announced_at` (`readSeries`), `in_capsules`
    venant du 43 ; les refus d'une base sans le 44 (colonne, table ou
    fonction absente) disent « La base de l'app ne connaît pas encore les
    capsules : la migration 20261209200000_capsules.sql n'est pas jouée. »
    (`capsulesError`).
- **Les contrôles** : 1 616 tests verts dans l'app, 511 au back-office,
  typage vert, lint sans erreur (deux avertissements anciens, hors du
  chantier). Pile `bento-pop-c42` remise à neuf, migration du 44 rejouée :
  `check-capsules.mjs`, `check-collection.mjs`, `check-achievements.mjs`,
  `check-notifications.mjs` et les autres scripts de la pile sans échec ;
  `check-collection-app.ts` 30, `check-achievements-app.ts` 23,
  `check-capsules-bo.ts` 46, `check-collection-bo.ts` 42,
  `check-achievements-bo.ts` 34 (avec le jeu `avant.sql` du banc : il
  demande des comptes à deux bentos), `check-push-social.mjs` (deux items
  posés puis retirés), `check-recap-discord.sql` 24. Un échec isolé de
  `check-collection.mjs` au premier passage (« programmée, elle sort à son
  heure ») ne s'est pas reproduit en deux reprises. Empreintes inchangées :
  2.0.0 `113e881275a68316cea2b0ca20d1ddfb`, 44
  `053b6bc24c3dee3f2cb8a2fe19596469`. CI rejouée en local, sans cache : lint, typage, tests et builds verts ; e2e de la landing 95 sur 95.
- Captures dans `~/.cache/bento-recette/c44/lot6/captures`.
