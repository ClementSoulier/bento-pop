# Chantier 42 · Les succès visibles

> Spécification et planification écrites le 7 décembre 2026, à partir du code
> de `main` (`9a5f4ab`, le design de la 2.5 fusionné par la PR #172) et de
> lectures de la production en lecture seule, projet « My Bento Pop ».
> Aucune écriture en production.
>
> **Ce que demande la roadmap** ([`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md),
> chantier 42, jalon A) : la liste complète des succès à débloquer, avec la
> progression ; trois succès de plus (Commentateur, Habitué des éditions,
> Ancien, D9 de la roadmap) ; les succès qui passent du code à la base et se
> créent au back-office à partir de compteurs prêts (D16, §12.6). Le tout par
> **mise à jour à distance de la 2.0.0**, avant la 2.5. Collectionneur
> arrive avec le 43.
>
> **Le design est livré** : écrans b01 à b10 de `docs/design-2-5/ecrans/`,
> textes des douze dans `docs/design-2-5/textes/succes-12.json`, décisions
> D20 à D23 de la roadmap.
>
> **Arbitré le même jour par Clément**, en QCM, D1 à D4 (§14), l'option
> recommandée chaque fois : Commentateur ne compte que les commentaires
> sous les bentos des autres ; le push d'un succès a sa ligne « Succès »
> dans Réglages ; Ancien est posé chaque matin, le jour de ses un an ; un
> succès accordé d'un coup est daté des données, sans push. D5 à D14 sont
> pris par la spécification. Effort L, six lots (§12), chacun validé avant
> le suivant, sur `feat/ux-42-succes-visibles`, partie de `main`.
>
> Cf. [le chantier 27](./UX-27-SUCCES.md) pour les succès de la 2.0.0 ;
> [le chantier 40](./UX-40-PUSH-SOCIAUX.md) pour l'envoi des push ;
> [la mise à jour à distance](./MISES-A-JOUR-APP.md).

---

## 1. Intention

### 1.1 Le besoin

Dans la 2.0.0, un compte ne voit que les succès qu'il a déjà. Il ne sait pas
ce qui existe, ni où il en est. Le 42 montre **toute la liste sur son propre
profil**, ceux à débloquer en retrait avec leur progression (« 3/5 items
validés »), et une feuille qui dit comment les obtenir. Il fête le déblocage
là où le geste a eu lieu, et le push l'annonce quand l'app est fermée.

Et l'équipe doit pouvoir **créer un succès sans développeur** : les succès
quittent le code pour la base, et le back-office les crée à partir de
compteurs prêts.

### 1.2 Mesuré le 7 décembre 2026, en production

- **125 succès posés** : 52 Défricheur, 39 Premier bento, 23 Éclaireur,
  9 Premier abonné, 2 Pionnier ; aucun Trois bentos, Inconditionnel ni Dix
  abonnés.
- **98 comptes membres.** Le plus ancien date du 11 mai 2026 : **personne
  n'aura Ancien avant le 11 mai 2027**.
- **2 commentaires** visibles, un par compte au plus ; **une seule édition**.

Le rattrapage des trois nouveaux succès ne donnerait donc rien aujourd'hui :
ils se gagneront au fil des gestes.

### 1.3 Ce qui rend le chantier simple

- Le moteur du 27 est déjà là : la table `account_achievements`, la pose au
  geste qui ne bloque jamais, le rattrapage, l'interrupteur, la feuille d'une
  médaille, la ligne de Notifs.
- **Les huit clés gardent leur nom** : la 2.0.0 déjà installée continue de
  les lire, et saute les clés qu'elle ne connaît pas (`isAchievementKey`).
- L'envoi des push du 40 (déclencheur, `push_webhook_post`, back-office,
  tickets) accepte une sorte de plus.
- Tout est en JavaScript : **rien de natif**, la mise à jour à distance
  suffit (§10).

## 2. Objectif et critères de succès

1. Sur son profil, un compte voit tous les succès actifs : ses obtenus, puis
   ceux à débloquer en retrait, avec la progression de ceux qui se comptent.
2. Une médaille touchée ouvre sa feuille : obtenue, ce qu'elle récompense et
   sa date ; à débloquer, la règle, la progression, un conseil et le bouton
   qui mène au geste.
3. Sur le profil d'un autre compte, dans l'app et sur le site : ses obtenus et
   « 4 sur 11 », rien de ce qui lui manque.
4. Au-delà de 15 succès, le profil se resserre (D23 de la roadmap) et « Voir
   les N succès » pousse la liste complète.
5. Un succès gagné dans l'app se fête là où le geste a eu lieu : toast,
   confettis, retour haptique.
6. Un succès gagné app fermée s'annonce par un push ; Notifs le garde, avec
   son nom, même pour un succès créé après la mise à jour.
7. Au back-office, l'équipe crée un succès (compteur, seuil, textes, Popy,
   teinte, ordre), l'active, et il est accordé à ceux qui le méritent déjà ;
   elle le désactive sans le retirer à personne.
8. La 2.0.0 sans la mise à jour, la 1.1 et la 0.1.0 marchent comme avant.

## 3. Périmètre

**Dans le chantier** : la base (le catalogue, les compteurs, la progression,
le push), le back-office (la page des succès, le push), l'app par mise à
jour à distance (b01 à b07, b09, b10), la section « Succès » du site (comme
b04), la recette et la mise en service.

**Hors du chantier** :

- Collectionneur et les compteurs des vignettes (vignettes différentes,
  boîtes complètes, codes d'épisode, échanges, vignettes d'événement) : 43
  à 47 ;
- la capsule d'un succès (« Donne une capsule ») : 44 ;
- l'onglet Collection et la rubrique « Collection (mobile) » du
  back-office : 43 (b08 montre le profil à la 2.5) ;
- les succès dans le récap Discord : avec le suivi du 43 (§12.9 de la
  roadmap).

## 4. Ce que disent le code et la base

### 4.1 La base (`20261027400000_achievements.sql`)

- `account_achievements (user_id, key, unlocked_at)`, clé primaire
  `(user_id, key)`, **`key` contrainte aux huit clés** par un `check`. Sans
  droit client. Depuis le 35, `on update cascade` sur `user_id` pour la
  réclamation d'un invité, qui réunit les succès de l'invité et du membre.
- `achievement_candidates(p_user)` : **une règle écrite à la main par clé**,
  datée de l'évènement qui la fait gagner.
- `award_achievements(p_user)` pose ce qui manque, jamais pour un profil
  éditorial ; `award_achievements_safely` avale toute erreur.
- Quatre déclencheurs : bento publié, case remplie, item validé ou fusionné,
  abonnement accepté. **Rien sur les commentaires.**
- `account_achievements_of(p_user)` rend `(key, unlocked_at)`, ouverte à
  `anon` ; `notification_events` rend une ligne `achievement` par succès,
  la clé en `detail` ; `my_social_export` les exporte.
- `app_config.achievements_enabled` cache tout.

### 4.2 L'app

- Le catalogue est **dans le code** : `ACHIEVEMENT_KEYS` et `ACHIEVEMENTS`
  (`packages/supabase-mobile/src/bento.ts:909-1013`), titre, description,
  règle et Popy ; la teinte suit la Popy (`popyTint`), d'où les médailles
  jumelles que D20 corrige.
- `AchievementSection` (la page d'un compte, sa propre page comprise),
  `AchievementSheet` (la feuille), `Achievements` et `MedalDisc` du design,
  `useAchievements`, la ligne de Notifs (`notifications.ts:170-176`, une clé
  inconnue y devient « Nouveau succès débloqué » et mène à la page).
- Le type `Mood` connaît déjà les neuf fichiers de Popy, `intello-enerve`
  compris ; `PantryColor` les sept teintes du design.
- `Toast`, `ToastHost`, `Confetti` et `src/lib/haptics.ts` existent.
- `pushTargetFromData` (`src/lib/push.ts:258`) rend `null` pour une sorte
  inconnue ; les canaux Android sont créés par le JavaScript
  (`push-runtime.ts:94-113`).

### 4.3 Le site

`BentoAchievements` montre les obtenus, couleur prise de la Popy
(`POPY_ACCENTS`), Popy parmi six (`popyImage`) ; lu par
`readAchievements`, qui appelle `account_achievements_of`.

### 4.4 Le back-office

- Rien sur les succès (D20 du 27).
- **Aucun interrupteur de fonction** dans « Configuration mobile » :
  `achievements_enabled`, comme ceux des commentaires ou de Notifs, ne se
  change qu'en SQL. Le §12.10 de la roadmap le supposait à tort.
- L'envoi des push (`apps/admin/src/lib/push/`, `POST /api/push`), le
  journal (`logAdminAction`) et son test de couverture.

## 5. Le design (b01 à b10)

Livré et arbitré (D20 à D23 de la roadmap). Ce que l'app en reprend :

- **b01, son profil** : la section « Succès », les obtenus d'abord, puis ceux
  à débloquer en retrait avec un cadenas, et la progression de ceux qui se
  comptent (« 3/5 »). Toujours affichée sur son propre profil.
- **b09, son profil sans rien** : tous à débloquer, et une phrase pour le
  premier.
- **b10, au-delà de 15** : les obtenus, les trois plus proches, « Voir les 18
  succès » qui pousse l'écran « Succès ». Plus proche : la plus grande part
  faite (4/5 avant 8/10), à égalité le moins qui reste, un succès qui ne se
  compte pas après.
- **b02, la feuille d'un obtenu** : la médaille en grand, son nom, ce qu'il
  récompense, sa date.
- **b03, la feuille d'un succès à débloquer** : la règle, la barre et
  « 3 / 5 items validés », le conseil, et le bouton du geste.
- **b04, le profil d'un autre** : ses obtenus et « 4 sur 11 » ; rien sans
  obtenu, comme aujourd'hui (D11 du 27).
- **b05, le déblocage** : le toast du succès (sa médaille à la place de
  l'icône, « Voir »), les confettis, l'haptique de succès ; 6 s ; sans
  animation, un fondu et pas de confettis.
- **b06, Notifs** : la ligne de la 2.0, « Succès débloqué : **Commentateur** ».
- **b07, le push** : les textes de chaque succès (`push_titre`, `push_texte`).
- Composants : `Achievement` gagne `locked`, `progress`, `unit`, `size` et
  `hideLabel` ; `Toast` gagne `title`, `mood` et `color` ; la Popy diable
  d'origine remplace la découpe provisoire.
- Lecteur d'écran : « Éclaireur, à débloquer, 3 sur 5 items validés ». À
  partir de 150 %, deux médailles par rangée, titres sur trois lignes.

## 6. La base

Une migration, `20261207200000_succes_en_base.sql`, jouée après celle du
récap Discord.

### 6.1 Le catalogue

Une table `achievements`, une ligne par succès :

| Colonne                   | Rôle                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `key`                     | la clé, immuable : les huit d'aujourd'hui, `ten_comments`, `five_edition_bentos`, `one_year` ; celles du back-office tirées du titre |
| `counter`                 | le compteur, dans la liste fermée du code (§6.2)                                                                                     |
| `threshold`               | le seuil                                                                                                                             |
| `title`                   | le nom de la médaille, 24 signes au plus                                                                                             |
| `rule`                    | la règle, dans la feuille d'un succès à débloquer                                                                                    |
| `reward`                  | ce qu'il récompense, dans la feuille d'un obtenu                                                                                     |
| `tip`                     | le conseil                                                                                                                           |
| `push_title`, `push_body` | le push, 60 et 140 signes au plus                                                                                                    |
| `popy`                    | un des neuf fichiers                                                                                                                 |
| `tint`                    | une des sept teintes                                                                                                                 |
| `position`                | l'ordre                                                                                                                              |
| `active`                  | actif ou non                                                                                                                         |

- **Remplie à la migration** par les onze succès du 42, textes, Popy et
  teinte de `succes-12.json` (D20), actifs. Trois textes y changent avec le
  QCM : la règle de Commentateur, « Écris dix commentaires sous les bentos
  des autres. Les commentaires masqués ne comptent pas. » (D1) ; la règle
  d'Ancien, « Fête un an sur Mon Bento Pop. La médaille arrive le jour de tes
  un an. », et son conseil, « Rien à faire, juste à rester : la médaille
  arrive le jour de tes un an. » (D3). La colonne `description` du code
  disparaît : le lecteur d'écran dit le nom, l'état et la progression.
- `account_achievements.key` perd son `check` des huit clés et pointe vers
  `achievements(key)`, **sans suppression possible** d'un succès obtenu.
- **Le compteur et le seuil se figent au premier déblocage** : un
  déclencheur refuse de les changer dès qu'une ligne de
  `account_achievements` porte la clé. Les textes, la Popy, la teinte et
  l'ordre restent libres.
- Lu par l'app et le site par `achievement_catalogue()`, ouverte à `anon` :
  les succès actifs, plus les inactifs que quelqu'un possède (une médaille
  obtenue reste montrée) ; rien quand l'interrupteur est éteint. Les textes
  du push n'en sortent pas.

### 6.2 Les compteurs

La liste fermée du code, sept au 42 :

| Compteur                   | Ce qu'il compte                                              | Unité              |
| -------------------------- | ------------------------------------------------------------ | ------------------ |
| `bentos_published`         | bentos publiés, éditions comprises                           | bento              |
| `edition_bentos_published` | bentos d'édition publiés                                     | bento d'édition    |
| `items_validated`          | items proposés et validés, fusions comprises                 | item validé        |
| `same_item_bentos`         | bentos publiés qui ont le même item                          | bento              |
| `followers`                | abonnés acceptés                                             | abonné             |
| `comments`                 | commentaires visibles écrits sous les bentos des autres (D1) | commentaire        |
| `account_days`             | jours depuis la création du profil                           | aucune, « 41/365 » |

- `achievement_candidates(p_user)` devient **générique** : pour chaque succès
  actif, la date du N-ième évènement de son compteur, N étant le seuil ; pour
  `account_days`, la création du profil plus N jours. Les huit d'aujourd'hui
  y gardent exactement leur règle et leurs dates, prouvé par les contrôles du 27.
- `my_achievement_progress()`, réservée au compte connecté : la valeur de
  chaque compteur pour lui (D21 de la roadmap : un autre compte ne voit pas
  ce qui lui manque).
- **Un nouveau compteur demande du code** (§12.11 de la roadmap) : les cinq
  des vignettes viendront avec 43 à 47.

### 6.3 Les gestes

Les quatre déclencheurs du 27 restent. S'ajoutent :

- **un commentaire** écrit, ou rendu visible après un masquage, pose les
  succès de son auteur ;
- **chaque matin à 10 h, heure de Paris**, une tâche planifiée de la base,
  comme le récap Discord de 8 h, pose les succès d'ancienneté dus à ceux qui
  ont passé le cap, datés du jour anniversaire, push compris (D3). Elle sert
  à tout succès `account_days`, un « Deux ans » créé au back-office compris.

Une pose ne bloque toujours aucun geste (D15 du 27).

### 6.4 Accorder un succès à ceux qui le méritent déjà

`award_achievement_to_all(p_key)`, réservée au back-office : pose le succès à
chaque membre qui remplit la condition, daté de ses données (D4), et rend le
nombre de comptes. Le back-office l'appelle à l'activation d'un succès et le
journalise. La migration l'appelle pour les trois nouveaux.

### 6.5 Le push

- Après l'insertion d'une ligne de `account_achievements`, un déclencheur
  appelle `push_webhook_post('/api/push', {type: 'achievement', userId,
key})`, en avalant toute erreur.
- **Ne sonnent que les déblocages du moment** : le rattrapage et l'accord à
  tous posent leurs lignes en silence (un réglage de session qu'ils
  allument), et une ligne datée de plus de deux jours ne sonne jamais. La
  réclamation d'un invité (35) n'a pas à changer : un profil invité ne gagne
  aucun succès, et ceux que ses bentos font gagner au membre sont datés de
  ces bentos, donc muets passé deux jours.
- `push_tokens` gagne `achievements`, allumé par défaut et remis à vrai au
  changement de propriétaire comme les réglages du 40 (D2) ; `push_tickets.kind` et
  `push_health.last_sent_kind` acceptent `achievement`.
- Rien ne sonne interrupteur éteint.

## 7. Le back-office

### 7.1 La page « Succès (mobile) »

Une entrée de menu après « Catalogue (mobile) », qui rejoindra la rubrique
« Collection (mobile) » au 43.

- **La liste** : chaque succès avec sa médaille (Popy sur sa teinte), son
  titre, son compteur et son seuil, le nombre de comptes qui l'ont, actif ou
  non, dans l'ordre ; on la réordonne.
- **La fiche** : le compteur (liste fermée), le seuil, les six textes avec
  leurs limites, la Popy parmi les neuf, la teinte parmi les sept, l'aperçu
  de la médaille et de la feuille. Compteur et seuil grisés une fois le
  succès obtenu par quelqu'un, avec la raison.
- **Créer** un succès le laisse inactif. **Activer** l'accorde à ceux qui le
  méritent déjà (§6.4) et dit combien ; **désactiver** le retire de la liste
  à débloquer, sans le reprendre à personne. Pas de suppression d'un succès
  obtenu : seul un succès inactif que personne n'a se supprime (un
  brouillon, ou un désactivé que personne n'a gagné).
- **L'interrupteur des succès** (`achievements_enabled`) en tête de page,
  pour que l'équipe n'ait plus besoin du SQL.
- Chaque action au journal, couverte par `audit-coverage.test.ts`.

### 7.2 Le push

`POST /api/push` accepte `{type: 'achievement', userId, key}` : il relit le
succès (toujours obtenu, interrupteurs allumés), prend ses textes en base et
l'envoie aux appareils du compte dont le réglage est allumé, sur le canal
Android `achievements` « Succès ». Données : `{type: 'achievement', key}`.

## 8. L'app, par mise à jour à distance

### 8.1 Les données

- `src/lib/achievements.ts` : le catalogue lu par `achievement_catalogue`
  (clé `['achievements', 'catalogue']`, relu au premier plan), fusionné avec
  les obtenus et la progression ; l'ordre, l'état, la part faite, les trois
  plus proches, « N sur M » ; tout pur et testé.
- **Repli** : si la fonction manque (base pas encore migrée), l'app se
  comporte comme la 2.0.0, avec le catalogue du code (§10).
- Notifs nomme tout succès du catalogue, même créé après la mise à jour.
- Le push : `pushTargetFromData` connaît `achievement` (son profil, la
  feuille ouverte) ; le canal Android est créé ; Réglages gagne une ligne
  « Succès », « Quand tu débloques un succès. », après les quatre du 40 (D2).

### 8.2 Les écrans

- La section « Succès » de son profil (b01, b09, b10) et l'écran poussé
  « Succès » (`app/achievements.tsx`).
- La section sur le profil d'un autre (b04).
- La feuille, obtenu et à débloquer (b02, b03). Le bouton du geste suit le
  compteur, fixé dans le code : « Composer un bento » pour les bentos,
  « Proposer un item » pour les items, « Partager mon bento » pour les
  abonnés, « Voir La table » pour les commentaires, aucun pour l'ancienneté.
- **La fête** (b05) : après une publication et après un commentaire, l'app
  relit ses succès ; un succès débloqué il y a moins de deux minutes et pas
  encore fêté sur ce téléphone donne le toast, les confettis et l'haptique.
  Le push du même succès, reçu app ouverte, ne s'affiche pas en double.
- `Achievement`, `MedalDisc` et `Toast` selon le §5 ; le catalogue de
  développement à jour.

## 9. Le site

- `BentoAchievements` suit b04 : les obtenus et « 4 sur 11 » à droite de
  l'intitulé, sur la page d'un compte et celle d'un bento.
- Popy et teinte du catalogue (les neuf Popys, les teintes du design en
  hexadécimal, les mêmes que l'app) ; lu par `achievement_catalogue`, avec
  le même repli que l'app.
- Les tests e2e et le bouchon (`e2e/stub.ts`) à jour.
- La section « Sa collection » et les badges des stores restent au 48.

## 10. Compatibilité et mise en service

**Ce que voient les versions publiées** :

- **1.1 et 0.1.0** : ne lisent rien des succès ; leurs gestes posent les
  succès, comme depuis le 27.
- **2.0.0 sans la mise à jour** (elle s'applique au deuxième démarrage) :
  `account_achievements_of` ne change pas ; les huit médailles avec leurs
  anciennes Popys, les nouvelles clés sautées ; dans Notifs, « Nouveau succès
  débloqué », qui mène à la page. Un push de succès : affiché sur iPhone,
  son tap ouvre l'app ; sur Android, son canal n'existe pas encore, mais
  expo-notifications le pose alors sur son canal de secours
  (« Miscellaneous ») : il s'affiche aussi, et son tap ouvre l'app (mesuré
  au lot 6, accepté : D14).
- **Le site d'avant** : les huit, anciennes couleurs ; les nouvelles clés
  sautées.

**L'ordre de mise en service** : la migration ; aussitôt le back-office
redéployé (il lit le nouveau réglage des appareils pour tous ses envois,
comme au 40) ; la landing redéployée ; puis la mise à jour à distance,
selon la recette du 7 décembre (copie propre de `main`, natif inchangé
prouvé contre les commits des builds iOS 21 et Android 19, export vérifié,
`--skip-bundler`).

**Écritures en production** : la table neuve et ses onze lignes, et le
rattrapage des trois nouveaux (aucun compte aujourd'hui, §1.2). Aucune donnée
existante modifiée.

## 11. Le banc

Dans `~/.cache/bento-recette/c42`, après avoir vérifié ce que tiennent les
autres sessions (simulateurs, Metro 8081, piles Supabase) :

- une pile mobile locale `bento-pop-c42`, sur ses propres ports, en image
  17.6.1.167, remise dans l'état de la production par les migrations ;
- le back-office local contre elle, en session simulée ;
- la landing locale contre elle ;
- Metro et les builds de développement (17 Pro, SE, Pixel 8) ;
- pour la compatibilité, le JavaScript de `main` d'avant le 42 servi à la
  même build, prouvé chargé.

## 12. Les lots

Chacun validé par Clément avant le suivant.

1. **La base** : la migration, `check-achievements.mjs` étendu (le catalogue,
   les compteurs, la progression, le seuil figé, l'accord à tous, le
   commentaire, le push et son silence, Ancien, les droits), les défauts
   introduits exprès, la compatibilité de la 2.0.0, de la 1.1 et de la
   0.1.0 ; `check-achievements.sql` pour la mise en service ; les types.
2. **Le back-office** : la page des succès, l'interrupteur, le push, le
   journal ; recette au navigateur contre la pile locale.
3. **Les données de l'app** : catalogue, progression, repli, Notifs, push,
   canal, réglage ; testés.
4. **Les écrans de l'app** : b01 à b05, b09, b10 ; captures à valider par
   Clément.
5. **Le site** : la section suit b04 ; e2e.
6. **La recette d'ensemble et la mise en service** : 17 Pro, SE, Pixel 8,
   130 et 200 %, VoiceOver et TalkBack ; la 2.0.0 sans la mise à jour contre
   la base migrée ; un succès créé au back-office, activé, gagné dans l'app,
   fêté, poussé, vu sur le site ; la CI rejouée en local ; puis la mise en
   service du §10.

## 13. Définition de terminé

1. Son profil montre tous les succès actifs, obtenus d'abord, la progression
   de ceux qui se comptent ; au-delà de 15, le profil se resserre et l'écran
   poussé montre tout.
2. La feuille d'un obtenu et celle d'un succès à débloquer, avec le bouton du
   geste.
3. Le profil d'un autre, dans l'app et sur le site : ses obtenus et
   « N sur M ».
4. Commentateur, Habitué des éditions et Ancien se gagnent à leur geste ; les
   huit d'avant gardent leurs règles et leurs dates.
5. Un succès créé au back-office, activé, est accordé à ceux qui le méritent
   et se gagne ensuite ; compteur et seuil figés au premier déblocage ;
   désactivé, il reste à ceux qui l'ont.
6. Le déblocage se fête dans l'app et s'annonce par push app fermée, une
   seule fois ; le rattrapage ne sonne pas.
7. La 2.0.0 sans la mise à jour, la 1.1 et la 0.1.0 marchent comme avant.
8. 130 et 200 %, VoiceOver et TalkBack lisent chaque médaille, son état et sa
   progression.
9. La migration en production, le back-office et la landing redéployés, la
   mise à jour à distance publiée ; la CI locale verte.

## 14. Décisions

| #       | Décision                                                                                                                | Pourquoi                                                                                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Commentateur compte les commentaires visibles écrits sous les bentos des autres, pas sous les siens                     | Rendue par Clément en QCM le 7 décembre 2026, l'option recommandée : ce que dit la récompense du design, et on ne le gagne pas en écrivant sous son propre bento. La règle du design est corrigée |
| **D2**  | Le push d'un succès a sa propre ligne dans Réglages, « Succès », allumée d'office, réglée par téléphone                 | QCM, l'option recommandée : chaque sorte n'obéit qu'à son réglage, comme au 40 (D26)                                                                                                              |
| **D3**  | Ancien est posé chaque matin à 10 h par la base, le jour de ses un an, avec son push                                    | QCM, l'option recommandée, à la place du « premier geste après l'anniversaire » de la roadmap : un compte qui ne fait que lire l'aurait attendu, sa barre à 365/365                               |
| **D4**  | Un succès accordé d'un coup (migration, activation au back-office) est daté des données, sans push                      | QCM, l'option recommandée : comme le rattrapage du 27 (D16) ; Notifs le montre s'il date de moins de 90 jours, et aucun push en rafale                                                            |
| **D5**  | Les huit clés de la 2.0.0 gardent leur nom ; les trois nouvelles sont `ten_comments`, `five_edition_bentos`, `one_year` | La 2.0.0 installée lit les clés ; une clé inconnue se saute sans dommage                                                                                                                          |
| **D6**  | Les compteurs sont une liste fermée du code, sept au 42                                                                 | §12.11 de la roadmap : une règle nouvelle demande du code, un succès nouveau n'en demande pas                                                                                                     |
| **D7**  | Un succès naît inactif ; l'activer l'accorde à ceux qui le méritent                                                     | L'équipe prépare ses textes sans rien montrer ; l'accord à tous suit §12.6 de la roadmap                                                                                                          |
| **D8**  | « N sur M » compte les succès actifs, plus les inactifs que le compte possède                                           | Une médaille désactivée reste à ceux qui l'ont et ne fait pas dépasser 100 %                                                                                                                      |
| **D9**  | La colonne `description` du code disparaît ; le lecteur d'écran dit le nom, l'état et la progression                    | Le design donne quatre textes (règle, récompense, conseil, push) et une lecture d'état                                                                                                            |
| **D10** | L'interrupteur des succès passe au back-office, en tête de la page                                                      | L'équipe doit être autonome (§12 de la roadmap) ; aujourd'hui il ne se change qu'en SQL                                                                                                           |
| **D11** | La page s'appelle « Succès (mobile) » au 42 et rejoint « Collection (mobile) » au 43                                    | Une rubrique Collection sans collection tromperait                                                                                                                                                |
| **D12** | Sans la base migrée, l'app et le site se comportent comme la 2.0.0                                                      | La mise à jour à distance et la landing peuvent partir dans n'importe quel ordre sans rien casser                                                                                                 |
| **D13** | La fête suit la publication et le commentaire ; les succès gagnés app fermée passent par le push et Notifs              | Ce sont les deux gestes du compte lui-même qui posent un succès ; un abonné ou un item validé viennent des autres                                                                                 |
| **D14** | Sous Android, la 2.0.0 sans la mise à jour affiche le push d'un succès sur le canal de secours d'expo (« Miscellaneous ») | Mesuré au lot 6 (on croyait qu'Android ne l'afficherait pas) ; son tap ouvre l'app, comme sur iPhone ; 5 appareils Android en production au plus, le temps que la mise à jour arrive ; accepté le 8 décembre |

## 15. Livraisons

### Lot 1, la base (7 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production.

- **La migration** `20261207200000_succes_en_base.sql`, jouée sur la pile
  `bento-pop-c42` (ports 54440 à 54444) remise à neuf, avec le jeu d'avant de
  `~/.cache/bento-recette/c42` (40 membres, un éditorial, 7 éditions). La
  tâche du matin tourne à `0 8,9 * * *` en UTC et ne fait rien hors de 10 h à
  Paris : une seule pose par jour, été comme hiver.
- **`check-achievements.mjs`** gagne les parties 13 à 21 (catalogue, clé,
  seuil figé, progression, Commentateur, Habitué, Ancien au geste et le matin,
  succès créé puis activé puis désactivé, push et silences, versions
  publiées) : 128 contrôles verts, parties du 27 comprises.
- **Les défauts introduits exprès** (`defauts.py`) : 19 sur 19 attrapés.
  Ancien posé deux jours trop tôt passait d'abord inaperçu : un contrôle
  s'ajoute, un geste à quelques heures des un an ne le donne pas. Les deux
  pannes, une pose qui lève une erreur et un appel au back-office qui en
  lève une : le commentaire est posé, la publication passe.
- **Mêmes dates qu'au 27** : sur le jeu d'avant, les huit règles du 27 et la
  règle générique donnent les mêmes dates (190 candidats, aucun écart), les
  succès posés ne bougent pas, et le rattrapage des trois nouveaux donne les
  38 lignes calculées à part.
- **Les versions publiées** : `account_achievements_of` garde sa forme,
  nouvelles clés comprises ; les scripts voisins passent contre la base
  migrée (réclamation des invités 85, Notifs 79, push sociaux 95, social 78,
  abonnements 81, pourquoi 67) et le parcours d'écriture de la 1.1 et de la
  0.1.0 aussi.
- **`check-achievements-42.sql`**, pour la mise en service : la partie A
  avant la migration, le reste après. Joué sur la pile remise à neuf : les
  huit du 27 aux mêmes chiffres avant et après, les trois nouveaux égaux et
  sans écart, les comptes inchangés (succès posés : 190, puis 228). La partie
  A tourne en production, lue le 7 décembre : l'égalité stricte du 27 n'y
  tient plus (2 « Premier bento » et 1 « Premier abonné » datés autrement que
  les données d'aujourd'hui, 2 « Premier abonné » sans candidat, un abonné
  parti), d'où la comparaison de l'avant et de l'après.
- **Les types** : la table `achievements`, `achievement_catalogue`,
  `my_achievement_progress`, `award_achievement_to_all`,
  `push_tokens.achievements`, la sorte `achievement` des tickets et du
  contrôle de santé. `AchievementRow.key` devient une chaîne : une clé du
  back-office peut arriver. Au back-office, `PushKind` connaît `achievement`
  et la carte de santé l'appelle « succès » ; l'envoi vient au lot 2.
- Typage, lint et tests verts (back-office 411, site 385, app 1 405).

### Lot 2, le back-office (7 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production.

- **La page « Succès (mobile) »**, après « Catalogue (mobile) » :
  l'interrupteur en tête (l'éteindre se confirme), puis la liste dans l'ordre
  de l'app, chaque succès avec sa médaille, sa clé, sa condition, le nombre
  de comptes qui l'ont, son état, et deux flèches pour l'ordre.
- **La fiche** (`/succes/<clé>`, `/succes/nouveau`) : compteur et seuil,
  grisés avec leur raison dès qu'un compte a le succès ; les six textes avec
  leur compteur de signes, aux limites de la base ; la Popy et la teinte ;
  l'aperçu (la médaille, la feuille d'un obtenu, celle d'un succès à
  débloquer avec une progression d'exemple et le bouton du geste, le push).
  La clé se tire du titre (sans accent, `_2` si elle est prise). Activer,
  désactiver et supprimer se confirment et disent combien de comptes sont
  concernés.
- **Le partage avec l'app** : les libellés des compteurs, le bouton du geste
  (« Composer un bento », « Proposer un item », « Partager mon bento »,
  « Voir La table », aucun pour l'ancienneté), la progression
  (« 3 / 5 items validés », « 41/365 »), les Popys et les teintes vivent dans
  `@bento-pop/supabase-mobile/bento`, pour que l'aperçu et les écrans du
  lot 4 disent la même chose. La couleur d'une teinte est la nuance 300 de
  l'app, vérifiée par un test des jetons.
- **Le push** : `POST /api/push` accepte `{type: 'achievement', userId, key}`,
  relit le succès (toujours obtenu, interrupteur allumé, moins de deux
  jours), prend ses textes en base et l'envoie aux appareils du compte dont
  « Succès » est allumé, canal `achievements`, données
  `{type: 'achievement', key}`, ticket de sorte `achievement`.
- **Le journal** : `succes.cree`, `succes.modifie` (les champs changés),
  `succes.active` (le nombre accordé), `succes.desactive` (le nombre qui le
  gardent), `succes.ordre`, `contenu.supprime` de type `succes`,
  `reglages.app` pour l'interrupteur ; `audit-coverage.test.ts` en couvre 45.
- **Les contrôles** : 15 tests des fonctions pures (validation, clé, blocages,
  ordre), 8 de plus pour le push ; `scripts/check-achievements-bo.ts` rejoue
  les accès à la base contre la pile c42 (34 contrôles, dont l'accord à tous
  égal au compte fait à part et le refus de la base sur un seuil figé).
- **La recette au navigateur**, session simulée contre la pile c42 et un
  faux Expo (`~/.cache/bento-recette/c42`, `monter-bo.sh`) : créer, refuser
  un titre trop long, modifier, activer (« accordé à 33 comptes », le compte
  fait à part, 31 dates différentes, aucun push ni appel réseau), monter
  d'un cran, éteindre puis rallumer, désactiver (« 35 comptes le gardent »),
  supprimer un brouillon ; neuf gestes au journal. Le push de bout en bout :
  un troisième commentaire pose le succès et le faux Expo reçoit son push
  0,66 s plus tard, titre, texte, canal et données justes ; interrupteur
  éteint, le succès se pose sans push. Trois défauts corrigés : le compteur
  et le seuil verrouillés ne se voyaient pas grisés ; « Enregistré. »
  s'affichait 590 pixels au-dessus de l'écran, loin du bouton ; la raison
  d'un « Supprimer » grisé n'était qu'une infobulle pour un succès actif.
- Typage, lint et tests verts (back-office 434, site 385, app 1 406).

### Lot 3, les données de l'app (7 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production.

- **Le catalogue** (`src/lib/achievements.ts`, `achievement-actions.ts`) :
  `achievement_catalogue` lu sans session, clé
  `['achievements', 'catalogue']`, sous la racine des succès, donc relu
  après une publication ou un abonnement comme avant ; relu aussi au retour
  au premier plan et quand un push de succès arrive app ouverte. Chaque ligne
  est vérifiée : une ligne sans clé, sans titre ou sans seuil se saute, une
  Popy ou une teinte inconnues prennent celles de Premier bento, un compteur
  inconnu de cette version (ceux des vignettes, au 43) devient `null`, sans
  progression ni bouton.
- **Le repli (D12)** : si la fonction manque, PostgREST répond `PGRST202`
  (relevé sur la pile c42), et l'app prend le catalogue du code, celui de la
  2.0.0 : ses obtenus seuls, leurs anciennes Popys et teintes, la phrase
  « Se débloque… » dans la feuille, pas de « N sur M ». Un catalogue en
  panne se replie de même : la page montre les obtenus plutôt que rien.
- **Le modèle**, pur et testé, prêt pour les écrans du lot 4 : les médailles
  d'un compte (ses obtenus, puis ceux à débloquer, chacun dans l'ordre du
  back-office ; chez un autre, ses obtenus seuls ; un inactif montré à qui
  l'a), la progression (`my_achievement_progress`, avec la session, un
  compteur sans ligne valant zéro), « N sur M » (D8), « se compte » (un
  compteur connu et un seuil au-delà de 1, comme la colonne du design), les
  trois plus proches et le profil resserré au-delà de 15 (b10), et le
  lecteur d'écran, « Éclaireur, à débloquer, 3 sur 5 items validés ».
- **Notifs** nomme tout succès du catalogue, même créé au back-office après
  la mise à jour, avec sa Popy sur sa teinte ; sa feuille aussi. Tant que le
  catalogue n'a pas répondu, celui du code.
- **Le push** : `{type: 'achievement', key}` devient une cible, la clé
  vérifiée comme au back-office. Le tap, ou le toucher de la notification de
  l'app, ouvre **l'onglet Profil** (plutôt qu'une page empilée), et la
  section « Succès » ouvre la feuille du succès une fois la médaille lue ;
  absente, ses succès se relisent une fois, puis la demande s'oublie. Reçu
  app ouverte, il relit ses succès et Notifs. Le canal Android
  `achievements` « Succès » est créé au démarrage, avec les autres.
- **Réglages** : la ligne « Succès », « Quand tu débloques un succès. »,
  après les quatre du 40, icône médaille. La lecture de l'appareil passe par
  `push-settings.ts` : sans la colonne, PostgREST répond `42703`, et l'app
  relit les six du 40, la ligne « Succès » cachée (D12).
- **Ce qui se voit déjà**, avant les écrans du lot 4 : sur un profil, les
  médailles obtenues prennent la Popy et la teinte de la base (cinq changent
  de Popy, D20 de la roadmap) et les succès créés au back-office ; la
  feuille d'un obtenu dit ce qu'il récompense (b02) ; Notifs, la ligne
  « Succès » des réglages, le tap du push. Ceux à débloquer, la progression,
  « N sur M », b10 et la fête arrivent au lot 4.
- **Les contrôles** : 45 tests de plus (le catalogue lu dans le SQL de la
  migration, le repli, les médailles, l'ordre, le lecteur d'écran, Notifs ;
  les lectures contre le bouchon PostgREST avec les vraies réponses d'erreur ;
  le push et la ligne des réglages) ; `scripts/check-achievements-app.ts`
  rejoue les fonctions de l'app contre la pile c42 (23 contrôles : le
  catalogue égal à la table, le profil d'un autre et « 8 sur 11 », la
  progression d'un compte créé pour l'occasion, refusée sans session, le
  réglage allumé d'office puis coupé, la table refusée sans session, les
  codes `PGRST202` et `42703` reconnus) ; la pile revient aux mêmes comptes
  de lignes.
- Pas encore vu sur un téléphone : le tap du push et la ligne des réglages
  se recetteront avec les écrans (lot 4) et la recette d'ensemble (lot 6).
- Typage, lint et tests verts (app 1 456).

### Lot 4, les écrans de l'app (8 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production.

- **La section « Succès » de son profil** (`AchievementSection.tsx`) : le
  titre et « N sur M » sur une ligne, lus d'un trait (« Succès, 3 sur 11
  obtenus ») ; « OBTENUS » puis « À DÉBLOQUER », chacun dans l'ordre du
  back-office (b01). Sans bento publié, la phrase « Publie ton bento pour
  débloquer le premier. » et la grille sans intitulé (b09), aussi sur
  l'écran « Pas encore publié ». Au-delà de 15, ses obtenus sans intitulé,
  « LES PLUS PROCHES » (trois) et « Voir les 18 succès » (b10).
- **L'écran poussé « Succès »** (`app/achievements.tsx`) : « 7 sur 18 »,
  ses obtenus puis tous ceux à débloquer, avec la barre des onglets.
- **Le profil d'un autre** (b04) : « Obtenus » et « 4 sur 11 », jamais ce
  qui lui reste.
- **La médaille à débloquer** (`MedalDisc`, `Achievement`) : fond
  `bg-sunken`, contour `border-strong`, sans ombre, cadenas ; la barre de 4
  et « 3/5 » sous le titre pour un succès qui se compte ; deux médailles par
  rangée dès 150 %, titres sur trois lignes. **La Popy grisée est une
  image** : React Native 0.86 ne grise pas sur iOS sans un drapeau natif
  (`enableSwiftUIBasedFilters`), que la mise à jour à distance ne peut pas
  allumer. Les neuf Popys grisées (`packages/brand/assets/mascot/gris/`,
  27 à 40 Ko chacune) sortent de `scripts/popy-gris.mjs`, au gris du filtre
  CSS `grayscale(1)`, atténuées à 0,5 à l'écran.
- **La feuille** (`AchievementSheet.tsx`) : médaille de 128, pastille
  « Obtenu le 3 nov. 2026 » ou « À débloquer », titre, ce qu'il récompense
  ou sa règle, la progression en segments (« 3 / 5 items validés », une
  barre pleine au-delà de dix), le conseil, et le bouton du geste
  (« Composer un bento », « Proposer un item », « Partager mon bento » sur
  son profil seulement, « Voir La table » ; aucun pour l'ancienneté). Marge
  intérieure de 24, comme la recette du design : les lignes tombent comme
  sur b03.
- **La fête** (b05, `celebrate.ts`) : après un commentaire, une publication
  (le composer et l'écran du pseudo), l'app relit ses succès ; ceux
  débloqués il y a moins de deux minutes et pas encore fêtés sur ce
  téléphone (AsyncStorage) donnent chacun un toast noir à médaille, « SUCCÈS
  DÉBLOQUÉ », son nom et « Voir », 6 s, avec les confettis et l'haptique.
  Ils attendent leur tour derrière un autre toast ou une feuille de demande.
  « Voir » ferme la feuille des commentaires et ouvre l'onglet Profil sur la
  feuille du succès. Rien ne se fête avec le catalogue du code (D12). Le push
  du même succès, reçu app ouverte, reste muet s'il a déjà été fêté.
- **Le catalogue de développement** : les médailles à débloquer et le toast
  de succès.
- **Recette sur iPhone 17 Pro** contre la pile c42, compte de recette créé en
  local (`~/.cache/bento-recette/c42/compte-recette-lot4.sql`) : b09, b01,
  b02, b03, b04, b10 et son écran poussé, b05 (toast et confettis au 10e
  commentaire), « Voir », le bouton « Proposer un item », deux colonnes en
  grande taille. Captures dans `~/.cache/bento-recette/c42/captures-lot4/`.
  Pour b10, sept succès ajoutés au catalogue local le temps des captures,
  puis retirés.
- **Pas encore vu** : la fête après une publication, le push reçu app
  ouverte, le tap du push et la ligne des réglages, l'iPhone SE, 130 et
  200 %, VoiceOver, Android. Ils passent à la recette d'ensemble (lot 6).
- Typage, lint et tests verts (app 1 472, 16 de plus : la section et ses
  trois formes, l'écran poussé, la progression et son texte, le bouton du
  geste, la date, la fête et ce qui a été fêté, le plafond de colonnes).

### Lot 5, le site (8 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production.

- **La section « Succès »** (`BentoAchievements.tsx`), sur la page d'un
  compte et celle d'un bento, suit b04 et w01 : ses obtenus seuls, dans
  l'ordre du back-office, sur la Popy et la teinte du catalogue, et « 4 sur
  11 » à droite de « SUCCÈS », sur la largeur de la boîte (le lecteur d'écran
  entend « 4 sur 11 obtenus »). Chaque médaille se lit par son nom.
- **Le catalogue** (`readAchievements`) : `achievement_catalogue` lu à la clé
  anonyme en même temps que les obtenus. La lecture et le décompte sont
  partagés avec l'app : `parseAchievementCatalogue`, `countAchievements`,
  `tallyLabel` passent dans `@bento-pop/supabase-mobile/bento`, l'app les
  reprend sans rien changer (ses 1 472 tests passent tels quels).
- **Le repli (D12)** : sans la fonction (`PGRST202`) ou en panne, la section
  du 27, les huit du code, leurs couleurs d'avant (`POPY_ACCENTS`), leurs
  phrases au lecteur d'écran, sans compte. L'interrupteur éteint vide le
  catalogue et les obtenus : pas de section.
- **Les neuf Popys** : `popyImage` connaît aussi `enerve`, `intello-enerve`
  et `malade`, jamais l'avatar d'un compte.
- **Les contrôles** : 7 tests du modèle (`achievements.test.ts` : l'ordre, la
  clé inconnue, la teinte, les neuf Popys, « N sur M » avec un succès éteint,
  l'interrupteur, le repli) ; l'e2e (`e2e/stub.ts` rend le catalogue, dans le
  désordre, avec une ligne sans titre ; mode `/__avant-42` sur le compte
  réservé `avant.quarantedeux`) : « 4 sur 11 », les quatre teintes, la Popy
  d'Ancien, la page d'un bento, et la section du 27 sans le catalogue.
- **Résultats** : typage de la landing, de l'app et du back-office vert ;
  tests de la landing (392) et de l'app (1 472) verts ; e2e de la landing
  95 sur 95, dont les 5 des succès.
- **Le rendu, vu au navigateur** sur la pile locale du banc c42 (landing en
  `next dev` contre l'API 54441) : `/u/popy_recette` donne « 6 sur 11 » et
  ses six médailles sur les teintes du catalogue local, en trois colonnes au
  téléphone comme w01 ; `/u/av42_2/bento-2`, la page d'un bento, « 8 sur
  11 », la Popy `gene` d'« Habitué des éditions » comprise. Captures dans
  `~/.cache/bento-recette/c42/captures-lot5/`.

### Lot 6, la recette d'ensemble (8 décembre 2026)

Sur `feat/ux-42-succes-visibles`, rien en production. Banc c42 : 17 Pro et SE
au simulateur, Pixel 8 à l'émulateur, contre la pile locale migrée.

- **Un succès créé au back-office, de bout en bout** : « Bavard » (13
  commentaires, Popy énervée, teinte ume, position 120) créé éteint ;
  allumé, accordé au seul `av42_19`, daté de son 13e commentaire, sans push ;
  gagné dans l'app par `popy_recette` à son 13e commentaire, toast et
  confettis ; le push reçu par le faux Expo 1,07 s plus tard (titre, texte,
  données, canal `achievements`) ; sur le site, « 7 sur 12 » et Bavard sur sa
  teinte.
- **La fête après une publication** : le premier bento republié dans l'app,
  confettis, toast « Premier bento » et push `first_bento`.
- **Le push sur iPhone** : app ouverte, un succès déjà fêté reste muet, un
  succès jamais fêté s'affiche ; app fermée, la bannière, et son tap ouvre
  Profil et la feuille du succès.
- **Le push sur Android** (Pixel 8) : le canal « Succès » parmi les huit de
  l'app ; une notification du même contenu sur ce canal s'affiche, et son tap
  ouvre Profil et la feuille de Bavard. Posée par l'app elle-même (pas de
  FCM au banc), par le même module qui présente les push.
- **Réglages** : la ligne « Succès » après « Comptes suivis » ; son
  interrupteur n'écrit que `push_tokens.achievements` de cet appareil.
- **VoiceOver et TalkBack** : « Succès, 7 sur 12 obtenus » ; chaque médaille
  avec son état (« Bavard, obtenu ») et sa progression (« Ancien, à
  débloquer, 48 sur 365 jours »). TalkBack, sa parole affichée à l'écran :
  « Premier abonné, obtenu. Button. Dit ce que récompense ce succès, et quand
  il a été débloqué » ; chaque médaille est un seul élément.
- **Les tailles** : 17 Pro à 130 % (obtenus sur deux colonnes, à débloquer
  sur trois : le plus long mot de chaque grille, voulu au lot 4) et au plus
  grand réglage ; SE à 100 % et au plus grand (une colonne sur l'écran
  poussé) ; Pixel 8 à 200 % (deux colonnes, barres et feuille lisibles).
- **Deux défauts trouvés et corrigés** :
  - au plus grand réglage, « 48/365 » écrasait la barre d'Ancien en un
    point : la ligne « barre et 3/5 » grandit avec son texte
    (`medalProgressWidth`), et sous 24 de barre, « 3/5 » passe dessous
    (`MEDAL_BAR_MIN`) ; rien ne change à 100 % ;
  - sous Android à 100 %, « Commentateur » se coupait en « Commentateu / r » :
    les 12 caractères de Fredoka y mesurent moins que le mot. Le nom d'une
    médaille ne descend plus sous son plus long mot, mesuré par la grille
    (`achievementLabelWidth`, `lineWidths`) ; sur iPhone, où le mot tenait,
    les lignes tombent comme avant.
- **La 2.0.0 sans la mise à jour**, contre la base migrée (le JavaScript en
  service, `ac5a21a`, servi par un second Metro aux mêmes builds) : ses cinq
  succès obtenus parmi les huit d'avant, sur leurs anciennes Popys,
  Commentateur et Bavard sautés, sans « N sur M » ; Notifs nomme les nouveaux
  « Nouveau succès débloqué » ; sur iPhone, le push s'affiche et son tap
  ouvre l'app, sans erreur.
- **D14 est faux** : sous Android, la 2.0.0 sans le canal `achievements`
  affiche quand même le push. expo-notifications le pose sur son canal de
  secours `expo_notifications_fallback_notification_channel`
  (« Miscellaneous », importance haute), qui reste ensuite dans les réglages
  du téléphone ; son tap rouvre l'app où elle était. Mesuré canal retiré
  (journal « Channel 'achievements' doesn't exists. Fallback… ») ; le code
  du 42 recrée ensuite « Succès » au démarrage. Accepté par Clément le
  8 décembre, D14 réécrite : 5 appareils Android en production au plus.
- **Vu en passant** : sous Android, un avertissement de développement
  d'expo-router au démarrage à froid (« Can't perform a React state update
  on a component that hasn't mounted yet », `useLinking.native.js`), deux
  démarrages sur cinq avec le code du 42, aucun des fichiers du 42 dans sa
  pile ; rien à l'écran.
- **La CI rejouée en local**, sans cache : lint, typage, tests (app 1 476,
  site 392, back-office 434) et builds verts ; l'e2e de la landing, 95 sur 95.
- Captures dans `~/.cache/bento-recette/c42/captures-lot6/`.
