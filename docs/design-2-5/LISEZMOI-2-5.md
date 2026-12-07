# Mon Bento Pop 2.5 · La collection de vignettes

**Livraison finale : w01 recalé sur le vrai site, x07, x08, et les points 13 à 24 passés en décisions.** Livrée le 7 décembre 2026.

**État** :
- arbitrage rendu le 7 décembre (D11 à D19 de la roadmap) ;
- chantier 42 livré (étape 2) ; ses quatre points ouverts sont tranchés ;
- chantiers 43, 44 et 45 livrés (étape 3) ; leurs huit points ouverts sont tranchés ;
- chantiers 46, 47 et 48 livrés (étape 4), avec les retouches demandées ; leurs douze points ouverts sont tranchés ;
- cette dernière livraison : la page d'un compte recalée sur le vrai site, l'histoire d'un exemplaire et le refus entre comptes bloqués. Il ne reste aucun point ouvert.

Ce dossier grossit à chaque étape, au même format que la refonte. À placer dans le dépôt sous `docs/design-2-5/`.

## Ce qui change dans cette dernière livraison

| Demande | Écrans | Ce qui change |
| --- | --- | --- |
| La page d'un compte, recalée sur le vrai site | `w01`, ordinateur et téléphone | fond jaune, le logo et « Ouvrir dans l'app » ; « Compose le tien » gagne une phrase sur les vignettes et les badges officiels ; « Succès » (5 sur 12), puis « Sa collection » ; « Ses autres bentos » ; le pied de page noir |
| Les mêmes couleurs et les mêmes badges sur l'autre page du site | `w03` | aux couleurs du site ; le badge du téléphone ; « Copier le code » en secondaire |
| « Un autre compte » dans l'histoire d'un exemplaire | `x07` | de @lea.cine à un autre compte, puis d'un autre compte à @sam.joue |
| Le refus entre comptes bloqués | `x08`, cinquième refus | « Cet échange n'est pas possible », à distance comme en vrai ; la feuille ne dit jamais qu'il y a un blocage |
| Le LISEZMOI | | les points 13 à 24 passent en décisions ; plus aucun point ouvert |

`w03` n'était pas demandé : je l'ai passé aux couleurs du site pour que ses deux pages se ressemblent.

## Les retouches de l'étape 4

**Les cinq retouches demandées :**

| Retouche | Écrans | Ce qui change |
| --- | --- | --- |
| L'écran poussé « Tous les succès » (point 4) | `b10`, nouvelle planche de la page 42 | le profil au-delà de 15 succès, et l'écran poussé avec la liste complète |
| Le push d'Ancien | `b07` | « Succès Ancien débloqué. Merci d'être là depuis un an. » |
| La série d'édition au mois (point 11) | `v04` ; `k05` (l'onigiri) et `r02-25` montrent sa vignette | « Éditions de janvier » : une édition par semaine, quatre cases en janvier |
| La phrase de « Trop d'essais » (point 9) | `q03` | « Trop d'essais ratés en une heure. Réessaie à 21 h 52. » |
| Sans le rappel du dimanche (point 6) | `k11`, les push | restent les deux push d'une capsule venue du geste de quelqu'un d'autre |

**Et aussi :**
- les douze points ouverts des étapes 2 et 3 passent en décisions (« Les décisions du 7 décembre ») ;
- la phrase sur les huit succès existants est corrigée : le tableau des douze est la référence ;
- `textes/succes-12.json` donne les textes des douze succès, pour préremplir les champs du back-office : la règle, ce qu'il récompense, le conseil, le push ;
- la Popy « bisou » s'écrit `fille`, comme son fichier, dans le tableau et dans `succes-12.json`.

Les autres écrans 42 à 45 n'ont pas bougé : ce sont ceux que tu as versés.

## Où les voir

Sur le canevas, une page par étape :

- [2.5 · Arbitrage](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-arbitrage-2-5) ;
- [2.5 · 42 Succès](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-42) ;
- [2.5 · 43 Album](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-43) ;
- [2.5 · 44 Capsules](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-44) ;
- [2.5 · 45 Codes](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-45) ;
- [2.5 · 46 Événements](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-46) ;
- [2.5 · 47 Échange](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-47) ;
- [2.5 · 48 Web](https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-chantier-48).

Le système est sur son artefact, et chaque écran du canevas en utilise les composants : https://claude.ai/artifact/BtG2GdL2fUZdBNuWy3611A.

Hors ligne : `ecrans/visionneuse.html` (les écrans et les planches, filtrés par chantier) et `arbitrage/visionneuse.html` (la planche d'arbitrage).

## Contenu du dossier

```
mon-bento-pop-design-2-5/
├── LISEZMOI-2-5.md
├── ecrans/
│   ├── png/                      un PNG @2x par écran (804 × 1748 ; iPhone SE 750 × 1334) et par planche ;
│   │                             à taille réelle : l'écran du stand sur télé, l'aperçu de lien, la page d'ordinateur
│   ├── ecrans.json               id, titre, chantier, état, fichier, taille, échelle, écran remplacé, lien vers le canevas
│   └── visionneuse.html          les écrans, hors ligne, filtrés par chantier
├── textes/
│   └── succes-12.json            les textes des douze succès, pour préremplir le back-office
├── design-system/
│   ├── README.md                 le guide : succès, collection, capsules, événements, échange, règle des Popys
│   ├── recettes.md               recettes : succès ; l'album, une série, une capsule, un code ; un événement, un échange
│   ├── tokens.json, tokens.css   24 tokens de collection ajoutés, chacun avec sa valeur sombre
│   ├── assets/Popy/              popy-diable.png (l'original) et le README du groupe
│   ├── components/
│   │   ├── <Composant>/          README.md, preview.html, apercu.png (ajoutés ou modifiés à la 2.5)
│   │   ├── index.d.ts            props à jour
│   │   ├── bundle.js             paquet régénéré (refonte + 2.5)
│   │   └── bundle.css            feuille régénérée (refonte + 2.5)
│   └── code-source/2-5/          le code 2.5, le composant web, l'exemple d'impression et la carte à code
└── arbitrage/                    la planche d'arbitrage (étape 1), inchangée
```

Les PNG sont rendus hors du canevas. Le texte courant y est en Inter (SF Pro hors d'Apple) ; Fredoka, Fredoka SemiCondensed et Gasoek One sont les vraies polices.

## Les arbitrages rendus

| Point | Choix | Ce que ça change pour les écrans |
| --- | --- | --- |
| A · Où vit la Collection | **A1** | Un onglet Collection à la place de Notifs ; la cloche à compteur monte dans l'en-tête de La table, avec une bulle à la première ouverture. Notifs coupé à distance : la cloche disparaît. Collection coupée : la barre redevient celle de la 2.0.0. |
| B · Le cadre | **B1, le plateau** | Rob retouche `arbitrage/pdf/arb-b1-plateau.pdf`. Le cadre devient le composant web `Vignette` (chantier 43), avec sa variante d'impression. |
| C · La rareté | **C1** | Une pastille qui nomme et un cadre qui monte en gamme. |
| D · La capsule | **Les trois emballages, tirés au hasard** | Capsule redessinée (pas de Poké Ball), furoshiki et onigiri. Un seul geste, un appui maintenu avec toujours le bouton « Ouvrir ». Même dos, même révélation, même version sans animation. « Capsule » reste le nom commun, et la provenance se lit sur les trois (chantier 44). |
| E · Les boîtes | **E1** | Des rangées de vignettes entières. |
| Règles | **Les trois recommandations** | Case vide : silhouette, numéro et rareté (le nom dans la fiche et au lecteur d'écran). « 37/200 » suit l'exemplaire. La capsule d'un succès a les mêmes chances que celle de la semaine. |
| Popy | **Règle validée** | « Une Popy libre par écran au plus, aucune sur un écran qui montre des vignettes Popy. » Elle est dans le guide du système. |

## Les décisions du 7 décembre

Les douze points ouverts des étapes 2 et 3, tranchés :

| Point | Décision |
| --- | --- |
| 1 · Le profil d'un autre compte (b04) | ses obtenus et le compte « 4 sur 11 », rien d'autre |
| 2 · La Popy et la teinte des huit succès existants | le tableau des douze est la référence et remplit la base ; cinq médailles existantes changent de Popy |
| 3 · La progression d'Ancien | la barre et « 41/365 » |
| 4 · Au-delà de 15 succès | les obtenus, les trois plus proches et « Voir les 18 succès » ; la liste complète dans un écran poussé (b10) |
| 5 · L'illustration d'une boîte complète | sur le couvercle |
| 6 · Un rappel pour la capsule de la semaine | pas de rappel |
| 7 · Le push d'une capsule | seulement app fermée, par le geste de quelqu'un d'autre |
| 8 · La provenance sur une petite case vide | dans sa feuille seulement |
| 9 · Les limites des codes | 10 essais ratés par heure, la règle des codes d'invité ; la phrase ne donne que l'heure de reprise |
| 10 · Le texte du dos | 220 signes au plus |
| 11 · Les séries d'édition | une boîte par mois, de 4 ou 5 cases, nommée par le mois ; une semaine manquée se rattrape par l'échange |
| 12 · Ajouter une vignette depuis un lien | demander avant d'utiliser le code |

De ton côté : tous les textes d'un succès deviennent des champs du back-office, préremplis avec ceux de `textes/succes-12.json` ; la liste des Popys du back-office est celle des 9 fichiers.

Les douze points de l'étape 4, tranchés :

| Point | Décision |
| --- | --- |
| 13 · La légendaire du stand | une par jour de salon, la même par le QR et par les cartes ce jour-là |
| 14 · Les numéros | les cartes prennent les derniers, le QR du stand les premiers |
| 15 · Le stock restant sur l'écran du stand | on l'affiche |
| 16 · Le jaune de la carte | le PDF en RVB, et un bon à tirer papier |
| 17 · Les coins de la carte | arrondis de 3 mm |
| 18 · La durée d'une proposition | 3 jours |
| 19 · La limite des échanges | 5 par jour, à distance et en vrai ensemble |
| 20 · Le QR de l'échange en vrai | 2 minutes |
| 21 · Les pseudos dans l'histoire d'un exemplaire | oui, sauf les comptes retirés de Trouver : « un autre compte » |
| 22 · L'en-tête et le pied de page du site | w01 recalé sur la vraie page, sur ordinateur et sur téléphone |
| 23 · Les boutons des stores | les badges officiels d'Apple et de Google, un seul style sur la page ; sur téléphone, seulement celui du téléphone |
| 24 · Retrouver le code après l'installation | non : le code à copier suffit |

Et un cas ajouté : deux comptes dont l'un a bloqué l'autre n'échangent pas, ni à distance ni en vrai (x08, refus neutre).

## Chantier 42 · Les succès visibles

### Le contexte

Le chantier 42 sort **avant la 2.5**, par mise à jour à distance de la 2.0.0. Les écrans b01 à b07 et b09 le montrent tel qu'il sort :

- la barre de la 2.0.0, avec Notifs ;
- **11 succès** : Collectionneur arrive avec le chantier 43 ;
- pas encore de capsule.

b08 montre le même profil à la 2.5, avec 12 succès et l'onglet Collection.

Les succès vivent maintenant en base et se créent au back-office (D16). **La médaille est un modèle unique** : une Popy sur une teinte, cerclée d'encre, et un titre. La liste a une longueur variable.

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| b01 | Mon profil : les succès. Les obtenus, puis ceux à débloquer en retrait, avec la progression de ceux qui se comptent | nominal |
| b02 | La feuille d'un succès obtenu : la médaille, la date, ce qu'il récompense | nominal |
| b03 | La feuille d'un succès à débloquer : la règle, la progression (« 3 / 5 items validés »), un conseil et « Proposer un item » | nominal |
| b04 | Les succès sur le profil d'un autre compte : ses obtenus et le compte « 4 sur 11 » | nominal |
| b05 | Un succès se débloque : le toast du succès et les confettis, là où le geste a eu lieu (ici le 10e commentaire) | célébration |
| b06 | La ligne du succès dans Notifs | nominal |
| b07 | Les push d'un succès, dont celui de la 2.5 qui annonce une capsule ; le texte d'Ancien corrigé le 7 décembre | système |
| b08 | Mon profil à la 2.5 : douze succès, l'onglet Collection | 2.5 |
| b09 | Mon profil sans bento : tous les succès à débloquer, avec une phrase pour le premier | vide |
| b10 | Au-delà de 15 succès : mon profil (les obtenus, les trois plus proches, « Voir les 18 succès ») et l'écran poussé « Succès » avec la liste complète (planche, nouvelle) | planche |

### Les 12 succès

| Succès | Règle (feuille) | Se compte | Popy | Teinte |
| --- | --- | --- | --- | --- |
| Premier bento | Publie ton premier bento. | non | `content` | yolk |
| Trois bentos | Publie trois bentos, éditions comprises. | 3 bentos | `content` | thon |
| Inconditionnel | Mets le même item dans dix bentos. | 10 bentos | `fille` | ume |
| Défricheur | Fais valider un item que tu as proposé. | non | `intello` | ramune |
| Éclaireur | Fais valider cinq items que tu as proposés au catalogue. | 5 items validés | `intello` | wasabi |
| Pionnier | Fais valider dix items que tu as proposés au catalogue. | 10 items validés | `intello` | shiso |
| Premier abonné | Gagne ton premier abonné. | non | `fille` | sakura |
| Dix abonnés | Gagne dix abonnés. | 10 abonnés | `fille` | yolk |
| **Commentateur** (nouveau) | Écris dix commentaires. Les commentaires masqués ne comptent pas. | 10 commentaires | `nani` | ramune |
| **Habitué des éditions** (nouveau) | Publie cinq bentos d'édition. | 5 bentos d'édition | `gene` | sakura |
| **Ancien** (nouveau) | Fête un an sur Mon Bento Pop. La médaille arrive à ton premier geste après l'anniversaire. | 365 jours : la barre et « 41/365 » | `intello-enerve` | shiso |
| **Collectionneur** (nouveau, au 43) | Complète ta première boîte de vignettes. | 1 boîte | `diable` | ume |

**Les quatre nouveaux**, comme exemple de ce que fera l'équipe au back-office :

- **Commentateur :** Popy nani, celle qui a une bulle, parce qu'elle réagit.
- **Habitué des éditions :** Popy gêné, « encore moi », parce qu'il revient à chaque rendez-vous.
- **Ancien :** Popy intello énervé, le vieux briscard grognon.
- **Collectionneur :** Popy diable, le petit malin qui a tout.

**Ce tableau est la référence, pour les douze** (décision du 7 décembre) : c'est lui qui remplit la base, et non les valeurs du code de la 2.0.0. Dans la 2.0.0, la teinte d'une médaille suivait sa Popy, ce qui donnait deux paires de médailles identiques (Premier bento et Dix abonnés ; Trois bentos et Premier abonné). Ici, les douze couples Popy et teinte sont tous différents. **Cinq médailles existantes changent donc de Popy** : Trois bentos, Inconditionnel, Éclaireur, Pionnier et Dix abonnés.

La colonne Popy donne le nom du fichier : `fille` est celle qu'on appelait « bisou ».

### Les textes des douze, pour le back-office

Chaque succès a quatre textes : la règle à débloquer (feuille d'un succès à débloquer), ce qu'il récompense (feuille d'un succès obtenu), le conseil, et le push. `textes/succes-12.json` les donne tous, avec la Popy (nom du fichier), la teinte, le compteur et le seuil, pour préremplir les champs.

| Succès | Popy (fichier) | Teinte | Règle (à débloquer) | Ce qu’il récompense (obtenu) | Conseil | Push : titre / texte |
| --- | --- | --- | --- | --- | --- | --- |
| **Premier bento** | `content` | yolk | Publie ton premier bento. | Ton premier bento est en ligne. Tout le monde peut le voir sur La table. | Six cases, six choix : commence par le film que tu reverrais ce soir. | Succès débloqué : Premier bento / Ton bento est en ligne. Ta première médaille est sur ton profil. |
| **Trois bentos** (change de Popy) | `content` | thon | Publie trois bentos, éditions comprises. | Trois bentos publiés, éditions comprises. | Les éditions comptent : chacune te donne un nouveau bento à composer. | Succès débloqué : Trois bentos / Trois bentos publiés. Ta médaille est sur ton profil. |
| **Inconditionnel** (change de Popy) | `fille` | ume | Mets le même item dans dix bentos. | Le même item dans dix de tes bentos : ça, c’est de la fidélité. | Ton item fétiche a sa place partout : glisse-le dans tes prochains bentos. | Succès débloqué : Inconditionnel / Le même item dans dix bentos : ta médaille t’attend. |
| **Défricheur** | `intello` | ramune | Fais valider un item que tu as proposé. | Un item que tu as proposé a été validé par l’équipe. Il est entré au catalogue, pour tout le monde. | Un item manque au catalogue ? Propose-le depuis la recherche. | Succès débloqué : Défricheur / Ton item est au catalogue, pour tout le monde. |
| **Éclaireur** (change de Popy) | `intello` | wasabi | Fais valider cinq items que tu as proposés au catalogue. | Cinq items que tu as proposés sont au catalogue. | Quand une recherche ne donne rien, propose l’item : l’équipe le relit avant de le valider. | Succès débloqué : Éclaireur / Cinq de tes items sont au catalogue. Va voir ta médaille. |
| **Pionnier** (change de Popy) | `intello` | shiso | Fais valider dix items que tu as proposés au catalogue. | Dix items que tu as proposés sont au catalogue. | Les items qui manquent viennent de vous : continue de proposer ce que tu ne trouves pas. | Succès débloqué : Pionnier / Dix de tes items sont au catalogue. Va voir ta médaille. |
| **Premier abonné** | `fille` | sakura | Gagne ton premier abonné. | Quelqu’un suit tes bentos. | Partage ton bento : ceux qui l’aiment pourront te suivre. | Succès débloqué : Premier abonné / Quelqu’un suit tes bentos. Ta médaille est sur ton profil. |
| **Dix abonnés** (change de Popy) | `fille` | yolk | Gagne dix abonnés. | Dix personnes suivent tes bentos. | Commente les bentos des autres : on suit volontiers ceux qui ont du goût. | Succès débloqué : Dix abonnés / Dix personnes suivent tes bentos. Va voir ta médaille. |
| **Commentateur** (nouveau) | `nani` | ramune | Écris dix commentaires. Les commentaires masqués ne comptent pas. | Dix commentaires écrits sous les bentos des autres. | Un mot sous un bento fait toujours plaisir. Les commentaires masqués ne comptent pas. | Succès débloqué : Commentateur / Dix commentaires écrits. Ta médaille est sur ton profil. |
| **Habitué des éditions** (nouveau) | `gene` | sakura | Publie cinq bentos d’édition. | Cinq bentos d’édition publiés : tu ne rates pas un rendez-vous. | Publie ton bento d’édition avant la fin de chaque édition. | Succès débloqué : Habitué des éditions / Cinq bentos d’édition publiés : tu ne rates pas un rendez-vous. |
| **Ancien** (nouveau) | `intello-enerve` | shiso | Fête un an sur Mon Bento Pop. La médaille arrive à ton premier geste après l’anniversaire. | Un an sur Mon Bento Pop. Merci d’être là. | Rien à faire, juste à rester : la médaille arrive à ton premier geste après un an. | Un an sur Mon Bento Pop / Succès Ancien débloqué. Merci d’être là depuis un an. |
| **Collectionneur** (nouveau) | `diable` | ume | Complète ta première boîte de vignettes. | Ta première boîte est complète. | Les capsules de la semaine et les codes de l’émission remplissent tes boîtes. | Succès débloqué : Collectionneur / Ta première boîte est complète. Une capsule t’attend. |

À la 2.5, un succès qui donne une capsule finit son push par « Une capsule t'attend. » s'il ne le dit pas déjà.

### Au-delà de 15 succès (b10)

- **Jusqu'à 15 succès**, le profil montre toute la grille (b01).
- **Au-delà**, le profil montre les obtenus, puis **les trois plus proches à débloquer**, puis « Voir les 18 succès » (bouton secondaire).
- **Les plus proches** : la plus grande part déjà faite d'abord (4/5 avant 8/10 avant 23/30) ; à égalité, le moins qui reste ; un succès qui ne se compte pas vient après.
- **L'écran poussé « Succès »** montre tout : les obtenus, puis tous ceux à débloquer, dans l'ordre du back-office, avec leur progression.
- Le profil d'un autre compte ne change pas : ses obtenus et le compte (b04).
- Les six succès de plus de la planche (Curieux, Fidèle à l'antenne, Troqueur, Globe-trotteur, Grand collectionneur, Mordu) sont des exemples, tirés des compteurs du back-office (§12.6).

### Ce qui change dans le système

- **`Achievement`**
  - Nouvelles props : `locked` (en retrait, avec cadenas), `progress` (« 3/5 ») et `unit`, `size` (`m` 68 pt dans la grille, `l` 128 pt dans la feuille), `hideLabel`.
  - C'est désormais un bouton : il ouvre la feuille du succès.
  - Au lecteur d'écran : « Éclaireur, à débloquer, 3 sur 5 items validés ».
- **`Achievements`** : la grille de longueur variable, avec les obtenus d'abord.
- **`Toast`** : nouvelles props `title`, `mood` et `color`, pour le toast d'un succès (sa médaille à la place de l'icône).
- **Popy diable** : l'original remplace la découpe provisoire, dans les composants (paquet) et dans le groupe d'éléments « Popy ». Avatar et PopyPick n'ont plus de cas particulier pour diable : le fond blanc n'était là que pour la découpe.
- **Le guide** : la règle « une Popy libre par écran au plus, aucune sur un écran qui montre des vignettes Popy » ; un paragraphe sur les succès ; trois recettes dans `recettes.md`.
- **Aucun nouveau token** pour ce chantier : tout passe par les tokens sémantiques existants, qui ont déjà leur valeur sombre.

### Animation et accessibilité

- **Déblocage**
  - Le toast du succès arrive avec un petit rebond : 320 ms, `--ease-pop`.
  - En même temps : `Confetti`, 600 ms, et le retour haptique de succès, une seule fois.
  - Le toast reste 6 s (il a une action « Voir »).
  - Sans animation : un fondu de 120 ms, pas de confettis ; l'haptique reste.
- **Médailles** : aucune animation dans la grille.
- **Texte à 200 %** : la grille passe à deux médailles par rangée à partir de 150 %, et les titres tiennent sur trois lignes.

### Les textes des push

| Cas | Titre | Texte |
| --- | --- | --- |
| Succès débloqué | Succès débloqué : Commentateur | Dix commentaires écrits. Ta médaille est sur ton profil. |
| Ancien | Un an sur Mon Bento Pop | Succès Ancien débloqué. Merci d'être là depuis un an. |
| Succès qui se compte | Succès débloqué : Éclaireur | Cinq de tes items sont au catalogue. Va voir ta médaille. |
| À la 2.5, avec la capsule | Succès débloqué : Collectionneur | Ta première boîte est complète. Une capsule t'attend. |

Dans Notifs, la ligne reste celle de la 2.0 : « Succès débloqué : **Commentateur** ».

## Chantier 43 · L'album

### Le contexte

Les écrans 43 à 45 montrent la 2.5 telle qu'elle sort du store, avec l'onglet Collection (A1). Le compte de démonstration est @theo.pixel, le jeudi 14 janvier 2027 : 23 vignettes sur 42, une boîte complète (La bande).

Les séries de démonstration :

| Série | Type | Cases | Contenu | Où l'obtenir |
| --- | --- | --- | --- | --- |
| Les Popys | permanente | 9 (6 courantes, 2 rares, 1 brillante) | les 9 Popys | dans les capsules |
| La bande | permanente | 5 | Dark Hifus, Keremasan, Elda, Rob (photos détourées) et le plateau (16:9) | dans les capsules |
| Les épisodes cultes | permanente | 9 | des miniatures d'épisodes (16:9) | dans les capsules |
| Les invités | permanente | 9 | des photos détourées, avec accord | dans les capsules |
| Les répliques | épisode | 6 | une réplique par épisode (138 à 143) | « Code de l'épisode 142 » |
| Éditions de janvier | édition | 4 (une par semaine : 4 ou 5 selon le mois) | la question de chaque édition | « Édition du 18 janvier 2027 » |

Les noms de l'équipe et des Popys sont vrais ; les épisodes, les invités, les répliques et les pseudos sont inventés. Aucune affiche : les photos et les miniatures sont des dégradés abstraits (`art`).

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| t01-25 | La table : la cloche à compteur dans l'en-tête, l'onglet Collection à la place de Notifs | 2.5 |
| t01-25 | La table, première ouverture : la bulle « Tes notifications sont ici » sous la cloche | première fois |
| t01-25 | Notifs coupé à distance : la cloche disparaît, la barre ne bouge pas | interrupteur |
| t01-25 | La collection coupée à distance : la barre redevient exactement celle de la 2.0.0, avec Notifs | interrupteur |
| n04-25 | Quoi de neuf ?, ouvert depuis la cloche : un écran poussé, avec retour vers La table | 2.5 |
| v01 | La Collection : le compte « 23 vignettes sur 42 », la capsule qui attend, « J'ai un code », l'étagère des boîtes et leur progression | nominal |
| v01 | La même sur iPhone SE | iPhone SE |
| v02 | Un nouveau compte : les quatre façons de gagner ses premières vignettes, et toutes les boîtes en silhouette | vide |
| v03 | Un compte pas encore gardé : capsules, codes et échanges réservés aux comptes gardés ; « Garder mon compte » | compte non gardé |
| v04 | Une série ouverte, Les Popys : la boîte en grand, les cases vides, les doubles « ×3 », « Nouvelle » | nominal |
| v04 | La même sur iPhone SE : la boîte de 9 tient sans défiler, le texte de présentation passe dessous | iPhone SE |
| v04 | Une série d'édition, Éditions de janvier : une édition par semaine, une boîte par mois ; deux par rangée, avec les noms, et la provenance sur les cases vides (retouché le 7 décembre) | nominal |
| v05 | Une vignette en grand : rareté, série et numéro, provenance et date de l'exemplaire, exemplaires et doubles ; Partager, Proposer à l'échange | nominal |
| v06 | Son verso, par retournement : le texte du dos | nominal |
| v07 | Une case vide touchée : « Pas encore obtenue », son nom, sa rareté, et comment l'obtenir (avec les chances) | nominal |
| v07 | Une case vide qui s'obtient par un code : jusqu'à quand il marche, et « J'ai un code » | nominal |
| v08 | Une boîte complète : le couvercle fermé, les confettis, le toast du succès Collectionneur la première fois | célébration |
| v08 | Le couvercle image par image, sans animation, et avec l'illustration de Rob (planche) | animation |
| v09 | Une vignette de chacune des cinq séries, dans les quatre raretés (planche) | planche |
| v10 | La Collection d'un autre compte : publique, comme ses succès | nominal |
| r02-25 | Mon profil : l'entrée « Ma collection » sous le bento | 2.5 |
| r05-25 | Le profil d'un autre compte : l'entrée « Sa collection » | 2.5 |
| v12 | Chargement | chargement |
| v12 | Erreur de chargement | erreur |
| v12 | Hors connexion : l'album en cache ; la capsule attend le réseau | hors connexion |
| v13 | L'image partagée d'une vignette, au format story de `u07` (1080 × 1920, mêmes zones sûres) | partage |
| v13 | L'image partagée d'une boîte complète | partage |

### La navigation (A1)

- **Collection** prend la place de Notifs dans la barre, avec l'icône vignette. Un point s'y pose quand une capsule attend.
- **Les notifications** montent sous la cloche, dans l'en-tête de La table, avec le compteur. Toucher la cloche pousse « Quoi de neuf ? » dans la pile de La table. Un push de notification y mène toujours directement.
- **La bulle** paraît une fois, à la première ouverture de La table après la mise à jour. Elle part avec « Compris » ou au premier toucher sur la cloche, et ne revient jamais.
- **Les interrupteurs (§12.10)** :
  - Notifs coupé à distance : la cloche disparaît ;
  - la collection coupée : la barre est exactement celle de la 2.0.0, Notifs compris ;
  - les capsules coupées : la carte de la capsule et le point disparaissent ;
  - les codes coupés : « J'ai un code » disparaît.

### Les règles appliquées

- **Une case vide (D19)** : la silhouette, le numéro et la rareté. En taille M (boîtes de 1, 2 et 4), l'étiquette donne la provenance à la place du nom. Le nom est dans la feuille de la case et au lecteur d'écran. En taille S, la provenance est dans la feuille seulement (décidé le 7 décembre).
- **Les doubles** : « ×3 » sur la case dit le nombre d'exemplaires ; la fiche dit « 3, dont 2 doubles ».
- **Une boîte complète** se ferme avec son couvercle et reste fermée dans l'album. La première fermeture débloque Collectionneur, et sa capsule.
- **La grande illustration de boîte complète** se pose sur le couvercle (décidé le 7 décembre).
- **Les séries d'édition** : une boîte par mois, de 4 ou 5 cases (une édition par semaine), nommée par le mois : « Éditions de janvier ». Une semaine manquée se rattrape par l'échange (chantier 47).
- **Le texte du dos** : 220 signes au plus, refusés au-delà par le back-office (décidé le 7 décembre).
- **« 37/200 »** est frappé en sceau sur la légendaire : c'est le numéro de l'exemplaire, il le suit.
- **La règle des Popys** : aucune Popy libre sur un écran qui montre des vignettes Popy. Les vignettes du profil (r02-25) sont choisies hors des Popys parce que la carte « Pourquoi ces choix » a sa Popy.
- **« Proposer à l'échange »** (v05) n'existe qu'avec l'échange (chantier 47) et seulement pour une vignette qui a un double. Sans échange, Partager devient le bouton jaune.

### Animation

| Moment | Durée et courbe | Haptique | Sans animation |
| --- | --- | --- | --- |
| Une vignette arrive dans sa case | 320 ms · `--ease-pop` | léger | fondu 120 ms |
| Retourner une vignette (v06) | 320 ms · `--ease-standard` | sélection | fondu croisé 120 ms |
| Le reflet de la brillante | passe toutes les 4,2 s | — | figé |
| La boîte complète brille | 480 ms · `--ease-standard` | — | supprimé |
| Le couvercle se pose | 360 ms · `--ease-pop` | impact moyen | fondu 200 ms |
| Les confettis | 600 ms | succès | jamais |
| Rouvrir le couvercle | 240 ms · `--ease-standard` | — | fondu 120 ms |

Toucher pendant l'animation du couvercle la termine.

### Accessibilité

- Chaque vignette et chaque case se lisent au lecteur d'écran : « Popy intello, Les Popys, 6 sur 9, rare, pas encore obtenue, Dans les capsules ». Une boîte de l'étagère : « Les Popys, 7 vignettes sur 9 ».
- Le texte imprimé sur une vignette suit la taille de la vignette, pas le réglage du texte : c'est un objet. Tout ce qu'il dit est aussi dans la fiche, en texte qui suit le réglage.
- La vignette garde ses couleurs dans le thème sombre. La case vide suit le thème (tokens `case-empty-*`).

## Chantier 44 · Les capsules

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| k01 | Une capsule t'attend : le toast après le geste qui la donne, et le point sur Collection (dans l'album, la carte de v01) | 2.5 |
| k02 | Plusieurs capsules : « 3 capsules t'attendent », puis la feuille « Tes capsules » avec leur provenance (semaine, succès, édition) | plusieurs |
| k03 | L'ouverture, au repos : la capsule de distributeur, capsule de la semaine | nominal |
| k03 | L'ouverture : le furoshiki, capsule d'un succès | nominal |
| k03 | L'ouverture : l'onigiri, capsule d'une édition (contenu connu, sans chances) | nominal |
| k03 | L'ouverture sur iPhone SE | iPhone SE |
| k04 | Le geste : l'appui maintenu, l'anneau aux deux tiers | en cours |
| k05 | La capsule de distributeur, image par image, avec les durées (planche) | animation |
| k05 | Le furoshiki, image par image (planche) | animation |
| k05 | L'onigiri 1-2-3, image par image (planche) | animation |
| k05 | Le dos : la série et la rareté d'abord | révélation |
| k06 | La révélation : une nouvelle vignette | révélation |
| k06 | La révélation : un double, « ×4 » | révélation |
| k06 | La révélation : une brillante, avec les confettis | célébration |
| k07 | La même ouverture, animations réduites : la même pour les trois emballages (planche) | animations réduites |
| k08 | « Ce que contient une capsule » : les chances, le tirage, d'où viennent les capsules | nominal |
| k09 | La capsule de la semaine déjà ouverte : quand vient la prochaine | attente |
| u04-25 | Mon bento d'édition publié : la capsule de l'édition t'attend (toast) | 2.5 |
| u05-25 | Composer, bento d'édition en ligne : la capsule de l'édition, au-dessus du bento | 2.5 |
| k11 | « Une capsule t'attend » dans Notifs | nominal |
| k11 | Les push d'une capsule, sans rappel (retouché le 7 décembre) | système |

### La capsule redessinée

Elle garde l'idée de la capsule de distributeur japonais, sans rien d'une Poké Ball :

- **la forme** : une coque ovale, plus haute que large ;
- **le dessus** : translucide, on y devine la vignette pliée ;
- **la jointure** : une bague à pas de vis, dans une nuance plus foncée de la coque ;
- **pas de bouton au centre, pas de bandeau sombre en équateur** ;
- **le sceau** devient un autocollant posé sur la coque.

### La provenance, sur les trois emballages

Un autocollant dit d'où vient la capsule, avec un pictogramme et un mot :

| Provenance | Autocollant | Teinte | Où il se pose |
| --- | --- | --- | --- |
| Capsule de la semaine | calendrier · SEMAINE | ramune | sur la coque, le tissu ou le film |
| Capsule d'un succès | trophée · SUCCÈS | wasabi | idem |
| Capsule d'une édition | étoile · ÉDITION | sakura | idem |

- Sur la capsule, l'autocollant est sur la coque.
- Sur le furoshiki, il devient une étiquette accrochée au nœud.
- Sur l'onigiri, il est sur le film, par-dessus la languette 1 ; il se déchire en deux quand le film part.

La teinte de la coque ou du tissu redit la provenance, sans jamais la dire seule.

### Le geste : un seul pour les trois

Je garde ton geste : **un appui maintenu, toujours avec le bouton « Ouvrir »**. L'animation change d'un emballage à l'autre, le geste non. Trois précisions :

- **L'appui dure 600 ms.** L'anneau autour de l'emballage se remplit au rythme du doigt, avec un tic haptique léger à 200, 400 et 600 ms. Lâcher avant la fin : l'emballage revient et l'anneau se vide (200 ms).
- **« Ouvrir » ouvre d'un seul toucher.** C'est le chemin de VoiceOver, de TalkBack et de l'accès par contacteur. L'emballage lui-même n'est pas un bouton de plus pour le lecteur d'écran : il est décrit (« Capsule de la semaine, emballage furoshiki ») et le bouton fait l'action.
- **Un toucher bref sur l'emballage** le fait gigoter et fait clignoter « Maintiens pour ouvrir ». Celui qui tape au lieu d'appuyer apprend le geste sans message d'erreur.

Pour l'onigiri, le 1-2-3 est dans l'animation : trois étapes de 160 ms, un tic chacune. Pas de glissement.

### L'ouverture

Ce qui est propre à chaque emballage, après l'appui :

| Emballage | Étape 1 | Étape 2 |
| --- | --- | --- |
| Capsule | le dessus se dévisse d'un quart de tour : 280 ms · `--ease-standard` | il saute, la vignette monte de la coque : 240 ms · `--ease-exit` · impact moyen |
| Furoshiki | le nœud se défait, les oreilles tombent : 280 ms · `--ease-standard` | les quatre pans tombent à plat : 320 ms · `--ease-pop` · impact moyen |
| Onigiri | 1 : la languette descend et fend le film : 160 ms · tic | 2 et 3 : les deux moitiés partent, la vignette sort comme une garniture : 2 × 160 ms · `--ease-pop` · tic, puis impact moyen |

Ce qui est commun aux trois :

| Moment | Durée et courbe | Haptique | Sans animation |
| --- | --- | --- | --- |
| L'emballage arrive | 480 ms · `--ease-pop` | léger | fondu 120 ms, immobile |
| L'appui maintenu | 600 ms, linéaire | tics à 200, 400, 600 ms | l'anneau se remplit, sans tremblement |
| Le dos (série et rareté) | 320 ms · `--ease-pop`, puis pause 500 ms | — | supprimé |
| La vignette se retourne | 320 ms · `--ease-standard` | succès | fondu 200 ms vers le recto, rareté écrite |
| Confettis | 600 ms, pour une brillante nouvelle seulement | — | jamais |

Un toucher pendant le dos ou le retournement va à la fin. La version sans animation est la même pour les trois emballages : bouton, puis fondu (k07).

### Le mot « capsule »

« Capsule » reste le nom commun partout où l'emballage ne se voit pas encore : « Une capsule t'attend », « 3 capsules t'attendent », Notifs, les push, la carte de l'album, « Ce que contient une capsule ». Avant l'ouverture, on montre toujours la capsule de distributeur ; l'emballage tiré au hasard ne se découvre qu'à l'ouverture.

Sur l'écran d'ouverture, devant un furoshiki ou un onigiri, « Ouvre ta capsule » sonnerait faux. Je propose de ne pas nommer l'objet sur cet écran :

- en sur-titre, la provenance (« Cette semaine », « Succès débloqué », « Édition du Nouvel An ») ;
- en titre, sa raison (« Pour ton bento retouché lundi », « Commentateur ») ;
- sous l'emballage, « Maintiens pour ouvrir » ;
- le bouton dit « Ouvrir ».

Pour le lecteur d'écran, la description nomme l'emballage : « Capsule de la semaine, emballage furoshiki ».

### Les chances

- **85 % courante, 12 % rare, 3 % brillante**, fixées dans le code, les mêmes pour la capsule de la semaine et celle d'un succès. Jamais de légendaire.
- Elles sont à côté de chaque capsule tirée au hasard : la carte de l'album, chaque ligne de « Tes capsules », l'écran d'ouverture, la feuille d'une case vide qui sort des capsules.
- **« Ce que contient une capsule »** (k08) les détaille. Il dit aussi le tirage : la rareté d'abord, puis une vignette de cette rareté parmi les séries en jeu.
- **La capsule d'une édition** n'a pas de chances : elle dit ce qu'elle contient.
- Aucun prix, aucune monnaie, aucun mot d'achat, nulle part.

### La vignette d'une édition (u04-25, u05-25)

La publication d'un bento d'édition donne la capsule de l'édition :

- un toast sur le bento publié ;
- une ligne au-dessus du bento dans Composer.

Dans `u05-25`, cette ligne prend la place du bouton jaune ; « Voir mon bento public » passe en secondaire.

### Les textes des push

Une capsule se donne au geste, presque toujours dans l'app : le point et le toast suffisent. **Le push ne sert que quand elle arrive app fermée, par le geste de quelqu'un d'autre** (décidé le 7 décembre) :

| Cas | Titre | Texte |
| --- | --- | --- |
| Un succès débloqué par un autre compte (abonnés) | Succès débloqué : Dix abonnés | Une capsule t'attend dans ta collection. |
| Un succès débloqué par la validation de l'équipe | Succès débloqué : Pionnier | Dix de tes items sont au catalogue. Une capsule t'attend. |

**Pas de rappel** pour la capsule de la semaine pas encore ouverte (décidé le 7 décembre) : le point sur Collection et la carte de l'album suffisent, et elle ne se perd pas.

Dans Notifs : « Une capsule t'attend : **la capsule de la semaine** », « Succès débloqué : **Dix abonnés**. Une capsule t'attend. », « La capsule de l'édition **Le Bento du Nouvel An** t'attend ».

## Chantier 45 · Les codes

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| q01 | Saisir un code : le champ, ce que marche un code, et le QR à lire avec l'appareil photo du téléphone | nominal |
| q02 | Code accepté : la révélation de la vignette, sans emballage ni hasard | révélation |
| q03 | Les six refus, chacun avec sa phrase et sa suite (planche) | erreurs |
| q04 | L'app ouverte par le lien `bento-pop.com/vignette/…`, compte connecté : « Une vignette pour toi », L'ajouter, Annuler | lien |
| q04 | Le même lien, pas encore de compte : la vignette attend l'inscription | lien |

### La saisie

- `CodeInput` : capitales espacées, en Fredoka. La saisie passe en capitales et ignore les espaces et les tirets (« K7MX-2QPA » ou « k7mx2qpa »).
- L'aide le dit : jamais de 0, de O, de 1 ni de I.
- L'app ne lit pas les QR elle-même : celui de la carte, lu par l'appareil photo, ouvre l'app sur la vignette (q04).

### Les refus (q03)

| Refus | Phrase sous le champ | Suite |
| --- | --- | --- |
| Code inconnu | Ce code ne correspond à rien. Vérifie les lettres. | le champ reste ouvert ; l'essai compte |
| Code d'épisode expiré | Ce code a expiré : il marchait jusqu'au mercredi 13 janvier. | « Voir la vignette » : sa fiche dit comment l'obtenir autrement |
| Déjà utilisé par toi | Tu as déjà utilisé ce code : sa vignette est dans ta collection. | « Voir la vignette » ; l'essai ne compte pas |
| Carte déjà utilisée | Cette carte a déjà servi. Chaque carte ne marche qu'une fois. | « Un souci avec ta carte ? Écris-nous » : l'équipe peut donner la vignette au back-office (§12.8) |
| Trop d'essais | Trop d'essais ratés en une heure. Réessaie à 21 h 52. | dix essais ratés en une heure, la règle des codes d'invité (même mécanisme, même code) ; champ et bouton désactivés jusqu'à l'heure dite. L'attente varie, jusqu'à une heure : la phrase ne donne que l'heure de reprise (retouché le 7 décembre) |
| Réservé aux comptes gardés | Les codes sont réservés aux comptes gardés. | « Garder mon compte », puis le code est validé tout seul |

La phrase est annoncée par le lecteur d'écran dès qu'elle paraît (`role="alert"`).

### Le lien `bento-pop.com/vignette/…`

- **Compte connecté** : une feuille demande avant d'utiliser le code (décidé le 7 décembre). Elle dit ce que la vignette rejoint (série) et jusqu'à quand le code marche, avec le dos de la vignette (série et rareté).
  - « L'ajouter à ma collection », puis « Annuler » : l'action qui engage d'abord.
  - Puis la révélation de q02.
- **Pas encore de compte** : la feuille dit que la vignette attend.
  - « Composer mon bento », puis « Plus tard ».
  - Le code reste sur le téléphone, et la vignette arrive quand le compte est gardé, même le lendemain.
- La page web `/vignette/…` sans l'app est l'écran w03 du chantier 48.

## Chantier 46 · Les événements

### Le contexte

L'événement de démonstration est Japan Expo 2027, du 8 au 11 juillet, au stand Bento Pop. Sa série compte **quatre légendaires de 200 exemplaires chacune, numérotées** : Popy au stand, Popy en cosplay et deux autres. Le compte de démonstration, @theo.pixel, a l'exemplaire 37 de Popy au stand, reçu par le QR de l'écran le 8 juillet.

Les noms des vignettes sont inventés. Le badge et l'écran du stand écrivent « Japan Expo 2027 » à la place du logo du salon : `eventLogo` prend le fichier que le salon fournit.

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| e01 | L'album pendant l'événement : la carte « Exclusive Japan Expo 2027 » et la boîte de l'événement en tête de l'étagère, « jusqu'au 11 juillet » | événement |
| e01 | La série de l'événement : « En cours », les dates et le lieu, quatre légendaires numérotées, les deux façons de les recevoir | événement |
| e02 | Une vignette d'événement en grand : le badge du salon, le sceau « 37/200 », l'exemplaire, la série, comment elle est arrivée | nominal |
| e03 | Le QR du stand lu par l'appareil photo : la révélation, « Exemplaire 37 sur 200, à ton nom » | révélation |
| e03 | Les quatre refus du QR du stand : QR expiré, déjà reçue, événement terminé, série épuisée (planche) | erreurs |
| e04 | L'écran du stand sur une télé 1920 × 1080 | web |
| e04 | Le même sur une tablette en portrait | web |
| e04 | Ses autres états : en pause, les exemplaires du jour partis, l'événement terminé (planche) | web |
| e05 | La carte imprimée, recto et verso, en gabarit exact, avec ses mesures (planche) | impression |

### La vignette d'événement

- C'est une légendaire numérotée, avec **le badge du salon** posé sur l'image, en bas à gauche (`eventName` ou `eventLogo`). Le badge ne remplace ni la pastille de rareté ni le sceau du numéro. En taille S, pas de badge : le lecteur d'écran dit tout.
- **Pendant l'événement**, sa série passe en tête de l'album, avec une carte qui dit où et jusqu'à quand. Après, elle reprend sa place parmi les autres.
- Une case vide dit sa provenance comme les autres : « Au stand Bento Pop, du 8 au 11 juillet ».
- La fiche dit l'exemplaire (« 37 sur 200 ») et comment il est arrivé (« QR du stand, 8 juil. 2027 »). Un exemplaire échangé garde son histoire (x07).

### Le QR du stand

- L'écran du stand montre un QR qui **change toutes les 30 secondes** : une photo partagée ne marche pas. C'est le lien `bento-pop.com/vignette/…` de la carte, avec un jeton de 30 secondes.
- L'appareil photo du téléphone le lit et ouvre l'app sur la révélation (e03), sans emballage ni hasard, comme un code (q02).
- **Chaque refus a sa feuille** (e03, sur La table, où le lien ouvre l'app) :

| Refus | Titre | Phrase | Boutons |
| --- | --- | --- | --- |
| QR expiré | Ce code a déjà changé | Le QR de l'écran change toutes les 30 secondes. Vise l'écran du stand encore une fois. | Compris |
| Déjà reçue | Tu as déjà celle-ci | Popy au stand est dans ta collection, exemplaire 37 sur 200. Une par personne. | Voir la vignette, Fermer |
| Événement terminé | Japan Expo 2027 est terminé | Les vignettes de l'événement ne se donnent plus. Elles peuvent encore arriver par un échange. | Voir la série, Fermer |
| Série épuisée | Toutes sont parties | Les 200 exemplaires de Popy au stand ont trouvé preneur. Merci d'être passé ! | Voir la série, Fermer |

Les mêmes règles que les codes (§12.11) : réservé aux comptes gardés, et dix essais ratés par heure.

### L'écran du stand (e04)

- **Une page web en plein écran**, ouverte par un lien secret du back-office (« Ouvrir l'écran du stand »). Elle tient sur une télé 1920 × 1080 et sur une tablette en portrait.
- **Lisible à 3 mètres** : la consigne fait 60 px sur la télé, environ 2,8 cm de capitale sur un écran de 55 pouces. Encre sur `yolk-500` : 9,6:1.
- **Le QR change toutes les 30 s** : la barre se vide en 30 s, linéaire, et le nouveau QR arrive en fondu de 200 ms. Animations réduites : sans fondu. Sous la barre, le texte dit le temps qui reste, la barre ne le dit jamais seule.
- **Le back-office** met en pause, reprend, arrête et révoque le lien ; l'écran suit en moins de 5 secondes.
- **Hors connexion**, l'écran garde son dernier état et affiche « Connexion perdue, on réessaie » à la place du QR : un QR périmé ne s'affiche jamais.
- **Ses autres états** gardent la marque et une Popy existante ; le QR et la consigne laissent la place au message :

| État | Popy | Titre | Phrase |
| --- | --- | --- | --- |
| En pause | `content` | Une petite pause | Le code revient dans un instant : garde ton téléphone à la main. |
| Les exemplaires du jour partis | `nani` | Toutes sont parties | Les exemplaires du jour ont trouvé preneur. On remet ça demain, dès l'ouverture. |
| L'événement terminé | `fille` | Merci, Japan Expo ! | L'événement est terminé. Ses vignettes peuvent encore arriver par un échange, dans l'app. |

Le dernier jour, « Toutes sont parties » finit par « Merci d'être passé » au lieu de « On remet ça demain ».

### La carte imprimée (e05)

Le recto est `VignettePrint` ; le verso est la face « code » du même composant (`side="code"`). Le back-office assemble les cartes et sort le PDF, une page par face ; Rob finit le dessin sur ce gabarit. **Les mesures ci-dessous sont prises sur le composant**, et la place des éléments ne bouge pas avec le texte.

| Élément | Mesure | Règle |
| --- | --- | --- |
| Planche | 69 × 94 mm | la carte de 63 × 88 mm et 3 mm de fond perdu tout autour |
| Zone sûre | 5 mm de la coupe | tout ce qui se lit ou se scanne tient dedans |
| Fond | jusqu'au fond perdu | pas de bord d'encre au ras de la coupe ; l'anneau de rareté est à 3,2 mm de la coupe |
| En-tête du verso | bloc de 10,2 mm, à 8,2 mm de la coupe du haut | la série sur une ligne (18 signes au plus), puis « Exemplaire 184 sur 200 » |
| **QR, taille minimale** | **22 × 22 mm** | version 3 (29 × 29 modules de 0,76 mm) pour `bento-pop.com/vignette/` et 8 signes ; correction M ; noir 100 % sur blanc |
| **QR, emplacement** | centré ; tuile blanche de 26 × 26 mm, de 20,2 à 46,2 mm de la coupe du haut ; le QR de 22,2 à 44,2 mm | 2 mm de silence autour du QR, rien d'imprimé dans la tuile |
| **Code en clair** | 5,4 mm de corps (15 pt), capitale de 3,8 mm ; bloc de 48 à 53,4 mm | Fredoka SemiCondensed Bold, approche +12 %, deux groupes de 4 séparés par un tiret (K7MX-2QPA) ; **lisible à 30 cm** |
| **Alphabet du code** | 32 signes | A à Z sans I ni O, chiffres 2 à 9 : **jamais de 0, de O, de 1 ni de I** |
| Consigne | 2,9 mm de corps (8 pt), 3 lignes au plus, de 55,2 à 66,6 mm | Fredoka Medium, `neutral-700` sur blanc (7,1:1) |
| Logo | 9 mm de haut, bas à 5 mm de la coupe | sur sa pastille blanche |
| Numéro | en tête du verso et en sceau au recto | lié au code, il suit l'exemplaire ; les cartes prennent les derniers numéros, le QR du stand les premiers |

Le composant web en sort le PDF : `design-system/code-source/2-5/web/carte-a-code.html` et `carte-a-code.pdf` (recto, puis verso).

### Les décisions appliquées

- **Une légendaire par jour de salon**, 200 exemplaires : la même par le QR et par les cartes ce jour-là. Chacun peut avoir les quatre en revenant, une fois chacune.
- **Les numéros** : les cartes prennent les derniers (151 à 200), le QR du stand les premiers, dans l'ordre d'arrivée. Un numéro n'existe qu'une fois.
- **L'écran du stand affiche le stock restant du jour** (« 163 exemplaires restants aujourd'hui »).
- **La carte** : le PDF reste en RVB, sorti par Chrome, avec un bon à tirer papier avant le tirage ; coins arrondis de 3 mm à la découpe.

### Accessibilité

- La révélation et les refus sont ceux de l'app : le lecteur d'écran lit la vignette en entier, « Popy au stand, Japan Expo 2027, 1 sur 4, légendaire, exemplaire 37 sur 200 ».
- Le verso d'une carte s'annonce avec son code épelé, signe par signe.
- L'écran du stand n'a rien à toucher : il ne demande qu'un appareil photo. La carte à code est l'autre chemin, pour qui n'a pas de téléphone sous la main.

## Chantier 47 · L'échange

### Le contexte

Un échange se fait **un contre un, entre doubles** : on garde toujours un exemplaire. Il se fait **à distance entre abonnés mutuels**, ou **en vrai, face à face**, avec n'importe quel compte gardé. Une vignette reste à toi tant que l'échange n'est pas fait.

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| x01 | Mes doubles : ce que tu peux échanger, « Proposer un échange » et « En vrai » | nominal |
| x02 | Proposer un échange · 1 : quel double proposes-tu ? | parcours |
| x02 | Proposer un échange · 2 : avec qui ? Tes abonnés mutuels, avec leurs doubles que tu n'as pas | parcours |
| x02 | Proposer un échange · 3 : sa vignette, parmi ses doubles que tu n'as pas | parcours |
| x02 | Proposer un échange · 4 : le récapitulatif, « Proposer l'échange » puis « Annuler » | parcours |
| x02 | Le récapitulatif sur iPhone SE | iPhone SE |
| x03 | Une proposition reçue : ce que tu donnes, ce que tu reçois, jusqu'à quand ; « Accepter l'échange », « Refuser » | nominal |
| x04 | Mes échanges : à toi de répondre, en attente, terminés (échangé, refusé, expiré) | nominal |
| x05 | L'échange en vrai · 1 : je montre un QR, qui marche 2 minutes | en vrai |
| x05 | L'échange en vrai · 2 : l'autre l'a lu avec son appareil photo et choisit ce qu'il donne (son téléphone) | en vrai |
| x05 | L'échange en vrai · 3 : chacun confirme (son téléphone) | en vrai |
| x06 | L'échange fait : « Échange fait », ce qui part, ce qui arrive | célébration |
| x06 | L'échange fait, image par image, et sa version sans animation (planche) | animation |
| x07 | L'histoire d'un exemplaire : d'où il vient, chaque échange, jusqu'à toi ; un compte retiré de Trouver s'y écrit « un autre compte » | nominal |
| x08 | Les cinq refus d'un échange, dont l'échange impossible entre comptes bloqués (planche) | erreurs |
| x09 | Les échanges dans Notifs | nominal |
| x09 | Les push d'un échange | système |

### Les règles

- **Seulement les doubles** : x01 et x02 ne montrent que les vignettes en plusieurs exemplaires, avec « ×2 ».
- **À distance** : entre abonnés mutuels. L'autre a **3 jours pour répondre** (décidé) ; d'ici là, ton double reste à toi, mais tu ne peux pas le proposer ailleurs.
- **En vrai** : je montre un QR (x05-1) ; l'autre le lit avec l'appareil photo de son téléphone, ce qui ouvre son app sur ma proposition. Il choisit ce qu'il donne, puis **chacun confirme**. Le QR marche 2 minutes (décidé), et se renouvelle d'un toucher.
- **5 échanges par jour**, à distance et en vrai ensemble (décidé) ; les suivants reprennent à minuit.
- **Deux comptes dont l'un a bloqué l'autre n'échangent pas**, ni à distance ni en vrai. La feuille dit seulement « Cet échange n'est pas possible » : elle ne dit jamais qu'il y a un blocage.
- **Réservé aux comptes gardés**, comme les capsules et les codes.
- **L'exemplaire garde son histoire** : son numéro, comment il est arrivé, et chaque échange (x07). Les pseudos y sont écrits, sauf ceux des comptes qui ont éteint « Apparaître dans Trouver » : ceux-là s'écrivent « un autre compte », même si leur page reste ouverte par son lien (décidé).
- **Une semaine d'édition manquée** se rattrape ici, avec le double de quelqu'un d'autre.
- **Popy** : x01 à x08 montrent des vignettes Popy, donc aucune Popy libre. Les refus prennent un pictogramme à la place (`AskSheet icon`).
- **Le bouton jaune** : « Proposer un échange » (x01), « Continuer » (x02), « Proposer l'échange » (x02-4), « Accepter l'échange » (x03), « Confirmer l'échange » (x05-3). « Annuler » vient toujours en dernier.

### Les refus (x08)

| Refus | Titre | Phrase | Boutons |
| --- | --- | --- | --- |
| Pas abonnés mutuels | Vous ne vous suivez pas tous les deux | À distance, l'échange se fait entre abonnés mutuels. Abonnez-vous l'un à l'autre, ou échangez en vrai. | Compris |
| Limite du jour | Assez d'échanges pour aujourd'hui | Tu as fait 5 échanges aujourd'hui. Les suivants reprennent à minuit. | Compris |
| Déjà proposée ailleurs | Ce double est déjà en jeu | Tu l'as proposé à @lea.cine. Attends sa réponse, ou annule cette proposition. | Voir la proposition, Fermer |
| Compte pas encore gardé | Garde ton compte pour échanger | Les échanges sont réservés aux comptes gardés : tes vignettes restent à toi, même sur un autre téléphone. | Garder mon compte, Plus tard |
| Échange impossible (l'un a bloqué l'autre) | Cet échange n'est pas possible | Tes doubles restent à toi. Tu peux les proposer à quelqu'un d'autre. | Compris |

Le cinquième refus est neutre exprès : la même feuille paraît à distance et quand on lit le QR en vrai de quelqu'un qui nous a bloqués (la planche la montre sur La table, où le lien ouvre l'app).

### Animation

| Moment | Durée et courbe | Haptique | Sans animation |
| --- | --- | --- | --- |
| Les deux vignettes se croisent, en arc, chacune passe de l'autre côté | 420 ms · `--ease-standard` | — | supprimé |
| Elles se posent, avec un petit rebond, puis « Échange fait » | 200 ms · `--ease-pop` | succès | fondu de 200 ms vers l'état final ; l'haptique reste |
| Le QR de l'échange en vrai : la barre du temps | 2 min, linéaire | — | la barre saute de seconde en seconde |

Pas de confettis : ils restent aux grands moments (brillante nouvelle, boîte complète, succès).

### Les textes des push

| Cas | Titre | Texte |
| --- | --- | --- |
| Une proposition reçue | @sam.joue te propose un échange | La nuit des nanars contre Yanis Okafor. Tu as 3 jours pour répondre. |
| Ta proposition acceptée | Échange accepté | @lea.cine a accepté : Popy intello est dans ta collection. |
| Ta proposition refusée | Échange refusé | @rosalie a refusé. Ton double est de nouveau libre. |
| Ta proposition expirée | Proposition expirée | @mika.lit n'a pas répondu. Popy content est de nouveau libre. |

Dans Notifs, les mêmes quatre lignes, avec la flèche double dans le médaillon (`NotificationRow kind="trade"`).

### Accessibilité

- Un échange se lit d'un trait : « Échange avec @lea.cine : tu donnes Popy diable, tu reçois Popy intello ».
- Une ligne de « Mes échanges » aussi : « @sam.joue, La nuit des nanars contre Yanis Okafor, expire dans 2 jours, à toi de répondre ».
- L'état d'un échange est toujours écrit (pastille et section), jamais dit par la couleur seule. Contrastes des pastilles : 12,5:1 (à toi, en attente), 12,1:1 (échangé), 6,2:1 en clair et 7,1:1 en sombre (refusé, expiré, annulé).
- Le QR a son texte pour le lecteur d'écran (« Code QR de l'échange »), et le temps qui reste est écrit sous la barre. Le chemin sans QR reste l'échange à distance.
- À 200 % de texte, les vignettes gardent leur taille (ce sont des objets) ; les libellés, les phrases et les pastilles passent à la ligne.

## Chantier 48 · Le web

### Les écrans

| id | Écran | État |
| --- | --- | --- |
| w01 | La page publique d'un compte (`bento-pop.com/u/lea.cine`), recalée sur le vrai site, sur ordinateur : le bento et « Compose le tien », les crédits, « Succès » puis « Sa collection », « Ses autres bentos » | web |
| w01 | La même sur téléphone | web |
| w02 | L'aperçu de lien d'une boîte complète partagée, 1200 × 630 | partage |
| w03 | La page d'une vignette (`bento-pop.com/vignette/…`) quand l'app n'est pas installée, aux couleurs du site | web |

### La page d'un compte (w01)

Elle suit les captures de `bento-pop.com/u/dark_hifus` : le fond jaune, le logo et « Ouvrir dans l'app » en haut, pas de menu ; à droite du bento, l'avatar, le pseudo en grand et « Compose le tien » ; sous le bento, les crédits ; le pied de page noir avec la newsletter. Ce qui change :

- **« Succès »** suit le chantier 42, comme b04 : ses obtenus, et le compte à droite de l'intitulé. À la 2.5 la liste compte douze succès, et Léa a Collectionneur (deux boîtes complètes) : la page dit « 5 sur 12 ». Avant la 2.5, le même bloc dit « 4 sur 11 ».
- **« Sa collection »** vient juste après, dans une carte crème comme celle des succès : « 31 vignettes sur 42 », la barre, les boîtes complètes, puis l'étagère, trois boîtes par rangée sur ordinateur, deux sur téléphone. Pas de bouton.
- **Une seule carte avec les boutons des stores** : « Compose le tien » garde sa place et gagne une phrase : « Garde ton compte, et tu gagnes aussi des vignettes : une capsule par semaine, les codes de l'émission, les éditions et les salons. »
- **Les badges officiels** d'Apple et de Google remplacent les boutons maison, ici et sur w03 : les deux sur ordinateur ; sur téléphone, seulement celui du téléphone (l'App Store sur un iPhone, Google Play sur Android). Les maquettes en montrent l'emplacement : les fichiers viennent des kits d'Apple et de Google, à leurs règles, sans être redessinés.
- **Le reste ne change pas** : le bento, les crédits, « Ses autres bentos », « Signaler ce bento », le pied de page. Les maquettes les redessinent avec les composants du système, au plus près des captures ; dans un bento d'édition, le site garde ses questions sur les cases.
- **Les couleurs sont celles du site** : fond #fbbf24, carte #fbf3de, texte secondaire #524012 (6,0:1 sur le jaune), encre #0a0a0a (11,9:1). L'étagère et le compte gardent le dessin du système, posés sur la carte crème.

### La page d'une vignette (w03)

- Aux couleurs du site, avec le même en-tête et le même pied de page que w01.
- Le dos de la vignette (sa série et sa rareté, pas encore laquelle), « Une vignette t'attend », puis trois étapes : installer l'app (le badge du téléphone), garder son compte, saisir le code.
- Le code est écrit en grand, avec « Copier le code » en secondaire. L'encadré le dit : le lien ne survit pas à l'installation de l'app, et le code ne marche qu'une fois. Pas de lien différé (décidé).

### L'aperçu de lien (w02)

La boîte complète, le logo, « Boîte complète », le nom de la série, « 5 sur 5 dans la collection de @theo.pixel » et l'adresse du profil. Ni doubles ni « Nouvelle » sur une image partagée.

## Les tokens de la collection

24 tokens ajoutés à `tokens.json` et `tokens.css`, chacun avec sa valeur claire et sa valeur sombre.

| Token | Clair | Sombre | Rôle |
| --- | --- | --- | --- |
| `vignette-ink`, `vignette-paper`, `vignette-label` | nori-900, rice-100, neutral-0 | les mêmes | la vignette est un objet : mêmes couleurs dans les deux thèmes |
| `vignette-holo-1` à `-4` | #efe6ff, #dcf4f9, #ffe6ee, #fff3cc | les mêmes | les bandes du fond de la brillante |
| `rarity-courante`, `-rare`, `-brillante`, `-legendaire` | rice-100, ramune-300, shiso-300, yolk-300 | les mêmes | le pictogramme de la pastille, sur l'encre |
| `rarity-pill-edge` | transparent | neutral-700 | détache la pastille d'interface d'un fond sombre |
| `case-empty-bg`, `-art`, `-border` | neutral-0, neutral-100, neutral-550 | nori-800, neutral-900, neutral-600 | la case vide |
| `case-empty-text`, `-number`, `-silhouette` | neutral-700, neutral-650, neutral-300 | neutral-400, neutral-500, neutral-800 | ses textes, son numéro, sa silhouette |
| `count-bg`, `count-fg` | nori-900, yolk-300 | yolk-300, nori-900 | la pastille des doubles « ×3 » |
| `coachmark-bg`, `coachmark-fg` | nori-900, rice-100 | rice-100, nori-900 | la bulle d'explication |
| `hold-ring`, `hold-track` | nori-900, encre à 14 % | les mêmes | l'anneau de l'appui maintenu (scène jaune dans les deux thèmes) |

Les contrastes vérifiés :

| Couple | Clair | Sombre | Seuil |
| --- | --- | --- | --- |
| Texte de la case vide sur sa fenêtre | 6,2:1 | 7,1:1 | 4,5 |
| Texte de la case vide sur son fond | 7,1:1 | 7,8:1 | 4,5 |
| Numéro de la case vide (grand) | 4,7:1 | 5,3:1 | 3 |
| Pastille de rareté d'une case vide | 7,1:1 | 7,8:1 | 4,5 |
| Doubles « ×3 » | 12,5:1 | 12,5:1 | 4,5 |
| Bulle d'explication | 16,8:1 | 16,8:1 | 4,5 |
| Pastille de rareté (texte) | 16,8:1 | 16,8:1 | 4,5 |
| Série sur l'étiquette blanche | 7,1:1 | 7,1:1 | 4,5 |
| Pictogrammes rare, brillante, légendaire sur l'encre | 12,1 · 9,5 · 12,5:1 | les mêmes | 3 |
| Bord en tirets de la case vide | 3,7:1 | — | 3 |
| Anneau de l'appui sur la scène jaune | 9,6:1 | 9,6:1 | 3 |

La silhouette d'une case vide (1,4:1) est un décor : le numéro et la pastille portent l'information.

## Ce qui change dans le système (43 à 45)

### Les composants ajoutés

| Composant | Ce qu'il fait |
| --- | --- |
| `Vignette` | la vignette, cadre plateau : quatre contenus (Popy, photo détourée, image 16:9, réplique), quatre raretés, recto, verso, dos du tirage, tailles M et S, pas encore obtenue |
| `VignettePrint` | la carte imprimée : 69 × 94 mm, soit 63 × 88 mm et 3 mm de fond perdu, zone sûre à 5 mm ; repères de coupe pour l'aperçu |
| `VignetteBox` | une boîte : rangées E1, cases vides, doubles, « Nouvelle », couvercle d'une boîte complète, illustration facultative |
| `BoxShelf` | l'étagère de l'album : les boîtes en petit, deux par rangée |
| `CollectionSummary` | « 23 vignettes sur 42 », la barre, les boîtes complètes |
| `CollectionCard` | l'entrée de la Collection sur un profil |
| `RarityPill` | la pastille de rareté en taille d'interface |
| `CapsuleWrap` | les trois emballages et leurs états (repos, appui, ouverture) |
| `CapsuleCard` | « Une capsule t'attend », dans l'album |
| `CapsuleRow` | une ligne de « Tes capsules » |
| `CapsuleOdds` | les chances, en ligne ou en tableau |
| `Coachmark` | la bulle d'explication (la cloche, A1) |
| `ShareCollection` | les images à partager d'une vignette et d'une boîte complète |
| `CodeInput` | le champ d'un code |
| `Picto` | un pictogramme Phosphor que le jeu d'icônes de la refonte n'a pas (vignette, ticket, appui…) |

### Les composants modifiés

- **`TabBar`** : `collection` (l'onglet Collection à la place de Notifs) et `capsules` (le point). Sans `collection`, la barre de la 2.0.0, inchangée.
- **`NotificationRow`** : `kind="capsule"` et `origin`, la capsule en petit à la place de la médaille.
- **`Toast`** : `origin`, la capsule à la place de l'icône (« Une capsule t'attend »).

### Les écrans existants modifiés

`t01-25` (quatre états), `n04-25`, `r02-25`, `r05-25`, `u04-25`, `u05-25`. Dans `ecrans.json`, `remplace` donne l'écran de la refonte qu'ils modifient.

### Le composant web

Le cadre et la boîte existent aussi sans React, pour le back-office, le site, l'écran du stand et le PDF d'impression : `<bento-vignette>` et `<bento-boite>`, dans `code-source/2-5/web/`. Ils viennent du même noyau que les composants de l'app (`code-source/2-5/src/collection/core.js`), donc du même dessin.

- `web/exemple.html` : la vignette et la boîte à l'écran.
- `web/exemple-impression.pdf` : trois cartes de 69 × 94 mm, une par page, comme le PDF du back-office.
- Le `README.md` de `code-source/2-5` dit comment s'en servir et comment sortir le PDF avec Chrome.

## Ce qui change dans le système (46 à 48)

### Les composants ajoutés

| Composant | Ce qu'il fait |
| --- | --- |
| `QrTile` | un QR à montrer, sur sa tuile blanche, avec le temps qui reste écrit sous la barre (l'échange en vrai, l'écran du stand) |
| `TradeSummary` | un échange face à face : tu donnes, tu reçois ; « Donnée », « Reçue » une fois fait |
| `TradeRow` | une ligne de « Mes échanges » : les deux vignettes en petit, avec qui, ce qui s'échange, l'état |

### Les composants modifiés

- **`Vignette`** : `eventName` ou `eventLogo`, le badge du salon ; `side="code"`, le verso d'une carte à code (`code`, `qr`, `howto`).
- **`VignettePrint`** : `side="code"`, au gabarit mesuré de e05.
- **`BoxShelf`** : `columns` et `gap`, pour les six boîtes par rangée du site.
- **`NotificationRow`** : `kind="trade"`, la flèche double dans le médaillon.
- **`AskSheet`** : `icon`, un pictogramme à la place de la Popy, sur un écran qui montre des vignettes Popy (x08).

### Les tokens

**Aucun token nouveau** : les teintes du garde-manger et les tokens sémantiques existants suffisent, et ont déjà leur valeur sombre. Le QR reste noir sur blanc (#fff) dans les deux thèmes, exprès : un appareil photo lit mieux le contraste maximal.

### Le composant web

`<bento-vignette print side="code">` sort le verso de la carte à code, au même gabarit que l'app : `code-source/2-5/web/carte-a-code.html` et son PDF. `web/collection.css` contient maintenant le badge d'événement et le verso.

## Le paquet de composants 2.5

`design-system/components/bundle.js` est le paquet de la refonte, suivi du paquet 2.5.

- Dans le paquet de la refonte, seule l'image de Popy diable change (chantier 42).
- Le paquet 2.5 est construit depuis `code-source/2-5/`. Il reprend les exports de `window.MonBentoPop` et ajoute ou remplace les siens.

Pour reconstruire le paquet :

```
node build.mjs <bundle.js de la refonte> bundle.js
python3 patch-base.py bundle.js
node build-web.mjs web
```

`build.mjs` demande esbuild 0.24. Le code de la refonte (`code-source/` de la livraison 2.0) n'a pas bougé.

`bundle.css` est la feuille de la refonte, réparée le 7 décembre, suivie de `code-source/2-5/css/42-succes.css` et `43-collection.css`.

## Points ouverts

Aucun : les 24 points sont tranchés (« Les décisions du 7 décembre »). Tout est prêt pour planifier les chantiers dans l'ordre : 42, puis 43 à 45, puis 46 à 48.

## L'étape 1 : la planche d'arbitrage

Elle est dans `arbitrage/`, inchangée :

- les huit planches en PNG @2x ;
- les trois pistes de cadre en PDF vectoriel ;
- les sources du canevas ;
- sa visionneuse.

Le détail des options et de leurs conséquences est sur les planches et dans la roadmap (D11 à D19).
