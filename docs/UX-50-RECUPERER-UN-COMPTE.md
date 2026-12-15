# Chantier 50 · Récupérer un compte perdu

> Demandé, arbitré et développé le 13 décembre 2026, à partir de `main`
> (`1d561cd`, le chantier 45 fusionné) et de lectures sur la production de
> « My Bento Pop », en lecture seule.
>
> En résumé : au back-office, « Code » marche maintenant pour un membre qui a
> perdu son compte, comme pour un invité. Il saisit le code dans l'app, garde
> son compte avec son adresse, et retrouve son pseudo, ses bentos, ses
> abonnés. S'il s'est refait un profil entre-temps, les deux n'en font plus
> qu'un, l'ancien.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 50 ;
> [le chantier 35](./UX-35-RECLAMER-UN-PROFIL-INVITE.md), dont il reprend le
> code, l'écran et la fusion ; [le chantier 28](./UX-28-COMPTE-RECUPERABLE.md)
> pour le compte gardé.

---

## 1. Le besoin

« J'ai le cas d'utilisateurs qui ont perdu leur compte mais qui voudraient
quand même le récupérer. J'aimerais pouvoir, depuis l'admin, générer un code
de récupération qu'ils peuvent saisir comme pour les invités. »

Un compte que son membre n'a pas gardé par une adresse tient à son téléphone.
L'app réinstallée, ou le téléphone changé, et personne ne peut plus l'ouvrir :
ni lui, ni l'équipe.

**Mesuré le 13 décembre 2026, en production** : 101 membres, dont 12 ont gardé
leur compte et **89 ne tiennent qu'à leur téléphone**. 39 profils invités,
aucun code encore tiré, `guest_claims_enabled` allumé.

**Fait quand** : un membre qui écrit à l'équipe reçoit un code, le saisit, et
retrouve son compte tel qu'il l'a laissé, sans que personne touche à la base.

---

## 2. Ce que fait l'équipe

Dans **Utilisateurs**, « Code » est sur chaque ligne. La fenêtre dépend du
profil :

| Profil | Ce que montre « Code » |
| --- | --- |
| **Membre sans adresse** | « Retrouver un compte » : ce qui sert à vérifier l'identité (inscription, téléphone, dernière visite), puis « Tirer un code », valable **7 jours**, et le message à copier |
| **Membre sans adresse, vu il y a moins de 7 jours** | La même, avec une alerte : son téléphone marche peut-être encore, et « Garder mon compte » lui suffirait |
| **Membre gardé** | Pas de code : l'adresse masquée (`g•••@…`) et un message qui explique « J'ai déjà un compte » |
| **Invité** | Comme avant, 30 jours |

**Vérifier à qui l'on parle est la seule barrière.** Le code donne tout le
compte, à qui le saisit. Ce que le back-office propose de demander ne se lit
pas sur la page publique ; un pseudo et un bento, eux, sont publics.

Le journal garde qui a tiré ou annulé un code (`compte.code_tire`,
`compte.code_annule`).

---

## 3. Ce que voit le membre

1. À la première ouverture, ou dans Réglages, « J'ai un code de
   récupération ». **Une seule entrée** pour les deux usages : l'app ne sait
   lequel c'est qu'une fois le code lu, et ses textes s'adaptent alors.
2. « C'est bien toi ? », avec son Popy, son pseudo, son bento, et ce qui va se
   passer.
3. « Garde ton compte » avec son adresse, obligatoire comme au 35 : sans elle,
   il le reperdrait.
4. Les règles de la communauté, s'il n'a pas encore de profil sur ce
   téléphone.
5. Son profil, et « Compte retrouvé ».

**La 2.0.0 des stores sait déjà le faire**, sans mise à jour : mêmes
fonctions, mêmes signatures. Elle dit seulement « J'ai un code d'invité », et
parle d'un « profil » plutôt que d'un compte. Les messages du back-office
citent donc les deux noms du bouton.

---

## 4. Ce qui revient, ce qui part

| | |
| --- | --- |
| **Revient tel quel** | pseudo, anciens pseudos, Popy, nom, réglages, date d'inscription, bentos et leurs cases, commentaires, cœurs et visites reçus, abonnés et abonnements, succès, liens sociaux, capsules et vignettes |
| **Revient aussi, porté du compte** | cœurs posés, blocages dans les deux sens, propositions au catalogue, signalements faits et reçus, cartes de vignettes mises de côté |
| **Part avec l'ancien compte** | l'ancien téléphone (plus de push), ses sessions, les compteurs de rythme d'écriture |

**S'il s'était refait un profil**, l'ancien l'emporte (D1) : le pseudo, le
Popy, le nom et le bento principal sont ceux d'avant. Les bentos, abonnés,
commentaires et succès du profil refait le rejoignent, son pseudo mène vers
l'ancien et lui reste réservé. C'est l'inverse de la fusion d'un invité, qui
garde le profil du membre (D2 du 35).

**Un seul refus à connaître** : les deux profils ont composé la même édition du
lundi. La base ne choisit pas à sa place, l'app le dit, le code reste valable.

---

## 5. La base

Migration `20261213200000_recuperation_compte.sql`, rejouable, sur « My Bento
Pop ». Aucune table, aucune colonne : des fonctions.

- `is_claimable_profile` : un invité, ou un membre sans compte gardé. **Relu à
  la saisie** : si l'ancien téléphone a gardé le compte entre-temps, le code ne
  vaut plus rien.
- `admin_issue_guest_code` : accepte un membre, 7 jours ; refuse un compte
  gardé (`guest_profile_kept`).
- `absorb_profile` : la fusion du 35, sortie de `claim_guest_profile` pour
  servir aux deux sens, avec les commentaires, les capsules et les vignettes
  qu'un invité n'avait jamais.
- `carry_account_rows` : ce qui pointe vers `auth.users` ne suit pas le profil
  quand il change d'identifiant ; cette fonction le porte.
- `preview_guest_claim` : rend en plus `recovery` et `merge_pseudo`.
  `has_profile` reste faux pour une récupération, sans quoi la 2.0.0
  annoncerait la fusion à l'envers.
- `claim_guest_profile` : pour une récupération, le profil refait cède son
  identifiant, l'ancien le prend, le refait se fond dedans, les lignes du
  compte suivent, l'ancien compte est supprimé. Aucun push de succès ne part.

**À compléter par les chantiers en attente.** Toute table qui pointe vers
`auth.users` doit se trancher dans `carry_account_rows`, et toute règle de
fusion dans `absorb_profile`. `check-account-recovery.sql` nomme les clés
connues et rend `cles_compte_connues` à `false` dès qu'une table neuve s'y
ajoute. Les deux chantiers qui attendaient l'ont fait dans la migration du 47,
`20261214100000_echanges.sql` :

- **46, les événements** : les légendaires déjà reçues d'un salon suivent le
  compte, et une seconde carte du même salon lui reste refusée ;
- **47, l'échange** : propositions, échanges faits, histoire des exemplaires et
  échange coupé suivent, même quand deux profils se fondent
  (§3.9 de `UX-47-ECHANGE.md`).

Elle change aussi l'ordre d'`absorb_profile` : les capsules et les vignettes
passent en premier. Rangées après les abonnés, elles faisaient échouer la
récupération dès que les deux profils avaient gagné le même succès, collection
allumée.

---

## 6. Contrôles

| Contrôle | Résultat, le 13 décembre |
| --- | --- |
| `check-account-recovery.mjs`, neuf, 71 contrôles | aucun échec |
| `check-guest-claims.mjs`, celui du 35 | aucun échec ; une règle changée exprès : un membre sans adresse a maintenant son code |
| Vingt défauts introduits dans la migration | vingt attrapés ; le premier passage en manquait un (un ancien compte sans bento), d'où le 71e contrôle |
| `check-account-recovery.sql`, lecture seule | cinq verdicts à `true` en local ; à rejouer en production après la migration |

**Recetté le même jour**, contre une pile locale :

- **Au back-office**, dans le navigateur : les quatre profils du tableau de §2,
  un code tiré, renouvelé (avec sa confirmation), annulé, le message copié.
- **Dans l'app**, à l'iPhone SE : le code tiré au back-office saisi sur un
  téléphone neuf, l'adresse gardée par un vrai code reçu, les règles, puis
  l'ancien profil avec son Popy, sa date et ses succès ; un second code saisi
  depuis Réglages, avec un profil déjà là, et les deux bentos sur le profil
  retrouvé, l'ancien en principal.
- **Deux corrections en route** : au SE, le nouveau nom du lien ne tenait plus à
  côté de « J'ai déjà un compte » et l'accueil coupait sa dernière ligne ; les
  deux liens sont maintenant l'un sous l'autre, les espaces du haut resserrés
  sur petit écran. Le texte du système agrandi passe à la ligne sans se couper.
- **Pas fait** : l'émulateur Android. Les écrans sont ceux du 35, recettés au
  Pixel 8 ; seuls leurs textes changent.

À lancer sur une pile locale :

```bash
TARGET=http://127.0.0.1:<port> ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=supabase_db_<projet> node apps/mobile/scripts/check-account-recovery.mjs
```

---

## 7. Mise en service

1. La migration sur « My Bento Pop », puis `check-account-recovery.sql` : cinq
   verdicts à `true`.
2. Le back-office redéployé sur Coolify. Dans l'autre ordre, « Tirer un code »
   répond que la migration manque, sans rien casser.
3. L'app par une mise à jour à distance, pour les textes. Les codes marchent
   sans l'attendre.

**Étapes 1 et 2 faites le 13 décembre 2026** : la PR #180 fusionnée, la
migration jouée et contrôlée, ses cinq verdicts à `true`, le back-office en
ligne. **Étape 3 changée, décidé par Clément le même jour** : pas de mise à jour
à distance pour les textes, ils partent avec la 2.5. **En fait, ils sont déjà
chez les membres** : la mise à jour à distance du 13 décembre à 21 h 33, partie
de `main` après cette fusion, les a emportés (relevé le 15 décembre).

`guest_claims_enabled` coupe tout, invités et comptes perdus.

---

## 8. Décisions

| # | Décision | Pourquoi |
| --- | --- | --- |
| **D1** | L'ancien profil l'emporte sur le profil refait | QCM. C'est lui qu'on vient chercher ; le profil refait n'est qu'un dépannage, et rien ne s'en perd |
| **D2** | Pas de code pour un compte gardé, le back-office rappelle l'adresse masquée et la marche à suivre | QCM. Le membre le retrouve seul ; un code ouvrirait une porte de plus sur un compte déjà protégé |
| **D3** | Une seule entrée dans l'app, « J'ai un code de récupération » | QCM. Deux boutons feraient choisir avant de savoir ; le code dit lui-même ce qu'il ouvre |
| **D4** | 7 jours pour un membre, 30 pour un invité | Un membre attend son code ; il ouvre un compte habité, autant qu'il ne traîne pas |
| **D5** | Même table, mêmes fonctions et même écran que le 35 | La 2.0.0 des stores sait déjà s'en servir, et il n'y a qu'un mécanisme à surveiller |
| **D6** | L'ancien compte `auth.users` est supprimé | Plus rien ne doit pouvoir ouvrir l'ancien identifiant, et l'ancien téléphone ne doit plus recevoir les push d'un autre |
| **D7** | Rien au registre des suppressions | Personne n'est supprimé : le compte continue |
| **D8** | Une alerte, pas un refus, pour un compte vu il y a moins de 7 jours | On peut perdre son téléphone la veille ; mais c'est aussi le signe de quelqu'un qui essaie de prendre le compte d'un autre |
