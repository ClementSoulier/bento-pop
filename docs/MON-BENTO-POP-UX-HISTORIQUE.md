# Mon Bento Pop · Historique de la roadmap UX

> **Archive, arrêtée le 15 décembre 2026.** La roadmap à jour, courte, est
> [`MON-BENTO-POP-UX-ROADMAP.md`](./MON-BENTO-POP-UX-ROADMAP.md). Ce fichier
> garde tel quel ce qu'elle contenait jusque-là : le constat, la proposition
> et le « fait quand » de chaque chantier, les mesures et les arbitrages de
> l'époque. Ses statuts et ses « reste à faire » ne sont plus tenus.

> **Statut au 1er décembre 2026 : chantiers 1, 4 à 13, 16 à 25, 27 et 28 livrés, le 10 avec le 21 et le 26 refermé avec le 25, le 17 à son lot 5b du 28 octobre (PR #108, fusionnée le 30 octobre), la clé APNs et le compte FCM posés le même jour ; les 2, 3, 14 et 15 fusionnés, avec un reste : l'appareil réel pour les 2 et 3, la livraison mobile pour le 14, le catalogue de l'équipe pour le 15 ; le 29 spécifié, préparé et fusionné (PR #106), la sortie en 2.0.0, sa recette sur appareil à la sortie ; les 30 à 34 ajoutés le 28 octobre, la refonte visuelle du même jour, à faire avant la sortie, qui les attend, le 30 spécifié et arbitré le même soir, fait et recetté le 30 octobre, fusionné le même jour (PR #110) avec les #108 et #109 ; le 31 spécifié et arbitré le 30 octobre, fait et recetté le 5 novembre, fusionné le 26 novembre (PR #112) ; le 32 spécifié et arbitré le 5 novembre, ses lots 1 et 2 faits le même jour, le lot 3 le 26 novembre, les lots 4 à 6 le 28, fait et recetté, fusionné le 30 novembre (PR #119) ; le 33 spécifié et arbitré le 28 novembre, ses lots 1 et 2 faits le 29, les 3 à 7 le 30, fait et recetté, fusionné le 30 novembre (PR #120) ; le 34 spécifié et arbitré le 30 novembre, ses lots 1 à 3 faits le même jour, les lots 4 à 6 le 1er décembre, fait et recetté, fusionné le 1er décembre (PR #124) : toute la refonte livrée ; la répétition de la build de release refaite le 1er décembre, sans défaut bloquant, étape 4 de la sortie ; le correctif du plantage au rechargement (PR #130) et Gasoek One à la place d'Extenda (PR #131) faits le même après-midi, la répétition refaite sur l'ensemble des PR #127 à #131 ; reste la build de production, lancée par l'agent sur le feu vert de Clément. Le 35, ajouté, spécifié, fait et recetté le 1er décembre, ne la retient pas (D26 du 35, confirmée par Clément le même jour) : sa base, le back-office et la landing sont en service depuis le 2 décembre (PR #150, migration appliquée et contrôlée), l'app le recevra par une mise à jour à distance après la 2.0.0. Le 40, ajouté, spécifié, fait et recetté le 2 décembre, est en service depuis le même jour (PR #156, migration appliquée et contrôlée, back-office redéployé) : seules les builds de test de la 2.0.0 enregistrent des téléphones, trois en production, dont le tap ne mène nulle part avant la build qui embarque le 40. Tout ce qui est fusionné est en service depuis le 28 octobre.** **Décidé le 17 septembre 2026 : la prochaine sortie store n'aura lieu qu'une fois tous les chantiers de cette roadmap terminés et recettés**, le 29 compris, donc la dette de recette sur appareil soldée ; plus aucune sortie par lot. Décidé le même jour : les migrations des chantiers suivants s'appliquent en production au fur et à mesure, chacune compatible avec la 1.1 et la 0.1.0, et le chantier 29 devient la recette de sortie, seule recette sur appareil. D'ici là, l'App Store sert la 1.1 et le Play Store la 0.1.0, relevé le 17 septembre, et la build 1.3.0 (chantiers 16 et 9), construite le 16 septembre, ne sera pas publiée. La base de production porte depuis le 17 septembre les migrations des chantiers 16, 9 et 13 : **aucune édition ne se compose en production** avant cette sortie et le relèvement du plancher de version. Elle porte aussi les trois du chantier 17, appliquées les 17 et 23 septembre : son battement y passe toutes les 5 minutes et atteint le back-office depuis la mise en service du 26 septembre, sans destinataire. Et celle du chantier 18, appliquée le 26 septembre : elle ne publie que les bentos que la nouvelle app marque, donc rien avant la sortie. Et celle du chantier 8, appliquée le 23 octobre : le web compte les visites depuis ce jour, l'app attendant la sortie pour compter les siennes et proposer le rappel. Et celle du chantier 20, appliquée le 24 octobre : `bento_matches` répond et chaque compte porte le réglage « Apparaître dans la recherche », allumé pour tous ; rien de visible tant que personne n'éteint le réglage, que l'app portera à la sortie : la landing le lit depuis la fusion du 20, le 24 octobre. Et celle du chantier 21, appliquée le 24 octobre : chaque compte peut porter un Popy choisi, vide pour tous, et les anciens pseudos sont réservés et redirigés, aucun n'existant encore ; rien de visible avant la sortie : la landing suit le profil depuis la fusion du 21, le 24 octobre, mais aucun compte n'a encore de Popy choisi, d'ancien pseudo ni de second bento, que seule la nouvelle app permettra. Et celle du chantier 28, appliquée le 26 octobre : `delete_own_account()` répond, que seule la nouvelle app appellera, la 1.1 et la 0.1.0 supprimant toujours par la règle `users_delete_own` ; l'authentification est branchée sur Resend depuis le même jour, sans envoi avant la sortie, aucune version publiée ne proposant de garder son compte. Et celles des chantiers 22, 12, 23, 24, 25 et 27, appliquées le 28 octobre au matin, chacune contrôlée en lecture et comparée, fonction par fonction, au texte collé : les likes, les commentaires et la modération, les pourquoi, les abonnements, la zone de notifications, les réseaux et les succès répondent, chacun derrière son interrupteur, allumé ; rien de visible avant la sortie, sauf les 75 succès déjà mérités, rattrapés par la migration du 27, que les pages web des comptes affichent depuis. La landing sert le code de toutes les fusions depuis le 27 octobre au soir, et le back-office aussi, ses variables de modération posées le 28 octobre avec le domaine `moderation.bento-pop.com` chez Resend. **Les GitHub Actions du dépôt tournent** : notées désactivées le 23 octobre, elles ont pourtant passé `ci.yml` sur chaque PR et sur `main` depuis, et restent actives, décidé le 24 octobre. La CI se rejoue aussi en local, sur la tête de chaque PR. **Le 15 septembre, l'équipe a donné la suite du produit** : quinze sujets, versés dans les chantiers 15 à 27 et dans le 13 qu'ils recadrent, plus un chantier 28 que la liste supposait. Elle passe devant les chantiers 8 à 12, cf. [la roadmap produit](#la-roadmap-produit-du-15-septembre). Rédigé le 11 septembre 2026 à partir d'un audit du code de `apps/mobile` (routes, composants bento, state, libs) et de `apps/landing`.
>
> **Ajoutés le 2 décembre 2026 : les chantiers 36 à 40**, cinq évolutions demandées par Clément pour la 2.0.0, cf. [les évolutions du 2 décembre](#les-évolutions-du-2-décembre) : les articles du blog dans La table (36), les podcasts écoutés dans l'app (37), le sondage de la semaine (38), « Mêmes goûts » qui nomme un item et compte les autres (39), les push des abonnés, des j'aime et des commentaires (40). Spécifiés et arbitrés le même jour ; le 39 et le 40 faits et recettés le même jour, le 40 en service (sa migration jouée en production, le back-office redéployé). **La build de production 2.0.0 les attend** (étape 5 du 29, D26 du 29) : elle partira de `main` une fois les cinq faits, recettés et fusionnés, et embarquera du même coup le 35.
>
> **Ajouté le 5 décembre 2026 : le chantier 41**, compiler l'app iOS avec Xcode 27, sur un avertissement d'Apple reçu avec la build iOS 20 : à partir d'avril 2027, aucune build iOS ne passe plus sans le SDK d'iOS 27, cf. [le chantier 41](#41-compiler-lapp-ios-avec-xcode-27).
>
> **Ajoutés le 14 décembre 2026 : les chantiers 51 et 52**, demandés par Clément : Mon Bento Pop en version web, sur ordinateur et sur téléphone, cf. [le chantier 51](#51-mon-bento-pop-en-version-web), et sur tablette, iPad et Android, cf. [le chantier 52](#52-mon-bento-pop-sur-tablette). Le 51 est en ligne depuis le 15 décembre ; le 52 reste à faire, ni planifié ni arbitré.
>
> **Ajoutés le 14 décembre 2026 au soir : les chantiers 53 et 54**, tirés d'un retour reçu sur le Discord : toucher une case pour en savoir plus, cf. [le chantier 53](#53-en-savoir-plus-sur-une-case), et voir qui a aimé son bento, cf. [le chantier 54](#54-voir-qui-a-aimé-son-bento). Arbitrés, codés et fusionnés le 15 décembre ; le 53 est chez les membres, le 54 attend éteint la 2.5. Le même retour propose une édition « Le Bento des enfants », qui ne demande aucun code : elle est programmée au 1er février 2027, cf. le [chantier 13](#13-bento-hebdomadaire).
>
> **Ajouté le 15 décembre 2026 : le chantier 55**, le thème sombre, dans l'app et sa version web, sur un retour reçu sur le Discord que Clément juge « très pertinent », cf. [le chantier 55](#55-le-thème-sombre). Il sort de la liste « Hors périmètre », où la refonte visuelle l'avait rangé le 28 octobre. Arbitré, codé et recetté le même jour : il part **avec la 2.5**, il reste à le fusionner.
>
> **Relu le 14 décembre 2026 : les 14, 15 et 35 sont livrés**, le statut ci-dessus, du 1er décembre, les disant encore en cours. Le 14 attendait l'app, sortie en 2.0.0 le 6 décembre ; le 15 attendait le catalogue de l'équipe, relu depuis ; le 35 attendait la 2.0.0, puis son drapeau du back-office, en service depuis le 7 décembre. Le 50 est en service depuis le 13 décembre ; il lui reste ses textes dans l'app, qui partent avec la 2.5.
>
> Chaque chantier se traite **un par un**, avec une étape de planification dédiée avant implémentation. Cocher au fur et à mesure et noter la PR en face.

**Légende effort** : S = moins d'une journée · M = 1 à 3 jours · L = plus de 3 jours ou arbitrage produit nécessaire.
**Légende statut** : ⬜ à faire · 🟡 en cours · ✅ livré et vérifié.
**Le numéro est un identifiant stable**, pas un rang : l'ordre d'attaque est celui du tableau. Un chantier inséré prend le numéro suivant disponible et se place à sa position d'attaque, pour ne pas renuméroter des références déjà écrites ailleurs.

**Recette sur simulateur** : mode d'emploi et pièges dans [`RECETTE-MOBILE.md`](./RECETTE-MOBILE.md). Le proxy `apps/mobile/scripts/readonly-proxy.mjs` permet de faire tourner l'app sur les données de production sans rien y écrire.

## Le déploiement du 13 septembre

La **0.2.0** est partie aux deux stores le 13 septembre à 18 h 07, par
`eas build --auto-submit`, sans passer par les consoles. iOS en build 9 sur
TestFlight, Android en versionCode 11 sur le canal interne. Elle **restera sur
TestFlight** : son numéro est inférieur à celui déjà publié sur l'App Store,
cf. la section sur le versionnage. La **1.2.0** la remplace. Les deux
soumissions ont réussi, ce qui valide au passage que le compte de service
Google est bien rattaché au compte développeur Play, la seule chose qu'aucune
vérification préalable ne pouvait trancher.

Elle embarque les chantiers 2, 3 et 14 côté mobile, plus les deux mécanismes
de mise à jour ajoutés juste avant
([`MISES-A-JOUR-APP.md`](./MISES-A-JOUR-APP.md)).

| Quoi | Où | État |
|---|---|---|
| Migrations SQL du projet mobile | Supabase hébergé | **Appliquées** |
| Back-office et landing | Coolify | **À déployer**, le code est sur `main` |
| App mobile 1.2.0 | TestFlight et canal interne | **livrée** le 13/09 à 22 h 25, iOS build 10, Android versionCode 12, les deux soumissions ont abouti |
| Mise en revue App Store | App Store Connect | geste manuel, volontairement |

## Le versionnage : pourquoi on est passé directement en 1.2.0

Découvert le 13 septembre 2026 en réglant `app_config`, et jamais vu avant
parce que personne n'avait comparé le dépôt à ce que les stores servent.

| Où | Version servie |
|---|---|
| App Store, public | **1.1**, depuis le 7 septembre |
| Play Store, public | **0.1.0** |
| `app.json` avant correction | **0.2.0** |

`app.json` n'a jamais porté `1.1` : son historique est `0.0.1` → `0.1.0` →
`0.2.0`. La version `1.1` a donc été posée hors du dépôt, et les deux
plateformes ont divergé sans que rien ne le signale.

Deux conséquences, dont une bloquante. `compareVersions('0.2.0', '1.1')` vaut
`-1`, donc la build envoyée à 18 h 07 se déclarait **plus ancienne** que ce
qui était déjà en ligne. Et surtout, App Store Connect refuse une version dont
le numéro n'est pas supérieur au précédent publié : **la 0.2.0 ne pouvait pas
sortir publiquement sur iOS.**

**Corrigé en passant `app.json` à `1.2.0`**, supérieure à `1.1` donc
acceptable par Apple, et alignée sur les deux plateformes. Play n'exige que
des `versionCode` croissants, la version affichée peut sauter de `0.1.0` à
`1.2.0` sans difficulté. La 0.2.0 reste sur TestFlight et n'ira pas plus loin.

**Le prix du bump.** `runtimeVersion` suit `version`, donc la mise à jour à
distance publiée à 20 h 09 sur la runtime `0.2.0` **ne s'appliquera pas** au
nouveau binaire. Ce n'est pas une perte : la 1.2.0 est construite depuis le
même code, elle l'embarque déjà. Mais toute mise à jour à distance future
devra viser la runtime `1.2.0`.

**Vérifier avant chaque bump**, c'est désormais dans
[`DEPLOIEMENT-MOBILE.md`](./DEPLOIEMENT-MOBILE.md) :

```bash
curl -s "https://itunes.apple.com/lookup?id=6768764158" | grep -o '"version":"[^"]*"'
```

## Les mises à jour à distance publiées

| Date | Runtime | Contenu | Portée |
|---|---|---|---|
| 13/09, 20 h 09 | `0.2.0` | chantier 5 | build 0.2.0 de TestFlight uniquement, **orpheline** depuis le passage en 1.2.0 |

La 1.2.0 embarque le même code, elle n'a donc besoin d'aucune mise à jour pour
le chantier 5. **Elle n'a pas les chantiers 6 et 7**, fusionnés après elle, et
la runtime `1.2.0` ne sert encore aucune mise à jour : réponse 204 sur iOS
comme sur Android, relevé le 15 septembre.

Aucune dépendance ni configuration native n'a bougé depuis la build 1.2.0 :
`package.json`, `app.json` et `pnpm-lock.yaml` n'ont changé depuis que par le
numéro de version. Les chantiers 6 et 7 peuvent donc partir en mise à jour à
distance sur cette runtime, ou dans une nouvelle build 1.2.0 avant la mise en
revue. ~~À trancher.~~ **Tranché le 17 septembre 2026 : ils partent dans la
sortie store unique, avec tous les autres chantiers**, cf. l'en-tête.

La prochaine mise à jour devra viser la runtime **`1.2.0`** :

```bash
npx eas-cli update --branch production --environment production --message "…"
```

Vérifier ce que le serveur sert réellement, plutôt que de le supposer, en
l'interrogeant comme le ferait l'app :

```bash
curl -s "https://u.expo.dev/eecbef8a-0943-4bec-b592-59e4b5016e5f" \
  -H "expo-runtime-version: 1.2.0" -H "expo-platform: ios" \
  -H "expo-channel-name: production" -H "expo-protocol-version: 1" \
  -H "expo-api-version: 1" -H "expo-expect-signature: false" \
  -H "accept: multipart/mixed"
```

C'est ce contrôle qui a confirmé que `extra.SUPABASE_URL` du manifeste pointe
bien sur le bon projet, le piège le plus coûteux du dépôt.

## Les valeurs de `app_config`

Réglées le 13 septembre 2026, elles portaient `0.0.1` et `null` depuis le
28 mai.

| Champ | Valeur | Pourquoi |
|---|---|---|
| `ios_latest_version` | `1.1` | ce que l'App Store sert **aujourd'hui** |
| `android_latest_version` | `0.1.0` | ce que le Play Store sert **aujourd'hui** |
| `ios_min_version` | `0.0.1` | inchangé |
| `android_min_version` | `null` | inchangé |

**À repasser à la version de la sortie unique le jour où elle est réellement
publique**, pas avant : un `latest_version` qui annonce une version
indisponible envoie les gens sur une fiche de store inchangée. La 1.2.0 et la
1.3.0 ne seront pas publiées, cf. l'en-tête.

**Les `min_version` restent volontairement permissives.** Le blocage dur ne
se pose qu'en connaissance de cause, pour retirer de la circulation une
version cassée. Relever cette borne n'offre aucune issue depuis l'écran de
blocage, c'est le geste le plus définitif de toute la configuration.

**Deux choses à ne pas oublier après la mise en ligne.**

`app_config` est réglé, cf. ci-dessus. À remettre à jour à chaque mise en
ligne, sans quoi le bandeau ne se déclenchera pas.
Back-office → Configuration → Mobile.

Le **lot B, la mise à jour appliquée au lancement, n'a jamais tourné pour de
vrai**. Onze tests unitaires et sa garde `__DEV__` vérifiée, mais aucun
`checkForUpdateAsync` réel. Il ne se recette qu'en publiant une vraie mise à
jour sur la branche `production`, une fois la build installée. **Retiré le 1er
décembre 2026** (12 quater, `MISES-A-JOUR-APP.md` §3.5) : un rechargement au
lancement peut fermer l'app, défaut de React Native encore ouvert ; une mise
à jour s'applique de nouveau au démarrage suivant, et c'est ce qui se recette.

**La checklist appareil, allégée par le chantier 11.** Tranchés au simulateur et
à l'émulateur : la taille de police système sur tous les écrans (§4.2 à §4.4 de
la spec), les rôles et libellés du lecteur d'écran (§4.5), le démarrage en réseau
très lent (§4.6). **Restent à l'appareil réel** : l'haptique du chantier 3, la
lecture VoiceOver et TalkBack d'un parcours complet, la fluidité du fil sur une
build de production, les aperçus de partage dans deux messageries, et le
démarrage en mode avion, qu'une build de développement ne peut pas montrer
puisqu'elle charge son code depuis Metro.

Reste côté Coolify : `MOBILE_SUPABASE_URL` doit porter `.supabase.co` et non
`.com` (la valeur locale était fausse), et `MOBILE_SUPABASE_SERVICE_ROLE_KEY`
doit être présente en **runtime**, jamais préfixée `NEXT_PUBLIC_`.

---

---

## Ménage en attente

- **36 installations sans pseudo** dans `auth.users`. Volontairement conservées :
  elles sont le compteur d'installations, et les effacer rendrait invisible la
  perte d'un tiers à l'inscription. Arbitrage produit à trancher.
- **Compte d'administration de recette** `recette.bo@bento-pop.com`, à retirer
  de `admin_users` et `auth.users` quand il ne sert plus.
- ~~**Migration `20260911000000_revalidate_landing_on_publish.sql`** du chantier 1,
  toujours pas appliquée, ainsi que ses deux secrets Vault. Sans elle, la page
  publique se rafraîchit toutes les cinq minutes au lieu d'immédiatement.~~
  **En place, mesuré le 17 septembre 2026** en lecture seule : `pg_net` 0.20.0,
  les déclencheurs `bentos_revalidate_landing` et `editions_revalidate_landing`
  actifs, les deux secrets présents, et trois appels réussis le 15 septembre.
- **Quatre failles de privilèges, relevées, corrigées et fermées en production
  le 15 septembre 2026**, de la même famille que `is_featured` (PR #61).
  Migration `20260915000000_close_privilege_gaps.sql` appliquée le jour même :
  les trois requêtes de contrôle rendent exactement l'attendu, la clé anonyme
  ne lit plus aucune télémétrie (1 compte l'exposait avant, 0 après) et reçoit
  « permission denied » sur `user_telemetry`, et la sonde
  `check-write-path.mjs` passe douze contrôles sur douze, compte de sonde
  supprimé et compteurs revenus à l'identique (99 comptes, 59 profils,
  50 bentos). **Le back-office a été redéployé depuis**, le 26 septembre puis
  le 28 octobre : il lit la télémétrie dans `user_telemetry`.
  - **La télémétrie du chantier 14 était lisible par tout le monde**, mesuré à
    la clé anonyme sur la production : `last_seen_at`, `platform` et
    `app_version` sortaient de `users`, dont la lecture est `using (true)`.
    Retirer la lecture de ces colonnes aurait cassé le `select('*')` du profil
    dans toutes les versions publiées, mesuré en local : un trigger les range
    donc dans `user_telemetry`, que seul le back-office lit. La politique de
    confidentialité de la landing ne mentionne toujours pas ces données.
  - **Un membre pouvait se déclarer créateur invité** (`kind = 'editorial'`),
    ou naître ainsi. Les écritures de `users` sont désormais accordées colonne
    par colonne, exactement celles des versions publiées.
  - **Un client pouvait insérer un item déjà validé**, titre libre compris.
    Toute insertion venue de l'API passe désormais par la modération.
  - **La correction de `is_featured` se contournait** en supprimant puis
    réinsérant son bento déjà en coup de cœur. L'insertion ne pose plus que
    `user_id`.

  Plus deux points d'hygiène : un signalement ne peut plus naître classé, et
  `admin_merge_items` n'est plus exécutable par les clients. Les trois
  dernières failles ont été reproduites sur un Supabase local construit depuis
  les migrations, jamais en production : `apps/mobile/scripts/check-privileges.ts`
  y rejoue les attaques et tout le parcours de l'app, 11 contrôles en échec
  avant la migration, 42 sur 42 après.

---

## 0. Ordre d'attaque

| # | Chantier | Impact | Effort | Dépend de | Statut |
|---|---|---|---|---|---|
| 1 | Page web `/u/[pseudo]` + OG image | Acquisition | M | rien | ✅ en production, validée 25/25 · QA device restante · [spec](./UX-01-PAGE-BENTO-PUBLIQUE.md) |
| 2 | « La table » : fil de bentos complets | Rétention | M | rien | 🟡 fusionné (PR #47, CI verte) · DoD 6 remplis / 1 partiel / 1 ouvert · reste la fluidité sur appareil réel · [spec](./UX-02-FIL-LA-TABLE.md) |
| 3 | Recherche d'item : suggestions, autofocus, haptique | Complétion | M | rien | 🟡 fusionné (PR #50) · DoD 9 remplis / 1 partiel · reste l'haptique et VoiceOver sur appareil · [spec](./UX-03-RECHERCHE-ITEM.md) |
| 14 | Back-office : utilisateurs, suppression, bentos éditoriaux | Exploitation | L | rien | ✅ **livré** · PR #51 fusionnée le 12/09 · DoD 10 sur 10 : le dixième critère attendait l'app, la 2.0.0 sortie le 06/12 le remplit, la dernière visite, la plateforme et la version des comptes remontent (relevé en base le 14/12) · [spec](./UX-14-BACK-OFFICE-UTILISATEURS.md) |
| 4 | `expo-image` sur le reste de l'app | Perf + egress | S | 2 | ✅ **absorbé** par les chantiers 2 et 3, vérifié le 13/09 : les deux seules images distantes de l'app sont sur `expo-image` |
| 5 | Modèle brouillon / publié + dépublication | Confiance | M | rien | ✅ 4 lots livrés (PR #54), recette faite, migration appliquée et faille `is_featured` vérifiée fermée · [spec](./UX-05-BROUILLON-PUBLIE.md) |
| 6 | Onglet « Trouver » : recherche par item | Découverte | M | 2 | ✅ 4 lots livrés (PR #58), recette faite, DoD 12/12, migration appliquée · [spec](./UX-06-TROUVER.md) |
| 7 | Page bento public : scale + React Query | Bug + perf | **M** | rien | ✅ 4 lots livrés (PR #59), recette faite (trois iPhone, quinze cas Android, compte de recette en production), DoD 19/19 · [spec](./UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md) |
| 15 | Types d'éléments et cases : jeux vidéo, livres, plats, activités | Contenu | L | rien | ✅ **livré** · spécification validée le 15/09 · lot 0 livré (PR #63), migration appliquée et vérifiée en production · lot 1 (back-office) livré et recetté (PR #64 et #65) · lot 2 (446 candidats en quatre listes, import depuis l'écran Types) livré (PR #66) · lot 3 recetté : bento principal identique au pixel sur iPhone et Android, recherche élargie vue en production · DoD 9 sur 9 : les deux derniers critères, à l'équipe dans le back-office, relevés en base le 14/12, au moins 99 items validés par type pour 50 demandés, et les deux doublons fusionnés · [spec](./UX-15-NOUVELLES-CATEGORIES.md) |
| 11 | Accessibilité et polish | Qualité | **L** | rien | ✅ 5 lots livrés (PR #68, CI verte, fusionnée le 16/09) · effort réévalué S → L à la mesure · DoD 23/23 au simulateur, 432 tests verts, matrice parcourue sur 17 Pro, SE et Pixel 8 · build production 1.2.0 lancée (iOS 11, Android versionCode 13) · restent cinq points d'appareil réel (§7.3) · [spec](./UX-11-ACCESSIBILITE-POLISH.md) |
| 16 | Plusieurs bentos par compte | Contenu | L | 5 | ✅ **6 lots livrés (PR #70, CI verte, fusionnée le 16/09)**, spécifiés et livrés dans la journée · migration A appliquée en production avec son correctif urgent · **B et `publish_first_bento` appliquées en production le 17/09**, avec le bloc du chantier 13 et sans attendre d'adoption : aucune version publiée ne lit l'embed dont B change la forme · DoD 12 sur 13 · recette d'appareil versée au 29 · [spec](./UX-16-PLUSIEURS-BENTOS.md) |
| 9 | Onboarding : pseudo au moment de publier | Activation | M | 5 | ✅ **livré au lot 5 du 16 (PR #70)**, parcours vérifié de bout en bout au simulateur · brouillon local, zéro ligne serveur avant publication, CGU horodatées à l'acceptation · gain non prévu : on compose désormais **sans session**, ce qui répond au rejet App Store 2bf822e0 · [spec](./UX-16-PLUSIEURS-BENTOS.md) |
| 13 | Bento hebdomadaire | Rétention | L | 15, 16 | ✅ **6 lots livrés (PR #74, CI verte, fusionnée le 17/09)** · recette sur simulateur iOS et émulateur Android : seize étapes et contrôle d'horloge, 17 défauts corrigés · arbitrages D11 à D13 : titre en 30 caractères, titre de l'édition dans le ruban de partage, **question de l'édition sur la case remplie**, garantie par un test sur 2 736 questions · bento principal inchangé au bit sur le web et au pixel dans l'app · **bloc SQL appliqué en production le 17/09** : migration B, `publish_first_bento` et les trois migrations des éditions · DoD 12 sur 14 : restent l'appareil réel (29) et le catalogue des quatre types dormants (15) · landing et back-office redéployés sur Coolify le 17/09, pages publiques vérifiées en production : boîte du bento principal identique à l'octet près à celle d'avant le redéploiement · **ne composer aucune édition en production** avant la sortie store unique et le plancher de version (D8) · [spec](./UX-13-BENTO-HEBDOMADAIRE.md) |
| 17 | Notifications push | Rétention | L | build native | ✅ **livré** · **lot 5b fait et recetté le 28/10, PR #108 fusionnée le 30/10** : la clé APNs et le compte FCM posés le même jour, un item validé, refusé ou une édition sortie arrivent au simulateur iOS et à l'émulateur Android en moins de 4 secondes, un tap ouvre le bon écran, « Mes items » coupé ne reçoit plus rien, un appareil désinstallé est révoqué ; deux défauts corrigés, le jeton du simulateur déclaré à la production d'APNs (D29) et le composer qui ne relisait pas ses cases à l'arrivée d'une notification (D30) · DoD 12/12, l'appareil réel et l'écran verrouillé au 29 · **spécifié et arbitré le 17/09**, 30 décisions au 28/10 · **lots 1 à 4 faits et recettés du 17 au 23/09**, en local, au simulateur iPhone 17 Pro et à l'émulateur Pixel 8 : la base (appareils, tickets, déclencheur de modération), l'app qui enregistre son appareil, l'envoi par le back-office et son battement `pg_cron` toutes les 5 minutes (D10), les réglages du profil et le tap · **trois migrations appliquées en production** les 17 et 23/09, chacune prouvée compatible avec la 1.1 et la 0.1.0 avant, lectures des versions publiées inchangées après ; le battement y passe sans rien poster jusqu'à la mise en service (D11) · la recette a trouvé ce qu'aucun test ne voyait : **chaque envoi aurait échoué dans l'image Docker** du back-office, faute d'un fichier du SDK ; des titres coupés vers 28 caractères (D24) ; **deux défauts antérieurs au chantier**, le brouillon qui ne relisait pas ses propositions (D25) et l'item refusé affiché comme accepté à son auteur (D28) · **lot 5a fait le 23/09**, **PR #80 fusionnée le 23/09** après CI verte · **en service le 26/09** : back-office redéployé, secrets posés, battement reçu en 202 et noté toutes les 5 minutes, sans destinataire ; `EXPO_ACCESS_TOKEN` attend le robot d'Expo (D17) · le besoin mesuré : **6,9 jours** de validation en médiane, sans que personne soit prévenu · envoi par déclencheur SQL et `pg_cron` vers le back-office, seul à détenir la clé de service · deux notifications, transactionnelle et éditoriale, régimes séparés par la règle Apple 4.5.4 · [spec](./UX-17-NOTIFICATIONS-PUSH.md) |
| 18 | Publication automatique à la validation | Activation | M | 5 | ✅ **4 lots livrés (PR #86, CI verte, fusionnée le 26/09)**, spécifiés, arbitrés, faits et recettés dans la journée, cinq décisions · recettés au simulateur iPhone 17 Pro et à l'émulateur Pixel 8, sur la base locale : la base publie le bento marqué à la validation de son dernier item en attente, le back-office dit « Bento publié », l'app pose la marque et dit « Bientôt en ligne », édition comprise · **migration appliquée en production le 26/09**, prouvée compatible avec la 1.1 et la 0.1.0 avant, lectures des versions publiées inchangées après · **back-office redéployé le 26/09**, battement reçu en 202 juste après · DoD 10 sur 11, la réception de « Bento publié » suivant le 5b du 17, et un vrai téléphone le 29 · mesuré : sur 24 bentos portant une proposition de leur auteur, **15 ne sont jamais sortis**, dont 12 complets, validés le 25 août pour onze d'entre eux ; les 8 autres, 5 jours après la validation en médiane · **tout bento complet sort à la validation de son dernier item**, sans geste, dans la nouvelle app seulement, qui le dit avant et notifie « Bento publié » après · [spec](./UX-18-PUBLICATION-AUTOMATIQUE.md) |
| 8 | Signaux de retour : compteur de visites, rappel de publication | Rétention | **L** | 17 | ✅ **5 lots livrés (PR #90 et #91, fusionnées le 23/10)**, spécifiés, arbitrés, faits, recettés et mis en service dans la journée, seize décisions · recettés au simulateur iPhone 17 Pro et SE et à l'émulateur Pixel 8, sur la base locale : la base, la landing qui compte par une image d'un pixel, le compteur et « Afficher mes visites » dans l'app, le rappel local, reçu pour de vrai sur l'émulateur · **migration appliquée en production le 23/10**, prouvée compatible avec la 1.1 et la 0.1.0 avant, lectures des versions publiées identiques à l'octet près après · **le web compte depuis le 23/10** : secret au coffre et sur Coolify, landing redéployée, une visite contrôlée comptée et affichée · DoD 13 sur 13, CI rejouée en local · la recette a trouvé un défaut de Safari, qui ne redemandait pas l'image de comptage : le jour est désormais dans son adresse · la purge de la nuit relevée le 27/10, passée chaque nuit depuis le 24, sans échec · **reste** : le compteur et le rappel dans l'app à la sortie store unique ; l'appareil réel versé au 29 · mesuré : les 13 bentos complets jamais publiés contiennent tous une proposition de leur auteur, et sans proposition 18 complets sur 18 ont été publiés, 14 dans l'heure · effort réévalué M → L · [spec](./UX-08-SIGNAUX-DE-RETOUR.md) |
| 19 | Émissions et podcasts dans « La table » | Contenu | M | 2 | ✅ **4 lots livrés (PR #93, fusionnée le 24/10)**, spécifiés, arbitrés, faits et recettés le 23/10 · **la route des épisodes en service** : bento-pop.com rend ses 40 épisodes à l'app depuis le 24/10 ; « La table » les montrera à la sortie store unique · DoD 10/10 au simulateur et à l'émulateur, la voix de VoiceOver et TalkBack versée au 29 · recette de §7.2 sur l'iPhone 17 Pro, l'iPhone SE et le Pixel 8, deux défauts corrigés : le rôle des cartes et l'étiquette coupée aux grandes tailles de police · **le premier n'en était pas un, corrigé le 24/10 sur `fix/roles-fabric`** : le compagnon d'`idb` gardait le rôle de la première vie d'une vue recyclée, Fabric posait le bon ; les cartes reprennent le rôle « lien », arbitré par Clément · **spécifié et arbitré le 23/10**, quatorze décisions · **lot 1 fait le 23/10** : la route de lecture de la landing, qui rendra les 40 épisodes, 3 podcasts pas encore repris par Spotify ouverts sur leur page du site (D13) · **lot 2 fait le 23/10** : les données et la fusion par date dans l'app, pures et testées · **lot 3 fait le 23/10** : la carte, le tap et les épisodes dans « La table », recettés au simulateur sur les 40 épisodes réels ; le fil attend ses épisodes au plus une seconde (D14) · mesuré : 40 épisodes en ligne, un par semaine le mardi à 18 h, contre 28 bentos ; depuis septembre, la tête du fil compterait 8 bentos et 8 épisodes · tous les épisodes publiés, chacun à sa date parmi les bentos, sous la forme de la carte d'épisode de la landing ; le tap ouvre YouTube ou la plateforme du podcast · une route de lecture de la landing, seule à savoir cacher un épisode programmé, et une fusion par date dans l'app · [spec](./UX-19-EPISODES-LA-TABLE.md) |
| 20 | Recherche « match » par bento | Découverte | M | 6, 16 | ✅ **5 lots livrés (PR #94, fusionnée le 24/10)**, et sa suite pour Android (PR #95, fusionnée le même jour) · **migration appliquée le 24/10** et contrôlée, dans la base et par l'API ; rien de visible tant que personne n'éteint le réglage, que l'app portera à la sortie store unique · quatorze décisions proposées en l'absence de Clément, **confirmées le 24/10** · DoD 11/11, `bento_matches` à 57 ms au p50 par l'API de production · **lot 1 fait le 23/10** : la base, `bento_matches` et le réglage tenu par les fonctions SQL, 17 contrôles et douze défauts introduits exprès, tous attrapés · **lot 2 fait le 23/10** : les données dans l'app, `matches.ts` et `writeSearchable` · **lot 3 fait le 23/10** : la pastille « Mêmes goûts », l'écran « Ils ont les mêmes goûts » et l'interrupteur du profil, recettés au simulateur ; rien ne bouge dans la page à l'arrivée des matchs · **lot 4 fait le 23/10** : la landing, un bento mis en avant d'un compte retiré en `noindex` et hors du sitemap, et un repli si elle se redéploie avant la migration · **lot 5 fait le 23/10** : recette de §7.2 sur l'iPhone 17 Pro, l'iPhone SE et le Pixel 8, trois défauts des textes de l'écran corrigés aux grandes tailles, dont l'ellipse d'Extenda rognée sur Android · **sa suite faite et recettée le 24/10** sur `fix/textes-android`, PR #95, fusionnée le 24/10 : huit textes ailleurs dans l'app suivent la police système plafonnée, et plus aucune troncature d'Extenda n'est laissée à Android, règles tenues pour toute l'app · mesuré : 23 bentos sur 28 ont au moins un match, 38 paires partagent un item, 3 en partagent deux · un même item dans deux bentos de deux comptes, rangés par rareté ; le réglage « Apparaître dans la recherche », tenu par les fonctions SQL ; une pastille « Mêmes goûts » dans la barre du haut de la page d'un bento · [spec](./UX-20-MATCH-PAR-BENTO.md) |
| 26 | Paramètres de confidentialité | Confiance | M | 20 | ✅ **refermé par le 25, le 27/10**, à sa fusion, **en service le 28/10** : les six réglages vivent dans la section « Confidentialité » du profil, chacun appliqué par la base et vérifié à la clé anonyme, « Afficher mes visites » (8), « Apparaître dans la recherche » (20), « Accepter les commentaires » et « Afficher les j'aime » (22), « Valider mes abonnés » (23), « Afficher mes réseaux » (25) · réparti dans les 20, 22, 23 et 25, chaque réglage parti avec sa fonctionnalité (D9 du 20, confirmé le 24/10) |
| 21 | Profil : tous les bentos d'un compte | Appropriation | L | 16 | ✅ **6 lots livrés (PR #96, fusionnée le 24/10)** · **migration appliquée le 24/10** et contrôlée, dans la base et par l'API · **la landing en service** : bento-pop.com suit le profil depuis le 24/10, vérifié en production ; rien de visible tant que personne n'a de Popy choisi, d'ancien pseudo ni de second bento, ce que l'app portera à la sortie store unique · DoD 11/11, la page d'un compte à un seul bento identique au pixel avant et après, au 17 Pro, au SE, au Pixel 8 et sur le web · **spécifié et arbitré le 24/10**, dix décisions rendues par Clément en QCM et six prises par la spécification, six lots · **lot 1 fait le 24/10** : la base, le Popy choisi, les anciens pseudos réservés et redirigés, les trois écritures et leurs règles, 39 contrôles et vingt-deux défauts introduits exprès, tous attrapés · **lot 2 fait le 24/10** : les données dans l'app, le Popy choisi partout, le blocage par compte et la reprise des blocages d'avant, la modification du profil · **lot 3 fait le 24/10** : la liste des autres bentos sous la page d'un compte, la bande des pastilles dans son ordre, l'ancien pseudo résolu dans l'app, l'onglet Profil devenu sa page et l'écran Réglages, recettés au simulateur, quatre défauts relevés et corrigés · **lot 4 fait le 24/10** : l'écran « Modifier le profil », ouvert par un crayon dans l'onglet, le Popy au tap, le nom et le pseudo à leur bouton, la confirmation et les 30 jours, recetté au simulateur · **lot 5 fait le 24/10** : la landing suit, anciens pseudos redirigés en 308, Popy choisi, autres bentos en entier sous la boîte, crédits des images pour chacun, e2e 50 sur 50 · **lot 6 fait le 24/10** : la recette du §7.2 aux trois appareils, le blocage qui suit un compte renommé et la reprise des blocages d'avant, la DoD point par point · `/u/<pseudo>` devient le profil sans changer son premier écran, les autres bentos dessous, en entier ; l'onglet Profil devient sa page, les réglages dans un écran à part ; le nom, le pseudo une fois par 30 jours et le Popy modifiables ; les anciens liens redirigés pour toujours ; le blocage suit le compte · mesuré : 64 comptes, aucun avec plus d'un bento ni de nom affiché · absorbe le 10 · [spec](./UX-21-PROFIL.md) |
| 10 | Profil éditable (nom, pseudo, Popy) | Appropriation | S | 21 | ✅ livré avec le 21 (PR #96, fusionnée le 24/10), son lot 4 : l'écran « Modifier le profil » (D4 à D7), dans l'app à la sortie store unique · fondu dans le 21 |
| 28 | Compte récupérable | Confiance | L | rien | ✅ **livré** · **5 lots faits et recettés le 26/10**, **PR #98 fusionnée le 26/10** · **mis en service le 26/10 par Clément** : Resend sur son plan gratuit, le domaine `auth.bento-pop.com` vérifié, le SMTP et les modèles de « My Bento Pop » · **migration appliquée le 26/10** et contrôlée en lecture, aucune donnée touchée · **la landing en service** : bento-pop.com sert sa politique de confidentialité et sa page de suppression depuis la fusion · **le back-office en service le 28/10**, une fois jouées les migrations du 22 et du 12, dont il porte aussi le code · DoD 12 sur 12 · 24 contrôles contre l'authentification locale, sept défauts introduits exprès et tous attrapés · **le défaut du lancement reproduit puis corrigé** : un renouvellement lent ne crée plus de compte · recette au simulateur iPhone 17 Pro et SE et à l'émulateur Pixel 8, cinq défauts trouvés et corrigés, dont l'espacement d'un champ recyclé par Fabric · un compte gardé sur l'iPhone retrouvé sur Android · **spécifié et arbitré le 26/10**, quinze décisions, dont quatre rendues par Clément en QCM sous la contrainte « zéro solution payante » · on garde son compte par son adresse email et un code à 6 chiffres, envoyé par le plan gratuit de Resend (D1) ; un téléphone neuf abandonne le compte vide qu'il venait de créer (D2) ; le rattachement se propose ici et s'exigera pour commenter, au 22 (D3) ; une feuille juste après la première publication, puis Réglages (D4) · mesuré : 113 comptes, tous anonymes, 28 bentos publiés, 9 comptes d'authentification laissés par la suppression depuis l'app · **un défaut du lancement, lu dans le code** : un renouvellement de session de plus de 8 s fait créer un compte neuf, qui remplace l'ancien ; à reproduire au lot 2 · ne dépend plus d'une build native, l'email n'ayant pas de SDK · cinq lots · [spec](./UX-28-COMPTE-RECUPERABLE.md) |
| 22 | Likes, commentaires et modération | Engagement | L | 28 | ✅ **livré** · **5 lots faits et recettés le 26/10**, **PR #99 fusionnée le 26/10** · **la landing en service** : sa politique de confidentialité et ses mentions légales servies depuis la fusion · **mis en service le 28/10 par Clément** : le domaine `moderation.bento-pop.com` sur le plan gratuit de Resend, la clé et les adresses de l'équipe sur Coolify, la migration, appliquée et contrôlée, le back-office redéployé · DoD 14 sur 14 · 78 contrôles contre une pile locale à part, quatorze défauts introduits exprès et tous attrapés · **le défaut du signalement reproduit puis corrigé** : un compte sans profil peut enfin signaler · recette au simulateur iPhone 17 Pro et SE et à l'émulateur Pixel 8, sept défauts trouvés et corrigés, dont **un déblocage qu'un autre téléphone défaisait** et le clavier d'Android qui couvrait le champ · sur la page d'un bento, le cœur et la bulle flanquent le Popy : sous la boîte, ils faisaient défiler la page d'un 17 Pro · **spécifié et arbitré le 26/10**, vingt et une décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : aimer le bento entier (D1) ; un filtre avant publication, la modération après, sur signalement (D2) ; commenter une fois son bento publié et son compte gardé (D3) ; des commentaires à plat, émojis compris (D4) · mesuré : 3 signalements en cinq mois, classés 120 jours après en médiane, personne n'étant prévenu · le blocage passe en base ; l'équipe prévenue par mail au plus une fois par heure ; bannir efface enfin le compte · [spec](./UX-22-LIKES-COMMENTAIRES.md) |
| 12 | Le « pourquoi » par case | Contenu | L | 22 | ✅ **livré** · **5 lots faits et recettés le 26/10**, **PR #100 fusionnée le 26/10** · **la landing en service** : ses textes servis depuis la fusion, et la page d'un bento qui a tenu sans la migration, relevée en production · **mis en service le 28/10 par Clément**, après le 22 : la migration, appliquée et contrôlée, le back-office redéployé · DoD 13 sur 13 · 67 contrôles contre une pile locale à part, vingt-quatre défauts introduits exprès et tous attrapés · recette au simulateur iPhone 17 Pro et SE, à l'émulateur Pixel 8, au back-office et sur le web : la page d'un bento sans pourquoi identique au pixel à celle du 22, un pourquoi masqué au back-office aussitôt retiré du web · trois défauts trouvés et corrigés, dont **le bouchon de l'e2e de la landing, qui dessinait des boîtes vides depuis le chantier 13** · relevé en chemin : la fusion des doublons vidait une case à tort, corrigé (D17) · **spécifié et arbitré le 26/10**, vingt décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : les pourquoi se lisent sous la boîte, en liste (D1) ; ils s'écrivent après la publication, depuis sa page, sans toucher au compositeur (D2) ; tout auteur d'un bento publié les écrit, compte anonyme compris (D3) ; le web les montre aussi (D4) · mesuré : 28 bentos publiés, 168 cases, au plus 24 pourquoi nouveaux par mois ; une seule case changée après sa publication · [spec](./UX-12-POURQUOI-PAR-CASE.md) |
| 23 | Suivre un compte | Engagement | M | 21, 28 | ✅ **livré** · **5 lots faits et recettés le 27/10**, **PR #102 fusionnée le 27/10** · **mis en service le 28/10 par Clément**, après le 22 et le 12 : la migration, appliquée et contrôlée, la landing servie depuis la fusion · DoD 13 sur 13 · 81 contrôles contre une pile locale à part, vingt-huit défauts introduits exprès et tous attrapés · recette au simulateur iPhone 17 Pro et SE et à l'émulateur Pixel 8 : une page sans abonné identique au pixel, deux défauts trouvés et corrigés, dont **une régression de « La table », l'étiquette du premier post tombée à la trace dès que le filtre s'ajoutait à l'en-tête** · **spécifié et arbitré le 27/10**, vingt-deux décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : un filtre « Abonnements » en tête de « La table » (D1) ; les nombres publics, dans la ligne de date (D2) ; « Valider mes abonnés », éteint par défaut, le compte privé hors du chantier (D3) ; tout compte qui a un pseudo suit (D4) · « Suivre » à la place de « Compose le tien », la boîte du 17 Pro n'ayant que 3 pt de marge (D5) · mesuré : 113 comptes, 64 profils, 28 bentos publiés, un chacun, 4 en 30 jours · [spec](./UX-23-SUIVRE-UN-COMPTE.md) |
| 24 | Zone de notifications dans l'app | Rétention | M | 22, 23 | ✅ **livré** · **5 lots faits et recettés le 27/10**, **PR #103 fusionnée le 27/10** · **mis en service le 28/10 par Clément**, après le 23 : la migration, appliquée et contrôlée, la landing servie depuis la fusion · DoD 13 sur 13 · 79 contrôles contre une pile locale à part, vingt-six défauts introduits exprès et tous attrapés · recette au simulateur iPhone 17 Pro et SE et à l'émulateur Pixel 8 : la barre, interrupteur éteint, identique au pixel à celle du 23 ; deux défauts trouvés et corrigés, dont la pastille qui rognait son « + » · **spécifié et arbitré le 27/10**, vingt-cinq décisions, dont trois rendues par Clément en QCM : un cinquième onglet « Notifs », plutôt que la cloche recommandée (D1) ; les décisions de l'équipe en plus, items validés ou refusés compris (D2) ; 90 jours (D3) · rien n'est recopié : la zone se calcule à la lecture, exacte par construction, sans purge (D4) · mesuré : 141 items proposés en 90 jours, validés en 6,9 jours sans que personne soit prévenu · [spec](./UX-24-ZONE-DE-NOTIFICATIONS.md) |
| 25 | Comptes Instagram et TikTok | Appropriation | L | 21 | ✅ **livré** · **5 lots faits et recettés le 27/10**, **PR #104 fusionnée le 27/10** · **mis en service le 28/10 par Clément**, après le 24 : la migration, appliquée et contrôlée, la landing et le back-office à jour · DoD 10 sur 10 · 56 contrôles contre une pile locale à part, seize défauts introduits exprès et tous attrapés · recette au simulateur iPhone 17 Pro et SE, à l'émulateur Pixel 8 et au back-office : une page sans lien identique au pixel à celle du 24 ; deux défauts corrigés, dont les accents échappés hérités du 23 · **spécifié et arbitré le 27/10**, vingt décisions, dont trois rendues par Clément en QCM, chaque fois l'option recommandée : un pseudo saisi, sans connexion ni revue (D1) ; deux glyphes au bout de la ligne de date (D2) ; « Afficher mes réseaux », allumé par défaut (D3) · aucune photo importée, le Popy reste le visage (D19) · le 26 refermé (D18) · [spec](./UX-25-COMPTES-INSTAGRAM-TIKTOK.md) |
| 27 | Succès | Rétention | L | 13, 21 | ✅ **livré** · **5 lots faits et recettés le 27/10**, **PR #105 fusionnée le 27/10** · **mis en service le 28/10 par Clément**, après le 25 : la migration, appliquée et contrôlée, la landing servie depuis la fusion · DoD 9 sur 9 · 42 contrôles contre une pile locale à part, dix-huit défauts introduits exprès et tous attrapés, une pose en panne qui ne bloque pas la publication, et le rattrapage répété sur des données d'avant la migration · recette au simulateur iPhone 17 Pro et SE, à l'émulateur Pixel 8 et sur le web : publier depuis l'app pose « Premier bento » et « Notifs » l'annonce ; une page sans succès identique au pixel à celle du 25 ; un défaut trouvé et corrigé, « Inconditionnel » coupé au milieu du mot au SE · **spécifié et arbitré le 27/10**, vingt-trois décisions, dont trois rendues par Clément en QCM, chaque fois l'option recommandée : huit succès sur les bentos, les items proposés et les abonnés, pas les j'aime (D1) ; publics, sous la boîte de sa page, dans l'app et sur le web (D2) ; acquis pour toujours (D3) · rattrapé en production le 28/10 : 28 « Premier bento », 27 « Défricheur », 18 « Éclaireur » et 2 « Pionnier », que le web affiche · [spec](./UX-27-SUCCES.md) |
| 30 | Socle du design system v2 : tokens, polices, icônes, composants | Fondation | L | rien | ✅ **livré** · **fait et recetté du 28 au 30/10**, cinq lots, **PR #110 fusionnée le 30/10**, avec les #108 et #109 · DoD 12 sur 12 · **le socle ne se voit pas** : les neuf écrans de référence identiques au pixel avant et après le 30, au 17 Pro, au SE et au Pixel 8 (D5) · les tokens générés et gardés par un test, le thème, les contrastes prouvés, Fredoka SemiCondensed, `Text` et ses plafonds, NativeWind retiré (lot 1) ; les 72 icônes et `Icon`, comparées à leurs SVG sur les deux appareils, l'ombre franche par un calque décalé, `boxShadow` n'étant pas dessiné sous Android 9, mesurée sans flou, le mouvement et sa variante réduite suivie en direct, les cinq retours haptiques, le catalogue réservé au développement (lot 2) ; les 15 composants de la structure, des actions et de la marque, identiques à leurs aperçus sur les deux appareils, tenus à 130 et 200 % après trois coupures corrigées (lot 3) ; les 21 composants des listes, de la saisie, des calques et des retours, identiques à leurs aperçus, ouverts pour de vrai sur les deux appareils, feuilles et confirmation gardant le focus dans leur `Modal`, et cinq défauts corrigés, dont Popy trop petite depuis le lot 3 et le seuil de 130 % manqué au Pixel (lot 4) ; **la recette complète (lot 5)** : l'iPhone SE à 100, 135 et 200 %, deux mots coupés en deux corrigés, l'affiche qui rapetisse (D24) et l'heure d'une notification sous son titre ; les lecteurs d'écran en français aux deux plateformes, une action anglaise corrigée et gardée par un test ; le clavier à l'écran de l'iPhone enfin vu sous une feuille ; le catalogue fermé en production, éprouvé sur des builds Release locales ; deux points versés au 29 · huit décisions prises aux lots 3 à 5 (D17 à D24) · **spécifié et arbitré le 28/10**, seize décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : le texte jusqu'à 200 % (D1) ; les 39 composants transverses, ceux du bento et du social avec leurs écrans (D2) ; les 72 icônes du dossier, dans un composant maison (D3) ; `useTheme()`, NativeWind retiré (D4) · **le socle ne se voit pas** : aucun écran ne change avant le 31 (D5) · cinq lots · **ajouté le 28/10**, de la refonte visuelle du même jour, avant la sortie (D1 de la refonte) · [spec](./UX-30-SOCLE-DESIGN-SYSTEM.md) · [refonte](./design-v2/LISEZMOI.md) |
| 31 | La coque et les moments de marque | Identité | M | 30 | ✅ **livré** · **fait et recetté le 05/11, PR #112 fusionnée le 26/11**, cinq lots, sur `feat/ux-31-coque` · DoD 12 sur 12 · **spécifié et arbitré le 30/10** · **lot 1 fait et recetté le 30/10** : la barre du design branchée, Compose au centre, la pastille, l'avatar de la personne, l'arrivée sur Compose, quatre onglets quand Notifs est coupé, au 17 Pro, au SE et au Pixel 8, à un tiers de point de la maquette ; les écrans poussés identiques au pixel · **lot 2 fait et recetté le 30/10** : les toasts en bas par la même file, 4 et 6 s, au-dessus de la barre, du clavier et de la recherche d'une case, qui monte son propre hôte pour rester lisible à VoiceOver ; le bandeau de mise à jour en tête des onglets, qui pousse l'écran · **lot 3 fait et recetté le 05/11**, sur Expo 57.0.31 : l'accueil en trois écrans, le bento vide et sa page au catalogue, la variante des règles éprouvée de bout en bout, quatre défauts du socle corrigés au passage (`Display`, `Steps`, `Sticker`, `Button`) · **lot 4 fait et recetté le 05/11** : la mise à jour requise et la maintenance, les deux lancements sur le jaune de marque, l'icône d'app, l'icône adaptative d'Android et la petite icône des notifications, builds de développement refaites · **lot 5 fait et recetté le 05/11** : la recette d'ensemble, les écrans comparés avant et après au pixel, le mouvement réduit mesuré, un vrai premier lancement, la part du 29 versée (31-a à 31-c) · seize décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : l'app ouvre toujours Compose (D1) ; Notifs coupé, quatre onglets (D2) ; le bento vide construit au 31, complété au 32 (D3) ; la barre sur les écrans poussés avec leurs écrans, les profils d'un compte au 33 (D4) · **la coque change partout, les écrans seulement les cinq du 31** (D5) · cinq lots · **ajouté le 28/10** · la barre d'onglets, Compose au centre ; les toasts en bas ; le bandeau de mise à jour à sa place en haut ; l'icône d'app redessinée ; l'accueil, la mise à jour et la maintenance, 6 écrans pour 11 captures · [spec](./UX-31-COQUE-ET-MARQUE.md) |
| 32 | Composer et publier, refaits | Complétion | L | 31 | ✅ **livré** · **fait et recetté le 28/11, PR #119 fusionnée le 30/11**, six lots, sur `feat/ux-32-composer` · DoD 12 sur 12 · **spécifié et arbitré le 05/11** · **lot 1 fait et recetté le 05/11** : le bento plein au catalogue, `Tag`, `Progress`, `BentoTile`, `Bento` en `compose` et `share`, de 2 à 6 cases, la question sur une case d'édition remplie, la catégorie d'une case par son type ; aucun écran ne change, prouvé au pixel · **lot 2 fait et recetté le 05/11** : le composer refait, `c01`, `c06`, `c07`, `c08`, `c09`, `u05` et `m01`, logique intacte, sur de vraies photos et de vraies éditions de 2, 3 et 6 cases ; le plateau rend de la hauteur jusqu'à 85 %, à l'iPhone SE le bouton passe encore sous la barre avec les puces d'une édition, aucune en production ; le bento complet célèbre une fois, filmé, jamais à un remplacement, une annulation ou une relance · **lot 3 fait et recetté le 26/11** : la recherche refaite, `c02`, `c03`, `c04` et `c10`, logique intacte, une route en `transparentModal` qui rend la feuille du design (D9), `ItemCard`, `ItemGrid` et `ProposeRow` ; à un demi-point des maquettes au 17 Pro ; le pourquoi d'une case remplacée ou vidée confirmé dans le `Dialog` du design (D11) ; au SE, clavier levé, l'année d'un item passe 8,5 points sous le clavier, limite mesurée ; un défaut corrigé, les mots coupés au milieu au-delà de 200 % · **lot 4 fait et recetté le 28/11** : une file de demandes (`useAsk`, D10) à la place des trois `Alert.alert` et de la route `account/keep-offer`, `c05`, le rappel, `u01`, les feuilles `u02` et `u03` sur la page publique, la publication qui célèbre une fois (D13) ; un défaut corrigé, une demande présentée pendant la fermeture de la recherche qui figeait l'app sur iOS · **lot 5 fait et recetté le 28/11** : l'image partagée, `ShareCard` à la place de `ShareImage`, capturée pour de bon au 17 Pro, au SE et au Pixel 8, six cases, une édition de trois et un pseudo de 20 caractères sur une ligne ; à un ou deux pixels de `u07`, tout le contenu dans les zones sûres des stories, les rangées du plateau rendant 3 % de leur hauteur (D19) ; figée à la police par défaut, identique au pixel à 200 % ; un défaut du lot 1 corrigé, le circonflexe d'un titre coupé en densité `share` · **lot 6 fait et recetté le 28/11** : les autres écrans identiques à `main` au pixel aux trois appareils ; le parcours de bout en bout d'un compte neuf, la publication à la validation, une proposition validée puis une refusée, une édition publiée, le rappel ; le mouvement réduit sans confettis, l'échec d'écriture, l'erreur réseau, le mode avion ; une notification de validation qui ouvre la bonne case ; la part du 29 versée (32-a, et les ajouts en 3-a, 17-a et 11-a) · dix-neuf décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : la page web garde ses dégradés, une passe web après la sortie (D1) ; la question reste sur une case d'édition remplie (D2) ; le nouveau bento sur les écrans du 32, La table et les profils au 33 (D3) ; les feuilles de `u02` et `u03` au 32, `u04` et `u06` au 33 avec le profil (D4) · [spec](./UX-32-COMPOSER-ET-PUBLIER.md) · **ajouté le 28/10** · le composer, la recherche d'une case, la proposition d'item, les éditions, le pseudo, l'accord, le partage et son image, 17 écrans pour 27 captures ; chaque case prend la couleur, l'icône et la puce de sa catégorie |
| 33 | La table, les profils et le social, refaits | Engagement | L | 31 | ✅ **livré** · **fait et recetté le 30/11, PR #120 fusionnée le 30/11**, sept lots, sur `feat/ux-33-table-profils` · DoD 12 sur 12 · **spécifié et arbitré le 28/11** · vingt-deux décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : la pastille « Recherche » de Trouver reste une étiquette décorative (D1) ; les comptes à plusieurs bentos gardent leur bande et leur liste (D2) ; la carte d'un épisode prend le dessin du design et garde son contenu (D3) · le message de blocage garde « depuis tes réglages », la liste existant déjà (D4) · **lot 1 fait et recetté le 29/11** : les onze composants sociaux et la densité `feed` au catalogue, contre les aperçus du dossier au 17 Pro, aucun mot coupé au SE au-delà de 200 % ni au Pixel 8 à 200 % ; aucun écran ne change, prouvé au pixel · **lot 2 fait et recetté le 29/11** : La table au design, `t01` à `t03`, la barre de marque et les onglets restés en haut, les `Post`, la carte d'un épisode (D3), le squelette, l'état vide et l'erreur du guide (D10), logique intacte ; les étiquettes « Invité », d'une édition et « Coup de cœur » gardées dans le `Sticker` du design, rendu par Clément en QCM (D21) · **lot 3 fait et recetté le 30/11** : Trouver au design, `t04` à `t06`, la pastille « Recherche » décorative (D1), les suggestions en `Chip`, les résultats en `AccountRow` ; le bandeau hors connexion du design partout (D9, `t07`), qui pousse chaque écran ; logique intacte · **lot 4 fait et recetté le 30/11** : les profils au design, `r01` à `r06`, `u04`, `u06`, l'avatar entier (D8), la bande et la liste des bentos (D2), les pourquoi et les succès, les états du guide ; la barre d'onglets portée par la page d'un compte, aucune route déplacée (D7, D22) ; logique intacte · **lot 5 fait et recetté le 30/11** : les options, le blocage et le signalement au design, `r07` à `r09`, une seule feuille de signalement sur la page (D12, D13) ; les mêmes goûts, les abonnés, « Accepter » et « Refuser » sur la ligne, « Retirer » confirmé, les demandes, `r10` à `r15` ; plus d'`Alert.alert` sur la page d'un compte ni dans les abonnés ; logique intacte · **lot 6 fait et recetté le 30/11** : les commentaires et « Tes pourquoi » en feuilles du design sur la page, `s01` à `s04` (D13), le champ ou l'étape à franchir au pied, « Supprimer » et « Bloquer » confirmés, les six champs des pourquoi (D14) ; plus aucun `Alert.alert` dans les écrans du 33 ; logique intacte · **lot 7 fait et recetté le 30/11** : vingt-neuf fichiers partis avec leur dernier emploi (D17), l'ancienne grille et ses règles, le fil, la barre et la feuille d'avant, `SegmentPills`, `TabIcons`, `PageTitle`, `Pagination`, le relais de `PALETTES` ; les retours haptiques du guide adoptés, l'impact moyen du cœur, une sélection sur une puce et un onglet ; la recette d'ensemble, ses parcours au 17 Pro, ses arbres aux deux plateformes ; les écrans du 33 identiques au lot 6 et les autres à la base du 33, la tête du 32, au pixel aux trois appareils ; la part du 29 versée, en 3-a, 2-a, 2-b, 2-c, 8-e, 13-a, 21-d et 11-a · [spec](./UX-33-TABLE-PROFILS-ET-SOCIAL.md) · **ajouté le 28/10** · La table, Trouver, les profils, les abonnés et les demandes, « Accepter » et « Refuser » sur la ligne, les commentaires et les pourquoi, 26 écrans pour 33 captures |
| 34 | Le compte, les notifications et les réglages, refaits | Confiance | L | 31 | ✅ **livré** · **fait et recetté le 01/12, PR #124 fusionnée le 01/12**, six lots, sur `feat/ux-34-compte-reglages` · DoD 12 sur 12 · **spécifié et arbitré le 30/11** · vingt décisions, dont quatre rendues par Clément en QCM, chaque fois l'option recommandée : la pilule « Notifications » reste une étiquette décorative (D1) ; les onze alertes du système remplacées, les confirmations en boîte dessinée, les erreurs en toast (D2) ; les comptes bloqués dans Réglages (D3) ; les nouvelles notifications sur le jaune doux (D4) · la notification reçue app ouverte dans l'app, 4 s (D6) · Bungee et les primitives d'avant retirés avec leur dernier écran (D11) · **lot 1 fait le 30/11** : `NotificationRow`, `Medallion` et `PopyPick` au catalogue, contre les aperçus du dossier au 17 Pro, rien de coupé au SE au-delà de 200 % ni au Pixel 8 à 2,0 ; l'heure d'une notification collée au dernier mot, comme le dossier ; l'étiquette décorative de la barre du haut à icône (D1) ; aucun écran ne change, prouvé au pixel · **lot 2 fait le 30/11** : garder et retrouver son compte au design, `a01` à `a03`, `a05` à `a10`, logique intacte ; « Supprimer @… ? » et « Continuer sans compte ? » en boîte dessinée (D2) ; `AccountParts` retiré ; une session révoquée retrouvée par son code sur la pile locale ; un défaut corrigé, un texte lu comme le titre de l'étape d'avant · **lot 3 fait le 30/11** : les réglages au design, `g01` à `g08`, `a04`, `a11`, le grand titre qui se replie (D9), les listes de la maquette, les comptes bloqués et « Débloquer » sur leur ligne (D3) ; trois confirmations en boîte dessinée, quatre erreurs en toast (D2) ; `SettingSwitch` retiré ; se déconnecter, garder un compte neuf et retrouver le sien sur la pile locale · **lot 4 fait le 01/12** : le profil à modifier et les crédits au design, `g09`, `g10`, le grand titre qui se replie (D9), les six Popy en boutons radio (D20), les champs du design, le pseudo bloqué en lecture, « Passer à @… ? » en boîte dessinée (D2) ; ce que la maquette coupe gardé, à son dessin (D7) ; `SectionTitle` retiré ; Popy, nom, réseaux et pseudo changés puis rendus sur la pile locale · **lot 5 fait le 01/12** : Notifs au design, `n04`, `n05`, le grand titre qui se replie, la pilule décorative (D1), les nouvelles sur le jaune doux (D4), le médaillon de chaque sorte de ligne (D12) ; la notification reçue app ouverte montrée par l'app, sans bannière ni son du système, sauf sous une boîte, une feuille ou une route en modale (D6, D21) ; `TopChip` et `YellowBg` retirés · **lot 6 fait le 01/12** : la dernière alerte du système en toast, un test garde l'app sans `Alert.alert` (D2) ; les retraits, `StampButton`, son encre et son ombre, Bungee qui ne se charge plus, les plafonds d'avant (D11) ; la recette d'ensemble, l'erreur des règles, Notifs vide avec un profil, les écrans du 34 à 130 % ; aucun autre écran ne change ; la part du 29 versée (34-a) · [spec](./UX-34-COMPTE-NOTIFS-ET-REGLAGES.md) · **ajouté le 28/10** · garder et retrouver son compte, « Quoi de neuf ? », la notification reçue app ouverte, les réglages, l'export, la suppression, le profil à modifier, 26 écrans pour 33 captures |
| 39 | « Mêmes goûts » : un item nommé, les autres comptés | Découverte | S | 20 | ✅ **livré** · **fait et recetté le 02/12, PR #155 fusionnée le 02/12**, un lot, sur `feat/ux-39-memes-gouts` · DoD 4 sur 4 · le libellé réécrit, `MATCH_REASON_ITEMS` retiré, la ligne à plusieurs items au catalogue `Social` ; les trois cas affichés et lus aux trois appareils, à 100 et 200 %, aucun mot coupé au SE, le nombre collé à « autres » par une insécable (D4) ; les autres écrans identiques à la base au pixel · **ajouté, spécifié et arbitré le 02/12** · « Amixem et 2 autres en commun » dès deux items, la règle de Clément (D1), le lecteur d'écran lisant toujours tous les items (D2) · mesuré : sur 85 paires de bentos qui partagent un item, 10 en partagent plusieurs · un lot · [spec](./UX-39-MEMES-GOUTS-EN-COMMUN.md) |
| 40 | Push des abonnés, des j'aime et des commentaires | Engagement | L | 17, 22, 23, 24 | ✅ **livré** · **fait et recetté le 02/12, PR #156 fusionnée le 02/12 et en service le même jour**, quatre lots, sur `feat/ux-40-push-sociaux` · DoD 8 sur 8 · **mise en service le 02/12** : la migration jouée en production par l'agent à 14 h 03, huit verdicts verts et empreintes identiques à la migration ; le back-office redéployé à 14 h 05, son premier battement à 202, `push_social_due` appelée ; aucun geste social entre les deux · **lot 1 fait le 02/12** (la base), sur `feat/ux-40-push-sociaux` : la migration, le journal des envois sociaux et ses trois fonctions, contrôlée contre une pile locale à part, vingt-cinq défauts introduits exprès tous attrapés, la batterie existante inchangée · la batterie a trouvé une réclamation de profil invité cassée par la première version, corrigée (D25) · D21 à D25 prises en écrivant la base, dont les règles d'envoi dans la base (D21) · **lot 2 fait le 02/12** (le back-office) : la route, les textes, les données du tap, le battement ; 411 tests dont 27 nouveaux, treize défauts introduits exprès tous attrapés ; recette de bout en bout contre la pile locale et un faux Expo, huit push reçus, 32 à 57 ms du geste à Expo, jusqu'à une seconde quand `pg_net` attend son tour ; « push social » vu sur la carte de santé · D26 rendue par Clément en QCM, l'option recommandée : chaque push social n'obéit qu'à son interrupteur, « Mes items » éteint ne les coupe pas · D27 : Expo injoignable, les gestes sont rendus et repris au battement · **lot 3 fait le 02/12** (l'app) : six interrupteurs, quatre canaux Android, la carte de Notifs, le tap de chaque sorte, `refreshPush` à la déconnexion et à la suppression ; 1 231 tests ; recette avec le vrai Expo au simulateur iOS et à l'émulateur Android, chaque sorte reçue et touchée, app ouverte, en arrière-plan et tuée, à l’écran en 1,3 à 4 s ; la règle de l'heure éprouvée en avançant le journal ; un canal coupé dit dans les réglages · D28 à D31 prises en écrivant l'app : la liste des abonnés pour le seul compte du téléphone, le bento par son adresse, la feuille fermée avant la cible, la suppression qui relit l'enregistrement · **lot 4, la recette d'ensemble, faite le 02/12** : 130 et 200 % sur la carte de Notifs, les réglages et le push reçu app ouverte, VoiceOver et TalkBack relus à l'arbre, la part du 29 versée (40-a en passe D, 11-a) ; CI locale verte, e2e compris ; la production relue en lecture seule avant la migration · **ajouté, spécifié et arbitré le 02/12**, vingt décisions, dont trois rendues par Clément en QCM, chaque fois l'option recommandée : les deux sens de l'abonnement, qui te suit et ce que publient tes comptes suivis (D1) ; les j'aime regroupés, au plus un push par bento et par heure, sans nommer personne (D2) ; quatre interrupteurs par téléphone, allumés d'office (D3) · un journal des envois sociaux qui dédoublonne et tient le rythme (D7) ; une carte « Sois prévenu tout de suite » dans Notifs pour qui n'a jamais été invité à autoriser les notifications (D14) ; le tap qui va droit à sa cible (D15) · lève la D19 du 24 · une migration de la base mobile, le back-office redéployé · mesuré : 8 j'aime, 2 commentaires, 5 abonnements en production · quatre lots · [spec](./UX-40-PUSH-SOCIAUX.md) |
| 36 | Les articles du blog dans « La table », lus dans l'app | Contenu | L | 19, 33 | 🟡 **fusionné et en production le 02/12** : PR #158 fusionnée le soir (`ae084af`), la landing redéployée, `/api/blog` (trois articles) et `/api/blog/<slug>` lues en production · DoD 6 sur 7 : le point 1, les vrais articles dans La table, à voir sur les builds de test iOS 19 et Android 18, qui visent la production · **fait et recetté le 02/12**, quatre lots, sur `feat/ux-36-articles-la-table` · **lot 4 fait le 02/12** (la recette d'ensemble) : les trois vrais articles, reconstitués depuis leurs pages publiques, au 17 Pro, au SE et au Pixel 8, à 100, 130 et 200 % ; VoiceOver et TalkBack relus à l'arbre, TalkBack allumé pour ses annonces ; hors connexion, article retiré ; Gmail et YouTube ouverts depuis l'article au Pixel ; cinq défauts trouvés et corrigés, dont « Thermomètr / e » coupé à 200 % ; D28 à D30 (les insécables de la typographie française, les titres qui ne coupent jamais un mot, l'adresse « bento-pop.com » entière) ; 6 tests de plus ; part du 29 versée (36-a, 11-a) · **lot 3 fait le 02/12** (l'article), l'écran validé par Clément le même jour : l'article dessiné par l'app, chaque nœud et chaque marque, les liens qui restent dans l'app quand elle a l'écran, le partage, l'article retiré et la panne ; D23 à D27 ; 47 tests de plus · **lot 2 fait le 02/12** (le fil), la carte validée par Clément le même jour : les articles à leur date dans « Tout le monde », mêlés aux épisodes et aux bentos, carte `ArticlePost` sur le dessin de celle d'un épisode, en `ramune-300` ; l'écran de l'article minimal en attendant le lot 3 (D22) ; 21 tests de plus ; rien d'autre ne bouge dans le fil, mesuré au pixel à l'iPhone 17 Pro et au Pixel 8 sur le fil entier recousu, contre la base du lot 1 · **lot 1 fait le 02/12** (la landing), sur `feat/ux-36-articles-la-table` : `/api/blog` et `/api/blog/<slug>`, sur le modèle de `/api/episodes`, recettées contre une pile locale du site à part (sept articles de recette, dont un qui porte chaque nœud et chaque marque) ; 16 tests unitaires et 6 de l’e2e, douze défauts introduits exprès tous attrapés · D19 et D20 prises en écrivant les routes : un article sans date écarté, 404 et 503 sans cache · relu à la planification : 2 articles en production, un résultat du Thermomètre retiré · **ajouté, spécifié et arbitré le 02/12**, dix-huit décisions, dont deux rendues par Clément en QCM, chaque fois l'option recommandée : l'article dessiné par l'app, sans vue web (D1) ; les écrans nouveaux composés avec le design system v2 et validés sur capture, commun aux 36, 37 et 38 (D2) · deux routes JSON de la landing, `/api/blog` et `/api/blog/<slug>` (D10) ; les liens internes qui restent dans l'app (D7) ; pas de liens universels `/blog/*`, que la 1.1 recevrait (D9) · mesuré : 3 articles publiés, dont 2 résultats du Thermomètre · quatre lots · [spec](./UX-36-ARTICLES-LA-TABLE.md) |
| 38 | Le sondage de la semaine dans « La table » | Engagement | M | 28 | 🟡 **PR #159 fusionnée le 02/12** (`17f8d3d`), `/api/thermometre/app` en production (lue sans jeton : le sondage en cours ; un jeton illisible, 401) ; dans les builds de test iOS 19 et Android 18 · **fait et recetté le 02/12**, quatre lots enchaînés à la demande de Clément, captures à valider après coup (D2) ; D21 (l'invite à garder son compte dans le défilement dès 130 %, elle cachait tout au SE à 200 %) et D22 (avant la migration, l'app se tait) prises à la recette ; **la migration du site jouée par Clément le 03/12**, vérifiée en lecture (§13.7) ; reste à voir un vote sur les builds de test, avec un compte gardé · **planifié le 02/12**, sur `feat/ux-38-sondage-semaine`, empilé sur la branche du 36 (PR #158, fusionnée d'abord) : La table, les liens d'un article et les pourcentages du 36 repris · D20 rendue par Clément en QCM, l'option recommandée : à la suppression d'un compte, son vote reste compté sans personne derrière ; l'icône du thermomètre téléchargée de Phosphor, avec son accord · relu à la planification : un sondage ouvert en production, « Quel jeu mérite le titre de GOTY 2026 ? », six réponses · **ajouté, spécifié et arbitré le 02/12**, dix-neuf décisions, dont deux rendues par Clément en QCM : on vote avec un compte gardé, comme pour commenter (D1, son choix plutôt que tout compte) ; les écrans au design system v2 (D2) · le Thermomètre du site, en bandeau fixe sous les onglets, rangé jusqu'au prochain sondage par sa croix, une feuille pour voter et changer de réponse · une migration de la base du site (le votant de l'app) et deux routes de la landing qui vérifient le jeton de l'app comme la newsletter · quatre lots · [spec](./UX-38-SONDAGE-DE-LA-SEMAINE.md) |
| 37 | Les podcasts écoutés dans l'app | Contenu | L | 19, build native | 🟡 **fusionné et en production le 05/12** : PR #161 fusionnée (`788859f`), la landing et le back-office redéployés, `/api/episodes` lue en production (les 23 podcasts avec fichier, pochette et description, 20 avec chapitres ; un fichier servi par plages) · dans l'app à la prochaine build seulement (module natif), les builds iOS 19 et Android 18 gardant le lien vers le site ; nouvelles builds de test sur demande de Clément · DoD 7 sur 8 : le point 6, VoiceOver et TalkBack qui pilotent le lecteur, attend les vrais téléphones (29, 11-a et 37-a) · **fait et recetté le 05/12, cinq lots** · lot 5 fait le 05/12 (la recette d'ensemble, §14.5 : les 23 podcasts lancés, trois écoutés de bout en bout en vitesse 2, 130 et 200 %, TalkBack, mouvement réduit, réseau coupé en pleine lecture ; D50 la lecture qui survit au changement de taille du texte sous Android ; part du 29 versée, 37-a et 11-a ; CI locale et 94 tests e2e de la landing) · lot 4 fait le 05/12 (le mini-lecteur, §14.4 : au-dessus de la barre des onglets, d'une page de compte et d'un article, au bas de l'écran d'un autre épisode, toasts au-dessus, croix ; D47 la vignette effacée aux tailles d'accessibilité, D48 lu en trois éléments, D49 le toast de l'écran de l'épisode chargé ; recetté au 17 Pro, au SE et au Pixel 8, à 200 %) · lot 3 fait le 05/12 (l'écran du podcast, « le plateau jaune », §14.3 : jauge au Popy, vitesses, 15 et 30, chapitres, description, partage, reprise, liens `/podcasts/<slug>` des articles ; D45 la page tirée vers le bas et les toasts de la racine, D46 la dernière ligne gardée à 200 % sous iOS ; recetté au 17 Pro, au SE et au Pixel 8, à 200 %) · lot 2 fait le 05/12 (la route et la carte du fil, §14.2 : « Écouter », la reprise, la pochette recadrée en 16:9, D43 et D44) · lot 1 fait le 03/12 (le module audio et son moteur, §14.1), **dessin du lecteur choisi par Clément** le même jour, « le plateau jaune » (D38), miniature 16:9 partout (D39) · planifié le 03/12 sur `feat/ux-37-podcasts` (§13) ; D25 à D27 rendues par Clément en QCM, l'option recommandée chaque fois : les quatre défauts d'`expo-audio` 57 corrigés dans le dépôt par un correctif repris de la 58 (D25), la carte à deux zones de tap (D26), trois icônes téléchargées de Phosphor (D27) ; D28 à D36 prises sur ce qui a été mesuré · **ajouté, spécifié et arbitré le 02/12**, vingt-quatre décisions, dont trois rendues par Clément en QCM, chaque fois l'option recommandée : un lecteur complet, mini-lecteur au-dessus des onglets, lecture en arrière-plan, écran verrouillé, reprise (D1) ; les émissions gardent YouTube (D2) ; les écrans au design system v2 (D3) · `expo-audio` 57, sans autorisation de micro (D14) ; la pochette carrée, recadrée en 16:9, quand la miniature manque (D9, D39) · mesuré : 23 podcasts, 11 sans miniature, tous avec leur fichier, servi par plages · les écoutes dans l'app ne comptent ni chez Spotify ni chez Apple (§9) · cinq lots · [spec](./UX-37-PODCASTS-DANS-L-APP.md) |
| 29 | **La dette de recette sur appareil** | Qualité | M | rien | 🟡 **spécifié et préparé le 27/10**, **PR #106 fusionnée le 27/10** : 54 points rassemblés, dédoublonnés et rangés en sept passes, les fiches des stores, les notes de version, la 2.0.0, une répétition de la build de release au simulateur et à l'émulateur, sans défaut propre à la release · quatre décisions rendues par Clément en QCM : la 2.0.0 (D1), la sortie attend le 5b du 17 (D2), la mise en ligne d'un coup (D3), un âge minimum de 15 ans (D23) · les deux suivis de code faits le même jour : VoiceOver en français sur iOS (D18) et les textes légaux justes, l'âge compris (D14) · **l'étape 1 de la sortie faite le 28/10** : les mises en service · **reste**, à la sortie : la recette sur deux vrais téléphones · **attend aussi la refonte visuelle**, chantiers 30 à 34, décidé le 28/10 (D25) · **la refonte livrée le 01/12** (PR #124) · **la répétition refaite le 01/12** (étape 4), sur `chore/ux-29-repetition-release` : la release iOS et Android, installée par-dessus une build de développement et à neuf, jusqu'à la page publique, sans défaut bloquant ; l'aide du pseudo à l'inscription corrigée (les points), le script de release locale sur un Java 17 · **le correctif du rechargement (PR #130) et Gasoek One (PR #131) faits le 01/12, la répétition refaite sur l'ensemble des PR #127 à #131** · **reste** la build de production (étape 5), lancée par l'agent sur le feu vert de Clément · [spec](./UX-29-RECETTE-DE-SORTIE.md) · **ouvert le 16/09** · rassemble tout ce qui n'a pu être vérifié qu'au calcul ou au simulateur, chantiers 1, 2, 3, 11 et 16 · ne dépend de rien et peut se glisser entre deux chantiers · **devient la recette de sortie**, décidé le 17/09 : la liste vidée, puis tous les chantiers parcourus sur iPhone et Android, en build de production, juste avant la soumission · **le chantier 13 y verse sa part le 17/09** : la fluidité du fil avec des boîtes de tailles différentes, le partage d'un bento d'édition dans deux messageries, et surtout « CRÉATEUR DE CONTENU » qui, **au calcul, déborde dans le fil sur iPhone SE** sans qu'aucun écran ne l'ait confirmé · **le chantier 17 y verse sa part le 23/09** : la réception sur un vrai iPhone et un vrai Android en build de production, donc l'environnement de production d'APNs ; l'écran verrouillé ; « Ouvrir les réglages » sur iOS ; une désinstallation réelle et son `DeviceNotRegistered` · **le chantier 18 y verse sa part le 26/09** : « Bento publié » reçu et tapé sur un vrai téléphone · **le chantier 8 y verse sa part le 23/10** : le rappel reçu à 18 h sur un vrai téléphone, écran verrouillé et après un redémarrage ; les visites depuis Safari, Instagram et TikTok en production, et les aperçus de lien qui ne comptent rien · **les chantiers 28, 22, 12, 23, 24, 25 et 27 y versent leur part le 27/10**, à la livraison du 27 : les vrais mails de Resend, l'âge dans App Store Connect et les fiches de confidentialité des deux stores, chaque parcours neuf sur deux vrais téléphones, la voix de VoiceOver et de TalkBack, Instagram et TikTok ouverts pour de vrai |
| 35 | Réclamer un profil invité, et le tampon d'invité | Acquisition | L | 14, 28 | ✅ **livré** · **fait et recetté le 01/12**, six lots · **en service le 02/12, l'app comprise depuis la 2.0.0 du 06/12** : PR #150 fusionnée (`03c23d3`), back-office et landing redéployés, migration appliquée en production et contrôlée (sept verdicts à `true`) · DoD 13 sur 13 · la base (85 contrôles, treize défauts introduits tous attrapés, batterie existante inchangée) ; le back-office (codes, tampon, filtre) et la landing (tampon, bulle, image de partage, confidentialité), recettés dans le navigateur ; l'app, tampon validé par Clément (D21) et posé partout, écran « Code d'invité », réclamation et fusion, recettée aux trois appareils, les neuf cas de la recette, 130 et 200 %, VoiceOver et TalkBack, deux défauts corrigés au lot 6 · **l'app depuis la 2.0.0** : ses builds de sortie (iOS 21, Android 19) embarquent le 35, la mise à jour à distance n'a plus d'objet · **le drapeau du back-office** qui laisse partir les codes en service le 07/12 (PR #168, §9.7 de la spec) · **spécifié et arbitré le 01/12**, D1 à D8 en QCM, D9 à D27 par la spécification · **hors de la sortie unique** (D26, confirmée par Clément) · aucun profil invité en production au 01/12 · [spec](./UX-35-RECLAMER-UN-PROFIL-INVITE.md) |
| 41 | Compiler l'app iOS avec Xcode 27 | Conformité | S à M | rien | ⬜ **ajouté le 05/12**, sur l'avertissement ITMS-90725 d'Apple reçu avec la build iOS 20 : à partir d'avril 2027, plus d'envoi iOS sans le SDK d'iOS 27 · après la sortie, ou avant elle si elle glisse en mars 2027 · deux voies à trancher à la planification : le SDK 58 d'Expo, ou Xcode 27 avec les scènes d'UIKit |
| 50 | Récupérer un compte perdu avec un code de l'équipe | Rétention | M | 28, 35 | 🟡 **demandé, arbitré, développé et recetté le 13/12, en service le même jour** (PR #180) : « Code » au back-office pour un membre sans adresse (89 sur 101), même écran que les invités dans l'app, l'ancien profil l'emporte sur un profil refait · migration `20261213200000` jouée et contrôlée, back-office en ligne ; la 2.0.0 des stores accepte ces codes · **restent les textes de l'app**, qui partent avec la 2.5 · numéros 42 à 49 : [la collection de la 2.5](./ROADMAP-2-5-COLLECTION.md) · [spec](./UX-50-RECUPERER-UN-COMPTE.md) |
| 51 | Mon Bento Pop en version web, ordinateur et téléphone | Acquisition | L | 28 | 🟡 **en ligne le 15/12** sur <https://app.bento-pop.com>, planifié et arbitré le 14/12 · adresse `app.bento-pop.com`, toute l'app, adresse mail demandée pour publier · lots 1 (entrer et publier), 2 (mise en page d'ordinateur), 3 (les écrans d'ordinateur), 4 (clavier et lecteur d'écran), 5 (le site et l'hébergement) et 6 (recette d'ensemble, iPhone et Android identiques au pixel) faits les 14 et 15/12 · PR #197 fusionnée le 15/12, migration jouée · publication d'un nouveau venu réussie par Clément sur son iPhone, un défaut de feuille invisible corrigé (PR #209) · annoncée sur le site le même jour, dans le menu, sur l'accueil et sur les pages des bentos (PR #204) · restent un vrai Android, le Safari d'un vrai Mac et les décisions à relire · [spec](./UX-51-VERSION-WEB.md) |
| 52 | Mon Bento Pop sur tablette, iPad et Android | Acquisition | L | 51, build native | ⬜ **ajouté le 14/12**, demandé par Clément · iPad non pris en charge (`supportsTablet: false`), tablette Android en colonne de téléphone · reprend la mise en page grand écran du 51 · passe par une sortie store ; l'iPad, une fois publié, ne se retire plus |
| 53 | En savoir plus sur une case | Découverte | M | 6, 7 | ✅ **livré le 15/12** · arbitré, codé et recetté le 15/12, PR #198 fusionnée le 15/12, migration jouée · toucher une case ouvre une feuille : l'image en grand, deux phrases écrites par l'équipe, le pourquoi, qui d'autre l'a choisie · 381 textes en production le 15/12, les nouvelles fiches par une passe à la main · crédit photo lu dans la fiche, plus sur les cases (PR #202) · sur la version web et, par mise à jour à distance, dans la 2.0.0 · [spec](./UX-53-SAVOIR-PLUS-CASE.md) |
| 54 | Voir qui a aimé son bento | Engagement | M | 22 | 🟡 **arbitré, codé, recetté et fusionné le 15/12** (PR #199), éteint · revient sur D5 du 22 et D7 du 24 · politique de confidentialité en ligne le 15/12 (PR #200), avant l'app · **restent, dans l'ordre** : la migration `20261215200000`, l'app 2.5, puis l'interrupteur, jamais avant la 2.5 · [spec](./UX-54-QUI-A-AIME.md) |
| 55 | Le thème sombre, app et version web | Confort | M | 30, 51, build native | 🟡 **ajouté, arbitré, codé et recetté le 15/12**, sur `feat/ux-55-theme-sombre`, pas fusionné · part avec la 2.5 (D1) ; l'app suit le téléphone au départ (D2) ; les écrans jaunes et les cartes colorées gardent leurs couleurs (D3) ; réglage « Apparence » en trois lignes (D4) · le clair ne bouge pas d'un pixel hors des Réglages · la version web le montrera dès sa mise en ligne, les stores avec la build de la 2.5 · **restent** : la fusion, puis deux vrais téléphones · [spec](./UX-55-THEME-SOMBRE.md) |

**Arbitré le 15 septembre 2026 : la roadmap produit passe devant les
chantiers 8 à 12.** Elle suit l'ordre donné par l'équipe, le 13 y prenant la
place du bento hebdomadaire, après les 15 et 16 dont il dépend. Les chantiers
8 à 12 s'y rangent ainsi :

- **le 8** est réparti dans les 17, 18 et 22. Il ne garde que le compteur de
  vues et la relance des bentos complets jamais publiés, placé après le 18
  parce que la relance passe par les notifications ;
- **le 9** est planifié avec le 16, qui touche les mêmes écrans ;
- **le 10** est fondu dans le 21 ;
- **le 11**, effort S sans dépendance, se glisse entre deux chantiers ;
- **le 12** passe après le 22, dont il reprend la modération.

Deux autres arbitrages du même jour : **le chantier 28, compte récupérable**,
est ajouté avant le 22, et **les réglages de confidentialité partent chacun
avec leur fonctionnalité** plutôt qu'en un chantier à part.

**Ajouté le 28 octobre 2026 : la refonte visuelle passe avant la sortie.** Les
chantiers 30 à 34 en viennent (cf. « La refonte visuelle du 28 octobre ») : le
30 pose le système, les 31 à 34 refont les écrans. Ils se rangent après le 27
et avant le 29, dont la recette de sortie parcourra les écrans refaits.

**Ajoutés le 2 décembre 2026 : les évolutions de la 2.0.0.** Les chantiers
36 à 40 en viennent (cf. « Les évolutions du 2 décembre ») et se rangent
après le 34 et avant le 29 : le 39, court, d'abord ; le 40, qui ne touche
que l'app, la base mobile et le back-office ; le 36, qui pose les contenus
du site dans La table ; le 38, qui en reprend le modèle ; le 37 enfin, le
plus gros, qui ajoute un module natif. Son lot 1 peut se faire plus tôt,
pour que les builds de développement du banc portent `expo-audio`.

**Ajouté le 5 décembre 2026 : le passage à Xcode 27.** Le chantier 41 vient
d'un avertissement d'Apple et se range en dernier, après la sortie : il ne
retient pas la 2.0.0 tant qu'elle part avant avril 2027. Si elle glisse
jusque-là, il passe avant la build de production, étape 5 du 29.

**Ajoutés le 14 décembre 2026 au soir : deux retours du Discord.** Les
chantiers 53 et 54 passent **dans la 2.5**, avant ses builds : Clément voit
dans le 53 « un vrai point de la 2.5 », et dans le 54 une amélioration plus
mineure mais essentielle. Ils se préparent en parallèle du 51. Rien de natif
a priori : si l'un d'eux prend du retard, il peut suivre par une mise à jour
à distance, sans retenir la sortie.

**Ajoutés le 14 décembre 2026 : le web et la tablette.** Les chantiers 51 et
52 se rangent en dernier, après la 2.5, rang à confirmer par Clément. Le 51
d'abord : il se met en ligne sans les stores, et la mise en page grand écran
qu'il demande pour l'ordinateur sert ensuite à la tablette. Le 41 garde sa
date, avril 2027 : s'il n'est pas fait quand le 52 part en build, il passe
devant.

---

## La roadmap produit du 15 septembre

Donnée par l'équipe le 15 septembre 2026. Chaque sujet sera repris un par un,
avec sa planification, quand on y arrivera. Cette section dit où chacun est
rangé, ce que le code et la production en disent déjà, et ce que la liste
suppose sans le dire. Mesures du 15 septembre, en lecture seule.

| Sujet donné par l'équipe | Chantier | Recoupe |
|---|---|---|
| Nouvelles catégories (jeux vidéo, livres, plats, activités), et leur création depuis l'administration | 15, devenu types et cases | |
| Plusieurs bentos par compte : le principal et des hebdomadaires | 16 | 13 |
| Bento hebdomadaire configuré depuis l'administration | 13, recadré | |
| Notifications push : un bento à compléter, un bento prêt à être publié | 17 | 8 |
| Publication automatique après validation des éléments | 18 | 8 |
| Émissions et podcasts Bento Pop dans le fil, via l'API de la landing | 19 | |
| Recherche « match » par bento | 20 | 6 |
| Vue profil avec les différents bentos de l'utilisateur | 21 | 10 |
| Likes et commentaires, signalement et modération, mails Resend | 22 | 8, 12 |
| Suivre un créateur | 23 | |
| Zone de notifications dans l'app | 24 | 8 |
| Associer Instagram, associer TikTok | 25 | |
| Paramètres de confidentialité | 26 | |
| Système de succès | 27 | |

**Ce que la production dit déjà.**

- **27 bentos publiés, tous complets**, dont 3 coups de cœur.
- **277 items validés, dont 130 proposés par des utilisateurs**, soit 47 %.
  72 n'ont pas d'image, 26 %.
- **137 items distincts posés, dont 120 dans un seul bento.** Sur 351 paires
  de bentos, 31 partagent au moins un item, 3 en partagent deux, aucune plus
  de trois.
- **Les catégories sont déjà des données** (`bento_categories`, six lignes),
  mais le code ne sait dessiner que ces six-là, cf. chantier 15.

**Quatre fondations que la liste suppose sans les nommer.** Aucune n'existe.
Chacune coûte moins cher posée une fois que redécouverte à chaque chantier.

1. **Un compte qu'on ne perd pas.** Tous les comptes sont anonymes
   (`session.ts:68`), leur session vit dans le stockage de l'app
   (`supabase/client.ts:29`) : une réinstallation suffit à perdre le sien, et
   l'app n'offre aucun moyen de le retrouver sur un autre téléphone. La conversion en
   compte permanent est prévue en commentaire (`supabase/config.toml:33`),
   jamais faite. Aujourd'hui, perdre son compte coûte un bento ; demain, des
   abonnés, des likes, des commentaires, des succès et plusieurs bentos. Un lien
   Instagram ou TikTok n'y répond pas : s'il servait à se reconnecter, la règle
   4.8 d'Apple exigerait d'offrir aussi une connexion équivalente à Sign in
   with Apple. **Non demandé par l'équipe, ajouté le 15 septembre : chantier
   28, placé avant le 22.**
2. **Une modération côté serveur.** Aujourd'hui le blocage est une liste de
   pseudos **stockée sur le téléphone** (`src/state/blocked.ts`), qu'aucun
   serveur ne connaît et qu'un changement de pseudo contourne. Un signalement
   ne transmet qu'un pseudo, sans motif ni bento (`u/[pseudo].tsx:687`). Le
   filtre de texte ne couvre que les pseudos, par motifs non ancrés :
   `p[uv]t[ae]` refuse « réputation » et « dispute », tolérable pour un pseudo,
   pas pour un commentaire. Aucune alerte ne prévient l'équipe. Or des
   commentaires publics exigent, chez Apple (1.2), un filtrage avant
   publication, un signalement suivi d'une réponse rapide, le blocage des
   utilisateurs et un contact publié ; chez Google, le signalement des
   contenus **et des utilisateurs** dans l'app. Et le questionnaire de
   classification d'âge d'Apple, exigé pour les soumissions depuis septembre
   2026, interroge désormais sur les fonctions sociales.
   [`STORE-COMPLIANCE.md`](./STORE-COMPLIANCE.md) date du 11 mai et ne décrit
   plus l'app.
3. **Un envoi et un ordonnanceur côté serveur.** Le projet mobile n'a ni tâche
   planifiée (« le projet n'a pas d'ordonnanceur »,
   `20260913000000_admin_users.sql:145`), ni Edge Function dans le dépôt, ni
   webhook, ni Realtime. `pg_net` n'apparaît que dans la migration de
   revalidation, ~~toujours pas appliquée~~ appliquée en fait, mesuré le 17
   septembre, cf. [ménage en attente](#ménage-en-attente). Or une sortie datée (13), un push (17,
   18), un mail (22), une purge (24) et un succès attribué (27) doivent tous
   agir sans qu'un client ouvre l'app. Le lieu se choisit une fois : Supabase,
   dont le plan gratuit comprend les Edge Functions et a priori `pg_cron`, ou
   le serveur Coolify qui héberge déjà le back-office et sa clé de service.
   **Posée par le chantier 17, le 23 septembre 2026** : les deux. `pg_cron`
   appelle toutes les 5 minutes le back-office, qui détient la clé de service
   et envoie ; un déclencheur l'appelle au moment d'un événement. Le même
   battement peut servir les 18, 22, 24 et 27.
4. **Une build native.** `expo-notifications` impose une nouvelle build, pas
   une mise à jour à distance, plus une clé APNs et un compte de service FCM.
   Une adresse hors de `/u/` aussi : les liens universels ne déclarent que ce
   chemin (`app.json`, `apple-app-site-association`). Le chantier 28 en
   demandera probablement une aussi, selon la connexion retenue : avec l'email,
   retenu le 26 octobre, il n'en demande pas. Regrouper ces
   changements dans une même version évite une revue par chantier. **C'est ce
   qui est décidé le 17 septembre 2026, pour toute la roadmap** : une seule
   sortie, quand tous les chantiers sont terminés et recettés.

**Quatre failles relevées en chemin**, sans rapport avec la liste, corrigées
et fermées en production le même jour, cf.
[ménage en attente](#ménage-en-attente).

---

## La refonte visuelle du 28 octobre

Dessinée le 28 octobre 2026 dans Claude Design, à partir de la galerie des 104
écrans de la 2.0 (captures du lot 5b du 17), et remise le soir même en dossier
pour le développement, versé dans `docs/design-v2/` (cf. son `LISEZMOI.md`).
**Aucune fonctionnalité ne change** : l'apparence, la mise en page et cinq
placements. Elle devient les chantiers 30 à 34, avant la sortie.

**Ce que le dossier apporte.**

- Un design system : `tokens.json` (105 couleurs en clair et en sombre, 22
  styles de texte, des espaces sur une base de 4, des rayons, des ombres
  franches, des tailles), les polices (Fredoka, Fredoka SemiCondensed Bold
  pour les titres de cases, Extenda pour les moments de marque, la police du
  système pour le texte), 72 icônes Phosphor, les Popys et la marque, 63
  composants avec leurs règles, leur aperçu, leurs props et leur code web de
  référence.
- 75 écrans redessinés, en PNG @2x et en arbres de composants (`ecrans.json`),
  qui couvrent les 104 captures de la 2.0 (`correspondance.md`).
- En ligne, le design system
  (https://claude.ai/artifact/BtG2GdL2fUZdBNuWy3611A) et le canevas des écrans
  (https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt), qui fait foi s'il
  évolue après l'export.

**Les cinq placements qui changent.**

- La barre d'onglets : La table, Trouver, Compose au centre dans une pastille
  jaune, Notifs, Profil avec la Popy de la personne. Aujourd'hui : Compose, La
  table, Trouver, Notifs, Profil.
- Les toasts : en bas, 8 pt au-dessus de la barre d'onglets, 4 s, 6 s avec une
  action. Aujourd'hui : en haut, 3 s.
- Les demandes d'abonnement : « Accepter » et « Refuser » sur la ligne.
  Aujourd'hui : sous la ligne.
- Le bandeau de mise à jour : à sa place en haut de l'écran. Aujourd'hui :
  posé sur l'en-tête.
- Les cases du bento : une couleur, une icône et une puce par catégorie.
  Aujourd'hui : une teinte tirée de l'item et une puce texte.

**Arbitré avec Clément le 28 octobre, en QCM, chaque fois l'option
recommandée.**

- **D1 · Avant la 2.0.0.** La sortie unique attend la refonte : une seule
  recette sur deux vrais téléphones, celle du 29, et des captures de stores
  déjà neuves.
- **D2 · Un socle et quatre chantiers.** Le 30 pose le système ; les 31 à 34
  refont les écrans par familles de parcours, chacun planifié, recetté et
  fusionné à part.
- **D3 · Le sombre après la sortie.** Les valeurs sombres entrent avec les
  tokens, l'app reste en clair (`userInterfaceStyle` à `light`) ; les écrans
  sombres restent à décliner et relire dans Claude Design. Repris le 15 décembre
  2026 par le [chantier 55](#55-le-thème-sombre).
- **D4 · Les fichiers dans le dépôt.** Les tokens, les polices, les icônes et
  les Popys dans l'app ; les 75 écrans de référence et le code web des
  composants dans `docs/design-v2/`.

**Ce que le code dit déjà**, relevé le 28 octobre en lecture seule sur
`feat/ux-17-lot-5b`.

- Aucun thème : 678 styles écrits en ligne, 7 `StyleSheet.create`, 358
  couleurs hexadécimales pour 12 valeurs distinctes. Les tokens de
  `packages/brand` ne servent qu'au web : l'app n'en importe que le logo et
  les Popys. NativeWind est installé, jamais employé.
- Les polices : Bungee (71 emplois : boutons, onglets, toasts, tampons),
  Extenda (30 : titres, pseudos, titres de cases), Fredoka (9) ; le texte
  courant est déjà dans la police du système. La refonte retire Bungee, met
  Fredoka sur les boutons et les onglets, Fredoka SemiCondensed sur les titres
  de cases, et garde Extenda pour les moments de marque.
- Aucune bibliothèque d'icônes : six icônes dessinées à la main
  (`TabIcons.tsx`), quelques SVG en ligne et des caractères Unicode (‹, ✕, ›,
  ↗, ✓, ★). `react-native-svg` est déjà là : Phosphor
  (`phosphor-react-native`, MIT) n'ajoute aucune build native.
- Les composants : un bouton (`StampButton`, 15 fichiers), un fond jaune
  (`YellowBg`, 20), un toast (14), la grille du bento (9) ; ni avatar, ni
  champ (13 `TextInput` nus), ni ligne de liste, ni boîte de dialogue (19
  `Alert.alert`). La page d'un compte (`u/[pseudo].tsx`, 1 532 lignes) et le
  composer (1 000 lignes) portent leurs propres composants.
- 24 écrans dans 28 fichiers de `app/` ; publier et partager vivent dans le
  composer et la page d'un compte, la mise à jour et la maintenance dans
  `AppBlocker`.
- Les tests : 79 fichiers `node:test`, aucun instantané. Deux tests de règles
  lisent chaque `.tsx` (`accessibilite.test.ts`, `font-scaling.test.ts`) ;
  d'autres figent des nombres : la barre de 84 pt, les métriques de Bungee et
  d'Extenda, `feed/ribbon.test.ts` et ses `#fbbf24` et `#0a0a0a`.
- Aucune gestion du mouvement réduit ; la taille de texte plafonnée par
  `font-scaling.ts` à 140 % pour le contenu et 120 % pour les contrôles, les
  titres et les cases.

**Ce que la refonte ne touche pas.** La landing, le back-office et le quiz :
`packages/brand` garde les tokens qu'ils emploient. Les palettes des cases
(`packages/supabase-mobile/src/bento.ts`) sont partagées avec la landing, dont
la page d'un bento garde son apparence tant que le 32 n'en décide pas
autrement.

---

## Les évolutions du 2 décembre

Demandées par Clément le 2 décembre 2026, à intégrer « directement à la V2 »,
donc à la 2.0.0, et spécifiées le même jour, sur sa consigne « Go pour faire
une roadmap et spécifier tout ça ». Huit questions posées en QCM, en deux
séries : sept rendues sur l'option recommandée, la huitième autrement, le
vote depuis l'app réservé aux comptes gardés (D1 du 38).

| Demande de Clément | Chantier | Effort | Ce qui existe déjà |
|---|---|---|---|
| Les articles du blog cliquables dans La table, ouverts dans l'app | 36 | L | le blog et son format fermé ([BLOG.md](./BLOG.md)) ; la mécanique des épisodes du 19 |
| La miniature des podcasts, et les podcasts écoutés dans l'app | 37 | L | l'audio hébergé par le site depuis le 24 septembre, servi par plages |
| Le sondage de la semaine en bandeau fermable, vote modifiable | 38 | M | le Thermomètre du site et son article de résultats ; la vérification du jeton de l'app par la landing (newsletter) |
| « Amixem et 2 autres en commun » dans les mêmes goûts | 39 | S | tous les items communs, rendus par `bento_matches` |
| Les push des abonnements, des j'aime et des commentaires | 40 | L | l'envoi du 17, les événements du 24 |

**Ce que cela change à la sortie.** La sortie store unique les attend (D26 du
29) : la build de production 2.0.0, étape 5 du 29, partira de `main` une fois
les cinq faits, recettés et fusionnés, puis la répétition refaite. Elle
embarquera du même coup le 35, fusionné le 2 décembre : la mise à jour à
distance prévue pour lui après la sortie (D26 du 35) n'a plus d'objet, seul
reste à passer le drapeau du back-office une fois la 2.0.0 en ligne. La
recette de sortie gagne leurs parts, et la Play Console une déclaration, le
service de premier plan de la lecture en arrière-plan (D21 du 37).

**Ce qui part avant la sortie**, comme pour les chantiers précédents : les
routes de la landing (36, 37, 38) au redéploiement qui suit leur fusion, la
migration de la base du site (38) et celle de la base mobile (40), chacune
compatible avec la 1.1 et la 0.1.0, le back-office redéployé (37 pour une
aide, 40 pour l'envoi). Rien ne se voit dans les versions publiées.
Le 40 est parti le 2 décembre.

**Trois choses signalées à l'équipe.** Une écoute dans l'app ne compte ni
chez Spotify ni chez Apple, et rien ne la compte encore (§9 du 37). Le vote
du site reste anonyme et non modifiable (§9 du 38). Un compte qui n'a jamais
proposé d'item n'a jamais été invité à autoriser les notifications, d'où la
carte de Notifs (D14 du 40).

---

## 1. Page web `/u/[pseudo]` + OG image

> **Spécification détaillée : [`UX-01-PAGE-BENTO-PUBLIQUE.md`](./UX-01-PAGE-BENTO-PUBLIQUE.md)** (architecture, UX, SEO, perf, plan de dev en 9 lots, stratégie de test).
>
> **Livré.** PR #45 et #46, fusionnées et déployées. Validateur de production `apps/landing/scripts/verify-prod.sh` : 25 contrôles au vert. Restent la checklist QA sur devices réels (§11.4 de la spec) et l'application de la migration de revalidation côté Supabase mobile.

**Constat.** `shareBento()` partage `https://bento-pop.com/u/<pseudo>` (`apps/mobile/src/lib/share.ts:19`). Cette route **n'existe pas** sur la landing : `apps/landing/src/app/` ne contient que `emissions`, `podcasts` et les pages légales. Les universal links sont bien servis (`apps/landing/src/app/.well-known/apple-app-site-association/route.ts` et `assetlinks.json/route.ts`), donc l'app s'ouvre si elle est installée, mais :

- toute personne sans l'app tombe sur `not-found.tsx` ;
- aucune `opengraph-image`, donc aucun aperçu quand le lien est collé dans Discord, iMessage ou Twitter.

Chaque partage réussi est aujourd'hui une acquisition perdue.

**Proposition.**

- `apps/landing/src/app/u/[pseudo]/page.tsx` en SSR, lecture via le client Supabase **mobile** (`apps/admin/src/lib/supabase/mobile.ts` montre le pattern des deux projets distincts). La RLS autorise déjà la lecture publique des bentos publiés.
- `generateMetadata` avec titre, description et image.
- `apps/landing/src/app/u/[pseudo]/opengraph-image.tsx` : rendu 1200×630 de la grille bento.
- Deux CTA store plus un lien « Compose le tien ».
- Page 404 propre si le pseudo n'existe pas ou si le bento n'est pas publié.

**Bonus même chantier.** `ShareImage.tsx` ne porte que le pseudo. Ajouter `bento-pop.com/u/<pseudo>` en bas de l'image PNG pour fermer la boucle même quand elle circule en capture d'écran.

**Attention.** Voir la note mémoire sur l'egress Supabase : les images du catalogue doivent passer par `next/image` sur la landing, le CDN ignore `cacheControl`.

**Fait quand** : un lien partagé depuis l'app, ouvert sur un device sans l'app, affiche le bento complet et un aperçu riche dans les messageries.

---

## 2. « La table » : fil de bentos complets

> **Spécification détaillée : [`UX-02-FIL-LA-TABLE.md`](./UX-02-FIL-LA-TABLE.md)** (coût des images mesuré, design du post, plan de dev en 6 lots, stratégie de test).

**Constat.** `featured.tsx` n'affiche que les bentos cochés `is_featured` côté BO, sous forme de mini-cartes à dégradés sur lesquelles il faut taper pour voir quoi que ce soit. Relevé en production le 11 septembre 2026 : **3 featured sur 26 bentos publiés**, pour 69 comptes, le plus récent datant du 10 août. L'onglet montre 12 % du contenu, et sa fraîcheur dépend d'un geste manuel mensuel pour un rythme de publication d'un bento tous les deux jours.

**Proposition.** L'onglet devient un **fil social de bentos complets**, renommé « La table ». Un post = l'étiquette d'identité (Popy, pseudo, date relative) plus la boîte bento entière, à l'échelle, tapable vers `/u/[pseudo]`. Pas de carte autour de la boîte : la grille est déjà un objet clos et bordé, l'emballer donnerait deux cadres concentriques.

Les featured restent distingués **à l'intérieur du fil**, à leur date de publication, par une étiquette « COUP DE CŒUR » et une bordure épaissie. Le carrousel de curation et `MiniBentoCard` disparaissent.

**Le point structurant : le coût des images.** Un fil de bentos complets charge 4,25 images par post à 165 Ko de moyenne, soit environ 18 Mo pour les 26 bentos, dont 76 % facturés en egress Supabase. Trois verrous mesurés : les objets Storage sortent en `cache-control: no-cache`, la transformation d'image serveur répond `FeatureNotEnabled`, et les visuels sont compressés trop faiblement (274 Ko pour du 960×540). **`expo-image` et son cache disque deviennent un préalable**, pas une optimisation : c'est le seul levier disponible. La migration de `Tile` est donc absorbée ici, ce qui allège le chantier 4.

**Deux défauts corrigés au passage.** `publishBento` réécrit `published_at` à chaque appel (`bento-actions.ts:66`), donc republier ferait remonter un vieux bento en tête d'un fil où chaque post occupe un écran (correctif avancé depuis le chantier 5). Et `loadFeaturedBentos` avale toute erreur en `return []`, ce qui affiche l'état vide quand Supabase est tombé.

**Fait quand** : l'onglet n'est jamais vide dès qu'un bento est publié, chaque bento est lisible sans taper, et le second passage sur le fil ne retélécharge aucune image.

**Où on en est.** Les cinq lots sont développés et le code est vert (lint, typecheck, 69 tests mobile, `expo export` iOS et Android). La recette a tourné sur simulateur iOS **et sur émulateur Android**, avec les données de production : pagination sur les 26 bentos en 4 pages, cache disque à 106 fichiers pour 17 Mo sur iOS et 107 pour 18 Mo sur Android, capture de partage fonctionnelle sur les deux plateformes, état d'erreur atteint, coup de cœur vu en situation. La DoD compte 6 items remplis, 1 partiel et 1 ouvert (cf. §12 de la spec).

**Deux points restent ouverts.** Ce qui demande une écriture en base (publier, republier, bloquer), qui n'est pas faisable sans toucher à la production. Et **la fluidité, mesurée et non tenue** : 62 % de trames saccadées au défilement rapide sur émulateur Pixel 8, contre 1,3 % pour une application système sur le même appareil. Le chiffre vient d'un build de débogage, donc il exagère, mais l'écart avec le témoin est trop large pour être ignoré. Détail et piste écartée en §12.2 de la spec.

**Confirmé au passage** : le projet Supabase est sur le plan gratuit, 5 Go d'egress par mois, 0,01 consommé. Le fil est le premier écran à charger de vraies photos en volume, donc c'est le premier mois qui dira si le cache disque suffit.

---

## 3. Recherche d'item : suggestions, autofocus, haptique

> **Spécification détaillée : [`UX-03-RECHERCHE-ITEM.md`](./UX-03-RECHERCHE-ITEM.md)**
> (mesures de production, design, contrat de données, plan en 7 lots, DoD, décisions).
>
> **Livré, 7 lots.** Remplir une case passe de 4 taps à 2, soit 12 pour un
> bento complet au lieu de 24. L'écran d'ouverture passe de 78,3 % de crème
> vide à douze propositions du catalogue.
>
> Trois écarts avec le constat ci-dessous, tranchés par la mesure : le
> classement par popularité **n'a pas encore de signal** (au plus 3 items
> choisis 2 fois par catégorie, 0 pour « Chanson »), donc le bloc s'appelle
> « Au menu » et non « Populaires » ; l'`Alert` anti-doublon est
> **démontrablement redondante** avec les résultats déjà affichés (24 cas sur
> 24, toujours au rang 1), elle est supprimée ; et le double tap proposé est
> remplacé par un **tap unique avec annulation par toast**.
>
> Restent l'haptique et VoiceOver sur appareil réel, qu'aucun simulateur ne
> restitue (DoD §11.2).

**Constat** (tout dans `apps/mobile/app/search-modal.tsx`) :

- écran vide à l'ouverture, « Tape pour chercher », alors que six cases sont à remplir ;
- pas d'`autoFocus` ni de `returnKeyType="search"` sur le `TextInput` : un tap perdu, six fois ;
- deux taps pour valider (sélection de la tuile puis « Choisir X » en bas) ;
- le popup anti-doublon est une `Alert` native à trois boutons dont « Ajouter quand même » en `destructive` rouge, ce qui casse la DA et culpabilise une action légitime ;
- pas de `KeyboardAvoidingView` : sur petit écran le clavier peut recouvrir le CTA ;
- `TILE_WIDTH` est figé au chargement du module via `Dimensions.get('window')`.

Côté composer (`apps/mobile/app/(tabs)/compose.tsx`) :

- aucun feedback quand une case se remplit : la modale se ferme, la tuile est là. Pas d'`expo-haptics` dans les dépendances, `react-native-reanimated` est installé mais inutilisé sur cet écran ;
- le CTA principal est `disabled` quand `filled === 0` (`compose.tsx:181`) : un nouvel utilisateur arrive sur un gros bouton grisé.

**Proposition.**

- Suggestions par défaut à l'ouverture : items les plus choisis de la catégorie, via un `count` groupé par `item_id` sur `bento_items` (nouvelle fonction SQL ou vue matérialisée, mise en cache React Query).
- `autoFocus`, `returnKeyType="search"`, `KeyboardAvoidingView`.
- Second tap sur une tuile déjà sélectionnée = validation.
- Remplacer l'`Alert` anti-doublon par une ligne « On a peut-être déjà ça » injectée dans la liste des résultats, ou à défaut par une feuille custom aux couleurs Bento.
- `expo-haptics` sur la validation d'une case, animation Reanimated d'entrée de la tuile, barre de progression animée.
- CTA « Commence par ton film » quand le bento est vide, qui ouvre directement la modale.

**Fait quand** : remplir les six cases se fait sans écran vide, sans tap superflu, et chaque case validée produit une réponse tactile et visuelle.

---

## 14. Back-office : utilisateurs, suppression, bentos éditoriaux

> **Spécification détaillée : [`UX-14-BACK-OFFICE-UTILISATEURS.md`](./UX-14-BACK-OFFICE-UTILISATEURS.md)**
> (entonnoir mesuré, contrat de données, plan en 8 lots, DoD, 11 décisions).
>
> Trois choses que la mesure a apprises et qui commandent le chantier : un
> compte d'authentification **exige un email** (vérifié, 400), donc les
> profils éditoriaux se feront sans compte ; `last_sign_in_at` **ne dit rien**
> de la dernière visite (écart médian de 0,0 s avec la création, 0 cas sur
> 106) ; et **36 installations sur 106 n'ont jamais choisi de pseudo**, un
> tiers, que personne ne voyait.

**Constat.** Le BO admin (`apps/admin`) couvre aujourd'hui le catalogue
d'items, sa modération, les signalements, la configuration mobile et la mise
en avant des bentos publiés (`/bentos`, toggle `is_featured` et
`featured_order`). Il ne sait rien faire des **utilisateurs** eux-mêmes : ni
les lister, ni les supprimer, ni en créer.

Trois manques, de nature différente.

**1. Voir les utilisateurs, avec des statistiques d'usage.** Aucune vue ne
liste les comptes. Les statistiques demandées (dernière connexion, iOS ou
Android, version de l'app) **n'existent nulle part** : `public.users` porte
`pseudo`, `display_name`, `terms_accepted_at`, `created_at`, `updated_at`, et
rien d'autre. L'app lit bien sa propre version et `Platform.OS`, mais
seulement pour le garde-fou de mise à jour forcée
(`src/lib/app-config.ts:88`), et ne les envoie jamais. `auth.users`
(service-role) porte `last_sign_in_at`, mais avec l'anonymous sign-in la
session persiste : cette date vaut en pratique la date de création du compte,
pas une date de dernière visite. **Ce point demande donc une instrumentation
de l'app mobile, pas seulement un écran d'admin**, et les données
n'existeront que pour les comptes qui ouvriront une version postérieure.

**2. Supprimer des utilisateurs, avec un motif tracé.** Rien côté admin.
Côté app, `deleteOwnAccount` supprime la ligne `public.users` et laisse
**`auth.users` orpheline**, ce que la migration `20260511120000` assume
explicitement. Une suppression admin devrait au contraire passer par
`auth.admin.deleteUser`, dont la cascade
(`users.id references auth.users(id) on delete cascade`) nettoie tout. Le
motif de suppression demande une table de journal, et son contenu est un
arbitrage RGPD : conserver un motif et une date se défend, conserver le
pseudo beaucoup moins.

**3. Composer un bento depuis l'admin, pour un créateur.** Des créateurs ont
composé leur bento en vidéo ; il faut pouvoir le recréer dans l'app et le
mettre en avant. Le verrou est structurel :
`public.users.id references auth.users(id)`, donc **un profil ne peut pas
exister sans compte d'authentification**. Créer un tel compte est possible en
service-role, mais la forme qu'on lui donne décide si le créateur pourra un
jour le revendiquer.

**Fait quand** : l'équipe peut, sans toucher au SQL, lister et supprimer un
utilisateur avec traçabilité, et publier le bento d'un créateur invité qui
apparaît dans le fil comme les autres.

**Livré.** Trois migrations, un espace « Utilisateurs » dans le BO, et une
instrumentation de l'app. Ce que la mesure a appris en chemin : un compte
d'authentification exige un email, donc les profils éditoriaux se font sans
compte ; `last_sign_in_at` ne dit rien de la dernière visite ; et **36
installations sur 105 n'ont jamais choisi de pseudo**, un tiers que personne
ne voyait. Restent l'étiquette du fil et la télémétrie, qui partent avec la
prochaine version mobile.

---

## 4. `expo-image` sur le reste de l'app

> **Terminé sans chantier dédié.** Audit du 13 septembre 2026 : l'app ne
> charge d'image distante qu'à **deux endroits**, `components/bento/Tile.tsx`
> et `components/search/ItemTile.tsx`, tous deux sur `expo-image` avec
> `cachePolicy="memory-disk"`, `transition` et `recyclingKey`. Les chantiers 2
> et 3 les ont migrés, chacun pour ses propres besoins.
>
> Tous les `Image` de `react-native` qui subsistent (`AppBlocker`, `Splash`,
> `TopChip`, `ShareImage`, `FeedPostHeader`, `compose`, `profile`,
> `u/[pseudo]`, `onboarding/splash`) portent des **assets locaux** : le logo et
> les mascottes Popy. Ils sont dans le bundle, `expo-image` ne leur
> apporterait aucun cache et ajouterait une dépendance de rendu pour rien.
>
> Le piège du `prefetch` signalé ci-dessous a été traité en même temps :
> `share-image.ts` utilise bien `Image.prefetch` d'`expo-image`, avec la même
> `cachePolicy` que le composant, un appel par URL et un délai de 3 s.

**Constat d'origine.** Toutes les images distantes passent par `<Image>` de React Native : pas de cache disque, pas de placeholder, pas de fondu. Les mêmes visuels du catalogue sont retéléchargés à chaque scroll de À la une.

**Proposition.** Migrer vers `expo-image` : cache disque, `placeholder`, `transition`, `contentFit`. Gain visuel immédiat et réduction directe de l'egress Supabase Storage.

**Périmètre réduit.** `Tile.tsx` et `share-image.ts` sont migrés par le chantier 2, dont ils sont un préalable technique. Il reste `search-modal.tsx`, `search.tsx`, `profile.tsx` et `u/[pseudo].tsx`.

**Fichiers restants** : `search-modal.tsx`, `search.tsx`, `profile.tsx`, `u/[pseudo].tsx`. (`MiniBentoCard.tsx` est supprimé par le chantier 2.)

**Attention.** `share-image.ts` utilise `Image.prefetch` de React Native pour précharger avant `captureRef` (`apps/mobile/src/lib/share-image.ts:18`). À adapter à l'API `expo-image` et à retester sur device réel, la capture est sensible aux races de chargement.

**Fait quand** : plus aucun `Image` de `react-native` sur une URL distante, et le second affichage d'une même liste est instantané.

---

## 5. Modèle brouillon / publié + dépublication

**Constat.** `setBentoSlot` écrit en base immédiatement (`apps/mobile/src/lib/bento-actions.ts:44`), donc toute édition après publication est live tout de suite alors que l'utilisateur croit modifier un brouillon. En plus `publishBento` refait `published_at = now()` à chaque appel (`bento-actions.ts:66`), donc la date « bento publié le X » se réinitialise à chaque republication. Et il n'existe aucun moyen de dépublier son bento sans supprimer son compte.

**Proposition.** Deux options à trancher en planification :

- **A, assumer le live** : une fois publié, le bouton « Publier mon bento » devient « Voir mon bento public », et un bandeau discret indique « Tes modifications sont visibles tout de suite ». Ne pas toucher à `published_at` s'il est déjà posé. Faible coût.
- **B, vrai brouillon** : les modifications restent locales jusqu'au tap sur Publier. Coût plus élevé, réécriture du flux d'écriture des slots, mais modèle mental plus sain.

Dans les deux cas : ajouter « Dépublier mon bento » dans le profil. Le correctif de `publishBento` (ne pas écraser un `published_at` existant) est **avancé au chantier 2**, dont il conditionne le tri du flux.

**Fait quand** : l'utilisateur sait à tout instant si ce qu'il voit est public, et peut se retirer sans supprimer son compte.

---

## 6. Onglet « Trouver » : recherche par item

**Spécification** : [`UX-06-TROUVER.md`](./UX-06-TROUVER.md), écrite le 13 septembre 2026 à partir de mesures sur la production.

**Constat.** `search.tsx` ne cherche que par préfixe de pseudo (`apps/mobile/app/(tabs)/search.tsx:47`). On ne connaît pas les pseudos des autres, c'est le paradoxe de l'annuaire. Pire : la requête ne filtre pas les users sans bento publié, donc on peut taper « Voir » et arriver sur « Bento introuvable » (`u/[pseudo].tsx:348`).

**Ce que la mesure a changé au cadrage.** Trois chiffres, et ils déplacent le chantier.

- **46 des 72 comptes, soit 64 %, mènent à « Bento introuvable ».** Le cul-de-sac n'est pas un cas limite, c'est la majorité des résultats. Même classe de défaut que le bouton mort du chantier 5, à une échelle vingt fois supérieure.
- **126 des 137 items posés ne sont que dans un seul bento.** La recherche par item n'est donc pas un outil d'affinité à ce volume, mais un moyen d'atteindre une personne qu'on ne saurait pas nommer. Un résultat unique est une réussite, et l'écran ne doit pas être dessiné pour en afficher douze.
- **51 % du catalogue validé n'est dans aucun bento publié.** Autocompléter sur le catalogue enverrait une recherche sur deux dans le vide.

D'où la règle qui tient le chantier entier : **on ne propose que ce qui mène quelque part.** Elle couvre les trois points d'un coup, le filtre sur les bentos publiés, la recherche restreinte aux items réellement posés, et les suggestions limitées aux items partagés.

**Deux corrections qui n'étaient pas prévues.** Le préfixe rate `dark_hifus` quand on tape `hifus`, alors que 19 % des pseudos contiennent un `_` : passage en sous-chaîne. Et ni la sous-chaîne ni la similarité ne dominent l'autre, mesuré : union des deux, seuil de similarité relevé de 0,15 à 0,3.

**La question ouverte est tranchée.** La forme du résultat n'est ni le post plein format (614 pt, deux résultats ne tiennent pas à l'écran) ni `MiniBentoCard` (dessiné pour un carrousel, et muet sur la raison du résultat). C'est la ligne existante avec une ligne de plus, `Film · Inception`, qui tient dans la place déjà vide sous le pseudo : la hauteur ne bouge pas.

**L'audit des autres culs-de-sac est clos.** Les six navigations vers `/u/[pseudo]` ont été relues : `search.tsx:202` est la seule non protégée. Le fil ne sert que des bentos publiés, le composer et le profil ont été protégés au chantier 5.

**Livré le 13 septembre 2026.** Recette sur simulateur, sur les données de production. La démonstration tient en une requête : taper « bento » correspond à 20 pseudos, dont 19 sans bento publié, et l'écran en affiche **un**. Latence p50 de 48 ms sur 37 requêtes, pour un budget de 200. 212 tests verts.

Trois défauts trouvés en recette et corrigés dans la foulée : les titres longs occupaient une rangée entière de puces, et à la plus grande taille de police système le titre se rognait en « TROUV » pendant que le bloc de suggestions dépassait l'écran sans pouvoir défiler.

Deux défauts trouvés et **non** corrigés, parce qu'ils débordent du chantier, tous deux versés au chantier 11 : bloquer quelqu'un est une porte à sens unique, la page qui porte le bouton « Débloquer » n'étant plus atteignable une fois le blocage posé ; et 20 usages d'`Extenda` plus `TopChip` n'ont aucun plafond de grossissement, ce qui les casse à la plus grande taille système.

**Fait quand** : on peut trouver quelqu'un sans connaître son pseudo, et aucun résultat de recherche ne mène à un cul-de-sac. **Fait.**

---

## 7. Page bento public : scale et React Query

> **Spécification détaillée : [`UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md`](./UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md)** (géométrie mesurée sur trois écrans, contrat de données, plan en 4 lots, recette).
>
> **La mesure a élargi le constat.** Le recouvrement des CTA n'est pas propre à l'iPhone SE : il vaut 3 pt sur un 17 Pro, 18 sur un 17e et 134 sur un SE. Et `BentoGrid` ne met à l'échelle que les hauteurs, donc la boîte est écrasée de 8 % sur le téléphone le plus courant. L'effort passe de S à M.
>
> **Lots 1 et 2 livrés le 14 septembre 2026** (`0000f74`, `b36a489`). La boîte a la largeur du fil sur les trois iPhone et l'émulateur Android, ses proportions à 0,07 % près partout où elles ont été mesurées, la page distingue ses états, et un bento déjà vu se rouvre sans requête. La recette a trouvé deux attentes que la spec ignorait : les réessais cachés de `postgrest-js`, coupés sur cette page, et l'attente de l'authentification, levée par un client sans session.
>
> **Lot 3 livré le 15 septembre 2026** (`9907507`). La page, les cases et l'image de partage tiennent à la plus grande police sur les trois iPhone et l'émulateur, et aucun titre de case ne se coupe plus au milieu d'un mot, sur iOS comme sur Android : un premier mot trop large fait rétrécir son titre, mesuré sur les glyphes d'Extenda. La recette a trouvé ce que la spec ignorait : React Native ne plafonne pas la hauteur de ligne sur Android et y arrondit la police au pixel supérieur, iOS coupait aussi les titres, et les cases vides débordaient de leur pointillé.
>
> **Lot 4 livré le 15 septembre 2026, chantier clos.** Recette complète : les treize points sur les trois iPhone, quinze cas sur les émulateurs Android dont la tablette, la latence contre la production (p50 45 à 48 ms), et la publication recettée pour de vrai, avec un compte de recette en production passé par un proxy bridé, puis supprimé. Dix-neuf critères sur dix-neuf. Deux défauts trouvés, versés ci-dessous.
>
> **Fusionné le 15 septembre 2026** (PR #59, `bff9aed`), CI verte. Sur `main`, mais dans aucune build ni mise à jour à distance pour l'instant, cf. [les mises à jour à distance publiées](#les-mises-à-jour-à-distance-publiées).

**Constat.** `u/[pseudo].tsx:322` utilise `scale={0.94}` en dur alors que le composer calcule un scale dynamique (`compose.tsx:110`). Hauteur native de la grille : environ 512pt, soit 481pt à 0.94. Sur un iPhone SE, header profil et grille dépassent la hauteur disponible et les CTA sticky recouvrent la dernière rangée.

Par ailleurs l'écran n'utilise pas React Query : `useEffect` plus `useState` maison, donc pas de cache, pas de retry, rechargement complet à chaque visite. `loadPublicBentoByPseudo` fait deux requêtes séquentielles (`bento-actions.ts:135`).

**Proposition.** Reprendre le calcul de scale dynamique du composer, ou rendre la page scrollable. Passer le chargement en `useQuery`. Fusionner les deux requêtes en une jointure.

**Ce que le chantier 6 y ajoute.** La recherche envoie désormais bien plus de monde sur cette page, et par un chemin nouveau : on y arrive depuis un item, donc en s'attendant à voir une case précise. Deux conséquences à cadrer en planification. La page est le point d'arrivée de tout l'onglet « Trouver », donc son coût de chargement est devenu le coût perçu de la recherche. Et la case qui a motivé le clic mériterait peut-être d'être signalée à l'arrivée, ce qui n'était pas un sujet quand on n'y venait que par un pseudo.

**Tranché par la spécification.** Le coût de chargement est mesuré : p50 de 45 à 48 ms contre la production, et zéro requête au retour sur un bento déjà vu. La case d'où l'on vient ne sera **pas** signalée (§5.5 de la spec) : la ligne de résultat nomme déjà la case et le titre, et les six cases sont désormais visibles d'un coup. À rouvrir au chantier 8.

**Suivis ouverts par le chantier 7**, hors de son périmètre, détaillés en §12 de la spec :

- **Les réessais cachés de `postgrest-js` restent sur le fil, la recherche et l'inscription.** Trois réessais silencieux après 1, 2 puis 4 s sous chaque tentative de React Query : en panne réseau, le fil attendrait environ 24 s avant son erreur, calcul à confirmer par une mesure. `supabase-js` 2.105 ne permet pas de les couper globalement, donc un réglage et une recette par écran.
- **Le client principal attend l'authentification.** Session proche de l'expiration et authentification en panne : des boucles de 8 tentatives sur 25,5 s, enchaînées sans pause, pendant lesquelles toutes ses requêtes attendent, lectures comprises. Mesuré au lot 2 ; au démarrage, le profil a attendu 25,5 s. Le fil et la recherche pourraient lire par le client sans session après vérification de leur RLS, les écritures non.
- **Les sous-titres d'artistes sont en anglais** (« US · Person », « FR · Person · French rapper ») : données héritées d'anciens imports, à mesurer puis corriger à part. **Mesuré et arbitré le 17 septembre 2026** : 25 artistes, sur 19 des 27 bentos publiés, et des défauts voisins chez les créateurs, les chansons et les lieux. La règle et le correctif de 55 items sont au [§11 de la spécification du catalogue](./MON-BENTO-POP-CATALOG.md#11-sous-titres-septembre-2026). **Appliqué en production le 17 septembre 2026**, vérifié en base et sur la page de dark_hifus.
- **Une case Artiste s'affiche sans titre** : l'item « [unknown] », un artiste spécial de MusicBrainz, dont `cleanTitle` retire tout ce qui est entre crochets. Donnée à corriger, import à fermer à ces artistes.
- **En navigation à trois boutons, la barre d'onglets passe sous les boutons système** (Android) : sa hauteur est fixée à 84 dans `app/(tabs)/_layout.tsx`, et la marge basse de 48 dp de cette navigation écrase icônes et libellés. Le composer lit cette hauteur pour son budget vertical, à revérifier avec le correctif. Tâche séparée proposée.

**Fait quand** : la grille est entièrement visible sur iPhone SE, et revenir sur un bento déjà consulté est instantané. **Fait**, en défilant sur iPhone SE, où la rangée basse s'atteint en fin de page aux trois tailles de police ; le retour sur un bento déjà vu ne fait ni requête ni squelette.

---

## 15. Types d'éléments et cases : jeux vidéo, livres, plats, activités

> **Spécification détaillée : [`UX-15-NOUVELLES-CATEGORIES.md`](./UX-15-NOUVELLES-CATEGORIES.md)**, écrite, réécrite et validée le 15 septembre 2026. La recherche élargie aux Personnes est assumée, une case refuse en base un item d'un autre type, et les listes de départ seront grand public, au goût Bento Pop.
>
> **La relecture a déplacé le chantier.** Clément : « il faut qu'on décorrèle la typologie de case et l'intitulé. Créateur de contenu = Personne, Artiste musical = Personne, Mangaka = Personne… Lieu de voyage = Lieu, Lieu de vie = Lieu, Lieu de rêve = Lieu. » Le chantier ne rend plus des catégories pilotables : il sépare **le type** d'un élément, qui décide où l'on cherche, de **la case**, qui porte un intitulé, un tampon et un type.

**Demandé.** Quatre catégories d'éléments de plus : jeux vidéo, livres, plats, activités. Et une question de l'équipe : pourquoi pas les créer depuis l'administration ?

**Arbitré le 15 septembre.**

- **Neuf types au départ**, d'autres créables depuis le back-office : Film, Série, Chanson, Personne, Lieu, Jeu vidéo, Livre, Plat, Activité. Les quatre derniers restent inactifs jusqu'au chantier 13.
- **Le tampon appartient à la case**, ce qui ouvre les cases personnalisées des éditions hebdomadaires.
- **Le bento principal garde ses six cases et ses intitulés à l'écran.** Artiste et Créateur de contenu y deviennent deux cases de type Personne.
- **Le catalogue reste interne** : saisie par l'équipe, propositions modérées, aucune API externe. Seules les images peuvent venir de dehors, avec leur crédit. Les listes de départ se préparent dans le dépôt et se valident dans le back-office.
- **Pas de couleur par type ni par case** : la palette d'une tuile dépend de l'item, mesuré.

**Constat.**

- **`bento_categories` joue deux rôles** : le type d'un item (`items.category_id`) et la case qu'il occupe (`bento_items.category_id`). D'où Joueur du Grenier et lesadpanda en double, artistes et créateurs à la fois, et Squeezie introuvable dans la case Artiste : la recherche y répond « Queen », mesuré en production.
- **Les versions publiées ne lisent que la case, jamais `items.category_id`**, et appellent la recherche par clé de case. Garder les six cases telles quelles et résoudre case vers type dans les fonctions change donc la recherche de toutes les versions d'un coup, sans mise à jour.
- **Aucune des 162 cases publiées** ne porte un item d'une autre catégorie que la sienne : imposer en base qu'une case n'accepte que son type ne casse rien.
- **Éprouvé en brouillon sur le Supabase local** : la migration s'applique, les 42 contrôles de `check-privileges.ts` restent verts, et les 15 contrôles du modèle passent.

**Fait quand** : un item a un type et une case aussi, la recherche d'une case cherche dans son type sans casser aucune version publiée, le bento principal est inchangé à l'écran, et les quatre nouveaux types ont chacun au moins 50 items validés, saisis en interne.

---

## 11. Accessibilité et polish

> **À glisser entre deux chantiers**, arbitré le 15 septembre 2026 : effort S, aucune dépendance.
>
> **Livré le 16 septembre 2026**, cinq lots, PR #68 fusionnée, build production
> 1.2.0 lancée : [`UX-11-ACCESSIBILITE-POLISH.md`](./UX-11-ACCESSIBILITE-POLISH.md).
> **L'effort passe de S à L** : la mesure a montré que l'inscription se ferme à
> la plus grande taille de police standard, que le lecteur d'écran lit une case
> en trois morceaux, et que le bouton signature de l'app avait perdu son ombre,
> son enfoncement et son grisé désactivé sans que rien ne le signale. Les points
> listés ci-dessous sont tous traités, sauf ceux marqués comme arbitrés ou
> absorbés. Les arbitrages sont **provisoires**, à relire, cf. §11 de la spec.

- La loupe est un **emoji** 🔍 (`search-modal.tsx:457`, `search.tsx:164`) alors que `react-native-svg` et `@expo/vector-icons` sont installés : rendu différent iOS et Android, et lu à voix haute par VoiceOver.
- Plusieurs titres ont un `lineHeight` inférieur au `fontSize` (`fontSize: 28, lineHeight: 26` dans compose et search ; celui de « La table » est passé à 30) : avec la taille de police système augmentée, les glyphes Extenda se font rogner. Les plafonds de grossissement sont suivis plus bas.
- ~~Le crédit image en `rgba(255,255,255,0.5)` sur photo (`Tile.tsx:283`) est sous le seuil de contraste~~. La recette du chantier 2 a montré qu'il se superpose en plus au sous-titre, les deux occupant la même bande basse de la tuile. **Arbitré : accepté tel quel** (cf. D8 de la spec du chantier 2). La mention légale CC-BY-SA reste présente, ce qui est l'obligation ; corriger toucherait `Tile`, donc trois écrans.
- ~~Faute dans le menu de signalement : « Confirme-tu ? » (`u/[pseudo].tsx:427`).~~ **Corrigée** par le chantier 7, en « Confirmes-tu ? ».
- ~~Les états de chargement sont des `ActivityIndicator` centrés : les remplacer par des squelettes de tuiles sur featured et bento public.~~ **Traité**, par le chantier 2 pour « La table » et par le chantier 7 pour la page bento public.

---

**Versé par le chantier 6, le 13 septembre 2026.**

- **Le texte ne plafonne son grossissement nulle part.** 20 usages d'`Extenda` dans l'app n'ont pas de `maxFontSizeMultiplier`, plus `TopChip` : à la plus grande taille de police système, les titres se rognent en débordant de l'écran. Seul `app/(tabs)/search.tsx` a été traité, parce qu'on ne livre pas un écran au titre cassé. *Au 15 septembre, le chantier 7 a plafonné la page bento publique et les cases, et figé l'image de partage. Parmi les usages d'`Extenda`, restent sans aucun plafond le composer, le profil, les crédits, l'onboarding (`splash`, `pseudo`, `mechanics`), `PageTitle` et `ItemTile`, plus `TopChip`.*
- **Bloquer quelqu'un est une porte à sens unique.** La boîte de dialogue promet « Tu peux annuler à tout moment depuis ce menu », or ce menu vit sur `/u/[pseudo]`, filtrée du fil comme de la recherche. Il n'existe aucune liste des comptes bloqués. Le correctif est une ligne « Comptes bloqués » dans le profil.

**Versé par le chantier 7, le 14 septembre 2026.**

- **Le bandeau « Pas de connexion » recouvre le bouton retour.** Sur la page bento publique, il le masque justement dans l'état « Connexion perdue ». Le bandeau est commun à tous les écrans : le corriger sur une seule page créerait deux comportements.
- **Le composer ne tient pas à la plus grande police.** Sur iPhone SE, « MON / BENT / O » et une grille cachée sous la barre d'onglets, sans défilement ; sur Android, le bouton passe sous la barre d'onglets dès la taille 1,3. Les cases, elles, sont traitées depuis le chantier 7.
- **Les libellés de la barre d'onglets se tronquent sur Android à la taille 2,0** : « COMP… », « LA TA… ».

**Versé par le chantier 7, le 15 septembre 2026.**

- **Des boutons sans rôle pour VoiceOver.** Sur la page bento publique, « Réessayer » et « Reprendre mon bento » sont exposés comme éléments génériques, alors qu'ils déclarent `accessibilityRole="button"` comme « Retour », lu comme un bouton sur le même écran. Quatre pistes écartées sur appareil, cause non établie : à reprendre sur cet écran, puis à vérifier sur les autres `Pressable` de l'app en relevant le `role` dans `idb`.

---

## 16. Plusieurs bentos par compte

**Demandé.** Qu'un compte puisse avoir plusieurs bentos : son bento Bento Pop principal, plus des bentos hebdomadaires.

**Constat.** « Un bento par user (au MVP, contrainte UNIQUE). Levable plus tard » (`initial_schema.sql:84-88`). Lever la contrainte tient en une ligne ; ce qu'elle garantit en silence, non.

- **`ensureBento` créerait un bento à chaque écriture.** Il cherche le bento du compte avec `maybeSingle()` et en crée un s'il ne trouve rien (`bento-actions.ts:12-29`). Avec deux bentos, `maybeSingle()` rend une erreur que la fonction ignore : chaque case remplie ajouterait un bento. Le composer, la recherche et le profil l'appellent avant chaque écriture.
- **La page publique afficherait « Rien en ligne ».** Sa requête reçoit le bento en objet parce que `user_id` est unique (`public-bento.ts:35-36`) ; sans la contrainte, PostgREST rend un tableau.
- **Tout passe par le pseudo** : le lien partagé `bento-pop.com/u/<pseudo>`, la navigation dans l'app, le signalement (sans identifiant de bento), la purge de la page web, le sitemap, et la landing qui prend le premier bento venu (`firstBento`, `raw[0]` sans tri, `apps/landing/src/lib/bento/queries.ts:89-92`).
- **Les compteurs compteraient des bentos, pas des gens** : `popular_items`, `shared_items`, l'entonnoir du back-office. `search_bentos` dédoublonne par bento, donc une personne y sortirait une fois par bento.
- **Une case est une catégorie** : un bento hebdomadaire ne pourrait pas demander deux films.
- **Le back-office crée exactement un bento par profil éditorial** (`utilisateurs/nouveau/actions.ts`), sans moyen d'en ajouter un.
- **Aucune policy ne limite le nombre de bentos** qu'un membre peut insérer : sans la contrainte, il faudra une autre garde.

**Proposition.**

- Un type de bento (principal, hebdomadaire) et le lien vers son édition ; unicité du principal par compte, et d'un bento par compte et par édition.
- `bento_items` indexé par position de case, la catégorie venant du modèle de l'édition.
- `/u/<pseudo>` continue d'afficher le bento principal, donc aucun lien en circulation ne casse. Les autres bentos vivent sous `/u/<pseudo>/…` : les liens universels actuels couvrent ce chemin, il n'a simplement pas de route dans l'app.
- Chaque requête qui prenait « le » bento d'un compte nomme désormais lequel, et un test verrouille chacune.

**À trancher quand on y arrive.**

- L'adresse d'un bento hebdomadaire, et ce que partage le bouton « Partager ».
- Un signalement vise-t-il un bento ou un compte ?
- Dépublier le bento principal dépublie-t-il le reste ?

**Fait quand** : ~~un compte publie son bento principal et un bento hebdomadaire, chacun à son adresse~~. **Corrigé le 16 septembre 2026** : ce critère dépendait du chantier 13, qui dépend lui-même du 16, donc la dépendance était circulaire. Il devient « un compte porte **deux bentos publiés**, chacun à son adresse, le deuxième créé depuis le back-office, et tous les liens déjà partagés montrent toujours le bento principal » (cf. [spec](./UX-16-PLUSIEURS-BENTOS.md) §3.1 et §11, D1).

---

## 9. Onboarding : pseudo au moment de publier

**Constat.** Parcours actuel : splash, CGU, pseudo, mécanique, composer. On exige un identifiant unique, avec check réseau, avant que l'utilisateur ait vu la moindre valeur.

Détail au passage : la pagination affiche 3 points (`splash.tsx:169` actif 0, `mechanics.tsx:157` actif 2) et l'écran pseudo annonce « ÉTAPE 2 / 3 » (`pseudo.tsx:96`), mais l'écran CGU s'intercale sans être compté. Le parcours réel fait quatre écrans, vérifié au simulateur le 16 septembre 2026 (les numéros de ligne précédents, 103 et 116, dataient d'avant le chantier 11).

**Proposition.** Laisser composer la case film dès l'entrée, demander le pseudo au moment de publier, quand il y a quelque chose à perdre. Le pseudo peut être pré-généré (`generatePseudoSuggestions` existe déjà dans `apps/mobile/src/lib/pseudo.ts`) et modifiable ensuite.

**Attention.** La gate CGU est une obligation App Store Guideline 1.2 (cf. `docs/STORE-COMPLIANCE.md`), elle doit rester avant toute contribution publique. Et `terms_accepted_at` est posé dans l'`INSERT` de la ligne `users` (`pseudo.tsx:66`), donc décaler la création du profil implique de revoir ce couplage. À cadrer en planification, dépend du chantier 5.

**Planifié avec le chantier 16**, arbitré le 15 septembre 2026. Les deux touchent l'entrée dans le composer et le moment de publier : l'un décale la demande de pseudo jusqu'à la publication, l'autre fait de la publication un geste par bento. Les planifier ensemble évite de reprendre deux fois les mêmes écrans.

**Fait quand** : un nouvel utilisateur peut remplir sa première case sans avoir créé de compte, et la conformité CGU est préservée.

---

## 13. Bento hebdomadaire

> **Recadré le 15 septembre 2026 par la roadmap produit.** Il s'appelait « Types de bento (hebdo, thématiques) » et commençait par lever la contrainte `unique (user_id)` : c'est désormais le chantier 16, dont celui-ci dépend.

> **Livré le 17 septembre 2026** (PR #74), spécifié et arbitré la veille, cf. [la spécification](./UX-13-BENTO-HEBDOMADAIRE.md). Le « fait quand » est vérifié en recette sur Supabase local, contrôle d'horloge compris : une édition programmée sort à sa date sans relancer l'app. En production, il attend la sortie store unique, qui n'aura lieu qu'une fois tous les chantiers terminés et recettés ; la base, elle, est prête depuis le 17 septembre.

**Demandé.** Un système de bento hebdomadaire, configuré depuis l'administration : un titre, de 2 à 6 cases avec chacune un nom et une catégorie, une date de sortie.

**Constat.**

- **Un utilisateur, un bento, pour toujours.** Une fois les six cases remplies, il n'y a plus rien à composer, et le fil n'a plus rien de neuf à montrer de la part de quelqu'un qui a déjà publié. Les 27 bentos publiés sont complets.
- **La grille ne sait dessiner que six cases** : trois rangées de 1, 2 et 3 cases (`geometry.ts`, hauteur 512), chaque place liée à sa catégorie (`BentoGrid.tsx:148-160`). Ce dessin existe en trois exemplaires : `BentoGrid` dans l'app, qui sert aussi l'image de partage, la grille de la page web, et son aperçu 1200×630. Deux, trois, quatre et cinq cases font quatre mises en page à dessiner, et à coder trois fois.
- **Le fil est prêt pour une étiquette.** Un post reçoit un `ribbon` (libellé, couleur, `components/feed/ribbon.ts:45`) : « BENTO DE LA SEMAINE » est une entrée de plus.
- **Rien ne sait agir à une date.** Montrer une édition à partir de sa sortie se fait à la lecture, sans ordonnanceur ; prévenir à cette heure-là, non (fondation 3).

**Proposition.**

- Une table des éditions (titre, sortie, statut) et une table de leurs cases (position, intitulé, tampon, genre grammatical, type). Le type vient du chantier 15, qui sépare ce qu'est un élément de la case qui l'accueille : « Ton lieu de rêve » est une case de type Lieu. Dans le back-office : créer, prévisualiser la grille, programmer.
- Dans l'app, l'édition en cours à côté du bento principal, et la suivante annoncée sans être dévoilée.
- Dans « La table », l'étiquette et le titre de l'édition.
- Les grilles de 2 à 5 cases dessinées par la direction artistique avant tout développement.

**Tranché les 16 et 17 septembre 2026.**

- Une édition se remplit-elle seulement pendant sa semaine, ou à tout moment ? Et les éditions passées ? **À tout moment, et les éditions passées restent composables pour toujours** (D5).
- La sortie : un jour et une heure de Paris, ou un jour ? **Le jeudi à 18 h de Paris** (D4).
- Le nom de la case (« Le film qui t'a fait pleurer ») remplace-t-il le tampon de catégorie ? **Oui, sur la case remplie d'une édition**, validé après essai (D13) ; le bento principal garde ses tampons.
- Une édition peut-elle être liée à une émission (19) ? **Prévu, pas fait** : `editions.show_id` est réservé, sans lecture ni contrainte.

**Fait quand** : l'équipe programme une édition dans le back-office, elle sort à sa date sans nouvelle version de l'app, et quelqu'un qui a déjà publié son bento a une raison de revenir composer.

**Idée d'édition reçue le 14 décembre 2026, « Le Bento des enfants »** : un parent compose le bento de son enfant, avec lui. Aucun code : une édition s'écrit et se programme au back-office.

- **Programmée** le 14 décembre 2026, sur l'accord de Clément, pour le **lundi 1er février 2027 à 18 h** (édition 10, `bento-des-enfants`).
- **Ses six cases** : Le dessin animé qui passe en boucle, Le livre du soir, Le film revu 100 fois, Le plat adoré, Le son en voiture, Le jeu du mercredi.
- **À ne pas confondre** avec « Retour en enfance », déjà programmée le 11 janvier, où chacun répond avec sa propre enfance.
- **À soigner** : l'app est réservée aux 15 ans et plus, c'est donc l'adulte qui compose et publie. Les questions lui parlent de son enfant, et ne demandent ni son prénom, ni son âge, ni sa photo.

---

## 17. Notifications push

> **Lots 1 à 4 faits et recettés du 17 au 23 septembre 2026, lot 5a le 23, fusionnés le 23 (PR #80) et en service sans destinataire depuis le 26 ; lot 5b fait et recetté le 28 octobre (PR #108)**, le jour où la clé APNs et le compte FCM ont été posés, cf. [la spécification](./UX-17-NOTIFICATIONS-PUSH.md), qui tient ses décisions, D1 à D30. Le « fait quand » se vérifie en deux temps : au simulateur et à l'émulateur, fait au lot 5b ; sur appareil réel, en build de production, au chantier 29. Le constat ci-dessous est celui du 15 septembre.

**Demandé.** Deux notifications : un nouveau bento à compléter, et un bento prêt à être publié parce que tous ses éléments sont validés.

**Constat.**

- **Rien n'existe** : ni `expo-notifications`, ni table de jetons, ni envoi côté serveur. Pas même pour la modération : un item proposé est validé ou refusé sans que son auteur le sache (« pas de notification user en V1 », `apps/admin/src/app/(protected)/catalogue/actions.ts:102`).
- **Le besoin est mesuré** : au chantier 5, 15 bentos complets et non bloqués n'étaient pas publiés, leur dernière case remplie depuis 26 jours en médiane.
- **Il faut une nouvelle build**, pas une mise à jour à distance, ainsi qu'une clé APNs, un compte de service FCM, et sur Android 13 et au-delà une autorisation demandée à l'exécution. Le service d'envoi d'Expo est gratuit, jusqu'à 600 notifications par seconde.
- **Apple, règle 4.5.4** : l'app ne doit pas dépendre des notifications, et une notification promotionnelle exige un consentement explicite dans l'app et un moyen de s'en retirer. « Un nouveau bento à compléter » s'en approche.

**Proposition.**

- Une table des jetons par compte et par appareil, purgée quand Expo répond `DeviceNotRegistered` aux accusés de réception.
- Un seul point d'envoi côté serveur (fondation 3).
- La demande d'autorisation au moment où elle a un sens, par exemple juste après avoir proposé un item, plutôt qu'au premier lancement.
- Un réglage par type de notification (26), et un tap qui ouvre le bon écran.

**Tranché les 17 et 23 septembre 2026.**

- Où vit l'envoi : Supabase, ou le serveur Coolify du back-office ? **Les deux** : un déclencheur et `pg_cron` dans Supabase appellent le back-office, qui détient la clé de service et envoie par le SDK d'Expo (D1, D2, D10).
- Quand demander l'autorisation, et quelles notifications sont actives par défaut. **Juste après avoir proposé un item**, une phrase de l'app précédant la boîte du système ; le transactionnel actif d'emblée, l'éditorial sur accord explicite (D5, D6, D14, D20).
- Un compte anonyme perdu laisse des jetons orphelins : acceptable avant la fondation 1 ? **Oui** : un jeton se révoque à `DeviceNotRegistered` et se périme à 60 jours (D7), et le chantier 28 supprimera le problème à sa racine.

**Fait quand** : sur iOS et Android, en build de production, quelqu'un qui l'a autorisé est prévenu de la sortie d'une édition et de la validation de ses items, arrive au bon écran d'un tap, et peut couper chaque type.

---

## 18. Publication automatique à la validation

> **Spécifié et arbitré le 26 septembre 2026, fait, recetté et livré le même jour**, lots 1 à 4, la migration appliquée en production, la PR #86 fusionnée et le back-office redéployé, cf. [la spécification](./UX-18-PUBLICATION-AUTOMATIQUE.md), qui tient ses décisions, D1 à D5, et sa DoD, 10 points sur 11. Le constat ci-dessous est celui du 15 septembre ; celui de la spécification le mesure.

**Demandé.** Publier automatiquement un bento dès que ses éléments sont validés.

**Constat.**

- **Le blocage n'existe que dans l'app** : bouton « En attente de validation », désactivé, dès qu'une case porte un item en attente (`compose.tsx:51`, `compose-cta.ts:86`). Aucune règle en base : `can_publish_bento` est annoncé depuis le 28 mai (`20260528120000_catalog_status_and_moderation.sql:205`) et n'existe pas.
- **L'état n'est relu qu'à l'ouverture du composer** (`compose.tsx:65-69`) : il faut revenir dans l'app, au bon onglet, pour découvrir qu'on peut publier.
- **Un item refusé passerait inaperçu**, d'après le code : son auteur continue de le voir, la case ne compte plus comme en attente, et le bento peut sortir avec une case que les visiteurs voient vide. `rejected_reason` existe, l'app ne le lit nulle part. À confirmer en recette. **Confirmé et corrigé au chantier 17** (D28) : le composer vide la case, et la notification de refus porte la raison.
- Le chantier 5 a retenu l'option A, et sa promesse : l'utilisateur sait à tout instant si ce qu'il voit est public. Publier à sa place doit la tenir.

**Proposition.**

- Le bouton désactivé devient « Publier dès que c'est validé » : l'intention est enregistrée sur le bento.
- À la validation du dernier item en attente, la base publie le bento et produit l'événement que 17 et 24 transmettront. Une fusion d'items (`admin_merge_items`) vaut validation.
- Un refus annule l'intention et prévient l'auteur, motif compris.

**Tranché le 26 septembre 2026.**

- Automatique pour tous, ou seulement sur demande ? La demande explicite est la seule qui tienne la promesse du chantier 5. **Pour tout bento complet, sans geste**, dans la nouvelle app seulement : la promesse tient par l'information, l'app le disant avant et le notifiant après (D1, D5).
- Et si l'utilisateur modifie son bento pendant l'attente ? **L'automatisme tient tant qu'un item attend** ; il tombe quand plus rien n'attend, quand une case se vide, et au refus (D2).
- « Ton bento est prêt » (17) ou « ton bento est publié » : l'un remplace l'autre selon le choix précédent. **« Bento publié »**, à la place de « Proposition validée » quand la validation publie le bento (D4).

**Fait quand** : quelqu'un qui complète son bento avec un item proposé le voit sortir à la validation, sans rouvrir l'app, et le sait avant comme après. Revu le 26 septembre 2026 : D1 a retiré le geste « Publier » que demandait la première version.

---

## 8. Signaux de retour

> **Fait, recetté, fusionné et mis en service le 23 octobre 2026**, lots 1 à 5 : la PR #90 porte les lots 1 et 2 et le correctif de Safari trouvé à la recette, la #91 les lots 3 à 5, toutes deux fusionnées le soir même. La migration est appliquée en production, prouvée compatible avant, les lectures des versions publiées identiques après ; le web compte les visites depuis ce jour, et l'app comptera et rappellera à la sortie store unique. DoD 13 points sur 13, la CI rejouée en local.
>
> **Spécifié et arbitré le 23 octobre 2026**, cf. [la spécification](./UX-08-SIGNAUX-DE-RETOUR.md), qui tient ses seize décisions, D1 à D16, et sa DoD. Le compteur de vues devient un compteur de visites public, sur la page du bento dans l'app et sur le web, sans traceur et masquable ; le web compte dès le déploiement des lots 1 et 2. La relance devient un rappel : une notification locale, proposée quand on quitte sans publier un bento complet et entièrement validé. Mesuré le même jour : les 13 bentos complets jamais publiés contiennent tous une proposition de leur auteur, le cas des chantiers 17 et 18, et leurs auteurs, sur l'ancienne app, ne peuvent être relancés. Le constat ci-dessous est celui du 11 septembre ; celui de la spécification le mesure.
>
> **Recadré le 15 septembre 2026 par la roadmap produit.** La notification d'item validé part au chantier 17, avec la publication automatique du 18. La réaction par case croise les likes demandés au 22, où se tranchera like du bento ou like par case. **Le chantier 8 ne garde que le compteur de vues et la relance des bentos complets jamais publiés** : 15 au chantier 5, leur dernière case remplie depuis 26 jours en médiane. Placé après le 18, parce que la relance passe par les notifications.

**Constat.** Une fois publié, il ne se passe plus rien : pas de compteur de vues, pas de réaction, pas de notification (`expo-notifications` absent des dépendances). Cas le plus dur : un utilisateur qui propose un item au catalogue voit sa publication bloquée (`compose-cta.ts:86`) sans aucun moyen de savoir quand la modération le débloque, sinon rouvrir l'app au hasard.

**Proposition**, par ordre de rapport effort sur impact :

1. **Compteur de vues** : table `bento_views`, affichage sur le profil (« 47 personnes ont ouvert ton bento »). À alimenter aussi depuis la page web du chantier 1.
2. ~~**Notification item validé** : `expo-notifications` plus un trigger côté modération quand un item passe `pending` vers `validated`. Débloque un cul-de-sac réel.~~ **Parti aux chantiers 17 et 18.**
3. ~~**Réaction par case** plutôt que like global : « 12 personnes ont le même film ». Un `count` par `item_id` sur `bento_items`, aucune modération supplémentaire à prévoir.~~ **Parti au chantier 22**, où se tranchera like du bento ou like par case.
4. **Relance des bentos complets jamais publiés**, ajoutée au recadrage : elle passera par les notifications du chantier 17.

**Préparé par le chantier 2.** Le post de « La table » réserve le budget de mise en page d'une barre d'actions (`ACTIONS_HEIGHT = 0`), sans rien rendre : pas d'affordance inerte en attendant. L'ajout des likes et commentaires est un changement de constante, pas une reprise de la mise en page.

**Légué par le chantier 7.** Signaler, à l'arrivée sur une page bento, la case d'où l'on vient a été écarté pour l'instant (§5.5 de sa spec), avec rendez-vous ici : les signaux par case lui donneront un endroit naturel où s'accrocher. `TilePulse` existe et `BentoGrid` accepte déjà `pulse`, il manque un paramètre de route et une prop.

**Fait quand** : le propriétaire d'un bento sait combien de personnes l'ont ouvert, et quelqu'un qui a rempli toutes ses cases sans publier est relancé. Revu le 23 octobre 2026 : il se voit proposer un rappel, une fois, si tout est validé (D1, D5) ; « personnes » se compte en visites, une par personne et par jour (D6). *Avant le recadrage : un utilisateur qui rouvre l'app une semaine plus tard trouve quelque chose de nouveau qui le concerne, promesse que portent désormais les chantiers 17, 22 et 24.*

---

## 19. Émissions et podcasts dans « La table »

> **Spécifié et arbitré le 23 octobre 2026**, cf. [la spécification](./UX-19-EPISODES-LA-TABLE.md), qui tient ses quatorze décisions, D1 à D14, et sa DoD. Le constat ci-dessous est celui du 15 septembre ; celui de la spécification le mesure à nouveau : 40 épisodes, un par semaine. **Fait et recetté le même jour**, ses quatre lots, **fusionné le 24 octobre** (PR #93) : la landing rend les épisodes à l'app depuis ce jour, et « La table » les montrera à la sortie store unique.
>
> **Corrigé le 24 octobre 2026**, sur `fix/roles-fabric`, partie de la branche du 20 : le rôle des cartes, passé de « lien » à « bouton » au lot 4, revient à « lien ». Les 12 cartes sur 40 lues « bouton » venaient du cache du compagnon `idb`, qui garde le rôle de la première vie d'une vue recyclée ; Fabric, lui, pose le bon. Mesuré par une sonde native (`apps/mobile/scripts/ax-probe.m`) : traits UIKit justes sur 44 posts sur 44 ; lus par `idb`, 18 faux avec le même compagnon tout le parcours, aucun avec un compagnon neuf à chaque lecture ; et 157 éléments sur 157 conformes sur 26 relevés de 8 écrans, cf. [le relevé](./RELEVE-ROLES-IOS.md). Ni harmonisation des rôles ni patch de React Native, qui serait d'ailleurs sans effet, l'app embarquant React Native précompilé : la méthode de mesure est corrigée dans [RECETTE-MOBILE.md](./RECETTE-MOBILE.md), §4. Sur Android, relu à l'émulateur le même jour : TalkBack annonce les 41 cartes « Link », l'émulateur étant en anglais (« Lien » dans la chaîne française de React Native).

**Demandé.** Faire entrer dans le fil les épisodes de l'émission et du podcast Bento Pop, via l'API de la landing.

**Constat.**

- **Les épisodes vivent dans l'autre projet Supabase**, celui de la landing, auto-hébergé sur `supabase.bento-pop.com` : `landing_show_episodes` (identifiant YouTube) et `landing_podcast_episodes` (identifiant Spotify, Deezer ou Apple), saisis à la main dans le back-office. **34 sont en ligne, 17 émissions et 17 podcasts**, à raison d'environ deux de chaque par mois depuis janvier 2026, relevé sur les pages publiques.
- **La landing n'a aucune API de lecture.** Sa seule route est `POST /api/revalidate`, protégée par jeton. L'app ne connaît aucun épisode : « La table » ne lit que les bentos.
- **Passer par la landing est aussi la bonne réponse technique.** La règle « publié mais daté dans le futur » n'est appliquée que par le code de la landing (`apps/landing/src/content/episodes.ts:195`), pas par la RLS : lire sa base depuis l'app montrerait les épisodes programmés avant leur sortie.
- Les vignettes d'émission viennent de YouTube (`i.ytimg.com`), sans coût d'egress pour nous ; celles des podcasts sont dans le Storage de la landing.
- `mentions` liste déjà les œuvres citées dans un épisode (type, titre, lien, visuel) : un pont possible vers les items des bentos.

**Proposition.**

- Une route de lecture sur la landing, qui réutilise `getShowEpisodes` et `getPodcastEpisodes`, ne rend que les champs affichés, se met en cache, et que le back-office purge à chaque enregistrement.
- Un second type de post dans le fil : vignette, titre, durée, et un tap qui ouvre YouTube ou la plateforme du podcast. Le fil est dessiné pour des bentos : la hauteur estimée par type de post est à reprendre dans `components/feed/layout.ts`.

**Tranché le 23 octobre 2026.**

- Tout l'historique, ou seulement les sorties à venir ? 34 épisodes contre 27 bentos : verser l'historique ferait de « La table » un fil d'émissions. **Tout l'historique, chacun à sa date** : 40 épisodes contre 28 bentos, mais la tête du fil reste mêlée, 8 bentos et 8 épisodes depuis septembre (D1).
- Ouvrir YouTube ou Spotify, ou une fiche dans l'app ? **La plateforme** : YouTube, Spotify, Deezer ou Apple Podcasts, selon l'épisode (D3).
- Rangé à sa date, ou épinglé en tête la semaine de sa sortie ? **À sa date** (D2).
- Relier un épisode à l'édition hebdomadaire qu'il lance (13) ? **Pas dans ce chantier** : `editions.show_id` reste réservé (D4).
- Et la forme du post : **la carte d'épisode de la landing**, environ 300 pt contre 614 pour un bento (D5).

**Fait quand** : un épisode publié dans le back-office apparaît dans « La table » à sa date de sortie et pas avant, sans nouvelle version de l'app, et s'ouvre en un tap.

---

## 20. Recherche « match » par bento

> **Spécifié le 23 octobre 2026**, cf. [la spécification](./UX-20-MATCH-PAR-BENTO.md), qui tient ses quatorze décisions et sa DoD. Les questions ci-dessous, et celles du 26 que ce chantier porte, y prennent l'option recommandée, proposée en l'absence de Clément et **confirmée par lui le 24 octobre**. **Fait et recetté le même jour**, en cinq lots, **fusionné le 24 octobre** (PR #94), sa suite pour Android aussi (PR #95) : DoD 11 sur 11, la migration appliquée le 24 octobre, cf. §9 et §10 de la spécification.
>
> **Sa suite, les textes d'Android hors de l'écran des matchs, faite et recettée le 24 octobre 2026** sur `fix/textes-android`, partie de la branche du 20, **fusionnée le même jour** (PR #95, §12 de la spécification) :
>
> - **Huit textes appliquent eux-mêmes la police système, hauteur de ligne comprise** : les sept relevés au lot 5, dans le composer, « Trouver », « La table » et l'étiquette d'un post, et la question d'une case d'édition dans la modale de recherche, dont la hauteur vivait dans une feuille de style que la règle ne lisait pas. La règle de `font-scaling.test.ts` vaut désormais pour toute l'app, feuilles de style comprises. Mesuré au Pixel 8 à la taille 2,0 : 63 px d'une ligne à l'autre dans l'étiquette d'un épisode au lieu de 77, pour 62,5 au modèle ; le lien du rappel à 21,7 dp de haut au lieu de 30,1, pour 21,6 ; une question sur trois lignes à 76,8 dp au lieu de 104,2, pour 75,6.
> - **Plus aucune troncature d'Extenda n'est laissée à Android**, qui mesure l'ellipse avec la police par défaut de la vue, React Native ne lui donnant pas la sienne, et la dessine en Extenda, plus large. Selon le texte, il en perdait la moitié du dernier point, un filet ou le point entier : vu dans l'étiquette d'un post, dans deux cases au plancher, « LA COM.. », et dans « Rien pour … ». Les pseudos de l'étiquette et de « Trouver », et la requête de « Rien pour … », rétrécissent pour tenir ; les titres qu'une mise en page coupe à dessein, case au plancher, vignette de la recherche et titre du composer, finissent sur une ellipse écrite et mesurée par l'app, `fittedTitle`, sur Android seulement, celle d'iOS étant entière. Une seconde règle de `font-scaling.test.ts` le tient pour toute l'app.
> - **Recette** à l'émulateur Pixel 8 à 2,0 et au simulateur iPhone 17 Pro à la plus grande taille, sur une pile Supabase locale à part, avec deux pseudos de 20 caractères dans « La table », dont vingt « W » : pseudos entiers, ellipses entières, lus au pixel, avant et après. Trois ouvertures à froid de « La table » sur iOS, le pseudo rétréci à 38 px de haut chaque fois ; la taille changée écran ouvert, dans les deux sens, sur « La table » et « Trouver ». **Un défaut de plus, trouvé et corrigé** : sur iOS, « Rien pour … » gardait après un changement de taille la boîte et la réduction d'avant, le texte trop petit pour sa boîte.
> - **Tests** : 789 pour l'app, 10 de plus, et quinze défauts introduits exprès, tous attrapés. CI rejouée en local.

**Demandé.** Une recherche « match » par bento.

**Constat.**

- **Le signal est encore mince**, mesuré le 15 septembre : 137 items distincts posés, dont 120 dans un seul bento. Sur 351 paires de bentos, 31 partagent au moins un item, 3 en partagent deux, aucune plus de trois. 19 bentos sur 27 auraient un « match », presque toujours sur un seul item.
- **La brique existe** : `search_bentos` trouve déjà les bentos qui contiennent un item (chantier 6), en 48 ms au p50.
- **Le bento hebdomadaire devrait changer la donne.** Six catégories larges dispersent les choix ; une même case posée à tout le monde la même semaine devrait les rapprocher. C'est une hypothèse, à mesurer sur les premières éditions.

**Proposition.** Depuis un bento, « Ils ont les mêmes goûts » : les bentos qui partagent le plus d'items à case égale, un item rare pesant plus qu'un item que tout le monde a. Une fonction SQL.

**Son réglage de confidentialité part avec lui** (arbitré le 15 septembre, cf. chantier 26) : la visibilité dans la recherche, appliquée par `search_bentos` et par la fonction de match, pas par l'écran. C'est aussi le chantier où naît l'écran des réglages.

**À trancher quand on y arrive.**

- Un match, c'est le même item dans la même case, ou n'importe où dans le bento ?
- Sur le bento principal, sur les éditions, ou partout ?
- À partir de combien d'items communs montre-t-on un résultat ?
- Attendre quelques éditions hebdomadaires, pour que le chantier ait de quoi matcher ?

**Fait quand** : depuis n'importe quel bento, un tap montre ceux qui lui ressemblent le plus en disant pourquoi, dans le budget de latence de « Trouver », et un compte retiré de la recherche n'apparaît ni dans « Trouver » ni dans les matchs, vérifié à la clé anonyme.

---

## 26. Paramètres de confidentialité

> **Refermé par le chantier 25, le 27 octobre 2026**, à sa fusion : « Afficher mes réseaux » est le sixième et dernier réglage de la section Confidentialité, avec ceux des 8, 20, 22 et 23, chacun appliqué par la base et vérifié à la clé anonyme. Cf. [la spécification du 25](./UX-25-COMPTES-INSTAGRAM-TIKTOK.md), D18.
>
> **Arbitré le 15 septembre 2026 : pas de chantier à part.** Chaque réglage part avec sa fonctionnalité, qui ne sort pas sans lui : la visibilité dans la recherche avec le 20, l'approbation des abonnés avec le 23, likes et commentaires avec le 22, les liens sociaux avec le 25. L'écran naît avec le 20. Cette section reste la référence commune des quatre réglages.

**Demandé.** Visibilité dans la recherche ; accepter d'être suivi, ou seulement sur validation ; accepter likes et commentaires ; visibilité des profils TikTok et Instagram.

**Constat.**

- **Aucun réglage n'existe.** Le seul geste de confidentialité est la dépublication, depuis le chantier 5.
- **La première atteinte à la confidentialité n'était pas un réglage manquant** : la télémétrie du chantier 14 était lisible par tout le monde. Fermée en production le 15 septembre, cf. [ménage en attente](#ménage-en-attente).
- **Un réglage appliqué par l'interface seule ne protège rien** : l'API se lit avec la clé anonyme embarquée dans l'app.

**Principe commun.** Chaque réglage s'applique en base, dans les policies et les fonctions SQL, jamais seulement dans l'écran. Chacun est prouvé par un test qui tente l'accès interdit à la clé anonyme. Tous se retrouvent au même endroit dans l'app.

**À trancher avec le chantier 20**, qui crée l'écran.

- « Visibilité dans la recherche » couvre-t-elle les moteurs de recherche, donc un `noindex` sur la page web du chantier 1 ?
- Les valeurs par défaut.
- Un compte entièrement privé, bento visible des seuls abonnés : dans le périmètre ?

> **Tranché au chantier 20 et confirmé le 24 octobre 2026**, cf. [sa spécification](./UX-20-MATCH-PAR-BENTO.md) §11 : les moteurs suivent le réglage, `noindex` et hors du sitemap (D7) ; « Apparaître dans la recherche » allumé par défaut (D5) ; le compte privé hors du 20, avec les abonnements du 23 (D8) ; les réglages dans la section « Confidentialité » du profil, un écran à part quand elle grandira (D9).

**Fait quand** : chaque réglage est respecté par l'API elle-même, prouvé par un test à la clé anonyme, et l'utilisateur les retrouve tous au même endroit.

---

## 21. Profil : tous les bentos d'un compte

> **Spécifié et arbitré le 24 octobre 2026**, cf. [la spécification](./UX-21-PROFIL.md), qui tient ses seize décisions, son plan en six lots et sa DoD. Les trois questions ci-dessous, et celles du chantier 10 qu'il absorbe, y sont tranchées par Clément : `/u/<pseudo>` devient le profil (D1), un bento s'y montre en entier, comme dans « La table » (D2), et les anciens liens sont redirigés pour toujours (D6). **Fait et recetté le même jour**, en six lots, **fusionné le 24 octobre** (PR #96) : DoD 11 sur 11, la migration appliquée et contrôlée le 24 octobre, cf. §8 à §10 de la spécification. La landing suit le profil depuis ce jour ; l'app le montrera à la sortie store unique.

**Demandé.** Une nouvelle vue profil, avec les différents bentos de l'utilisateur.

**Constat.**

- **L'onglet profil est le tableau de bord de son propre compte** : Popy, pseudo, état de publication, liens vers son bento, crédits, export des données, dépublication, suppression (`app/(tabs)/profile.tsx`). Rien n'y est public.
- **La page d'un autre est la page d'un bento** : `/u/<pseudo>`, avec le Popy, le pseudo et « bento publié le … », plus « Partager » et le menu signaler ou bloquer (`app/u/[pseudo].tsx`).
- **Le chantier 10 y est fondu**, arbitré le 15 septembre : éditer nom, pseudo et Popy se fera depuis cette vue.

**Proposition.** `/u/<pseudo>` devient le profil : l'identité (Popy, pseudo, nom, puis abonnés, liens sociaux et succès), le bento principal en tête, les éditions ensuite. Même adresse, donc les liens partagés et leurs aperçus restent valables. Son propre profil est la même vue, avec les réglages. La page web du chantier 1 suit.

**À trancher quand on y arrive.**

- `/u/<pseudo>` devient-il le profil, ou reste-t-il le bento principal avec un lien vers le profil ?
- Comment montrer un bento dans une liste, sachant que `MiniBentoCard` a été retirée au chantier 2 ?
- Le changement de pseudo hérité du chantier 10 : rediriger les anciens liens, ou prévenir qu'ils casseront ?

**Fait quand** : depuis n'importe quel pseudo, on voit tous les bentos publiés de la personne, un lien partagé il y a trois mois montre toujours son bento principal, et chacun peut modifier son nom, son pseudo et son Popy sans recréer son compte.

---

## 10. Profil éditable

**Constat.** Pas d'édition du `display_name`, pas de changement de pseudo, pas de choix du Popy (dérivé d'un hash du pseudo, `apps/mobile/src/lib/popy-avatar.ts:38`).

**Proposition.** Trois formulaires simples. Le choix du Popy nécessite une colonne `users.avatar` (déjà anticipée en commentaire dans `popy-avatar.ts`). Le changement de pseudo doit gérer la redirection des anciens liens ou au minimum prévenir que l'ancienne URL cassera.

**Fondu dans le chantier 21**, arbitré le 15 septembre 2026. La vue profil demandée par l'équipe est l'endroit naturel de ces trois formulaires. Un changement de pseudo contourne aussi le blocage, qui retient des pseudos (fondation 2 de la roadmap produit).

**Livré avec lui le 24 octobre 2026** (PR #96), son lot 4 : l'écran « Modifier le profil », le Popy au tap, le nom et le pseudo à leur bouton, le pseudo une fois par 30 jours et les anciens liens redirigés pour toujours (D4 à D7) ; le blocage suit désormais le compte (D8). Cf. [la spécification du 21](./UX-21-PROFIL.md).

**Fait quand** : l'utilisateur peut personnaliser son identité sans supprimer et recréer son compte.

---

## 28. Compte récupérable

> **Spécifié et arbitré le 26 octobre 2026**, cf. [la spécification](./UX-28-COMPTE-RECUPERABLE.md), qui tient ses quinze décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, et **fusionné le soir même** (PR #98) : DoD 12 sur 12. **Mis en service le même jour par Clément** : Resend, l'authentification de « My Bento Pop » et la migration, appliquée puis contrôlée en lecture ; la landing sert ses pages depuis la fusion, et le back-office depuis le 28 octobre, une fois jouées les migrations du 22 et du 12, cf. §9 de la spécification. Les trois questions ci-dessous y sont tranchées par Clément, sous la contrainte « zéro solution payante » : l'email, vérifié par un code et envoyé par le plan gratuit de Resend (D1) ; le compte vide d'un téléphone neuf abandonné et effacé (D2) ; le rattachement proposé, et exigé pour commenter au chantier 22 (D3).
>
> **Ajouté le 15 septembre 2026.** Non demandé par l'équipe : c'est la première des quatre fondations que la roadmap produit suppose. Placé avant le chantier 22, pour que likes, commentaires et abonnés tiennent à un compte qu'on ne perd pas.

**Constat.**

- **Tous les comptes sont anonymes.** Le premier lancement crée le compte (`session.ts:68`), et sa session vit dans le stockage de l'app (`supabase/client.ts:29`) : désinstaller l'app efface la session, et le lancement suivant crée un compte neuf, au bento vide. Rien, dans l'app, ne permet de retrouver son compte sur un autre téléphone.
- **La perte est déjà arrivée en recette.** Un jeton de rafraîchissement invalide vide la session, l'app relance une connexion anonyme et l'utilisateur repart avec un nouvel identifiant, donc un bento vide (constaté au chantier 3). Le chantier 14 a trouvé pire : pendant les réessais de rafraîchissement, l'app ne montre plus rien.
- **La conversion est prévue depuis mai, jamais faite** : `apps/mobile/supabase/config.toml:30-35` la décrit, par `updateUser`, identifiant préservé.
- **Supabase la permet sans migration**, d'après sa documentation relevée le 15 septembre : `updateUser` rattache un email ou un téléphone au compte connecté, `linkIdentity` une identité Apple ou Google, y compris par jeton natif. Le rattachement manuel est désactivé par défaut et s'active dans la configuration du projet. Si l'identité appartient déjà à un autre compte, l'appel échoue, et c'est à l'app de décider quelles données garder.
- **`deleteOwnAccount` laisse le compte d'authentification orphelin** (chantier 14) : une fois une identité rattachée, supprimer son compte devra aussi l'effacer.

**Proposition.** Un écran « Garder mon compte », proposé au moment où il y a quelque chose à perdre, par exemple après la première publication, qui rattache une connexion au compte anonyme sans changer d'identifiant. Et, sur un téléphone neuf, « J'ai déjà un compte », qui retrouve l'ancien.

**À trancher quand on y arrive.**

- Quelle connexion : Apple, Google, email ? Proposer Google sur iOS pour se connecter oblige à proposer aussi une connexion équivalente à Sign in with Apple (règle 4.8). L'email demande un envoi de mail, que le chantier 22 installe avec Resend.
- Sur un téléphone neuf, l'app a déjà créé un compte anonyme au lancement : on l'abandonne, ou on fusionne ce qu'il contient ?
- Proposer le rattachement, ou l'exiger avant de commenter ou de suivre quelqu'un ?

**Fait quand** : quelqu'un qui réinstalle l'app ou change de téléphone retrouve, en se reconnectant, son pseudo, ses bentos et son identifiant, et supprimer son compte efface aussi l'identité rattachée.

---

## 22. Likes, commentaires et modération

> **Spécifié et arbitré le 26 octobre 2026**, cf. [la spécification](./UX-22-LIKES-COMMENTAIRES.md), qui tient ses vingt et une décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, et **fusionné le soir même** (PR #99), la landing servant ses pages depuis, et **mis en service le 28 octobre** par Clément : le domaine de modération chez Resend, les variables du back-office, la migration, appliquée et contrôlée, et le back-office redéployé ; DoD 14 sur 14, cf. §9 de la spécification. Les questions ci-dessous y sont tranchées par Clément : le bento entier, pas la case (D1) ; la modération après publication, derrière un filtre de mots et de liens (D2) ; ni réponse ni mention, les émojis permis (D4). Les mails partent à l'équipe au plus une fois par heure, et l'équipe s'engage à 24 heures, ce que l'app promet déjà (D11) ; les adresses sont posées depuis le 28 octobre.

**Demandé.** Liker et commenter un bento ; signaler et modérer, avec un mail envoyé par Resend pour une modération rapide depuis l'administration.

**Constat.**

- **Ni like, ni commentaire, ni compteur.** Le fil a réservé la place d'une barre d'actions, `ACTIONS_HEIGHT = 0` (`components/feed/layout.ts:79`), pour que son ajout soit un changement de constante.
- **La modération actuelle ne tiendra pas des commentaires** (fondation 2) : blocage sur le téléphone, signalement sans motif ni cible précise, filtre réservé aux pseudos, aucune alerte.
- **Le bannissement du back-office supprime la ligne `users` directement** (`reports/actions.ts`), sans passer par `admin_delete_user` : ni motif au registre des suppressions, ni suppression du compte d'authentification.
- **Aucun envoi de mail dans le dépôt**, ni Resend ni autre. L'offre gratuite de Resend couvre 3 000 mails par mois et 100 par jour, largement de quoi alerter une équipe, mais exige un domaine vérifié : des enregistrements SPF et DKIM sur un sous-domaine de `bento-pop.com`.
- **3 signalements** en quatre mois, au comptage du 13 septembre.
- Le chantier 8 proposait une réaction par case plutôt qu'un like global. Et « commentaires sur les bentos des autres » était hors périmètre : il ne l'est plus.

**Proposition.**

- Likes : une table (bento, compte), un compteur, le cœur dans la barre réservée.
- Commentaires : texte court, filtré avant publication, supprimable par le propriétaire du bento, signalable, invisible pour qui a bloqué son auteur.
- Blocage et signalement côté serveur : le blocage devient une table, le signalement porte un motif et sa cible (bento, commentaire, compte).
- Resend : un mail à l'équipe par signalement, avec le lien vers l'écran de modération, où masquer prend un geste. Envoyé depuis le serveur, clé en variable d'environnement **runtime** sur Coolify, jamais `NEXT_PUBLIC_`.
- Un interrupteur dans `app_config` pour couper les commentaires sans nouvelle version.

**Son réglage de confidentialité part avec lui** (cf. chantier 26) : accepter ou non likes et commentaires, appliqué par les policies de la base. **Placé après le chantier 28**, pour que likes et commentaires tiennent à un compte qu'on ne perd pas à la réinstallation.

**À trancher quand on y arrive.**

- Like du bento entier, ou par case ?
- Modération a priori (validé avant d'être visible) ou a posteriori (visible, puis signalé) ? Apple exige au minimum un filtrage avant publication.
- Qui reçoit les mails, et quel délai de réponse l'équipe s'engage à tenir.
- Réponses, mentions, emojis ?

**Fait quand** : on peut aimer et commenter un bento, signaler un commentaire ou son auteur, l'équipe reçoit un mail qui mène à l'écran où masquer le commentaire prend un geste, et un compte qui refuse les commentaires n'en reçoit aucun, vérifié à la clé anonyme.

---

## 12. Le « pourquoi » par case

> **Spécifié et arbitré le 26 octobre 2026**, cf. [la spécification](./UX-12-POURQUOI-PAR-CASE.md), qui tient ses vingt décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, et **fusionné le soir même** (PR #100), la landing servant ses textes depuis, et **mis en service le 28 octobre** par Clément, après le 22 : DoD 13 sur 13, cf. §9 de la spécification. L'arbitrage que réservait cette section y est rendu par Clément : les pourquoi se lisent sous la boîte, en liste, dans l'app et sur le web (D1, D4) ; ils s'écrivent après la publication, depuis sa page (D2), par tout auteur d'un bento publié (D3). La modération est celle du 22 : le filtre avant, le signalement après, le mail à l'équipe, masquer en un geste (D6, D8).

**Constat.** Un bento est une image. Rien n'explique pourquoi ces six choix.

**Proposition.** Un champ facultatif d'une ligne par case. C'est ce qui ferait passer le bento du statut d'image à celui de contenu qu'on a envie de lire, et ce qui donnerait matière à une rubrique dans l'émission.

**Arbitrage nécessaire.** C'est du texte libre utilisateur : charge de modération, obligations UGC Apple 1.2, stockage, affichage dans la grille déjà dense. À trancher avant toute implémentation.

**Placé après le chantier 22**, arbitré le 15 septembre 2026. Filtrer un texte libre, le signaler, prévenir l'équipe : c'est la modération que les commentaires doivent installer. Le « pourquoi » par case la reprend, plutôt que d'en construire une seconde.

---

## 23. Suivre un compte

> **Spécifié et arbitré le 27 octobre 2026**, cf. [la spécification](./UX-23-SUIVRE-UN-COMPTE.md), qui tient ses vingt-deux décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, sur `feat/ux-23-suivre-un-compte`, **PR #102**, fusionnée le soir même, et **mis en service le 28 octobre** par Clément, après le 22 et le 12 : DoD 13 sur 13, cf. §9 de la spécification. Les deux premières questions ci-dessous y sont tranchées par Clément : un filtre de « La table », « Tout le monde · Abonnements » (D1) ; des nombres publics, dans la ligne de date (D2) ; la troisième par la spécification : un profil éditorial se suit comme un autre (D6). Le réglage du 26 part avec lui : « Valider mes abonnés », éteint par défaut, le compte privé restant hors du chantier (D3).

**Demandé.** Suivre un créateur, avec la notion d'abonnés et d'abonnements sur le profil.

**Constat.** Rien n'existe. Deux contraintes du modèle : les profils éditoriaux du chantier 14 n'ont pas de compte, ils peuvent être suivis mais ne suivront personne et ne recevront rien ; et un blocage stocké sur le téléphone ne peut rien interdire à un abonné.

**Proposition.** Une table d'abonnements (abonné, suivi, accepté ou en attente), les compteurs sur le profil (21), les bentos des comptes suivis dans « La table », et le blocage qui retire l'abonnement.

**Son réglage de confidentialité part avec lui** (cf. chantier 26) : accepter d'être suivi par tous, ou seulement sur validation, appliqué par la base au moment de l'abonnement.

**À trancher quand on y arrive.**

- Un fil « Abonnements » séparé, ou un filtre de « La table » ?
- Des compteurs publics ?
- Suivre les profils éditoriaux ?

**Fait quand** : on suit un compte en un tap depuis son profil, ses nouveaux bentos arrivent dans le fil de ses abonnements, et un compte qui exige l'approbation voit les demandes et y répond.

---

## 24. Zone de notifications dans l'app

> **Spécifié et arbitré le 27 octobre 2026**, cf. [la spécification](./UX-24-ZONE-DE-NOTIFICATIONS.md), qui tient ses vingt-cinq décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, sur `feat/ux-24-zone-de-notifications`, **PR #103**, fusionnée le soir même, et **mis en service le 28 octobre** par Clément, après le 23 : DoD 13 sur 13, cf. §9 de la spécification. Les trois questions ci-dessous y sont tranchées par Clément : un cinquième onglet, « Notifs » (D1) ; les validations et refus d'items y entrent, avec les autres décisions de l'équipe (D2) ; 90 jours, rien n'étant recopié, donc rien à purger (D3, D4).

**Demandé.** Une zone de notifications dans l'app : un nouveau bento d'un compte suivi, un nouveau like ou commentaire sur un de ses bentos.

**Constat.** Rien n'existe, ni table ni Realtime. La cloche du back-office est un bouton sans action (`apps/admin/src/components/AppShell/Topbar.tsx:32-38`), sans rapport avec l'app.

**Proposition.** Une table de notifications (destinataire, type, auteur, cible, lue ou non), alimentée par la base au moment de l'événement : la même source que les push (17). Regroupement (« 12 personnes ont aimé ton bento »), pastille de non-lus, purge au-delà d'une durée à fixer. Lecture au retour dans l'app plutôt qu'en temps réel : Realtime n'est pas ouvert, et le plan gratuit le plafonne à 200 connexions simultanées.

**À trancher quand on y arrive.**

- Un onglet, ou une cloche en tête de « La table » ? Les libellés de la barre d'onglets se tronquent déjà sur Android (chantier 11).
- Les validations et refus d'items (18) y entrent-ils ?
- Combien de temps garder une notification ?

**Fait quand** : chaque like, commentaire et nouveau bento d'un compte suivi apparaît dans la zone, regroupé, avec un compteur de non-lus exact.

---

## 25. Comptes Instagram et TikTok

> **Spécifié et arbitré le 27 octobre 2026**, cf. [la spécification](./UX-25-COMPTES-INSTAGRAM-TIKTOK.md), qui tient ses vingt décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, sur `feat/ux-25-comptes-instagram-tiktok`, **PR #104**, fusionnée le soir même, et **mis en service le 28 octobre** par Clément, après le 24 : DoD 10 sur 10, cf. §8 de la spécification. Les trois questions ci-dessous y sont tranchées : le Popy reste le visage, aucune photo n'est importée (D19) ; un pseudo saisi est accepté sans vérification, l'écran ne disant jamais « vérifié », filtré, signalable et effaçable au back-office (D1, D6) ; rien n'est recopié de TikTok (D19).

**Demandé.** Associer son compte Instagram et son compte TikTok : photo de profil, et lien sur le profil.

**Constat côté plateformes**, documentation officielle relevée le 15 septembre.

- **Instagram n'offre plus rien aux comptes personnels.** L'API Basic Display s'est arrêtée le 4 décembre 2024. La seule restante, « Instagram API with Instagram Login », ne sert que les comptes professionnels (Business ou Creator), et l'ouvrir au public exige l'App Review de Meta et une vérification d'entreprise. Pour un compte personnel, le seul chemin conforme est un pseudo saisi à la main : sans photo, et sans preuve qu'il appartient à la personne.
- **TikTok le permet, sous conditions.** Login Kit donne la photo et le nom affiché (`user.info.basic`), le pseudo et le lien du profil (`user.info.profile`). Mais sa revue exige une app **déjà publiée** sur les stores et une vidéo de démonstration ; hors revue, dix comptes de test au plus. L'adresse de la photo semble signée, donc temporaire : à recopier chez nous.
- **Apple, règle 5.1.1** : pas de jeton de réseau social conservé hors de l'appareil, et un moyen de délier dans l'app. Lire le profil, puis jeter le jeton.
- **Apple, règle 4.8** : tant que ces comptes ne servent pas à se connecter, rien n'oblige à ajouter Sign in with Apple. C'est une lecture de la règle, pas une confirmation d'Apple.

**Constat côté app.** Le visage d'un compte est son Popy, dérivé du pseudo (`popy-avatar.ts`). Une photo importée est une image d'utilisateur, à modérer comme le reste (22).

**Proposition.** TikTok par Login Kit, la photo recopiée dans le Storage, le jeton jeté. Instagram par pseudo saisi, avec une connexion vérifiée pour les comptes professionnels seulement si l'App Review l'accepte. Délier efface photo et lien.

**Son réglage de confidentialité part avec lui** (cf. chantier 26) : la visibilité des liens Instagram et TikTok, appliquée par la base et non par l'écran.

**À trancher quand on y arrive.**

- La photo remplace-t-elle le Popy, ou s'y ajoute-t-elle ? Le Popy porte l'identité visuelle du produit.
- Instagram : accepter un pseudo non vérifié, donc qu'on puisse afficher @darkhifus sans l'être ?
- Garder une copie de la photo TikTok : les conditions développeur de TikTok interdisent de constituer des bases de profils (III.3.h), lecture juridique à faire.

**Fait quand** : quelqu'un relie son TikTok en quelques taps, son profil montre sa photo et un lien qui ouvre TikTok, délier efface les deux, et un lien masqué ne sort pas de l'API, vérifié à la clé anonyme.

---

## 27. Succès

> **Spécifié et arbitré le 27 octobre 2026**, cf. [la spécification](./UX-27-SUCCES.md), qui tient ses vingt-trois décisions, son plan en cinq lots et sa DoD. **Fait et recetté le même jour**, en cinq lots, sur `feat/ux-27-succes`, **PR #105**, fusionnée le soir même, et **mis en service le 28 octobre** par Clément, après le 25, ses 75 succès rattrapés : DoD 9 sur 9, cf. §7 de la spécification. Les trois questions ci-dessous y sont tranchées : les règles dans le code, en SQL, leurs textes dans l'app et le web, rien au back-office (D5, D20) ; publics, sur sa page, dans l'app et sur le web, et annoncés dans « Notifs » (D2, D14) ; rien qui ne coûte un vrai geste : un bento ne compte que publié, un item que validé par l'équipe, un abonné que d'un compte qui a un pseudo, et les j'aime n'entrent pas (D1, D7).

**Demandé.** Un système de succès, par exemple trois bentos complétés, ou dix fois le même item dans des bentos différents.

**Constat.** Rien n'existe. Les deux exemples supposent plusieurs bentos par compte (16) et un rythme d'éditions (13) : « dix fois le même item dans des bentos différents » demande au moins dix bentos, soit le principal et neuf semaines d'éditions.

**Proposition.** La règle de chaque succès écrite dans le code, son texte et son visuel éditables ; l'attribution faite par la base au moment du geste ; rétroactifs au lancement pour les comptes existants ; visibles sur le profil (21), annoncés par la zone de notifications (24). Les visuels : des Popys, par la direction artistique.

**À trancher quand on y arrive.**

- Des règles figées dans le code, ou paramétrables depuis l'administration ?
- Publics sur le profil, ou privés ?
- Ce qu'on accepte de laisser tricher, par exemple créer des bentos pour cumuler.

**Fait quand** : un succès se débloque au geste qui le mérite, s'affiche sur le profil, et les comptes existants reçoivent ceux qu'ils méritaient déjà.

---

## 30. Socle du design system v2

> **Ajouté le 28 octobre 2026**, de la refonte visuelle du même jour (cf. « La refonte visuelle du 28 octobre »). **Spécifié et arbitré le même soir**, cf. [la spécification](./UX-30-SOCLE-DESIGN-SYSTEM.md), qui tient ses décisions, D1 à D24 : le texte jusqu'à 200 %, les 39 composants transverses, les 72 icônes du dossier, `useTheme()` et NativeWind retiré, rendues par Clément en QCM ; un socle qui ne change aucun écran. **Fait et recetté du 28 au 30 octobre**, cinq lots, **PR #110 fusionnée le 30 octobre** : le socle posé sans changer aucun écran, prouvé au pixel aux trois appareils, ses 39 composants identiques à leurs aperçus et tenus à 200 % jusqu'à l'iPhone SE, DoD 12 sur 12. Le constat ci-dessous est celui de l'ajout.

**Demandé.** Implémenter la refonte visuelle de l'app avant la sortie (D1), en commençant par le système qu'elle décrit : tokens, polices, icônes, composants.

**Constat.** Aucun thème : 358 couleurs écrites en ligne, Bungee sur les boutons et les onglets, aucune bibliothèque d'icônes, ni avatar, ni champ, ni boîte de dialogue partagés (cf. « Ce que le code dit déjà »). Les Popys et Extenda sont déjà dans `packages/brand`, à l'identique ; `popy-diable.png` y est l'original, que le dossier n'a qu'en découpe provisoire.

**Proposition.** Un thème lu depuis `tokens.json`, le clair actif, le sombre présent et éteint (D3) ; Fredoka 500 et 600, Fredoka SemiCondensed Bold, Extenda et la police du système ; `phosphor-react-native` ; les composants reconstruits d'après leur `README.md`, leur `apercu.png` et `code-source/src/bundle.css`, chacun vérifié dans un écran de catalogue réservé au développement ; le mouvement réduit respecté ; les tests de règles étendus au système.

**À trancher quand on y arrive.**

- Le socle construit-il les 63 composants, ou seulement ceux de structure, d'actions, de saisie, de calques et de marque, chaque chantier d'écrans faisant les siens ?
- La taille de texte : le système veut 200 % (les boutons passent à la ligne dès 130 %, les titres de cases s'arrêtent à 130 %), l'app plafonne aujourd'hui à 140 % et 120 % (chantier 11).
- Le thème en contexte React ou en constantes ; NativeWind, installé et inemployé, gardé ou retiré.
- Bungee retirée de l'app : ses tests de métriques remplacés par ceux de Fredoka.
- La licence d'Extenda pour une app mobile, que la 1.1 embarque déjà pour ses titres. **Tranché le 1er décembre 2026** : Gasoek One, libre, remplace Extenda partout (D25 du 30).

**Fait quand** : les tokens clairs sont branchés, les polices et les icônes posées, chaque composant est identique à son aperçu au simulateur iPhone 17 Pro et à l'émulateur Pixel 8, et les tests de règles passent sur le système.

---

## 31. La coque et les moments de marque

> **Ajouté le 28 octobre 2026**, de la refonte visuelle du même jour. **Fait et recetté le 5 novembre**, fusionné le 26 novembre (PR #112). **Spécifié et arbitré le 30 octobre**, cf. [la spécification](./UX-31-COQUE-ET-MARQUE.md), qui tient ses décisions, D1 à D16 : l'app ouvre toujours Compose, quatre onglets quand Notifs est coupé, le bento vide construit au 31, la barre sur les écrans poussés avec leurs écrans, rendues par Clément en QCM ; la coque changée dans toute l'app, les écrans seulement les cinq du 31. Le constat ci-dessous est celui de l'ajout.

**Demandé.** La coque de l'app selon la refonte, puis ses écrans de marque.

**Constat.** La barre d'onglets range Compose en premier (`app/(tabs)/_layout.tsx`, 84 pt, Bungee 9 pt) ; les toasts tombent du haut, 3 s (`Toast.tsx`) ; le bandeau de mise à jour se pose sur l'en-tête (`UpdateBanner.tsx`) ; l'accueil, la mise à jour et la maintenance sont sur fond jaune (`YellowBg`, `AppBlocker`) ; l'icône d'app pose une petite Popy sur `#fbbf24`, et `app.json` ne donne aucune petite icône aux notifications Android.

**Proposition.** La barre : La table, Trouver, Compose au centre dans sa pastille, Notifs avec sa pastille de compte, Profil avec la Popy de la personne ; les toasts en bas, 4 s, 6 s avec une action, annoncés poliment ; le bandeau de mise à jour à sa place en haut ; les 6 écrans de marque, `p01` à `p03` et `m01` à `m03` ; l'icône d'app redessinée (une Popy plus grande, sur `yolk-500` à pois) et la petite icône Android des notifications, la silhouette blanche de Popy (`notification-icon-96.png`), qui partent avec la build de la 2.0.0.

**À trancher quand on y arrive** (tranchés le 30 octobre, D1 et D2 de la spécification).

- L'onglet d'arrivée : l'app ouvre aujourd'hui Compose, son premier onglet ; Compose au centre, ouvre-t-elle La table ?
- Quand l'interrupteur des notifications est éteint, Notifs disparaît (`href: null`) : à quatre onglets, où va Compose ?

**Fait quand** : la barre, les toasts et le bandeau suivent la maquette dans toute l'app, et les 6 écrans sont identiques à leur PNG au simulateur et à l'émulateur.

---

## 32. Composer et publier, refaits

> **Ajouté le 28 octobre 2026**, de la refonte visuelle du même jour. **Spécifié et arbitré le 5 novembre**, cf. [la spécification](./UX-32-COMPOSER-ET-PUBLIER.md), qui tient ses décisions, D1 à D19, dont les deux points à trancher ci-dessous : la page web garde ses dégradés (D1), les types du 15 ont un repli neutre, leur couleur restant à dessiner avant de les ouvrir (D5). **Fait et recetté du 5 au 28 novembre**, six lots, DoD 12 sur 12, fusionné le 30 novembre (PR #119) ; D19, prise à l'implémentation, garde l'image partagée dans les zones sûres des stories. Le constat ci-dessous est celui de l'ajout.

**Demandé.** Les parcours « Composer et chercher » et « Publier et partager » de la refonte.

**Constat.** Le composer tient en un fichier de 1 000 lignes ; une case prend une teinte tirée de son item (`paletteKeyForItem`) et une puce texte en Bungee (`Tile.tsx`) ; publier et partager vivent dans le composer et la page d'un compte (`ShareImage`, view-shot).

**Proposition.** Les 17 écrans `c01` à `c10` et `u01` à `u07` ; chaque case prend la couleur, l'icône et la puce de sa catégorie ; l'image partagée au format story, 1080 × 1920 ; la célébration à la publication et au bento complet, des confettis de 600 ms et un retour haptique, une fois par événement.

**À trancher quand on y arrive.**

- Les palettes des cases sont partagées avec la landing : la page web d'un bento prend-elle les couleurs de l'app, ou garde-t-elle les siennes ?
- La refonte ne colore que les six cases : les types du 15 (jeux vidéo, livres, plats, activités) restent à dessiner avant d'entrer dans un bento.

**Fait quand** : les 17 écrans sont identiques à leur PNG au simulateur et à l'émulateur, l'image partagée comprise.

---

## 33. La table, les profils et le social, refaits

> **Ajouté le 28 octobre 2026**, de la refonte visuelle du même jour. **Spécifié et arbitré le 28 novembre**, cf. [la spécification](./UX-33-TABLE-PROFILS-ET-SOCIAL.md), qui tient ses décisions, D1 à D22 (la D21, les étiquettes d'un post gardées, rendue au lot 2 ; la D22, la barre d'onglets portée par la page d'un compte, au lot 4), dont les deux points à trancher ci-dessous : la pastille « Recherche » reste une étiquette décorative (D1) ; le message de blocage garde « depuis tes réglages », la liste des comptes bloqués existant déjà dans `app/settings.tsx` (D4). **Fait et recetté du 29 au 30 novembre**, sept lots, DoD 12 sur 12, fusionné le 30 novembre (PR #120). Le constat ci-dessous est celui de l'ajout.

**Demandé.** Les parcours « La table et Trouver », « Profils et bentos » et « Commentaires et pourquoi » de la refonte.

**Constat.** La page d'un compte tient en un fichier de 1 532 lignes, avec seize composants à elle ; les demandes d'abonnement posent « Accepter » et « Refuser » sous la ligne (`app/follows/[userId].tsx`) ; aucun avatar partagé.

**Proposition.** Les 26 écrans `t01` à `t07`, `r01` à `r15` et `s01` à `s04` ; « Accepter » et « Refuser » sur la ligne, comme « Retirer ».

**À trancher quand on y arrive.**

- Le rôle du bouton « Recherche » de l'en-tête de Trouver, gardé tel quel par la maquette.
- Le message de blocage renvoie à « tes réglages », mais aucun écran ne montre les comptes bloqués : à dessiner, ou le message à changer.

**Fait quand** : les 26 écrans sont identiques à leur PNG au simulateur et à l'émulateur.

---

## 34. Le compte, les notifications et les réglages, refaits

> **Ajouté le 28 octobre 2026**, de la refonte visuelle du même jour. **Spécifié et arbitré le 30 novembre**, cf. [la spécification](./UX-34-COMPTE-NOTIFS-ET-REGLAGES.md), qui tient ses décisions, D1 à D20, dont les deux points à trancher ci-dessous : la pilule « Notifications » reste une étiquette décorative (D1) ; les alertes du système sont remplacées partout, les confirmations en boîte dessinée, les erreurs en toast (D2). **Fait et recetté du 30 novembre au 1er décembre**, six lots, DoD 12 sur 12, fusionné le 1er décembre (PR #124) ; D21, prise au lot 5 et validée par Clément le même jour : sous une boîte, une feuille ou une modale, la notification reçue app ouverte reste au système. Le constat ci-dessous est celui de l'ajout.

**Demandé.** Les parcours « Garder et retrouver son compte », « Notifications » et « Réglages » de la refonte.

**Constat.** Les écrans du compte partagent leurs pièces (`account/AccountParts`) ; les confirmations passent par les alertes du système (19 `Alert.alert`) ; les réglages sont faits de lignes et d'interrupteurs propres à l'écran (`SettingSwitch`).

**Proposition.** Les 26 écrans `a01` à `a11`, `n01` à `n05` et `g01` à `g10` ; les confirmations de la maquette en boîte de dialogue dessinée, qui garde le focus ; la notification reçue app ouverte en bandeau, 4 s.

**À trancher quand on y arrive.**

- Le rôle du bouton « Notifications » de l'en-tête de « Quoi de neuf ? », gardé tel quel par la maquette.
- Les alertes du système remplacées partout par la boîte dessinée, ou seulement là où la maquette la montre.

**Fait quand** : les 26 écrans sont identiques à leur PNG au simulateur et à l'émulateur, et aucune confirmation de la maquette ne passe plus par une alerte du système.

---

## 29. La dette de recette sur appareil

> **Spécifié et préparé le 27 octobre 2026**, cf.
> [la spécification](./UX-29-RECETTE-DE-SORTIE.md) : la liste ci-dessous,
> rassemblée avec ce que les spécifications laissaient à l'appareil sans le
> verser ici, dédoublonnée et rangée en sept passes, 54 points, plus ceux que
> versent les chantiers de la refonte (30-a et b, 31-a à c) ; ce qui
> demande une édition ou un second bento en production, après le plancher
> de version (D15). Les fiches des stores, les notes de version, la 2.0.0
> et une répétition de la build de release y sont aussi. **La liste de
> référence est désormais le §4 de la spécification**, et elle se coche sur
> la page « Mes tâches Bento Pop ». **Fusionné le soir même** (PR #106), et
> l'étape 1 de l'ordre de sortie, les mises en service, faite le 28 octobre.
> **La sortie attend aussi la refonte visuelle**, décidé le 28 octobre (D25
> de la spécification) : les chantiers 30 à 34 passent avant la répétition,
> et leurs écrans refaits par la même recette sur appareil. **La refonte
> livrée le 1er décembre** (PR #124), **la répétition refaite le même jour**
> (§8.2 de la spécification), sans défaut bloquant : la release iOS et
> Android, installée par-dessus une build de développement et à neuf,
> jusqu'à la page publique. Le correctif du plantage au rechargement
> (PR #130) et Gasoek One (PR #131) faits le même après-midi, la répétition
> refaite sur l'ensemble des PR #127 à #131 ; reste la build de production,
> lancée par l'agent sur le feu vert de Clément.
>
> **Ouvert le 16 septembre 2026**, à la fin du chantier 16. Chaque chantier a
> laissé derrière lui un ou deux points qu'il n'a pas pu vérifier autrement que
> par le calcul ou au simulateur. Pris un par un, chacun se remet à plus tard
> sans dommage ; rassemblés, ils font une liste qu'on peut parcourir en une
> session avec deux téléphones sur la table.

**Demandé.** Ne plus laisser de « reste à faire sur appareil » s'accumuler à la
fin de chaque chantier.

**Constat.** Au 16 septembre, cinq chantiers en portent.

### Du chantier 21, profil

> **Versé le 24 octobre 2026**, au lot 6 : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §8 et §10 de
> [la spécification](./UX-21-PROFIL.md).

- **VoiceOver et TalkBack à la voix** sur un bento de la liste d'un compte,
  un seul arrêt annoncé par son titre puis sa date ; sur le crayon
  « Modifier le profil » ; sur la grille des Popys, le sien dit
  « sélectionné » ; et la phrase sous le champ du pseudo, « Libre. » ou
  « Déjà pris. », qu'aucun lecteur n'annonce encore d'elle-même. Les arbres
  d'accessibilité le disent, pas encore la voix.
- **Un lien partagé avant un changement de pseudo**, en production, la
  migration appliquée : dans iMessage et WhatsApp, son aperçu ; ouvert, la
  landing en 308 vers le nouveau pseudo, et l'app par le lien universel,
  qui remplace l'adresse.
- **La mise à jour depuis la 1.1**, sur un téléphone qui bloquait des
  comptes : les blocages repris au premier lancement, rattachés à leur
  compte. Le simulateur l'a montré sur une clé posée à la main.
- **Un changement de pseudo entre deux téléphones** : l'un change, l'autre,
  qui le bloquait, ne le voit toujours pas, et le retrouve sous son nouveau
  pseudo dans ses réglages.
- **L'onglet Profil sur un vrai iPhone SE**, la boîte à son plancher et sa
  moitié basse sous les boutons au repos : à juger en main, cf. les suivis
  de la spécification.

### Du chantier 20, recherche « match » par bento

> **Versé le 23 octobre 2026**, au lot 5 : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §9 et §10 de
> [la spécification](./UX-20-MATCH-PAR-BENTO.md). La latence de
> `bento_matches` par l'API, d'abord versée ici, est mesurée depuis le
> 24 octobre, la migration appliquée : 57 ms au p50.

- **VoiceOver et TalkBack à la voix** sur la pastille « Mêmes goûts » et sur
  une ligne de l'écran : un seul arrêt, le libellé lu en entier, tous les
  items communs compris. Les arbres d'accessibilité le disent, pas encore la
  voix.
- **Le réglage entre deux téléphones** : l'un se retire de la recherche,
  l'autre ne le trouve plus ni dans « Trouver » ni parmi ses mêmes goûts,
  puis le retrouve une fois le réglage rallumé.
- **Un bento mis en avant d'un compte retiré**, sur bento-pop.com : `noindex`
  et absent du sitemap, quelques minutes après le changement.

### Du chantier 19, émissions et podcasts dans « La table »

> **Versé le 23 octobre 2026**, au lot 4 : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §8 et §10 de
> [la spécification](./UX-19-EPISODES-LA-TABLE.md).

- **Le tap avec les apps installées**, sur un vrai iPhone et un vrai
  Android : une émission ouvre l'app YouTube, un podcast l'app Spotify,
  Deezer ou Apple Podcasts ; sans l'app, le navigateur. Le simulateur n'a
  que Safari, l'émulateur que l'app YouTube.
- **VoiceOver et TalkBack à la voix** sur une carte : un seul arrêt, le
  libellé lu en entier, le rôle « lien », rétabli le 24 octobre, et
  l'indication du tap. Les arbres d'accessibilité d'iOS le disent, et le
  journal de TalkBack à l'émulateur, « Link » sur les 41 cartes ; la voix
  elle-même reste à entendre.
- **Les épisodes en production**, en build de production sans
  `EXPO_PUBLIC_LANDING_URL`, donc vers bento-pop.com : la route y rend ce
  que montrent les pages publiques.
- **Un épisode publié dans le back-office à une date proche**, absent puis
  présent dans la minute qui suit sa date, sans nouvelle version de l'app :
  le « fait quand » de la roadmap, de bout en bout.
- **Le fil sur réseau mobile**, avec ses vignettes, celles de YouTube et
  celles du site, de 78 à 166 ko, en build de production.

### Du chantier 8, signaux de retour

> **Versé le 23 octobre 2026**, au lot 5 : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §8 et §10 de
> [la spécification](./UX-08-SIGNAUX-DE-RETOUR.md).

- **Le rappel sur un vrai iPhone et un vrai Android**, en build de
  production : accepté la veille, reçu à 18 h sur iPhone, entre 18 h et
  19 h sur Android, l'écran verrouillé ; son tap, l'app fermée, ouvre le
  composer sur ce bento.
- **Le rappel après un redémarrage du téléphone**, programmé avant :
  Android le reprogramme au démarrage, ce que l'émulateur n'a pas montré.
  Et sur Android en économie d'énergie, la fenêtre d'une heure.
- **La boîte d'autorisation d'iOS ouverte par la question du rappel**, puis
  un refus : ni question ni lien ensuite.
- **Les visites depuis de vrais navigateurs**, sur bento-pop.com en
  production : Safari d'iPhone un jour, puis le lendemain sans l'avoir
  relancé, c'est le défaut corrigé au lot 5 ; les navigateurs intégrés
  d'Instagram et de TikTok. Et l'aperçu d'un lien dans iMessage et
  WhatsApp, qui ne doit rien compter.
- **La ligne de date et son compteur** sur iPhone SE avec un grand texte,
  vue seulement à la taille par défaut.

### Du chantier 18, publication automatique à la validation

> **Versé le 26 septembre 2026**, au lot 4 : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §10 de
> [la spécification](./UX-18-PUBLICATION-AUTOMATIQUE.md).

- **« Bento publié » sur un vrai iPhone et un vrai Android**, en build de
  production : valider depuis le back-office la proposition qui complète un
  bento, recevoir la notification, la taper, arriver sur la page publique du
  bento. Le tap sur Android se voit dès le lot 5b du chantier 17.

### Du chantier 17, notifications push

> **Versé le 23 septembre 2026**, au lot 5a : ce que le simulateur et
> l'émulateur ne montrent pas, cf. §7.3 et §10 de
> [la spécification](./UX-17-NOTIFICATIONS-PUSH.md).

- **La réception sur un vrai iPhone et un vrai Android**, en build de
  production : c'est l'environnement de production d'APNs, qu'aucune build de
  développement ne touche. Valider un item depuis le back-office, recevoir la
  notification en moins d'une minute, la taper.
- **L'écran verrouillé** : la notification s'y affiche, et son tap mène au bon
  écran une fois le téléphone déverrouillé.
- **« Ouvrir les réglages » sur iOS**, dans la section Notifications du profil
  quand l'autorisation est refusée : au simulateur iOS 26.4, il arrive à la
  racine des Réglages et non sur la fiche de l'app.
- **Une désinstallation réelle et son `DeviceNotRegistered`**, si la recette
  du lot 5b ne l'a pas vu : Expo ne promet aucun délai.

### Du chantier 16, plusieurs bentos par compte

- **La matrice sur iPhone SE et Pixel 8.** Elle n'a tourné que sur iPhone
  17 Pro. Ce sont les écrans courts, donc ceux où la bande de sélection du
  composer et celle de la page publique peuvent faire passer la boîte sous le
  bouton. Le modèle de géométrie les couvre par le calcul, et un test vérifie
  que l'écart au bouton ne descend jamais sous son minimum, mais le calcul
  n'est pas le pixel : c'est exactement ce raisonnement qui avait manqué la
  première version de la bande, posée sous la grille et invisible au repos.
- **Un signalement depuis un bento secondaire**, jusqu'au lien de modération du
  back-office, pour voir que `target_bento_id` mène bien au bento signalé et
  non au principal du compte.
- **Le partage d'un bento secondaire dans deux messageries**, pour vérifier que
  l'aperçu montre ce bento-là. Le HTML et l'image sont produits par deux
  requêtes séparées : c'était le défaut mesuré en §4.6 de la spéc, corrigé,
  jamais vu à l'œil.
- **La reprise d'un brouillon sur un appareil réel**, et son sort quand
  `signInAnonymously` échoue. C'est le cas du rejet App Store 2bf822e0, et le
  chantier 9 l'a transformé en chemin qui marche : à vérifier en coupant le
  réseau au premier lancement.
- **La création d'un bento secondaire depuis le back-office**, reportée par
  Clément le 16 septembre. Le code existe (`addBentoToAccount`) et la recette
  de bout en bout l'attend.

### Des chantiers 28, 22, 12, 23, 24, 25 et 27

> **Versé le 27 octobre 2026**, à la livraison du 27 : chacun de ces
> chantiers renvoyait au 29 ce que le simulateur et l'émulateur ne montrent
> pas, sans que cette liste le porte encore. Ce qui suit reprend leurs
> spécifications, rien de plus.

- **Pour tous** : la voix de VoiceOver et de TalkBack sur leurs écrans
  neufs. Les rôles et les libellés ont été relus par `idb` et `uiautomator`,
  jamais à l'oreille.
- **28, compte récupérable** : un vrai code reçu par Resend, depuis
  `auth.bento-pop.com`, et le compte retrouvé sur un second téléphone ; les
  fiches de confidentialité de l'App Store et de Google Play, à mettre à jour
  à la soumission, pour l'adresse email facultative.
- **22, likes et commentaires** : un vrai mail de modération reçu par Resend,
  depuis `moderation.bento-pop.com` ; la classification d'âge dans App Store
  Connect, qu'un fil mettant en avant le contenu des utilisateurs, « La
  table », fait monter (§1 de sa spécification).
- **12, pourquoi** : le vrai mail d'un pourquoi signalé, par Resend. Relevé en
  chemin, hors du 12 : à 200 % sur Android, « AROUND THE WORLD » se coupe dans
  sa case, et changer la taille du texte écran ouvert redémarre l'activité
  Android, qui perd un champ non enregistré.
- **23, suivre un compte**, **24, notifications** et **27, succès** : leurs
  parcours sur deux vrais téléphones, suivre et valider une demande, la zone
  « Notifs » et sa pastille, gagner « Premier bento » en publiant.
- **25, réseaux** : Instagram et TikTok ouverts pour de vrai depuis les
  glyphes de la ligne de date, leurs apps étant absentes des simulateurs.

### Des chantiers précédents

- **1** : la QA appareil de la page web publique.
- **2** : la fluidité du fil sur appareil réel, en build de production.
- **3** : l'haptique et VoiceOver sur la recherche d'item.
- **11**, les cinq points de son §7.3 : haptique, VoiceOver et TalkBack sur un
  parcours complet, fluidité du fil sur build de production, aperçus de partage
  dans deux messageries, démarrage en mode avion.

### Ce qui rendrait la dette inutile

~~À arbitrer quand on y arrive : est-ce qu'un chantier peut être déclaré terminé
avec une dette d'appareil, ou est-ce que la recette d'appareil devient une
condition de fusion ? La deuxième réponse coûte une demi-journée par chantier
et supprime cette liste.~~ **Tranché le 17 septembre 2026 : la recette sur
appareil se fait seulement à la sortie.** Un chantier se fusionne après sa
recette au simulateur et à l'émulateur, et ce qui demande un vrai téléphone
s'ajoute à cette liste.

**Décidé le même jour : ce chantier devient la recette de sortie**, un parcours
complet de tous les chantiers sur iPhone et Android, en build de production,
juste avant la soumission. La sortie store unique attend que la liste soit
vide.

**Fait quand** : la liste est vide, et la recette de sortie est passée sur iPhone et Android en build de production.

---

## 35. Réclamer un profil invité, et le tampon d'invité

> **Ajouté, spécifié et arbitré le 1er décembre 2026, fait et recetté le même jour, en service le 2 décembre, l'app comprise depuis la 2.0.0 du 6 décembre, les codes ouverts le 7**, cf. [la spécification](./UX-35-RECLAMER-UN-PROFIL-INVITE.md), qui tient ses décisions, D1 à D27, dont D1 à D8 rendues par Clément en QCM, et sa mise en service (§9.7). **Il ne retient pas la sortie store** (D26, confirmée par Clément le même jour) : tout ce qu'il change dans l'app est en JavaScript, et devait partir par une mise à jour à distance après la 2.0.0, qui l'a finalement embarqué.

**Demandé.** Qu'un invité de l'émission récupère le profil et le bento que le back-office a composés pour lui (chantier 14), et que son passage dans l'émission se voie, comme la coche d'Instagram.

**Constat.** Un profil invité n'a pas de compte d'authentification, et un identifiant tiré au hasard ; un membre a toujours `users.id = auth.uid()`. La revendication avait été laissée hors du 14 (D2 du 14). L'étiquette « Invité » se tire de `kind`, qui ne survivrait pas à une réclamation.

**Proposition.** Un code tiré au back-office, saisi dans l'app à la première ouverture ou dans les réglages ; un compte gardé exigé ; le profil invité qui prend l'identifiant du compte, ses neuf clés en cascade, ou qui fusionne avec le profil déjà là ; un tampon Bento Pop collé au pseudo partout, porté par une colonne à part, qui ouvre une petite feuille.

**Fait quand** : un invité réclame son profil avec le code de l'équipe et retrouve bento, abonnés et adresse publique ; un membre fusionne sans rien perdre ; le tampon se voit partout où un pseudo s'affiche, dans l'app et sur le web.

---

## 36. Les articles du blog dans « La table », lus dans l'app

> **Ajouté, spécifié et arbitré le 2 décembre 2026**, cf. [la spécification](./UX-36-ARTICLES-LA-TABLE.md), D1 à D18, dont D1 et D2 rendues par Clément en QCM. **Lot 1, la landing, fait le même jour**, sur `feat/ux-36-articles-la-table`, D19 et D20 prises en écrivant les routes (§11.1 de la spécification). **Lot 2, le fil, fait aussi**, D21 et D22 prises en écrivant la carte (§11.2), la carte validée par Clément le même jour. **Lot 3, l'article, fait aussi**, D23 à D27 prises en écrivant l'écran (§11.3), l'écran validé par Clément le même jour. **Lot 4, la recette d'ensemble, fait aussi**, D28 à D30 prises en recettant (§11.4) : le chantier est fait et recetté, PR #158 fusionnée le même soir, les deux routes lues en production (§11.5 de la spécification) ; les vrais articles dans La table se voient sur les builds de test.

**Demandé.** « Intégrer les articles de blog clickable dans le feed « la table » : ouvrable in-app. »

**Constat.** Le blog vit depuis le 26 novembre, trois articles publiés au 2 décembre, dont deux résultats du Thermomètre. Le site n'a aucune API JSON pour le blog ; un article est un document Tiptap au format fermé, validé à l'écriture.

**Proposition.** Deux routes de lecture de la landing ; les articles à leur date dans « Tout le monde », sous une carte « Le blog » ; un écran d'article dessiné par l'app, chaque nœud rendu par le design system, les liens internes qui restent dans l'app, le partage par l'adresse du site.

**Fait quand** : les articles de la production à leur date dans La table, ouverts et lus dans l'app aux trois appareils, à 200 % et au lecteur d'écran, chaque nœud du format rendu, un nœud inconnu renvoyé au site.

---

## 37. Les podcasts écoutés dans l'app

> **Ajouté, spécifié et arbitré le 2 décembre 2026**, cf. [la spécification](./UX-37-PODCASTS-DANS-L-APP.md), D1 à D24, dont D1 à D3 rendues par Clément en QCM. **Planifié le 3 décembre** sur `feat/ux-37-podcasts` (§13 de la spécification), D25 à D27 rendues par Clément en QCM. **Fait et recetté le 5 décembre**, cinq lots (§14 de la spécification), D37 à D50 prises en chemin, dont le dessin du lecteur choisi par Clément (D38).

**Demandé.** « Afficher la miniature des podcasts dans le feed « la table ». Les podcasts deviennent ouvrable et écoutable in-app plutôt que d'ouvrir le site. »

**Constat.** 11 podcasts sur 23 n'ont pas de miniature, la route ne rendant que la miniature 16:9, sans repli. Le site héberge pourtant chaque fichier audio et une pochette carrée depuis le 24 septembre, servis par plages ; l'app n'a aucune bibliothèque audio.

**Proposition.** La pochette carrée en repli ; un écran du podcast avec son lecteur, un mini-lecteur au-dessus des onglets, la lecture en arrière-plan et l'écran verrouillé par `expo-audio`, la reprise là où on s'était arrêté. Les émissions gardent YouTube.

**Fait quand** : les 23 podcasts ont une image ; un épisode s'écoute, se met en pause, avance, change de vitesse et reprend, écran éteint compris, aux trois appareils ; aucune autorisation de micro dans l'app.

---

## 38. Le sondage de la semaine dans « La table »

> **Ajouté, spécifié et arbitré le 2 décembre 2026**, cf. [la spécification](./UX-38-SONDAGE-DE-LA-SEMAINE.md), D1 à D19, dont D1 et D2 rendues par Clément en QCM. **Planifié le même jour** sur `feat/ux-38-sondage-semaine`, empilé sur la branche du 36, D20 rendue par Clément en QCM (§12 de la spécification). **Fait et recetté le même jour**, quatre lots enchaînés en l'absence de Clément, à sa demande (§13) ; PR #159 fusionnée le même soir, la route en production (§13.6) ; la migration du site jouée par lui le 3 décembre (§13.7).

**Demandé.** « Dans la table, ajouter un petit bandeau fixe « Le sondage de la semaine » (fermable via une croix). Quand on clique dessus ça ouvre le sondage de la semaine et ça permet de voter. Le vote reste modifiable. Par contre quand on ferme le bandeau on le voit plus jusqu'au prochain sondage. »

**Constat.** Le sondage de la semaine est le Thermomètre de la page d'accueil du site : un seul en cours, publié au back-office, ses résultats en article à la clôture. On n'y vote que sur le site, par un cookie, sans retour possible.

**Proposition.** Le votant de l'app dans la base du site, rattaché à son compte ; deux routes de la landing qui vérifient le jeton de l'app ; un bandeau fixe sous les onglets, rangé par sa croix jusqu'au prochain sondage ; une feuille pour voter, voir les résultats et changer de réponse, réservée aux comptes gardés.

**Fait quand** : un compte gardé vote et change de réponse depuis l'app, un compte anonyme est mené à garder le sien, la croix range le bandeau jusqu'au sondage suivant, et l'article de résultats compte les votes de l'app.

---

## 39. « Mêmes goûts » : un item nommé, les autres comptés

> **Ajouté, spécifié et arbitré le 2 décembre 2026**, cf. [la spécification](./UX-39-MEMES-GOUTS-EN-COMMUN.md), D1 à D4, la D1 étant la règle de Clément. **Fait et recetté le même jour**, un lot, sur `feat/ux-39-memes-gouts`, DoD 4 sur 4.

**Demandé.** « Dans « même goût » s'il y a plusieurs valeurs marqué par exemple « Amixem et 2 autres en commun ». »

**Constat.** La ligne d'un compte nomme jusqu'à trois items avant de compter les autres, sur deux ou trois lignes. 10 paires de bentos sur 85 partagent plusieurs items.

**Proposition.** Le plus rare nommé, les autres comptés, dès deux items ; le lecteur d'écran lit toujours tout.

**Fait quand** : « Amixem et 1 autre » et « Amixem et 2 autres en commun » affichés aux trois appareils, tous les items lus au lecteur d'écran.

---

## 40. Les push des abonnés, des j'aime et des commentaires

> **Ajouté, spécifié et arbitré le 2 décembre 2026**, cf. [la spécification](./UX-40-PUSH-SOCIAUX.md), D1 à D20, dont D1 à D3 rendues par Clément en QCM. **Lot 1, la base, fait le même jour**, sur `feat/ux-40-push-sociaux`, D21 à D25 prises en l'écrivant (§11.1 de la spécification). **Lot 2, le back-office, fait le même jour**, D26 rendue par Clément en QCM et D27 prise en l'écrivant (§11.2). **Lot 3, l'app, fait le même jour**, recetté avec le vrai Expo au simulateur et à l'émulateur, D28 à D31 prises en l'écrivant (§11.3). **Lot 4, la recette d'ensemble, fait le même jour** (§11.4). **En service le même jour** : la migration jouée en production, la PR #156 fusionnée, le back-office redéployé, DoD 8 sur 8.

**Demandé.** « Est-ce que pourrait ajouter des push notifications pour les abonnements, les likes et les commentaires ? »

**Constat.** L'onglet Notifs dit tout cela, mais rien ne sonne : les chantiers 22, 23 et 24 avaient laissé le push de côté. L'envoi du 17 ne connaît que les items et les éditions, deux interrupteurs par téléphone, et ne sollicite l'autorisation qu'à la proposition d'un item.

**Proposition.** Cinq sortes de push, abonné, demande, j'aime, commentaire, publication d'un compte suivi, envoyées par le back-office au moment du geste ; les j'aime regroupés à un par bento et par heure ; un journal qui dédoublonne ; quatre interrupteurs allumés ; une carte dans Notifs pour autoriser les notifications ; le tap qui va droit à sa cible.

**Fait quand** : chaque sorte reçue et tapée au simulateur et à l'émulateur, le rythme des j'aime éprouvé, rien vers soi, entre comptes bloqués ou pour un geste défait, la migration en production et le back-office redéployé.

---

## 41. Compiler l'app iOS avec Xcode 27

> **Ajouté le 5 décembre 2026**, sur l'avertissement d'Apple reçu avec la build iOS 20 et la demande de Clément de l'inscrire ici. À faire après la sortie, ou avant elle si elle glisse en mars 2027 ; en tout cas avant le premier envoi iOS d'avril 2027.

**Constat.** Apple a accepté la build iOS 20 (2.0.0), avec un avertissement (ITMS-90725) : elle est compilée avec le SDK d'iOS 26.5, et à partir d'avril 2027, App Store Connect refuse tout envoi iOS qui ne l'est pas avec le SDK d'iOS 27, donc avec Xcode 27 ou plus. Faute de champ `image` dans `eas.json`, EAS prend l'image de notre SDK d'Expo, `sdk-57`, soit `macos-tahoe-26.5-xcode-26.6`. Les images en Xcode 27 existent déjà : `macos-tahoe-26.6-xcode-27.0`, `27.1` (alias `latest` et `sdk-58`) et `27.2` (relevé le 5 décembre dans la documentation d'EAS). Le piège, signalé par Expo : une app du SDK 57 compilée sous Xcode 27 ne se lance sous iOS 27 qu'avec le cycle de vie par scènes d'UIKit, que l'app n'active pas (`ios.enableSceneSupport` d'`expo-build-properties`, absent au 5 décembre).

**Proposition.** Deux voies, à trancher à la planification :

- monter au SDK 58 d'Expo, fait pour Xcode 27 (effort M, avec les pièges des montées précédentes) ;
- ou rester au SDK 57, poser l'image en Xcode 27 dans le profil `production` et activer les scènes par `expo-build-properties` (effort S).

**Fait quand** : une build de test compilée sous Xcode 27 passe chez Apple sans l'avertissement ITMS-90725, et se vérifie sous iOS 27 et iOS 26 : lancement, retour au premier plan, liens profonds, notifications, lecture d'un podcast en arrière-plan.

---

## 50. Récupérer un compte perdu avec un code de l'équipe

> **Demandé, arbitré, développé et mis en service le 13 décembre 2026**, cf. [la spécification](./UX-50-RECUPERER-UN-COMPTE.md), D1 à D8, dont D1 à D3 rendues par Clément en QCM. Les textes de l'app écrits pour ce cas partent avec la 2.5. Les numéros 42 à 49 sont à [la collection de la 2.5](./ROADMAP-2-5-COLLECTION.md).

**Constat.** Un compte que son membre n'a pas gardé par une adresse tient à son téléphone : 89 membres sur 101 au 13 décembre. L'app réinstallée, il est perdu pour lui comme pour l'équipe.

**Proposition.** Le code du chantier 35, ouvert aux membres : tiré dans Utilisateurs, saisi dans l'app au même endroit, valable 7 jours. Le compte revient tel quel ; un profil refait entre-temps s'y fond. Un compte gardé n'a pas de code, il se retrouve par son adresse.

**Fait quand** : un membre qui a perdu son compte le retrouve par un code tiré au back-office, avec et sans profil refait ; la migration en production et le back-office redéployé.

---

## 51. Mon Bento Pop en version web

> **Ajouté le 14 décembre 2026**, à la demande de Clément, planifié et arbitré le même jour, cf. [la spécification](./UX-51-VERSION-WEB.md). **En ligne depuis le 15 décembre 2026** sur <https://app.bento-pop.com>. Le constat ci-dessous est celui d'avant.

**Demandé.** « Activer - Développer Mon Bento Pop version web (desktop et mobile). »

**Constat.** Le site montre déjà des pages de l'app en lecture : un compte et ses bentos, une boîte complète, une vignette, un échange. Composer, aimer, commenter ou suivre demande l'app. Or celle-ci a une version web en sommeil : `react-native-web` est installé, `pnpm --filter @bento-pop/mobile dev:web` la lance, et `expo export --platform web` la compile sans erreur (essai du 14 décembre sur `main`, 4,1 Mo de JavaScript, 1 Mo compressé). Elle n'a jamais été mise en ligne ni recettée. Relevé dans le code, pas encore à l'écran :

- **personne ne peut entrer.** Le captcha ne s'affiche pas sur le web (`Captcha.tsx`), alors que la production l'exige depuis le 6 décembre pour créer un compte comme pour recevoir un code de connexion ;
- **le site refuse les autres adresses.** Aucune de ses routes ne pose d'en-tête CORS : servie ailleurs que sur `bento-pop.com`, sous-domaine compris, l'app web n'aurait ni articles, ni podcasts, ni sondage, ni newsletter ;
- **la collection reste cachée** : son interrupteur lit la version du store, qu'un navigateur n'a pas ;
- les notifications push sont coupées, et le partage en image devient un partage de lien ;
- les écrans sont dessinés pour un téléphone : le fil est plafonné à 420 points, rien ne profite d'un écran large.

**Le compte est le vrai sujet.** Un compte anonyme tient au stockage du navigateur, que Safari efface au bout de sept jours sans visite. Et un membre ne retrouve son compte sur le web que s'il l'a gardé par une adresse : 89 sur 101 ne l'avaient pas fait au 13 décembre.

**Proposition.** Partir de la version web de l'app plutôt que la réécrire dans le site : un seul code, les mêmes règles. À trancher à la planification :

- l'adresse : un chemin de `bento-pop.com`, qui évite le blocage ci-dessus, ou un sous-domaine ;
- le périmètre de la première version : toute l'app, ou La table, Trouver, le profil et Compose d'abord ;
- le compte : anonyme comme dans l'app, ou une adresse demandée dès le premier bento ;
- la mise en page sur ordinateur, à dessiner avant de coder, et que le 52 reprendra ;
- ce que deviennent les pages publiques du site, qui portent le référencement et les aperçus de liens : elles restent, l'app web y renvoie.

**Fait quand** : sur Chrome, Safari et Firefox, à largeur de téléphone et d'ordinateur, un nouveau venu compose et publie son bento, un membre retrouve son compte par son adresse, et tout se fait au clavier ; les liens des pages publiques et l'ouverture de l'app installée marchent comme avant.

---

## 52. Mon Bento Pop sur tablette

> **Ajouté le 14 décembre 2026**, à la demande de Clément. Ni planifié ni arbitré.

**Demandé.** « Mon Bento Pop version tablette (iPadOS et Android). »

**Constat.**

- **iPad** : l'app ne le prend pas en charge (`supportsTablet: false`). Elle s'y installe comme une app d'iPhone, dans une fenêtre de téléphone.
- **Android** : elle s'installe sur tablette, verrouillée en portrait. Debout, le fil tient dans une colonne de 420 points au milieu de l'écran ; couchée, l'app tourne dans une fenêtre de 600 × 800 (émulateur `Pixel_Tablet`, [`RECETTE-MOBILE.md`](./RECETTE-MOBILE.md)).
- **Le verrou portrait ne tient plus partout** : à partir d'Android 16, une app qui vise l'API 36, notre cas, voit ce verrou ignoré sur les écrans d'au moins 600 points de large. Une exemption existe, que nous ne posons pas, et Google annonce sa fin avec l'API 37. L'app tourne donc sans doute déjà en paysage sur ces tablettes, sans qu'on l'ait regardée : à vérifier en premier, même avant le chantier.

**Proposition.** Une vraie mise en page de tablette, en portrait et en paysage, reprise du grand écran du 51 : le fil et le bento à la bonne taille, la barre d'onglets, les feuilles et les fenêtres adaptées. Puis l'iPad allumé, avec le partage d'écran. À trancher à la planification :

- les écrans à refaire pour la tablette et ceux qui restent une colonne centrée ;
- Android et iPad ensemble, ou Android d'abord, l'app y étant déjà installable.

**À savoir avant de partir.** Allumer l'iPad est une décision sans retour : des développeurs rapportent qu'Apple refuse ensuite une mise à jour qui le retire. Elle demande aussi des captures d'iPad sur la fiche de l'App Store, et une nouvelle build : rien de tout cela ne part à distance.

**Fait quand** : sur un iPad et une tablette Android, en portrait, en paysage et en écran partagé, aucun écran n'est étiré, coupé ni en fenêtre de téléphone, à 100 et 200 % de taille de texte ; les écrans de téléphone restent identiques au pixel ; les fiches des deux stores portent leurs captures de tablette.

---

## 53. En savoir plus sur une case

> **Ajouté le 14 décembre 2026**, sur un retour reçu sur le Discord, et demandé par Clément pour la 2.5. **Livré le 15 décembre 2026**, cf. [la spécification](./UX-53-SAVOIR-PLUS-CASE.md). Arbitré autrement que la proposition ci-dessous : pas de recherche web ni d'invitation à toucher, mais deux phrases écrites par l'équipe sur chaque fiche. Le constat ci-dessous est celui d'avant.

**Demandé.** Pouvoir toucher une case pour en savoir plus : devant un nom d'artiste inconnu dans un bento, on voudrait savoir qui c'est.

**Constat**, relevé le 14 décembre dans le code et en base.

- **Une case ne se touche que dans Compose.** Dans La table et sur la page d'un compte, les cases ne réagissent pas.
- **Le catalogue sait peu de choses** d'un item : titre, sous-titre, année, image, type. Sur 1 467 items validés, 263 n'ont même pas de sous-titre, et aucun écran ne montre de description.
- **146 items sur 1 467 sont reliés à une source publique** (MusicBrainz, TMDb, Wikidata, OpenStreetMap) ; les autres viennent de l'équipe et des membres, sans lien. Parmi eux, 73 gardent en base une courte description de TMDb ou de Wikidata, jamais montrée : 5 % du catalogue, trop peu pour s'appuyer dessus.
- **Trouver sait déjà chercher les bentos qui contiennent un item** (chantier 6).

**Proposition.** Toucher une case ouvre une petite feuille : l'image en grand, le titre, le sous-titre, l'année, le pourquoi de l'auteur s'il en a écrit un, « Dans 12 bentos » qui mène à Trouver, et « Chercher sur le web » qui ouvre le navigateur. La recherche web marche pour tous les items sans rien écrire ni payer, et respecte la règle du catalogue interne : un lien n'est pas une API. À trancher à la planification :

- le lien : une recherche web pour tous, ou la page de la source quand elle existe ;
- un mot de l'équipe sur certains items, écrit au back-office, ou rien de plus ;
- où la case se touche : la page d'un bento seulement, ou aussi dans La table, où toucher un post ouvre déjà ce bento ;
- « Ajouter à mon bento » depuis la feuille, ou plus tard ;
- la page publique du site et la version web (51), en même temps ou après.

**Fait quand** : sur la page d'un bento, toucher n'importe quelle case dit ce que c'est et donne un moyen d'en savoir plus en un geste, y compris pour un item sans sous-titre ni source ; au lecteur d'écran, chaque case se lit et s'ouvre ; Compose garde son geste.

---

## 54. Voir qui a aimé son bento

> **Ajouté le 14 décembre 2026**, sur un retour reçu sur le Discord, et demandé par Clément pour la 2.5. **Arbitré, codé, recetté et fusionné le 15 décembre 2026**, cf. [la spécification](./UX-54-QUI-A-AIME.md), éteint jusqu'à la 2.5. Quatre choix de Clément, qui corrigent la proposition ci-dessous : les j'aime déjà donnés se nomment aussi (D3) ; les membres sont prévenus par la politique de confidentialité seule, en ligne depuis le 15 décembre (D4) ; Notifs et le téléphone gardent le nombre, et la ligne de Notifs ouvre la liste (D10) ; le dessin du cœur ne change pas (D14). En bas de liste, une ligne unique compte ceux qui ne paraissent pas, sans dire pourquoi (D7, D16). Le constat ci-dessous est celui d'avant.

**Demandé.** Pouvoir voir qui a aimé son bento. Aujourd'hui, le cœur de son propre bento ne se touche pas.

**Constat.**

- **C'est voulu, pas un oubli.** Le chantier 22 a décidé que le nombre est public et la liste non (D5), le 24 qu'un j'aime ne nomme personne dans Notifs (D7). Sur son propre bento, le cœur montre le nombre sans se toucher.
- **C'est promis aux membres.** La politique de confidentialité dit : « Le nombre est visible des autres, la liste des personnes non », et « Un j'aime n'y dit jamais qui l'a donné ».
- **La base sait déjà tout** : chaque j'aime garde son compte et sa date (48 au 14 décembre). Rien à collecter de plus.
- **Aimer est ouvert aux comptes sans pseudo** : certains j'aime n'auront pas de nom à montrer.

**Proposition.** Toucher le cœur de **son** bento ouvre une feuille en bas de l'écran (demande de Clément) avec ceux qui l'ont aimé, leur Popy et leur pseudo, chacun menant à son compte. Cette liste reste fermée aux autres, qui ne voient que le nombre. À trancher à la planification :

- les j'aime déjà donnés l'ont été sous la promesse d'anonymat. Recommandé : ils restent dans le nombre, sans nom, et seuls ceux donnés après le changement se nomment ;
- prévenir les membres du changement : une ligne dans « Quoi de neuf ? », ou un mot au premier cœur donné ;
- les comptes sans pseudo : « et 3 personnes sans pseudo » en bas de liste ;
- Notifs et les push (40) : nommer aussi (« @pseudo a aimé ton bento »), ou garder le nombre ;
- un réglage pour aimer sans être nommé, ou non.

**À savoir avant de partir.** L'ordre compte : la politique de confidentialité change d'abord, l'app ensuite. Un compte bloqué, dans un sens ou dans l'autre, ne paraît pas dans la liste.

**Fait quand** : le propriétaire d'un bento ouvre la liste depuis son cœur et va sur le compte de quelqu'un ; personne d'autre ne peut la lire, contrôlé en base ; aucun j'aime d'avant le changement n'est nommé sans que ce soit décidé ; la politique de confidentialité dit ce que fait l'app.

---

## 55. Le thème sombre

> **Ajouté le 15 décembre 2026**, sur un retour reçu sur le Discord, jugé « très pertinent aussi bien pour l'app mobile que web » par Clément, qui décide le même jour qu'il part **avec la 2.5** : la build de production l'attend.
>
> **Arbitré sur quatre planches, codé et recetté le même jour**, pas encore fusionné. Décisions, fonctionnement et vérifications : [UX-55-THEME-SOMBRE.md](./UX-55-THEME-SOMBRE.md). Ce qui suit est l'état des lieux d'avant le code.

**Demandé.** Un thème sombre, s'il n'existe pas déjà dans les réglages.

**Constat.** Il n'existe pas, mais il est préparé depuis le [chantier 30](#30-socle-du-design-system-v2).

- **Les couleurs sont prêtes.** Chaque couleur du design system a sa valeur sombre, ombres comprises, choisie nulle part : D3 de la refonte l'avait gardée pour après la sortie. Environ 120 fichiers de l'app lisent déjà leurs couleurs dans le thème.
- **Un essai forcé, le 15 décembre**, sur la version web et contre une base locale, trois lignes changées puis retirées : 20 écrans regardés à largeur de téléphone et d'ordinateur se lisent sans retouche, de La table aux Réglages.
- **Les écrans jaunes ne tiennent pas.** Leur fond reste jaune et leurs textes passent en crème : 1,8:1 pour un titre, 1,1:1 pour un texte, quand il en faut 3 et 4,5. Neuf fichiers d'écrans sont concernés : l'accueil et la mécanique du premier lancement, la page introuvable, un podcast, l'app bloquée, l'ouverture d'une capsule, un code, un échange conclu. Ces écrans ont tous le même fond, `Screen tone="brand"` : leur garder le thème clair devrait suffire.
- **La barre d'état est figée** en icônes noires pour toute l'app (`app/_layout.tsx`) : sur un fond noir, l'heure et la batterie ne se verraient plus.
- **L'app est verrouillée en clair** (`userInterfaceStyle`), un réglage inscrit dans la build : la version des stores ne peut pas suivre le téléphone par simple mise à jour à distance.
- **Pas regardés dans cet essai**, vus depuis à la recette : la collection, l'échange, les articles, le lecteur de podcasts. Reste l'app sur un vrai iPhone et un vrai Android.

**Proposition.** Un réglage « Apparence » dans Réglages, à trois choix : comme le téléphone, clair, sombre. La version web suit le même code et le même réglage, qui s'y lit dans le navigateur. Tranché le 15 décembre :

- le choix de départ : « comme le téléphone » ;
- les écrans jaunes : jaunes dans les deux thèmes, comme la marque ;
- le site `bento-pop.com` : hors de ce chantier, sauf demande. Il a ses propres couleurs, et les pages publiques des bentos sont les siennes.

**À savoir avant de partir.**

- **Ne changent pas en sombre** : les Popys, les vignettes, l'image d'un bento partagé, et le QR code, qui reste noir sur blanc pour être lu. 144 couleurs fixes dans 40 fichiers sont à relire une par une, pour savoir lesquelles sont voulues.
- **L'ouverture ne doit pas clignoter** : sur le web, la page est peinte avant l'app ; la couleur du navigateur et de l'écran de démarrage est le jaune de la marque dans les deux thèmes.
- Les écrans sombres se montrent à Clément avant le code, et se comparent au pixel en clair : le thème clair ne doit pas bouger.

**Fait quand** : dans l'app et sur la version web, on choisit son apparence dans Réglages et elle est gardée ; « comme le téléphone » change sans relancer l'app ; chaque écran se lit dans les deux thèmes, contrastes mesurés ; le clair est identique au pixel à aujourd'hui.

---

## Hors périmètre de cette roadmap

Reste hors scope tant que ce n'est pas explicitement demandé : auth avec mot de passe, messagerie, internationalisation.

**Sortis de cette liste le 15 septembre 2026**, parce que l'équipe les a demandés : les commentaires sur les bentos des autres (chantier 22) et plusieurs bentos par utilisateur (chantier 16). Le « claim » de compte en sort aussi, sans mot de passe : c'est le chantier 28, ajouté le même jour.

**Sorti de cette liste le 15 décembre 2026** : le thème sombre, que la refonte visuelle avait remis à après la sortie (D3). C'est le [chantier 55](#55-le-thème-sombre).
