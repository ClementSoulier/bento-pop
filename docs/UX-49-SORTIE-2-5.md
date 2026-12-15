# Chantier 49 · La sortie de la 2.5

> Planifié le 12 décembre 2026, en l'absence de Clément, à l'option
> recommandée pour chaque décision (§9), toutes **à relire**. La branche
> `feat/ux-49-sortie` part du 48 (`feat/ux-48-web`), donc du 45. Rien ici ne
> part en production sans un accord de Clément, étape par étape (§7).

## 1. Ce que la 2.5 apporte

Les chantiers 43 (l'album), 44 (les capsules), 45 (les codes) et 48 (le
web), éteints en production jusqu'à la sortie. La 2.5 est une build des
stores pour deux raisons natives : le filtre Android de `/vignette/`, et la
garde de version qui n'allume la collection qu'à partir de la 2.5.0
(`COLLECTION_MIN_NATIVE_VERSION`).

## 2. Ce qui manque avant de pouvoir la sortir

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

**Avant d'allumer**, il faut au moins une série publiée, et cochée pour les
capsules. Juste après, `award_achievement_to_all('first_complete_box')` si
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

```text
New in 2.5, the sticker collection ("Collection" tab): stickers ("vignettes") are collected in boxes. Nothing is sold: no purchase, no currency, no paid draw.

• Capsules: free, one per active week at most, plus one per achievement. The odds are shown in the app before opening ("Ce que contient une capsule").
• Codes: said during our show or printed on cards given at events. To try one: "Collection" tab, "J'ai un code", then enter: [CODE DE REVUE]
• A collection requires a kept account: Profile tab, "Réglages", "Garder mon compte", then an email address you can read and the 6-digit code sent to it.

Links such as https://bento-pop.com/vignette/[CODE DE REVUE] open the app on the sticker.
```

Le **code de revue** est un code d'épisode créé au back-office, ouvert
jusqu'à la fin de la revue. Un code d'épisode dure 7 jours : il se recrée si
la revue dure.

### 6.3 Les notes de version

**App Store** :

```text
Ta collection arrive dans Mon Bento Pop.

• Les vignettes : Popy, l'équipe, les répliques de l'émission. Range-les dans leurs boîtes, et complète-les.
• Une capsule à ouvrir chaque semaine où tu passes composer, commenter ou proposer un item, et une de plus à chaque succès. Les chances sont affichées.
• Un code dit dans l'émission ? « J'ai un code », et sa vignette est à toi.
• Ton album se voit sur ton profil, dans l'app et sur bento-pop.com. Une boîte complète se partage en image.
• Notifs passe en haut de La table, sous la cloche.

Tout est gratuit, rien ne s'achète. Il suffit de garder ton compte.
```

**Google Play**, 500 caractères au plus :

```text
Ta collection arrive dans Mon Bento Pop : des vignettes à ranger dans leurs boîtes, une capsule à ouvrir chaque semaine où tu es actif et une de plus à chaque succès, un code dit dans l'émission pour gagner la sienne. Ton album se voit sur ton profil et sur bento-pop.com, et une boîte complète se partage en image. Notifs passe en haut de La table, sous la cloche. Tout est gratuit, rien ne s'achète : il suffit de garder ton compte.
```

### 6.4 Les captures

Trois de plus sur chaque store, prises sur le banc des captures de la 2.0 :
l'album, une capsule ouverte, une boîte complète. Il faut de **vraies
séries** : à faire quand l'équipe les aura publiées.

## 7. Le jour J, dans l'ordre

Chaque ligne attend l'accord de Clément.

| #     | Quoi                                                                        | Qui                 | Pourquoi à ce moment                                                                                                                                                                |
| ----- | --------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Fusionner le 45, jouer sa migration en production, vérifier le back-office  | agent, sur accord   | §10 du 45                                                                                                                                                                           |
| 2     | Fusionner le 48, puis cette branche, et jouer sa migration `20261212100000` | agent, sur accord   | les textes doivent être en ligne avant la revue ; la migration rend vraie la promesse de la page de suppression                                                                     |
| 3     | Publier une mise à jour à distance de la **2.0.0**                          | agent, sur accord   | elle porte l'écran des adresses inconnues et celui de `/vignette/…` aux iPhone restés en 2.0.0. **Avant** de changer la version : après, les mises à jour ne visent plus que la 2.5 |
| 4     | Préparer les séries, leurs images, les vignettes des éditions               | l'équipe            | rien à montrer sinon                                                                                                                                                                |
| 4 bis | Fusionner le thème sombre (chantier 55), décidé le 15/12 avec la 2.5        | agent, sur accord   | suivre le réglage du téléphone est inscrit dans la build : après elle, il faudrait repasser par les stores                                                                          |
| 5     | Passer `version` à `2.5.0` dans `app.json`                                  | agent               | la dernière modification avant la build                                                                                                                                             |
| 6     | Les builds de production, puis la recette sur de vrais téléphones           | agent, puis Clément | §8                                                                                                                                                                                  |
| 7     | Créer le code de revue, remplir les fiches, les captures                    | agent et Clément    | §6                                                                                                                                                                                  |
| 8     | Allumer la collection au back-office                                        | Clément             | le jour de l'envoi (D5)                                                                                                                                                             |
| 9     | Envoyer en revue                                                            | Clément             |                                                                                                                                                                                     |
| 10    | Les deux stores servent la 2.5 : fusionner `feat/ux-49-jour-j`              | agent, sur accord   | §3.2                                                                                                                                                                                |
| 11    | `ios_latest_version` et `android_latest_version` à `2.5.0` au back-office   | Clément             | l'invitation à mettre à jour, jamais un blocage (D2)                                                                                                                                |
| 12    | Relire un lien `/vignette/…` sur un iPhone et un Android                    | Clément             | Apple garde l'ancien fichier jusqu'à un jour                                                                                                                                        |

## 8. La recette sur la build des stores

Ce que les bancs n'ont pas pu montrer :

- le vrai lien `https://bento-pop.com/vignette/…`, sur iPhone et Android,
  l'app fermée puis ouverte ;
- le même lien sur un iPhone resté en 2.0.0 ;
- le Pixel 8 à 200 % de texte (reporté du 45) ;
- VoiceOver et TalkBack écoutés, pas seulement relevés ;
- une capsule ouverte, une boîte partagée et un code, contre la production ;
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

### La mise en service (13 décembre 2026)

- **`main` reporté**, avec le 48 fusionné (PR #183) et la récupération d'un
  compte (PR #180). Les trois textes portent la date du 13 décembre.
- **La migration avec la récupération d'un compte** : celle-ci supprime elle
  aussi des comptes, donc passe par `users_leave_landing`. Rejouée deux fois
  sur une pile locale au niveau de la production, puis les contrôles de la
  récupération, des codes d'invité, des codes, des capsules et de la
  collection : aucun échec.
