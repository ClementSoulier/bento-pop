# Mon Bento Pop 2.5 · La collection de vignettes

**Étape 1 sur 4 : la planche d'arbitrage.** Livrée le 7 décembre 2026.

**État : en attente des choix de Clément (points A à E).** Aucun écran des chantiers 42 à 48 n'est encore dessiné. Une fois les choix faits, le chantier 42 (succès) part en premier, puis 43 à 45, puis 46 à 48, et ce dossier s'enrichit au même format que la refonte (`ecrans/`, `design-system/`, ce LISEZMOI).

À placer dans le dépôt sous `docs/design-2-5/`.

## Où la voir

- **Sur le canevas**, page « 2.5 · Arbitrage » : https://claude.ai/artifact/EmdqHyQbfZ1oTk1GL97ZNt#page-arbitrage-2-5. Les reflets de la brillante y sont animés.
- **Hors ligne** : ouvrir `arbitrage/visionneuse.html` dans un navigateur.

## Contenu du dossier

```
mon-bento-pop-design-2-5/
├── LISEZMOI-2-5.md               ce fichier
├── arbitrage/
│   ├── visionneuse.html          les huit planches, hors ligne (flèches gauche et droite pour naviguer)
│   ├── planches.json             index : titre, point, options, fichiers, lien vers le canevas
│   ├── png/                      les huit planches en @2x
│   ├── pdf/                      les trois pistes de cadre en PDF vectoriel, pour Rob (B1, B2, B3)
│   └── canevas/                  les sources telles que publiées sur le canevas (.dc.html et arbitrage-2-5.css)
└── design-system/
    └── components/bundle.css     la feuille des composants réparée (voir « Changements dans le système »)
```

Les PNG et PDF sont rendus hors du canevas. Le texte courant y est en Inter, qui remplace SF Pro hors d'Apple ; Fredoka, Fredoka SemiCondensed et Gasoek One sont les vraies polices. Le reflet de la brillante y est figé.

## Les cinq choix

L'option recommandée vient en premier. Le détail (vignettes, écrans, ce qu'on gagne, ce qu'on paie, écrans touchés) est sur les planches.

### A · Où vit la Collection (`arb-a-collection`)

1. **A1 · Un onglet Collection (recommandé).** Collection prend la place de Notifs dans la barre. Les notifications passent sous une cloche avec compteur dans l'en-tête de La table, comme sur Instagram.
   - On gagne : la barre garde toujours cinq entrées, donc plus de variante à quatre (la cloche disparaît simplement quand Notifs est coupé à distance). La capsule de la semaine a sa maison, avec un point quand une capsule attend. C'est l'onglet dont parle la roadmap.
   - On paie : les notifications sont à un geste de plus (les push y mènent toujours directement), et une habitude de la 2.0.0 change. Prévoir une bulle à la première ouverture.
   - Écrans touchés : `TabBar` (notifs devient collection, icône vignette Phosphor `sticker`), `t01-25`, `t02-25`, `t03-25` (la cloche), `n04-25`, `n05-25` (Quoi de neuf ? devient un écran poussé).
2. **A2 · Un segment dans le profil.** Le profil gagne deux segments, Bento et Collection ; la barre ne change pas. La navigation est inchangée et l'album des autres est au même endroit (utile pour l'échange). Mais ce n'est plus un onglet, le profil s'allonge et la capsule n'a pas de maison.
3. **A3 · Une entrée dans le profil et un raccourci dans La table.** C'est le plus léger à développer. Mais il y a deux portes et pas de maison, et rien ne rappelle la collection une fois la capsule ouverte.

### B · Le cadre de vignette (`arb-b1-plateau`, `arb-b2-autocollant`, `arb-b3-ticket`)

C'est la planche que Rob reprend. Chaque piste montre les quatre contenus (Popy, photo détourée, image 16:9, réplique), les quatre raretés, le verso, l'anatomie en millimètres et les notes d'impression en 63 × 88 mm.

1. **B1 · Plateau (recommandé).** Une petite case de bento : fond riz cerclé d'encre, fenêtre teintée à pois, étiquette blanche, pastille de rareté sur l'image. Elle suit la même grammaire que le bento du compte et se construit avec les pièces de `BentoTile`. Dans une boîte, deux contours se suivent, et c'est la moins « objet de collection » des trois.
2. **B2 · Autocollant.** Bord blanc, image pleine, numéro en drapeau, bandeau encre. C'est la vignette que tout le monde reconnaît et la plus simple à imprimer. Le bandeau mange un quart de l'image, et elle est proche de l'imaginaire de l'album de foot.
3. **B3 · Ticket.** Billet d'entrée, talon et numéro de série : « 37/200 » s'y lit naturellement. L'image est plus petite, les détails deviennent illisibles en petit, et les encoches demandent un masque en code.

### C · La rareté sans la couleur (`arb-c-rarete`)

Chaque option est montrée en couleur puis en niveaux de gris.

1. **C1 · Une pastille qui nomme, un cadre qui monte (recommandé).**

   | Rareté | Pastille | Cadre |
   | --- | --- | --- |
   | Courante | rond + mot | un contour |
   | Rare | losange + mot | double contour |
   | Brillante | étincelle + mot | trame pastel et reflet |
   | Légendaire | couronne + mot | plateau encre, filet or, sceau numéroté |

   Trois indices portent l'information (mot, forme, cadre) et le lecteur d'écran dit le même mot.
2. **C2 · Le cadre seul.** L'image reste libre. Mais il faut apprendre le code des cadres, et en petit le double contour ne se voit plus.
3. **C3 · Des étoiles.** Universel. Mais dans une app de goûts, une étoile se lit comme une note : la courante a l'air ratée.

Valable pour les trois options :

- **Brillante :** un reflet calculé (deux traits de lumière) sur n'importe quelle vignette, jamais un second dessin.
- **Légendaire :** son numéro d'exemplaire, partout (sceau au recto, « Exemplaire 37 sur 200 » au verso et au lecteur d'écran).

### D · La capsule (`arb-d-capsule`)

1. **D1 · La capsule à deux coques (recommandé).** Une capsule de distributeur japonais, sans le distributeur : ni machine, ni pièce, ni manivelle. Elle s'ouvre en cinq étapes : elle tombe, on appuie ou on tourne, pop, le dos (série et rareté), puis la vignette. Deux variantes disent d'où vient la capsule : la semaine (coque ramune, sceau étincelle) ou un succès (coque wasabi, sceau trophée).
2. **D2 · Le furoshiki.** Un tissu noué qui se déplie. Doux et sans connotation de jeu, mais l'objet ne correspond plus au mot « capsule » fixé par la roadmap, et l'animation est la plus délicate.
3. **D3 · L'onigiri 1-2-3.** Le geste culte du konbini, la vignette en garniture. Drôle, mais il faut trois glissements, ce n'est plus une capsule et la nourriture se mêle au bento.

Les chances (85 % courante, 12 % rare, 3 % brillante) restent à un geste de chaque capsule tirée au hasard. Rien ne s'achète.

### E · Les boîtes de 1 à 9 cases (`arb-e-boites`)

1. **E1 · Des rangées de vignettes entières (recommandé).** Le plateau à six colonnes du bento, avec des rangées centrées. Deux vignettes par rangée : taille M, nom visible (cases de 3 colonnes, 172 pt). Trois par rangée : taille S, image et pastille, le nom passe au lecteur d'écran et dans la fiche (cases de 2 colonnes, 113 pt).

   | Cases | Rangées |
   | --- | --- |
   | 1 | 1 |
   | 2 | 2 |
   | 3 | 3 |
   | 4 | 2 + 2 |
   | 5 | 3 + 2 |
   | 6 | 3 + 3 |
   | 7 | 2 + 3 + 2 |
   | 8 | 3 + 2 + 3 |
   | 9 | 3 + 3 + 3 |

   Sur iPhone SE (375 pt), une case de trois fait 104 pt, et la boîte de 9 (467 pt de haut) tient sans défiler entre la barre du haut et la barre d'onglets.
2. **E2 · Des compartiments variés.** La composition du bento, vignettes recadrées. C'est le plus « bento », mais les répliques et les 16:9 sont coupées.
3. **E3 · Une vedette et une rangée.** La dernière obtenue en grand, les autres dans une rangée qui défile. Mais on ne voit jamais la boîte entière.

## La règle « Une Popy par écran au plus »

La règle vise la Popy qui parle : l'illustration libre de l'attente, du vide, de la célébration. Une Popy dans un cadre est un objet, comme l'avatar ou la médaille de succès de la 2.0, et elle ne compte pas. La boîte des 9 Popys n'ajoute donc aucune Popy libre : pas d'état vide illustré, pas d'invite avec Popy.

Formulation proposée pour le README du système : **« Une Popy libre par écran au plus, aucune sur un écran qui montre des vignettes Popy. »**

## Le cadre de vignette en code

Tout est dans `arbitrage/canevas/arbitrage-2-5.css`. Après arbitrage, la piste retenue deviendra un composant du système (`Vignette`).

- **Une seule variable : `--u`, la taille d'un millimètre de la carte à l'écran.** 3 pt en taille M (189 × 264), 4 pt dans la fiche, 1,79 pt en taille S (boîte de trois par rangée). Toutes les mesures sont en millimètres de la carte imprimée (63 × 88 mm).
- **Classes**
  - Base : `.vg`.
  - Piste : `.vg--plateau`, `.vg--sticker` ou `.vg--ticket` (le ticket s'enveloppe dans `.vg-drop` : son ombre passe par un filtre, car le masque des encoches couperait une ombre normale).
  - Rareté : `.r-courante`, `.r-rare`, `.r-brillante`, `.r-legendaire`.
  - Teinte du garde-manger : `.t-yolk`, `.t-ume`, `.t-thon`, `.t-sakura`, `.t-shiso`, `.t-ramune`, `.t-wasabi`.
  - États : `.is-verso` (dos), `.vg--s` (petite taille), `.vg--empty` (pas encore obtenue : silhouette, numéro, rareté en gris), `.is-static` (reflet figé).
- **Contenus**
  - `.vg__popy` : PNG carré. Avec `.vg__popy--outline`, la Popy reçoit le contour blanc d'autocollant.
  - `.vg__bust` : photo détourée. Le contour blanc puis encre se calcule sur la transparence du PNG, par `drop-shadow` en chaîne, sans fichier en plus.
  - `.vg__screen` : image 16:9 posée comme un écran.
  - `.vg__quote` : réplique.
- **Brillante :** `.vg__glint`, deux traits de lumière en dégradé à arrêts francs. Ils traversent en 1,3 s, puis attendent 2,9 s (cycle de 4,2 s, `--ease-standard`). Dans l'app, le reflet suit l'inclinaison du téléphone (±15°). Avec Mouvement réduit, il se fige en diagonale et la trame pastel reste. Le reflet passe sous l'étiquette et la pastille : les textes restent lisibles.
- **Légendaire :** `.vg__stamp`, le numéro d'exemplaire en sceau rouge sur le coin de l'image.
- **Accessibilité :** chaque vignette porte `role="img"` et un nom complet, par exemple « Popy fille, Salon de printemps, 2 sur 3, légendaire, exemplaire 37 sur 200 » ou « Popy malade, Les Popys, 8 sur 9, courante, pas encore obtenue ».
- **Impression en 63 × 88 mm :** fond perdu de 3 mm. Pour B1, le contour extérieur tombe sur la coupe et se retire à l'impression ; pastille et textes restent à plus de 5 mm du bord. La trame de la brillante s'imprime telle quelle, avec un pelliculage holographique en option.
- **Contenus de démonstration :** les Popys sont les vraies (Popy diable est encore la découpe provisoire). Les photos et vignettes d'épisode sont des dégradés abstraits (prop `art` du système). Invités, épisodes, répliques et séries d'événement sont fictifs.

## Animation de la capsule (D1)

| Étape | Durée | Courbe | Haptique | Sans animation |
| --- | --- | --- | --- | --- |
| 1 · Elle tombe | 480 ms | `--ease-pop` | léger à l'atterrissage | apparaît en fondu, 120 ms |
| 2 · Appuie et tourne | 600 ms d'appui, tremblement 3 × 80 ms | `--ease-standard` | tic toutes les 150 ms | bouton « Ouvrir la capsule » |
| 3 · Pop | 240 ms | `--ease-exit` | impact moyen | supprimé |
| 4 · Le dos | 320 ms, puis pause de 500 ms | `--ease-standard` | | supprimé |
| 5 · La vignette | retournement 320 ms | `--ease-standard` | succès | fondu de 200 ms vers le recto |
| Confettis | 600 ms, brillante nouvelle seulement | | | jamais |

Un toucher pendant les étapes 3 à 5 saute à la fin. Sans animation, aucun rebond, aucun tremblement ni confetti, le reflet est figé ; le retour haptique de succès reste.

## Changements dans le système et le canevas

- **`design-system/components/bundle.css` réparé.** La mise à jour Gasoek One du 7 décembre au matin avait inséré la déclaration `@font-face` de Gasoek One au milieu de la première ligne, l'`@import` de Fredoka. Le navigateur rejetait alors toute la feuille (0 règle chargée au lieu de 428), et plus aucun composant du système n'avait de style. L'import est recollé sur sa ligne, la déclaration suit, et rien d'autre ne change. **Si le dépôt a été synchronisé depuis la mise à jour, remplacer son `bundle.css` par celui-ci.**
- **Le canevas a reçu cette version du système.** Les 75 écrans de la refonte s'affichent en Gasoek One, et le fichier Extenda 100 Yotta n'est plus sur le canevas.
- **Le canevas a maintenant deux pages :** « Refonte 2.0 » (les écrans existants, inchangés) et « 2.5 · Arbitrage ».

## Ce qui n'est pas arrivé avec le brief

- `ROADMAP-2-5-COLLECTION.md` : nécessaire avant le chantier 42.
- Les six captures iOS (La table, profil, Compose, article, podcast, sondage) : nécessaires avant le chantier 42.
- `popy-diable.png` : sans l'original, Popy diable garde sa découpe provisoire.
- `gasoek-one.ttf` : pas nécessaire, la police est déjà dans le système (woff2 et licence OFL).

## Points ouverts

Les cinq choix A à E ci-dessus, puis trois règles que la planche fait apparaître. Si la roadmap les fixe déjà, elle l'emporte : je ne l'ai pas encore.

1. **Une vignette pas encore obtenue montre-t-elle son nom ?**
   - **Recommandé :** sur la case, la silhouette, le numéro et la rareté ; le nom dans la fiche et au lecteur d'écran (comme demandé au §2).
   - Le nom partout, y compris sur la case.
   - Rien avant l'obtention : le lecteur d'écran dit alors « vignette 8 sur 9, pas encore obtenue ».
2. **Le numéro « 37/200 » suit-il l'exemplaire lors d'un échange ?**
   - **Recommandé :** oui, le numéro appartient à l'exemplaire.
   - Non, il est réattribué au nouveau propriétaire.
3. **Les capsules de succès ont-elles les mêmes chances que la capsule de la semaine ?**
   - **Recommandé :** oui (85 / 12 / 3), affichées de la même façon à côté de la capsule.
   - Une rare au moins, garantie.
