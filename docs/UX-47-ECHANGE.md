# Chantier 47 · L'échange

> Planifié le 12 décembre 2026, en l'absence de Clément, à l'option
> recommandée : les décisions du §10 sont **à relire**. Écrans x01 à x09 du
> design (`docs/design-2-5/`), décisions D4, D19 et D37 à D40 de la roadmap.
> Posé sur le 46 (les événements).

## 1. En une phrase

Deux comptes échangent **un double contre un double** : à distance entre
abonnés mutuels, en trois jours pour répondre, ou en vrai, par un QR lu sur le
téléphone de l'autre.

## 2. Ce qui existe déjà

- un exemplaire par ligne (`vignette_copies`), sa provenance `trade` et son
  numéro : posés au 43 ;
- les abonnements, les blocages, Notifs et les push sociaux (22, 23, 24, 40) ;
- l'adresse `bento-pop.com/echange/<jeton>`, déclarée dans l'app au 49 ;
- le QR dessiné par nous (`packages/ui/src/qr`), posé au 46.

Il manque : la proposition, la réponse, l'échange en vrai, l'histoire d'un
exemplaire, et de quoi surveiller.

## 3. La base (projet mobile)

### 3.1 Un échange

`vignette_trades`, une ligne par échange :

| Colonne                                         | Rôle                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `mode`                                          | `remote` (à distance), `live` (en vrai)                            |
| `status`                                        | `open`, `done`, `refused`, `cancelled`, `expired`, `voided`        |
| `from_user`, `to_user`                          | qui propose, qui répond ; en vrai, `to_user` arrive avec le choix  |
| `give_vignette`, `get_vignette`                 | ce que `from_user` donne, ce qu'il reçoit                          |
| `give_copy`, `get_copy`                         | les deux exemplaires, choisis au moment où l'échange se fait       |
| `token_hash`                                    | l'empreinte du QR ; le jeton n'est jamais gardé en clair           |
| `from_ok_at`, `to_ok_at`                        | en vrai, les deux confirmations                                    |
| `expires_at`, `closed_at`, `voided_at` et `_by` | 3 jours (D37) ou 2 minutes (D39), la fin, l'annulation de l'équipe |

Un échange `open` dont l'heure est passée se lit `expired` partout, sans
attendre le passage qui l'écrit.

### 3.2 Les doubles libres

**Ce qu'un compte peut donner** d'une vignette : ses exemplaires, **moins
un**, moins ceux qu'il a déjà en jeu. Une seule fonction le dit
(`trade_spares`), et tout le reste la lit.

La vignette demandée n'est pas bloquée chez l'autre : il peut s'en servir
ailleurs, et tout est revérifié quand il accepte.

### 3.3 L'échange se fait

Deux verrous, un par compte, toujours dans le même ordre. Les conditions sont
relues, puis **les deux exemplaires changent de mains** : la même ligne, avec
son numéro (D19). Sa provenance devient `trade`, sa date celle de l'échange,
et il redevient « Nouvelle ».

C'est **le plus récent** qui part : le premier reste, avec sa date.

`vignette_copy_moves` garde chaque passage : de qui, à qui, quand, par quel
échange, et la provenance d'avant. C'est l'histoire (x07), et ce qui permet de
revenir en arrière.

### 3.4 Les refus

Dans cet ordre, à la proposition, à la lecture du QR et à la réponse :

| Refus            | Quand                                                          | Dessin |
| ---------------- | -------------------------------------------------------------- | ------ |
| `disabled`       | l'interrupteur est éteint                                      |        |
| `needs_account`  | mon compte n'est pas gardé                                     | x08-4  |
| `suspended`      | l'équipe a coupé mes échanges                                  |        |
| `impossible`     | l'un a bloqué l'autre, son compte n'est pas gardé ou est coupé | x08-5  |
| `not_mutual`     | à distance, sans abonnement des deux côtés                     | x08-1  |
| `daily_limit`    | 5 échanges faits aujourd'hui, à Paris (D38)                    | x08-2  |
| `proposal_limit` | 20 propositions envoyées aujourd'hui (T6)                      |        |
| `in_play`        | tous mes doubles de cette vignette sont déjà proposés          | x08-3  |
| `not_double`     | je n'ai pas de double de cette vignette                        |        |
| `gone`           | l'autre n'a plus ce double, ou je l'ai déjà                    |        |
| `other_limit`    | l'autre a fait ses 5 échanges du jour                          |        |

### 3.5 À distance

`trade_partners` rend les abonnés mutuels, leurs vignettes et leurs doubles
qui me manquent ; `trade_offers`, ces doubles ; puis `propose_trade`,
`answer_trade`, `cancel_trade`, `my_trades`.

### 3.6 En vrai

1. `start_live_trade` : je choisis un double, un jeton de 12 signes vaut
   **2 minutes** (D39). Un nouveau jeton annule le précédent.
2. `read_live_trade` : l'autre lit le QR ; son app montre ma proposition et
   ses doubles, ceux qui me manquent d'abord.
3. `choose_live_trade` : il choisit. L'échange est à lui, et il reste deux
   minutes pour confirmer.
4. `confirm_live_trade`, des deux côtés, dans n'importe quel ordre, sur la
   vignette affichée : changer d'avis efface les confirmations.

Mon téléphone relit l'échange toutes les 1,5 seconde pendant que le QR est
montré.

### 3.7 Le ménage

`trades_sweep`, toutes les cinq minutes : les propositions échues passent à
`expired` et préviennent qui les a faites ; les QR jamais servis
disparaissent après un jour.

Un blocage ferme les propositions ouvertes entre les deux comptes : chez
l'autre, elle est « Refusée », sans push (T8). Un compte supprimé ferme les
siennes.

### 3.8 Notifs, push, récap

- Notifs : proposé, accepté, refusé, expiré (x09), et annulé par l'équipe.
- Push : les quatre premiers, réglage « Échanges » par appareil (T9).
- Récap Discord : les échanges faits dans les 24 heures.
- Succès : un compteur `trades`, sans succès créé d'office (T12).

### 3.9 Un compte récupéré

Récupérer un compte perdu (chantier 50) n'est pas un échange. Le profil refait
change d'identifiant, attend à côté, puis se fond dans l'ancien : ses
vignettes le suivent, les retirées aussi, et **rien de ce qui touche à
l'échange ne s'y perd** : propositions ouvertes, échanges faits, histoire des
exemplaires, échanges du jour, et l'échange que l'équipe lui a coupé. Une
proposition entre deux comptes dont l'un a bloqué l'autre se ferme.

La migration reprend pour cela deux fonctions du 50, `absorb_profile` et
`carry_account_rows`. Elle vient donc **après**
`20261213200000_recuperation_compte.sql`.

## 4. L'app

- **Mes doubles** (x01) : depuis Collection, dès qu'on a un double ou un
  échange. « Proposer un échange », « En vrai », « Mes échanges ».
- **Proposer** (x02) : quatre étapes dans un écran ; depuis la fiche d'une
  vignette en double, la première est déjà faite.
- **Une proposition** (x03) et **Mes échanges** (x04).
- **En vrai** (x05) : l'écran du QR, et celui qu'ouvre le lien.
- **L'échange fait** (x06) : les deux vignettes se croisent en 420 ms, se
  posent, « Échange fait ». Sans animation : un fondu.
- **L'histoire** (x07) : depuis la fiche de sa vignette.
- **Les refus** (x08), en feuille, avec un pictogramme.
- **Notifs** (x09), et le réglage « Échanges ».

## 5. Le site

`bento-pop.com/echange/<jeton>` pour qui n'a pas l'app : ce qui se passe, les
deux stores, « J'ai l'app : ouvrir » sur un téléphone. La page ne lit pas la
base.

## 6. Le back-office

- l'interrupteur des échanges, avec les trois autres ;
- **Collection, onglet Échanges** : le journal (qui, quoi, quand, état),
  filtré par état et par pseudo ;
- **annuler un échange** : chaque exemplaire revient à son propriétaire,
  motif obligatoire. Impossible si l'un des deux est reparti ailleurs ;
- la fiche d'un compte : ses échanges, **couper ou rendre** l'échange, motif
  obligatoire.

Chaque geste est journalisé.

## 7. Ce que ce chantier ne fait pas

- plusieurs vignettes contre une, ni un don ;
- une contre-proposition : on refuse, puis on propose ;
- un message joint à une proposition ;
- une légendaire de salon : elle ne s'échange jamais (T1).

## 8. Mise en service

Un accord de Clément par étape, après le 46 et la récupération d'un compte
(50) :

1. la PR et sa fusion, qui redéploie le back-office et le site. Sans la
   migration, tout marche comme avant : l'onglet Échanges dit qu'il l'attend,
   et les push partent (le réglage « Échanges » absent vaut « allumé ») ;
2. la migration mobile `20261214100000_echanges.sql`, qui pose l'interrupteur
   **éteint**, puis `check-trades.sql` et `check-account-recovery.sql` en
   lecture seule. **Avant d'allumer la collection** : elle corrige deux
   défauts de la récupération d'un compte (§11, 14 décembre) ;
3. l'app, dans la build 2.5 si elle n'est pas partie, sinon à distance ;
4. un essai entre deux comptes de l'équipe, puis l'interrupteur.

La branche `feat/ux-49-jour-j` touche la même page que ce chantier,
`vignette/[code]/page.tsx`. Un seul conflit à la fusion, sur ses imports :
garder ceux d'ici, et `appVignetteLink` et `smartAppBanner` du jour J à la
place d'`IOS_APP_ID`.

## 9. Les lots

1. La base et ses contrôles.
2. L'app à distance : mes doubles, proposer, répondre, mes échanges.
3. L'app en vrai, l'échange fait, l'histoire.
4. Notifs, push et réglage.
5. Le back-office et la page du site.
6. La recette d'ensemble.

## 10. Décisions à relire

| N°      | Décision                                                                                                                                                                                                                                                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T1**  | **Les légendaires ne s'échangent jamais** (tranché par Clément le 14 décembre 2026) : elles restent la preuve qu'on était au salon. Rien à changer dans le code : seuls les doubles s'échangent, et la base n'en donne jamais deux fois la même (D32). Ouvrir plus tard reste possible ; refermer après coup serait mal vécu |
| **T2**  | L'exemplaire le plus récent part, le premier reste                                                                                                                                                                                                                                                                           |
| **T3**  | Un exemplaire change de propriétaire sur la même ligne ; son histoire vit à part                                                                                                                                                                                                                                             |
| **T4**  | L'interrupteur des échanges naît **éteint**, à la différence des trois autres : l'échange arrive après la 2.5                                                                                                                                                                                                                |
| **T5**  | La vignette demandée n'est pas bloquée chez l'autre ; tout est revérifié à la réponse                                                                                                                                                                                                                                        |
| **T6**  | 20 propositions par jour et par compte, pour que proposer puis annuler ne devienne pas un harcèlement                                                                                                                                                                                                                        |
| **T7**  | En vrai, deux minutes de plus pour confirmer une fois le choix fait                                                                                                                                                                                                                                                          |
| **T8**  | Un blocage ferme les propositions ouvertes ; l'autre lit « Refusé »                                                                                                                                                                                                                                                          |
| **T9**  | Un réglage « Échanges » de plus dans les notifications, allumé d'office ; aucun push à une app d'avant la 2.5                                                                                                                                                                                                                |
| **T10** | Un échange annulé par l'équipe se lit « Annulé » et prévient les deux dans Notifs, sans push                                                                                                                                                                                                                                 |
| **T11** | Un compte coupé : lui lit pourquoi, les autres lisent le refus neutre                                                                                                                                                                                                                                                        |
| **T12** | Le compteur « échanges réussis » existe pour un succès, sans en créer                                                                                                                                                                                                                                                        |
| **T13** | L'histoire se lit sur ses propres vignettes ; chez un autre compte, la date seule, comme au 43                                                                                                                                                                                                                               |
| **T14** | Un QR que personne n'a lu n'entre pas au journal du back-office ; un échange en vrai abandonné n'entre pas dans « Mes échanges »                                                                                                                                                                                             |
| **T15** | L'interrupteur est dans l'onglet Échanges, comme celui des codes dans le sien. L'allumer donne aussitôt les succès déjà mérités par le compteur « échanges »                                                                                                                                                                 |
| **T16** | Annuler, couper et rendre demandent un motif pris dans une liste, plus une précision facultative                                                                                                                                                                                                                             |
| **T17** | Le réglage « Échanges » ne se montre que si les échanges sont ouverts ; le canal Android n'est créé que dans une app 2.5                                                                                                                                                                                                     |
| **T18** | Le temps restant se compte sur l'heure de la base, pas sur celle du téléphone                                                                                                                                                                                                                                                |
| **T19** | Une app d'avant la 2.5 qui ouvre le lien lit « Mets l'app à jour pour échanger »                                                                                                                                                                                                                                             |
| **T20** | La page du site ne lit pas la base : elle ne dit ni qui, ni quoi, et fait demander un nouveau code, car deux minutes ne suffisent pas pour installer l'app                                                                                                                                                                   |
| **T21** | « Exporter mes données » porte la collection entière (vignettes, capsules, codes, échanges), même quand l'équipe a tout mis en pause. Elle y manquait depuis le 43 ; les motifs de l'équipe n'y sont pas                                                                                                                     |

**Écarts avec le dessin, à relire** :

- x07 montre une légendaire échangée : le dessin est dépassé sur ce point (T1),
  l'app ne peut pas le montrer ;
- « Avec qui » avance d'un toucher, sans « Continuer ». Un abonné qui n'a
  aucun double pour moi ne se touche pas ; le champ de recherche est toujours
  là (x02) ;
- toucher une vignette de « Mes doubles » ouvre sa fiche (x01) ;
- l'entrée depuis Collection n'était pas dessinée : une carte « Échanger tes
  doubles » ou « Tes échanges », sous les capsules ;
- dès 130 % de taille de texte, l'état passe sous le texte (x04), et « Mes
  échanges » sous le titre (x01) ;
- « Échange fait » : le dessin se contredit entre l'image et l'animation. J'ai
  suivi l'animation, la vignette reçue à gauche (x06) ;
- en vrai, choisir son double n'était pas dessiné : l'écran reprend la
  première étape de x02, avec « Montrer mon code ». Le temps écoulé, « Montrer
  un nouveau code ». Les trente dernières secondes se disent aussi sur
  « Chacun confirme » (x05) ;
- le QR garde autour de lui la marge blanche que demande la norme, plus large
  que sur le dessin ;
- quitter l'écran du QR annule l'échange ;
- « Son histoire » est une partie de la fiche de la vignette, montrée dès le
  premier échange ; avant, « Obtenue » dit déjà tout (x07) ;
- sur un petit téléphone, les deux boutons de la fiche passent l'un sous
  l'autre, le jaune au-dessus ;
- sans bento, le refus dit « Compose ton bento d'abord » (x08).

## 11. Journal

Développé le 12 décembre 2026, en l'absence de Clément, sur la branche
`feat/ux-47-echange`, posée sur le 46. **Rien n'est en ligne.**

### Lot 1, la base

Migration `20261214100000_echanges.sql`, jouée sur la base locale seulement.
`apps/mobile/scripts/check-trades.mjs` la passe de bout en bout, avec de vrais
comptes ; `check-trades.sql` la contrôle en lecture seule, à jouer après la
mise en service, avec l'empreinte attendue.

### Lots 2 à 4, l'app

À distance, en vrai, l'histoire, Notifs, le push et son réglage. Vus entre un
iPhone SE et un Pixel 8, de la proposition à l'échange fait, dans les deux
sens. Le push affiché est un push simulé : aucun n'est parti d'Expo.

### Lot 5, le back-office et le site

- `apps/admin/scripts/check-trades-bo.ts` : 21 contrôles contre la base
  locale. Au navigateur : le journal et ses filtres, une annulation, un
  compte coupé puis rendu, l'interrupteur éteint puis rallumé, et ce que
  l'app en dit à chaque fois.
- La page `/echange/<jeton>`, vue sur ordinateur et sur iPhone SE ; son
  bouton ouvre bien l'app. Les parties communes avec la page d'une vignette
  sont partagées (`components/vignette/AppInvite.tsx`).
- Les pages « Confidentialité » et « Suppression du compte » disent ce que
  les échanges gardent et montrent.

### Lot 6, la recette d'ensemble

Vu, entre l'iPhone SE et le Pixel 8 à 200 % de taille de texte :

- un code laissé expirer, « Montrer un nouveau code », puis l'échange fait ;
- un code lu à une seconde de la fin : l'autre apprend qu'il ne marche plus
  en continuant, rien ne change de mains ;
- son propre code, un code qui n'existe pas, les échanges en pause ;
- sans réseau : montrer un code dit « Pas de réponse », ouvrir un lien propose
  « Réessayer ».

Trouvé et corrigé :

- au plus grand texte, « Mes doubles » se coupait au milieu du mot, la place
  prise par « Mes échanges » ;
- sur la fiche d'une vignette, une valeur trop longue passait à la ligne calée
  à droite, sous des valeurs calées à gauche ;
- sur iPhone, VoiceOver disait « radio button, unchecked » en anglais sur les
  vignettes à choisir. Le contrôle qui devait l'empêcher ne voyait pas un rôle
  choisi selon le cas : il le voit maintenant.

**Pas vu** : un push parti d'Expo, le lien `https` lu par un vrai appareil
photo, VoiceOver et TalkBack écoutés, un code déjà pris par quelqu'un d'autre
(vérifié sur la base seulement), deux vrais téléphones.

### La saison des épisodes (13 décembre 2026)

Le 45 garde maintenant la saison d'un code d'épisode (D25). L'histoire d'un
exemplaire la dit aussi : « Obtenue avec le code de l'épisode 11 de la
saison 2 ». `my_vignette_history` la rend dans `origin.episode_season`, et
l'empreinte attendue de `check-trades.sql` a changé avec elle. Deux contrôles
de plus dans `check-trades.mjs`, un test de plus dans `trades.test.ts`.

### Avant la PR (14 décembre 2026)

`main` reportée dans la branche : le 48, le 49, la récupération d'un compte
et le 46 tel qu'il est en service. La migration change de nom pour passer
après eux.

Trois défauts trouvés en croisant l'échange et la récupération d'un compte
(§3.9), corrigés dans la migration :

- **avec le 47**, un compte qui avait une vignette ne pouvait plus être
  récupéré : la garde des exemplaires prenait son changement d'identifiant
  pour un changement de mains ;
- **déjà en production**, sans effet tant que la collection est éteinte : les
  légendaires reçues d'un salon ne suivaient pas un compte récupéré, qui
  aurait pu recevoir la même deux fois ;
- **déjà en production** aussi, sans effet pour la même raison : la
  récupération échouait quand les deux profils avaient gagné le même succès.

`check-account-recovery.mjs` a deux parties de plus, les légendaires et les
échanges. Huit défauts remis un par un dans la base locale : il les voit tous.

La migration a été jouée une seule fois sur une base locale au niveau de la
production, avec l'empreinte attendue. Les contrôles du code en ligne passent
aussi contre cette base.

L'inverse est vrai aussi : la fusion peut passer avant la migration. Les envois
de push lisaient `push_tokens.trades` par son nom, et **tous** seraient tombés
sans elle ; ils lisent maintenant la ligne entière. Vérifié sur une base sans
l'échange, avant et après la correction, et le back-office regardé dans cet
état.

La page « Codes » du back-office ne dit plus que les cartes d'un salon
« arriveront » : elle mène à l'onglet Événements.

### En ligne (14 décembre 2026)

PR #188 fusionnée à 8 h 18, site et back-office redéployés. La migration est
jouée à 8 h 41 sur « My Bento Pop » : empreinte des 47 fonctions identique à
celle de la pile locale (`8b35e97f…`), trois tables vides et fermées aux
clients, mêmes chiffres qu'avant (160 comptes, 142 profils, 135 bentos, 12
appareils), contrôle de la récupération (50) tout à `true`. **En service
éteint** : `trades_enabled` et `collection_enabled` sont à `false`.

Back-office en ligne relu vers 9 h 10, sans rien y toucher : l'onglet Échanges
s'ouvre (éteints, quatre chiffres à zéro, journal vide), son filtre par pseudo
et par état répond, le Suivi compte une ligne « Échange », et la fiche d'un
compte gardé porte « Ses échanges » et « Couper l'échange ». Aucun de ces
gestes n'a été essayé en production. Reste l'essai entre deux comptes de
l'équipe, avec l'app 2.5.
