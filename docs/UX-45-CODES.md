# Chantier 45 · Les codes

> Spécification et planification écrites le 11 décembre 2026, à partir du
> code de `main` (`1f60f3c`, le 44 fusionné par la PR #175) et de lectures
> de la production en lecture seule, projet « My Bento Pop ». Aucune
> écriture en production.
>
> **Ce que demande la roadmap** ([`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md),
> chantier 45, jalon B) : le code d'épisode, dit à l'antenne, valable 7 jours
> et une fois par compte, qui donne une vignette fixe ; le code unique, à
> usage unique, celui des cartes imprimées ; la saisie dans l'app ; le lien
> `bento-pop.com/vignette/…` qui ouvre l'app depuis l'appareil photo ; au
> back-office, le code d'épisode et le suivi de ses usages (§12.4) ; 10 essais
> ratés par heure (D25), l'app qui demande avant d'utiliser un code venu
> d'un lien (D31). Pas de dessin de Rob. Sortie avec la 2.5 du store.
>
> **Le design est livré** : écrans q01 à q04, v02 et v07 de
> `docs/design-2-5/ecrans/`, composant `CodeInput`, règles et textes dans
> [`LISEZMOI-2-5.md`](./design-2-5/LISEZMOI-2-5.md) (chantier 45).
>
> **Arbitré le même jour par Clément**, en QCM, D1 à D4 (§14), l'option
> recommandée chaque fois : l'équipe choisit n'importe quel mot, O et 0 se
> valent comme I, L et 1 ; les codes à usage unique sont prêts dans la base
> et l'app, mais ne se créent qu'avec les cartes du 46 ; le code d'un compte
> pas encore gardé est mis de côté en base, la vignette arrive quand il est
> gardé ; une boîte d'épisodes se prépare en entier, ses cases à venir
> masquées et datées. D5 à D24 sont pris par la spécification. Effort M,
> cinq lots (§12), chacun validé avant le suivant, sur `feat/ux-45-codes`,
> partie de `main`.
>
> Cf. [le chantier 44](./UX-44-CAPSULES.md) pour la révélation, la case
> silhouette datée et la remise à la lecture ; [le chantier 43](./UX-43-ALBUM-VIGNETTES.md)
> pour les séries, les vignettes et les exemplaires ; le chantier 35
> (`20261202100000_guest_claims.sql`) pour l'empreinte des codes et le
> plafond des essais.

---

## 1. Intention

### 1.1 Le besoin

Les capsules (44) récompensent ce qu'on fait dans l'app. Le code récompense
ce qu'on regarde : **un mot dit dans l'émission**, à taper dans l'app, qui
donne la vignette de l'épisode. Il ramène vers les vidéos et les podcasts,
et le récap Discord dira combien de gens l'ont entendu.

Deux sortes de codes :

- **le code d'épisode** : un mot choisi par l'équipe (« RAMUNE »), le même
  pour tout le monde, valable 7 jours après la diffusion, une fois par
  compte ;
- **le code unique** : 8 signes tirés au hasard (« K7MX-2QPA »), imprimés
  sur une carte, qui ne marchent qu'une fois. Les cartes sont le 46 ; le 45
  apprend à l'app et à la base à s'en servir, pour que la build 2.5 sache
  les lire.

Le lien `bento-pop.com/vignette/<code>` porte l'un ou l'autre : le QR d'une
carte, ou un lien sous une vidéo. Lu par l'appareil photo, il ouvre l'app,
qui demande avant d'utiliser le code.

### 1.2 Mesuré le 11 décembre 2026, en production

- **100 comptes membres, dont 9 gardés** ; 39 profils d'invité composés
  par l'équipe.
- **Les codes d'invité du 35** : aucun tiré à ce jour, aucun essai raté
  dans la journée. Le plafond de 10 ratés par heure n'a encore servi à
  personne.
- **Les séries** : une seule, « Les Popys », permanente, en brouillon.
  Aucune série d'épisode.
- **La collection** est éteinte, les capsules allumées (vérifié au
  back-office et en base le 11 décembre).
- **La télémétrie** ne voit que des apps 2.0.0.
- **Les épisodes** vivent dans la base du site (`landing_show_episodes` :
  `id`, `episode_number`, `title`, `published_at`, `status`), pas dans
  celle de l'app.

### 1.3 Ce qui rend le chantier simple

- `vignette_copies.source` accepte déjà `code` ; `vignette_series.kind`
  accepte déjà `episode` (43).
- **L'empreinte d'un code et le plafond des essais existent** depuis le 35 :
  `guest_code_hash(p_code)` (majuscules, sans tiret ni espace, O lu 0, I et
  L lus 1, sha256) et `guest_claim_attempts` avec `guest_claim_too_many`.
- **La révélation existe** : celle de l'ouverture d'une capsule (44), sans
  l'emballage, est l'écran q02.
- **La case silhouette datée existe** : celle d'une édition à venir (D3 du
  44), masquée par la base dans `collection_catalogue`.
- **La remise à la lecture existe** : les capsules d'avant arrivent quand un
  compte devient gardé (D1 du 44) ; un code mis de côté fait pareil.
- **Garder son compte garde son identifiant** : un compte anonyme qui ajoute
  son e-mail reste le même compte, donc un code mis de côté le suit.

## 2. Objectif et critères de succès

1. Un compte gardé tape le mot dit dans l'émission dans « J'ai un code » :
   la vignette de l'épisode arrive tout de suite, révélée sans emballage
   (q01, q02).
2. Le même code ne donne rien une seconde fois, au même compte ; il ne
   marche plus après sa fin ; chaque refus a sa phrase et sa suite (q03).
3. Dix essais ratés en une heure bloquent la saisie jusqu'à l'heure écrite.
4. Le lien `bento-pop.com/vignette/<code>` ouvre l'app (build 2.5) sur une
   feuille qui demande avant d'utiliser le code (q04).
5. Un compte pas encore gardé voit « Une vignette t'attend » ; la vignette
   arrive quand il garde son compte, même après la fin du code.
6. Une case d'épisode à venir ne dit rien de l'épisode, même aux visiteurs :
   sa silhouette, sa rareté et la date d'ouverture de son code.
7. L'équipe crée le code d'un épisode, voit qui l'utilise, le coupe s'il
   fuit, coupe tous les codes : sans développeur.
8. La 2.0.0 marche comme avant ; la collection éteinte, aucun code ne marche.

## 3. Périmètre

**Dans le chantier** : la base (codes, usages, mise de côté, plafond,
catalogue, interrupteur, gestes du back-office, ligne du récap), le
back-office (onglet Codes, code d'un épisode, suivi, éditeur d'une émission,
fiche d'un compte), l'app (« J'ai un code », saisie, révélation, refus,
lien, compte pas gardé, cases d'épisode à venir, v02 et v07), le filtre
Android du lien, la recette.

**Hors du chantier** :

- les lots de cartes, leurs numéros (« 37/200 »), le PDF et le QR du stand :
  46 (D2) ;
- l'échange d'une vignette d'épisode manquée : 47 ;
- la page `bento-pop.com/vignette/…` sans l'app (w03) : 48 ;
- le chemin `/vignette/*` dans le fichier d'association d'Apple, et la
  version minimale : 49 (D20).

## 4. Ce que disent le code et la base

### 4.1 La base de l'app

- `collection_open()`, `is_kept_member(p_user)`, `collection_catalogue`
  (réécrit au 44 pour masquer l'édition à venir, colonne `vignette_hidden`).
- `vignettes.provenance` (60 signes), saisie au back-office, lue par la case
  vide (v07).
- Les déclencheurs du 43 et du 44 sur `vignette_copies` : une boîte complète
  donne Collectionneur, et sa capsule.
- `guest_claim_attempts (user_id, at)` : les ratés de la journée, sans accès
  client ; `guest_claim_too_many(p_user)` ne rend qu'un oui ou un non.

### 4.2 Les épisodes, dans la base du site

`landing_show_episodes` : identifiant `uuid`, numéro (facultatif), titre,
date de publication, statut. Le back-office les lit et les écrit déjà
(« Émissions »). Les deux bases sont séparées : un code ne peut pas pointer
un épisode par une clé.

### 4.3 L'app

- L'album (`app/(tabs)/collection.tsx`) laisse la place de « J'ai un code »
  (D22 du 43).
- La feuille d'une case vide (`EmptyCaseSheet`) dit la provenance et, pour
  une édition à venir, sa date (44).
- L'ouverture d'une capsule (`CapsuleOpening.tsx`) contient la révélation
  dont q02 a besoin.
- « J'ai un code d'invité » (35, `src/lib/guest-claim.ts`) reste à part :
  autre champ, autre usage.
- Aucune route ne répond à `/vignette/…`. Sans route, Expo Router affiche
  son écran « Unmatched Route », en anglais.

### 4.4 Le back-office

- `/collection` a quatre onglets (Séries, Succès, Capsules, Suivi).
- « Émissions » est une liste avec un éditeur en feuille, sans page par
  épisode.
- `/utilisateurs/[id]` montre l'album et les capsules d'un compte.

### 4.5 Les liens

- **iOS** : l'app déclare `applinks:bento-pop.com` ; le site sert
  `/.well-known/apple-app-site-association` avec le seul chemin `/u/*`.
- **Android** : un filtre `https://bento-pop.com/u/…` vérifié
  (`autoVerify`), dans `app.json` : du natif, qui ne change qu'avec une
  build.
- Le schéma `bentopop://` ouvre toute route de l'app.

## 5. Le design

Livré et arbitré. Ce que l'app en reprend :

- **q01** : « J'ai un code », poussé ; « Un code, une vignette », le champ
  `CodeInput` (capitales espacées en Fredoka, saisie passée en capitales,
  espaces et tirets ignorés), l'aide sous le champ, « Valider », l'encadré
  qui dit ce que marche un code et le QR à lire avec l'appareil photo.
- **q02** : la révélation sans emballage ni hasard, sur-titre « CODE DE
  L'ÉPISODE 142 », la vignette, son nom, « Les répliques · n° 5 sur 6 »,
  « Ajoutée à ta collection. », « Voir dans l'album ».
- **q03** : les six refus, chacun sa phrase sous le champ, annoncée par le
  lecteur d'écran, et sa suite (tableau du `LISEZMOI`).
- **q04** : la feuille ouverte par le lien, par-dessus l'écran où l'on
  était : sur-titre de provenance, « Une vignette pour toi », le dos de la
  vignette (série et rareté), la phrase, « L'ajouter à ma collection »,
  « Annuler » ; et pas encore de compte : « Une vignette t'attend »,
  « Composer mon bento », « Plus tard ».
- **v07** : la case vide d'un épisode, « Comment l'obtenir » (« Avec le code
  de l'épisode 142, dit à l'antenne le 14 janvier. Il marche une fois par
  compte, jusqu'au mercredi 20 janvier. »), « J'ai un code ». La saison s'y
  ajoute (D25).
- **v01, v02** : « J'ai un code » dans l'album ; les codes parmi les façons
  de gagner ses premières vignettes.
- **Aucun prix, aucune monnaie, aucun mot d'achat.**

Deux écarts au design, tirés des décisions :

- **Un compte pas encore gardé** (D3, D14) : au lieu du refus rouge n° 6
  (« Les codes sont réservés aux comptes gardés. »), le code valide est mis
  de côté et la feuille de q04 « Une vignette t'attend » s'ouvre, avec
  « Composer mon bento » s'il n'a pas de profil, « Garder mon compte » s'il
  en a un. Le refus n° 6 ne paraît plus.
- **L'aide sous le champ** (D1) : « Lettres et chiffres. O et 0, I et 1 :
  c'est pareil. » au lieu de « jamais de 0, de O, de 1 ni de I », puisque
  les mots de l'émission peuvent porter un O ou un I.

## 6. La base

Une migration, `apps/mobile/supabase/migrations/20261211100000_codes.sql`.

### 6.1 Les codes

`vignette_codes`, sans accès client :

- `kind` : `episode` ou `card` ;
- `code_hash`, **unique pour toujours** (D8) : l'empreinte de
  `guest_code_hash`, la même normalisation que les codes d'invité (D1) ;
- `word` : le mot en clair, pour un code d'épisode seulement (D9) ; une
  carte n'a que son empreinte (46) ;
- `vignette_id` : la vignette qu'il donne ;
- pour un épisode (D5) : `episode_id` (l'identifiant de l'épisode dans la
  base du site), `episode_number`, `episode_title`, recopiés à la création ;
- `opens_at`, `ends_at` : la fenêtre ; une carte peut n'avoir pas de fin ;
- `cut_at`, `cut_reason` : coupé par l'équipe ;
- `created_at`, `created_by`.

Garde-fous en base :

- un code d'épisode donne une vignette d'une série de type `episode`, une
  carte une vignette de n'importe quelle série sauf `edition` ;
- **un code d'épisode vivant par vignette et par épisode** (D7) ;
- le mot : de 4 à 12 signes une fois normalisé, lettres sans accent et
  chiffres seulement (D10) ;
- la fin après l'ouverture ; le mot, la vignette et l'épisode ne changent
  plus une fois le code ouvert.

`vignette_code_claims`, sans accès client : `(code_id, user_id)`,
`claimed_at`, `copy_id` et `delivered_at` remplis à la remise. **Une carte
n'a qu'une ligne** (index sur `code_id` pour les cartes). Le compte est
celui d'`auth.users` : un compte sans profil peut mettre un code de côté.

### 6.2 Utiliser un code

Deux fonctions, ouvertes à `authenticated` seulement, qui rendent un
`jsonb` (un refus attendu n'est pas une erreur) :

- **`preview_vignette_code(p_code)`** : ce que donnerait le code, sans rien
  consommer. Sert à la feuille du lien (q04) : la provenance, le dos de la
  vignette (série, rareté, teinte), la fin du code, et si le compte est
  gardé et a un profil.
- **`use_vignette_code(p_code)`** : l'utilise. Compte gardé : l'exemplaire
  est posé tout de suite (`source = 'code'`) et la réponse porte de quoi
  révéler la vignette (q02), « nouvelle » ou « ×2 ». Compte pas gardé : le
  code est mis de côté (§6.4).

Saisi dans l'app, le code s'utilise d'un coup (q01 puis q02) ; venu d'un
lien, l'app montre l'aperçu et attend « L'ajouter à ma collection » (D31 de
la roadmap, D13).

Un code d'épisode marche une fois par compte ; une carte une fois en tout.
Une vignette déjà dans l'album donne un double, comme une capsule.

### 6.3 Les refus et le plafond

| Réponse         | Quand                                                      | Essai raté ? |
| --------------- | ---------------------------------------------------------- | ------------ |
| `unknown`       | aucun code, un code pas encore ouvert, un code coupé (D12) | oui          |
|                 | sauf, coupé, pour qui l'avait déjà : `already_yours`       |              |
| `expired`       | la fin est passée ; rend la date et la vignette            | non          |
| `already_yours` | ce compte l'a déjà utilisé ; rend la vignette              | non          |
| `card_used`     | la carte a servi à un autre compte                         | non          |
| `rate_limited`  | 10 ratés dans l'heure ; rend l'heure de reprise            | non          |
| `disabled`      | collection ou codes éteints                                | non          |

- **Le plafond est celui des codes d'invité** (D11) : la même table
  `guest_claim_attempts`, le même compte de 10 ratés par heure, que l'on
  rate un code d'invité ou un code de vignette.
- **L'heure de reprise** (D25 de la roadmap) : une fonction neuve,
  `code_attempts_retry_at(p_user)`, rend l'heure où le plus ancien raté qui
  compte sort de l'heure. Le 35 garde sa phrase « Réessaie dans une heure ».
- Rien ne fuit avant l'épisode : un mot pas encore ouvert répond comme un
  mot inconnu (D12).

### 6.4 Les comptes pas encore gardés

Arbitré par Clément (D3) :

- un code valide utilisé par un compte pas gardé est **mis de côté** : une
  ligne de `vignette_code_claims` sans exemplaire ;
- les vérifications se font à ce moment-là : la fenêtre du code d'épisode,
  la carte pas encore servie ; une carte mise de côté ne sert plus à
  personne d'autre ;
- **la remise** (D15) : `my_code_claims()` pose les exemplaires mis de côté
  dès que le compte est gardé et la collection allumée, même après la fin du
  code, même codes coupés, et rend ceux qu'elle vient de poser ; l'app
  l'appelle à la lecture de l'album et juste après « Garder mon compte », et
  le dit en toast ;
- un compte qui garde son compte sur un autre téléphone, par « J'ai déjà un
  compte », ne retrouve pas un code mis de côté par l'autre : c'était un
  autre compte.

### 6.5 Le catalogue : les cases d'épisode à venir

`collection_catalogue` gagne, par vignette, `code_episode_number`,
`code_opens_at` et `code_ends_at` (le code d'épisode vivant de la case).
Arbitré par Clément (D4) :

- une boîte d'épisodes se prépare en entier, puis sort, comme une boîte
  d'éditions ;
- **la vignette d'une série d'épisode est masquée par la base tant qu'aucun
  code ne s'est ouvert pour elle** (D16), comme l'édition à venir : ni nom,
  ni contenu, ni dos ; sa case, sa rareté, sa teinte, le numéro de l'épisode
  et la date d'ouverture de son code, ou rien si elle n'a pas encore de code ;
- une fois le code ouvert, elle se montre, même code fini ou coupé.

Le mot ne sort jamais de la base, ni par le catalogue ni par les refus.

### 6.6 L'interrupteur

`app_config.codes_enabled`, **allumé par défaut** (D17) : il ne compte que
la collection allumée. `codes_open()` vaut `collection_open()` et lui.
Éteints, aucun code ne marche ni ne se met de côté, « J'ai un code »
disparaît ; ceux déjà mis de côté arrivent quand même.

### 6.7 Les gestes du back-office

Écrits en service-role, côté serveur, chacun au journal :

- `admin_create_episode_code` : le mot, la vignette, l'épisode recopié, la
  fenêtre ; refuse un mot déjà servi, même coupé, et une vignette qui n'est
  pas d'une série d'épisode ;
- `admin_update_episode_code` : la fenêtre, et le mot ou la vignette tant
  que le code n'est pas ouvert ;
- `admin_cut_code` : coupe un code, avec son motif ; ce qui est déjà donné
  ou mis de côté reste (D18) ;
- `admin_code_stats` : par code, les comptes qui l'ont utilisé, ceux mis de
  côté, le premier et le dernier usage ; en tout, les essais ratés de la
  journée et les comptes bloqués par le plafond.

Une carte (46) passera par les mêmes tables et les mêmes fonctions de
l'app : seul le geste qui tire un lot de cartes lui manque.

### 6.8 Le récap Discord

Le récap de 8 h gagne, collection allumée, une ligne : les vignettes
données par code la veille, par épisode (« Codes : 14 vignettes, épisode
142 »), et celles mises de côté (D19).

## 7. Le back-office

### 7.1 L'onglet Codes

`/collection/codes`, cinquième onglet de la rubrique :

- **l'interrupteur des codes** en tête, avec l'état de la collection, comme
  celui des capsules ;
- **la liste des codes d'épisode**, le plus récent d'abord : le mot,
  l'épisode, la vignette (aperçu au cadre), la fenêtre et son état (à venir,
  ouvert, fini, coupé), les comptes qui l'ont utilisé, ceux mis de côté ;
- **« Nouveau code d'épisode »** ;
- **les essais ratés** de la journée et les comptes bloqués à cette heure.

### 7.2 Un code d'épisode

- **L'épisode** : choisi parmi ceux du site (« Émissions »), numéro et titre
  recopiés.
- **Le mot** (D6) : tapé par l'équipe, ou proposé par le back-office parmi
  une liste de mots écrite dans le code (cuisine japonaise, pop culture,
  vocabulaire de l'émission), jamais servis. Lettres sans accent et
  chiffres, de 4 à 12 ; un mot avec accent est refusé avec sa forme sans
  accent proposée (« CRÊPE » : « CREPE ? »). Le back-office dit si le mot a
  déjà servi.
- **La vignette** : une case d'une série de type épisode qui n'a pas encore
  de code. Sa provenance se remplit d'elle-même si elle est vide (« Code de
  l'épisode 11, saison 2 », D25).
- **La fenêtre** : l'ouverture à la date de publication de l'épisode sur le
  site (ou maintenant), la fin le septième jour, celui de l'ouverture
  compris, à 23 h 59 heure de Paris (D21) ; les deux se changent tant que le code n'est pas fini.
- **Le suivi en direct** : comptes, mis de côté, premier et dernier usage.
- **« Couper ce code »**, avec son motif, confirmé.

Le back-office prévient : série en brouillon (le code ne donnera rien tant
qu'elle n'est pas sortie), collection ou codes éteints.

### 7.3 L'éditeur d'une émission

Dans « Émissions », l'éditeur d'un épisode montre son code s'il en a un
(le mot, la fenêtre, l'état) et mène à l'onglet Codes ; sinon « Créer le
code de cet épisode », qui ouvre « Nouveau code d'épisode » prérempli.

### 7.4 La fiche d'un compte

`/utilisateurs/[id]` gagne « Ses codes » : chaque code utilisé ou mis de
côté, sa date, la vignette. Pour le support d'une carte (46), le don d'une
vignette du 43 suffit.

### 7.5 Les règles

Celles de la rubrique : `admin_users` et MFA, service-role côté serveur,
chaque action au journal et couverte par `audit-coverage.test.ts`. Le BO
tient sur une base sans le 45 : l'onglet dit que la migration manque, le
reste se lit, comme au 44 ; à vérifier au lot 5.

## 8. L'app

### 8.1 Les données

- `src/lib/codes.ts` : la normalisation de la saisie (capitales, sans
  accent, sans espace ni tiret), l'affichage (`K7MX-2QPA` pour 8 signes, le
  mot tel quel sinon), les phrases des refus, l'heure de reprise en heure de
  Paris, la carte d'un aperçu ; testés.
- `use-codes.ts` : utiliser, prévisualiser, `my_code_claims()` à la lecture
  de l'album et après « Garder mon compte », l'album relu après une remise.
- `codes_enabled` lu avec la configuration gardée (D13 du 43).
- `parseAppCatalogue` lit les colonnes du code : la case d'épisode à venir
  (silhouette, « Épisode 142 », « dès le 14 janv. »), la case ouverte (v07).

### 8.2 Les écrans

- **« J'ai un code »** dans l'album (v01) et dans la feuille d'une case
  d'épisode (v07) ; les codes dans v02. Rien si la collection ou les codes
  sont éteints.
- **`app/code.tsx`** (q01, q03) : le champ, « Valider », les refus sous le
  champ avec leur suite ; « Trop d'essais » désactive le champ et le bouton
  jusqu'à l'heure dite ; « Voir la vignette » ouvre sa fiche ; « Un souci
  avec ta carte ? Écris-nous » ouvre un e-mail à l'adresse publique du
  site, contact@bento-pop.com (l'app n'a pas encore d'entrée « Nous
  écrire »).
- **La révélation** (q02) : la partie révélation de `CapsuleOpening`,
  sortie en composant partagé, sans emballage ni tirage ; « Voir dans
  l'album » ouvre la boîte de la vignette.
- **Le compte pas gardé** : la feuille « Une vignette t'attend » de q04,
  après la saisie comme après un lien (D14).
- **Le toast de la remise** : « Ta vignette de l'épisode 142 est arrivée. »,
  qui mène à la révélation.

### 8.3 Le lien

- **`app/vignette/[code].tsx`** : une route en feuille transparente
  par-dessus l'écran ouvert (q04). Elle prévisualise, puis demande ; un
  refus s'y écrit avec la même phrase que q03.
- **Android** : le filtre de `app.json` gagne `pathPrefix "/vignette/"`,
  vérifié comme `/u/` : du natif, qui part avec la build 2.5 (D20).
- **iOS** : le chemin `/vignette/*` s'ajoute au fichier d'association du
  site à la sortie de la 2.5 (49, D20). Au banc, le lien se teste par
  `bentopop://vignette/<code>`, qui mène à la même route.

### 8.4 Accessibilité

- La phrase d'un refus est annoncée dès qu'elle paraît.
- Le champ se nomme « Ton code » ; la valeur se lit signe par signe.
- Une case d'épisode à venir se lit « Épisode 142, pas encore obtenue, son
  code s'ouvre le 14 janvier ».
- 130 et 200 % de texte, iPhone SE, Pixel 8, VoiceOver et TalkBack.

## 9. Le récap Discord

Cf. §6.8 : une ligne de plus, collection allumée.

## 10. Compatibilité et mise en service

**Ce que voient les versions publiées** :

- **2.0.0, avec ou sans la mise à jour du 42** : rien ne change ; elle
  n'appelle aucune des nouvelles fonctions.
- **Le lien `/vignette/…`** : aucun iPhone ne l'ouvre dans l'app avant que
  le chemin soit dans le fichier d'association (49). Un Android en 2.0.0 ne
  l'ouvre jamais dans l'app : il va au site (48). Le 49 décide pour les
  iPhone restés en 2.0.0 après l'ajout du chemin, qui tomberaient sur
  « Unmatched Route » (version minimale relevée, ou route ajoutée par une
  mise à jour à distance).

**L'ordre de mise en service**, comme le 43 et le 44 : la fusion (le
back-office repart seul) ; la migration mobile en production ; le
back-office vérifié en lecture, la collection toujours éteinte : l'équipe
prépare ses boîtes d'épisodes et leurs codes ; l'app part dans la build 2.5
(49).

**Écritures en production** : deux tables neuves, un interrupteur, des
fonctions ; `collection_catalogue` et une fonction du récap réécrites ;
aucune donnée existante modifiée.

## 11. Le banc

Celui du 44, dans `~/.cache/bento-recette/c42`, après avoir vérifié ce que
tiennent les autres sessions :

- la pile mobile `bento-pop-c42` (API 54441), avec la migration du 45 ;
- la pile du site `bento-pop-c43site` pour les épisodes et les images ;
- le back-office local en session simulée ;
- Metro et les builds de développement (17 Pro, SE, Pixel 8) ; le lien par
  `bentopop://` (`xcrun simctl openurl`, `adb shell am start`) ;
- pour la compatibilité, le JavaScript de la 2.0.0 servi à la même build,
  prouvé chargé, contre la base migrée.

## 12. Les lots

Chacun validé par Clément avant le suivant.

1. **La base** : la migration, `check-codes.mjs` (chaque refus et ce qu'il
   compte, une fois par compte, une carte une fois en tout, la fenêtre, le
   mot pas encore ouvert, le mot coupé, O et 0, I, L et 1, les accents, le
   plafond partagé avec les codes d'invité et l'heure de reprise, la mise de
   côté et la remise au compte gardé même après la fin, la case masquée aux
   visiteurs, l'interrupteur, les comptes gardés seuls, Collectionneur au
   passage, les droits), les défauts introduits exprès, `check-codes.sql`
   pour la mise en service, la ligne du récap, les types.
2. **Le back-office** : l'onglet Codes, le code d'un épisode, le mot proposé,
   la fenêtre, le suivi, couper un code, l'interrupteur, l'éditeur d'une
   émission, la fiche d'un compte, le journal ; `check-codes-bo.ts` ;
   recette au navigateur contre la pile locale.
3. **La saisie et la révélation** : `codes.ts`, « J'ai un code » (v01, v02,
   v07), q01, q02, les six refus de q03, les cases d'épisode à venir ;
   testés, captures.
4. **Le lien et les comptes pas gardés** : la route `/vignette/[code]`, les
   deux feuilles de q04, la mise de côté et sa remise, le toast, le filtre
   Android ; captures.
5. **La recette d'ensemble** : 17 Pro, SE, Pixel 8, 130 et 200 %, VoiceOver
   et TalkBack ; la 2.0.0 contre la base migrée ; du back-office à l'album :
   une boîte d'épisodes préparée, un code créé, tapé, refusé, ouvert par un
   lien, mis de côté puis remis ; la CI rejouée en local ; puis la mise en
   service du §10.

## 13. Définition de terminé

1. Un mot d'épisode donne sa vignette une fois par compte, pendant sa
   fenêtre ; une carte une fois en tout (au banc, en attendant le 46).
2. Les six refus disent leur phrase et leur suite ; le plafond bloque à 10
   ratés par heure et écrit l'heure de reprise.
3. Le lien ouvre la feuille qui demande, compte gardé ou pas.
4. Un code mis de côté arrive au compte gardé, même après sa fin.
5. Une case d'épisode à venir ne dit rien de l'épisode, même aux visiteurs.
6. Au back-office : créer, proposer un mot, suivre, couper, éteindre.
7. La 2.0.0 marche comme avant ; 130 et 200 %, VoiceOver et TalkBack.
8. La migration en production, le back-office redéployé et vérifié, la
   collection toujours éteinte ; la CI locale verte.

## 14. Décisions

| #       | Décision                                                                                                                                                                                                                                                                                                                                                              |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | L'équipe choisit n'importe quel mot de 4 à 12 lettres ou chiffres ; la base et l'app lisent O et 0 comme le même signe, et I, L et 1 aussi (la normalisation des codes d'invité). Les cartes du 46 gardent leur alphabet sans 0, O, 1 ni I. L'aide sous le champ devient « Lettres et chiffres. O et 0, I et 1 : c'est pareil. » ; arbitré par Clément le 11 décembre |
| **D2**  | Les codes à usage unique sont prêts dans la base et l'app dès le 45, essayés au banc ; seules les cartes du 46 en créent ; arbitré par Clément le 11 décembre                                                                                                                                                                                                         |
| **D3**  | Le code valide d'un compte pas encore gardé est mis de côté en base, aussitôt vérifié ; la vignette arrive quand le compte est gardé, même après la fin du code ; une carte mise de côté ne sert plus à personne d'autre ; arbitré par Clément le 11 décembre                                                                                                         |
| **D4**  | Une boîte d'épisodes se prépare en entier avant de sortir, comme une boîte d'éditions ; la case dont le code n'est pas encore ouvert montre sa silhouette et sa date, sans la réplique ; arbitré par Clément le 11 décembre                                                                                                                                           |
| **D5**  | Le code vit dans la base de l'app ; l'épisode du site y est recopié (identifiant, numéro, titre), les deux bases étant séparées                                                                                                                                                                                                                                       |
| **D6**  | Le code se crée dans un onglet « Codes » de la rubrique Collection ; l'éditeur d'une émission montre le sien et y mène ; le back-office propose un mot pris dans une liste écrite dans le code                                                                                                                                                                        |
| **D7**  | Un code d'épisode vivant par épisode et par vignette ; une vignette par code                                                                                                                                                                                                                                                                                          |
| **D8**  | Un mot servi ne revient jamais, même coupé : l'empreinte est unique pour toujours                                                                                                                                                                                                                                                                                     |
| **D9**  | Le mot d'un épisode se garde en clair, lisible au back-office seulement (il se dit à l'antenne) ; une carte ne garde que son empreinte                                                                                                                                                                                                                                |
| **D10** | Pas d'accent dans un mot : le back-office propose la forme sans accent, l'app retire les accents de la saisie                                                                                                                                                                                                                                                         |
| **D11** | Le plafond est partagé avec les codes d'invité : la même table, 10 ratés par heure en tout                                                                                                                                                                                                                                                                            |
| **D12** | Un mot pas encore ouvert ou coupé répond comme un mot inconnu, et compte comme un raté, sauf un mot coupé pour qui l'avait déjà utilisé ou mis de côté (amendé au lot 5) ; un code fini, déjà utilisé, ou une carte servie ne comptent pas                                                                                                                            |
| **D13** | Tapé dans l'app, le code s'utilise d'un coup ; venu d'un lien, l'app demande d'abord (D31 de la roadmap)                                                                                                                                                                                                                                                              |
| **D14** | Pour un compte pas gardé, la feuille « Une vignette t'attend » remplace le refus n° 6 de q03 ; son bouton est « Composer mon bento » sans profil, « Garder mon compte » avec                                                                                                                                                                                          |
| **D15** | La remise se fait à la lecture, par `my_code_claims()`, collection allumée, même codes éteints ; un toast la dit                                                                                                                                                                                                                                                      |
| **D16** | La vignette d'une série d'épisode est masquée par la base tant qu'aucun code ne s'est ouvert pour elle ; ouverte une fois, elle reste visible                                                                                                                                                                                                                         |
| **D17** | `codes_enabled`, allumé par défaut, ne compte que la collection allumée ; éteint, « J'ai un code » disparaît et rien ne se met de côté                                                                                                                                                                                                                                |
| **D18** | Couper un code arrête les usages ; ce qui est donné ou mis de côté reste                                                                                                                                                                                                                                                                                              |
| **D19** | Pas de push ni de ligne de Notifs pour un code : c'est le compte qui fait le geste ; le récap Discord gagne sa ligne                                                                                                                                                                                                                                                  |
| **D20** | Le filtre Android de `/vignette/` part dans la build 2.5 ; le chemin iOS s'ajoute au site à la sortie (49), qui décide aussi du sort des iPhone restés en 2.0.0                                                                                                                                                                                                       |
| **D21** | La fin d'un code d'épisode tombe à 23 h 59, heure de Paris, le septième jour, celui de l'ouverture compris (dit le jeudi 14 janvier, il marche jusqu'au mercredi 20, comme v07) : la phrase « jusqu'au mercredi 20 janvier » dit vrai toute la journée                                                                                                                                                                                                          |
| **D22** | La révélation de q02 est celle de la capsule, sortie en composant partagé, sans emballage ni tirage                                                                                                                                                                                                                                                                   |
| **D23** | Un code utilisé pour une vignette déjà dans l'album donne un double, comme une capsule                                                                                                                                                                                                                                                                                |
| **D24** | Le 45 est fusionné éteint, comme le 43 et le 44 : base et back-office en service, la collection éteinte, l'app dans la build 2.5                                                                                                                                                                                                                                      |
| **D25** | La saison va avec le numéro (13 décembre, après la mise en service) : sur le site, les numéros recommencent à chaque saison, il y a deux épisodes 11. Le code recopie aussi la saison ; « Code de l'épisode 11, saison 2 » dans une étiquette, « l'épisode 11 de la saison 2 » dans une phrase                                                                        |

## 15. Livraisons

### Lot 1, la base (11 décembre 2026)

Sur `feat/ux-45-codes`, rien en production.

- **La migration** `20261211100000_codes.sql`, jouée et rejouée sur la pile
  `bento-pop-c42` (API 54441) : l'interrupteur, les deux tables et leurs
  garde-fous, l'aperçu et l'usage avec leurs refus, l'heure de reprise, la
  remise des codes mis de côté, le catalogue qui masque les cases
  d'épisode à venir, les gestes du back-office, la ligne du récap.
- **`check-codes.mjs`** : 170 contrôles verts en 15 parties, passages
  répétés. Il remet les interrupteurs comme il les a trouvés et efface
  tout ce qu'il crée. La remise est éprouvée à deux lectures simultanées,
  et à une remise tenue ouverte deux secondes pendant qu'une seconde
  arrive : la seconde attend, puis ne remet rien.
- **Les défauts introduits exprès** (`~/.cache/bento-recette/c45/defauts.py`) :
  48 défauts, tous attrapés : l'interrupteur ignoré, un raté pas compté, un
  code pas encore ouvert, coupé ou fini qui marche, les refus « déjà
  utilisé » et « carte servie » retirés, un exemplaire à un compte pas
  gardé, le plafond et l'heure de reprise, la remise sans verrou ou à un
  compte pas gardé, le masque des cases d'épisode, le mot dans la réponse,
  chaque garde-fou des tables, la fin par défaut au huitième jour ou à
  l'heure de Londres, les droits, la RLS, la ligne du récap, les clés
  étrangères. Au premier passage, deux étaient passés inaperçus (la remise
  à un compte pas gardé, la remise sans verrou) : le script compte
  désormais une erreur de la remise comme un échec, et tient une remise
  ouverte pendant qu'une seconde arrive.
- **La 2.0.0 ne voit rien** : l'empreinte des huit fonctions qu'elle lit
  reste `113e881275a68316cea2b0ca20d1ddfb` ; aucune ligne de Notifs ne lit
  les codes. Les scripts voisins passent contre la base migrée : collection,
  capsules, réclamation des invités, succès, Notifs, et les 24 contrôles du
  récap Discord.
- **`check-codes.sql`**, pour la mise en service : la partie A avant la
  migration, le reste après ; empreinte des fonctions du 45 sur la pile :
  `cf2a20694469e5245531078464e3ef94` au lot 1,
  `8a6c821130f6d3b562a2e6b951a24346` depuis le correctif du lot 5, celle de la
  production au 13 décembre. Celle du 44 (partie 8 de `check-capsules.sql`) change avec
  cette migration, qui redéfinit `collection_catalogue`,
  `daily_recap_figures` et `daily_recap_text`.
- **Les types** du paquet partagé : `app_config.codes_enabled`, les deux
  tables, les huit fonctions ouvertes (trois à l'app, cinq au back-office,
  plus deux aides), les réponses de l'aperçu et de l'usage, les trois
  colonnes neuves du catalogue. Typage, lint et tests verts : l'app
  (1 616 tests), le back-office (511) et le site (392).
- **La doc du récap** (`docs/RECAP-DISCORD.md`) : la ligne des codes et sa
  règle (D11 du récap).

**Ce que la base a précisé.**

- **La fin par défaut** (D21) : 23 h 59 min 59 s, heure de Paris, le
  septième jour, celui de l'ouverture compris, comme v07 (dit le jeudi
  14 janvier, il marche jusqu'au mercredi 20). L'heure d'été est comptée.
- **L'ordre des refus** : éteints, plafond, inconnu, déjà utilisé, fini,
  carte servie. Un compte qui a déjà utilisé un code fini lit donc « déjà
  utilisé », et sa vignette, plutôt que « expiré ». « Déjà utilisé » dit
  aussi si la vignette attend encore un compte gardé (`waiting`).
- **Un code ouvert dont la série n'est pas sortie** répond comme inconnu,
  sans compter de raté : c'est un oubli de l'équipe, que le back-office
  signalera (lot 2).
- **Une carte ne vise pas une légendaire** tant que le 46 ne pose pas leurs
  numéros.
- **Un accent n'est pas lu comme sa lettre** par la base : l'empreinte du
  35 l'ignore. L'app retire les accents de la saisie (lot 3, D10).
- **Le suivi** se lit par deux fonctions : `admin_code_stats` par code
  d'épisode, `admin_code_attempts` pour les ratés de la journée et les
  comptes bloqués. Le back-office a deux aides, `episode_code_default_end`
  et `episode_code_word`, pour proposer la fin et dire si un mot est bon.
- **La case d'un épisode** montre le code vivant, sinon le dernier coupé
  après son ouverture, qui finit alors à sa coupure. Un code coupé avant
  d'ouvrir ne montre rien.
- **La ligne du récap** : « Vignettes par code : **14** (épisode 142 : 12,
  cartes : 2), en attente : **3** », le détail et l'attente tus à zéro.

**À retenir pour la suite.** La provenance remplie d'elle-même reste si le
code est supprimé ou change de vignette avant d'ouvrir : le back-office la
montre, l'équipe la corrige. Un code d'épisode ne se supprime pas une fois
utilisé (`restrict`), il se coupe.

### Lot 2, le back-office (11 décembre 2026)

Sur `feat/ux-45-codes`, rien en production.

- **L'onglet Codes** (`/collection/codes`, entre Capsules et Suivi) :
  l'interrupteur avec l'état de la collection, les codes d'épisode du plus
  récent au plus ancien (mot, épisode, vignette dans son cadre, fenêtre,
  état, comptes, mis de côté), l'alerte d'un code ouvert ou à venir dont la
  série n'est pas sortie, les essais ratés de la journée et les comptes
  bloqués.
- **Un code d'épisode** (`/collection/codes/nouveau`, puis
  `/collection/codes/[id]`) : l'épisode pris dans Émissions (brouillons
  compris, marqués), le mot tapé ou pris parmi quatre idées tirées d'une
  liste de 56 mots, vérifié à la frappe (« Libre. », déjà servi même tapé
  autrement, forme sans accent proposée), la case d'une série d'épisode
  avec son aperçu (les cases qui ont un code sont grisées et le disent), la
  fenêtre en deux champs : l'ouverture (date et heure de Paris) et le
  dernier jour, qui finit à 23 h 59. Ouverture et fin suivent l'épisode
  choisi tant qu'on n'y touche pas. La page d'un code montre le suivi ;
  avant l'ouverture, mot, case, ouverture et fin changent ; ouvert, la fin
  seule ; « Couper ce code » demande un motif (200 signes) et dit ce qui
  reste donné.
- **Émissions** : l'éditeur d'un épisode montre son code (mot, état,
  fenêtre) avec le lien vers l'onglet ; sans code, « Créer le code de cet
  épisode » ouvre le formulaire, épisode et fenêtre préremplis ; après une
  coupure, « Créer un nouveau code ».
- **La fiche d'un compte** : « Ses codes », chaque code utilisé ou mis de
  côté, sa date, la vignette, la remise ou l'attente d'un compte gardé,
  l'exemplaire retiré.
- **Le journal** : `collection.code_cree`, `collection.code_modifie` (les
  champs changés, l'ancien mot), `collection.code_coupe` (motif, comptes,
  mis de côté), l'interrupteur sous `reglages.app`. Les quatre actions sont
  dans `audit-coverage.test.ts` (67 actions couvertes).
- **`src/lib/codes.test.ts`** : 21 tests, dont l'heure de Paris (hiver,
  été, les deux changements d'heure, minuit), l'empreinte d'un mot (le
  sha256 de la base) et les refus en phrases. Le back-office passe à 532
  tests.
- **`scripts/check-codes-bo.ts`** : 57 contrôles verts contre la pile c42.
  L'empreinte d'un mot est celle de `guest_code_hash`, un mot accepté ou
  refusé comme par `episode_code_word`, la fin proposée celle de
  `episode_code_default_end` sur sept instants (été, hiver, autour de
  minuit). Puis les cases à choisir, la création et ses quatre refus, le
  suivi, deux usages (un compte gardé, un pas gardé), la fiche d'un
  compte, les changements selon l'état, la coupure, le mot qui ne revient
  jamais, et une base sans le 45.
- **La recette au navigateur** contre les piles locales (l'app sur c42, le
  site sur c43site avec trois épisodes de test, dont un brouillon, en
  session simulée) : chaque geste joué et relu en base et au journal. Puis
  le back-office sur une base sans le 45 (tables, colonne et fonctions
  masquées, puis rendues) : l'onglet Codes le dit, la fiche d'un compte et
  Émissions marchent sans en parler.

**Ce que la recette a corrigé.**

- Le fil d'Ariane disait « codes éteints » quand seule la collection
  l'était : il dit « sans effet, collection éteinte ».
- Un refus du serveur restait affiché après qu'on avait changé le mot : il
  part dès qu'un champ change.
- Une case quittée avant l'ouverture gardait « Code de l'épisode… » écrit
  par la base : le back-office la vide, si personne n'y a touché. Une
  provenance écrite à la main reste.
- Le journal d'un mot changé ne gardait pas l'ancien.
- Après une coupure, l'éditeur d'un épisode ne proposait rien.

**Écarts au texte.**

- **L'épisode d'un code ne change pas** : la base ne le permet pas. Avant
  l'ouverture, on coupe et on recrée ; un code coupé avant d'ouvrir ne
  montre rien dans l'app.
- **Un code fini garde son épisode et sa case** tant qu'il n'est pas coupé
  (les deux contraintes de la base comptent les codes pas coupés). Le
  formulaire le dit : « déjà le code ONIGIRI ».
- **La fenêtre** se saisit en ouverture et dernier jour, plutôt qu'en deux
  instants : la fin est toujours 23 h 59 min 59 s, heure de Paris.
- **« Créé par »** garde l'adresse de l'admin, comme les codes d'invité
  du 35.

**À retenir pour la suite.** Sur la pile c42, quarante comptes créés en
SQL le 10 décembre avaient des jetons vides (`null`) : le service d'auth
ne listait plus les comptes et la page Séries plantait en local. Comblés
par des chaînes vides le 11, sur c42 seulement. Le montage du lot est dans
`~/.cache/bento-recette/c45` (`monter-bo.sh`, `bo-recette.sh` sur le port
3145, `sans-45.sql` et `avec-45.sql`, les captures) ; la session du site
vient de `c43/session-site.mjs`. Le journal local refuse toute
suppression : les sept lignes de la recette y restent.

### Lot 3, la saisie et la révélation (11 décembre 2026)

Sur `feat/ux-45-codes`, rien en production.

- **Les données** : `codes_enabled` lu avec la configuration et gardé dans
  son cache (`codesEnabled`, éteint si la base est sans le 45) ;
  `useCodesOpen` dit si la collection et les codes sont allumés. Dans
  `@bento-pop/supabase-mobile/bento`, le catalogue lit le code d'une case
  d'épisode (`parseEpisodeCode`) et l'épisode à venir d'une case masquée
  (`upcomingEpisode`, seulement dans une série d'épisodes).
- **`src/lib/codes.ts`**, sans React ni réseau : la saisie (majuscules,
  accents ôtés, espaces et tirets enlevés, 4 à 12 signes), son affichage
  (« K7MX-2QPA » pour une carte, un mot de l'émission tel quel), la valeur
  lue signe par signe, la phrase et la suite de chaque refus, la
  révélation, les phrases des cases d'épisode. 28 tests dans
  `codes.test.ts`.
- **L'album** : la pilule « J'ai un code » en haut de Collection (v01), la
  ligne « Les codes de l'émission » dans les premières vignettes (v02), la
  case d'épisode (v07) : ouverte, sa feuille dit l'épisode, la fenêtre au
  présent et propose « J'ai un code » ; finie, au passé et sans bouton ; à
  venir, « DÈS LE 17 DÉC. » dans la case, « À venir » dans la feuille, et
  le lecteur d'écran lit « Son code s'ouvre le 17 décembre ».
- **`app/code.tsx`** (q01, q03) : le champ `CodeInput` du design (signes
  espacés, curseur à soi comme les cases du 35), « Valider » dès quatre
  signes, « Vérification… » pendant l'envoi, la touche du clavier qui
  valide aussi. Les six refus sous le champ avec leur suite : inconnu,
  expiré (« Voir la vignette » ouvre la boîte sur sa case), déjà à toi
  (« Voir la vignette » ouvre sa fiche, ou « Garder mon compte » s'il
  attend), carte déjà servie (« Un souci avec ta carte ? Écris-nous »),
  trop d'essais (champ et bouton grisés jusqu'à l'heure dite, puis rendus
  seuls), éteint. Plus la phrase d'une vérification qui n'a pas abouti.
- **La révélation** (q02, D22) : `VignetteReveal`, sorti de
  `CapsuleOpening`, sert aux deux ; `CodeReveal` y met l'étiquette « Code
  de l'épisode 142 » ou « Code d'une carte », la note « Ajoutée à ta
  collection. » ou celle du double (D23), les confettis d'une brillante
  nouvelle, et « Voir dans l'album ».
- **La recette** sur iPhone 17 Pro contre la pile c42 (Metro 8095), un
  compte anonyme puis gardé : v01, v02, v07 dans ses trois états, q01 vide
  et avec une carte collée, les six refus, la nouvelle, la brillante, le
  double, la capsule ouverte après coup, « trop d'essais » qui se lève
  seul à l'heure dite, 130 et 200 % changés écran ouvert, l'arbre
  VoiceOver (champ, refus en indication et annoncé, cases).
- **Reste pour le lot 5** : l'iPhone SE, le Pixel 8 et TalkBack. Le Pixel 8
  a démarré, mais la machine, chargée par d'autres travaux, le faisait
  tourner trop lentement pour une recette.

**Ce que la recette a corrigé.**

- Le curseur du champ vide touchait le « R » de l'exemple : il se pose
  juste devant (3 points d'écart mesurés à 200 %).
- Valider fermait le clavier pendant la vérification, et la touche du
  clavier le fermait après un refus : le champ reste ouvert, et une
  réponse qui arrive après qu'on a changé le code est ignorée.
- « Un souci avec ta carte ? Écris-nous » passait sur deux lignes en
  bouton (35 signes) : c'est un lien souligné, sur une ligne.
- La note de la révélation était grise sur le jaune, à l'encre sur le
  dessin : elle passe à l'encre, pour la capsule aussi (sa note d'un
  double ou d'une brillante).

**Écarts au texte.**

- **Le tiret** ne coupe que les codes qui ont l'air d'une carte (huit
  signes au plus, sans 0, O, 1 ni I, avec un chiffre) : « ONIGIRIS » reste
  entier.
- **Un compte pas gardé** voit pour l'instant un écran « Une vignette
  t'attend » à la place du formulaire, avec « Garder mon compte » ou
  « Composer mon bento » : la feuille de q04, la remise par
  `my_code_claims` et le toast sont venus au lot 4, ci-dessous.
- **Codes éteints et code en attente** ont leur phrase, que le dessin ne
  montrait pas : « Les codes ne marchent pas pour le moment. Réessaie plus
  tard. » et « Tu as déjà utilisé ce code : ta vignette t'attend. Garde
  ton compte pour la recevoir. »
- **« Voir dans l'album »** suit le contenu au lieu d'être collé en bas
  comme sur q02 : c'est la place de la révélation des capsules, validée au
  44, que les deux partagent.

**À retenir pour la suite.** Le banc du lot est dans
`~/.cache/bento-recette/c45/lot3` : `banc-aller.sql` (la collection
allumée, « Les répliques » en six épisodes, leurs codes, cinq cartes),
`compte-garde.sql` (le compte du simulateur gardé), `banc-retour.sql`,
`metro.sh`, les captures. Après `compte-garde.sql`, l'app garde un jeton
anonyme jusqu'à son rafraîchissement : `refreshSession()` par le débogueur
(`cdp-eval-ios.cjs` et `rafraichir-session.js`). Un code d'épisode du banc
finit à sa date : en rejouant plus tard, décaler les fenêtres.

### Lot 4, le lien et les comptes pas gardés (11 décembre 2026)

Sur `feat/ux-45-codes`, rien en production.

- **Le lien** : `app/vignette/[code].tsx`, une feuille posée sur l'écran
  ouvert, comme le sondage. `codeFromLink` lit le code de l'adresse
  (décodé, nettoyé comme la saisie, 4 à 12 signes, sinon « ne correspond
  à rien » sans appel). `preview_vignette_code` lit le code sans le
  consommer. Ouverte à froid, la feuille n'a rien dessous : un fond jaune,
  et la fermer mène à l'accueil.
- **Les deux feuilles de q04** (`CodeSheet`, avec le dos anonyme de la
  vignette) : « Une vignette pour toi » pour un compte gardé, avec
  « L'ajouter à ma collection » ou « Annuler », qui ne consomme rien ;
  « Une vignette t'attend » pour un compte pas gardé, avec « Composer mon
  bento » sans profil, « Garder mon compte » avec, et « Plus tard ». La
  même feuille s'ouvre par-dessus le formulaire de q01 quand le code est
  tapé.
- **Les refus d'un lien** : titre « Ton code », la phrase de q03 et sa
  suite (« Voir la vignette », « Garder mon compte », « Écris-nous »).
- **La remise** (D15), dans `code-claims.ts` : chaque lecture de l'album
  d'un compte gardé appelle d'abord `my_code_claims`, et « Garder mon
  compte » le fait aussitôt. Ce qui arrive s'annonce par un toast, après
  « Compte gardé » : « Ta vignette de l'épisode 142 est arrivée. », « La
  vignette de ta carte est arrivée. », « Tes 2 vignettes mises de côté
  sont arrivées. ». « Voir » ouvre la révélation pour une vignette
  (`/code?remise=…`), la collection pour plusieurs.
- **Android** : le filtre de `app.json` prend `/vignette/` à côté de
  `/u/`, avec la vérification automatique ; `expo config --type
  introspect` le montre dans le manifeste. Sur iOS, la recette passe par
  `bentopop://vignette/…` : l'adresse `bento-pop.com/vignette/…` attend le
  fichier d'association du site, au chantier 49.
- **Les tests** : 8 de plus dans `codes.test.ts` (36), dont le filtre
  Android lu dans `app.json`. App : 1 652 tests.
- **La recette** sur iPhone 17 Pro contre la pile c42 (Metro 8095), avec
  le compte du simulateur anonyme, puis avec un profil, puis gardé pour de
  vrai (code lu dans Mailpit) : les deux feuilles, la mise de côté en
  base, les deux toasts, la remise d'une carte au retour sur l'album et sa
  révélation, l'ajout par un lien, « Annuler » qui ne consomme rien, les
  refus (inconnu, expiré, déjà à toi, carte servie), « Voir la vignette »
  qui remplace la feuille par l'album, le lien à froid, 200 %, l'arbre
  VoiceOver (titre, dos décrit « Vignette de la série Les Popys,
  courante », deux boutons, rien de l'écran dessous).
- **Reste pour le lot 5** : l'iPhone SE, le Pixel 8 et TalkBack, et le
  vrai lien `https://bento-pop.com/vignette/…` ouvert sur Android.

**Ce que la recette a corrigé.**

- La feuille se croyait ouverte à froid alors qu'un onglet était dessous
  (fond jaune au lieu de l'écran) : `router.canGoBack()` répond encore
  pour l'écran d'avant au premier rendu. Elle lit la pile de navigation.
- Le même lien rouvert par un compte pas gardé donnait le refus rouge
  « Tu as déjà utilisé ce code » : il redit « Une vignette t'attend »,
  plus juste pour qui touche le lien deux fois.
- Après un rechargement à chaud, une feuille fermée restait dans la pile,
  invisible, et le lien suivant ne s'ouvrait plus : le drapeau qui dit la
  feuille montée est remis à chaque montage. Propre au mode
  développement, corrigé quand même.

**Écarts au texte.**

- **Un compte pas gardé** qui ouvre un lien voit son code mis de côté tout
  de suite : la feuille « t'attend » n'a pas de bouton pour consentir, et
  D3 veut la mise de côté en base.
- **« La vignette de l'épisode 142 »** plutôt que « La réplique » du
  dessin : la série d'un épisode peut être n'importe laquelle.
- **Un refus par le lien** n'avait pas de dessin : titre « Ton code »,
  phrase de q03.
- **« Composer mon bento »** passe par l'accueil quand les conditions ne
  sont pas encore acceptées.
- **Le toast de la remise** n'avait pas de dessin : un toast de succès,
  icône vignette, « Voir », 6 secondes.

**À retenir pour la suite.** Le banc du lot est dans
`~/.cache/bento-recette/c45/lot4` : `banc-aller.sql` (celui du lot 3),
`profil.sql` (un profil, compte pas gardé), `claim-attente.sql` (une carte
mise de côté), `banc-retour.sql` (qui défait aussi le vrai « Garder mon
compte » : l'identité email et l'ancienne session anonyme), `comptes.sql`
et les relevés avant et après, `metro.sh`, `cap.sh`, les captures. Une
adresse se tape sans souci de clavier par le presse-papiers (`simctl
pbcopy`, appui long, « Paste »). Après `banc-retour.sql`, seules
diffèrent 4 lignes du journal de connexion et un jeton de session.

### Lot 5, la recette d'ensemble (11 et 12 décembre 2026)

Sur `feat/ux-45-codes`, rien en production.

- **Le banc** : la pile c42 remise à neuf, les migrations du 44 et du 45
  rejouées, le back-office local, et deux épisodes de recette (143 et 144)
  posés sur la base locale du site, retirés au ménage.
- **Du back-office à l'album, de bout en bout** : la série « Les
  répliques » créée en brouillon, sa vignette de réplique, puis publiée ;
  le code DASHI de l'épisode 143 (la puce proposée, l'ouverture à l'heure
  de l'épisode, la fin au septième jour ; seul l'épisode déjà publié est
  proposé) ; la collection allumée par le back-office. Sur l'iPhone 17 Pro,
  compte gardé : DASHI tapé, la révélation, la boîte complète et ses
  confettis, le succès « Collectionneur » ; « DASH1 » dit « déjà utilisé »
  (I et 1 pareils) ; « MISO » ne correspond à rien. Sur l'iPhone SE au plus
  grand texte, compte anonyme : le lien à froid, « Une vignette t'attend »,
  la mise de côté en base, « Plus tard » ; puis un profil, le lien rouvert
  (rien en double), le vrai « Garder mon compte » (code lu dans Mailpit) et
  le toast « Ta vignette de l'épisode 143 est arrivée ». Au back-office,
  les compteurs suivent : 1 compte, 1 mis de côté et 1 essai raté (MISO,
  pas DASH1), puis 2 comptes et 0 mis de côté. La coupure dit les 2 comptes
  et la vignette mise de côté qui arrivera quand même.
- **Les codes éteints** : « J'ai un code » disparaît de la collection au
  lancement suivant ; le lien dit « Les codes ne marchent pas pour le
  moment ».
- **Grand texte et lecteurs d'écran** : le SE au plus grand texte (la
  feuille défile, tout se lit, la barre d'onglets tient) ; le 17 Pro à
  130 % (le refus par le lien tient) ; l'arbre VoiceOver de la feuille
  (titre, phrase, deux boutons, rien de l'écran dessous) ; le Pixel 8 à
  100 % et son arbre TalkBack (titre, dos décrit « Vignette de la série Les
  répliques, courante », deux boutons, rien de Mon bento).
- **La 2.0.0** (le JavaScript `ac5a21a` servi par un Metro 8096, dans le
  même build de développement) contre la base migrée, collection et codes
  allumés, des codes utilisés et mis de côté : Mon bento, Notifs (le succès
  débloqué), Profil et La table s'affichent comme avant.
- **Les contrôles** contre la pile remise à neuf : tous verts (175 dans
  `check-codes.mjs`), sauf `check-popular-items` et `check-search-bentos`
  (5 échecs chacun), qui attendent un catalogue et des bentos que le banc
  remis à neuf n'a pas ; rien à voir avec le 45. La CI rejouée en local,
  sans cache : lint, types, tests, builds et e2e de la landing verts.

**Ce que la recette a corrigé.**

- Un code coupé répondait « ne correspond à rien » même à qui l'avait déjà
  utilisé ou mis de côté, et lui comptait un raté : rouvrir son lien après
  la coupure donnait un message faux. Il dit maintenant « déjà utilisé » ou
  « Une vignette t'attend », sans raté ; tous les autres lisent toujours
  « ne correspond à rien », rien ne fuit (D12 amendée). Quatre contrôles de
  plus dans `check-codes.mjs`.

**Écarts et limites.**

- **Le Pixel 8 à 200 %** n'a pas pu être vu : l'émulateur cale au passage
  à 200 % sous la charge de la machine (deux essais). La feuille est la
  même que sur iOS, vue au plus grand texte sur le SE.
- **Une adresse inconnue de l'app** montre l'écran « Unmatched Route »
  d'expo-router : il n'y a pas d'écran `+not-found`. C'est d'avant le 45.
- **Le vrai lien `https://bento-pop.com/vignette/…`** attend le fichier
  d'association du site et la vérification Android : au chantier 49.

**À retenir pour la suite.** Le banc est dans
`~/.cache/bento-recette/c45/lot5` : `remise-a-neuf.sh`, `controles.sh` et
`controles-plus.sh` (les quatre contrôles qui demandent des variables),
`jetons-vides.sql` (des comptes de banc aux jetons nuls cassaient la page
Collection du back-office local ; propre au banc), `episodes-site.sql` et
son retour, `compte-garde.sql`, `profil.sql`, les captures. Pour charger la
2.0.0 dans le build de développement, le lien `expo-development-client` ne
suffit pas : `defaults write com.bentopop.mobile RCT_jsLocation
127.0.0.1:8096` dans le simulateur, puis relancer l'app.

### La saison des épisodes (13 décembre 2026)

Le défaut s'est vu en contrôlant le back-office en production, avant tout
code : la liste des épisodes montrait deux « Épisode 11 ». Les numéros
recommencent à chaque saison (16 épisodes en saison 1, 11 en saison 2 ce
jour-là), et le code ne recopiait que le numéro. « Code de l'épisode 11 »
serait resté pour toujours dans l'album, sans dire lequel (D25).

**Ce qui change.**

- **La base** (`20261211200000_codes_saison.sql`) : la colonne
  `vignette_codes.episode_season`, vide pour une carte, figée avec le numéro
  une fois le code ouvert ; la saison dans l'aperçu et l'usage d'un code, la
  remise, le catalogue (`code_episode_season`), le suivi du back-office et le
  récap Discord ; `episode_code_provenance`, la phrase que la création d'un
  code écrit sur sa vignette. Aucune donnée réécrite.
- **Le back-office** : la saison dans la liste des épisodes d'un nouveau
  code, dans l'onglet Codes, sur la page d'un code, sur la fiche d'un compte
  et au journal.
- **L'app** : « Code de l'épisode 11, saison 2 » à la révélation et
  au-dessus d'une feuille, « Épisode 11, saison 2 » sur une case à venir,
  « l'épisode 11 de la saison 2 » dans les phrases.

**Compatible dans les deux sens.** La 2.0.0 n'appelle aucune de ces
fonctions. Le back-office d'avant crée encore un code sur la base à jour : la
saison est le dernier argument, vide par défaut, et l'app dit alors le numéro
seul. Le back-office à jour sur une base d'avant dit que la migration n'est
pas jouée.

**Vu à l'écran** sur une pile locale neuve (`c45s`, ports 54711 à 54714),
avec deux épisodes 11, un par saison. Au back-office : la liste les
distingue, les deux codes se créent, la fiche d'un compte et la page d'un
code disent la saison. Sur un iPhone SE neuf : le lien sans compte gardé, la
remise, la révélation, la feuille d'un lien, une case à venir et sa phrase.

**Ce que la recette a corrigé.**

- L'étiquette de la révélation, plus longue, était rognée en haut à droite au
  plus grand texte : 6 points de plus au-dessus.
- Avec un numéro à trois chiffres au plus grand texte, elle coupait la
  saison : elle passe alors sur deux lignes (`Sticker`, `lines`).
- « saison » et son numéro restent ensemble en bout de ligne.

**Les contrôles.** `check-codes.mjs` et `check-codes-bo.ts` sans échec, la
saison comprise ; l'empreinte de la 2.0.0 inchangée. `check-achievements-bo`
a 8 échecs sur cette pile neuve, où aucun compte n'a deux bentos.
