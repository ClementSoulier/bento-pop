# Chantier 40 · Les push des abonnés, des j'aime et des commentaires

> Spécification écrite le 2 décembre 2026, à partir du code de `main`
> (`03c23d3`, le chantier 35 fusionné) et de lectures de la production en lecture seule, projet
> « My Bento Pop ». Aucune écriture en production.
>
> **Demandé par Clément le 2 décembre 2026**, avec quatre autres évolutions
> (chantiers 36 à 40) à intégrer à la 2.0.0 : « Est-ce que pourrait ajouter
> des push notifications pour les abonnements, les likes et les
> commentaires ? ». **Arbitré le même jour en QCM**, chaque fois l'option
> recommandée : les deux sens de l'abonnement, qui te suit et ce que publient
> ceux que tu suis (D1) ; les j'aime regroupés, au plus un push par bento et
> par heure, sans nommer personne (D2) ; quatre interrupteurs par téléphone,
> allumés d'office (D3). D4 à D20 sont pris par la spécification, D21 à D25
> en écrivant la base (lot 1, §11.1), D26 et D27 en écrivant le back-office
> (lot 2, §11.2), dont D26 rendue par Clément en QCM.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 40 ;
> [le chantier 17](./UX-17-NOTIFICATIONS-PUSH.md) pour l'envoi ;
> [le chantier 24](./UX-24-ZONE-DE-NOTIFICATIONS.md) pour l'onglet Notifs,
> dont la D19 (« aucun push neuf ») est levée ici ;
> [le chantier 22](./UX-22-LIKES-COMMENTAIRES.md) et
> [le chantier 23](./UX-23-SUIVRE-UN-COMPTE.md) pour les gestes ;
> [le chantier 34](./UX-34-COMPTE-NOTIFS-ET-REGLAGES.md) pour les réglages
> et la notification reçue app ouverte.

---

## 1. Intention

### 1.1 Le besoin

L'onglet Notifs dit déjà qui te suit, qui a aimé ou commenté ton bento, et
ce que publient les comptes que tu suis. Mais il faut ouvrir l'app pour le
savoir : rien ne sonne. Un commentaire attend sans réponse, un nouvel abonné
ne sait pas qu'il a été vu. Les chantiers 22, 23 et 24 avaient laissé le push
de côté exprès (D18 du 22, D9 du 23, D19 du 24) ; l'équipe le demande
maintenant.

### 1.2 Mesuré le 2 décembre 2026, en production

- 94 profils, 37 bentos publiés.
- 8 j'aime, 2 commentaires, 5 abonnements en tout, les derniers datés du
  matin même (les testeurs de la 2.0.0).
- 3 appareils enregistrés pour les push.

Les volumes sont faibles aujourd'hui ; la règle des j'aime (D2) sert le jour
où un bento plaît.

### 1.3 Ce qui rend le chantier simple

Tout l'envoi existe (chantier 17) : les jetons par appareil, le déclencheur
SQL qui appelle le back-office au moment d'un événement (`push_webhook_post`),
le battement `pg_cron` toutes les 5 minutes, l'envoi par `expo-server-sdk`,
la révocation des appareils perdus. Tous les événements existent aussi, dans
les tables des 22 et 23, et l'onglet Notifs sait déjà les mettre en phrases.
Ce chantier ajoute des sortes d'envoi, des réglages et des règles de rythme.

## 2. Objectif et critères de succès

1. **Quelqu'un te suit** : « Nouvel abonné », « @lea te suit. », en moins de
   10 secondes.
2. **Quelqu'un demande à te suivre** (« Valider mes abonnés » allumé) :
   « Demande d'abonnement », « @lea demande à te suivre. ».
3. **Quelqu'un commente ton bento** : « @lea a commenté ton bento »,
   « « Trop bien, Dune en premier ! » », en moins de 10 secondes.
4. **Ton bento est aimé** : le premier j'aime de l'heure part tout de suite,
   « Quelqu'un a aimé ton bento. » ; les suivants attendent la fin de
   l'heure et partent ensemble, « 3 personnes ont aimé ton bento. ». Jamais
   plus d'un push de j'aime par bento et par heure, jamais un nom (D2, D7
   du 24).
5. **Un compte que tu suis publie** : « @lea a publié son bento »,
   « Découvre ses six cases. », ou pour une édition « @lea a publié son
   bento « Mes animés de l'année » ».
6. Chaque sorte se coupe dans Réglages, par téléphone, comme « Mes items ».
7. Le tap ouvre le bon écran : la liste de ses abonnés, demandes en tête,
   les commentaires du bento, la page de son bento, la page du bento publié.
8. Rien ne part vers soi-même, entre comptes qui se bloquent, pour un geste
   défait avant l'envoi, ou deux fois pour le même geste répété.

## 3. Périmètre

**Dans le chantier** : la base (réglages, journal des envois sociaux,
déclencheurs, contraintes élargies), le back-office (route d'envoi, règles,
textes, battement), l'app (réglages, canaux Android, moment de la demande
d'autorisation, tap, notification reçue app ouverte), la recette locale de
bout en bout.

**Hors du chantier** :
- les push pour un succès, un pourquoi ou un commentaire masqués par
  l'équipe, une demande acceptée (l'événement n'existe pas, cf. §4.4) ;
- les réponses à un commentaire sur le bento d'un autre (les commentaires
  sont à plat, seul le propriétaire du bento est prévenu) ;
- la pastille sur l'icône de l'app (`allowBadge: false` reste) ;
- les heures de silence : les gestes sont rares et le téléphone a son propre
  mode concentration ;
- le mail.

## 4. Ce que disent le code et la base

### 4.1 L'envoi du chantier 17

- `push_tokens` (`apps/mobile/supabase/migrations/20260917140000_push_notifications.sql:37-56`) :
  une ligne par appareil, avec deux interrupteurs, `transactional` (allumé
  par défaut) et `editorial` (éteint). Aucune préférence par compte ni par
  sorte. `register_push_token` remet les deux à leur défaut quand le
  propriétaire change (`:128-131`).
- `push_tickets.kind` et `push_health.last_sent_kind` sont contraints à
  `item_moderated` et `edition_released` (`:152` ;
  `20260923100000_push_schedule.sql:81-82`) : **toute nouvelle sorte demande
  d'élargir ces deux contraintes**.
- `push_webhook_post(p_path, p_body)` (`20260917140000:186-217`) appelle le
  back-office avec un jeton du coffre, en 3 s au plus, et rend `false` sans
  rien envoyer si un secret manque.
- `POST /api/push` (`apps/admin/src/app/api/push/route.ts`) : schéma zod
  limité à `item_moderated` (`:20-26`), réponse 202 puis envoi dans `after()`.
- `POST /api/push/tick` (`apps/admin/src/app/api/push/tick/route.ts`) : le
  battement, toutes les 5 minutes.
- `apps/admin/src/lib/push/` : `pipeline.ts` (relit l'événement avant
  d'envoyer, `superseded` sinon), `content.ts` (textes, titre coupé à 60
  caractères), `recipients.ts` (appareils non révoqués, vus depuis moins de
  60 jours, filtrés par régime), `sender.ts`, `tickets.ts`.

### 4.2 L'app

- `NotificationSettings.tsx` : « Mes items » et « Les éditions », pied
  « Réglé sur ce téléphone. ».
- Canaux Android créés par `ensureAndroidChannels` (`src/lib/push-runtime.ts:83-102`) :
  `items`, `editions`, `reminders`.
- La demande d'autorisation du système arrive à deux moments seulement :
  après une proposition d'item, et à l'offre des éditions. **Un compte qui
  n'a jamais proposé d'item n'a jamais été sollicité.**
- `pushTargetFromData` (`src/lib/push.ts:236-262`) ne connaît que trois
  types ; un type inconnu rend `null` et le tap ne mène nulle part.
- `PushResponder` (`app/_layout.tsx:229-255`) navigue **toujours** vers
  `/(tabs)/compose`, qui suit ensuite la cible : ce chemin ne sait pas ouvrir
  une page de bento, des commentaires ou des abonnés.
- La notification reçue app ouverte s'affiche dans l'app (`InAppNotice`, D6
  du 34), sauf sous une modale (D21 du 34).
- `signOutAccount` n'appelle pas `refreshPush` (`src/state/account-flow.ts:55-62`) :
  le jeton reste rattaché à l'ancien compte jusqu'au retour au premier plan.
  Défaut d'avant, sans conséquence jusqu'ici ; avec des push nominatifs, il
  en aurait (§5.6).

### 4.3 L'onglet Notifs (chantier 24)

`notification_events(p_viewer)` (`20261027400000_achievements.sql:268-419`)
calcule à la lecture les sortes `like`, `comment`, `follow`,
`follow_request`, `followed_bento`, entre autres, en écartant soi-même, les
blocages dans les deux sens et les bentos non publiés. Un j'aime ne porte pas
son auteur (D7 du 24). Les phrases sont dans `src/lib/notifications.ts:121-179`,
les taps dans `app/(tabs)/notifications.tsx:235-267`.

### 4.4 Les gestes

- `bento_likes` : retirer supprime la ligne, remettre en crée une neuve ;
  aucun plafond de débit.
- `bento_comments` : 5 par minute, 50 par jour ; `delete_comment` supprime ;
  l'équipe masque (`status = 'hidden'`).
- `account_follows` : `accepted` ou `pending` ; ne plus suivre, refuser ou
  retirer supprime la ligne ; accepter pose `accepted_at` ; 60 abonnements
  par heure.
- `account_blocks` : bloquer supprime les abonnements dans les deux sens.
- `users.accept_likes`, `users.accept_comments`, `users.follow_approval` :
  les réglages de confidentialité.
- La publication d'un bento : `bentos.published_at`, posé par l'app ou par la
  validation du dernier item (chantier 18).

## 5. Design

### 5.1 Les sortes, leurs textes et leur tap

| Sorte (`data.type`) | Titre | Texte | Canal Android | Tap |
|---|---|---|---|---|
| `follow` | Nouvel abonné | @lea te suit. | `followers` « Abonnés » | ses abonnés, `/follows/<moi>` |
| `follow_request` | Demande d'abonnement | @lea demande à te suivre. | `followers` | ses abonnés, `/follows/<moi>`, où les demandes s'affichent en tête avec « Accepter » et « Refuser » |
| `like` (seul) | Un j'aime | Quelqu'un a aimé ton bento. | `likes` « J'aime » | la page de son bento |
| `like` (groupés) | 3 nouveaux j'aime | 3 personnes ont aimé ton bento. | `likes` | la page de son bento |
| `comment` | @lea a commenté ton bento | « Trop bien, Dune en premier ! » | `comments` « Commentaires » | les commentaires, `/comments/<bento>` |
| `followed_bento` | @lea a publié son bento | Découvre ses six cases. | `following` « Comptes suivis » | la page du bento publié |

Pour un bento d'édition, « ton bento » devient « ton bento « Titre » » et
« son bento » devient « son bento « Titre » », coupé à 60 caractères comme
les titres du 17. Le texte d'un commentaire est coupé à 80 caractères, comme
dans Notifs. Le nombre de cases suit le bento (« ses trois cases »).

Tous partent en régime transactionnel au sens du 17 : ce sont des réponses à
son propre contenu ou à ses propres abonnements, pas de la promotion (D5).
L'interrupteur « Mes items », qui porte ce régime pour les items, ne les
coupe pas pour autant : chaque sorte n'obéit qu'au sien (D26).

### 5.2 Le rythme (D2, D8 à D11)

- **Abonnés, demandes, commentaires, publications** : tout de suite, par le
  déclencheur, comme une validation d'item.
- **J'aime** : le premier j'aime reçu sur un bento part tout de suite s'il
  n'en est parti aucun pour ce bento dans l'heure ; sinon il attend. Le
  battement envoie, une heure après le dernier push de j'aime du bento, le
  compte de ceux qui ont attendu : « 3 personnes ont aimé ton bento ». Au
  plus un push de j'aime par bento et par heure.
- **Le même geste ne sonne qu'une fois** (D9) : un j'aime retiré puis remis,
  un abonnement défait puis refait, ne renvoient rien pendant 30 jours. Le
  journal des envois sociaux (§6.1) le garde.
- **Un geste défait avant l'envoi n'envoie rien** (D10) : le back-office
  relit l'événement avant d'envoyer, comme pour un item.
- **Pas de rattrapage** (D11) : les gestes antérieurs à la mise en service
  ne sonnent pas.

### 5.3 Qui reçoit (D12, D13)

Le propriétaire du bento (j'aime, commentaire), le compte suivi (abonné,
demande), chaque abonné accepté du compte qui publie (publication), sur
chacun de ses appareils où :

- le jeton n'est pas révoqué et a été vu depuis moins de 60 jours ;
- l'interrupteur de la sorte est allumé (§5.4), et lui seul : « Mes items »
  éteint ne coupe aucun push social (D26).

Et seulement si :

- l'auteur du geste n'est pas le destinataire ;
- aucun des deux n'a bloqué l'autre ;
- le geste existe encore et reste visible : j'aime présent, commentaire
  `visible`, abonnement présent (et `pending` pour une demande), bento
  publié ;
- l'interrupteur `app_config.notifications_enabled` est allumé, comme pour
  l'onglet Notifs ;
- pour un j'aime, `accept_likes` est allumé ; pour un commentaire,
  `accept_comments` (un commentaire existant sous un réglage éteint depuis ne
  sonne plus).

Une publication n'est annoncée qu'une fois par bento, et seulement à sa
première publication (D13) : une dépublication suivie d'une republication ne
renvoie rien.

### 5.4 Les réglages (D3)

Dans Réglages, la liste « Notifications » gagne quatre lignes, après
« Mes items » et « Les éditions » :

| Ligne | Aide |
|---|---|
| Abonnés | Quand quelqu'un te suit ou demande à te suivre. |
| J'aime | Quand ton bento est aimé, au plus une fois par heure. |
| Commentaires | Quand quelqu'un commente ton bento. |
| Comptes suivis | Quand un compte que tu suis publie un bento. |

Allumées d'office, réglées sur ce téléphone comme les deux premières ; un
canal coupé dans Android affiche « Coupé dans les réglages d'Android. ».
Les lignes suivent le composant `ListRow` du 34, sans dessin nouveau.

### 5.5 Le moment de la demande d'autorisation (D14)

Aujourd'hui, un compte qui ne propose jamais d'item n'est jamais invité à
autoriser les notifications. Ce chantier ajoute un troisième moment : **en
ouvrant Notifs**, si l'autorisation du système n'a jamais été demandée et
que le compte a un profil, une carte en tête de liste propose « Sois prévenu
tout de suite », « Quand quelqu'un te suit, aime ou commente ton bento. »,
bouton « Activer ». Un refus ou la croix la range pour 30 jours, comme
l'offre de la newsletter. Rien ne s'ouvre tout seul : la demande du système
ne part que sur le bouton.

### 5.6 Le tap et l'app ouverte (D15, D16)

- `pushTargetFromData` connaît les cinq sortes ; `PushResponder` navigue
  vers la cible elle-même, et non plus toujours vers Compose, pour les
  sortes sociales (le chemin des items ne change pas).
- App ouverte, la notification s'affiche en `InAppNotice` (D6 du 34) ; son
  « Ouvrir » suit le même chemin. Elle relit aussi la pastille de Notifs.
- À la déconnexion, `signOutAccount` appelle `refreshPush` : le téléphone
  cesse aussitôt de recevoir les push de l'ancien compte (D16).

## 6. La base

### 6.1 Le journal des envois sociaux

Une table `push_social_events`, sans accès client :

| Colonne | Rôle |
|---|---|
| `id` | identifiant |
| `kind` | `follow`, `follow_request`, `like`, `comment`, `followed_bento` |
| `recipient_id` | le destinataire, vers `users` en cascade |
| `actor_id` | l'auteur du geste, **sans clé** (D22) : un compte sans profil pour un j'aime, un profil invité sans compte pour une publication |
| `bento_id` | le bento concerné, s'il y en a un, en cascade |
| `comment_id` | le commentaire, en cascade |
| `created_at` | le geste |
| `sent_at` | l'envoi, nul tant qu'il attend |
| `skipped` | la raison d'un non-envoi : `missing`, `disabled`, `blocked`, `undone`, `hidden`, `unpublished`, `setting`, `expired` (posées par la base), `no_device` (par le back-office) |

Un index unique par geste dédoublonne (D9) : `(kind, recipient_id,
actor_id, bento_id)` pour les j'aime, abonnés, demandes et publications,
`comment_id` pour les commentaires ; le premier en `nulls not distinct`,
pour qu'un abonnement, sans bento, se heurte à lui-même. Les lignes de plus
de 30 jours partent avec la purge de nuit du 17. Pas de contrainte « pas vers
soi » sur la table : `push_social_record` n'en écrit jamais, et une
réclamation peut en faire naître un (D25).

### 6.2 Les déclencheurs

Après insertion dans `bento_likes`, `bento_comments`, `account_follows`, et
au passage de `bentos.published_at` de nul à une date : une ligne du journal
(`on conflict do nothing`), puis, si elle est neuve,
`push_webhook_post('/api/push', {type: 'social', ids})`, un seul appel par
geste avec toutes ses lignes (D23). Comme le déclencheur des items, il avale
toute erreur : un geste ne doit jamais échouer à cause d'un push. Une
publication insère une ligne par abonné accepté. Seul un geste de moins
d'une minute sonne (D24) : la fusion d'un profil invité (chantier 35)
réinsère des abonnements à leur date d'origine.

### 6.3 Les réglages

Quatre colonnes sur `push_tokens`, `social_followers`, `social_likes`,
`social_comments`, `social_following`, booléens allumés par défaut, que le
client peut modifier comme `transactional` ; `register_push_token` les remet
à `true` au changement de propriétaire.

### 6.4 Les contraintes élargies

`push_tickets.kind` et `push_health.last_sent_kind` acceptent `social` ;
`push_tickets` gagne `social_event_id`, pour relier un ticket à son geste.

### 6.5 Compatibilité

La 1.1 et la 0.1.0 n'enregistrent aucun jeton (le 17 n'y est pas) : rien ne
leur arrive. Les builds 2.0.0 de test d'avant ce chantier recevraient les
push sociaux et les afficheraient, mais leur tap ne mènerait nulle part
(§4.2) : acceptable pour des testeurs, et réglé par la build qui embarque ce
chantier. Les colonnes ajoutées ont des défauts, aucune lecture existante ne
change : la compatibilité se prouve comme pour les migrations précédentes,
sur un Supabase local remis dans l'état de la production.

**L'ordre de mise en service.** La migration se joue en production le jour
où le back-office du lot 2 est redéployé, pas avant. Le back-office
d'aujourd'hui répond 400 à `{type: 'social'}`, sans dommage, mais le journal
se remplirait, et le premier battement du nouveau reprendrait les gestes des
24 heures d'avant (D17), contre la D11.

**Et pas après non plus.** Le back-office du lot 2 lit les quatre réglages
de chaque appareil pour tous ses envois, items et éditions compris : déployé
avant la migration, il ne trouverait pas ces colonnes (PostgREST répond 400,
`42703`, mesuré sur la pile locale) et plus aucun push ne partirait. D'où, au
lot 4 : la migration, puis aussitôt le back-office ; et entre la fusion et la
migration, pas de redéploiement du back-office depuis `main`.

## 7. Le back-office

- `POST /api/push` accepte `{type: 'social', ids}` et appelle
  `push_social_take(ids)` : la base relit chaque ligne, applique le §5.3,
  pose `skipped` ou `sent_at`, et rend de quoi écrire chaque push (D21). Le
  back-office choisit les appareils (réglage de la sorte seul, D26 ; 60
  jours) comme au 17, et pose `no_device` s'il n'y en a aucun.
- Le push porte, en plus de `type` (la sorte), de quoi ouvrir sa cible
  (D15), lu par l'app au lot 3 : `userId` (le destinataire, pour ses
  abonnés) pour `follow` et `follow_request` ; `bentoId`, `pseudo` (le
  propriétaire du bento) et `slug` pour `like` et `followed_bento` ;
  `bentoId` et `commentId` pour `comment`. Une valeur absente n'est pas
  envoyée. Le canal Android est celui de la sorte (D6), sans durée de vie :
  un geste reste vrai le lendemain.
- Expo injoignable, ou les appareils illisibles : les lignes prises sont
  rendues (`sent_at` remis à nul), et le battement suivant les reprend
  (D27).
- Les j'aime : s'il est parti un push de j'aime pour ce bento depuis moins
  d'une heure, `push_social_take` laisse la ligne attendre (`sent_at` nul,
  sans `skipped`).
- Le battement (`/api/push/tick`) ajoute une étape, `push_social_due()` :
  ce qui attend depuis plus de 24 heures se range (`expired`) ; pour chaque
  bento dont des j'aime attendent et dont le dernier push de j'aime a plus
  d'une heure, un push groupé, qui compte les auteurs distincts encore
  présents ; puis les lignes neuves de plus d'une minute que le déclencheur
  n'a pas pu passer (back-office injoignable) sont reprises.
- `content.ts` porte les textes du §5.1, testés comme ceux du 17.
- `PushHealthCard` affiche le dernier envoi social comme les autres.

## 8. Lots

1. **La base** : migration (§6), `scripts/check-push-social.sql`, contrôles
   contre une pile locale à part, des défauts introduits exprès (geste vers
   soi, bloqué, défait, doublon, réglage éteint), batterie existante
   inchangée.
2. **Le back-office** : route, règles, battement, textes, tests ; recette
   contre la pile locale avec le récepteur de test du 17.
3. **L'app** : réglages, canaux, carte d'autorisation de Notifs, tap,
   `InAppNotice`, `refreshPush` à la déconnexion ; recette de bout en bout au
   simulateur iOS et à l'émulateur Android, une notification de chaque sorte
   reçue et tapée, la règle de l'heure éprouvée en avançant le journal.
4. **La recette d'ensemble et la mise en service** : 130 et 200 % sur les
   réglages, VoiceOver et TalkBack, la part du 29 (un vrai téléphone, écran
   verrouillé), la migration en production prouvée compatible, le
   back-office redéployé par Clément.

## 9. Définition de terminé

1. Les six textes du §5.1 reçus au simulateur et à l'émulateur, en moins de
   10 secondes pour les sortes immédiates.
2. Chaque tap ouvre la cible du §5.1, app fermée, en arrière-plan et ouverte.
3. Trois j'aime en dix minutes donnent un push tout de suite, puis un push
   groupé « 2 personnes » une heure après le premier ; un j'aime retiré puis
   remis ne donne rien.
4. Rien ne part vers soi, entre comptes bloqués, pour un geste défait, un
   réglage éteint ou un canal Android coupé.
5. Les quatre interrupteurs allumés sur un appareil neuf, réglables,
   remis à leur défaut au changement de compte.
6. La carte « Sois prévenu tout de suite » s'affiche une fois, déclenche la
   demande du système, se range 30 jours.
7. La migration appliquée en production, contrôles verts, lectures des
   versions publiées inchangées ; le back-office redéployé, battement 202.
8. CI locale verte, part du 29 versée.

## 10. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | « Abonnements » couvre les deux sens : qui te suit (et qui demande à te suivre), et ce que publient les comptes que tu suis | Rendue par Clément en QCM le 2 décembre 2026, l'option recommandée : les deux existent déjà dans Notifs, les volumes sont faibles |
| **D2** | Les j'aime partent groupés : au plus un push par bento et par heure, sans nommer personne ; abonnés, demandes, commentaires et publications partent tout de suite | Rendue par Clément en QCM le même jour, l'option recommandée ; un like ne nomme personne (D7 du 24) |
| **D3** | Quatre interrupteurs par téléphone, Abonnés, J'aime, Commentaires, Comptes suivis, allumés d'office | Rendue par Clément en QCM le même jour, l'option recommandée |
| **D4** | Le propriétaire du bento seul est prévenu d'un commentaire | Les commentaires sont à plat (D4 du 22) : pas de fil auquel répondre |
| **D5** | Régime transactionnel au sens du 17 | Réponses à son contenu et à ses abonnements, pas de promotion : la règle 4.5.4 d'Apple n'exige pas d'accord préalable |
| **D6** | Un canal Android par réglage | Chaque sorte se coupe aussi dans Android, comme `items` et `editions` |
| **D7** | Un journal des envois sociaux, plutôt que de relire `notification_events` | Il dédoublonne, garde l'heure du dernier push de j'aime et dit pourquoi un push n'est pas parti ; l'onglet Notifs reste calculé à la lecture (D4 du 24) |
| **D8** | Le premier j'aime de l'heure part tout de suite, les suivants au battement une heure après | La personne sait vite que son bento plaît, sans être harcelée |
| **D9** | Le même geste ne sonne qu'une fois en 30 jours | Un j'aime retiré puis remis crée une ligne neuve (§4.4) |
| **D10** | Le geste est relu avant l'envoi | Comme un item validé puis refusé (`superseded` du 17) |
| **D11** | Aucun rattrapage à la mise en service | Des push sur des gestes de la veille surprendraient |
| **D12** | Les règles de blocage et de confidentialité s'appliquent à l'envoi | Les mêmes que l'onglet Notifs |
| **D13** | Une publication n'est annoncée qu'à la première | Dépublier puis republier ne doit pas réveiller tous les abonnés |
| **D14** | Une carte « Sois prévenu tout de suite » en tête de Notifs, pour qui n'a jamais été sollicité | Sans elle, un compte qui ne propose pas d'item ne reçoit jamais rien ; la demande du système ne part que sur le bouton |
| **D15** | Le tap d'une sorte sociale va droit à sa cible | `PushResponder` passe aujourd'hui par Compose, qui ne sait ouvrir que des cases |
| **D16** | La déconnexion relit l'enregistrement du jeton | Sinon l'ancien compte continue de sonner sur ce téléphone jusqu'au retour au premier plan |
| **D17** | Une ligne du journal que le déclencheur n'a pas pu passer est reprise par le battement, dans les 24 heures | Le back-office peut être redéployé au moment d'un geste |
| **D18** | Pas de pastille sur l'icône de l'app | Inchangé (`allowBadge: false`) ; Notifs a la sienne |
| **D19** | Pas d'heures de silence | Gestes rares ; le mode concentration du téléphone s'en charge |
| **D20** | Le texte d'un commentaire est montré dans le push, coupé à 80 caractères | Il a passé le filtre avant publication (D6 du 22) ; un commentaire masqué ensuite ne part plus |
| **D21** | Les règles du §5.3 et le rythme des j'aime vivent dans la base, en trois fonctions que seul le rôle de service appelle : `push_social_verdict`, `push_social_take` au geste, `push_social_due` au battement ; le back-office garde le choix des appareils, comme au 17 | Relire, décider et marquer dans la même transaction : deux appels simultanés ne prennent jamais la même ligne, deux j'aime du même bento passent un par un (verrou par bento) ; décidé en écrivant la base, lot 1 |
| **D22** | `actor_id` n'a pas de clé étrangère | L'auteur d'un j'aime peut être un compte sans profil (D5 du 22), celui d'une publication un profil invité sans compte (D6 du 23) ; un auteur parti emporte son geste, que le verdict ne retrouve plus (`undone`) ; lot 1 |
| **D23** | Un appel au back-office par geste, `{type: 'social', ids}`, au lieu d'un par ligne | Une publication écrit une ligne par abonné : un seul appel, quel que soit leur nombre ; lot 1 |
| **D24** | Seul un geste de moins d'une minute écrit le journal | La fusion d'un profil invité (chantier 35) réinsère ses abonnements à leur date d'origine : ils ne doivent pas sonner ; un geste de l'app a toujours l'heure de la base ; lot 1 |
| **D25** | Pas de contrainte « pas vers soi » sur le journal ; `push_social_record` n'en écrit jamais, et le verdict range un geste devenu vers soi en `undone` | Trouvé par la batterie existante : sans profil, la réclamation d'un profil invité lui donne l'identifiant du compte, et un j'aime que ce compte lui avait laissé devient, par la cascade, un geste vers soi ; la contrainte faisait échouer la réclamation ; lot 1 |
| **D26** | Chaque push social n'obéit qu'à l'interrupteur de sa sorte ; « Mes items » éteint ne les coupe pas | Rendue par Clément en QCM le 2 décembre 2026, l'option recommandée : chaque ligne des réglages fait ce qu'elle dit ; lot 2 |
| **D27** | Expo injoignable ou appareils illisibles : les lignes prises sont rendues, le battement les reprend | `push_social_take` pose `sent_at` avant l'envoi ; sans cela, un geste serait noté parti alors que rien n'est arrivé. Comme la D17, dans les 24 heures ; un j'aime rendu repart au battement suivant, aucun push de j'aime n'étant parti dans l'heure ; lot 2 |

## 11. Livraison

Sur `feat/ux-40-push-sociaux`, partie de `main` après la fusion du
chantier 39 (PR #155).

### 11.1 Lot 1 · La base

Fait le 2 décembre 2026, contre une pile Supabase locale à part
(`bento-pop-c40`, API sur 54361, base sur 54362, montée comme le dit
`RECETTE-MOBILE.md`), à côté de celles des autres sessions, sans y toucher.

- **`20261202200000_push_social.sql`** : les quatre réglages par appareil et
  `register_push_token` qui les rallume au changement de compte ; le journal
  `push_social_events`, ses index et sa purge ; les quatre déclencheurs, dont
  la publication en deux, à l'insertion et à la mise à jour ; le verdict, la
  prise au geste et le battement (D21) ; la sorte `social` des tickets et de
  la santé. Rejouable : appliquée plusieurs fois de suite, elle ne change
  rien de plus.
- **`check-push-social.mjs`** : 95 contrôles en onze sections, tous verts,
  avec un récepteur local à la place du back-office pour les appels des
  déclencheurs (§6.2). Le ménage de fin retire tout ce que le passage a créé.
- **`check-push-social.sql`** : huit verdicts, tous à `true` sur la pile
  locale.

**Vingt-cinq défauts introduits exprès**, un par un, dans une copie de la
migration : un geste vers soi écrit, la contrainte « pas vers soi » remise
(D25), le verdict qui ne range pas un geste devenu vers soi, qui ignore les
blocages, un j'aime retiré, le réglage des j'aime, l'interrupteur des
notifications, un commentaire masqué ou une demande déjà acceptée ; le
doublon d'un abonnement refait (sans `nulls not distinct`) ; un abonnement
rapporté par une fusion qui sonne (D24) ; une republication qui sonne ; un
abonné en attente prévenu d'une publication ; la règle de l'heure ignorée ;
une ligne déjà prise qui repart ; la prise sans verrou ; le battement qui
n'expire rien ou ne reprend pas les gestes ratés (D17) ; le journal ouvert
en lecture aux comptes ; la prise ouverte aux comptes ; un téléphone qui
garde les réglages du compte précédent ; un réglage éteint d'office ; les
tickets qui refusent `social` ; la purge qui oublie le journal ; un appel
par ligne au lieu d'un par geste (D23). **Tous attrapés**, la migration
d'origine rétablie ensuite repassant tout. Deux ne le sont que par les
verdicts SQL, et c'est voulu : une republication dans les 30 jours retombe
sur sa ligne du journal (D9) et ne sonne pas, et un droit de lecture sur le
journal ne montre rien tant qu'aucune règle RLS ne l'ouvre.

**La batterie existante a trouvé un vrai défaut**, dans la première version
de la migration : la réclamation d'un profil invité, sans profil, échouait
dès que le compte avait aimé un bento de l'invité. La réclamation donne au
profil invité l'identifiant du compte ; par la cascade, le j'aime devenait
un geste vers soi, que la contrainte du journal refusait. La contrainte est
retirée, le verdict range ce geste en `undone` (D25), et la section 11 du
script rejoue la réclamation, sans profil et en fusion. Les défauts ont aussi
montré qu'un contrôle ne prouvait rien : le j'aime, effacé par la
réclamation, masquait la nouvelle règle du verdict. Un contrôle direct
s'ajoute, un geste vers soi inscrit à la main.

**Décidé en écrivant la base**, et reporté plus haut : les règles d'envoi
dans la base, en trois fonctions (D21, §7) ; `actor_id` sans clé (D22, §6.1) ;
un appel par geste (D23, §6.2) ; la fenêtre d'une minute (D24, §6.2) ; pas
de contrainte « pas vers soi » (D25, §6.1).

**Compatible : la batterie existante, avant et après.** Les quatorze
contrôles de `apps/mobile/scripts` qui tournent sur cette pile, joués avant
la migration, puis après sa version finale : **mêmes résultats, script par
script**. `check-privileges.ts` (75 contrôles, dont les lectures et
écritures des versions publiées), `check-types.ts`, `check-achievements.mjs`,
`check-admin-users.mjs`, `check-follows.mjs`, `check-notifications.mjs`,
`check-popular-items.mjs`, `check-social-links.mjs`, `check-social.mjs`,
`check-whys.mjs`, `check-write-path.mjs` et `check-guest-claims.mjs` (85
contrôles) passent des deux côtés. Les deux échecs connus du 35 sont là
avant comme après : `check-search-bentos.mjs` attend des items que le
catalogue local n'a pas, et `check-public-bento.ts` bute sur les profils
`invite<horodatage>` que chaque passage de `check-privileges.ts` laisse
derrière lui. `check-account.mjs` n'a pas tourné : il lit ses codes dans
Mailpit, que cette pile ne démarre pas, et la migration ne touche pas
l'authentification.

**Pas encore en production.** La migration se joue avec le back-office du
lot 2, pas avant (§6.5), puis `check-push-social.sql`.

### 11.2 Lot 2 · Le back-office

Fait le 2 décembre 2026, sur la même pile locale.

- **`/api/push`** accepte `{type: 'social', ids}` en plus des items, une
  liste de 1 à 10 000 identifiants, dédoublonnés ; il répond 202 aussitôt
  et envoie ensuite, comme pour un item. Sans jeton, 401 ; une liste vide ou
  un identifiant illisible, 400.
- **`pipeline.ts`** : `notifySocial` au geste, `sendDueSocial` au battement,
  qui passe après l'annonce des éditions et avant les accusés d'Expo, chaque
  étape gardée seule. Un envoi par lot, un ticket par message accepté,
  relié à son geste (`social_event_id`) ; `no_device` posé quand aucun
  appareil ne reste ; les lignes rendues si Expo ne répond pas (D27).
- **`recipients.ts`** : l'audience sociale, le destinataire seul, sur ses
  appareils dont le réglage de la sorte est allumé (D26).
- **`content.ts`** : les textes du §5.1, le nombre de cases en lettres
  jusqu'à douze, les titres d'édition coupés à 60 caractères, le
  commentaire à 80 ; des replis quand le pseudo manque (« Quelqu'un »,
  « Un compte que tu suis ») ; les données du tap et les canaux (§7).
- **`store.ts`** : les trois fonctions de la base, la lecture des appareils
  par lots de 100 comptes, les quatre réglages lus avec chaque appareil.
- **`PushHealthCard`** : « push social » comme dernier envoi, vu à l'écran
  sur le tableau de bord, avec une session simulée contre la pile locale.
- **`packages/supabase-mobile`** : les types du journal, des trois fonctions
  et des colonnes nouvelles.

**411 tests du back-office, tous verts**, dont 27 nouveaux : 12 sur les
textes, les données et les canaux, 4 sur l'audience, 11 sur l'envoi.
**Treize défauts introduits exprès** dans le code, un par un : un réglage
social ignoré ; « Mes items » exigé (contre D26) ; un j'aime qui nomme son
auteur (contre D2) ; un commentaire coupé à 200 caractères ; les demandes
sur un canal que l'app ne crée pas ; un bento d'édition sans son titre ; le
tap d'un j'aime sans le bento ; une ligne sans appareil pas rangée ; des
gestes pas rendus quand Expo ne répond pas ; tous les tickets reliés au
même geste ; le battement sans les push sociaux ; des gestes perdus quand
les appareils sont illisibles ; un push social noté comme item à la santé.
**Tous attrapés**, le code d'origine rétabli repassant tout.

**De bout en bout, 29 contrôles verts**, rejoués quatre fois : le
back-office en développement contre la pile locale, ses déclencheurs
branchés dessus par le coffre, et un faux Expo local à la place d'Expo (le
SDK lit `EXPO_BASE_URL`). Huit push reçus, chacun avec son texte, son canal
et ses données : un abonné, une demande, un premier j'aime, « 2 nouveaux
j'aime » au battement une fois le journal avancé d'une heure, un
commentaire, une publication (« Découvre ses deux cases. »), un abonné
prévenu avec « Mes items » éteint (D26), et un abonné repris au battement
après une panne simulée d'Expo (D27). Rien ne part pour son propre
commentaire, ni vers un téléphone où « Commentaires » est éteint (la ligne
se range en `no_device`), ni vers qui ne suit pas le compte qui publie ; un
j'aime retiré puis remis ne réécrit rien (D9). Le ménage de fin retire tout,
secrets du coffre compris.

**Mesuré : du geste au message chez Expo, 32 à 57 ms**, sauf quand le
travailleur de `pg_net` attend son tour suivant : le premier j'aime, qui
suit de près la demande d'abonnement, a mis 950 à 963 ms à chaque passage.
Les horodatages le situent dans `pg_net` seul : geste écrit à 11:17:11.322,
réponse du back-office rangée à 11:17:12.237, message chez Expo à
11:17:12.281. Et `pg_net` seul, sans le back-office, a rendu ses réponses
en 0 à 880 ms sur treize appels. Les
push d'items du 17 passent par le même chemin ; la DoD demande moins de
10 secondes.

**Pas encore en production**, comme le lot 1 : migration et back-office
partent ensemble au lot 4, dans cet ordre (§6.5).
