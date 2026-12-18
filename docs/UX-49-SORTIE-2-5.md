# Chantier 49 · La sortie de la 2.5

> Planifié le 12 décembre 2026, en l'absence de Clément, à l'option
> recommandée pour chaque décision (§9), toutes **à relire**. La branche
> `feat/ux-49-sortie` part du 48 (`feat/ux-48-web`), donc du 45. Rien ici ne
> part en production sans un accord de Clément, étape par étape (§7).
>
> **Remis à jour le 15 décembre 2026** : tout ce qui devait être en ligne avant
> la build l'est. Clément vise l'envoi aux stores **avant le vendredi
> 18 décembre au soir**, sinon le 4 janvier. L'ordre qui reste est au §7.

## 1. Ce que la 2.5 apporte

| Chantier                     | À la sortie                                                   |
| ---------------------------- | ------------------------------------------------------------- |
| 43, l'album                  | allumé                                                        |
| 44, les capsules             | allumé                                                        |
| 48, la collection sur le web | allumé avec l'album, sur bento-pop.com et app.bento-pop.com   |
| 55, le thème sombre          | dans la build, rien à allumer                                 |
| 54, voir qui a aimé          | éteint à l'envoi, allumé quand les deux stores servent la 2.5 |
| 45, les codes                | **éteint**, jusqu'au premier épisode qui a son code (D7)      |
| 46, les événements           | éteint, jusqu'au premier salon                                |
| 47, l'échange                | éteint, après un essai à deux téléphones                      |

La fiche d'une case (53) et la récupération d'un compte (50) sont déjà sur
les téléphones : parties à distance vers la 2.0.0.

La 2.5 est une build des stores pour trois raisons natives : le réglage
« Apparence » qui suit le téléphone, le filtre Android de `/vignette/` et de
`/echange/`, et la garde de version qui n'allume la collection qu'à partir de
la 2.5.0 (`COLLECTION_MIN_NATIVE_VERSION`). Aucune autorisation nouvelle
n'est demandée, sur aucun des deux systèmes.

## 2. Ce qui manquait avant de pouvoir la sortir

> État au 15 décembre 2026 : les points 2 à 4 sont en service. Le 1 attend
> dans `feat/ux-49-jour-j`, le 5 est écrit (§6), le 6 est le §7.

1. **Les liens d'iOS** : `/vignette/*` n'est pas dans le fichier
   d'association du site. Un iPhone ouvre le lien d'une carte dans Safari.
2. **Les iPhone restés en 2.0.0** : le jour où le chemin y entre, le lien
   ouvre leur app sur « Unmatched Route », l'écran d'erreur anglais
   d'expo-router. Toute adresse inconnue y mène déjà.
3. **Les liens de l'échange (47)** : l'échange en vrai passe par un QR lu par
   l'appareil photo. Son adresse doit être déclarée dans la build 2.5 pour
   que le 47 arrive ensuite à distance.
4. **Les textes** : la politique de confidentialité, les règles et la page
   de suppression ne parlent ni des vignettes, ni des capsules, ni des codes.
5. **Les fiches des stores** : les réponses de la 2.0 à relire, les notes de
   revue et de version à écrire, des captures avec la collection.
6. **Le jour J** : un ordre, parce que la version, la mise à jour à distance
   et l'interrupteur dépendent l'un de l'autre.

## 3. Les liens

### 3.1 Dans l'app

- **Une adresse inconnue** (`app/+not-found.tsx`) : « Rien par ici », Popy
  surpris, « Revenir à l'app ». Quand une version plus récente est au store
  (`latest_version`), l'écran dit que le lien demande peut-être la dernière
  version, et « Mettre à jour » passe en premier (D2).
- **`/vignette/<code>` sur une app trop ancienne** pour la collection : pas
  « les codes sont éteints », qui serait faux, mais « Mets l'app à jour pour
  l'ajouter », le code à garder, « Mettre à jour ». Vaut pour une 2.0.0 qui
  a reçu ce code à distance (D3).
- **Android** : le filtre de `app.json` gagne `/echange/`, vérifié comme les
  deux autres (D1). Sans écran avant le 47 : l'adresse inconnue l'accueille.

### 3.2 Sur le site, le jour J

Dans une branche à part, `feat/ux-49-jour-j`, à fusionner **quand les deux
stores servent la 2.5** (D4) :

- le fichier d'association d'iOS gagne `/vignette/*` et `/echange/*` ;
- la page `/vignette/<code>` gagne « Ouvrir dans l'app » et son adresse dans
  la bannière de Safari, ce que le 48 avait laissé (D11 du 48).

## 4. L'interrupteur et la revue

La collection s'allume par `app_config.collection_enabled`, pour tout le
monde à la fois. Trois conséquences :

- **La revue doit la voir** : une fonction cachée à la revue puis allumée à
  distance est un motif de refus chez Apple (règle 2.3.1). Elle s'allume donc
  **le jour de l'envoi**, pas après la publication (D5).
- **Une 2.0.0 n'en montre rien** : la garde de version la tient éteinte. Seul
  « Collectionneur » paraît dans la liste des succès d'une 2.0.0 mise à jour
  à distance (§10 du 43) : accepté quelques jours.
- **Le site l'annonce** dès l'allumage : « Compose le tien » parle des
  vignettes, et « Sa collection » paraît chez les comptes gardés qui en ont.
  Accepté aussi : les capsules qu'elle promet sont bien données dès ce
  moment, et attendent la mise à jour.

**La version web s'allume en même temps** : elle n'a pas de garde de version.
Les membres ont donc la collection sur `app.bento-pop.com` dès l'envoi, avant
leur téléphone. C'est aussi là qu'on la contrôle en premier.

**Avant d'allumer**, il faut au moins une série publiée, et cochée pour les
capsules. Publier une série n'envoie aucune notification : l'annonce est un
bouton à part. Juste après, `award_achievement_to_all('first_complete_box')` si
l'équipe a donné des vignettes pendant que la collection était éteinte.

## 5. Les textes

- **La politique de confidentialité** : les vignettes, les capsules et les
  codes d'un compte (ce qui est gardé, pourquoi, combien de temps, ce que les
  autres voient), les essais de code, la page d'une boîte partagée.
- **Les règles** (mentions légales, §6) : rien ne s'achète ni ne se vend ; le
  hasard des capsules et ses chances affichées ; une vignette n'a pas de
  valeur en argent et ne se revend pas ; l'équipe peut retirer ce qui a été
  obtenu en fraude.
- **La page de suppression** : la collection part avec le compte.

## 6. Les fiches des stores

> **À corriger aussi** (vu le 14 décembre 2026) : la fiche de l'App Store
> annonce « chaque jeudi » le bento de la semaine, alors que les éditions
> sortent le lundi à 18 h. L'app le disait aussi à deux endroits
> (`EDITORIAL_ASK_MESSAGE` et l'aide « Les éditions », `lib/push.ts`) :
> corrigé le 14 décembre 2026.

### 6.1 Ce qui change par rapport à la 2.0 (§6 du 29)

| Où                           | Question                                                         | Réponse                                   | Pourquoi                                                                                                                                 |
| ---------------------------- | ---------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Apple, âge                   | Chance-Based Activities · Loot Boxes                             | **Aucun**                                 | Apple les définit comme des contenants d'objets tirés au hasard **à acheter** ; une capsule ne s'achète pas, rien ne s'achète dans l'app |
| Apple, âge                   | Chance-Based Activities · Gambling, Simulated Gambling, Contests | Aucun                                     | ni mise, ni gain, ni concours                                                                                                            |
| Apple, confidentialité       | User Content · Gameplay Content                                  | **Oui**, lié au compte, App Functionality | les vignettes et les capsules d'un compte. Le plus proche des types d'Apple ; à cocher par prudence                                      |
| Apple, confidentialité       | Usage Data · Product Interaction                                 | inchangé                                  | les codes saisis et les capsules ouvertes s'y rangent                                                                                    |
| Google, sécurité des données | Activité dans l'app · Autres actions                             | inchangé                                  | vignettes, capsules et codes s'y ajoutent                                                                                                |
| Google, classification       | Des achats numériques, des jeux d'argent                         | Non                                       | inchangé                                                                                                                                 |
| Les deux                     | Chances affichées                                                | déjà dans l'app                           | les règles ne l'exigent que pour un achat ; l'app les montre quand même (D17 de la roadmap)                                              |

### 6.2 Les notes pour la revue d'Apple

À coller **à la suite** de celles de la 2.0 (§6.3 du 29), avant « Terms ».
Les codes étant éteints (D7), aucun code de revue n'est à créer. Ce qui est
éteint est dit : une fonction cachée à la revue est un motif de refus
(règle 2.3.1).

```text
New in 2.5:

Sticker collection ("Collection" tab): stickers ("vignettes") are collected in boxes. Nothing is sold: no purchase, no currency, no paid draw.
• Capsules are free: at most one per week of activity, plus one per achievement. The odds are shown in the app before opening ("Ce que contient une capsule").
• To get two capsules right away: publish a bento from the "Compose" tab, then keep your account (Profile tab, "Réglages", "Garder mon compte", an email address you can read and the 6-digit code sent to it). The "Collection" tab then offers one capsule for the week and one for the "Premier bento" achievement.

Dark theme: the app follows the device setting, or the choice made in Profile tab, "Réglages", "Apparence".

Switched off for now, and opened later for everyone, also free: codes given in our show or at events to receive a sticker, sticker trades between two members, and the list of the people who liked your bento.
```

Les deux capsules d'un compte neuf sont vérifiées en local le 15 décembre
2026 : une de la semaine, une du succès.

### 6.3 Les textes des deux stores

**App Store, « Nouveautés de cette version »** :

```text
Ta collection arrive dans Mon Bento Pop.

• 90 vignettes à ranger dans onze boîtes : les humeurs de Popy, la bande, le plateau, la saison 1 et les polaroïds des invités.
• Une capsule à ouvrir chaque semaine où tu passes composer, commenter ou proposer un item, et une de plus à chaque succès. Les chances sont affichées.
• Ton album se voit sur ton profil, dans l'app et sur bento-pop.com. Une boîte complète se partage en image.
• Le thème sombre : l'app suit ton téléphone, ou le choix que tu fais dans les réglages.
• Notifs passe en haut de La table, sous la cloche.

Tout est gratuit, rien ne s'achète. Il suffit de garder ton compte.
```

**Google Play, « Notes de version »**, 500 caractères au plus :

```text
Ta collection arrive dans Mon Bento Pop : 90 vignettes à ranger dans onze boîtes, des humeurs de Popy aux polaroïds des invités. Une capsule à ouvrir chaque semaine où tu es actif, une de plus à chaque succès, et les chances sont affichées. Une boîte complète se partage en image. L'app passe aussi en sombre, comme ton téléphone. Notifs passe en haut de La table, sous la cloche. Tout est gratuit, rien ne s'achète : il suffit de garder ton compte.
```

**La description, sur les deux fiches** : celle de la 2.0, avec quatre
changements.

1. « Chaque jeudi, le bento de la semaine » devient « Chaque lundi, le bento
   de la semaine ».
2. « retrouve tout dans l'onglet Notifs » devient « retrouve tout dans tes
   notifs ».
3. « huit succès à débloquer » devient « douze succès à débloquer ».
4. Un paragraphe de plus, entre « Podcasts et articles » et « La
   communauté ». L'App Store refuse les emojis : y retirer celui du titre.

```text
🎁 TA COLLECTION

Des vignettes à ranger dans leurs boîtes : les humeurs de Popy, la bande, le plateau, les invités. Gagne une capsule chaque semaine où tu passes, et une de plus à chaque succès. Les chances sont affichées, et rien ne s'achète. Ton album se montre sur ton profil, et une boîte complète se partage en image.
```

### 6.4 Les captures

Trois de plus sur chaque store : l'onglet Collection, une capsule ouverte et
une boîte complète. **Prises le 15 décembre 2026** avec l'app de la 2.5.0 et
les vraies boîtes, dans une base locale, aux formats demandés (1320 × 2868
pour l'App Store, 1080 × 1920 pour Google Play). Elles ne montrent que Popy
et la bande, aucun invité.

## 7. Le jour J, dans l'ordre

**Déjà fait** au 15 décembre 2026 : les chantiers 42 à 50 et 53 à 55 sont
fusionnés, leurs migrations jouées (sauf celle du 54), la 2.0.0 a reçu à
distance l'écran des liens inconnus, et les onze boîtes sont prêtes en
brouillon.

**Ce qui reste.** Chaque ligne attend l'accord de Clément.

| #   | Quoi                                                                                                     | Qui                 | Pourquoi à ce moment                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1   | Fusionner `chore/version-2-5-0`                                                                          | agent, sur accord   | la dernière modification avant la build. Après elle, une mise à jour à distance ordinaire ne vise plus les 2.0.0 |
| 2   | Les deux builds de production, vers TestFlight et le test interne de Google                              | agent, sur accord   | environ une heure                                                                                                |
| 3   | La recette sur un iPhone et un Android (§8)                                                              | Clément             | un défaut trouvé ici se corrige avant l'envoi                                                                    |
| 4   | Au back-office : **fermer les codes**, publier les onze boîtes et les cocher « dans les capsules »       | agent, sur accord   | rien ne se voit tant que la collection est éteinte                                                               |
| 5   | Remplir les fiches : notes, textes, captures, confidentialité (§6)                                       | agent et Clément    |                                                                                                                  |
| 6   | Allumer la collection au back-office, la regarder sur `app.bento-pop.com`                                | Clément             | le jour de l'envoi (D5)                                                                                          |
| 7   | Envoyer en revue, sur les deux stores                                                                    | Clément             | vendredi 18 décembre au plus tard, sinon le 4 janvier (D9)                                                       |
| 8   | Les deux stores servent la 2.5 : fusionner `feat/ux-49-jour-j`                                           | agent, sur accord   | §3.2                                                                                                             |
| 9   | `ios_latest_version` et `android_latest_version` à `2.5.0` au back-office                                | Clément             | l'invitation à mettre à jour, jamais un blocage (D2)                                                             |
| 10  | Jouer la migration du 54 (`20261215200000_bento_likers.sql`), puis allumer « Qui a aimé » au back-office | agent, puis Clément | l'app n'a pas de garde de version pour lui : allumé plus tôt, une 2.0.0 le montrerait                            |
| 11  | Relire un lien `/vignette/…` sur un iPhone et un Android                                                 | Clément             | Apple garde l'ancien fichier jusqu'à un jour                                                                     |
| 12  | Annoncer la sortie                                                                                       | Clément             |                                                                                                                  |

**Le 18 décembre 2026 au matin**, l'App Store servant la 2.5.0 depuis 4 h 34 et
Google Play aussi, les lignes 8 à 10 sont faites : `feat/ux-49-jour-j` reprise sur
`main` avec `/quiz*` pour iOS (PR #226), `latest_version` à 2.5.0 des deux côtés
(versions minimales laissées à 2.0.0), migration du 54 jouée et « Qui a aimé »
allumé. Restent les lignes 11 et 12, à Clément.

**Si un défaut apparaît en ligne** : l'interrupteur de la collection éteint
tout, téléphones et web, sans build. Les vignettes gagnées restent.

## 8. La recette sur la build des stores

Ce que les bancs n'ont pas pu montrer :

- le vrai lien `https://bento-pop.com/vignette/…`, sur iPhone et Android,
  l'app fermée puis ouverte ;
- le même lien sur un iPhone resté en 2.0.0 ;
- le thème sombre, sur un iPhone et un Android réglés en sombre, puis passés
  au clair app ouverte ;
- les neuf gestes de la passe H, listés sur la page « Mes tâches Bento Pop » ;
- le Pixel 8 à 200 % de texte (reporté du 45) ;
- VoiceOver et TalkBack écoutés, pas seulement relevés ;
- une capsule ouverte et une boîte partagée, contre la production ;
- la mise à jour par-dessus une 2.0.0 : la session, le brouillon et les
  réglages restent.

## 9. Décisions

Toutes prises à l'option recommandée, **à relire**.

| #      | Décision                                                                                      |
| ------ | --------------------------------------------------------------------------------------------- |
| **D1** | L'échange en vrai aura pour adresse `bento-pop.com/echange/<jeton>`, déclarée dès la 2.5      |
| **D2** | Pas de mise à jour forcée : une 2.0.0 marche toujours. L'invitation (`latest_version`) suffit |
| **D3** | Une 2.0.0 qui reçoit un lien de vignette dit de mettre l'app à jour et redonne le code        |
| **D4** | Les liens d'iOS s'ouvrent le jour où les deux stores servent la 2.5, par une branche à part   |
| **D5** | La collection s'allume le jour de l'envoi en revue, pour que la revue voie ce qu'elle valide  |
| **D6** | Les capsules se déclarent « ni loot box ni jeu d'argent » : gratuites, chances affichées      |

Choisies par Clément le 15 décembre 2026 :

| #      | Décision                                                                                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D7** | **Les codes restent fermés au lancement.** Un code d'épisode ne donne qu'une vignette d'une série « épisode », et aucune des onze boîtes n'en est une. « J'ai un code » ne se montre pas, et s'allume au back-office le jour où un épisode a le sien        |
| **D8** | **Les onze boîtes d'un coup**, en connaissance du chiffre : 144 capsules en médiane pour finir une première boîte, contre 66 avec quatre boîtes. Les boîtes suivantes seront des sorties événementielles ; la façon de les annoncer se réfléchit pour la v3 |
| **D9** | **L'envoi avant le vendredi 18 décembre au soir**, sinon le 4 janvier : rien ne part pendant les fêtes                                                                                                                                                      |

## 10. Les lots

1. **Les liens dans l'app** (§3.1) : l'adresse inconnue, `/vignette/…` sur
   une app trop ancienne, le filtre Android ; tests, recette au simulateur.
2. **Les textes** (§5) : confidentialité, règles, page de suppression.
3. **Le jour J** (§3.2) : la branche du site, avec ses tests.
4. **La sortie** (§7, §8) : avec Clément.

## 11. Livraison

### Lot 1, les liens dans l'app (12 décembre 2026)

- **L'adresse inconnue** : `app/+not-found.tsx`, au dessin de la mise à jour
  requise, et ses phrases dans `lib/unknown-link.ts`. Elle remplace l'écran
  anglais d'expo-router pour toute adresse, pas seulement celles du 49.
- **Un lien de vignette sur une app d'avant la 2.5** : la feuille du 45, sans
  rien lire de la base, « Mets l'app à jour pour l'ajouter à ta collection.
  Garde ton code : K7MX-2QPA. » (`codeTooOldSheet`).
- **Les chemins** de l'app vivent dans `lib/app-links.ts` ; un test compare
  le filtre Android d'`app.json` à cette liste.
- **Corrigé à la recette** : « Revenir à l'app » remplaçait l'écran, et
  l'app entière restait dans la feuille d'un lien ouvert juste avant. Il
  revient à l'écran d'avant, et ne passe par l'entrée que seul dans la pile.
- **Vu** sur l'iPhone SE du simulateur, Metro tenu pour une vraie 2.0.0
  (`~/.cache/bento-recette/c49/lot1/metro-2-0-0.sh`) : app à jour, 2.5 au
  store, par-dessus La table, à froid, et au plus grand texte. **Pas vu** :
  Android, et VoiceOver écouté.

### Lot 2, les textes et la suppression (12 décembre 2026)

- **Confidentialité** : ce qui est gardé de la collection, d'où vient une
  vignette ou une capsule, ce que les autres voient, pourquoi et jusqu'à
  quand. **Mentions légales** (§6) : rien ne s'achète, le hasard et ses
  chances affichées, aucune valeur en argent, ce que l'équipe peut retirer.
  **Suppression** : la collection et la page d'une boîte partent avec le
  compte. Relus contre les tables du 43, du 44 et du 45.
- **Trouvé en écrivant** : la page promettait « introuvable immédiatement »,
  et c'était faux depuis le début. La base ne prévenait pas le site d'une
  suppression ; la page restait en cache jusqu'à cinq minutes. Prouvé en
  local, dans une transaction annulée : aucune demande ne partait.
- **Corrigé des deux côtés** : `users_leave_landing`, avant la suppression
  (`20261212100000_suppression_previent_le_site.sql`, rejouable, sans lien
  avec le 45), et `lib/revalidate-plan.ts`, où la page d'un compte emporte
  les boîtes partagées, que la base ne connaît pas. Un compte sans rien de
  public n'envoie rien.
- **Corrigé aussi, rangé au 48** : la page d'une boîte n'était pas gardée en
  cache, chaque visite relisait la base.
- **Vérifié** : landing, lint, types, 410 tests, e2e 112 sur 112, dont un
  compte supprimé de bout en bout. La migration a tourné deux fois sur la
  pile c42, avec ses contrôles. **Pas joué en production.**
- **Reste vrai** : un aperçu déjà posté dans une conversation reste chez
  Discord ou WhatsApp, qui en gardent leur propre copie.

### Lot 3, le jour J (12 décembre 2026)

Sur `feat/ux-49-jour-j`, posée sur cette branche. **À ne fusionner que quand
les deux stores servent la 2.5** (D4) : plus tôt, un iPhone resté en 2.0.0
quitterait la page du site pour une app qui ne sait pas quoi en faire.

- **Le fichier d'association** d'iOS déclare `/u/*`, `/vignette/*`,
  `/echange/*` et, depuis le 18 décembre, `/quiz*` (le score partagé du 58), lus
  dans `lib/app-links.ts` du site ; un test compare cette liste aux filtres
  Android d'`app.json`.
- **La page d'une vignette** a « Ouvrir dans l'app » en haut, comme celle
  d'un compte, et son adresse dans la bannière de Safari. Le code n'est que
  là : ni dans le titre, ni dans l'aperçu.
- **Vérifié** : lint, types, 411 tests, e2e 114 sur 114. Vu sur l'iPhone SE
  du simulateur : Safari, « Ouvrir dans l'app », la feuille du code dans
  l'app. **Pas vu** : la bannière de Safari et le lien `https` lui-même, qui
  demandent une app installée depuis le store et le vrai domaine (§8).

### La mise en service (13 décembre 2026)

- **`main` reporté**, avec le 48 fusionné (PR #183) et la récupération d'un
  compte (PR #180). Les trois textes portent la date du 13 décembre.
- **La migration avec la récupération d'un compte** : celle-ci supprime elle
  aussi des comptes, donc passe par `users_leave_landing`. Rejouée deux fois
  sur une pile locale au niveau de la production, puis les contrôles de la
  récupération, des codes d'invité, des codes, des capsules et de la
  collection : aucun échec.

## Le compte des examinateurs (17 décembre 2026)

Google a refusé la 2.5.0 le 17 décembre, faute de compte de démonstration :
« J'ai déjà un compte » demande un code reçu par mail, que son examinateur ne
peut pas lire. Le mode d'emploi « No login is needed » ne suffit pas.

- **Un compte, un code qui ne change pas.** La migration
  `20261221100000_compte_des_examinateurs.sql` remplace, pour les seuls comptes
  inscrits, le code tiré par un code choisi. L'app ne change pas.
- **Rien dans le dépôt, qui est public :** ni l'adresse, ni le code. Les deux
  sont dans la Play Console, « Informations de connexion ».
- **Poser ou changer le code :** éditeur SQL de « My Bento Pop »,
  `select public.set_review_code('<adresse>', '<6 chiffres>');`. Le code dépend
  de l'adresse : la changer oblige à le reposer.
- **Ne jamais supprimer ce compte ni son code :** Google s'en sert à chaque
  mise à jour.
