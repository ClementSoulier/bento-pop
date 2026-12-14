# Chantier 43 · L'album de vignettes

> Spécification et planification écrites le 8 décembre 2026, à partir du code
> de `main` (`e60e6ed`, le 42 fusionné par la PR #173) et de lectures de la
> production en lecture seule, projet « My Bento Pop ». Aucune écriture en
> production.
>
> **Ce que demande la roadmap** ([`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md),
> chantier 43, jalon B) : séries, vignettes et exemplaires en base ; l'album
> en boîtes bento (D15) ; la vignette et son cadre (D12, D13) ; la liste
> visible ; l'onglet Collection à la place de Notifs et la cloche de La table
> (D11) ; au back-office, séries, vignettes, images, aperçu au cadre,
> publication et fiche d'un compte (§12.1, §12.2, §12.8). Collectionneur
> arrive avec lui (D9). Sortie avec la 2.5 du store.
>
> **Le design est livré** : écrans t01-25, n04-25, v01 à v10, v12, v13,
> r02-25 et r05-25 de `docs/design-2-5/ecrans/`, règles et animations dans
> [`LISEZMOI-2-5.md`](./design-2-5/LISEZMOI-2-5.md) (chantier 43), décisions
> D24 à D31 de la roadmap.
>
> **Arbitré le même jour par Clément**, en QCM, D1 à D4 (§14), l'option
> recommandée chaque fois : le cadre est codé d'après le plateau du design,
> Rob le valide sur captures ; le 43 est fusionné éteint, base et
> back-office en service pour préparer les séries, l'app dans la 2.5 ;
> « Les Popys » est créée en brouillon par la migration ; le back-office
> gagne une vraie fiche de compte. D5 à D24 sont pris par la
> spécification. Effort L, six lots (§12), chacun validé avant le suivant,
> sur `feat/ux-43-album-vignettes`, partie de `main`.
>
> Cf. [le chantier 42](./UX-42-SUCCES-VISIBLES.md) pour les succès en base et
> le modèle du back-office ; [le chantier 35](./UX-35-RECLAMER-UN-PROFIL-INVITE.md)
> pour les comptes gardés ; [la mise à jour à distance](./MISES-A-JOUR-APP.md).

---

## 1. Intention

### 1.1 Le besoin

Le 43 pose le socle de la collection : ce qu'on collectionne (séries et
vignettes), qui possède quoi (exemplaires), et où on le voit (l'album). Les
façons de gagner des vignettes viennent ensuite : capsules (44), codes (45),
salons (46), échange (47). Au 43, **seule l'équipe donne une vignette**,
depuis la fiche d'un compte.

L'équipe doit pouvoir **préparer les séries du lancement sans développeur**,
bien avant la sortie : créer, illustrer, prévisualiser au cadre, publier.

### 1.2 Mesuré le 8 décembre 2026, en production

- **99 comptes membres, dont 6 gardés** (adresse confirmée) et 93 anonymes ;
  aucun profil éditorial ni invité.
- **6 téléphones vus ces 7 derniers jours, tous en 2.0.0** (5 iPhone,
  1 Android). Les versions minimales sont 2.0.0 sur les deux stores : la 1.1
  et la 0.1.0 sont déjà renvoyées au store.
- 127 succès posés, 11 actifs ; une édition ; les sept interrupteurs
  allumés.

Une collection réservée aux comptes gardés (§9 de la roadmap) ne concerne
donc aujourd'hui que 6 comptes : l'écran v03 (« Garde ton compte ») sera le
plus vu au lancement.

### 1.3 Ce qui rend le chantier simple

- Le moteur des succès du 42 accepte deux compteurs de plus ; Collectionneur
  n'est qu'une ligne de son catalogue.
- Le back-office a son modèle : la page « Succès (mobile) » (liste, fiche,
  éditeur, actions, journal, tests).
- Tout ce que l'app doit animer existe déjà : Reanimated, react-native-svg,
  expo-linear-gradient, expo-haptics, expo-image, view-shot. **Rien de
  natif à ajouter.**
- Les images passent par un chemin éprouvé : le Supabase du site, servi par
  l'optimiseur de bento-pop.com, comme les pochettes des podcasts (D31 et
  D43 du 37).

## 2. Objectif et critères de succès

1. L'équipe crée une série et ses vignettes au back-office, les voit au cadre
   comme dans l'app, et la publie (tout de suite ou à une heure donnée).
2. Un compte gardé voit l'onglet Collection : « 23 vignettes sur 42 »,
   l'étagère des boîtes et leur progression (v01).
3. Une boîte ouverte montre toutes ses cases, vides comprises (silhouette,
   numéro, rareté), les doubles « ×3 » et les « Nouvelle » (v04).
4. Une vignette se regarde en grand, se retourne, se partage (v05, v06, v13) ;
   une case vide dit comment l'obtenir (v07).
5. Une boîte complète se ferme avec son couvercle ; la première donne
   Collectionneur, fêté (v08).
6. Les notifications passent sous la cloche de La table, avec une bulle la
   première fois ; « Quoi de neuf ? » s'y ouvre par-dessus (t01-25, n04-25).
7. La collection d'un autre compte se voit depuis son profil (v10, r05-25).
8. L'interrupteur éteint, la barre est exactement celle de la 2.0.0.
9. La 2.0.0, avec ou sans la mise à jour du 42, marche comme avant.

## 3. Périmètre

**Dans le chantier** : la base (séries, vignettes, exemplaires, catalogue,
album, don et retrait, compteurs, Collectionneur, interrupteur), le bucket
des images sur la base du site, le back-office (rubrique « Collection
(mobile) », fiche d'un compte), l'app (navigation, cadre, écrans, partage),
le récap Discord, la recette.

**Hors du chantier** :

- les capsules, leur carte, le point sur l'onglet et les chances : 44 ;
- « J'ai un code », le lien `/vignette/…` : 45 ;
- les séries d'événement, la légendaire, « 37/200 », l'impression : 46 ;
- « Proposer à l'échange » et l'histoire d'un exemplaire : 47 ;
- l'album sur bento-pop.com : 48 (la fonction qu'il lira est faite ici) ;
- les push de la collection : avec le 44 (D28 de la roadmap).

Le 43 laisse leur place à ces éléments sans les montrer.

## 4. Ce que disent le code et la base

### 4.1 La base

- Le 42 : `achievements` (compteur en liste fermée), `achievement_events`,
  `achievement_candidates`, `award_achievement_to_all`,
  `achievements_guard` (compteur et seuil figés au premier déblocage), clé
  étrangère `restrict` (un succès obtenu ne se supprime pas). Deux modèles
  pour la rareté figée et la vignette qui ne se supprime plus.
- `app_config` : sept interrupteurs `boolean not null default true`, lus par
  l'app colonne par colonne, avec un repli 42703 sur la plus récente.
- Un compte gardé se lit dans `auth.users` (`not is_anonymous` et une
  adresse) ; `users.kind` distingue membre et éditorial.
- La réclamation d'un invité (35) exige `on update cascade` sur toute clé
  vers `users(id)`, vérifié par `check-guest-claims.sql`.
- `list_notifications` et `notification_badge` alimentent Notifs.

### 4.2 L'app

- La barre : `TABS` (La table, Trouver, Compose, Notifs, Profil),
  `visibleTabs` retire Notifs quand son interrupteur est coupé.
- **Pas de pile par onglet** : les écrans poussés vivent dans la pile
  commune. « Quoi de neuf ? » devra exister en onglet (collection éteinte)
  et en écran poussé (collection allumée), comme `AccountScreen` sert
  l'onglet Profil et `u/[pseudo]`.
- **Hors connexion, la configuration lue vaut `null`** et chaque
  interrupteur revient à sa valeur par défaut : la barre basculerait.
- **Une sorte de notification inconnue ferait planter Notifs** dans la
  2.0.0 : `notificationParts` n'a pas de cas par défaut et rend `undefined`,
  sur lequel `toNotification` appelle `parts.map` (à prouver au banc).
- Aucun push ne mène à Notifs : le déplacer ne casse aucun lien.
- React Query garde ses données en mémoire seulement.
- La version native se lit par `expo-application`, déjà installé.

### 4.3 Le back-office

- Menu plat (`Sidebar.tsx`), « Succès (mobile) » après « Catalogue
  (mobile) ».
- `PhotoUploader` envoie sur le Supabase du site, en JPEG ou en WebP, sans
  PNG ni contrôle de transparence.
- **Aucune fiche de compte** : « Utilisateurs (mobile) » est une liste avec
  trois dialogues (modifier, supprimer, code d'invité).
- Les motifs journalisés de la suppression d'un compte
  (`deletion-reasons.ts`) ; le journal refuse chiffres et tirets dans un nom
  d'action ; `audit-coverage.test.ts` et `page-guards.test.ts` gardent les
  règles.

### 4.4 Le site

Lit la base mobile à la clé anonyme, par des fonctions ouvertes à `anon`.
`next.config.ts` accepte déjà les images de
`supabase.bento-pop.com/storage/v1/object/public/`, donc un bucket
`vignettes` sans rien changer.

## 5. Le design

Livré et arbitré. Ce que l'app en reprend :

- **t01-25** : la cloche à compteur dans l'en-tête de La table, l'onglet
  Collection à la place de Notifs ; la bulle « Tes notifications sont ici »,
  « La cloche les garde. Leur place dans la barre est maintenant celle de ta
  collection. », « Compris » ; Notifs coupé, la cloche disparaît ; la
  collection coupée, la barre de la 2.0.0.
- **n04-25** : « Quoi de neuf ? » poussé, avec retour vers La table.
- **v01** (et SE) : « 23 vignettes sur 42 », l'étagère des boîtes et leur
  progression « 7/9 ». La carte de la capsule et « J'ai un code » viennent
  avec le 44 et le 45.
- **v02** : un compte sans vignette, les façons de gagner les premières,
  les boîtes en silhouette.
- **v03** : un compte pas encore gardé, « Garder mon compte ».
- **v04** (Les Popys, SE, Éditions de janvier) : la boîte en grand, cases
  vides (silhouette, numéro, rareté ; en taille M la provenance à la place
  du nom), « ×3 », « Nouvelle » ; rangées de deux avec le nom, de trois
  sans (D15).
- **v05, v06** : la vignette en grand (rareté, série et numéro, provenance
  et date de l'exemplaire, « 3, dont 2 doubles »), « Partager » en jaune ;
  le verso par retournement, le texte du dos.
- **v07** : la feuille d'une case vide, « Pas encore obtenue », son nom, sa
  rareté, sa provenance.
- **v08** : la boîte complète, le couvercle, les confettis, le toast de
  Collectionneur la première fois ; l'illustration de boîte sur le
  couvercle quand elle existe (D27 de la roadmap).
- **v09** : la planche des cinq séries en quatre raretés, pour le catalogue
  de développement.
- **v10, r02-25, r05-25** : la collection d'un autre ; « Ma collection » et
  « Sa collection » sur les profils.
- **v12** : chargement, erreur, hors connexion (l'album gardé).
- **v13** : l'image partagée d'une vignette et d'une boîte complète, au
  format story de `u07` (1080 × 1920).
- **Animations** : arrivée 320 ms, retournement 320 ms, reflet de la
  brillante toutes les 4,2 s, boîte qui brille 480 ms, couvercle 360 ms,
  confettis 600 ms, couvercle rouvert 240 ms ; chacune a sa version sans
  animation.
- **Accessibilité** : « Popy intello, Les Popys, 6 sur 9, rare, pas encore
  obtenue » ; « Les Popys, 7 vignettes sur 9 ». Le texte imprimé sur la
  vignette suit sa taille, pas le réglage du texte ; tout ce qu'il dit est
  aussi dans la fiche. La vignette garde ses couleurs en thème sombre.
- **Système** : 24 jetons (`vignette-*`, `rarity-*`, `case-empty-*`,
  `count-*`, `coachmark-*`, `hold-*`) ; composants `Vignette`,
  `VignetteBox`, `BoxShelf`, `CollectionSummary`, `CollectionCard`,
  `RarityPill`, `Coachmark`, `ShareCollection` ; icônes `sticker`,
  `circle`, `diamond`, `crown-simple`.
- **La règle des Popys** : aucune Popy libre sur un écran qui montre des
  vignettes Popy.

**Le cadre** est livré en code web (`src/collection/core.js` et
`css/43-collection.css` du dossier, mesures en unités de largeur / 63) : il
se refait en React Native (D1).

## 6. La base

Une migration mobile, `20261209…_collection.sql`, et une migration du site
pour le bucket.

### 6.1 Les séries

Table `vignette_series` :

| Colonne         | Rôle                                                                |
| --------------- | ------------------------------------------------------------------- |
| `id`            | identifiant                                                         |
| `name`, `intro` | nom et texte de présentation (album et dos des vignettes)           |
| `kind`          | `permanent`, `edition`, `episode`, `event` (l'événement sert au 46) |
| `position`      | la place dans l'album                                               |
| `status`        | `draft`, `scheduled`, `published`, `retired`                        |
| `publish_at`    | l'heure de sortie d'une série programmée                            |
| `cover_url`     | l'illustration de boîte complète, facultative (D27)                 |
| `tint`          | la teinte du couvercle d'une boîte complète sans illustration       |
| `in_capsules`   | dans les capsules ou non, lu au 44                                  |

- **Le nombre de cases est le nombre de vignettes**, de 1 à 9 (D5).
- **Programmée** veut dire publiée à son heure : la lecture compare
  `publish_at` à l'heure, **aucune tâche planifiée** (D7).
- **Retirée** : elle sort du catalogue, et reste dans l'album de ceux qui en
  ont un exemplaire.
- **La publication est refusée** par la base tant qu'une vignette est
  incomplète, qu'une vignette d'invité n'a pas son accord, ou que la série a
  0 ou plus de 9 vignettes.

### 6.2 Les vignettes

Table `vignettes` :

| Colonne                                              | Rôle                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `series_id`, `number`                                | la série et la case (1 à 9, unique dans la série)                                     |
| `name`                                               | 40 signes au plus en base ; deux lignes dans l'étiquette (D9)                         |
| `content`                                            | `popy`, `cutout` (photo détourée), `full` (photo pleine, D25), `wide` (16:9), `quote` |
| `popy`                                               | une des neuf, pour `popy`                                                             |
| `image_url`                                          | l'adresse brute sur le Supabase du site, pour `cutout`, `full` et `wide`              |
| `quote_text`, `quote_episode`, `quote_date`          | la réplique                                                                           |
| `tint`                                               | une des sept teintes                                                                  |
| `rarity`                                             | `common`, `rare`, `shiny`, `legendary` (série d'événement seule)                      |
| `provenance`                                         | « Code de l'épisode 142 », proposé d'après le type de série                           |
| `back_text`                                          | le dos, 220 signes au plus (D30)                                                      |
| `is_guest`, `guest_consent_at`, `guest_consent_note` | l'accord écrit d'un invité                                                            |

- **La rareté se fige** au premier exemplaire, comme le compteur d'un succès
  (`achievements_guard`). Une vignette ne change plus de série non plus.
- **Une vignette qui a des exemplaires ne se supprime plus** (clé
  `restrict`). Image et textes restent modifiables, chaque version au
  journal.

### 6.3 Les exemplaires

Table `vignette_copies` : `vignette_id`, `user_id`, `source` (`gift` au 43 ;
`capsule`, `code`, `event`, `trade` ensuite), `obtained_at`, `seen_at`,
`serial` (le « 37/200 » du 46), `revoked_at`.

- **Seuls les comptes gardés possèdent des exemplaires**, jamais un profil
  éditorial ou invité (D6).
- Les doubles sont des exemplaires de plus : « ×3 ».
- **« Nouvelle »** tant que `seen_at` est vide ; l'app le pose à l'ouverture
  de la série (D20).
- **Un exemplaire retiré** garde sa ligne, `revoked_at` posé, et ne compte
  plus nulle part (D10).
- `user_id` en `on delete cascade` et `on update cascade` (D23, D24).

### 6.4 Les lectures

- `collection_catalogue()`, ouverte à `anon` : les séries visibles
  (publiées, ou programmées dont l'heure est passée) et leurs vignettes ;
  rien quand la collection est éteinte.
- `my_collection()`, au compte connecté : ses exemplaires vivants, les
  séries retirées qu'il possède comprises.
- `account_collection_of(p_user)`, ouverte à `anon` : ce qu'un compte
  possède, par vignette, pour v10 et le site du 48. Rien pour un compte qui
  n'est pas un membre gardé.
- `mark_vignettes_seen(p_series)`.

### 6.5 Les gestes du back-office

`admin_give_vignette(p_user, p_vignette)`, `admin_revoke_copy(p_copy)` et
`admin_reorder_vignettes(p_series, p_order)`, réservées au rôle de service.
Le don refuse un compte non gardé, un profil éditorial, une vignette d'une
série non publiée. Il pose une ligne dans Notifs (D18). Le réordonnancement
renumérote les cases d'une série en une fois, quel que soit son statut.

### 6.6 Les compteurs et Collectionneur

- Deux compteurs de plus, dans la liste fermée du code :
  `distinct_vignettes` (vignettes différentes, datées du premier exemplaire)
  et `complete_boxes` (séries complètes, datées de la dernière case
  obtenue). Un exemplaire retiré ne compte plus ; un succès gagné reste,
  comme depuis le 27.
- Un déclencheur sur `vignette_copies` pose les succès, sans jamais bloquer.
- **Collectionneur** (`first_complete_box`, `complete_boxes` 1, Popy
  diable, teinte ume, textes de `succes-12.json`) est créé actif et **caché,
  au catalogue comme à la pose, tant que la collection est éteinte** (D11).

### 6.7 L'interrupteur

`app_config.collection_enabled`, **éteint par défaut**, lu par
`collection_open()`. Éteint : les trois lectures ne rendent rien, Notifs ne
montre aucune ligne de la collection.

### 6.8 Notifs

Le don d'une vignette est une sorte nouvelle. **La 2.0.0 ne doit jamais la
recevoir** (§4.2) : `list_notifications` et `notification_badge` gardent
exactement leurs sortes, et la 2.5 lit des fonctions nouvelles qui y
ajoutent celles de la collection (D14). Le 44 et le 47 s'y brancheront.

### 6.9 Les images, sur la base du site

Un bucket public `vignettes` (PNG, JPEG, WebP, 10 Mo au plus), écrit par un
admin en double authentification, comme `shop-media` ; la règle qui réserve
le listage aux admins est recréée avec lui. Migration dans
`supabase/migrations/`, à jouer sur le Supabase du site.

## 7. Le back-office

### 7.1 La rubrique « Collection (mobile) »

Une entrée de menu sous « Catalogue (mobile) », `/collection`, à trois
onglets : **Séries**, **Succès** (la page du 42, déplacée sous
`/collection/succes`, l'ancienne adresse redirigée, D17) et **Suivi**.

- **L'interrupteur de la collection** en tête, comme celui des succès (D16).
- **Séries** : statut, type, nombre de vignettes, exemplaires distribués,
  part des comptes gardés qui l'ont complétée ; réordonnables.
- **La fiche d'une série** : nom, présentation, type, place, illustration de
  boîte, statut et heure de sortie ; les vignettes dans leur ordre, au
  glisser-déposer ; l'aperçu de la boîte, cases vides comprises. « Annoncer
  par push » à la publication : avec les push de la collection, au 44.
- **La fiche d'une vignette** : les champs du §6.2, l'aperçu en direct dans
  ses quatre états (recto, dos, petite taille, pas encore obtenue), dans la
  boîte, avec le reflet de la brillante. Le nom trop long pour l'étiquette
  est refusé (D9).
- **Les images** : `PhotoUploader` gagne le contrôle de
  transparence ; une photo détourée exige un PNG transparent, vérifié dans
  le navigateur avant l'envoi ; recadrage à la fenêtre du cadre (D8). Une
  photo pleine part en WebP 800 px, recadrée en 5:7 (D25).
- **Suivi** : séries publiées, exemplaires distribués, boîtes complètes,
  comptes qui collectionnent. Le reste du §12.9 arrive avec ses chantiers.
- **Les Popys** prêtes en brouillon (D3).

Le cadre de l'aperçu est le CSS du design, le même que celui de l'app à la
mesure près.

### 7.2 La fiche d'un compte

Une vraie page, `/utilisateurs/[id]` (D4), ouverte par un bouton « Fiche »
de la liste : profil, bentos, **album** (séries, exemplaires, provenance,
date). Elle accueillera capsules, codes et échanges.

- **Donner une vignette** : choix de la série puis de la vignette, motif.
- **Retirer un exemplaire** : motif.
- Motifs en liste fermée plus une précision, sur le modèle de
  `deletion-reasons.ts` ; chaque geste au journal
  (`collection.vignette_donnee`, `collection.exemplaire_retire`).

### 7.3 Les règles

`requireAdmin` sur chaque page et chaque action ; projet mobile en rôle de
service côté serveur ; chaque action au journal et dans
`audit-coverage.test.ts` ; les fonctions pures testées comme
`achievements.test.ts` ; un script de contrôle contre la pile locale, comme
`check-achievements-bo.ts`.

## 8. L'app

### 8.1 Les données

- `packages/supabase-mobile/src/bento.ts`, section « Chantier 43 » : listes
  fermées, limites, `parseCollectionCatalogue` tolérant, l'adresse d'une
  image par l'optimiseur (`bento-pop.com/_next/image?url=…&w=…&q=75`), la
  géométrie des boîtes (les rangées de 1 à 9), les libellés du lecteur
  d'écran ; partagé avec le back-office et le site.
- `src/lib/collection.ts` : l'album (séries visibles et retirées possédées,
  cases, états, « ×3 », « Nouvelle », « 7/9 », « 23 vignettes sur 42 »),
  pur et testé.
- **L'album hors connexion** : le dernier lu, gardé sur le téléphone par
  compte (D21).
- **Les interrupteurs gardent leur dernière valeur connue** hors connexion,
  tous ; sans valeur connue, la collection est éteinte (D13).
- **La collection ne s'allume que dans une 2.5** : interrupteur allumé et
  version native 2.5.0 ou plus (D12) ; une option de développement pour le
  banc.

### 8.2 La navigation

- Collection allumée : l'onglet Collection, icône `sticker`, à la place de
  Notifs ; la cloche à compteur dans l'en-tête de La table, qui pousse
  « Quoi de neuf ? » (D15) ; la bulle une fois, partie avec « Compris » ou
  le premier toucher sur la cloche.
- Notifs coupé : la cloche disparaît, la barre ne bouge pas.
- Collection éteinte : tout est comme dans la 2.0.0.

### 8.3 Les écrans

- Le cadre en React Native : `Vignette` (recto, dos, petite taille, case
  vide), `RarityPill`, le reflet de la brillante en Reanimated et
  expo-linear-gradient, les pois en react-native-svg ; la planche v09 au
  catalogue de développement.
- L'onglet (v01 à v03), la boîte (v04), la vignette et son retournement
  (v05, v06), la feuille d'une case vide (v07), la boîte complète et son
  couvercle, Collectionneur fêté (v08), la collection d'un autre (v10),
  les états (v12), les entrées des profils (r02-25, r05-25).
- Le partage (v13), par view-shot, comme la story de `u07` (D19).
- Les éléments du 44 et du 45 ne sont pas montrés (D22).

## 9. Le récap Discord

Le récap de 8 h gagne les succès débloqués la veille (promis au 42) et,
collection allumée, les vignettes données et les boîtes complètes.

## 10. Compatibilité et mise en service

**Ce que voient les versions publiées** :

- **2.0.0, avec ou sans la mise à jour du 42** : rien ne change. Les tables
  neuves ne sont lues par aucune de ses fonctions, Notifs garde ses sortes,
  Collectionneur reste caché tant que la collection est éteinte.
- **Une mise à jour à distance tirée de `main` après la fusion** (celle du
  42 comprise) emporte le code du 43, qui reste éteint sur une 2.0.0 même
  interrupteur allumé (D12).
- **Le jour de la 2.5** : l'interrupteur allumé montre Collectionneur dans
  la liste des succès d'une 2.0.0 mise à jour, sans album pour le gagner.
  À régler au 49 (version minimale relevée, ou accepté).

**L'ordre de mise en service** (D2) : la fusion ; la migration mobile et
celle du site en production ; le back-office redéployé, l'interrupteur
éteint : l'équipe prépare les séries en brouillon ; l'app part dans la
build 2.5 du store (49).

**Écritures en production** : des tables neuves, Collectionneur, et la
série « Les Popys » en brouillon (D3). Aucune donnée existante
modifiée.

## 11. Le banc

Dans `~/.cache/bento-recette/c42` (rebaptisé c43), après avoir vérifié ce
que tiennent les autres sessions :

- la pile mobile `bento-pop-c42` (API 54441), remise à niveau par les
  migrations ;
- une pile locale du site, pour le bucket `vignettes` et les admins ;
- le back-office local en session simulée, la landing locale (son
  optimiseur sert les images à l'app) ;
- Metro et les builds de développement (17 Pro, SE, Pixel 8) ;
- pour la compatibilité, le JavaScript du 42 servi à la même build, prouvé
  chargé, contre la base migrée.

## 12. Les lots

Chacun validé par Clément avant le suivant.

1. **La base** : les deux migrations, `check-collection.mjs` (séries,
   publication refusée, rareté figée, suppression refusée, don et retrait,
   comptes gardés seuls, compteurs, Collectionneur caché puis gagné,
   interrupteur, Notifs de la 2.0.0 intactes, droits), les défauts introduits
   exprès, `check-collection.sql` pour la mise en service, les types.
2. **Le back-office** : la rubrique, les séries, les vignettes, les images,
   l'aperçu au cadre, la publication, le suivi, la fiche d'un compte, le
   journal ; recette au navigateur contre la pile locale.
3. **Les données et la navigation de l'app** : la bibliothèque de la
   collection, les interrupteurs gardés, la garde de version, l'onglet, la
   cloche, « Quoi de neuf ? » poussé, la bulle ; testés, captures t01-25 et
   n04-25.
4. **Le cadre** : `Vignette` et ses états, les raretés, le reflet, la
   planche v09 ; captures à valider par Clément, puis par Rob en un passage (D1).
5. **Les écrans de l'album** : v01 à v08, v10, v12, r02-25, r05-25, le
   couvercle, Collectionneur ; captures.
6. **Le partage, le récap et la recette d'ensemble** : v13, le récap
   Discord ; 17 Pro, SE, Pixel 8, 130 et 200 %, VoiceOver et TalkBack ; la
   2.0.0 contre la base migrée, le back-office contre une base qui ne l'est
   pas ; une série créée au back-office, publiée, une vignette donnée, vue,
   une boîte complétée ; la CI rejouée en local ; puis la mise en service du
   §10.

## 13. Définition de terminé

1. Une série se crée, s'illustre, se prévisualise au cadre et se publie au
   back-office ; elle se programme ; elle se retire sans quitter les albums.
2. Une vignette donnée depuis la fiche d'un compte arrive dans son album,
   « Nouvelle », annoncée dans Notifs ; un exemplaire se retire.
3. L'onglet, la boîte, la vignette, son dos, la case vide, la boîte complète
   et son couvercle, la collection d'un autre, les états, le partage.
4. Collectionneur se gagne à la première boîte complète, et se fête.
5. La cloche, « Quoi de neuf ? » et la bulle ; l'interrupteur éteint rend la
   barre de la 2.0.0, hors connexion compris.
6. La 2.0.0 marche comme avant, avec ou sans la mise à jour du 42.
7. 130 et 200 %, VoiceOver et TalkBack lisent chaque vignette et chaque case.
8. Les migrations en production, le back-office redéployé, l'interrupteur
   éteint ; la CI locale verte.

## 14. Décisions

| #       | Décision                                                                                                                                                                                                                                                          | Pourquoi                                                                                                                                                                                                                                                                      |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Le cadre est codé d'après le plateau du design ; Rob le valide sur captures, en un passage, et peut le retoucher plus tard                                                                                                                                        | Rendue par Clément en QCM le 8 décembre 2026, l'option recommandée : le design livre un cadre complet en code, recto, dos et quatre raretés, et Rob a très peu de temps ; ses mesures deviennent des réglages du code                                                         |
| **D2**  | Le 43 est fusionné éteint : base et back-office en service, l'interrupteur éteint, l'app dans la build 2.5                                                                                                                                                        | QCM, l'option recommandée : l'équipe prépare ses séries des semaines avant la sortie, et aucune branche longue à tenir à jour pendant le 44 et le 45                                                                                                                          |
| **D3**  | « Les Popys » est créée en brouillon par la migration : 9 vignettes, raretés du design (6 courantes, diable et intello rares, nani brillante)                                                                                                                     | QCM, l'option recommandée : les 9 Popys sont dans l'app, aucune image à envoyer ; l'équipe relit les textes et publie                                                                                                                                                         |
| **D4**  | Le back-office gagne une vraie fiche de compte, `/utilisateurs/[id]`                                                                                                                                                                                              | QCM, l'option recommandée : capsules (44), codes (45) et échanges (47) s'y ajouteront                                                                                                                                                                                         |
| **D5**  | Le nombre de cases est le nombre de vignettes de la série, de 1 à 9                                                                                                                                                                                               | Une case sans vignette n'aurait rien à montrer, pas même sa silhouette                                                                                                                                                                                                        |
| **D6**  | Seuls les comptes gardés possèdent des exemplaires, le don du back-office compris                                                                                                                                                                                 | §9 de la roadmap ; un compte anonyme perd tout avec son téléphone                                                                                                                                                                                                             |
| **D7**  | « Programmée » se calcule à la lecture, sans tâche planifiée                                                                                                                                                                                                      | Une série sort à l'heure même si personne ne touche au back-office                                                                                                                                                                                                            |
| **D8**  | Une photo détourée : PNG transparent exigé, vérifié dans le navigateur, rangé en WebP depuis le 14/12 (en PNG avant) ; lu par l'optimiseur de bento-pop.com                                                                                                       | §12.2 de la roadmap ; l'optimiseur convertit en WebP et garde la transparence, un an en cache                                                                                                                                                                                 |
| **D9**  | Le nom tient en deux lignes dans l'étiquette, mesuré par l'aperçu du back-office à la plus petite taille ; 40 signes au plus en base                                                                                                                              | §12.2 : refusé s'il ne tient pas, la base garde une borne simple                                                                                                                                                                                                              |
| **D10** | Un exemplaire retiré garde sa ligne et ne compte plus ; un succès gagné reste                                                                                                                                                                                     | Le journal et l'histoire du 47 gardent la trace ; un succès n'est jamais repris (27)                                                                                                                                                                                          |
| **D11** | Collectionneur est créé actif, caché tant que la collection est éteinte                                                                                                                                                                                           | Un seul interrupteur à allumer le jour de la 2.5                                                                                                                                                                                                                              |
| **D12** | La collection ne s'allume que dans une 2.5 : interrupteur allumé et version native 2.5.0 ou plus                                                                                                                                                                  | Une mise à jour à distance de la 2.0.0 tirée de `main` emporte le code du 43                                                                                                                                                                                                  |
| **D13** | Hors connexion, chaque interrupteur garde sa dernière valeur connue ; sans valeur, la collection est éteinte                                                                                                                                                      | Sans réseau, la barre ne doit pas changer                                                                                                                                                                                                                                     |
| **D14** | Les sortes nouvelles de Notifs passent par des fonctions nouvelles ; celles de la 2.0.0 ne changent pas                                                                                                                                                           | Une sorte inconnue ferait planter Notifs dans la 2.0.0                                                                                                                                                                                                                        |
| **D15** | « Quoi de neuf ? » ouvert par la cloche est un écran poussé, le même composant que l'onglet                                                                                                                                                                       | L'app n'a pas de pile par onglet ; le retour ramène à La table                                                                                                                                                                                                                |
| **D16** | L'interrupteur de la collection est en tête de la rubrique ; capsules, codes et échanges ont le leur avec leur chantier                                                                                                                                           | Comme celui des succès (D10 du 42)                                                                                                                                                                                                                                            |
| **D17** | « Succès (mobile) » devient l'onglet Succès de « Collection (mobile) »                                                                                                                                                                                            | D11 du 42 ; le menu reste plat                                                                                                                                                                                                                                                |
| **D18** | Le don d'une vignette s'annonce dans Notifs, sans push au 43                                                                                                                                                                                                      | Les push de la collection arrivent avec le 44 (D28 de la roadmap)                                                                                                                                                                                                             |
| **D19** | L'image partagée (v13) est faite au 43                                                                                                                                                                                                                            | Sans elle, « Partager », le bouton jaune de v05, n'aurait rien à partager ; le 48 garde l'image du site                                                                                                                                                                       |
| **D20** | « Nouvelle » jusqu'à l'ouverture de la série                                                                                                                                                                                                                      | Comme les nouveautés de Notifs                                                                                                                                                                                                                                                |
| **D21** | Le dernier album lu est gardé sur le téléphone                                                                                                                                                                                                                    | v12 : l'album reste hors connexion ; React Query ne garde rien sur le disque                                                                                                                                                                                                  |
| **D22** | La carte de la capsule, le point, « J'ai un code » et les chances ne sont pas montrés au 43                                                                                                                                                                       | Ils n'ont de sens qu'avec le 44 et le 45, qui sortent avec lui                                                                                                                                                                                                                |
| **D23** | La suppression d'un compte supprime ses exemplaires                                                                                                                                                                                                               | Comme ses succès ; l'histoire d'un exemplaire échangé se règle au 47                                                                                                                                                                                                          |
| **D24** | Les clés vers `users(id)` sont en `on update cascade` ; un invité ne collectionnant pas, la réclamation n'a rien à réunir                                                                                                                                         | Règle du 35, vérifiée par `check-guest-claims.sql`                                                                                                                                                                                                                            |
| **D25** | Un cinquième contenu, la photo pleine (`full`) : elle remplit toute la fenêtre, le cadre et l'étiquette ne changent pas ; envoyée en 5:7, la fenêtre de la taille S, centrée et rognée d'un huitième en haut et en bas en M ; sans elle, un paysage en silhouette | Demandée par Clément le 8 décembre 2026 (« une photo qui prend toute la place »), QCM, l'option recommandée « toute la fenêtre » plutôt que toute la vignette : rien à revoir pour Rob ; base pas encore en production, la migration du lot 1 est amendée                     |
| **D26** | v02 montre « Ce qui t'attend » et les boîtes en silhouette, sans les façons de gagner les premières vignettes                                                                                                                                                     | Ce sont la capsule et les codes, qui viennent avec le 44 et le 45 (D22)                                                                                                                                                                                                       |
| **D27** | v03, pour un compte pas encore gardé : la carte « Garde ton compte pour collectionner » au-dessus des boîtes en silhouette, plutôt qu'un écran à part ; son bouton mène à « Garder mon compte »                                                                   | Il voit ce qui l'attend ; l'écran pour garder son compte existe déjà                                                                                                                                                                                                          |
| **D28** | « Partager » (v05) arrive au lot 6 avec l'image partagée (v13)                                                                                                                                                                                                    | D19 : le bouton n'a de sens qu'avec l'image                                                                                                                                                                                                                                   |
| **D29** | La feuille d'une case vide (v07) dit la provenance saisie au back-office, sans chances ; sans provenance, « L'équipe dira bientôt comment l'obtenir. »                                                                                                            | Les chances n'existent qu'avec les capsules (D22)                                                                                                                                                                                                                             |
| **D30** | Sur son propre profil, la bande de « Ma collection » ne montre pas de Popy ; chez un autre, si ; elle montre les quatre dernières vignettes, par date du premier exemplaire                                                                                       | La règle des Popys : la carte « Pourquoi ces choix », juste dessous, a la sienne ; r05-25 en montre une chez un autre                                                                                                                                                         |
| **D31** | « Sa collection » est cachée sur le profil d'un compte sans vignette                                                                                                                                                                                              | Une carte « 0 vignette » n'apprend rien au visiteur                                                                                                                                                                                                                           |
| **D32** | Collectionneur est fêté quand la boîte se ferme sous les yeux, sans la fenêtre de 2 minutes des autres succès, une fois par téléphone                                                                                                                             | La fermeture peut venir longtemps après le don : la fête suit le geste, pas l'heure du gain                                                                                                                                                                                   |
| **D33** | La provenance d'un exemplaire se dit en cinq libellés : « Offerte par l'équipe », « Dans une capsule », « Avec un code », « À un événement », « Par un échange » ; chez un autre compte, la date seule                                                            | `account_collection_of` ne rend pas la provenance des exemplaires des autres                                                                                                                                                                                                  |
| **D34** | La boîte, la vignette et la collection d'un autre portent la barre d'onglets                                                                                                                                                                                      | Comme les autres écrans poussés depuis un onglet (`RouteTabBar`)                                                                                                                                                                                                              |
| **D35** | La boîte en grand tient dans 520 points de large ; sous 700 points de haut, sa présentation passe sous elle                                                                                                                                                       | Elle ne s'étire pas sur iPad ; sur le SE, la boîte reste au-dessus du pli                                                                                                                                                                                                     |
| **D36** | L'indicateur de rafraîchissement de la collection ne tourne que tirée à la main                                                                                                                                                                                   | Piloté par le chargement, il restait bloqué sur iOS quand une boîte ouverte rechargeait la collection en arrière-plan (recette du lot 5)                                                                                                                                      |
| **D37** | On ne partage que sa propre collection : ni bouton ni image sur la vignette ou la boîte d'un autre compte                                                                                                                                                         | v13 dit « dans la collection de @pseudo » : l'image parle au nom de celui qui partage. Sans pseudo (compte pas encore gardé), pas de bouton                                                                                                                                   |
| **D38** | « Partager la boîte », bouton secondaire sous la phrase d'une boîte complète à soi ; « Partager » de la vignette, bouton jaune jusqu'à l'échange (47)                                                                                                             | v08 ne place rien ; LISEZMOI-2-5 : sans échange, Partager devient le bouton jaune. L'image tient le titre en deux lignes au plus, réduit par pas de 2 %, et le visuel dans la place qui reste. Si la capture échoue, le lien du bento public est partagé, comme pour le bento |
| **D39** | Le récap Discord compte les vignettes offertes par l'équipe (`gift`) dans les 24 h, pas encore retirées                                                                                                                                                           | Seul geste de don au 43 ; les capsules, les codes et les échanges auront leurs lignes avec leurs chantiers (44 à 47)                                                                                                                                                          |
| **D40** | Une boîte est comptée complétée à la date de sa dernière vignette arrivée, collection allumée seulement ; les succès débloqués comptent tous, datés de leur évènement                                                                                             | Comme Collectionneur (`complete_boxes`). Le texte est écrit d'un jeu de chiffres, pour que les chantiers suivants ajoutent leurs lignes sans changer de signature (D6 à D9 de RECAP-DISCORD.md)                                                                               |

## 15. Livraisons

### Lot 1, la base (8 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **La migration de l'app** `20261208200000_collection_socle.sql`, jouée sur
  la pile `bento-pop-c42` (API 54441) avec son jeu de données : les trois
  tables sans accès client, leurs gardes, les lectures, le don et le retrait
  du back-office, les deux compteurs, Collectionneur, Notifs en `_v2` et « Les
  Popys » en brouillon (neuf vignettes, dos du design). La composition d'une
  série est figée hors brouillon : une case s'ajoute ou se retire seulement
  en brouillon, l'ordre reste libre.
- **La migration du site** `20261208200000_bucket_vignettes.sql`, jouée sur
  une pile du site à part, `bento-pop-c43site` (API 54551, Postgres 17).
  `supabase/scripts/check-bucket-vignettes.mjs` y donne 10 contrôles verts :
  un admin en double authentification envoie un PNG ; sans elle, un autre
  compte et la clé publique sont refusés ; un fichier texte et un chemin
  déjà pris aussi ; l'adresse publique se lit sans session ; seul un admin
  liste le bucket.
- **`check-collection.mjs`** : 91 contrôles verts en 16 parties. Il remet
  l'interrupteur comme il l'a trouvé et efface tout ce qu'il crée.
- **Les défauts introduits exprès** (`~/.cache/bento-recette/c43/defauts.py`) :
  16 sur 16 attrapés. « Nouvelle » éteinte chez les autres passait d'abord
  inaperçu : l'autre compte ouvre maintenant la série avant le compte gardé.
- **La 2.0.0 ne voit rien** : l'empreinte des huit fonctions qu'elle lit est
  la même avant et après la migration (`113e881275a68316cea2b0ca20d1ddfb`),
  la même qu'en production le 8 décembre ; `list_notifications` ne rend
  jamais de don. Les scripts voisins passent contre la base migrée (succès
  128, réclamation des invités 85, Notifs 79, push sociaux 95).
- **`check-collection.sql`**, pour la mise en service : la partie A avant la
  migration, le reste après, joué sur la pile locale ; empreinte des
  fonctions du 43 : `6248c3bc5fad10abf51e532bb00f7011` (caduque depuis le
  lot 2, voir plus bas). La partie A, lue en
  production le 8 décembre : 155 comptes, 99 profils, 87 bentos, 127 succès
  posés, 11 succès, pas encore de séries.
- **Les types** du paquet partagé : `app_config.collection_enabled`, les
  trois tables, les huit fonctions, les sortes de série, de contenu, de
  rareté et de provenance, et `NotificationKindV2`, à part pour ne pas
  toucher au compte exhaustif des sortes de la 2.0.0. `AchievementCounter`
  ne s'élargit qu'au lot 2 ou 3, avec les tables qui l'énumèrent (les gestes
  de l'app, les compteurs du back-office). Typage, lint et tests verts pour
  le paquet, l'app, le back-office et le site.

**À retenir pour la mise en service (49).** Si l'équipe donne des vignettes
collection éteinte, les compteurs ne parlent pas et Collectionneur n'est pas
posé : au rallumage, `award_achievement_to_all('first_complete_box')`
rattrape les boîtes déjà complètes. Vérifié sur la pile, dans une
transaction annulée : aucune pose collection éteinte, aucune au rallumage
seul, une après le rattrapage.

### Lot 2, le back-office (8 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **La rubrique « Collection (mobile) »**, `/collection`, à trois onglets :
  Séries, Succès (la page du 42, déplacée ; `/succes` et ses pages
  redirigées, D17) et Suivi. L'interrupteur en tête (D16) ; à l'allumage,
  Collectionneur est rattrapé pour les boîtes déjà complètes, et le nombre
  rattrapé va au journal.
- **Les séries** : liste réordonnable ; fiche avec nom, présentation, type,
  teinte, illustration, statut et sortie programmée (D7) ; cases aux flèches
  et au glisser-déposer ; aperçu de la boîte en quatre modes (complète,
  ouverte, en cours, vide). La publication est refusée, raison affichée,
  tant qu'une case est incomplète ou qu'un invité n'a pas d'accord écrit
  daté ; hors brouillon, les cases ne s'ajoutent ni ne se retirent.
- **Les vignettes** : les champs du §6.2, l'aperçu en direct (recto, dos,
  petite, pas encore obtenue) et dans la boîte, la brillante avec son
  reflet ; rareté figée dès le premier exemplaire, légendaire réservée aux
  séries événement.
- **D9 mesurée** : le nom est rendu caché à 158 px, la case la plus étroite
  (iPhone SE), dans la police de l'app (Fredoka SemiCondensed, copiée dans
  la marque) ; s'il passe sur une troisième ligne, il est refusé et
  l'enregistrement grisé. La provenance d'une case vide est mesurée de même,
  en simple avertissement.
- **Les images (D8)** : une photo
  détourée doit être déposée en PNG (signature lue) avec au moins un pixel
  transparent, vérifié dans le navigateur avant l'envoi ; recadrée à 50:54,
  800 px, dans `vignettes/detourees/`, en WebP depuis le 14/12 : un polaroïd
  y pèse 56 Ko, contre 936 en PNG. Une image 16:9 part en WebP 960 px
  dans `vignettes/images/`.
- **Le suivi** : séries sorties, exemplaires distribués et retirés, boîtes
  complètes, collectionneurs, provenance des exemplaires, chiffres par série.
- **La fiche d'un compte** `/utilisateurs/[id]` (D4), ouverte par « Fiche »
  dans la liste : profil, bentos, album rangé par boîte. « Donner une
  vignette » et « Retirer un exemplaire », motif en liste fermée plus une
  précision, chacun au journal. Un profil invité ou un compte sans adresse
  ne reçoit rien : bouton grisé, la raison écrite.
- **La base, amendée** (migration du lot 1, jamais jouée ailleurs que sur les
  piles) : `admin_reorder_vignettes` ; `vignette_series.tint` (jaune d'œuf
  par défaut, Popys en sakura), rendue par `collection_catalogue` en
  `series_tint` pour le couvercle d'une boîte complète sans illustration.
  `check-collection.mjs` : 99 contrôles verts. Empreinte des fonctions du
  43 : **`830d6b8490e2fae6d49220f346c6e953`** ; celle de la 2.0.0 ne bouge
  pas.
- **Les compteurs** : `AchievementCounter` s'élargit à `distinct_vignettes`
  et `complete_boxes` (types, libellés du back-office) ; leur geste dans
  l'app reste vide jusqu'au lot 5.
- **Les règles** : `requireAdmin` sur chaque page et chaque action, 12
  actions de plus dans `audit-coverage.test.ts` (57), les fonctions pures
  testées (séries, motifs, recadrage). Tests verts : 474 au back-office, 392
  au site, 1 476 à l'app ; typage et lint verts.
  `apps/admin/scripts/check-collection-bo.ts` : 42 contrôles verts contre les
  piles locales (il refuse toute autre cible et efface ce qu'il crée).
- **Recette au navigateur**, back-office à session simulée contre les piles
  `bento-pop-c42` et `bento-pop-c43site` : nom trop long refusé ; une série
  « épisodes » en ramune ; JPEG et PNG opaque refusés avec leur message, PNG
  transparent gardé transparent (800 × 864) ; image 16:9 ; réplique ; accord
  d'invité qui bloque puis débloque la publication ; ordre persisté aux
  flèches et au glisser ; publication ; interrupteur ; don avec motif, album,
  retrait (la ligne reste, grisée, D10) ; suivi ; profil invité refusé ;
  `/succes` redirigé ; onze lignes au journal, toutes justes. Corrigé en
  route : deux accords du suivi (« 1 retiré », « sur 1 gardé »).
- **Le banc** : sur `bento-pop-c42`, 44 comptes aux jetons NULL faisaient
  échouer la lecture des comptes par GoTrue (« Database error finding
  users ») ; jetons ramenés à une chaîne vide, sur cette pile seulement.

**Pour la mise en service.** Sans la migration de l'app, la rubrique et la
fiche d'un compte attrapent l'absence des tables (`42P01`, `PGRST205`,
`42703`) et affichent un avis au lieu de casser ; ce chemin n'a pas été
rejoué contre une base non migrée, il l'est à la recette du lot 6. Le bucket
`vignettes` (migration du site) doit être joué avant le premier envoi
d'image.

### Lot 3, les données et la navigation de l'app (8 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **Le catalogue partagé** : les listes fermées, les libellés de rareté, les
  dispositions des boîtes, la lecture de `collection_catalogue` et les
  phrases du lecteur d'écran (« 23 vignettes sur 42 », « 7/9 », « Les Popys,
  7 vignettes sur 9 ») vivent dans `@bento-pop/supabase-mobile/bento` ; le
  back-office les importe au lieu de les recopier.
- **La bibliothèque de l'app** `src/lib/collection.ts`, sans React ni
  réseau : la garde (D12), ce que possède un compte, l'album (boîtes, cases,
  « ×3 », « Nouvelle », progression ; une série retirée n'y paraît que chez
  qui en possède une vignette) et sa copie gardée par compte (D21), relue
  par les mêmes contrôles que le réseau. `fetchMyAlbum` se replie sur elle
  quand la base ne répond pas.
- **La garde (D12)** : la collection s'allume si l'interrupteur est allumé et
  que la version native est 2.5.0 ou plus. Une 2.0.0 qui reçoit ce code par
  une mise à jour à distance reste éteinte. Pour le banc seulement,
  `EXPO_PUBLIC_COLLECTION_DEV=1` en développement lève la garde de version ;
  l'interrupteur décide toujours.
- **La configuration gardée (D13)** : la dernière lue est gardée
  (`bp_app_config_last`) et reprise au démarrage ; une lecture ratée ne
  l'efface pas, et la maintenance comme la mise à jour forcée ne se décident
  que sur une lecture réussie. `collection_enabled` se lit avec repli si la
  colonne manque (`42703`).
- **La barre (A1)** : collection allumée, Collection (icône `sticker`, trois
  graisses) prend la place de Notifs, que Notifs soit coupé ou non ;
  éteinte, la barre est exactement celle de la 2.0.0. L'onglet Collection
  renvoie vers La table si la collection s'éteint pendant qu'il est ouvert.
- **La cloche et la bulle** : sur La table, la cloche porte le compteur et
  n'apparaît que collection et Notifs allumées. La bulle « Tes notifications
  sont ici » paraît une fois par téléphone (`bento:bulle-cloche`) et part
  avec « Compris » ou au premier toucher sur la cloche. Le composant
  `Coachmark` (bulle, flèche, ombre, bouton `on-inverse`) est annoncé au
  lecteur d'écran.
- **« Quoi de neuf ? » poussé (D15)** : `/whats-new`, le même composant que
  l'onglet, avec retour et la barre où La table est active ; l'onglet
  Notifs de la 2.0.0 reste tel quel.
- **Notifs en v2 (D14, D18)** : collection allumée, l'app lit
  `list_notifications_v2` et `notification_badge_v2`, avec repli sur v1 si
  la fonction manque ; les clés de cache portent la version ; une sorte
  inconnue est écartée à l'affichage. Le don se lit « L'équipe t'a donné une
  vignette : **Nom** », médaillon de l'équipe, et mène à la collection.
- **L'onglet Collection, provisoire jusqu'au lot 5** : le compte en
  sous-titre et une ligne par boîte avec sa progression, la mention hors
  connexion, le squelette et l'état d'erreur.
- **Les contrôles** : tests de l'app 1 517, du back-office 474 ; typage du
  paquet, de l'app et du back-office ; lint sans nouvel avertissement.
  `apps/mobile/scripts/check-collection-app.ts` : 30 contrôles verts contre
  `bento-pop-c42` (catalogue, album, dons, Notifs v1 et v2, compteur), pile
  remise comme trouvée.
- **Recette sur simulateur** (iPhone 17 Pro, app de dev 2.0.0, Metro du banc
  avec l'option de développement, pile `bento-pop-c42`, deux dons à
  `popy_recette`) : t01-25 dans ses quatre états (cloche à compteur et
  onglet Collection ; bulle à la première ouverture, alignée au dessin à
  4 points près ; Notifs coupé, la cloche disparaît et la barre ne bouge
  pas ; collection coupée, la barre de la 2.0.0 avec Notifs) et n04-25
  (poussé depuis la cloche, deux lignes de don, retour vers La table, le
  compteur remis à zéro). L'onglet Notifs de la 2.0.0, collection éteinte,
  ne montre pas les dons. Captures dans
  `~/.cache/bento-recette/c43/lot3/captures`, banc rejoué à l'envers ensuite.
- **Corrigé en route** : la cloche appelait un crochet sous condition
  (`useCollectionEnabled() && useNotificationsEnabled()`), séparé en deux
  appels.

### Lot 4, le cadre (8 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **`Vignette`** (`src/design/collection/Vignette.tsx`, exporté par
  `@/design`) : la carte au format 63 × 88, mesurée en part de sa largeur
  comme le design (`vignette-geometry.ts`, sans React). Le recto dans les
  quatre contenus (Popy, photo détourée bordée de blanc puis d'encre, image
  16:9 penchée, réplique), le verso (v06 : texte du dos, provenance, marque),
  le dos anonyme d'un tirage. Deux tailles : M, l'art et l'étiquette ; S,
  l'art seul, le nom passe au lecteur d'écran. Chaque texte de la carte
  s'imprime à sa taille, jamais à celle du système, par le `Text` du design
  system (`fixed`).
- **Les raretés** : courante, rare (anneau d'encre), brillante (anneau,
  bandes holographiques, reflet), légendaire (anneau d'or, sceau
  « 12 /200 » du numéro d'exemplaire quand il existe). La rareté se lit
  toujours au pictogramme et au mot, jamais à la couleur seule (D5 du
  design) ; les pictogrammes sont relus au caractère près dans le noyau du
  design par un test.
- **Le reflet** : deux lames qui traversent la brillante toutes les 4,2 s,
  entre 52 et 84 % du cycle ; figé à 80 % quand les animations sont
  réduites, et dans les planches (`still`).
- **La case vide** (D19 du design) : tirets, silhouette de la Popy, du buste,
  de l'image ou du guillemet, numéro, rareté, et en M la provenance
  (« Gagnée en terminant un défi »), lue aussi par le lecteur d'écran.
- **`RarityPill`** : la pastille de rareté hors du cadre (fiche, chances
  d'une capsule), M et S, filet clair sur le fond sombre ; son texte suit
  celui du système jusqu'à 130 %.
- **Partagé avec le back-office** : la ligne de la réplique (« Ép. 138 ·
  17 déc. 2026 ») et la phrase du lecteur d'écran vivent dans
  `@bento-pop/supabase-mobile/bento` ; le back-office importe la première au
  lieu de passer par `Intl`.
- **Le catalogue de dev** : page « Collection » (planche v09, taille S, case
  vide, verso, dos, reflet animé, en sombre, pastilles). Deux bustes
  abstraits au dessin du design (`assets/dev/buste-*.png`,
  `scripts/dev-vignette-busts.ts`) remplacent les photos, jamais de vraie
  personne.
- **Les contrôles** : tests de l'app 1 529, du back-office 474 ; typage de
  l'app et du back-office ; lint sans nouvel avertissement.
- **Recette sur simulateur** (iPhone 17 Pro, page Collection du catalogue) :
  la planche v09 comparée au design série par série ; accents des capitales
  entiers (« GÊNÉ », « LÉGENDAIRE ») ; bord du verso net au pixel ; reflet
  filmé en huit images ; en sombre, la vignette garde ses couleurs, la case
  vide et le filet de la pastille changent. Captures dans
  `~/.cache/bento-recette/c43/lot4/captures`.
- **Corrigé en route** : les accents des capitales rognés par une ligne
  serrée (réserve des titres du bento, et 4 points de ligne de plus dans la
  pastille) ; le reflet du verso qui débordait de 2 pixels sur le bord bas
  (le trait du cadre passe en calque au-dessus du fond) ; le texte de la
  carte passait par le `Text` de React Native, ce que le design system
  interdit (test des tailles de police).
- **Écarts laissés** : les badges « ÉP. 112 » et la durée de l'image 16:9 du
  design n'ont pas de champ dans le catalogue ni au back-office ; le badge
  d'événement attend le chantier 47. L'aperçu du back-office pose la Popy
  en entier, plus petite que dans le design et l'app, qui la cadrent.
  L'app n'a pas de thème sombre (choix du projet) : le spécimen sombre passe
  par `ThemeProvider`.

### Lot 4 bis, la photo pleine (8 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production. Demandée par Clément
après le lot 4 (D25).

- **La base** : `content` accepte `full`, complet avec une image comme la
  photo détourée ; la migration du lot 1 est amendée (jamais jouée ailleurs
  que sur les piles). `check-collection.mjs` : 102 contrôles verts, dont
  trois nouveaux (le contenu accepté, la publication refusée sans image, un
  contenu inconnu refusé), rouges avant la modification. Empreinte des
  fonctions du 43 : **`08f1a26b51f61d4aef240606e3aec85c`** ; celle de la
  2.0.0 ne bouge pas (`113e88…`).
- **Le paquet partagé** : `VIGNETTE_CONTENTS` et `isImageContent` (photo
  détourée, photo pleine, image 16:9), lus par le back-office.
- **Le back-office** : « Une photo pleine » dans le choix du contenu, l'envoi
  en WebP 5:7 de 800 px dans `vignettes/photos/`, l'aperçu (photo en
  `object-fit: cover`, paysage en silhouette sans photo ou pas encore
  obtenue). `check-collection-bo.ts` : 42 ok.
- **L'app** : la photo remplit la fenêtre, centrée ; la case vide montre un
  soleil et des collines en silhouette, les mêmes qu'au back-office (un test
  compare les deux tracés). Le catalogue de dev gagne « Le plateau » (photo
  du comptoir, sans personne).
- **Les contrôles** : tests de l'app 1 530, du back-office 476 ; typage de
  l'app, du paquet et du back-office ; lint sans nouvel avertissement ;
  `check-collection-app.ts` 30 ok ; pile c42 laissée propre.
- **Recette** : sur l'iPhone 17 Pro, la photo pleine dans les quatre
  raretés (pastille, reflet, anneau d'or et sceau lisibles par-dessus), en
  taille S, et en case vide M et S ; l'aperçu du back-office rendu dans un
  Chrome sans fenêtre (photo, sans photo, case vide, S). Captures dans
  `~/.cache/bento-recette/c43/lot4bis/captures`.
- **Plus tard** : l'impression (46) et le site (48) devront connaître ce
  cinquième contenu.

### Lot 5, les écrans de l'album (9 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **Les composants** (`src/design/collection`, exportés par `@/design`) :
  `VignetteBox` (le plateau, les cases en rangées de `boxRows`, « ×3 »,
  « Nouvelle », le couvercle teinté à pois ou illustré, l'étiquette
  « Complète · 5/5 », en grand et en mini), `BoxShelf` (l'étagère, deux par
  rangée, nom et « 7/9 »), `CollectionSummary` (« 23 vignettes sur 42 », les
  boîtes complètes, la barre), `CollectionCard` (la carte des profils). Leurs
  mesures vivent dans `box-geometry.ts`, sans React, relues dans le code et
  la CSS du design par un test.
- **Les écrans** : l'onglet (v01 à v03, D26, D27), la boîte (v04, v08), la
  vignette et son retournement (v05, v06, sans « Partager », D28), la
  feuille d'une case vide (v07, D29), la collection d'un autre (v10), les
  entrées des profils (r02-25, r05-25, D30, D31) ; chargement et erreur sur
  chacun (v12). Ils portent la barre d'onglets (D34).
- **La boîte qui se ferme** (v08) : complète par une vignette nouvelle, elle
  joue l'arrivée (320 ms), la brillance (480 ms), le couvercle (360 ms) et
  les confettis, puis Collectionneur la première fois (D32) ; un toucher
  termine la fermeture ; sans animation, des fondus et pas de confettis. Le
  couvercle touché se rouvre (240 ms).
- **« Nouvelle »** (D20) : figée à l'ouverture de la série, puis
  `mark_vignettes_seen` et la collection rechargée.
- **Les données** : `useAccountAlbum` (le catalogue vu par le compte et
  `account_collection_of`), `markVignettesSeen`, la provenance du premier
  exemplaire (D33), les lignes de la boîte, de la fiche et de la bande ;
  `celebrateUnlocked` et `pendingUnlocks` pour Collectionneur ; `album` dans
  les routes à barre d'onglets.
- **Le catalogue de dev** : boîtes de 9 et de 4, boîte complète avec et sans
  couvercle, étagère, carte du profil.
- **Les contrôles** : tests de l'app 1 545 ; typage ; lint sans nouvel
  avertissement.
- **Recette sur simulateur** (iPhone 17 Pro, pile c42 et
  `~/.cache/bento-recette/c43/lot5/banc-aller.sql` : Les Popys 7 sur 9 avec
  doubles et une nouvelle, Les répliques complétées à l'instant, Éditions de
  janvier en taille M ; `av42_1` gardé, Les Popys complètes) : chaque écran
  comparé à sa maquette ; la fermeture de Les répliques prise en captures
  (couvercle, confettis, toast de Collectionneur) ; « Nouvelle » éteinte en
  base après l'ouverture ; la vignette d'un autre, datée sans provenance ;
  v02 en retirant puis en remettant les exemplaires du compte. Captures dans
  `~/.cache/bento-recette/c43/lot5/captures`.
- **Corrigé en route** : trois tapables confiaient leur style à une fonction
  de `pressed` (test d'accessibilité), passés à `usePress` ; l'indicateur de
  rafraîchissement restait bloqué en haut de l'onglet (D36) ; une Popy dont
  la case redevient vide gardait ses couleurs, iOS n'appliquant pas une
  teinte posée sur une image déjà chargée (`PopyImage` en pose une neuve).
- **Laissé à la recette d'ensemble du lot 6** : v03 (un compte non gardé
  connecté), v12 réseau coupé, le SE, le Pixel 8, le mode sans animation,
  130 et 200 %, VoiceOver et TalkBack.

### Lot 6, le partage, le récap et la recette d'ensemble (9 décembre 2026)

Sur `feat/ux-43-album-vignettes`, rien en production.

- **L'image partagée** (v13, D19, D37, D38) : `ShareCollectionCard`, une vignette en M penchée ou une boîte complète ouverte, sans doubles ni « Nouvelle », au format story de l'image du bento et dans ses zones sûres. Ses mesures, tirées du design, vivent dans `share-collection-rules.ts` (10 tests). Le fond à pois et le pied (`ShareDots`, `ShareFoot`) sont communs avec l'image du bento ; `shareCollectionImage` capture de la même façon et se replie sur l'adresse du profil. « Partager » sur sa vignette (bouton jaune), « Partager la boîte » sous la phrase d'une boîte complète à soi ; rien chez un autre compte. L'image ne suit pas la taille du texte.
- **Le récap Discord** (D39, D40) : la migration `20261209100000_recap_discord_collection.sql` ajoute les succès débloqués la veille et, collection allumée, les vignettes données et les boîtes complétées ; les signatures et le texte d'avant ne changent pas. `check-recap-discord.sql` passe à 21 contrôles. Le détail est dans `RECAP-DISCORD.md` (D6 à D9).
- **Le parcours de l'équipe** : une série créée au back-office local (« Les plateaux », trois vignettes : une photo pleine, une Popy détourée, une image 16:9), publiée, une vignette donnée depuis la fiche d'un compte, vue « Nouvelle » dans l'app, la boîte complétée, Collectionneur.
- **La recette d'ensemble** :
  - iPhone 17 Pro à 100, 130 et 200 % : l'étagère, la boîte, la fiche et son dos, le partage ;
  - SE à 100 % (la boîte en présentation compacte sous 700 points, D35) et au plus grand ; v03 avec un compte invité : la carte « Garde ton compte pour collectionner » au-dessus des boîtes en silhouette ;
  - Pixel 8 à 100 et 200 % : l'étagère, la boîte et ses trois sortes d'image, la fiche, l'image partagée (2 835 × 5 040, la même que sur iOS) ; v12 la pile coupée, la dernière collection lue s'affiche ; sans animation, la boîte complétée s'ouvre couvercle posé, sans confettis, puis le toast de Collectionneur ;
  - VoiceOver et TalkBack : les arbres d'accessibilité lus (idb sur iOS, uiautomator sur Android) donnent les mêmes libellés, « Le plateau, Les plateaux, 1 sur 3, rare », « Partager la boîte Les plateaux », « Rareté : rare ».
- **La compatibilité** :
  - le JavaScript de la mise à jour du 42 (`e60e6ed`) et celui de la 2.0.0 (`ac5a21a`), servis à la build de développement contre la base migrée, interrupteur allumé : l'accueil, Notifs et le profil marchent. Le 42 montre Collectionneur, la 2.0.0 « Nouveau succès débloqué », comme pour les succès du 42 ; aucune sorte nouvelle de Notifs n'y paraît ;
  - le back-office contre une base sans le 43 (sur le banc, les trois tables rangées dans un autre schéma et la colonne de l'interrupteur renommée, puis tout remis) : la rubrique et le suivi disent que la migration n'est pas jouée, la fiche d'un compte « L'album arrive avec la migration de la collection » ; les succès, la configuration et la liste des comptes marchent.
- **Les contrôles** : sur la pile c42 remise à neuf, toutes les migrations jouées, `check-collection.mjs`, `check-achievements.mjs`, `check-notifications.mjs`, `check-guest-claims.mjs`, `check-follows.mjs`, `check-social.mjs`, `check-social-links.mjs` et `check-whys.mjs` sans échec ; `check-collection-app.ts`, 30 contrôles ; `check-achievements-app.ts`, 23, collection éteinte puis allumée. Tests de l'app 1 556 ; la CI rejouée en local (lint, typage, tests, builds, e2e de la landing), verte.
- **Corrigé en route** :
  - un album périmé ne se relisait pas au retour sur l'onglet, les onglets restant montés : `useRefreshOnFocus` relit les albums lus il y a plus de 30 s à chaque retour ;
  - l'accent de « LES RÉPLIQUES » était rogné à 130 % et perdu à 200 % sur l'étagère : l'interligne du nom suit la police (`shelfTitleLineHeight`, testé) ;
  - le squelette de l'onglet et d'une boîte touchait les bords : il prend la marge de l'écran ;
  - VoiceOver disait « Rareté, RARE » : « Rareté : rare » ;
  - `check-achievements-app.ts` ignorait que Collectionneur est caché collection éteinte (D11), et cherchait un compte à succès avant d'en créer un ;
  - une espace insécable écrite telle quelle dans `bento.ts` (lot 3) faisait échouer le lint : elle s'écrit `\u00a0`.
- **Constats laissés** :
  - une boîte qui se complète pendant qu'elle est ouverte s'affiche complète sans l'animation, jouée à l'ouverture suivante (accepté) ;
  - sur le banc, le geste tiré envoyé par idb ne déclenche pas le rafraîchissement (le banc, pas l'app) ;
  - `check-collection.mjs` suppose une base neuve (« Les Popys » en brouillon) : sur un banc où la série est publiée, six échecs en cascade ;
  - `check-push-social.mjs` demande le catalogue local, absent d'une pile neuve ;
  - au démarrage à froid d'une build de développement Android, expo-router avertit d'une mise à jour d'état avant montage (la lecture du lien initial), hors du code du chantier.

Captures dans `~/.cache/bento-recette/c43/lot6/captures`.
