# Chantier 32 · Composer et publier, refaits

> Spécification écrite le 5 novembre 2026, à partir du dossier de la refonte
> versé dans [`docs/design-v2/`](./design-v2/LISEZMOI.md), l'export du 28
> octobre, et du code de `feat/ux-31-coque` (`014256a`, la PR #112). Le canevas
> en ligne ne s'ouvre pas depuis la session de développement : l'export fait
> foi, tant que Clément ne signale pas d'évolution du canevas. Lectures seules
> en production ; ce chantier n'y écrit rien et n'a besoin d'aucune migration.
>
> **Arbitrages rendus le 5 novembre 2026 par Clément**, en QCM, D1 à D4 (§15),
> chaque fois l'option recommandée : **la page web garde ses dégradés**, une
> passe web étant notée pour après la sortie ; **la question reste sur une case
> d'édition remplie** ; **le nouveau bento se pose sur les écrans du 32**, La
> table et les profils l'ayant au 33 ; **les feuilles du profil au 32**, le
> profil lui-même au 33. D5 à D18 sont prises par la spécification.
>
> **13 écrans entiers, 2 feuilles, 2 écrans au 33** (D4) : `c01` à `c10`, `u01`,
> `u05` et `u07` en entier ; de `u02` et `u03`, leur feuille, posée sur le profil
> d'aujourd'hui ; `u04` et `u06` sont ce profil, et viennent avec lui. Même
> sortie store unique que tous les chantiers, qui attend la refonte entière (D25
> du 29) : rien ne part vers les téléphones à la fusion.
>
> **Fait et recetté le 28 novembre 2026**, six lots, sur `feat/ux-32-composer`, PR #119 (§13) ; DoD 12
> sur 12 (§14). Une décision prise à l'implémentation, D19 : l'image partagée tient dans ses
> zones sûres.

---

## 1. Ce que le design demande

Lu dans `docs/design-v2/` : le guide (`design-system/README.md`), les composants
`Bento`, `BentoTile`, `Tag`, `Progress`, `ItemCard`, `ItemGrid`, `ProposeRow`,
`StatusPill`, `ShareCard`, leur dessin dans `code-source/src/index.jsx` et
`bundle.css`, les 17 écrans et leurs arbres (`ecrans/ecrans.json`).

- **Le composer** (`c01`, `c06`, `c07`, `c08`, `c09`, `u05`) sort du jaune : le
  fond `bg-app`, la `TopBar` large, « Mon bento » ou le titre de l'édition en
  `title-1`, le pseudo au-dessus dès qu'il existe ; `Progress`, six segments et
  « 1 / 6 » ; les puces des bentos et des éditions ; le plateau ; le bouton
  principal, plein. Plus de logo, de Bungee ni d'Extenda. Le bouton dit
  « Commence par ton film », « Compléter (5 restants) », « Publier mon bento »,
  avec « Me le rappeler demain » en lien dessous, ou « Voir mon bento public ».
- **Le plateau** (`Bento`) : six cases, une grande, deux moyennes, trois petites,
  sans rotation ni rivets, le seul objet de l'écran à contour encre et ombre
  franche.
- **Une case remplie** (`BentoTile`) : avec image, le voile `media-scrim` et un
  texte blanc ; sans image, la couleur de sa catégorie (`cat-film`…), son
  initiale géante et des pois en `cat-…-deep` ; la puce `Tag` en haut à gauche,
  « FILM », « SÉRIE », « ARTISTE », « SON », « CRÉA », « LIEU », encre et texte
  de la couleur ; le titre en Fredoka SemiCondensed, le sous-titre, le crédit
  photo ; en attente, le sablier en haut à droite. Elle s'annonce en entier :
  « Lieu : Le Pont Neuf, en attente de validation ».
- **Une case vide** : les pointillés, le « + » et la catégorie, déjà faits au 31 ;
  la case à remplir maintenant (`next`), contour plein et `accent-soft` ; sur une
  édition, un point de couleur, « FILM », et la question.
- **Chercher une case** (`c02`, `c03`, `c04`, `c10`) : une feuille `full` sur le
  composer, sa poignée ; la puce, « Case », le titre en `title-2`, « Vider » et la
  croix ; `SearchField` actif ; « Au menu » ou « 1 résultat » ; la grille de trois
  colonnes, affiches 2/3, titre sur deux lignes et sous-titre ; `ProposeRow` en
  pointillés, « Ajouter « Doctor » », « Proposer au catalogue (validé par
  l'équipe) » ; sans résultat, Popy « surpris » de 64 et « Aucun résultat trouvé ».
- **Les demandes** (`c05`, `u02`, `u03`) : `AskSheet`, Popy et sa question, à la
  place des boîtes d'aujourd'hui. `c05` garde le toast au-dessus de la feuille ;
  `u02` a ses confettis et Popy « bisou ».
- **Le pseudo** (`u01`) : un parcours sur fond clair, `TopBar` retour, « Dernière
  étape », « Choisis ton pseudo. », `TextField` préfixé « @ », l'adresse et « 0 /
  20 », « Suggestions populaires » en puces, Popy « intello » de 104 penchée qui se
  dandine, « Publier mon bento » et « J'ai déjà un compte ».
- **En ligne** (`u05`) : `StatusPill` « En ligne » et « tes modifications sont
  visibles tout de suite », à la place de `Progress`.
- **L'image partagée** (`u07`, `ShareCard`) : 1080 × 1920, le jaune et ses pois, le
  logo et Popy, « Mon bento pop culture », le pseudo en Extenda, le plateau,
  l'icône d'app, l'adresse et « Compose le tien sur Mon Bento Pop », dans les zones
  sûres des stories, 120 en haut et 300 en bas.
- **Les célébrations** : la publication et le bento complet, `Confetti` de 600 ms et
  un retour de succès, une fois par événement.

## 2. Ce que le code dit

Relevé le 5 novembre 2026 sur `014256a`, en lecture seule. Les nombres de la
production, relevés le même jour, en lecture seule, sur « My Bento Pop » : 58
bentos dont 30 publiés, 302 cases remplies dont 49 sans image, 304 items validés
dont 58 sans image, 0 édition, 9 types d'items dont 5 actifs.

- **Le composer** (`app/(tabs)/compose.tsx`, 1 004 lignes) : `YellowBg`, le logo,
  le pseudo en Bungee, le titre en Extenda, `ProgressBar`, `BentoSelector` dans le
  même fichier, `BentoGrid` à une échelle calculée, `StampButton`, le lien du
  rappel. Sa mise en page tient dans `compose-layout.ts` (328 lignes), un budget
  vertical au point près, et sa logique n'a rien à voir avec le dessin : les
  éditions relues, le bento relu à chaque retour, les cibles de notification, la
  marque « publier à la validation », le rappel d'un bento prêt, `composeCta`, testé.
- **La case** (`Tile.tsx`, 533 lignes, avec `tile-text.ts`, 400, et `tile-title.ts`,
  331) : une teinte tirée de l'item (`paletteKeyForItem`), Extenda, un tampon en
  Bungee, un contour, une ombre et une rotation. `BentoGrid` sert le composer, le fil,
  la page d'un compte et l'image partagée.
- **Les éditions** : de 2 à 6 cases, dans les dispositions dessinées par Rob
  (`BOX_LAYOUTS`, `boxPlacements`), que l'app, le web et l'aperçu de lien partagent.
  Une case d'édition porte sa clé, sa question, son tampon, écrit librement au
  back-office, et son type (`type_id`), que l'app ne lit pas. Remplie, elle montre sa
  question dans son étiquette (`filledCaseLabel`, proposition A du 17 septembre).
- **Les types** : film, série, personne, chanson, lieu, actifs ; jeu vidéo, livre,
  plat, activité, inactifs, 0 item, 0 case. « Personne » sert deux cases du bento
  principal, Artiste et Créateur de contenu.
- **La recherche** (`app/search-modal.tsx`, 866 lignes) : une route, modale native sur
  iOS, écran de la pile sur Android, que le composer, les notifications et les liens
  profonds ouvrent. Toute la logique y reste juste : suggestions, recherche différée,
  choix en un toucher, annulation, proposition, vidage, perte d'un pourquoi, qui
  passe par `Alert.alert`. Le rendu : `ItemTile`, `search/layout.ts`, Bungee.
- **Les demandes** : trois `Alert.alert` dans `push-runtime.ts` (`offerPushAfterProposal`,
  `offerEditorialConsent`, `offerReadyReminder`), et une route en feuille native,
  `account/keep-offer`, ouverte par `offerKeepAccount`. L'accord des éditions attend
  que « Garde ton bento » soit fermée.
- **Le pseudo** (`app/onboarding/pseudo.tsx`, 348 lignes) : `YellowBg`, `PageTitle`,
  `StampButton`. La disponibilité se vérifie en différé, et dit « Libre », « Pris »,
  « Réservé »… dans le champ. Une erreur de publication passe par `Alert.alert`.
- **La publication** : `publishFirstBento` sans profil, `publishBento` avec, puis la
  page publique ; « Bento publié ! Partage-le 🍱 » en toast. Aucune célébration.
- **Le partage** : `ShareImage.tsx` (221 lignes) et `share-layout.ts`, rendus hors de
  l'écran par `u/[pseudo].tsx` (1 535 lignes), capturés par `shareBentoImage`.
- **Le socle** : `Sheet`, `AskSheet`, `Dialog`, `Confetti`, `TextField`, `SearchField`,
  `Chip`, `TopBar`, `Button`, `Toast` sont prêts depuis le 30, l'hôte des toasts et la
  barre depuis le 31 ; `Bento` et `BentoTile` n'ont que leur état vide. `Sheet` attend
  sa puce (`eyebrowLeading`). Restent à faire : `Tag`, `Progress`, `ItemCard`,
  `ItemGrid`, `ProposeRow`, `StatusPill`, `ShareCard`.

## 3. Le périmètre (D3, D4)

- **Le nouveau bento se pose sur les écrans du 32** : le composer, le pseudo n'en
  montrant pas, et l'image partagée. La table et la page d'un compte gardent
  `BentoGrid` et `Tile` jusqu'au 33, et restent prouvées inchangées au pixel. Le même
  bento a donc deux dessins en développement ; rien ne part vers les téléphones avant
  la sortie unique.
- **Le profil vient au 33** : `u04` et `u06` sont « Mon profil » (`r01`), son en-tête,
  son bento, son bouton « Préparation… ». Le 32 pose sur le profil d'aujourd'hui les
  feuilles de `u02` et `u03` et les confettis, comme le 31 a posé le bandeau de `m01`
  sur l'ancien composer.
- **`m01` est entière** avec ce chantier : son bandeau du 31, sur le composer du 32.
- **La page web ne bouge pas** (D1) : ni `PublicBentoTile`, ni l'aperçu de lien, ni
  `PALETTES`, que la landing lit toujours. Seules les 49 cases sans image sur 302
  montrent un dégradé, et toute la page web garde son dessin d'aujourd'hui.

## 4. Le bento (D2, D5, D6, D7)

- **`Tag`**, `Progress`, puis `BentoTile` et `Bento` complétés dans `src/design/bento/`,
  aux mesures de `bundle.css`, leurs règles pures et testées dans `bento-rules.ts`, une
  page `bento` au catalogue plus fournie.
- **Deux densités au 32**, `compose` et `share`, celles de ses écrans. `feed` et `mini`
  viennent au 33 avec les leurs, ce qui précise la D3 du 31.
- **Une case prend la catégorie de sa case** (D5), et non plus une teinte de son item :
  par sa clé pour le bento principal, par son type pour une édition (film, série,
  chanson, lieu ; « personne » donne Artiste, ou Créateur de contenu si son tampon est
  « CRÉA »). `loadEditionCases` lit ce type, qui existe en base : aucune migration. La
  puce écrit toujours le tampon de la case, que le back-office écrit.
- **Les types sans couleur** (D5) : jeu vidéo, livre, plat, activité sont inactifs. Si
  l'un entre un jour dans une case, elle prend un repli neutre, `bg-sunken` et le texte
  de l'écran, et sa puce dit ce qu'elle est : rien ne casse, mais la couleur est à
  dessiner par Rob avant d'ouvrir le type. Le septième pot du garde-manger, `yolk`, est
  celui des boutons.
- **Une case d'édition remplie garde sa question** (D2) : la puce grandit et la porte,
  en capitales, deux lignes au plus, sa taille mesurée comme aujourd'hui (`fitLabel`,
  avec la police de la puce). C'est le seul écart voulu au dessin du `Tag`, la maquette
  n'ayant dessiné aucune case d'édition remplie. L'icône de catégorie reste une option
  de `Tag` : aucune case du 32 ne la pose.
- **De 2 à 6 cases** (D6) : les dispositions de Rob, sur le plateau du design. Rangée
  d'une case `xl`, de deux `l`, de trois `s` ; le plateau garde sa hauteur, partagée
  selon `BOX_LAYOUTS`. À six, ce sont les proportions du dossier.
- **Rien ne se chevauche** (D7) : sur `c07` et `u07`, le « HOW TO » d'un titre de trois
  lignes passe sous la puce « SON ». Sur une petite case, le titre perd d'abord une
  ligne, puis le sous-titre s'efface ; le crédit reste, la licence le demande.
- **Une case qui arrive** tombe dans le plateau, un rebond de 320 ms, un fondu quand le
  système réduit les animations.
- **Les lecteurs d'écran** : « Film : Inception, 2010 », « Lieu : Le Pont Neuf, en attente
  de validation », « Ajouter : Film » ; sur une édition, la question avant le titre.

## 5. Le composer (D8, D13)

- **La logique ne bouge pas** : `composeCta` et ses états, les éditions, la marque de
  publication, le rappel, les cibles de notification, l'accord éditorial. Le fichier
  se partage : l'écran garde sa logique, le dessin passe aux composants, le sélecteur à
  part.
- **L'en-tête** : `Screen`, `TopBar` large, le pseudo en sur-titre s'il existe, le nom du
  bento en `title-1`, qui va à la ligne plutôt que de rétrécir. `Progress` tant que le
  bento n'est pas en ligne ; `StatusPill` « En ligne » et sa phrase ensuite ; `StatusPill`
  en attente, « Bientôt en ligne » et `validationHint`, quand la base publiera à la
  validation, en suivant `u05`, la maquette n'ayant pas dessiné cet état.
- **Les puces** : `Chip`, comme les maquettes, le bento courant choisi, les éditions à
  composer en `add` ; la bande défile, et garde la puce active à l'écran. L'édition
  annoncée par une notification pulse et vient à l'écran, comme aujourd'hui.
- **Le plateau tient sans défiler tant qu'il peut** (D8) : à l'iPhone 17 Pro, les
  mesures de la maquette, 370 de large ; il garde sa largeur et rend de la hauteur à ce
  qui l'entoure, jusqu'à 85 %, sur un écran court, avec les puces, le lien du rappel ou le
  bandeau ; au-delà, et au-delà de 130 % de texte, l'écran défile. Le budget au point de
  `compose-layout.ts` sort avec l'ancien écran, le fichier entier : `StampButton` garde sa
  constante, les tests de l'ancienne case leurs échelles.
- **Le bouton** : `Button` plein, `Button tertiary` pour le rappel, comme `c07`. Le rappel
  tapé dans une notification le fait toujours pulser.
- **Le premier chargement** : le plateau, ses cases en `Skeleton`, et rien qui affirme un
  bento vide.
- **Le bento complet** (D13) : quand un choix ou une proposition remplit la dernière case,
  `Confetti` et un retour de succès, une fois. Ni à la lecture du bento, ni à une
  annulation, ni au remplacement d'une case d'un bento déjà complet.

## 6. La recherche (D9, D11)

- **La route reste** (D9) : la logique, les liens profonds et le retour au composer, qui
  relit le bento, ne changent pas. Elle passe en `transparentModal` et rend le `Sheet` du
  design en hauteur `full`, sans `Modal` de plus : le même dessin aux deux plateformes, 72
  du haut à l'iPhone 17 Pro, comme la maquette. La poignée la ferme, comme la croix et le
  retour d'Android. Le lot 3 éprouve d'abord le clavier et le retour au Pixel ; si le
  clavier ne tient pas, on y revient.
- **L'en-tête** : la puce de la case, « Case », ou « Case · Film » sur une édition, le
  titre, sa question entière sur une édition ; « Vider » si la case est remplie ; la croix.
- **La grille** : `ItemGrid`, trois colonnes, 16 sur 10 d'écart ; `ItemCard`, l'affiche 2/3
  ou sa couleur et son initiale, le titre sur deux lignes, le sous-titre. La retaille des
  images, `itemImageUrl`, est gardée. Les pendants d'aujourd'hui restent : le squelette
  d'une rangée, « Tape pour chercher », l'erreur réseau, en ligne.
- **Proposer** : `ProposeRow`, aux mêmes conditions qu'aujourd'hui ; sans résultat, Popy
  « surpris » de 64 et « Aucun résultat trouvé », au-dessus.
- **Remplacer ou vider une case expliquée** (D11) : `Dialog`, Popy « gene », « Son pourquoi
  sera effacé. », le gabarit de confirmation du guide, à la place de `Alert.alert`.

## 7. Les demandes et les célébrations (D10, D12, D13)

- **Une seule file, `useAsk`** (D10), comme les toasts : `ask({ mood, title, message,
  primary, secondary, confetti })` rend ce qu'on a répondu, et un hôte monté à la racine
  rend l'`AskSheet`. Une demande à la fois, dans l'ordre. Rien ne bloque l'app.
- **Elle remplace** les trois `Alert.alert` (la proposition, le rappel, l'accord des
  éditions) et la route `account/keep-offer`, retirée. Les textes ne changent pas. La
  question du rappel n'a pas de maquette, le dossier ne dessinant que son toast (`c08`) :
  elle suit le gabarit « Demande » du guide. La boîte du système vient toujours après
  « Oui », inchangée.
- **L'ordre ne change pas** : « Garde ton bento » d'abord, l'accord des éditions quand on la
  quitte. « Garder mon compte » ouvre toujours `account/keep`.
- **Le toast de `c05`** se voit au-dessus de la feuille (D12) : l'hôte des demandes monte
  son hôte de toasts, comme la recherche, et le pose à 8 de la feuille. La maquette le pose
  plus haut, à la main.
- **La publication** (D13) : « Bento publié. Partage-le ! », sans émoji ; `Confetti` et un
  retour de succès, une fois ; sur `u02`, ils tombent sur la feuille, Popy « bisou » ; sans
  feuille, sur la page publique. Ni au retour sur la page, ni à un bento déjà en ligne.

## 8. Le pseudo (D12)

- **`u01`** : `Screen`, `TopBar` retour, le sur-titre, le titre en `title-1`, la phrase en
  `body-l`, `TextField` préfixé, l'adresse à gauche, le compteur à droite, les suggestions
  en `Chip`, Popy « intello » de 104, `Button` et « J'ai déjà un compte ». La place de Popy
  reste réservée : quand le texte grossit, la page défile au lieu de la poser sur les puces.
- **La vérification** (D12) : sous le champ, à la place de l'adresse. En cours, « On
  vérifie… » ; libre, « Libre », en `text-success` et avec une icône, ce que `TextField`
  apprend (`success`) ; pris, en erreur, avec une suggestion : « Ce pseudo est déjà pris.
  Essaie @bento_culture. », la phrase du guide. « Réservé », « Non autorisé », « Trop
  court », « Trop long », « Invalide » suivent, le bouton restant éteint.
- **L'échec de la publication** passe en toast d'erreur, le pseudo restant saisi.

## 9. L'image partagée (D14)

- **`ShareCard`** remplace `ShareImage`, à la lettre de `bundle.css` : 1080 × 1920, le jaune à
  pois, les zones sûres, le plateau `share`. Elle reste rendue hors de l'écran et capturée
  par `shareBentoImage`, ses images chargées d'abord.
- **Le ruban d'une édition** : l'autocollant dit le titre de l'édition à la place de « Mon
  bento pop culture », comme aujourd'hui, sa taille mesurée. **Une édition de 2 à 5 cases** a
  sa disposition. **L'adresse** est celle du bento partagé (`publicBentoLabel`).
- **Le pseudo** tient sur une ligne, en rétrécissant : la maquette autorise la coupure, mais
  un pseudo de 20 caractères ne doit ni repousser le plateau ni se couper. Extenda reste une
  question de licence, tâche 12 ter.
- **Figée à la police par défaut** (D14) : l'image sort la même pour tout le monde, comme
  aujourd'hui. `Text` apprend à ignorer la taille du système (`fixed`), qui ne sert qu'ici.

## 10. Ce que le 32 ne fait pas

- **La table, Trouver et les profils** (33), `u04` et `u06` compris, et `feed` et `mini`.
- **`Tile`, `BentoGrid`, `EmptyTile`, `BentoBoxSkeleton`** : ils restent pour le 33, qui les
  retire. `PALETTES` reste pour la landing.
- **La page web et l'aperçu de lien** (D1) : une passe web après la sortie (§16).
- **Le compte et ses parcours** (34), `account/keep` compris.
- **Le bandeau hors connexion** : au 33, avec `t07`.
- **Le thème sombre** (D3 de la refonte).

## 11. Tests

- Les règles de toute l'app restent vertes : `accessibilite.test.ts`, `font-scaling.test.ts`,
  `contrast.test.ts`.
- **Nouveaux** : la catégorie d'une case, par clé et par type, tampon « CRÉA » et types sans
  couleur compris (D5) ; les hauteurs d'un plateau de 2 à 6 cases, la même hauteur totale
  (D6) ; ce qu'une case garde selon sa place, sans chevauchement (D7) ; les annonces d'une
  case ; la hauteur du plateau du composer (D8) ; quand une célébration part (D13) ; la file
  des demandes, une à la fois et dans l'ordre (D10) ; les textes de la vérification du
  pseudo (D12).
- **Gardés** : `compose-cta`, `publish-on-validation`, `ready-reminder`, `exact-title`, les
  tests de `Tile`, qui reste. **Retirés** avec leur code : `compose-layout.test.ts`, ce qui ne
  sert plus de `search/layout.test.ts`, et `share-layout.test.ts`.

## 12. Recette

Au simulateur iPhone 17 Pro, au simulateur iPhone SE et à l'émulateur Pixel 8, sur la pile
locale, avec une édition de six cases et une de trois posées localement.

- **Les 13 écrans contre leur PNG**, à 100 % à l'iPhone 17 Pro, dont la maquette a le cadre, en
  tolérant la police du système (D14 du 30) et les écarts écrits ici ; à 130 et au-delà de
  200 %, jusqu'à l'iPhone SE, rien de coupé. **`u02`, `u03`** : la feuille contre sa maquette.
  **`m01`** : entière, sur le nouveau composer.
- **Le parcours de bout en bout**, un compte neuf : six cases, une proposition (`c05`, `c06`),
  le rappel (`c08`), le pseudo, la publication, `u02`, `u03`, le composer en ligne (`u05`) ;
  un compte qui publie un second bento ; une édition composée puis publiée.
- **Le partage** : l'image capturée pour de bon, contre `u07` ; un pseudo de 20 caractères ; une
  édition de trois cases ; ses zones sûres mesurées.
- **Les états** : case en attente, validée, refusée ; bento marqué, « Bientôt en ligne » ; hors
  connexion ; erreur réseau dans la recherche ; une écriture qui échoue et son toast.
- **Les célébrations** comptées : une seule par événement, aucune à une relance, à une annulation
  ni à un remplacement ; le mouvement réduit, sans confettis, mesuré.
- **Les lecteurs d'écran** : les arbres relus aux deux plateformes, dans l'ordre de lecture.
- **Les autres écrans**, La table, Trouver, Notifs, le profil, les réglages, les crédits, la page
  d'un compte, contre une copie du 31 : identiques au pixel, hors le bruit déjà connu.
- **La CI rejouée en local**.
- **La part du 29** : l'image partagée dans une vraie story, Instagram et TikTok, ses zones sûres ;
  le retour de succès ressenti ; une notification de validation ouvrant la bonne case ; la voix.

## 13. Les lots

1. **Le bento plein** : `Tag`, `Progress`, `BentoTile`, `Bento` en `compose` et `share`, la catégorie
   d'une case, la page au catalogue. Aucun écran ne change.
2. **Le composer** : `c01`, `c06`, `c07`, `c08`, `c09`, `u05` et `m01`, les puces, `StatusPill`, la
   hauteur du plateau, le bento complet.
3. **La recherche** : `c02`, `c03`, `c04`, `c10`, la route en feuille, `ItemGrid`, `ProposeRow`, le
   `Dialog` d'un pourquoi.
4. **Les demandes et le pseudo** : `useAsk`, `c05`, le rappel, `u02`, `u03`, `u01`, la célébration de la
   publication ; `account/keep-offer` retiré.
5. **L'image partagée** : `ShareCard`, `u07` ; `ShareImage` retiré.
6. **La recette** du §12, la roadmap et la part du 29.

Comme au 31, un compte rendu à la fin de chaque lot, et le feu vert de Clément avant le suivant.

### 13.1 Lot 1 · fait le 5 novembre 2026

- **`Tag`, `Progress`, `BentoTile`, `Bento`** dans `src/design/bento/`, aux mesures de
  `bundle.css`, en densités `compose` et `share`. Leurs règles sont pures et testées
  (`bento-rules.ts`) : les rangées de 2 à 6 cases, ce qu'une case garde, la taille d'un titre,
  la question dans sa puce. Aucun écran de production ne les emploie encore, hors `p03`.
- **Contre les maquettes**, à l'iPhone 17 Pro : les plateaux de `c06` et `c09` tombent sur leur
  maquette sans décalage, 1,8 et 2,7 % de pixels francs, tous sur des bords, la phase des pointillés
  et l'anticrénelage du texte. Les titres tombent à 0,4 point au plus de la maquette aux trois
  appareils, après un petit recalage mesuré au pixel (`tileTitleNudge`) : une ligne aussi haute
  que la police ne pose pas le texte au même endroit sur iOS, sur Android et dans le navigateur
  qui a rendu la maquette, jusqu'à 2,67 points d'écart dans une grande case. Le texte des puces
  se pose à un demi-point près. Les images de la page du catalogue sont des Popys, le temps du
  lot : les cases à image se relisent sur de vraies affiches au lot 2.
- **Un mot ne se coupe pas au milieu** (D7) : relevés le 5 novembre, les 304 items validés de la
  production mesurés dans la police des cases. « Productions », « HugoDécrypte », « Montpellier »
  et « Megalovania » dépassent d'une petite case à l'iPhone 17 Pro, « Dark_Hifus » et « Angoulême »
  aussi à l'iPhone SE, « Madoka★Magica » d'une moyenne. Le titre rétrécit juste assez, sans jamais
  atteindre le plancher de 11 sur ces titres (`tile-metrics.ts`, relu dans les fichiers de police
  par un test). Coupés à leurs lignes : 4 films sur 56 en grande case, 4 items sur 145 en petite,
  titres nettoyés de leurs parenthèses comme à l'écran (`cleanTitle`).
- **Rien ne se chevauche** (D7) : un titre de trois lignes sous la puce, comme sur `c07` et `u07`,
  passe à deux lignes, puis le sous-titre s'efface ; le crédit reste. Relu à 135 % et au-delà de
  200 % à l'iPhone SE, à 1,3 et 2,0 au Pixel 8, accents et idéogrammes compris.
- **La question sur une case d'édition remplie** (D2) : la puce la porte, deux lignes au plus, sans
  passer sous le sablier. **Un écart à la marge** : sur une petite case en attente à l'iPhone SE, la
  place manque et elle se coupe, « TON / FILM D… » ; le lecteur d'écran la lit entière, et elle
  revient à la validation.
- **De 2 à 6 cases** (D6) : le plateau garde sa hauteur, à l'iPhone SE compris. La dernière rangée
  d'une édition de 4 ou 5 cases, basse et large, que le dossier ne dessine pas, prend le « + » et le
  libellé d'une petite case et resserre ses écarts (`emptyTileContent`).
- **La catégorie d'une case** (D5) : `loadEditionCases` lit son type (`item_types(key)`), sans
  migration. Prouvé en lecture : la pile locale le rend à un visiteur ; en production, `anon` lit
  `item_types`, la règle est publique et une seule clé y mène. Le repli neutre d'un type sans couleur
  se voit au catalogue.
- **La chute d'une case**, filmée au Pixel à 30 images par seconde : de 424 à 457 pixels, puis posée
  à 452, en huit images ; le mouvement réduit, 452 tout du long et un fondu.
- **Les lecteurs d'écran** : « Ajouter : Film », « Lieu : Le Pont Neuf, en attente de validation »,
  « Le son de ton été : How To Train Your Dragon, John Powell », « Cases remplies : 1 sur 6 », relus
  aux deux plateformes, à l'arbre seulement.
- **Aucun écran ne change** : `p03` et le plateau d'illustration, les seuls à employer ces composants,
  comparés à une copie de la PR du 31 (`014256a`), une série de chaque côté : 0 pixel à l'iPhone SE,
  5 pixels faibles au Pixel 8, sur la barre de geste, et 0 pour le plateau seul aux trois appareils.
- **Pas éprouvé à ce lot** : une vraie affiche dans une case, le toucher d'une case, la capture de
  l'image partagée (lots 2 et 5) ; `p03` à l'iPhone 17 Pro, dont le compte de test a un profil, que
  seul le plateau y couvre.
- **La CI rejouée en local** sur l'arbre du lot 1, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 192, landing 202, back-office 251), builds 3 sur 3, e2e 65 sur 65.

### 13.2 Lot 2 · fait le 5 novembre 2026

- **Le composer refait** (`app/(tabs)/compose.tsx`), sa logique intacte (D16) : le grand titre et son
  pseudo, `StatusPill` ou `Progress`, les puces du design (`components/compose/BentoSelector.tsx`), le
  `Bento` du lot 1 avec ses vraies images (`lib/compose-slots.ts`), `Button`, le rappel en lien.
  `compose-layout.ts` et `ProgressBar` sortent. Le fichier n'emploie plus ni Bungee, ni `YellowBg`, ni
  `StampButton`.
- **Contre les maquettes**, à l'iPhone 17 Pro, sur la pile locale garnie de leurs items : `c01`, `c06`,
  `c07`, `c08`, `c09` et `u05` tombent sur leur PNG, en parcours réel, d'une installation neuve sans
  compte, puis avec le compte de test. Les écarts qui restent sont des données : les vraies photos à la
  place des dégradés dessinés, le tampon STAR de l'édition de la pile, le badge des notifications.
- **`m01`** : le bandeau tombe sur le sien. **Un écart voulu** (D8) : la maquette laisse « Voir mon
  bento public » sous la barre d'onglets ; ici le plateau rétrécit pour le garder visible, et le
  sous-titre des petites cases s'efface à cette hauteur.
- **La hauteur du plateau, mesurée** (D8) : au 17 Pro et au Pixel 8, tout tient, bandeau compris. À
  l'iPhone SE, le bento complet et son rappel tiennent. **Une limite assumée** : avec les puces d'une
  édition, le plateau à son plancher de 85 %, le bouton finit de 31 à 39 points sous la barre, 113 avec
  le bandeau, et l'écran défile. Sans puces, il tient à 11 points près, déduit de la mesure. La
  production n'a aucune édition : aucune puce à la sortie.
- **Le bento complet** (D13), filmé à 30 images par seconde au 17 Pro : la case qui le complète fait
  tomber les confettis, 16 346 pixels de pluie sur la bande du titre, une case vidée puis remplie à
  nouveau aussi. Un remplacement et son annulation, 355 images : aucune. Une relance à froid : aucune.
  Le mouvement réduit au Pixel 8, échelles d'animation à zéro : aucune sur 309 images, la même case
  remplie. Fêté aux trois appareils en parcours réel.
- **De vraies éditions** au 17 Pro, créées et remplies pour de bon, six, deux et trois cases : la
  question reste sur la case remplie (D2), une affiche et un dégradé compris, le crédit à sa place, et
  la puce de l'édition courante revient d'elle-même à l'écran. Le bouton à deux lignes s'équilibre
  comme sur `c09`, « Commence par le film / que tu reverrais ce soir » (`balancedLabel`), aux trois
  appareils.
- **Les états** : « Bientôt en ligne » en vrai, sur un bento marqué dont un lieu attend, aux trois
  appareils, et la base le publie seule à la validation ; un bento déjà en ligne reste « En ligne »,
  sablier sur la case. Hors connexion au Pixel 8, le bandeau pousse l'écran et le rend au retour. Le
  squelette se relit au catalogue, aux trois appareils : la vraie lecture, en local, va trop vite pour
  être capturée.
- **Les grands textes** : à 135 % et au-delà de 200 % à l'iPhone SE, à 1,3 et 2,0 au Pixel 8, rien ne se
  coupe ni ne se chevauche, le plateau garde sa hauteur et l'écran défile.
- **Les lecteurs d'écran**, à l'arbre, aux deux plateformes et dans l'ordre : « @theo.pixel », « Mon
  bento », « Bientôt en ligne : ton bento sortira à la validation de « Le Pont Neuf » », « Éditer
  l'édition Le grand inventaire », « Composer l'édition Le retour du jeudi », « Le son de ton été : How
  To Train Your Dragon, John Powell », « Cases remplies : 2 sur 6 ».
- **Aucun autre écran ne change**, contre une copie de la PR du 31 (`014256a`), une série de chaque
  côté : `p03`, 0 pixel à l'iPhone SE et au Pixel 8 ; le plateau d'illustration, 0 pixel au 17 Pro et au
  SE, au plus 4 niveaux sur 255 au Pixel 8, invisibles ; les boutons du catalogue, 0 pixel hors le rond
  de chargement, qui tourne ; l'écran de maintenance, 0 pixel hors Popy, qui flotte. Seul change, dès
  130 % de texte ou sur un long libellé, l'interligne d'un grand bouton, 20 pour 17, celui du dossier.
  Les autres écrans se comparent au lot 6.
- **Deux faux défauts du banc**, à ne pas chercher de nouveau : l'erreur rouge « Can't perform a React
  state update » du Pixel 8 vient de `useLinking` d'expo-router, relevée au 31, sans rapport avec le
  composer ; un fond gris sur la rangée d'état au Pixel 8 est le surlignage de focus d'Android, quand la
  dernière saisie vient du clavier (`adb shell input text`), parti au premier toucher.
- **Pas éprouvé à ce lot** : la recherche reste l'ancienne jusqu'au lot 3, et la question des
  notifications passe par `Alert.alert` jusqu'au lot 4 ; le retour haptique, à ressentir, part du 29.
- **La CI rejouée en local** sur l'arbre du lot 2, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 182, landing 202, back-office 251), builds 3 sur 3, e2e 65 sur 65. Dix tests de moins au
  mobile qu'au lot 1 : ceux de `compose-layout`, retirés avec lui, moins ceux des nouvelles règles.

### 13.3 Lot 3 · fait le 26 novembre 2026

- **La recherche refaite** (`app/search-modal.tsx`), sa logique intacte (D16) : la route passe en
  `transparentModal`, sans animation ni geste du système, et rend le `Sheet` du design en hauteur `full`
  sur le composer, qu'on voit sous le voile (D9). `Sheet` apprend `inScreen` : posé dans sa route, sans
  `Modal` de plus, aux marges du téléphone, le clavier compris, et le retour d'Android passe par lui ;
  `onHidden` laisse la route partir une fois la feuille sortie. La croix, le voile, la poignée tirée et le
  retour d'Android la font redescendre ; une traction de 30 points la laisse en place.
- **Les composants** dans `src/design/bento/` : `ItemCard`, `ItemGrid`, `ItemGridSkeleton` et `ProposeRow`,
  aux mesures de `bundle.css`, leurs règles pures et testées (`item-grid-rules.ts`), au catalogue. Le titre
  d'un item prend `footnote` en 600, le plus proche du 14 sur 18 du dossier (D17 du 30), à la hauteur de
  ligne de la maquette.
- **Contre les maquettes**, à l'iPhone 17 Pro, sur la pile locale : `c02`, `c03`, `c04` et `c10` tombent sur
  leur PNG à un demi-point près, mesurés au pixel : le haut de la feuille à 72, la puce de 101 à 123, le
  champ de 165 à 210,5, le libellé à 231, les rangées d'affiches à 259, 488 et 717, la grille jusqu'à 840 ;
  sur `c04`, Popy de 235 à 298,5, « Aucun résultat trouvé » à 96 du bord, la ligne « Ajouter » à 315. Les
  écarts qui restent sont des données et la police du système : de vraies affiches, « Vider » sur une case
  remplie (le titre de `c10` passe alors sur deux lignes), la ligne « Ajouter » haute de 66,7 points contre
  65,5.
- **Remplacer ou vider une case expliquée** (D11) : `Dialog`, Popy « gene », « Remplacer « Hans Zimmer » ? »,
  « Son pourquoi sera effacé. », « Remplacer » en `danger`, « Annuler » ; le retour d'avertissement à son
  ouverture. Éprouvé sur un pourquoi posé en base locale : « Annuler » garde la feuille, « Remplacer » pose
  la case et efface le pourquoi en base. Le lecteur d'écran ne lit plus que la question.
- **Les parcours**, en vrai sur la pile locale : choisir, et « Annuler » du toast qui rend l'item d'avant ;
  vider, et son annulation ; proposer un lieu absent, qui part en attente, sablier sur la case ; choisir
  sans compte, au brouillon de l'appareil, d'une installation neuve à l'iPhone SE et au Pixel 8 ; la
  recherche ouverte par un lien profond, le chemin des notifications. Le toast, filmé : de 1,5 à 6 secondes
  après le choix, à la racine, au-dessus de la barre.
- **La feuille ne change pas en descendant** : choisir, proposer ou vider modifie la case puis ferme la
  feuille ; elle se redessinait pendant sa sortie, « Vider » apparu et ses propositions rechargées. Ce
  qu'elle montre se fige à la fermeture, filmé à mi-course au SE ; le clavier se range avec elle. La route
  part une seule fois : un retour d'Android pendant la sortie ne fait plus rien, là où il aurait retiré la
  route avant que la feuille ne la fasse reculer une seconde fois (deux retours rapides au Pixel 8 laissent
  le composer) ; et si la sortie n'aboutissait pas, la route part d'elle-même au bout d'une seconde, plutôt
  que de rester, transparente, sur le composer.
- **Le clavier**, mesuré : à l'iPhone 17 Pro, la grille à 259, le clavier à 539,7, une rangée entière et le
  haut de la suivante ; à l'iPhone SE, la grille à 217, le clavier à 408 : les affiches et la première
  ligne de leur titre tiennent, **l'année passe sous le clavier, de 8,5 points**, et se lit en défilant ou
  clavier baissé. Une limite de la feuille du design, gardée par un test, comme l'était la rangée du
  chantier 3. Au Pixel 8, le clavier réduit la feuille sans double décalage ; le premier retour le baisse,
  le second ferme.
- **Un défaut trouvé et corrigé, aux grands textes** : au-delà de 200 % à l'iPhone SE et à 2,0 au Pixel 8,
  « Interstell / ar », « Inceptio / n » et « Deadpo / ol » se coupaient au milieu dans leur colonne de 105.
  Le titre d'un item rapetisse désormais juste assez pour que son plus long mot tienne, mesuré dans une
  copie invisible, comme `Display` (D24 du 30). À 135 %, rien ne se coupe ; à 100 %, rien ne bouge, les
  bords remesurés.
- **Les états** : le squelette d'une rangée au catalogue, la vraie lecture allant trop vite en local ;
  « Erreur réseau », son icône et sa phrase, sans proposition d'ajout, l'API locale coupée.
- **Les lecteurs d'écran** : VoiceOver ne voit que la feuille, le composer dessous hors de portée ; « Case
  Artiste » en en-tête sur le bento principal, « Case film » puis la question sur une édition, « Choisir
  Inception, 2010 », « Proposer Tour Eiffel au catalogue ». TalkBack, à la tabulation, reste dans la feuille.
- **Les retours haptiques** passent à ceux du design (D18) : `selectionFeedback` au toucher d'un item,
  `successFeedback` à la case enregistrée, comme avant, `errorFeedback` à l'échec ; `slotFilledFeedback`
  sort avec son dernier emploi.
- **Retirés** (D17) : `ItemTile`, `SuggestionSkeleton`, les mesures de l'ancienne grille et leurs tests ;
  `search/layout.ts` ne garde que la loupe de « Trouver », refaite au 33, et le texte d'exemple du champ.
  La recherche n'emploie plus ni Bungee, ni Extenda, ni `SHADOWS`.
- **Pas éprouvé à ce lot** : la recherche ouverte par une vraie notification (le lien profond seulement),
  le retour haptique ressenti (part du 29), les autres écrans au pixel (lot 6). Avec un clavier physique
  branché à Android, quand un item a le focus du clavier, il faut deux retours pour fermer : relevé, laissé.
- **La CI rejouée en local** sur l'arbre du lot 3, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 181, landing 202, back-office 251), builds 3 sur 3, e2e 65 sur 65. Un test de moins au mobile
  qu'au lot 2 : les sept de l'ancienne grille, retirés avec elle, moins les six des nouvelles règles.

### 13.4 Lot 4 · fait le 28 novembre 2026

- **La file des demandes** (D10) : `src/state/ask.ts` et ses règles pures, testées (`ask-rules.ts`), un
  hôte, `AskHost`, monté une fois à la racine. `ask()` part de `lib` sans écran sous la main et rend la
  réponse une fois la feuille sortie de l'écran ; une demande à la fois, dans l'ordre d'arrivée, et pas deux
  fois la même en même temps (l'accord des éditions, levé par le composer et par le sélecteur). La feuille
  fermée sans choisir, par le voile, la poignée ou le retour d'Android, ne répond pas : l'accord des
  éditions et le rappel reviendront au moment suivant, et « Plus tard » ne retenait déjà rien.
- **Elle remplace** les trois `Alert.alert` de `push-runtime.ts` (la proposition, l'accord des éditions, le
  rappel) et la route `account/keep-offer`, retirée : « Garde ton bento » est une demande, Popy « bisou ».
  Les textes ne changent pas ; des insécables tiennent « 18 h » et les « ? » sur leur ligne. La boîte du
  système vient toujours après « Oui », éprouvée au SE : l'accord des éditions enregistré en base pour
  l'appareil.
- **`c05`** : le toast de la proposition se pose à 8,5 points de la feuille (D12), mesuré au SE à la couleur
  de son fond, le demi-point venant de son coin arrondi ; même chose au Pixel 8. Les toasts suivent ce que
  l'hôte montre : une demande à l'écran les prend dans sa fenêtre.
- **Un défaut trouvé et corrigé** : la demande de notifications, levée juste après une proposition, se
  présentait pendant qu'iOS fermait encore la recherche. iOS la refusait (« Attempt to present … which is
  already presenting RNSScreen »), la recherche restait posée, transparente, sur le composer, et l'app ne
  répondait plus aux touchers. Une demande attend désormais 400 ms après le départ de la recherche
  (`ASK_SETTLE_MS`).
- **`u01`, le pseudo** (`app/onboarding/pseudo.tsx`), sa logique intacte (D16) : le gabarit « Parcours »,
  `TextField` préfixé « @ », la vérification à la place de l'adresse (D12) : « On vérifie… », « Libre » en
  succès avec son icône, ce que `TextField` apprend (`success`), et chaque refus en erreur avec de quoi s'en
  sortir (`pseudo-status.ts`, testé), le compteur à droite sur la même ligne ; les suggestions en `Chip` ;
  Popy « intello » de 104, penchée, qui se dandine ; « Publier mon bento » et « J'ai déjà un compte ». Au 17
  Pro, à 1 ou 2 points de la maquette, le champ étant actif sur elle et au repos ici ; au SE, aux mêmes
  écarts ; au-delà de 200 % au SE, la page défile au-dessus du bouton, rien ne se coupe. L'échec de la
  publication passe en toast d'erreur, le pseudo restant saisi.
- **Un défaut du socle corrigé** : `TopBar` sans titre posait un en-tête vide, que VoiceOver et TalkBack
  annonçaient à côté du retour.
- **`u02` et `u03`**, sur le profil d'aujourd'hui (D4) : après une première publication, « Garde ton bento »
  monte sur la page publique avec ses confettis et Popy « bisou », filmée au SE ; « Plus tard », puis
  l'accord des éditions. Au Pixel 8, « Garder mon compte » ouvre l'écran du même nom, et l'accord suit en
  revenant (D11).
- **La célébration de la publication** (D13) : une fois, avec son retour de succès. Par le pseudo, sur la
  feuille ; quand elle ne se propose pas, et depuis le composer, sur la page publique, filmée au 17 Pro :
  environ 0,6 s de confettis pendant que la page arrive. Le toast perd son émoji : « Bento publié.
  Partage-le ! ». Rien au retour sur la page, rien pour un bento déjà en ligne.
- **Le rappel**, au gabarit « Demande » du guide (la maquette n'en dessine que le toast) : en quittant le
  composer pour un autre onglet, bento prêt ; fermée par le voile, elle laisse le lien « Me le rappeler
  demain ».
- **Les lecteurs d'écran** : une demande à l'écran est seule dans l'arbre de VoiceOver ; le retour d'Android
  la ferme sans répondre.
- **Pas éprouvé à ce lot** : les confettis comptés image par image (le film de la publication saccade, la
  pluie se voit sans se compter), le mouvement réduit pour la publication (celui du bento complet est mesuré
  au lot 2, même composant), « J'ai déjà un compte » depuis le pseudo, la voix de VoiceOver et de TalkBack
  (part du 29).
- **La CI rejouée en local** sur l'arbre du lot 4, sans cache, après fusion de `main` (le blog et la
  newsletter de la landing) : verte, lint et typage 8 sur 8, tests (mobile 1 189, landing 231, back-office
  277), builds 3 sur 3, e2e 65 sur 65 au second passage. Le premier a dépassé les 5 minutes que l'e2e laisse
  au build de la landing, la machine chargée par le banc de recette (charge moyenne de 12) ; la même suite
  passe sur GitHub pour `main`.

### 13.5 Lot 5 · fait le 28 novembre 2026

- **`ShareCard`** (`src/design/bento/ShareCard.tsx`) remplace `ShareImage`, retiré avec `share-layout.ts` et
  son test : 1 080 × 1 920, le jaune `yolk-500` et ses pois `yolk-300` tous les 40, le logo de 76 et Popy
  « content » de 120 penchée de 8, l'autocollant, le pseudo en Extenda de 104, le plateau `share` de 960,
  l'icône d'app de 104, l'adresse et « Compose le tien sur Mon Bento Pop ». Ses mesures et ce qui tient dans
  les zones sûres sont des règles pures, testées (`share-card-rules.ts`). La page d'un compte la rend hors de
  l'écran, cachée aux lecteurs d'écran, et la capture comme avant (`shareBentoImage`) ; ses cases viennent du
  bento publié (`sharedSlots`), de 2 à 6, couleur lue sur le tampon d'une case d'édition.
- **Les zones sûres d'abord** (D19) : le dossier laisse son pied descendre à 1 705, 85 sous la limite des 300 du
  bas. Les rangées du plateau rendent 3 % de leur hauteur (`shareHeightScale`, 0,97), sa largeur, ses marges et
  tout le reste à la lettre : mesuré sur les captures, tout le contenu tient entre 123 et 1 619, aux deux
  plateformes, pour six, trois cases et un pseudo de 20 caractères.
- **À la lettre ailleurs**, mesuré contre `u07` sur la capture du 17 Pro ramenée à 1 080 : logo de 143 à 217
  (144 sur la maquette), Popy de 124 à 236 (123), le pseudo de 345 à 438 (343 à 439), le haut du plateau à 474
  (473), le fond à (242, 169, 42) pour (242, 168, 42), une fois le profil Display P3 du JPEG appliqué.
  L'autocollant suit le PNG, 30 de haut et non les 64 du CSS (D19 du 30).
- **L'autocollant** dit le titre de l'édition, « La semaine du film qui pique », et rapetisse au besoin pour
  tenir sur une ligne (`shareStickerType`, mesuré par la table de Fredoka). **Le pseudo** tient sur une
  ligne : « @mika.lit.vingtcaract » passe de 104 à la taille qui tient dans 960 (`shareHandleType`, Extenda
  mesuré sans crénage), son interligne gardé : le plateau ne bouge pas d'un pixel. **L'adresse** est celle
  du bento partagé, son nom compris (« bento-pop.com/u/theo.pixel/rec-trois ») ; Fredoka en minuscules
  n'ayant pas de table, une copie invisible la mesure et elle rapetisse si elle déborde.
- **Figée à la police par défaut** (D14) : `Text` apprend `fixed`, et `FixedFontScale` fige tout ce que la
  carte contient, cases comprises (`useFontScale`, que lisent aussi `BentoTile` et `Tag`). Au Pixel 8, la
  capture à 200 % est identique au pixel à celle de 100 % ; au SE à la plus grande taille d'iOS, seules les
  photos diffèrent de la capture du 17 Pro, rééchantillonnées depuis une capture @2x.
- **Un défaut du lot 1 trouvé et corrigé** : l'interligne des titres en `share` (0,93 em) passe sous les
  capitales accentuées de la police des cases (0,94 em) ; iOS coupait tout le circonflexe, « LA QUETE ». Le
  titre d'une case réserve désormais la place de ses accents, comme Extenda au chantier 11, sans rien
  déplacer : les lettres restent de 1 337 à 1 377 sur la capture.
- **Au catalogue** : la carte entière au quart, avec le contenu de la maquette, puis une édition de trois cases
  et un pseudo de 20 caractères. Le titre « How To Train Your Dragon » y perd sa troisième ligne au lieu de
  passer sous la puce, comme le veut D7.
- **Pas éprouvé à ce lot** : l'image dans une vraie story Instagram ou TikTok (part du 29), et le partage depuis
  le web, qui reste un lien.
- **La CI rejouée en local** : lint, typage, tests (mobile 1 196) et builds, 22 tâches sur 22 ; e2e vert.

### 13.6 Lot 6 · fait le 28 novembre 2026

- **Les autres écrans au pixel** (§12), contre `main` (`6d5fce1`, le 31 fusionné), copiée hors du
  dépôt et servie par le même Metro, sur les mêmes builds, aux trois appareils, deux séries de
  chaque côté : La table, Trouver, Notifs, le profil, les réglages, les crédits, la page d'un compte
  et celle d'une édition sont identiques. Restent les écarts que la base a aussi d'une série à
  l'autre (« il y a 27 min » ; le composer au Pixel, ses photos), et 1 482 pixels faibles, aucun
  franc, dans les photos de deux affiches de la page de l'édition : leur décodage, que partage
  l'image partagée qui les demande plus grandes. Seul le composer change, comme voulu.
- **Le parcours de bout en bout, un compte neuf** au 17 Pro, l'app réinstallée : l'accueil en trois
  écrans, `c01`, la recherche (`c02`), six cases par « Au menu », une proposition (`c05`, puis la
  demande de notifications et la boîte du système), la case en attente (`c06`), le bento complet qui
  célèbre une fois, « Publier dès la validation », le pseudo (`u01`, « Libre », « 7 / 20 »), « Bientôt
  en ligne » et son toast posé au-dessus de « Garde ton bento » (`u02`, sans confettis : rien n'est
  encore en ligne) ; la proposition validée en base, le bento publié par la base, ses notifications
  (item validé, bento publié, deux succès), le composer « En ligne » (`u05`), la case validée sans
  sablier. Puis une seconde proposition refusée : la case se vide, « Compléter (1 restant) », la
  notification du refus. Puis un second bento, une édition de trois cases : l'accord des éditions
  (`u03`) au toucher de sa puce, trois cases, la publication qui célèbre une fois pendant que la page
  arrive, « Bento publié. Partage-le ! ». Enfin le rappel (`c08`), en quittant pour le profil une
  édition de six cases prête et jamais publiée.
- **Le mouvement réduit**, au 17 Pro : ni confettis au bento complet ni à la publication d'une
  édition de deux cases, comptés image par image ; le seul avertissement est celui de Reanimated,
  propre au développement.
- **Les états d'erreur** au Pixel 8, l'API locale coupée (`kong` arrêté) : une case choisie qui ne
  s'écrit pas garde son item d'avant, « La case n'a pas pu être enregistrée. Réessaie. » ; la recherche
  tombe en « Erreur réseau ». En mode avion, l'ancien bandeau « Pas de connexion » (le nouveau vient au
  33, §10) pousse l'écran et le rend au retour du réseau, mesuré (le titre de 294 à 227).
- **Une notification de validation** simulée au 17 Pro (`simctl push`), app en arrière-plan, le
  composer resté sur une édition : le toucher ouvre « Mon bento », celui de la case, la case validée à
  sa place.
- **Les lecteurs d'écran**, relus à l'arbre tout au long du parcours au 17 Pro (composer, recherche,
  demandes, pseudo, notifications) et au Pixel 8 (composer) : l'ordre suit l'écran, chaque case dit sa
  catégorie ou sa question puis son item, une case vide « Ajouter : » et ce qu'elle attend, une
  demande est seule à l'écran. L'image partagée, hors de l'écran, est cachée aux lecteurs.
- **La part du 29**, versée à `UX-29-RECETTE-DE-SORTIE.md` : 32-a (l'image partagée dans une vraie
  story) en passe E ; les retours haptiques du 32 en 3-a ; la notification de validation sur le
  composer refait en 17-a ; le composer, la recherche, les demandes et le pseudo à la voix en 11-a.
- **Hors du 32, relevé en passant** : deux éditions de recette du chantier 13 n'ont qu'une case et
  aucune, en dessous des 2 à 6 que dessine le plateau (D6) ; leur puce s'ouvre sur un plateau vide. Le
  back-office n'en crée pas de telles.
- **La CI rejouée en local** sur l'arbre du lot 6 : verte (cf. point 12).

## 14. Definition of Done

| # | Point | État |
| --- | --- | --- |
| 1 | `c01` à `c10`, `u01`, `u05`, `u07` identiques à leur PNG au simulateur et à l'émulateur, tenus à 130 et 200 % jusqu'à l'iPhone SE | ✅ lot 2 : `c01`, `c06`, `c07`, `c08`, `c09`, `u05` ; lot 3 : `c02`, `c03`, `c04`, `c10` ; lot 4 : `c05`, `u01` ; lot 5 : `u07`, aux zones sûres près (D19), figée à toute taille |
| 2 | Les feuilles de `u02` et `u03` identiques aux leurs, sur le profil d'aujourd'hui ; `m01` entière | ✅ lot 2 : `m01`, avec l'écart voulu de D8 ; lot 4 : les feuilles de `u02` et `u03` sur la page publique d'aujourd'hui |
| 3 | Chaque case prend la couleur et la puce de sa catégorie, par clé ou par type ; de 2 à 6 cases ; la question sur une case d'édition remplie | ✅ lot 1 au catalogue, lot 2 sur de vrais écrans et de vraies éditions |
| 4 | Rien ne se chevauche dans une case ; le crédit photo toujours là | ✅ lot 1 au catalogue, lot 2 sur de vraies affiches, grands textes compris |
| 5 | Le parcours de bout en bout, compte neuf, second bento et édition, inchangé dans sa logique | ✅ lot 2 : de l'installation neuve au bento complet, éditions créées et remplies ; lot 3 : choisir, remplacer une case expliquée, vider, annuler, proposer ; lot 4 : un compte neuf publié par le pseudo, une édition publiée depuis le composer |
| 6 | Les quatre demandes en `AskSheet`, une à la fois, dans l'ordre ; plus aucun `Alert.alert` dans les écrans du 32 | ✅ lot 4 : la proposition, le rappel, « Garde ton bento » et l'accord des éditions, dans l'ordre ; `Alert.alert` sorti du composer, de la recherche et du pseudo |
| 7 | Une célébration par événement, aucune de trop ; le mouvement réduit respecté | ✅ lot 2 : le bento complet, filmé ; lot 4 : la publication, sur la feuille ou sur la page, une fois |
| 8 | L'image partagée capturée pour de bon, ses zones sûres mesurées, une édition et un long pseudo compris | ✅ lot 5 : capturée au 17 Pro, au SE et au Pixel 8, six cases, une édition de trois et un pseudo de 20 caractères, le contenu entre 123 et 1 619 |
| 9 | Les lecteurs d'écran en français, les cases annoncées en entier | ✅ lot 2 : le composer, à l'arbre, aux deux plateformes ; lot 3 : la recherche ; lot 4 : les demandes, seules dans l'arbre, et le pseudo, l'en-tête vide de `TopBar` retiré ; lot 6 : le parcours entier, aux deux plateformes ; la voix à 11-a du 29 |
| 10 | Les autres écrans inchangés au pixel | ✅ lot 2 : `p03`, le plateau, les boutons, la maintenance ; lot 6 : La table, Trouver, Notifs, le profil, les réglages, les crédits, la page d'un compte et d'une édition, contre `main`, aux trois appareils |
| 11 | Bungee, Extenda hors de l'image, `YellowBg` et `StampButton` sortis des fichiers du 32 ; `ProgressBar`, `ItemTile`, `ShareImage`, `account/keep-offer` retirés | ✅ lot 2 : le composer sorti, `ProgressBar` et `compose-layout.ts` retirés ; lot 3 : la recherche sortie, `ItemTile` et `SuggestionSkeleton` retirés ; lot 4 : le pseudo sorti, `account/keep-offer` retiré ; lot 5 : `ShareImage` et `share-layout.ts` retirés, Bungee hors de l'image ; lot 6 : relu, ces noms ne restent dans les fichiers du 32 qu'en commentaire, Extenda servant l'image |
| 12 | Les tests de règles verts, la CI rejouée en local, verte | ✅ verte à chaque lot, et sur l'arbre du lot 6 |

## 15. Décisions

| # | Décision | Pourquoi |
| --- | --- | --- |
| **D1** | **La page web garde ses dégradés** ; une passe web après la sortie | Rendue par Clément en QCM, l'option recommandée. 49 cases remplies sur 302 (16 %) montrent un dégradé, et toute la page web garde son dessin. Changée au 32, elle serait en ligne dès la fusion, avant l'app |
| **D2** | **La question reste sur une case d'édition remplie**, portée par la puce | Rendue par Clément en QCM, l'option recommandée. C'est la proposition A du 17 septembre : sans elle, les deux cases de « Le duel du samedi » disent FILM et FILM. La maquette n'a dessiné aucune case d'édition remplie. 0 édition en production |
| **D3** | **Le nouveau bento se pose sur les écrans du 32** ; La table et les profils l'ont au 33 | Rendue par Clément en QCM, l'option recommandée. Partout dès le 32, deux écrans et 404 lignes de mise en page seraient à reprendre deux fois, et ces écrans ne se prouveraient plus inchangés |
| **D4** | **Les feuilles de `u02` et `u03` au 32 ; `u04` et `u06` au 33**, avec le profil | Rendue par Clément en QCM, l'option recommandée. `u/[pseudo].tsx`, 1 535 lignes, sert aussi les profils des autres. Le 31 a fait de même avec `m01` |
| **D5** | Une case prend la catégorie de sa case, par clé ou par type ; la puce écrit son tampon ; repli neutre pour un type sans couleur | Aucune migration : le type existe en base. « Personne » sert deux cases, d'où le tampon « CRÉA ». Les quatre types inactifs n'ont aucun item : la couleur est à dessiner par Rob avant de les ouvrir, ce que la roadmap laissait à trancher |
| **D6** | Les éditions de 2 à 5 cases gardent les dispositions de Rob, sur le plateau du design, à la même hauteur | Le dossier ne dessine que six cases. Validées le 16 septembre, elles se lisent aussi sur le web et dans l'aperçu de lien |
| **D7** | Dans une case, rien ne se chevauche : le titre perd une ligne, le sous-titre s'efface, le crédit reste ; et un mot ne se coupe pas au milieu : le titre rétrécit juste assez, jusqu'au plancher de 11 | Sur `c07` et `u07`, le titre passe sous la puce. Le crédit est une obligation de licence. La maquette permet la coupure d'un mot ; le chantier 11 l'a retirée de l'app, « ARDÈCH / E », et les 304 items validés tiennent au-dessus du plancher |
| **D8** | Le plateau du composer rend de la hauteur jusqu'à 85 %, puis l'écran défile | Aujourd'hui, tout tient sans défiler tant qu'on peut. Mesuré au lot 2 à l'iPhone SE : le bento complet et son rappel tiennent ; les puces d'une édition laissent le bouton de 31 à 39 points sous la barre, 113 avec le bandeau, et l'écran défile. Aucune édition en production, donc aucune puce à la sortie |
| **D9** | La recherche reste une route, en `transparentModal`, et rend le `Sheet` du design | Le même dessin aux deux plateformes, sans toucher aux liens profonds ni au retour au composer, qui relit le bento. À éprouver d'abord au clavier du Pixel |
| **D10** | Une seule file de demandes, `useAsk`, à la place des `Alert.alert` et de `account/keep-offer` | Le guide met une `AskSheet` avant chaque autorisation. Les demandes partent de `lib`, sans écran sous la main, et peuvent arriver ensemble, comme aujourd'hui |
| **D11** | Remplacer ou vider une case expliquée passe par `Dialog` | Le gabarit « Confirmation » du guide ; aucune maquette ne le montre, le texte ne change pas |
| **D12** | Le toast de `c05` se pose à 8 de la feuille ; le pseudo dit son état sous le champ, avec une icône et la phrase du guide | La maquette pose ce toast à la main, à 139 de la feuille. L'état du pseudo n'a pas de maquette ; le guide écrit sa phrase, et interdit qu'une information tienne à la couleur seule |
| **D13** | Une célébration au choix qui remplit la dernière case et à la publication, jamais à une lecture, une annulation ou un remplacement ; le toast perd son émoji | Le guide : une seule fois par événement, jamais d'émoji dans l'interface |
| **D14** | `ShareCard` à la lettre du dossier, figée à la police par défaut ; le pseudo sur une ligne, le ruban au titre de l'édition | L'image sort la même pour tout le monde, comme aujourd'hui. La maquette ne dessine que le bento principal et un pseudo court |
| **D15** | `feed` et `mini` viennent au 33 | Ce qui précise la D3 du 31 : aucun écran du 32 ne les emploie |
| **D16** | La logique du composer et de la recherche ne bouge pas ; seul leur dessin change | « Aucune fonctionnalité ne change » (le dossier). `composeCta` et ses voisins sont testés, et le fruit de recettes |
| **D17** | Bungee, Extenda hors de l'image, `YellowBg` et `StampButton` sortent des fichiers du 32 ; `ProgressBar`, `ItemTile`, `SuggestionSkeleton`, `ShareImage`, `share-layout.ts`, `compose-layout.ts` et `account/keep-offer` sont retirés ; `search/layout.ts` perd ce qui ne sert plus ; `Tile`, `BentoGrid`, `EmptyTile`, `TilePulse` et `BentoBoxSkeleton` restent pour le 33 | La D13 du 30 : une primitive part avec son dernier emploi |
| **D18** | Les retours haptiques du composer et de la recherche passent à `haptics.ts` du design | La D11 du 30 : les écrans les adoptent avec leur chantier |
| **D19** | L'image partagée tient dans ses zones sûres : les rangées du plateau rendent 3 % de leur hauteur, la largeur et tout le reste restent ceux du dossier | Le dossier pose le contenu entre 120 et 1 620 (README de `ShareCard`) mais laisse son pied descendre à 1 705, sous les boutons d'Instagram et de TikTok. Rétrécir le plateau l'aurait décalé des marges du logo et du pseudo ; raccourcir ses rangées ne se voit pas. Arbitré à l'implémentation, le 28 novembre 2026 |

## 16. Suivis

- **Une passe web après la sortie** (D1) : la page d'un bento, son aperçu de lien et leurs
  couleurs, à décider une fois l'app en service.
- **Les couleurs des types du 15** (D5) : à dessiner par Rob avant d'ouvrir jeu vidéo, livre, plat
  ou activité dans une édition.
- **La licence d'Extenda** pour une app mobile : Clément (tâche 12 ter). L'image partagée l'emploie.
- **Le jaune d'avant** (`#fbbf24`) reste sur les écrans pas encore refaits, jusqu'au 34.
