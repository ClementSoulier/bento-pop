# Chantier 46 · Les événements

> Planifié le 12 décembre 2026, en l'absence de Clément, à l'option
> recommandée : les décisions du §10 sont **à relire**. Écrans e01 à e05 du
> design (`docs/design-2-5/`), décisions D10, D18 et D32 à D36 de la roadmap.
> Posé sur le 45 (les codes) et le 49.

## 1. En une phrase

Sur un salon, le stand offre **une vignette légendaire par jour**, numérotée
(« 37/200 ») : par un QR qui tourne à l'écran, ou par une carte imprimée.

## 2. Ce qui existe déjà

- la série d'événement, la légendaire réservée à ces séries, le numéro d'un
  exemplaire (`serial`), la source `event` : posés au 43 ;
- le code à usage unique (`kind = 'card'`) et son usage : posés au 45 ;
- le sceau « 37/200 » et « Exemplaire 37 sur 200 » : dessinés dans l'app ;
- le lien `/vignette/…`, sa page sur le site, sa feuille dans l'app.

Il manque : l'événement lui-même et ses stocks, le QR tournant et son écran,
les lots de cartes et leur impression, le badge du salon, les refus du stand.

## 3. La base (projet mobile)

### 3.1 L'événement

`vignette_events`, une ligne par série d'événement :

| Colonne                                   | Rôle                                                     |
| ----------------------------------------- | -------------------------------------------------------- |
| `series_id`                               | la série, de sorte `event`                               |
| `agenda_id`                               | l'événement de l'agenda du site, pour mémoire            |
| `name`, `place`, `stand`                  | recopiés de l'agenda, modifiables ; `name` 18 signes max |
| `starts_on`, `ends_on`                    | les jours du salon, à Paris                              |
| `logo_url`                                | le logo du salon, facultatif : sinon son nom             |
| `stand_state`                             | `off`, `live`, `paused`                                  |
| `stand_key`, `stand_code`, `stand_secret` | le lien de l'écran, et ce qui fabrique les jetons        |

### 3.2 Les stocks

`vignette_event_days`, une ligne par légendaire : son jour (`day`), le
tirage (`total`), la part des cartes (`cards`), ce que le QR a donné
(`qr_given`). Une seule légendaire par jour et par série (D32).

**Les numéros** (D33) : le QR donne 1, 2, 3… jusqu'à `total - cards`, dans
l'ordre d'arrivée ; les cartes portent les derniers. Un index unique sur
`(vignette_id, serial)` garantit qu'un numéro n'existe qu'une fois, même
retiré.

**Une seule fois par compte** (D32) : `vignette_event_receipts` garde qui a
reçu quelle légendaire, par le QR ou par une carte. Une vignette retirée ou
échangée plus tard ne rouvre pas le droit.

### 3.3 Le jeton du stand

Le QR porte `https://bento-pop.com/vignette/` et **12 signes**, dans
l'alphabet des cartes. Rien n'est écrit en base à chaque tour : le jeton se
calcule.

| Signes | Contenu                                                            |
| ------ | ------------------------------------------------------------------ |
| 1-2    | le stand (`stand_code`)                                            |
| 3-5    | la tranche de 30 secondes, modulo 11 jours                         |
| 6-12   | 35 bits de HMAC-SHA256 de la tranche, par le secret de l'événement |

Un jeton vaut **sa tranche et la suivante**, soit 30 à 60 secondes : le temps
d'ouvrir l'app. Passé ça, « Ce code a déjà changé ». Un jeton qui n'a pas la
bonne signature est un code inconnu, et compte comme un raté.

L'app envoie le jeton comme un code : `preview_vignette_code` et
`use_vignette_code` le reconnaissent avant de chercher un code.

### 3.4 Les refus

Dans cet ordre, après l'interrupteur et le plafond :

| Refus            | Quand                                                       |
| ---------------- | ----------------------------------------------------------- |
| `unknown` (raté) | la signature ne va pas, ou le lien de l'écran a été révoqué |
| `event_over`     | le salon est fini, ou l'écran est arrêté                    |
| `event_owned`    | ce compte a déjà celle du jour ; rend son numéro            |
| `stand_stale`    | le QR a changé                                              |
| `event_sold_out` | plus un numéro pour le QR aujourd'hui                       |
| `needs_account`  | compte pas encore gardé (E4)                                |

Une **carte** suit les règles du 45, plus deux : `event_owned`, sans
consommer la carte, qui peut aller à quelqu'un d'autre ; et son numéro se
pose sur l'exemplaire.

### 3.5 L'écran du stand

`stand_screen(p_key)`, lisible par le rôle anonyme, qui ne rend rien sans la
bonne clé : l'état, le nom et le logo du salon, le jeton de la tranche et sa
fin, les exemplaires restants du jour. États : `soon`, `live`, `paused`,
`sold_out`, `over`.

### 3.6 Les cartes

`vignette_card_lots` : un lot par légendaire, ses numéros, son auteur, sa
coupure. Chaque carte est un `vignette_codes` de sorte `card`, avec
`lot_id` et `serial`. **La base ne garde que l'empreinte du code.** Une
carte s'ouvre le jour de sa vignette et n'a pas de fin (E5). Couper un lot
coupe ses cartes pas encore utilisées.

### 3.7 Ce que lisent l'app et le site

- `collection_catalogue` gagne le salon (nom, lieu, stand, dates, logo), et
  par vignette son jour et son tirage ;
- `account_collection_of` gagne `serial` : la page d'un compte montre le
  sceau de ses légendaires.

## 4. L'app

- **L'album** (e01) : pendant le salon, la carte « Exclusive Japan Expo
  2027 » et sa boîte en tête, « 1/4 · jusqu'au 11 juillet ».
- **La série** (e01) : « En cours », les dates et le lieu.
- **La vignette** (e02) : le badge du salon, le sceau, « Exemplaire 37 sur
  200 », « QR du stand, 8 juil. 2027 » ou « Carte du stand ».
- **La révélation** (e03) : la même que celle d'un code, le nom du salon en
  autocollant, « Exemplaire 37 sur 200, à ton nom. » Sans étape de plus :
  l'appareil photo ouvre l'app, la vignette est là.
- **Les quatre refus** (e03), et « Garde ton compte d'abord » (E4).

## 5. L'écran du stand (site)

`bento-pop.com/stand/<clé>`, jamais indexé, en dehors du gabarit du site :
télé 1920 × 1080 et tablette en portrait (e04). Il demande son état toutes
les 3 secondes, et le nouveau jeton dès la fin de la tranche. Un QR périmé
ne s'affiche jamais : sans nouvelles, « Connexion perdue, on réessaie ».
L'écran ne se met pas en veille (`wakeLock`).

**Le QR est dessiné par nous** (`packages/ui/src/qr`) : mode octet,
correction M, versions 1 à 6. Pas de dépendance, et le même pour la carte.

## 6. Le back-office

Collection, onglet **Événements** :

- **la fiche** : partir d'un événement de l'agenda, ajuster nom, lieu,
  stand, dates, logo ;
- **les stocks** : une ligne par légendaire, son jour, son tirage, la part
  des cartes ; donnés et restants en direct. Figés dès le premier exemplaire
  ou le premier lot ;
- **l'écran du stand** : ouvrir, mettre en pause, reprendre, arrêter,
  révoquer le lien, copier le lien ;
- **les cartes** : créer le lot, l'imprimer, couper une carte ou le lot, et
  l'état de chaque numéro. Le compte qui a utilisé une carte est montré.

### 6.1 L'impression

Le back-office ouvre **une page d'impression au gabarit exact** (69 × 94 mm,
recto puis verso, une page par face). Chrome l'enregistre en PDF, en RVB et
en vectoriel, comme le design l'a fait pour e05 (D35). Pas de fabrique de
PDF à embarquer sur le serveur (E1).

**Les codes en clair** ne vivent que dans un fichier du bucket privé
`vignette-cards` du Supabase du site, à part des empreintes. La page
d'impression le relit : une réimpression marche toujours, et suit le gabarit
si Rob le retouche. Chaque ouverture est journalisée.

## 7. Ce que ce chantier ne fait pas

- la machine à capsules du stand (D10) ;
- des cartes pour autre chose qu'une légendaire d'événement ;
- l'échange des légendaires (47) ;
- l'envoi à l'imprimeur : la commande reste à l'équipe.

## 8. Mise en service

Un accord de Clément par étape, après le 45 et le 48 :

1. la migration mobile `20261212200000_evenements.sql` ;
2. la migration du site, `20261212210000_bucket_cartes.sql`, pour le bucket
   privé ;
3. le back-office et le site redéployés : ils le sont dès la fusion, donc avant
   les deux migrations, sans risque (voir « Avant la PR », §11) ;
4. l'app, dans la build 2.5 si elle n'est pas partie, sinon à distance ;
5. **un essai complet sur un faux salon d'un jour**, en brouillon d'abord,
   puis avec une carte imprimée sur papier et scannée par de vrais
   téléphones.

Le gabarit de Rob et un bon à tirer papier passent avant toute commande.

## 9. Les lots

1. **La base** : événements, stocks, jeton, refus, écran, cartes ; contrôles.
2. **L'app** : badge, album, série, fiche, révélation, refus.
3. **Le back-office** : la fiche, les stocks, l'écran du stand.
4. **L'écran du stand** sur le site, et le QR.
5. **Les cartes** : le lot, la page d'impression, les coupures.
6. **La recette d'ensemble.**

## 10. Décisions

Prises à l'option recommandée, **à relire**.

| #      | Décision                                                                                                                                                                                              |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **E1** | Le PDF sort de Chrome, depuis une page d'impression du back-office, au lieu d'une fabrique sur le serveur : deux clics de plus, rien à installer, le dessin exact du design                           |
| **E2** | Les codes en clair restent dans un bucket privé du site, pas dans la base : la page d'impression les relit. Même niveau de secret que le PDF gardé que prévoyait la roadmap                           |
| **E3** | Un jeton du stand vaut 30 à 60 secondes : sa tranche et la suivante. Une photo envoyée à un ami à côté passe ; une photo publiée, non                                                                 |
| **E4** | Au stand, un compte pas encore gardé lit « Garde ton compte, puis vise l'écran encore une fois ». Contrairement au code (45), rien n'est mis de côté : sinon des comptes jetables videraient le stock |
| **E5** | Une carte marche dès le jour de sa vignette, sans date de fin : elle est dans la poche de quelqu'un. Elle reste coupable une par une                                                                  |
| **E6** | Le stock se fige au premier exemplaire donné ou au premier lot tiré : les numéros sont déjà imprimés                                                                                                  |
| **E7** | Un numéro coupé ou retiré ne ressort jamais. « 200 exemplaires » est un plafond, pas une promesse                                                                                                     |
| **E8** | Le QR donne la vignette tout de suite, sans feuille de confirmation : il y a la queue derrière                                                                                                        |

## 11. Livraison

### Lot 1, la base (12 décembre 2026)

`20261212200000_evenements.sql`, rejouée deux fois sur la pile locale ;
`check-events.mjs` (80 contrôles) et `check-events.sql` (lecture seule, pour
la production). Les contrôles de la collection, des capsules, des codes et
des succès passent toujours par-dessus.

Les fonctions du 45 ne sont pas réécrites : `vignette_code_attempt` reconnaît
le jeton du stand avant de chercher un code, et pose le numéro d'une carte.

### Lot 2, l'app (12 décembre 2026)

L'album montre un salon en cours : sa carte sous le compte, sa boîte en tête
de l'étagère, ses jours et son lieu dans la série, son badge et le sceau
numéroté sur la vignette. Le QR du stand ouvre directement la révélation,
« Exemplaire 37 sur 200, à ton nom », avec les confettis. Les cinq refus ont
leur Popy, leur titre et leur suite.

**Écarts avec le dessin, à relire** :

- la pastille « Légendaire » de la carte de l'album est au-dessus du titre,
  pas à gauche : le texte y gagne toute la largeur ;
- aucun refus ne parle d'échanger un double avant le 47 ;
- « Toutes sont parties » ne dit pas « les 200 exemplaires » : il peut rester
  des cartes ;
- une carte qui ne peut pas servir à son porteur le dit : « Cette carte n'a
  pas servi : offre-la ! ».

Une carte lue avant son jour répond « Ce code ne correspond à rien », comme
un code d'épisode pas encore ouvert (D12) : l'équipe ne donne que les cartes
du jour.

Vu sur iPhone SE, au réglage d'origine et au plus grand texte. Android et
VoiceOver restent pour la recette d'ensemble (lot 6).

### Lot 3, le back-office (12 décembre 2026)

Collection, onglet **Événements** : la liste des salons, et la page d'un
salon avec l'écran du stand (ouvrir, pause, arrêter, copier ou révoquer le
lien), le suivi qui se relit seul toutes les dix secondes pendant le salon,
la fiche et les stocks. Un bandeau dit avant l'ouverture ce qui bloquerait :
collection ou codes éteints, série pas sortie, légendaire sans jour, jour
sans vignette.

**La fiche et les stocks s'enregistrent d'un seul geste**, ou pas du tout :
`admin_save_event` a gagné `p_days`. Séparés, les garde-fous de la base
refusaient de décaler un salon entier, ou d'échanger deux jours. Changer le
premier jour décale tout le reste.

L'agenda du site a une ligne par date : les lignes du même titre qui se
suivent font un seul salon à proposer.

Contrôlé par `fairs.test.ts` et `scripts/check-fairs-bo.ts` (21 contrôles
contre la pile locale), et vu dans Chrome : un salon rempli depuis l'agenda,
décalé, ouvert, puis scanné par l'iPhone SE ; le chiffre a suivi.

### Lot 4, l'écran du stand (12 décembre 2026)

`/stand/<clé>` et son état `/stand/<clé>/etat`, jamais en cache, jamais
indexés, sans référent. La page tient à l'échelle de l'écran : le dessin de
la télé, ou celui de la tablette en portrait.

**Un QR ne périme jamais à l'écran.** Sans réponse depuis huit secondes, il
laisse la place à « Connexion perdue, on réessaie », alors que son jeton
valait encore. La même règle couvre une tablette qui sort de veille.

Trois états de plus que le dessin : **« C'est pour bientôt »** avant
l'ouverture, « Ce lien ne marche plus » quand le lien est révoqué pendant
que l'écran tourne, et un bouton « Plein écran » qui ne paraît qu'au
mouvement de la souris. « Merci, Japan Expo ! » ne parle pas d'échange avant
le chantier 47.

**Notre QR** (`packages/ui/src/qr`) : le décodeur de macOS a relu à
l'identique 29 textes dessinés, versions 1 à 6, et les deux captures de
l'écran, même réduites à 800 pixels de large.

L'album et la boîte partagée du site montrent le sceau « 37/200 » et
l'étiquette du salon ; l'aperçu de lien, le numéro seul.

**Rien n'est joué en production.**

### Lot 5, les cartes (12 décembre 2026)

Sur la page du salon, « Les cartes à code » : créer le lot d'une légendaire,
l'imprimer, voir l'état de chaque numéro, couper une carte ou tout le lot.

**Les codes vont au coffre avant la base.** Une coupure entre les deux laisse
un fichier sans lot, que l'essai suivant reprend ; l'inverse aurait laissé
un lot dont personne n'a les codes. Le coffre est le bucket privé
`vignette-cards` du Supabase du site : aucune règle, donc la session d'un
admin n'y lit rien, seul le serveur du back-office l'ouvre.

**Rien ne s'imprime sans preuve.** La page compare chaque code du coffre à
l'empreinte de la base ; au premier écart, elle refuse. Elle laisse de côté
les cartes coupées et celles déjà utilisées : une carte réimprimée qui ne
donne plus rien serait pire que pas de carte. Chaque ouverture va au journal.

**Un lot coupé ne se refait pas** : ses numéros sont perdus (E7). La fenêtre
le dit avant de couper.

Contrôlé sur le PDF sorti par Chrome, pour un lot de 50 : 100 pages, et sur
chaque verso le QR, le code en clair et le numéro concordent. Le QR et sa
tuile sont aux cotes de e05, à 0,05 mm près. La page du PDF fait 69,17 ×
93,81 mm : Chrome arrondit, le PDF du design a le même écart. Il reste dans
le fond perdu, mais **le dire à l'imprimeur**.

**Pas vu** : une carte sur du papier.

**Rien n'est joué en production**, ni la migration du site.

### Lot 6, la recette d'ensemble (12 décembre 2026)

La boucle entière, sur la pile locale : salon et lot créés au back-office,
PDF sorti par Chrome, code d'une carte lu sur le verso, lien ouvert sur
l'iPhone SE et le Pixel 8, exemplaires **153** et **155** dans l'album avec
leur sceau, comptes nommés dans le suivi du lot, et 47 cartes sur 50 encore à
imprimer.

Quatre défauts trouvés et corrigés :

- **les feuilles s'empilaient** : un second lien ouvert sans fermer le
  premier (la carte suivante, le QR du stand visé une deuxième fois) se
  posait par-dessus. La vignette fermée, l'ancien refus revenait, et la fiche
  s'ouvrait en carte flottante. La feuille devant est reprise avec le nouveau
  code (`lib/link-sheet.ts`) ;
- **une demande avalée** : le lien ouvert pendant « Garde ton bento » la
  faisait disparaître sur iPhone sans réponse, et plus aucune demande ne se
  montrait ensuite. Elle attend maintenant que la vignette soit refermée ;
- **« Garder mon compte » sans bento** : une vignette mise de côté invitait à
  garder un compte qui n'a encore rien à garder. C'est « Composer mon bento »
  d'abord, sur la feuille du lien comme sur « J'ai un code » ;
- **une réimpression** ressortait les cartes déjà utilisées (lot 5).

Les deux premiers venaient du 45, dont la feuille n'est pas encore en ligne.

Rejoué : les cinq contrôles de la base (620 vérifications), les 30 du
back-office, la suite de bout en bout du site (118), les tests de l'app, du
back-office et du site.

**Vu** : iPhone SE ; Pixel 8, texte à 100 % et les refus à 200 % ; l'arbre
d'accessibilité d'Android, qui dit le numéro d'exemplaire.

**Pas vu** : une carte sur du papier ; une vraie télé ou une vraie tablette au
stand ; un vrai logo de salon ; VoiceOver écouté ; le vrai lien `https` lu par
l'appareil photo, qui demande le site en ligne.

**Rien n'est joué en production.**

### Avant la PR (13 décembre 2026)

`main` reporté (48, 49, saison des épisodes, récupération de compte,
catalogue), sans conflit. Le compte des actions journalisées du back-office
passe à 79 : six de `main`, six d'ici.

**La fusion passe avant les migrations**, parce qu'elle redéploie tout de
suite le site et le back-office. Vu sur une base au niveau de la production,
collection allumée :

- le back-office marche, et seul l'onglet « Événements » dit que la migration
  n'est pas jouée ;
- l'album, la boîte complète, son image de partage et la page d'une vignette
  sont les mêmes avant et après la migration ;
- l'adresse d'un stand, que personne n'a encore, ne casse rien.

Les deux migrations, jouées deux fois de suite, passent. Rejoué ensuite :
collection, capsules, codes, événements, invités, récupération de compte,
succès, sans échec ; 118 tests de bout en bout sur le site.
