# Mon Bento Pop 2.5 · Roadmap de la collection

> **Proposition du 7 décembre 2026.** **Arbitrages rendus le même jour par
> Clément**, en QCM, D1 à D10 (§10) : les éléments à collectionner
> s'appellent des **vignettes** ; capsules au hasard, chances affichées ; une
> par semaine active et une par badge ; échange entre abonnés mutuels et en
> vrai ; **quatre raretés**, la légendaire réservée aux événements ; séries
> d'événement limitées et numérotées ; album public ; les cinq séries du
> lancement ; quatre badges de plus ; premier stand sans machine à capsules.
>
> Demande : « gamifier » l'expérience pour la 2.5 ; que chacun connaisse la
> liste de ce qu'il y a à collectionner ; des éléments spéciaux gagnés sur les
> événements physiques, qui existent en double pour pouvoir s'échanger ; le
> tout dans l'esprit Bento et pop culture. Contrainte : **Rob a très peu de
> disponibilité**, la roadmap est construite pour presque se passer de lui.
>
> Les numéros 42 à 49 prolongent ceux de [la roadmap UX](./MON-BENTO-POP-UX-ROADMAP.md).
> Même légende : S = moins d'une journée · M = 1 à 3 jours · L = plus de 3
> jours ou arbitrage produit nécessaire.

---

## 1. Le principe en une phrase

**Des vignettes à collectionner dans des boîtes bento, gagnées dans l'app, par
l'émission et sur les événements, et qui s'échangent entre fans.** Les
badges du chantier 27 restent ce qu'ils sont, des accomplissements uniques,
et se branchent sur la collection.

Ce qu'on écarte, et pourquoi :

- **Enrichir les badges seuls** ne répond pas à la demande : un badge est
  unique, on l'a ou pas. Pas de double, donc rien à échanger.
- **Un vrai jeu de cartes à combats** (TCG) serait un jeu entier à concevoir,
  à équilibrer et à illustrer : des centaines de dessins, que Rob n'a pas le
  temps de faire, et un usage loin du cœur de l'app.
- **L'entre-deux retenu** : l'album de vignettes. On complète, on a des
  doubles, on échange, sans règles de jeu à apprendre.

## 2. Ce que voit l'utilisateur

- **L'album** : un onglet « Collection », rempli de **vignettes** (D1). Chaque **série**
  est une boîte bento de 6 à 9 cases, une vignette par case. L'app sait déjà
  dessiner des bentos à cases.
- **Toute la liste est visible** : une case vide montre la silhouette de la
  vignette, son nom, et comment l'obtenir (« Code de l'épisode 142 »,
  « Exclusive Japan Expo 2027 »). Chaque boîte affiche sa progression, « 7/9 ».
- **Une boîte complète** se referme avec son couvercle ; la première débloque
  le badge Collectionneur (D9). Si Rob a le temps, elle révèle une grande illustration
  découpée sur les cases (optionnel, cf. §5).
- **Les doubles** s'empilent sur leur case (« ×3 ») et se proposent à l'échange.
- **Sur la page d'un compte**, dans l'app et sur bento-pop.com, l'album se
  montre comme les succès : on voit où en sont les autres.

## 3. Comment on obtient des vignettes

| Source | Comment | Hasard | Chantier |
| --- | --- | --- | --- |
| **La capsule de la semaine** | une capsule par semaine où le compte a fait un geste qui compte : publier ou retoucher son bento, commenter, proposer un item. Posée par la base au geste, comme les succès : aucune tâche planifiée | oui, chances affichées (D2), jamais de légendaire | 44 |
| **Les éditions** | publier le bento de l'édition du moment donne la vignette de l'édition | non | 44 |
| **Les badges** | chaque badge débloqué donne une capsule | oui | 44 |
| **Le code de l'épisode** | un code dit à l'antenne, valable 7 jours, une fois par compte : ramène vers les vidéos et les podcasts | non | 45 |
| **La carte imprimée** | sur un salon, une carte physique avec un code unique (à usage unique), donnée à la main sur le stand, sans machine à capsules au premier événement (D10) : la carte en vrai et sa jumelle dans l'app | selon le tirage | 45, 46 |
| **Le QR du stand** | un écran sur le stand affiche un QR qui change toutes les 30 secondes : pour tous ceux qui passent, inutile en photo sur les réseaux | non | 46 |
| **L'échange** | un contre un, entre fans | non | 47 |

L'écoute des podcasts n'est pas comptée : la position d'écoute vit sur le
téléphone (chantier 37), la base ne peut pas la vérifier.

## 4. Ce qu'on collectionne, sans dessiner

Tout est à Bento Pop : **aucune affiche de film ou de série**, ce ne sont
pas nos droits (même règle que le catalogue). Les séries du lancement se
composent avec ce qui existe déjà :

| Série | Vignettes | D'où viennent les images | Dessin de Rob |
| --- | --- | --- | --- |
| **Les Popys** | 9 : content, diable, énervé, fille, gêné, intello, intello énervé, malade, nani | les 9 Popys de `packages/brand/assets/mascot` : une boîte de 9 pile | aucun |
| **La bande** | 4 à 6 : Dark Hifus, Keremasan, Elda, Rob, et le plateau | photos de l'équipe, détourées dans le cadre | aucun |
| **Les épisodes cultes** | 9 | les miniatures YouTube de l'émission, seulement celles qui ne montrent que l'équipe et nos visuels (pas d'image de film ou de série) | aucun |
| **Les invités** | 6 à 9 | photos des créateurs passés à l'émission, **avec leur accord écrit** (ils ont déjà un profil d'invité, chantier 35) | aucun |
| **Les répliques** | 6 à 9 | vignettes typographiques : la punchline, l'épisode, la date | aucun |

Soit **34 à 42 vignettes au lancement sans un seul dessin**. **Quatre raretés** (D5) :
courante, rare, brillante, et **légendaire, réservée aux événements**. La
rareté se lit à la couleur du cadre ; la **variante brillante** d'une
vignette est un effet animé posé par le code, pas un second dessin. Une
capsule de l'app ne donne jamais de légendaire.

Les **séries d'événement** (chantier 46) sont tirées en nombre limité et
numérotées (« 37/200 ») ; leur visuel peut être un Popy existant avec le
logo de l'événement.

## 5. La charge de Rob

Le but : **une seule vraie commande au départ, puis presque rien.**

| Quand | Ce qu'on lui demande | Indispensable |
| --- | --- | --- |
| Avant le 43 | **le cadre de vignette** : recto, verso, et les quatre teintes des raretés (D5). Une planche. Je lui prépare un brief et trois pistes montées avec la marque, il choisit et retouche plutôt que de partir de zéro | oui |
| Avant le 44 | valider la capsule et son ouverture, faites en code aux couleurs Bento | validation |
| Avant le premier événement | le **gabarit d'impression** de la carte physique, dérivé du cadre | oui, si on imprime |
| À chaque événement | un visuel d'événement | non : Popy existant + logo |
| À chaque série | une illustration de boîte complète | non : bonus si dispo |

Tout le reste (album, capsules, animations, écran du stand, images de
partage) se fait en code avec la charte existante, et passe par lui en
simple validation sur capture.

**Ce qu'il faut du reste de l'équipe** (Florian, Clément) : choisir les
vignettes de chaque série, écrire leurs textes, recueillir l'accord des invités,
et pour les événements, l'impression et la logistique.

## 6. Les chantiers

| # | Chantier | Effort | Dépend de | Rob | Sortie |
| --- | --- | --- | --- | --- | --- |
| **42** | **Les badges visibles** : la liste complète des succès à débloquer, avec la progression (« 3/10 items validés »), et trois badges de plus sur les gestes déjà suivis (D9) : Commentateur (10 commentaires, les masqués exclus), Habitué des éditions (5 bentos d'édition publiés), Ancien (un an de compte, posé au premier geste après l'anniversaire) ; le quatrième, Collectionneur (première boîte complète), arrive avec le 43 | M | 27 | aucun | à distance, avant la 2.5 |
| **43** | **Le socle de la collection** : séries, vignettes, exemplaires en base ; le back-office pour les créer ; l'album en boîtes bento ; la vignette et son cadre ; la liste visible | L | 27 | le cadre | store 2.5 |
| **44** | **Les capsules** : la capsule de la semaine, celle des badges, la vignette d'édition, l'ouverture animée, le tirage avec ses probabilités affichées | M | 43 | validation | store 2.5 |
| **45** | **Les codes** : code d'épisode (7 jours, une fois par compte) et code unique ; saisie dans l'app ; lien `bento-pop.com/vignette/…` qui ouvre l'app depuis l'appareil photo du téléphone | M | 43 | aucun | store 2.5 |
| **46** | **Les événements** : séries limitées et numérotées, écran du stand au QR tournant, codes à imprimer exportés du back-office | L | 45 | gabarit d'impression | à distance |
| **47** | **L'échange** : proposer, accepter, échanger d'un coup ; à distance entre abonnés mutuels, ou en vrai par QR ; l'histoire de chaque exemplaire ; Notifs et push | L | 43, 23 | aucun | à distance |
| **48** | **Le web** : l'album sur la page d'un compte de bento-pop.com, l'image de partage d'une boîte complète | S | 43 | aucun | redéploiement |
| **49** | **La sortie 2.5** : recette, notes de revue Apple et Google, confidentialité, CGU, fiches des stores | M | 43 à 45 | aucun | store 2.5 |

## 7. Les jalons

1. **Jalon A, vite et sans store** : le **42**. Ça répond déjà à « connaître
   la liste », par une mise à jour à distance de la 2.0.0.
2. **Jalon B, la 2.5 en store** : **43, 44, 45, 48 et 49**. Une seule sortie
   store, nécessaire pour deux raisons natives : le lien `/vignette/` doit être
   déclaré dans l'app Android (aujourd'hui seul `/u/` ouvre l'app) et sur le
   site pour iOS. **On y déclare d'avance les liens de l'échange.**
3. **Jalon C, avant le premier événement** : le **46**, par mise à jour à
   distance, avec la commande d'impression lancée assez tôt.
4. **Jalon D** : le **47**, l'échange, par mise à jour à distance, une fois
   que les collections ont des doubles.

L'app n'a pas besoin de lire les QR elle-même : l'appareil photo du
téléphone ouvre le lien, qui ouvre l'app. **Aucun module natif de caméra à
ajouter.**

## 8. Ce qu'on réutilise

- **Les succès (27)** : le geste qui pose un succès en base sans jamais
  bloquer, le rattrapage, l'interrupteur dans `app_config`, la feuille qui
  explique une médaille.
- **Les codes d'invité (35)** : codes tirés au back-office, stockés hachés, à
  usage unique, avec journal des essais contre le forçage.
- **Les abonnements (23)** pour l'échange à distance, **Notifs (24)** et
  **les push (17, 40)** pour annoncer une capsule ou une proposition.
- **Le récap Discord** du matin : on y ajoute capsules ouvertes, codes
  utilisés et échanges du jour, pour voir si ça prend.
- **La mise à jour à distance** (EAS Update, première publiée le 7/12) pour
  tout ce qui n'est pas natif.

## 9. Les garde-fous

- **Rien ne s'achète** : ni capsule, ni vignette, ni échange contre de l'argent,
  et les CGU le disent (« sans valeur monétaire, ni achat ni revente »). Une
  « loot box » payante risque d'être assimilée à un jeu d'argent en France,
  et Apple exige d'en afficher les probabilités. On les affiche quand même,
  par transparence. Une vignette offerte avec un achat à la boutique reste
  possible si elle est **fixe**, jamais tirée au hasard.
- **Contre la triche** : capsules et échanges réservés aux comptes gardés
  (avec pseudo), une capsule par semaine au plus, échanges limités par jour,
  codes à usage unique hachés, QR du stand à durée de vie de 30 secondes.
  Les profils d'invité composés par l'équipe ne collectionnent pas (comme
  pour les succès, D21 du 27).
- **La bande passante** : le Supabase mobile est en plan gratuit, et son CDN
  force `no-cache` : chaque premier affichage paie l'image entière. Les images
  des vignettes ne passent donc pas par lui : déposées au back-office sur le
  Supabase du site (auto-hébergé, sans quota), elles sont servies par
  bento-pop.com.
- **Rien à modérer** : aucune vignette n'est créée par les utilisateurs.
- **Accessibilité** : chaque vignette et chaque case se lisent au lecteur
  d'écran (nom, série, rareté, « pas encore obtenue »), à 200 % de texte.

## 10. Les décisions

Rendues par Clément le 7 décembre 2026, en QCM, l'option recommandée
proposée en premier.

| # | Question | Décision | Recommandé ? |
| --- | --- | --- | --- |
| D1 | Le nom des éléments à collectionner | **les Vignettes** ; l'onglet s'appelle « Collection », les capsules les contiennent | non (Bouchées proposées) |
| D2 | Une capsule de l'app donne quelle vignette ? | **au hasard**, chances affichées (de l'ordre de 85 % courante, 12 % rare, 3 % brillante) | oui |
| D3 | Le rythme | **une capsule par semaine active**, plus une par badge : 4 à 6 par mois pour un fidèle | oui |
| D4 | Qui échange avec qui ? | **abonnés mutuels à distance**, tout le monde en vrai par QR | oui |
| D5 | Les raretés | **quatre** : courante, rare, brillante (effet en code), légendaire réservée aux événements | non (trois proposées) |
| D6 | Les séries d'événement | **limitées et numérotées**, « 37/200 » | oui |
| D7 | L'album d'un compte | **public**, comme les succès, dans l'app et sur le web | oui |
| D8 | Les séries du lancement | **les cinq** de §4, 34 à 42 vignettes | oui |
| D9 | Les badges à ajouter | **Commentateur, Habitué des éditions, Ancien** au 42 ; **Collectionneur** au 43 | choix multiple |
| D10 | Le premier stand | **sans machine à capsules** : cartes à code données à la main et QR à l'écran ; la machine viendra si ça prend | oui |

**Ce que les choix changent** : le cadre de Rob porte quatre teintes au lieu
de trois (D5) ; le lien des QR devient `bento-pop.com/vignette/…` (D1).

## 11. Comment on saura que ça marche

Relevé chaque matin dans le récap Discord, puis à un mois :
comptes actifs par semaine (avant et après), capsules ouvertes, codes
d'épisode utilisés (donc épisodes vus), boîtes complétées, échanges.
