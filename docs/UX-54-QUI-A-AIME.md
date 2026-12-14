# Chantier 54 · Voir qui a aimé son bento

> Spécification écrite dans la nuit du 14 au 15 décembre 2026, à partir du
> code de `main` (`c6ff837`) et de lectures de la production en lecture seule,
> projet « My Bento Pop ». Aucune écriture en production.
>
> **La demande**, reçue sur le Discord puis reprise par Clément pour la 2.5 :
> voir qui a aimé son bento, « via une bottom sheet, amélioration plus mineure
> mais essentielle ».
>
> **Rien n'est arbitré.** Les décisions du §3 sont prises à l'option
> recommandée, toutes « à relire ». Quatre sont posées à Clément en QCM : D3,
> D4, D10 et D14. Aucun écran n'est codé : les dessins passent d'abord.
>
> **Déjà prêt sur la branche** : la migration et ses contrôles, éprouvés sur une
> base locale (§6, §9), et les fonctions pures avec leurs tests (§8.1).
>
> Cf. [le chantier 22](./UX-22-LIKES-COMMENTAIRES.md) pour les
> j'aime, [le 24](./UX-24-ZONE-DE-NOTIFICATIONS.md) pour Notifs, [le 40](./UX-40-PUSH-SOCIAUX.md)
> pour les notifications du téléphone.

---

## 1. Intention

Un j'aime est aujourd'hui un nombre. Le propriétaire du bento ne sait pas qui
le lui a donné, et ne peut pas aller voir le bento de cette personne. Le 54 lui
donne ce lien : **toucher le cœur de son bento ouvre la liste de ceux qui l'ont
aimé**, et toucher une personne ouvre son bento.

Les autres ne voient toujours que le nombre.

Le point délicat n'est pas l'écran, c'est la parole donnée : les membres ont
aimé sous une politique de confidentialité qui dit que la liste ne se voit pas.
Le chantier change cette règle pour la suite, jamais pour le passé.

## 2. Ce qui est vrai aujourd'hui

### 2.1 Dans le code

| Point                          | Constat                                                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le cœur de son bento           | Affiche le nombre et ne se touche pas, exprès : `actionBarModel` rend `pressable: false` quand `isOwn` (`src/lib/social.ts`). Même code sur la page d'un compte et sur La table. |
| La base                        | `bento_likes` garde le bento, le compte et la date. Aucun client n'y lit rien : tout passe par `set_like` et `bento_social`, qui ne rend qu'un nombre.                           |
| « Afficher les j'aime » éteint | Plus de cœur du tout, et personne ne peut aimer. Les cœurs déjà donnés restent en base et reviennent avec le réglage.                                                            |
| Compte bloqué                  | Ne peut plus aimer, mais ses cœurs d'avant restent comptés sur la barre. Notifs, lui, les retire, dans les deux sens.                                                            |
| Compte supprimé                | Ses cœurs partent avec lui.                                                                                                                                                      |
| Compte récupéré (50)           | Ses cœurs le suivent.                                                                                                                                                            |
| Compte sans pseudo             | Peut aimer. Il n'a ni pseudo ni page à ouvrir.                                                                                                                                   |
| Notifs                         | « 3 personnes ont aimé ton bento », sans nom, ouvre le bento (D7 du 24).                                                                                                         |
| Téléphone                      | « Quelqu'un a aimé ton bento », sans nom, une fois par heure au plus (D2 du 40).                                                                                                 |
| Export de ses données          | Contient les j'aime qu'on a donnés, jamais ceux qu'on a reçus.                                                                                                                   |

### 2.2 En production, au 14 décembre 2026

| Mesure                                                        | Nombre                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| J'aime                                                        | 48, par 12 comptes                                      |
| Bentos aimés                                                  | 30, de 25 propriétaires ; 3 j'aime au plus sur un bento |
| J'aime de comptes sans pseudo                                 | 1                                                       |
| J'aime sur des profils d'invités, que personne n'ouvre encore | 7                                                       |
| J'aime des 7 derniers jours                                   | 27                                                      |
| « Afficher les j'aime » éteint                                | 0 compte                                                |
| Blocages                                                      | 0                                                       |

Ce que ces nombres disent : la liste sera **courte** (une à trois lignes), et
**vide de noms le jour de la sortie** si les cœurs déjà donnés restent sans nom.
L'écran à soigner est donc celui-là, pas la longue liste.

## 3. Décisions, toutes à relire

Les quatre premières lignes en gras sont celles posées à Clément.

| N°      | Décision                              | Option retenue                                                                                                                                                                    | Pourquoi                                                                                                                                                           |
| ------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1      | Comment on y arrive                   | Toucher le cœur de son propre bento ouvre la feuille. Partout où la barre existe : sa page, La table, ses bentos d'édition.                                                       | C'est la demande, et il n'y a qu'une barre.                                                                                                                        |
| D2      | Qui voit la liste                     | Le propriétaire du bento, personne d'autre. Les autres ne voient que le nombre.                                                                                                   | D5 du 22 tient pour tous les autres.                                                                                                                               |
| **D3**  | **Les j'aime déjà donnés**            | **Ils restent comptés, sans nom. Et ce n'est pas une date qui décide : chaque cœur porte s'il peut donner un nom, et seule une app qui a prévenu le demande.**                    | Une date aurait nommé des membres restés en 2.0.0, jamais prévenus. Ici, rien à reprendre si la sortie glisse. Retirer puis redonner un cœur le nomme.             |
| **D4**  | **Prévenir les membres**              | **Une feuille au premier cœur donné, avant qu'il parte, une fois par compte sur le téléphone. Refuser n'envoie rien, et la question revient au cœur suivant.**                    | Il faut le dire avant, pas après. Un message qui passe se rate ; la politique seule, personne ne la lit.                                                           |
| D5      | Les comptes sans pseudo               | Comptés, jamais nommés. Le cœur prend le pseudo le jour où le compte en a un, et la feuille de D4 le leur dit.                                                                    | Il n'y a rien à afficher ni à ouvrir. 1 cas sur 48.                                                                                                                |
| D6      | Ce que dit une ligne                  | Le Popy, `@pseudo`, le nom s'il y en a un, quand. Toute la ligne ouvre le compte. Pas de bouton « Suivre ». Un compte caché de la recherche est nommé comme les autres.           | Les composants d'« Abonnés ». « Suivre » est sur la page ouverte. Commenter et suivre nomment déjà un compte caché de la recherche.                                |
| D7      | Les comptes bloqués                   | Absents de la liste, dans les deux sens, et mêlés aux cœurs sans nom.                                                                                                             | Une ligne « 1 compte bloqué » dirait à quelqu'un qu'on l'a bloqué.                                                                                                 |
| D8      | Quand il n'y a pas de liste           | Même silence pour un autre compte, un bento hors ligne, un bento inconnu, « Afficher les j'aime » éteint ou la fonction éteinte.                                                  | Un refus muet n'apprend rien.                                                                                                                                      |
| D9      | Le nombre et la longueur              | Le total est celui du cœur, toujours. Pages de 50, du plus récent au plus ancien.                                                                                                 | Deux nombres différents passeraient pour un bug.                                                                                                                   |
| **D10** | **Notifs et téléphone**               | **Ils gardent le nombre. Dans Notifs, toucher « 3 personnes ont aimé ton bento » ouvre la liste au lieu du bento.**                                                               | Les noms sont à un geste, et l'écran verrouillé du téléphone ne dit toujours pas qui.                                                                              |
| D11     | Un réglage pour aimer sans être nommé | Non.                                                                                                                                                                              | Un réglage de plus, pour un cas que « Pas maintenant » couvre déjà. Commenter et suivre n'en ont pas.                                                              |
| D12     | L'export de ses données               | Chaque j'aime donné dit s'il donne un nom. Ceux qu'on a reçus n'y entrent pas.                                                                                                    | Ce sont des données de ceux qui les ont donnés.                                                                                                                    |
| D13     | Un interrupteur                       | `app_config.likers_enabled`, éteint à la pose. Éteint, l'app se comporte comme aujourd'hui.                                                                                       | Comme 43 à 47 : on allume quand tout est prêt, on éteint sans nouvelle version.                                                                                    |
| **D14** | **Le dessin du cœur**                 | **Inchangé, il se touche, y compris à zéro.**                                                                                                                                     | L'autre dessin, une ligne « Aimé par @… et 11 autres », se voit mieux mais ajoute une ligne sous chaque bento, et ne dit rien tant que les cœurs n'ont pas de nom. |
| D15     | Les états sans nom                    | Aucun cœur : « Personne n'a encore aimé ce bento », et « Partager mon bento ». Seulement des cœurs sans nom : « 3 personnes ont aimé ton bento », et pourquoi on ne voit pas qui. | C'est le premier écran que tout le monde verra.                                                                                                                    |
| D16     | Les cœurs sans nom dans une liste     | Une seule ligne à la fin, « Et 2 autres personnes », avec une phrase vraie dans tous les cas.                                                                                     | Un détail par raison trahirait D7.                                                                                                                                 |
| D17     | La taille de la feuille               | À la hauteur du contenu, 82 % de l'écran au plus, puis la liste défile. La phrase sous le titre défile avec elle.                                                                 | Une à trois lignes en pratique. À 200 %, la phrase prendrait la moitié d'un iPhone SE si elle restait fixe.                                                        |
| D18     | L'ordre de mise en service            | Confidentialité, migration, app, interrupteur (§11).                                                                                                                              | La règle s'écrit avant de s'appliquer.                                                                                                                             |

### 3.1 Ce que chaque autre choix coûterait

- **D3, nommer aussi les 48** : une ligne de SQL. Mais 12 membres seraient
  nommés contre ce que la politique leur disait. Il faudrait les prévenir
  avant, un par un, et 3 d'entre eux n'ont pas d'adresse. Déconseillé.
- **D4, un message qui passe** (« Ton pseudo se voit désormais ») : moins de
  gestes, mais il arrive après le cœur. **La politique seule** : rien à coder,
  et le plus fragile.
- **D10, nommer partout** : le plus vivant, comme les commentaires. Il faut
  redéfinir `my_notifications` et le déclencheur du 40, décider quoi dire d'un
  cœur sans nom dans le même groupe, et réécrire deux phrases de la politique.
  Un demi-lot de plus. Possible plus tard sans rien défaire.
- **D14, la ligne « Aimé par »** : une lecture de plus par bento affiché, ou un
  champ de plus dans `bento_social`, que le 51 lit aussi.

## 4. La feuille

Les planches sont publiées sur une page privée de Clément, « Qui a aimé mon
bento : les dessins », treize écrans. Elles sont faites avec les composants du
dossier du design (`docs/design-v2/design-system`), pas redessinées.

### 4.1 Ce qu'elle contient

- **Titre** : « 12 j'aime », le nombre du cœur. « J'aime » ne prend pas de s.
- **Dessous** : « Visible par toi uniquement. Les autres voient seulement le
  nombre. » Absent des deux états sans nom et du chargement.
- **Une ligne par personne** : `AccountRow`, avatar de 48, pseudo, « Noé · il y
  a 2 h », chevron. Le tampon d'invité vient de `useGuestMarks`, comme ailleurs.
- **Les cœurs sans nom**, à la fin, une fois la dernière page lue : « Et 2 autres
  personnes », « Certains cœurs comptent sans donner de nom, comme ceux d'avant
  cette liste. » Cette ligne ne se touche pas.
- **Fermer** : la croix, le voile, la poignée, le retour d'Android.

### 4.2 Ses états

| État                      | Ce qu'on voit                                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chargement                | Autant de lignes grises que de cœurs, cinq au plus, hautes de 64 comme les vraies : le nombre est déjà connu, la feuille ne saute pas.              |
| Des noms                  | La liste, puis la ligne des sans-nom s'il y en a.                                                                                                   |
| Aucun nom                 | « 3 personnes ont aimé ton bento. Leurs cœurs comptent sans donner de nom, comme ceux d'avant cette liste. Les prochains pourront s'afficher ici. » |
| Aucun cœur                | « Personne n'a encore aimé ce bento. Partage-le : les cœurs arriveront ici. », « Partager mon bento ».                                              |
| Pas de réseau             | Le message de `socialErrorMessage`, « Réessayer ».                                                                                                  |
| Refus de la base (`null`) | « Cette liste n'est pas disponible pour le moment. » Arrive si la fonction est éteinte ou « Afficher les j'aime » coupé entre-temps.                |

### 4.3 Le lecteur d'écran

- Le cœur de son bento : « 12 j'aime », bouton, « Montre qui a aimé ton bento ».
  Jamais « sélectionné » : ce n'est pas un cœur qu'on donne. `ActionBar` pose
  `selected` sur tout cœur qui se touche, à changer pour celui-ci.
- Une ligne : « @noe, Noé, il y a 2 h », bouton, « Ouvre son profil ».
- À l'ouverture, le titre ; au changement d'état, l'annonce que font déjà les
  listes d'abonnés.

### 4.4 Texte agrandi et petit écran

Le pseudo tient sur une ligne. À partir de 150 %, la seconde ligne, « Camille ·
il y a 3 semaines », passe à deux lignes au lieu d'être coupée : `AccountRow` la
limite à une aujourd'hui. À 200 %, la ligne des sans-nom se lit en défilant.

## 5. Prévenir, au premier cœur

Une demande de la file `ask()`, avec le Popy bisou :

> **Ton cœur sera signé**
> La personne dont tu aimes le bento verra ton pseudo. Les autres voient le
> nombre.
> **J'aime** · Pas maintenant

Sans pseudo :

> **Ton cœur sera signé**
> Quand tu auras un pseudo, la personne dont tu aimes le bento le verra. D'ici
> là, ton cœur compte sans nom.

- Elle se pose au premier cœur **donné**, jamais en retirant un cœur, et
  seulement la fonction allumée.
- « J'aime » retient la réponse (`bp_like_notice:<compte>`, AsyncStorage) et
  envoie le cœur par `set_like_named`. « Pas maintenant », ou fermer, n'envoie
  rien et ne retient rien.
- Le cœur ne se remplit qu'après « J'aime », pour ne pas se vider sous les yeux.
- Un second téléphone, ou une réinstallation, repose la question une fois.

## 6. La base

`apps/mobile/supabase/migrations/20261215200000_bento_likers.sql`, pour le projet
mobile **« My Bento Pop »**. Rejouable. N'écrit aucune donnée existante.

1. `app_config.likers_enabled`, à faux (D13), et `likers_open()`, interne.
2. `bento_likes.named`, à faux partout (D3).
3. `set_like_named(bento, aimé)` : appelle `set_like`, dont les règles ne
   bougent pas, puis marque le cœur `named` s'il est neuf et la fonction
   allumée. Un cœur déjà posé sans nom le reste.
4. `bento_likers(bento, avant, avant_id, limite)` : `null` pour tous les refus
   de D8. Sinon `{ total, people: [{ user_id, pseudo, display_name, avatar,
liked_at }] }`.
5. `my_social_export()` : chaque j'aime donné porte `named` (D12).

`set_like` et `bento_social` ne changent pas : la 2.0.0 continue sans rien voir,
et ses cœurs restent sans nom **même après la migration**.

La table reste fermée : aucun droit client, colonne neuve comprise. Les deux
fonctions sont aux comptes connectés seulement.

## 7. La politique de confidentialité

**À ne pas poser avant l'accord de Clément.** Fichier
`apps/landing/src/app/confidentialite/page.tsx`. À mettre en ligne **avant** la
migration, donc avant la sortie : d'où « à partir de la version 2.5 », comme
pour les vignettes.

**§2.2, « J'aime », remplacer :**

> ~~**J'aime** : les bentos qu'un utilisateur aime. Le nombre est visible des
> autres, la liste des personnes non.~~
>
> **J'aime** : les bentos qu'un utilisateur aime, avec leur date. Le nombre est
> visible des autres, la liste des personnes non. À partir de la version 2.5, le
> propriétaire d'un bento, et lui seul, voit le pseudonyme de ceux qui l'ont
> aimé et la date de leur j'aime ; l'application le dit avant le premier j'aime.
> Les j'aime donnés plus tôt, ou depuis une version plus ancienne, sont comptés
> sans être nommés. Ceux d'un compte bloqué non plus.

**§2.2, « Notifications », dernière phrase, remplacer :**

> ~~Un j'aime n'y dit jamais qui l'a donné.~~
>
> Un j'aime n'y dit jamais qui l'a donné : à partir de la version 2.5, il ouvre
> la liste décrite ci-dessus.

**§3, « Pourquoi, commentaires, j'aime et abonnements », compléter :**

> exécution du service de partage culturel (consentement, donné en écrivant, en
> aimant ou en suivant, **pour un j'aime nommé après l'avertissement de
> l'application,** et retiré en effaçant le pourquoi, …)

**§4, conservation** : rien à changer, un j'aime reste tant qu'on ne le retire
pas. La date de mise à jour de la page, oui.

Les fiches de confidentialité d'Apple et de Google ne bougent pas : aucune
donnée nouvelle n'est collectée, c'est son affichage qui change.

## 8. Le code

### 8.1 Déjà écrit, sans effet sur l'app

Rien de ce qui suit n'est branché à un écran.

| Fichier                                      | Contenu                                                                                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/likers.ts`                          | La page et sa suite, les états de la feuille, les textes et leurs accords, la ligne et ce qu'elle dit au lecteur d'écran, le cœur qui s'ouvre, l'avertissement et quelle fonction appeler. |
| `src/lib/likers.test.ts`                     | 25 tests.                                                                                                                                                                                  |
| `src/lib/likers-actions.ts`                  | `fetchLikers` et `setLikeNamed`.                                                                                                                                                           |
| `src/lib/likers-actions.integration.test.ts` | 5 tests, contre le bouchon PostgREST.                                                                                                                                                      |
| `packages/supabase-mobile/src/types.ts`      | Les deux colonnes, les deux fonctions, l'export.                                                                                                                                           |

### 8.2 À écrire après l'accord sur les dessins

| Fichier                                      | Changement                                                                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/likes/[bentoId].tsx`                    | **Neuf.** La feuille, sur le modèle de `app/follows/[userId].tsx` et de `app/comments/[bentoId].tsx`. Un total neuf met à jour le nombre du cœur dans `useSocial`. |
| `app/_layout.tsx`                            | La route, en `transparentModal`, à côté de `comments/[bentoId]`.                                                                                                   |
| `src/lib/app-config.ts`                      | `likers_enabled` à la fin de `LATER_COLUMNS`, `likersEnabled`.                                                                                                     |
| `src/components/social/use-bento-actions.ts` | Sur son bento, `ownHeart` et l'ouverture de la route ; ailleurs, l'avertissement avant le cœur.                                                                    |
| `src/state/social.ts`                        | `toggleLike` choisit entre `setLike` et `setLikeNamed` (`likeFunction`).                                                                                           |
| `src/design/social/ActionBar.tsx`            | L'indice du lecteur d'écran, et pas de `selected` sur son propre cœur.                                                                                             |
| `src/design/social/AccountRow.tsx`           | Deux lignes pour le nom au-delà de 150 %.                                                                                                                          |
| `src/lib/notifications.ts`                   | `like` mène à la liste, fonction allumée ; au bento sinon.                                                                                                         |
| `src/components/PrivacySettings.tsx`         | Sous « Afficher les j'aime », éteint : « Masqués : personne ne peut aimer tes bentos, et tu ne vois pas qui l'a fait. »                                            |
| `app/dev/catalogue/social.tsx`               | Le cœur qui s'ouvre, les états de la feuille.                                                                                                                      |

### 8.3 Fichiers que d'autres chantiers tiennent

- **Le 53** (fiche d'une case) travaille dans `src/design/bento` et sur la page
  d'un compte. Le 54 ne touche pas à `app/u/[pseudo].tsx` : la barre y passe
  déjà par `useBentoActions`. `app/_layout.tsx` recevra une route de chacun.
- **Le 51** (version web) lit les mêmes fichiers. La feuille y marche sans code
  de plus si elle reste sur `Sheet`. Sur ordinateur, le 51 ouvre les
  commentaires dans un panneau : la liste devra y suivre le même chemin.
- **Le push du 40** porte le pseudo et l'adresse du bento, pas son identifiant :
  toucher la notification du téléphone continue d'ouvrir le bento. Ouvrir la
  liste de là demanderait un champ de plus côté back-office, hors de ce chantier.

## 9. Contrôles

### 9.1 Déjà passés, dans la nuit du 14 au 15 décembre

Sur une base locale à part, jamais en production.

| Contrôle                                                                                                                    | Résultat                                                    |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `scripts/check-likers.mjs`                                                                                                  | 49 sur 49                                                   |
| Défauts introduits exprès dans la migration, un à la fois                                                                   | 20 vus sur 20, puis base remise en état et contrôle au vert |
| Migration jouée deux fois                                                                                                   | Sans erreur                                                 |
| `check-social`, `check-follows`, `check-notifications`, `check-push-social`, `check-guest-claims`, `check-account-recovery` | Aucun échec                                                 |
| Tests, typage et lint de l'app                                                                                              | 1 763 tests au vert, 0 erreur                               |

Les défauts couvrent ce que la demande interdit : liste lue par un autre compte,
par un visiteur, sur un bento hors ligne ; compte bloqué montré, dans un sens ou
dans l'autre ; cœur d'avant nommé ; table ouverte en lecture.

### 9.2 Fait quand

- [ ] Le propriétaire ouvre la liste depuis son cœur, à zéro, à un et à
      plusieurs, et va sur le compte de quelqu'un.
- [ ] Personne d'autre ne la lit (`check-likers.mjs`, puis `check-likers.sql` en
      production).
- [ ] Un cœur donné depuis la 2.0.0, interrupteur allumé, reste sans nom.
- [ ] Le premier cœur prévient, « Pas maintenant » n'envoie rien, le second cœur
      ne redemande pas.
- [ ] Interrupteur éteint, aucun écran ne bouge d'un pixel.
- [ ] VoiceOver et TalkBack, texte à 200 %, iPhone SE.
- [ ] La politique en ligne dit ce que fait l'app.

## 10. Lots

Effort **M**, trois lots, chacun validé avant le suivant.

1. **La liste** : la route, ses états, le cœur qui s'ouvre, l'interrupteur lu
   par l'app. Se recette seul, l'avertissement n'étant pas encore là.
2. **Prévenir et nommer** : l'avertissement, `set_like_named`, la ligne de
   Notifs, le texte du réglage.
3. **Recette d'ensemble** : iPhone et Android, 200 %, lecteurs d'écran, la 2.0.0
   contre la base migrée, la politique de confidentialité prête à fusionner.

La base est faite : il reste à la jouer (§11).

## 11. Mise en service

Dans cet ordre (D18), les deux premiers pas pouvant précéder la sortie de
plusieurs jours.

1. **La politique de confidentialité**, fusionnée et la landing redéployée.
2. **La migration**, dans l'éditeur SQL du projet Supabase **« My Bento Pop »**
   (le mobile, pas celui du site). L'éditeur avertit d'une opération
   destructrice à cause des `revoke` : c'est attendu. Résultat attendu :
   « Success. No rows returned ». Puis `apps/mobile/scripts/check-likers.sql`,
   en lecture seule : interrupteur à `false`, autant de cœurs qu'avant, aucun
   nommé.
3. **La 2.5** dans les stores.
4. **L'interrupteur**, même éditeur, même base :

   ```sql
   update public.app_config set likers_enabled = true where id = 1;
   ```

Revenir en arrière : la même ligne avec `false`. La liste se ferme, les cœurs
neufs cessent de donner un nom, rien ne se perd.

## 12. Ce qui doit changer dans la roadmap

Non modifiée par cette session. Dans `docs/MON-BENTO-POP-UX-ROADMAP.md` :

- **Ligne 54 du tableau** : ⬜ devient 🟡, « spécifié et préparé le 15/12, dessins
  et arbitrages à relire », avec le lien vers ce document.
- **Fiche 54** : remplacer « Pas encore arbitré » par le lien et l'état.
- **Fiche 54, à trancher** : « “et 3 personnes sans pseudo” en bas de liste »
  devient une ligne unique qui ne dit pas la raison, à cause des comptes
  bloqués (D7, D16).
- **Fiche 54, « seuls ceux donnés après le changement se nomment »** : préciser
  que c'est la version de l'app qui compte, pas la date (D3).
- **Fiche 22, D5, et fiche 24, D7** : une note « revu par le 54 ».

## 13. À savoir

- **On peut deviner un blocage**, comme partout : qui voit un pseudo disparaître
  de sa liste pendant que le nombre reste peut s'en douter. Rien ne le confirme.
- **Le nombre du cœur compte toujours les comptes bloqués**, alors que Notifs les
  retire. Écart d'avant ce chantier, laissé tel quel (D9) : il n'y a aucun
  blocage en production.
- **Retirer un j'aime reçu** n'est pas prévu : bloquer le compte le fait sortir de
  la liste.
- **Le back-office** ne montre rien de neuf, et n'a pas d'interrupteur à l'écran :
  on l'allume en SQL, une fois.
