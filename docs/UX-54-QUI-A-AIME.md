# Chantier 54 · Voir qui a aimé son bento

> Spécification écrite dans la nuit du 14 au 15 décembre 2026, à partir du
> code de `main` (`c6ff837`) et de lectures de la production en lecture seule,
> projet « My Bento Pop ». Aucune écriture en production.
>
> **La demande**, reçue sur le Discord puis reprise par Clément pour la 2.5 :
> voir qui a aimé son bento, « via une bottom sheet, amélioration plus mineure
> mais essentielle ».
>
> **Arbitré par Clément le 15 décembre 2026** : les j'aime déjà donnés se
> nomment aussi (D3), les membres sont prévenus par la politique de
> confidentialité seulement (D4), Notifs et le téléphone gardent le nombre
> (D10), le cœur garde son dessin et les planches sont validées (D14). Les
> autres décisions du §3 sont prises à l'option recommandée, « à relire ».
>
> **Codé et recetté le 15 décembre 2026** sur « Oui, code-les » : la base, les
> écrans et leurs branchements (§8), éprouvés sur une base locale, deux iPhone
> simulés et un Android émulé (§9). Rien n'est en production.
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
Cette règle change pour tous les cœurs, anciens compris. La politique doit donc
le dire **avant** que la liste s'ouvre (§7, §11).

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

Ce que ces nombres disent : la liste sera **courte**, une à trois lignes, et
presque toujours entière, puisqu'un seul cœur sur 48 vient d'un compte sans
pseudo. Les 12 membres qui ont déjà aimé se verront nommés.

## 3. Décisions

En gras, les quatre arbitrées par Clément le 15 décembre 2026. Les autres sont à
relire.

| N°      | Décision                              | Option retenue                                                                                                                                                             | Pourquoi                                                                                                                            |
| ------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| D1      | Comment on y arrive                   | Toucher le cœur de son propre bento ouvre la feuille. Partout où la barre existe : sa page, La table, ses bentos d'édition.                                                | C'est la demande, et il n'y a qu'une barre.                                                                                         |
| D2      | Qui voit la liste                     | Le propriétaire du bento, personne d'autre. Les autres ne voient que le nombre.                                                                                            | D5 du 22 tient pour tous les autres.                                                                                                |
| **D3**  | **Les j'aime déjà donnés**            | **Ils se nomment, comme les nouveaux, et quelle que soit la version de l'app d'où vient le cœur.**                                                                         | La liste sert dès le premier jour. Aucune marque à garder par cœur : la base en est plus simple.                                    |
| **D4**  | **Prévenir les membres**              | **Par la politique de confidentialité, en ligne avant que la liste s'ouvre. Aucune feuille ni message dans l'app.**                                                        | Rien de plus à l'écran.                                                                                                             |
| D5      | Les comptes sans pseudo               | Comptés, jamais nommés. Ils paraissent dans la liste le jour où ils ont un pseudo.                                                                                         | Il n'y a rien à afficher ni à ouvrir. 1 cas sur 48.                                                                                 |
| D6      | Ce que dit une ligne                  | Le Popy, `@pseudo`, le nom s'il y en a un, quand. Toute la ligne ouvre le compte. Pas de bouton « Suivre ». Un compte caché de la recherche est nommé comme les autres.    | Les composants d'« Abonnés ». « Suivre » est sur la page ouverte. Commenter et suivre nomment déjà un compte caché de la recherche. |
| D7      | Les comptes bloqués                   | Absents de la liste, dans les deux sens, et mêlés aux comptes sans pseudo.                                                                                                 | Une ligne « 1 compte bloqué » dirait à quelqu'un qu'on l'a bloqué.                                                                  |
| D8      | Quand il n'y a pas de liste           | Même silence pour un autre compte, un bento hors ligne, un bento inconnu, « Afficher les j'aime » éteint ou la fonction éteinte.                                           | Un refus muet n'apprend rien.                                                                                                       |
| D9      | Le nombre et la longueur              | Le total est celui du cœur, toujours. Pages de 50, du plus récent au plus ancien.                                                                                          | Deux nombres différents passeraient pour un bug.                                                                                    |
| **D10** | **Notifs et téléphone**               | **Ils gardent le nombre. Dans Notifs, toucher « 3 personnes ont aimé ton bento » ouvre la liste au lieu du bento.**                                                        | Les noms sont à un geste, et l'écran verrouillé du téléphone ne dit toujours pas qui.                                               |
| D11     | Un réglage pour aimer sans être nommé | Non.                                                                                                                                                                       | Commenter et suivre n'en ont pas. Qui ne veut pas être nommé retire son cœur.                                                       |
| D12     | L'export de ses données               | Inchangé : les j'aime qu'on a donnés. Ceux qu'on a reçus n'y entrent pas.                                                                                                  | Ce sont des données de ceux qui les ont donnés.                                                                                     |
| D13     | Un interrupteur                       | `app_config.likers_enabled`, éteint à la pose. Éteint, l'app se comporte comme aujourd'hui.                                                                                | On l'allume une fois la politique en ligne, on l'éteint sans nouvelle version.                                                      |
| **D14** | **Le dessin du cœur**                 | **Inchangé, il se touche, y compris à zéro.**                                                                                                                              | Rien de plus sous le bento.                                                                                                         |
| D15     | Les états sans nom                    | Aucun cœur : « Personne n'a encore aimé ce bento », et « Partager mon bento ». Des cœurs mais aucun nom : « 1 personne a aimé ton bento », et pourquoi on ne voit pas qui. | Le premier est le cas de 58 bentos publiés sur 88. Le second est rare.                                                              |
| D16     | Les cœurs sans nom dans une liste     | Une seule ligne à la fin, « Et 2 autres personnes », avec une phrase vraie dans tous les cas.                                                                              | Un détail par raison trahirait D7.                                                                                                  |
| D17     | La taille de la feuille               | À la hauteur du contenu, 82 % de l'écran au plus, puis la liste défile. La phrase sous le titre défile avec elle.                                                          | Une à trois lignes en pratique. À 200 %, la phrase prendrait la moitié d'un iPhone SE si elle restait fixe.                         |
| D18     | L'ordre de mise en service            | Confidentialité, migration, app, interrupteur (§11).                                                                                                                       | La règle s'écrit avant de s'appliquer.                                                                                              |

### 3.1 Ce que D3 et D4 laissent à surveiller

- Les deux ensemble veulent dire que **personne n'est prévenu dans l'app** que
  ses anciens cœurs portent désormais son pseudo. C'est le point le plus exposé
  du chantier : la politique fonde les j'aime sur le consentement, donné quand
  elle disait le contraire.
- Ce qui l'atténue sans rien ajouter à l'écran : publier la politique **tôt**,
  plusieurs semaines avant d'allumer l'interrupteur, pour que qui le veut ait le
  temps de retirer un cœur, et le dire dans les nouveautés de la 2.5 sur les
  stores, « Vois qui a aimé ton bento ».
- Si un membre s'en plaint, l'interrupteur ferme la liste en une ligne (§11).

### 3.2 Ce qui a été écarté

- **D3, garder sans nom les cœurs d'avant.** C'était l'option recommandée. Une
  première version de la migration la portait, avec une marque par cœur :
  commit `5ef3170`.
- **D4, une feuille au premier cœur, ou un message qui passe.**
- **D10, nommer dans Notifs et sur le téléphone.** Possible plus tard sans rien
  défaire : il faut redéfinir `my_notifications` et le déclencheur du 40, et
  réécrire deux phrases de la politique.
- **D14, une ligne « Aimé par @… et 11 autres »** sous la barre.

## 4. La feuille

Les planches sont publiées sur une page privée de Clément, « Qui a aimé mon
bento : les dessins », dix planches. Elles sont faites avec les composants du
dossier du design (`docs/design-v2/design-system`), pas redessinées.

### 4.1 Ce qu'elle contient

- **Titre** : « 12 j'aime », le nombre du cœur. « J'aime » ne prend pas de s.
- **Dessous** : « Visible par toi uniquement. Les autres voient seulement le
  nombre. » Absent des états sans liste. Présent dès le chargement, contrairement
  à la planche 13 : sans lui, la feuille sautait de deux lignes à l'arrivée des noms.
- **Une ligne par personne** : `AccountRow`, avatar de 48, pseudo, « Noé · il y
  a 2 h », chevron. Le tampon d'invité vient de `useGuestMarks`, comme ailleurs.
- **Les cœurs sans nom**, à la fin, une fois la dernière page lue : « Et 2 autres
  personnes », « Certains cœurs comptent sans donner de nom, comme celui d'un
  compte sans pseudo. » Cette ligne ne se touche pas.
- **Fermer** : la croix, le voile, la poignée, le retour d'Android.

### 4.2 Ses états

| État                      | Ce qu'on voit                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Chargement                | Autant de lignes grises que de cœurs, jusqu'à la hauteur de la feuille (trois quand le nombre n'est pas connu) : elle ne grandit pas d'un coup. |
| Des noms                  | La liste, puis la ligne des sans-nom s'il y en a.                                                                                               |
| Aucun nom                 | « 1 personne a aimé ton bento. Son cœur compte sans donner de nom, comme celui d'un compte sans pseudo. »                                       |
| Aucun cœur                | « Personne n'a encore aimé ce bento. Partage-le : les cœurs arriveront ici. », « Partager mon bento ».                                          |
| Pas de réseau             | Le message de `socialErrorMessage`, « Réessayer ».                                                                                              |
| Refus de la base (`null`) | « Cette liste n'est pas disponible pour le moment. » Arrive si la fonction est éteinte ou « Afficher les j'aime » coupé entre-temps.            |

### 4.3 Le lecteur d'écran

- Le cœur de son bento : « 12 j'aime », bouton, « Montre qui a aimé ton bento ».
  Jamais « sélectionné » : ce n'est pas un cœur qu'on donne. `ActionBar` pose
  `selected` sur tout cœur qui se touche, à changer pour celui-ci.
- Une ligne : « @noe, Noé, il y a 2 h », bouton, « Ouvre son profil ».
- À l'ouverture, le titre. Rien de plus n'est annoncé quand les noms arrivent,
  comme pour les commentaires et les abonnés.

### 4.4 Texte agrandi et petit écran

Le pseudo tient sur une ligne. La seconde, « Camille · il y a 3 semaines », passe
à la ligne au lieu d'être coupée, à toutes les tailles : un nom affiché long
cachait la date même à 100 %, vu à la recette. « 1 h » ne se sépare pas entre deux
lignes. À 200 %, la ligne des sans-nom se lit en défilant.

## 5. Prévenir

Rien dans l'app (D4). Tout passe par la politique de confidentialité, dont le
texte est au §7, et par l'ordre de mise en service (§11).

## 6. La base

`apps/mobile/supabase/migrations/20261215200000_bento_likers.sql`, pour le projet
mobile **« My Bento Pop »**. Rejouable. N'écrit aucune donnée existante.

1. `app_config.likers_enabled`, à faux (D13), et `likers_open()`, interne.
2. `bento_likers(bento, avant, avant_id, limite)` : `null` pour tous les refus
   de D8. Sinon `{ total, people: [{ user_id, pseudo, display_name, avatar,
liked_at }] }`.

Rien d'autre ne change : ni `set_like`, ni `bento_social`, ni l'export. La 2.0.0
continue sans rien voir, et ses cœurs se nomment comme les autres une fois
l'interrupteur allumé.

La table reste fermée, sans aucun droit client. La liste est aux comptes
connectés seulement.

## 7. La politique de confidentialité

Fichier `apps/landing/src/app/confidentialite/page.tsx`, à mettre en ligne avant
que l'interrupteur s'allume. Fusionner la modification la met en ligne : la
landing se redéploie d'elle-même.

**§2.2, « J'aime », remplacer :**

> ~~**J'aime** : les bentos qu'un utilisateur aime. Le nombre est visible des
> autres, la liste des personnes non.~~
>
> **J'aime** : les bentos qu'un utilisateur aime, avec leur date. Le nombre est
> visible des autres. À partir de la version 2.5, le propriétaire d'un bento, et
> lui seul, voit aussi dans l'app qui a aimé ce bento (pseudonyme, nom
> d'affichage et Popy) et quand, y compris pour les j'aime donnés avant cette
> version. Retirer un j'aime l'efface de cette liste.

**§2.2, « Notifications », dernière phrase, remplacer :**

> ~~Un j'aime n'y dit jamais qui l'a donné.~~
>
> Un j'aime n'y dit jamais qui l'a donné ; à partir de la version 2.5, il ouvre
> la liste décrite plus haut, à « J'aime ».

**§3, « Pourquoi, commentaires, j'aime et abonnements »** : rien à changer. Voir
toutefois le §3.1 de ce document.

**§4, conservation** : rien à changer, un j'aime reste tant qu'on ne le retire
pas. La date de mise à jour de la page, oui.

Les fiches de confidentialité d'Apple et de Google ne bougent pas : aucune
donnée nouvelle n'est collectée, c'est son affichage qui change.

## 8. Le code

### 8.1 Les fonctions, sans écran

| Fichier                                      | Contenu                                                                                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/likers.ts`                          | La page et sa suite, les états de la feuille, les textes et leurs accords, la ligne et ce qu'elle dit au lecteur d'écran, le cœur qui s'ouvre. |
| `src/lib/likers.test.ts`                     | 22 tests.                                                                                                                                      |
| `src/lib/likers-actions.ts`                  | `fetchLikers`.                                                                                                                                 |
| `src/lib/likers-actions.integration.test.ts` | 3 tests, contre le bouchon PostgREST.                                                                                                          |
| `packages/supabase-mobile/src/types.ts`      | L'interrupteur et la fonction.                                                                                                                 |

### 8.2 Les écrans

| Fichier                                                    | Changement                                                                                                                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/likes/[bentoId].tsx`                                  | **Neuf.** La feuille, sur le modèle de `app/follows/[userId].tsx` et de `app/comments/[bentoId].tsx`. Un total neuf met à jour le nombre du cœur dans `useSocial`. |
| `app/_layout.tsx`                                          | La route, en `transparentModal`, à côté de `comments/[bentoId]`.                                                                                                   |
| `src/lib/app-config.ts`                                    | `likers_enabled` à la fin de `LATER_COLUMNS`, `likersEnabled`.                                                                                                     |
| `src/components/social/use-bento-actions.ts`               | Sur son bento, `ownHeart` et l'ouverture de la route.                                                                                                              |
| `src/design/social/ActionBar.tsx`                          | L'indice du lecteur d'écran, et pas de `selected` sur son propre cœur.                                                                                             |
| `src/design/social/AccountRow.tsx`                         | `nameLines`, une ligne par défaut : la liste en demande trois, les autres écrans ne changent pas.                                                                  |
| `src/lib/notifications.ts`                                 | `like` mène à la liste, fonction allumée ; au bento sinon.                                                                                                         |
| `src/components/PrivacySettings.tsx`                       | Sous « Afficher les j'aime », éteint : « Masqués : personne ne peut aimer tes bentos, et tu ne vois pas qui l'a fait. »                                            |
| `app/dev/catalogue/social.tsx`                             | Le cœur de son propre bento, fonction allumée puis éteinte.                                                                                                        |
| `src/state/social.ts`                                      | `syncLikes` : le cœur prend le nombre que la liste vient de lire.                                                                                                  |
| `src/components/notifications/WhatsNew.tsx`                | L'ouverture de la liste depuis Notifs, et ce que le lecteur d'écran en dit.                                                                                        |
| `src/design/overlays/Layer.tsx`                            | Le retour d'Android et Échap ne ferment plus la feuille quand une page est ouverte par-dessus (§13).                                                               |
| `src/components/ToastHost.tsx`, `src/lib/in-app-notice.ts` | `likes` parmi les feuilles seules dans leur route : un message ne s'y affiche qu'une fois, et une notification reçue y est laissée au téléphone.                   |

### 8.3 Fichiers que d'autres chantiers tiennent

- **Le 53** (fiche d'une case) est entré dans `main` le 15 décembre (PR #198),
  repris ici sans conflit. Le 54 ne touche pas à `app/u/[pseudo].tsx` : la barre
  y passe déjà par `useBentoActions`.
- **Le 51** (version web) est entré dans `main` le même jour (PR #197), repris
  ici. La liste y gagne son écran de fond quand on l'ouvre par son adresse
  (`panel-parent.ts`, le profil), et un visiteur sans compte est refusé sans
  appel à la base. Sur ordinateur, elle s'ouvre en fenêtre au centre, la règle du
  51 pour une feuille à la hauteur de son contenu ; les commentaires, eux,
  restent un panneau.
- **Le push du 40** porte le pseudo et l'adresse du bento, pas son identifiant :
  toucher la notification du téléphone continue d'ouvrir le bento. Ouvrir la
  liste de là demanderait un champ de plus côté back-office, hors de ce chantier.

## 9. Contrôles

### 9.1 Déjà passés, le 15 décembre

Sur une base locale à part, remontée à neuf, jamais en production.

| Contrôle                                                                                                                    | Résultat                                                    |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `scripts/check-likers.mjs`                                                                                                  | 37 sur 37                                                   |
| Défauts introduits exprès dans la migration, un à la fois                                                                   | 17 vus sur 17, puis base remise en état et contrôle au vert |
| Migration jouée deux fois                                                                                                   | Sans erreur                                                 |
| `check-social`, `check-follows`, `check-notifications`, `check-push-social`, `check-guest-claims`, `check-account-recovery` | Aucun échec                                                 |
| Tests, typage et lint de l'app                                                                                              | 1 824 tests au vert, 0 erreur                               |

Les défauts couvrent ce que la demande interdit : liste lue par un autre compte,
par un visiteur, sur un bento hors ligne ; compte bloqué montré, dans un sens ou
dans l'autre ; table ouverte en lecture. Et ce que Clément a demandé : un cœur
d'avant écarté de la liste.

`check-account` n'a pas été joué : il demande une boîte mail locale, absente de
cette pile.

Les écrans, sur la même base locale, avec l'app en version de release :

| Contrôle                                                     | iPhone 17 Pro et SE simulés                                          | Android émulé                                                                           |
| ------------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 130 j'aime, 6, 1, 3 sans nom, 0                              | Conformes aux planches                                               | Conformes aux planches                                                                  |
| Ouvrir quelqu'un, puis revenir                               | Retour au même endroit de la liste                                   | Pareil, après correction de `Layer.tsx` (§13)                                           |
| Retour du téléphone sur les autres feuilles                  | Sans objet                                                           | Commentaires, recherche, pourquoi, signaler, sondage, code : se ferment, l'écran répond |
| Bloquer depuis la page ouverte                               | Sort de la liste, le total reste                                     | Non joué                                                                                |
| Ligne de Notifs                                              | Ouvre la liste                                                       | Ouvre la liste                                                                          |
| Partager depuis l'état vide                                  | Non joué                                                             | Ouvre le partage du téléphone, bonne adresse                                            |
| Réseau coupé                                                 | Erreur et « Réessayer » à l'écran                                    | « Réessayer » ramène la liste                                                           |
| J'aime masqués, liste ouverte par lien                       | « Cette liste n'est pas disponible »                                 | Non joué                                                                                |
| Texte au plus grand                                          | Tout se lit, rien ne déborde                                         | Tout se lit à 200 %, les dates entières                                                 |
| Libellés du lecteur d'écran                                  | Relus dans l'arbre d'accessibilité                                   | Relus dans l'arbre d'accessibilité                                                      |
| Interrupteur éteint, comparé au pixel à `main` d'avant le 51 | 0 pixel d'écart sur 8 écrans (SE) ; sur Notifs, seule l'heure change | Non joué                                                                                |
| Base pas encore migrée                                       | Non joué                                                             | L'app démarre, le cœur reste un simple nombre                                           |

La version web, compilée contre la même base, à la taille d'un ordinateur dans
Chromium, WebKit et Firefox, et à celle d'un téléphone dans Chromium : les mêmes
listes, au clavier comme à la souris ; ouvrir quelqu'un puis revenir ; Échap ;
la liste par son adresse. Dans Chromium seulement : la ligne de Notifs, « Lien
copié » affiché une fois, et le refus d'un visiteur sans compte.

Après la reprise du 51, la liste, l'aller-retour vers un compte et les
commentaires ont été rejoués sur Android, la liste et l'interrupteur éteint sur
iPhone. Après celle du 53, seule la version web l'a été, dans Chromium.

Ce que cette recette ne prouve pas : aucun vrai téléphone, ni VoiceOver ni
TalkBack écoutés à la voix, et la 2.0.0 des stores n'a pas été lancée contre la
base migrée (l'app de `main` l'a été).

### 9.2 Fait quand

- [x] Le propriétaire ouvre la liste depuis son cœur, à zéro, à un et à
      plusieurs, et va sur le compte de quelqu'un.
- [ ] Personne d'autre ne la lit (`check-likers.mjs`, puis `check-likers.sql` en
      production).
- [x] Un cœur d'avant paraît dans la liste.
- [ ] Un cœur donné depuis la 2.0.0 des stores paraît dans la liste.
- [x] Toucher la ligne de Notifs ouvre la liste.
- [x] Interrupteur éteint, aucun écran ne bouge d'un pixel (iPhone SE).
- [x] Texte à 200 %, iPhone SE, libellés lus dans l'arbre d'accessibilité.
- [ ] VoiceOver et TalkBack écoutés sur de vrais téléphones.
- [ ] La politique est en ligne avant que l'interrupteur s'allume.

## 10. Lots

Effort **S**, deux lots, chacun validé avant le suivant.

1. **La liste** : la route, ses états, le cœur qui s'ouvre, l'interrupteur lu
   par l'app, la ligne de Notifs, le texte du réglage.
2. **Recette d'ensemble** : iPhone et Android, 200 %, lecteurs d'écran, la 2.0.0
   contre la base migrée, la politique de confidentialité prête à fusionner.

Les deux lots sont faits, sauf les cases vides du §9.2. La base est écrite : il
reste à la jouer (§11).

## 11. Mise en service

Dans cet ordre (D18). Le premier pas peut et devrait précéder la sortie de
plusieurs semaines (§3.1).

1. **La politique de confidentialité**, fusionnée et la landing redéployée.
2. **La migration**, dans l'éditeur SQL du projet Supabase **« My Bento Pop »**
   (le mobile, pas celui du site). L'éditeur avertit d'une opération
   destructrice à cause des `revoke` : c'est attendu. Résultat attendu :
   « Success. No rows returned ». Puis `apps/mobile/scripts/check-likers.sql`,
   en lecture seule : interrupteur à `false`, autant de cœurs qu'avant.
3. **La 2.5** dans les stores.
4. **L'interrupteur**, même éditeur, même base :

   ```sql
   update public.app_config set likers_enabled = true where id = 1;
   ```

Revenir en arrière : la même ligne avec `false`. La liste se ferme, rien ne se
perd.

## 12. Ce qui doit changer dans la roadmap

Non modifiée par cette session. Dans `docs/MON-BENTO-POP-UX-ROADMAP.md` :

- **Ligne 54 du tableau** : ⬜ devient 🟡, « arbitré, codé et recetté en local
  le 15/12, rien en production », avec le lien vers ce document.
- **Fiche 54** : remplacer « Pas encore arbitré » par le lien, l'état et les
  quatre choix de Clément (D3, D4, D10, D14).
- **Fiche 54, « seuls ceux donnés après le changement se nomment »** : faux
  désormais, tous se nomment (D3).
- **Fiche 54, à trancher** : « “et 3 personnes sans pseudo” en bas de liste »
  devient une ligne unique qui ne dit pas la raison, à cause des comptes
  bloqués (D7, D16).
- **Fiche 22, D5, et fiche 24, D7** : une note « revu par le 54 ».

## 13. À savoir

- **On peut deviner un blocage**, comme partout : qui voit un pseudo disparaître
  de sa liste pendant que le nombre reste peut s'en douter. Rien ne le confirme.
- **Le nombre du cœur compte toujours les comptes bloqués**, alors que Notifs les
  retire. Écart d'avant ce chantier, laissé tel quel (D9) : il n'y a aucun
  blocage en production.
- **Les profils d'invités** ont déjà 7 j'aime. Un invité qui réclame son compte
  verra qui les a donnés, comme tout propriétaire.
- **Retirer un j'aime reçu** n'est pas prévu : bloquer le compte le fait sortir de
  la liste.
- **Le back-office** ne montre rien de neuf, et n'a pas d'interrupteur à l'écran :
  on l'allume en SQL, une fois.
- **Une page de compte ouverte depuis une feuille**, sur iPhone, s'affiche en
  carte avec un grand vide en haut. C'est déjà le cas depuis les commentaires :
  écart d'avant ce chantier, non corrigé ici.
- **Un défaut d'avant ce chantier, corrigé ici parce que la liste l'aurait rendu
  courant.** Sur Android, ouvrir un compte depuis les commentaires puis revenir
  fermait la feuille dessous et laissait sa route vide sur l'écran : plus rien ne
  répondait, jusqu'à un second retour. `Layer.tsx` écoutait le retour même
  couverte par une page. La version web avait le même défaut avec Échap, corrigé
  au même endroit. Le code en cause date du 26 novembre : la version en
  service l'a sans doute aussi, et peut le recevoir par mise à jour à distance.
