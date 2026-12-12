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
deux stores, « Ouvrir dans l'app ». La page ne lit pas la base.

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
- une légendaire de salon, tant qu'on n'en a qu'une (T1).

## 8. Mise en service

Un accord de Clément par étape, après le 46 :

1. la migration mobile `20261213100000_echanges.sql`, qui pose l'interrupteur
   **éteint** ;
2. le back-office et le site redéployés, **jamais avant la migration** : les
   envois de push lisent la colonne `push_tokens.trades`, qu'elle ajoute ;
3. l'app, dans la build 2.5 si elle n'est pas partie, sinon à distance ;
4. un essai entre deux comptes de l'équipe, puis l'interrupteur.

## 9. Les lots

1. La base et ses contrôles.
2. L'app à distance : mes doubles, proposer, répondre, mes échanges.
3. L'app en vrai, l'échange fait, l'histoire.
4. Notifs, push et réglage.
5. Le back-office et la page du site.
6. La recette d'ensemble.

## 10. Décisions à relire

| N°      | Décision                                                                                                                                                                                                                                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T1**  | **Seulement les doubles, légendaires comprises.** Or une légendaire est donnée une seule fois par compte (D32) : personne n'en a deux, donc elle ne s'échange pas, alors que x07 en montre une. À trancher ; une seule fonction à changer |
| **T2**  | L'exemplaire le plus récent part, le premier reste                                                                                                                                                                                        |
| **T3**  | Un exemplaire change de propriétaire sur la même ligne ; son histoire vit à part                                                                                                                                                          |
| **T4**  | L'interrupteur des échanges naît **éteint**, à la différence des trois autres : l'échange arrive après la 2.5                                                                                                                             |
| **T5**  | La vignette demandée n'est pas bloquée chez l'autre ; tout est revérifié à la réponse                                                                                                                                                     |
| **T6**  | 20 propositions par jour et par compte, pour que proposer puis annuler ne devienne pas un harcèlement                                                                                                                                     |
| **T7**  | En vrai, deux minutes de plus pour confirmer une fois le choix fait                                                                                                                                                                       |
| **T8**  | Un blocage ferme les propositions ouvertes ; l'autre lit « Refusé »                                                                                                                                                                       |
| **T9**  | Un réglage « Échanges » de plus dans les notifications, allumé d'office ; aucun push à une app d'avant la 2.5                                                                                                                             |
| **T10** | Un échange annulé par l'équipe se lit « Annulé » et prévient les deux dans Notifs, sans push                                                                                                                                              |
| **T11** | Un compte coupé : lui lit pourquoi, les autres lisent le refus neutre                                                                                                                                                                     |
| **T12** | Le compteur « échanges réussis » existe pour un succès, sans en créer                                                                                                                                                                     |
| **T13** | L'histoire se lit sur ses propres vignettes ; chez un autre compte, la date seule, comme au 43                                                                                                                                            |
