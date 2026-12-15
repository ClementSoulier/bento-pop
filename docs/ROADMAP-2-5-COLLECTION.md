# Mon Bento Pop 2.5 · Roadmap de la collection

> **Où on en est, au 15 décembre 2026.** Les chantiers 42 à 48 sont codés,
> recettés, fusionnés et en production ; le 42 est chez les membres, les autres
> éteints. Reste la sortie ([UX-49](./UX-49-SORTIE-2-5.md), §7). Les boîtes du
> lancement ne sont pas celles prévues plus bas (§4) : **onze boîtes, 90
> vignettes**, préparées le 14 décembre, dont les invités en polaroïds. Pas de
> boîte « Les épisodes cultes » : le mot est écarté, 100 vues ne font pas un
> classique. Les 46 et 47 étaient prévus par mise à jour à distance après la
> sortie : leur code est déjà dans la 2.5, seuls leurs essais la suivent.

> **Proposition du 7 décembre 2026.** **Arbitrages rendus le même jour par
> Clément**, en QCM, D1 à D10 (§10) : les éléments à collectionner
> s'appellent des **vignettes** ; capsules au hasard, chances affichées ; une
> par semaine active et une par badge ; échange entre abonnés mutuels et en
> vrai ; **quatre raretés**, la légendaire réservée aux événements ; séries
> d'événement limitées et numérotées ; album public ; les cinq séries du
> lancement ; quatre badges de plus ; premier stand sans machine à capsules.
>
> **Second tour le même jour, D11 à D19** (§10), sur la planche d'arbitrage
> de Claude Design (`docs/design-2-5/arbitrage/`) et sur le back-office :
> Collection en onglet à la place de Notifs ; cadre « plateau » ; rareté par
> pastille et cadre ; trois emballages tirés au hasard ; boîtes en rangées ;
> succès créés au back-office ; chances fixées dans le code ; PDF
> d'impression sorti du back-office. **Objectif posé par Clément : l'équipe
> doit être autonome à 100 % avec le back-office** (§12).
>
> **Troisième tour le même jour, D20 à D23** (§10), sur les écrans du
> chantier 42 (`docs/design-2-5/ecrans/`, b01 à b09) : les 12 succès
> prennent la Popy et la teinte du design ; le profil d'un autre compte ne
> montre que ses obtenus et le compte ; Ancien se compte en jours ; au-delà
> de 15 succès, le profil se resserre.
>
> **Quatrième tour le même jour, D24 à D31** (§10), sur les écrans des
> chantiers 43 à 45 : une boîte d'éditions par mois ; 10 essais de code
> ratés par heure, comme les codes d'invité ; pas de rappel pour la capsule
> de la semaine ; l'illustration d'une boîte complète sur son couvercle.
>
> **Cinquième tour le même jour, D32 à D43** (§10), sur les écrans des
> chantiers 46 à 48 : une légendaire par jour de salon ; cartes à coins
> arrondis ; propositions d'échange de 3 jours, 5 échanges par jour ;
> l'histoire d'un exemplaire nomme ses anciens propriétaires, sauf ceux qui
> se sont retirés de « Trouver ».
>
> **Design terminé le même jour** : la livraison finale cale la page d'un
> compte sur le vrai site et ajoute le refus neutre d'un échange entre
> comptes bloqués. `docs/design-2-5/` compte 93 écrans et planches, et plus
> aucun point ouvert.
>
> **Le 42 est planifié le même jour** ([`UX-42-SUCCES-VISIBLES.md`](./UX-42-SUCCES-VISIBLES.md)),
> ses quatre points tranchés en QCM : Commentateur ne compte que les
> commentaires sous les bentos des autres ; le push d'un succès a sa ligne
> dans Réglages ; Ancien est posé chaque matin, le jour de ses un an, et non
> au premier geste après ; un succès accordé d'un coup est daté des données,
> sans push.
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

- **L'album** : un onglet « Collection », rempli de **vignettes** (D1). Il
  prend la place de Notifs dans la barre ; les notifications montent sous
  une cloche à compteur dans l'en-tête de La table (D11). Chaque **série**
  est une boîte bento de 1 à 9 cases, une vignette par case, rangées en
  lignes de deux ou trois vignettes entières (D15).
- **Toute la liste est visible** : une case vide montre la silhouette de la
  vignette, son nom, et comment l'obtenir (« Code de l'épisode 142 »,
  « Exclusive Japan Expo 2027 »). Chaque boîte affiche sa progression, « 7/9 ».
- **Une boîte complète** se referme avec son couvercle ; la première débloque
  le badge Collectionneur (D9). Si Rob a le temps, une grande illustration
  se pose sur son couvercle (optionnel, cf. §5, D27).
- **Les doubles** s'empilent sur leur case (« ×3 ») et se proposent à l'échange.
- **Sur la page d'un compte**, dans l'app et sur bento-pop.com, l'album se
  montre comme les succès : on voit où en sont les autres.

## 3. Comment on obtient des vignettes

| Source | Comment | Hasard | Chantier |
| --- | --- | --- | --- |
| **La capsule de la semaine** | une capsule par semaine où le compte a fait un geste qui compte : publier ou retoucher son bento, commenter, proposer un item. Posée par la base au geste, comme les succès : aucune tâche planifiée | oui, chances affichées (D2), jamais de légendaire | 44 |
| **Les éditions** | publier le bento de l'édition du moment donne la capsule de l'édition, au contenu connu ; une boîte par mois (D24) | non | 44 |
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
courante, rare, brillante, et **légendaire, réservée aux événements**.
**La rareté appartient à la vignette**, fixée au back-office : une série de
9 compte par exemple 6 courantes, 2 rares et 1 brillante. La capsule tire
d'abord la rareté (85 / 12 / 3), puis une vignette de cette rareté. Elle se
lit à une pastille qui la nomme et à un cadre qui monte en gamme (D13) ; la
**brillante** est un reflet animé posé par le code, pas un second dessin.
Une capsule de l'app ne donne jamais de légendaire.

Les **séries d'événement** (chantier 46) sont tirées en nombre limité et
numérotées (« 37/200 ») ; leur visuel peut être un Popy existant avec le
logo de l'événement.

## 5. La charge de Rob

Le but : **une seule vraie commande au départ, puis presque rien.**

| Quand | Ce qu'on lui demande | Indispensable |
| --- | --- | --- |
| Avant le 43 | **le cadre de vignette** : recto, verso, et les quatre raretés (D5). La piste retenue est le **plateau** (D12) : il retouche `docs/design-2-5/arbitrage/pdf/arb-b1-plateau.pdf` (vectoriel, cotes en millimètres) au lieu de partir de zéro. **Le 8 décembre** (D1 du 43) : le cadre est codé d'après le plateau du design, Rob le valide sur captures et peut le retoucher plus tard | validation |
| Avant le 44 | valider les trois emballages et leur ouverture (D14), faits en code aux couleurs Bento. **Le 9 décembre** (D5 du 44) : codés d'après le design, Rob les valide sur captures et films, en un passage | validation |
| Avant le premier événement | le **gabarit d'impression** de la carte physique, dérivé du cadre : le back-office s'en sert pour sortir le PDF prêt à imprimer (D18) | oui, si on imprime |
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
| **42** | **Les badges visibles** : la liste complète des succès à débloquer, avec la progression (« 3/10 items validés »), et trois badges de plus sur les gestes déjà suivis (D9) : Commentateur (10 commentaires, les masqués exclus), Habitué des éditions (5 bentos d'édition publiés), Ancien (un an de compte, posé au premier geste après l'anniversaire) ; le quatrième, Collectionneur (première boîte complète), arrive avec le 43. **Les succès passent du code à la base et se créent au back-office** à partir de compteurs prêts (D16, §12.6) : les 8 actuels et les 4 nouveaux y sont repris. Écrans b01 à b10 livrés le 7 décembre (`docs/design-2-5/ecrans/`, D20 à D23) ; planifié le même jour ([UX-42](./UX-42-SUCCES-VISIBLES.md)) | L | 27 | aucun | à distance, avant la 2.5 |
| **43** | **Le socle de la collection** : séries, vignettes, exemplaires en base ; l'album en boîtes bento (D15) ; la vignette et son cadre (D12, D13) ; la liste visible ; l'onglet à la place de Notifs et la cloche de La table (D11). Écrans v01 à v13 et existants modifiés livrés le 7 décembre (D24 à D31). **Back-office** : séries, vignettes, images, aperçu au cadre, publication, fiche d'un compte (§12.1, §12.2, §12.8). Planifié le 8 décembre ([UX-43](./UX-43-ALBUM-VIGNETTES.md)) : le cadre est codé d'après le plateau du design, fusionné éteint pour préparer les séries avant la sortie | L | 27 | validation du cadre sur captures (D1 du 43) | store 2.5 |
| **44** | **Les capsules** : la capsule de la semaine, celle des badges, la vignette d'édition, le tirage avec ses probabilités affichées (fixées dans le code, D17), **trois emballages tirés au hasard** et leur ouverture (D14). Écrans k01 à k11 livrés le 7 décembre. **Back-office** : séries dans les capsules, simulation, capsule offerte, vignette d'une édition (§12.3). Planifié le 9 décembre ([UX-44](./UX-44-CAPSULES.md)) : les succès et les éditions d'avant donnent leur capsule à l'allumage, un bento d'édition donne la sienne s'il est publié avant l'édition suivante, la case d'une édition à venir est une silhouette datée ; fusionné éteint comme le 43 | L | 43 | validation des emballages sur captures (D5 du 44) | store 2.5 |
| **45** | **Les codes** : code d'épisode (7 jours, une fois par compte) et code unique ; saisie dans l'app ; lien `bento-pop.com/vignette/…` qui ouvre l'app depuis l'appareil photo du téléphone. Écrans q01 à q04 livrés le 7 décembre. **Back-office** : code d'épisode depuis la fiche de l'émission, suivi des usages (§12.4). Planifié le 11 décembre ([UX-45](./UX-45-CODES.md)) : n'importe quel mot, O et 0 comme I et 1 se valent ; les codes à usage unique prêts, créés avec les cartes du 46 ; le code d'un compte pas gardé mis de côté jusqu'à ce qu'il le soit ; une boîte d'épisodes préparée en entier, ses cases à venir masquées et datées ; fusionné éteint comme le 43 | M | 43 | aucun | store 2.5 |
| **46** | **Les événements** : séries limitées et numérotées. **Back-office** : stocks par canal, écran du stand au QR tournant lancé du back-office, **PDF prêt à imprimer** des cartes à code (D18), lots désactivables (§12.5). Écrans e01 à e05 livrés le 7 décembre (D32 à D36). Planifié et développé le 12 décembre ([UX-46](./UX-46-EVENEMENTS.md)), lots 1 à 6, en l'absence de Clément, à l'option recommandée ; fusionné le 13 décembre, ses deux migrations jouées le 14, collection éteinte ; le PDF sort de Chrome, depuis une page du back-office | L | 45 | gabarit d'impression | à distance |
| **47** | **L'échange** : proposer, accepter, échanger d'un coup ; à distance entre abonnés mutuels, ou en vrai par QR ; l'histoire de chaque exemplaire ; Notifs et push. **Back-office** : journal des échanges, annulation d'un échange litigieux, échange coupé pour un compte (§12.7). Écrans x01 à x09 livrés le 7 décembre (D37 à D40). Planifié et développé le 12 décembre ([UX-47](./UX-47-ECHANGE.md)), lots 1 à 6, en l'absence de Clément, à l'option recommandée ; fusionné et migration jouée le 14 décembre, **en service éteint** ; les légendaires ne s'échangent jamais (T1, tranché le 14 décembre) | L | 43, 23 | aucun | à distance |
| **48** | **Le web** : l'album sur la page d'un compte de bento-pop.com, l'image de partage d'une boîte complète, la page `/vignette/…` sans l'app. Écrans w01 à w03 livrés le 7 décembre, à caler sur le vrai site (D41 à D43). Planifié et développé le 12 décembre ([UX-48](./UX-48-WEB.md)), lots 1 à 4, en l'absence de Clément, à l'option recommandée ; fusionné le 13 décembre, collection éteinte : aucune migration ; la page `/vignette/…` ne lit pas la base ; la boîte complète à `/boite/<pseudo>/<série>`, hors de `/u/` ; les badges des stores attendent leurs fichiers | S | 43 | aucun | redéploiement |
| **49** | **La sortie 2.5** : recette, notes de revue Apple et Google, confidentialité, CGU, fiches des stores. **Développé le 12 décembre**, fusionné le 13, lots 1 à 3 (`UX-49-SORTIE-2-5.md`) : les liens que l'app ne connaît pas, les textes, la branche du jour J ; reste la sortie elle-même, avec Clément | M | 43 à 45 | aucun | store 2.5 |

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
- **Dans le back-office** : l'envoi d'images sur le Supabase du site
  (`PhotoUploader`, chemins en UUID, recadrage d'`image-crop`), le client
  du projet mobile en service-role (`createMobileClient`), les codes
  d'invité (`guest-claim`), la fiche d'une édition et celle d'une émission,
  l'agenda des salons (`landing_events`), les interrupteurs de la
  configuration mobile, l'annonce par push des éditions, le journal et son
  test de couverture (`audit-coverage.test.ts`).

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
| D11 | Où vit la Collection (planche A) | **un onglet à la place de Notifs** ; les notifications sous une cloche à compteur dans l'en-tête de La table, une bulle l'explique à la première ouverture | oui |
| D12 | Le cadre de vignette (planches B) | **le plateau** : fond riz cerclé d'encre, fenêtre teintée à pois, étiquette blanche | oui |
| D13 | La rareté sans la couleur (planche C) | **une pastille qui nomme** (rond, losange, étincelle, couronne, et le mot) **et un cadre qui monte** en gamme | oui |
| D14 | La capsule (planche D) | **trois emballages tirés au hasard** à chaque ouverture : la capsule de distributeur, redessinée pour ne pas rappeler une Poké Ball, le furoshiki et l'onigiri. Le mot « capsule » reste le nom commun | non (la capsule seule proposée) |
| D15 | Les boîtes de 1 à 9 cases (planche E) | **des rangées de vignettes entières** : deux par rangée avec le nom, trois sans le nom | oui |
| D16 | Créer des succès sans développeur | **oui, au back-office, à partir de compteurs prêts** : compteur, seuil, titre, Popy, teinte | oui |
| D17 | Régler les chances au back-office | **non, fixées dans le code** : 85 / 12 / 3 | non (réglables proposées) |
| D18 | Les cartes imprimées | **un PDF prêt à imprimer sorti du back-office** : une page par carte, recto et verso, 63 × 88 mm et 3 mm de fond perdu, numéro, code et QR | oui |
| D19 | Les trois règles soulevées par la planche | **par défaut, les recommandations de la planche** : une vignette pas encore obtenue montre sur sa case la silhouette, le numéro et la rareté, son nom dans la fiche et au lecteur d'écran ; le numéro « 37/200 » appartient à l'exemplaire et le suit dans un échange ; la capsule d'un succès a les mêmes chances que celle de la semaine | recommandé, à contester au besoin |
| D20 | La Popy et la teinte des 12 succès (écrans du 42) | **celles du design**, tableau de `docs/design-2-5/LISEZMOI-2-5.md` : les 12 médailles sont toutes différentes. Dans la 2.0.0, la teinte suit la Popy, d'où deux paires de médailles identiques (Premier bento et Dix abonnés, Trois bentos et Premier abonné), et Collectionneur en aurait fait une troisième avec Pionnier. Cinq médailles existantes changent de Popy : Trois bentos, Inconditionnel, Éclaireur, Pionnier, Dix abonnés | oui |
| D21 | Les succès sur le profil d'un autre compte (b04) | **ses obtenus et le compte « 4 sur 11 »**, rien de ce qui lui manque ; la liste complète est sur son propre profil | oui |
| D22 | La progression d'Ancien | **la barre et « 41/365 »**, comme les autres succès qui se comptent | oui |
| D23 | Au-delà de 15 succès | **le profil montre les obtenus, les trois plus proches à débloquer et « Voir les 18 succès »**, qui pousse un écran avec la liste complète | oui |
| D24 | Les séries d'édition (écrans du 43) | **une boîte par mois**, 4 ou 5 cases, « Éditions de janvier » : les éditions sont hebdomadaires, une saison en compterait 13 pour 9 cases au plus. Une semaine manquée se rattrape par l'échange | oui (une boîte par saison proposée par le design) |
| D25 | Les essais de code faux | **10 ratés par heure**, la règle et le code des codes d'invité (35), l'heure de reprise écrite | oui (5 en 10 minutes proposés par le design) |
| D26 | Un rappel pour la capsule de la semaine | **aucun** : le point sur Collection et la carte de l'album suffisent, la capsule ne se perd pas | oui |
| D27 | La grande illustration d'une boîte complète | **sur le couvercle**, à la place de la teinte et des pois, une image par série quelle que soit la disposition | oui |
| D28 | Le push d'une capsule | **seulement quand elle arrive app fermée, par le geste de quelqu'un d'autre** (un abonné, un item validé) ; dans l'app, le toast et le point | oui |
| D29 | La provenance sur une petite case vide (boîtes de 3, 5 à 9) | **dans sa feuille seulement** ; sur la case, la silhouette, le numéro et la rareté (D19) | oui |
| D30 | La longueur du texte du dos | **220 signes au plus**, refusés au-delà par le back-office | oui |
| D31 | Une vignette ouverte par un lien `/vignette/…` | **l'app demande avant d'utiliser le code**, avec le dos de la vignette : une carte ne sert qu'une fois, et un lien partagé peut ouvrir l'app de quelqu'un d'autre | oui |
| D32 | Quelle légendaire donne le stand (écrans du 46) | **une par jour de salon**, la même par le QR et par les cartes ce jour-là ; qui revient chaque jour a les quatre, une seule fois chacune | oui |
| D33 | Les numéros des cartes et du QR | **les cartes prennent les derniers** (151 à 200), imprimés sur la carte ; **le QR les premiers**, dans l'ordre d'arrivée ; un numéro n'existe qu'une fois | oui |
| D34 | Le stock restant sur l'écran du stand | **affiché** : « 163 exemplaires restants aujourd'hui » | oui |
| D35 | Le jaune de la carte imprimée | **PDF en RVB**, converti par l'imprimeur, avec un bon à tirer papier avant le tirage | oui |
| D36 | Les coins de la carte | **arrondis de 3 mm** à la découpe, comme une carte à jouer ; souvent une option à vérifier sur le devis | oui |
| D37 | La durée d'une proposition d'échange à distance (écrans du 47) | **3 jours** ; le double reste bloqué pendant ce temps | oui |
| D38 | La limite des échanges | **5 par jour**, à distance et en vrai ensemble, remis à zéro à minuit, heure de Paris | oui |
| D39 | Le QR d'un échange en vrai | **2 minutes**, renouvelable d'un toucher | oui |
| D40 | L'histoire d'un exemplaire | **les pseudos des propriétaires successifs**, sauf ceux qui ont éteint « apparaître dans Trouver » (chantier 20), écrits « un autre compte » | oui (le design proposait tous les pseudos) |
| D41 | L'en-tête et le pied de page du site (écrans du 48) | **captures de la vraie page d'un compte** envoyées à la session design pour caler w01 : fond jaune, pas de menu, carte « Compose le tien » avec ses boutons des stores, section « Succès » déjà là | oui |
| D42 | Les boutons des stores | **les badges officiels d'Apple et de Google**, à leurs règles ; sur téléphone, seulement celui du téléphone | oui |
| D43 | Retrouver le code après l'installation (w03) | **non** : le code à copier et à saisir suffit, sans service d'attribution | oui |

**Ce que les choix changent** : le cadre de Rob porte quatre teintes au lieu
de trois (D5) ; le lien des QR devient `bento-pop.com/vignette/…` (D1) ; la
barre d'onglets n'a plus de variante à quatre entrées : quand Notifs est
coupé à distance, la cloche disparaît, et quand la collection est coupée,
la barre redevient celle de la 2.0.0 (D11) ; trois animations d'ouverture
au lieu d'une, ce qui fait passer le 44 de M à L (D14) ; les succès vivent
en base, ce qui fait passer le 42 de M à L (D16).

## 11. Comment on saura que ça marche

Relevé chaque matin dans le récap Discord, puis à un mois :
comptes actifs par semaine (avant et après), capsules ouvertes, codes
d'épisode utilisés (donc épisodes vus), boîtes complétées, échanges.

## 12. Le back-office : tout faire sans développeur

**Le but, posé par Clément le 7 décembre : une fois la 2.5 livrée, l'équipe
fait vivre la collection seule.**

**Ce que l'équipe fait seule, au back-office :**

- créer une série et ses vignettes ;
- la publier ;
- la mettre dans les capsules ;
- donner une vignette à une édition ou un code à un épisode ;
- préparer un salon, de l'impression des cartes à l'écran du stand ;
- créer un succès ;
- suivre les chiffres ;
- dépanner un compte.

**Le code ne fixe que les règles du jeu** (§12.11).

Une rubrique **« Collection (mobile) »** s'ajoute au menu, sous « Catalogue
(mobile) ». Chaque page suit les règles du back-office :

- accès réservé aux comptes de `admin_users`, MFA exigée ;
- projet mobile écrit en service-role, côté serveur seulement ;
- chaque action inscrite au journal, et couverte par le test
  `audit-coverage.test.ts`.

### 12.1 Les séries (43)

La page de la rubrique liste les séries. Pour chacune :

- statut ;
- type ;
- nombre de vignettes ;
- exemplaires distribués ;
- part des comptes qui l'ont complétée.

**La fiche d'une série :**

- **Nom et texte de présentation**, affichés dans l'album et au dos des
  vignettes.
- **Type** :
  - **permanente** (Les Popys, La bande…) ;
  - **édition** : une vignette par édition, **une boîte par mois** de 4 ou
    5 cases, comme « Éditions de janvier » (D24) ;
  - **épisode** : les vignettes des codes d'épisode ;
  - **événement** : légendaire, limitée, numérotée (§12.5).
- **Nombre de cases**, de 1 à 9, et l'ordre des vignettes, au
  glisser-déposer.
- **Place dans l'album.**
- **Illustration de boîte complète**, facultative, quand Rob en fait une :
  elle se pose sur le couvercle, quelle que soit la disposition (D27).
- **Dans les capsules ou non**, pour les séries permanentes (§12.3).
- **Statut** :
  - **brouillon**, visible du back-office seul ;
  - **programmée**, avec une date et une heure de sortie ;
  - **publiée** ;
  - **retirée** : sortie des capsules et des codes, elle reste dans les
    albums de ceux qui l'ont.
- **Annoncer par push**, une fois, à la publication. Case décochée par
  défaut ; aperçu du texte avant l'envoi.

**L'aperçu** montre la boîte telle que dans l'app, cases vides comprises.
Il utilise le même cadre en CSS que la page web et l'écran du stand.

### 12.2 Les vignettes (43)

**La fiche d'une vignette :**

- **Nom**, sur deux lignes au plus : le back-office refuse un nom qui ne
  tient pas dans l'étiquette du cadre.
- **Contenu**, au choix :
  - **une Popy**, choisie parmi les 9 de l'app : aucun envoi d'image ;
  - **une photo détourée** : PNG transparent exigé, transparence vérifiée à
    l'envoi ;
  - **une image 16:9** ;
  - **une réplique** : texte, épisode et date, sans image.
- **Teinte** du garde-manger, parmi les 7 du cadre.
- **Rareté** :
  - courante, rare ou brillante ;
  - légendaire seulement dans une série d'événement.
- **Provenance**, affichée sur la case vide et dans la fiche (« Code de
  l'épisode 142 »). Le texte est proposé d'après le type de série,
  modifiable.
- **Texte du dos** : l'anecdote, la réplique en entier, l'épisode. **220
  signes au plus**, refusés au-delà comme un nom trop long (D30).
- **Pour un invité, l'accord écrit** : case obligatoire, date, et note sur
  où il est rangé. Sans accord, la vignette ne se publie pas.

**Les images :**

- envoyées sur le **Supabase du site**, dans un bucket public `vignettes`,
  par le `PhotoUploader` existant (chemin en UUID, donc jamais réécrit) ;
- recadrées à la fenêtre du cadre au moment de l'envoi ;
- servies par bento-pop.com, jamais par le Supabase mobile (§9).

**L'aperçu en direct :**

- les quatre états : recto, dos, petite taille, pas encore obtenue ;
- dans la boîte ;
- avec le reflet de la brillante et le sceau de la légendaire.

**Les garde-fous :**

- Une vignette qui a des exemplaires ne se supprime plus. Elle se retire
  des tirages et des codes, et reste dans les albums.
- Sa rareté ne change plus.
- Son image et ses textes restent modifiables, chaque version journalisée.
- Une série ne se publie pas tant qu'une case n'a ni nom ni contenu.

### 12.3 Les capsules (44)

- **Les chances ne se règlent pas** (D17). La page affiche les chances du
  code (85 / 12 / 3), les mêmes que celles que l'app montre.
- **Les séries qui alimentent les capsules** se cochent dans leur fiche.
  - La page dit, rareté par rareté, combien de vignettes peuvent sortir.
  - Elle alerte quand une rareté n'en a aucune. Le tirage reporte alors sa
    part sur la rareté du dessous : règle du code.
- **Une simulation** dit ce que donneraient 1 000 capsules avec les séries
  cochées, vignette par vignette.
- **La vignette d'une édition** se choisit ou se crée dans la fiche de
  l'édition (« Éditions (mobile) »), dans une série de type édition.
- **Offrir une capsule** à un compte, pour le support ou un concours :
  motif obligatoire, journalisé.

### 12.4 Les codes d'épisode (45)

Dans la fiche de l'émission (« Émissions »), ou depuis la rubrique :

- **Le mot à dire à l'antenne** :
  - choisi par l'équipe, ou proposé par le back-office ;
  - lettres et chiffres, sans 0, O, 1 ni I ;
  - unicité vérifiée.
- **La vignette fixe** qu'il donne, dans une série de type épisode.
- **L'ouverture et la fin** : 7 jours par défaut, modifiables avant la
  diffusion.
- **Le suivi en direct** : codes utilisés, essais refusés.
- **Couper un code** qui a fuité.

Les essais faux sont plafonnés comme ceux des codes d'invité : **10 ratés
par heure**, puis l'app écrit l'heure de reprise (D25).

### 12.5 Les événements, l'écran du stand et l'impression (46)

**Le salon :**

- La fiche part du salon de l'agenda (« Événements », `landing_events`) :
  date, lieu, stand.
- Elle y ajoute sa série d'événement :
  - vignettes légendaires ;
  - visuel : une Popy existante et le logo du salon, envoyé au
    back-office ;
  - dates d'ouverture et de fermeture ;
  - **le jour de chaque légendaire** : une par jour de salon, donnée le
    même jour par le QR et par les cartes ; une seule fois chacune par
    compte (D32).
- **Les stocks, vignette par vignette et canal par canal** :
  - tant de cartes imprimées ;
  - tant d'exemplaires par le QR du stand.
  - Les numéros (« 37/200 ») sont attribués par la base : **les cartes
    prennent les derniers** (151 à 200), imprimés dessus, **le QR les
    premiers**, dans l'ordre d'arrivée (D33).
  - Le stock restant se lit en direct, et l'écran du stand l'affiche
    (« 163 exemplaires restants aujourd'hui », D34).

**L'écran du stand :**

- Le bouton « Ouvrir l'écran du stand » donne un lien secret, à ouvrir en
  plein écran sur la télé ou la tablette.
- Le QR change toutes les 30 secondes.
- Le back-office montre le compteur en direct, met en pause, reprend,
  arrête, et révoque le lien.

**Les cartes imprimées (D18) :**

- Le back-office tire un lot de codes à usage unique. Chaque code est lié à
  un numéro d'exemplaire et stocké haché, comme les codes d'invité.
- Il sort aussitôt **le PDF prêt à imprimer** :
  - une page par carte, recto et verso ;
  - 63 × 88 mm et 3 mm de fond perdu, au gabarit mesuré de
    `docs/design-2-5/` (écran e05) ;
  - au gabarit de Rob ;
  - en RVB : l'imprimeur convertit, avec un bon à tirer papier pour le
    jaune (D35) ; coins arrondis de 3 mm à la découpe (D36) ;
  - numéro, code en clair et QR vers `bento-pop.com/vignette/…`.
- Le PDF est gardé dans un bucket **privé** du Supabase du site, pour une
  réimpression. Chaque téléchargement est journalisé.
- **Couper une carte ou un lot** (perdu, volé) ; voir l'état de chaque
  numéro : libre, ou utilisé par tel compte, tel jour.

### 12.6 Les succès (42)

Les succès quittent le code pour la base (D16). Les 8 de la 2.0.0 et les 4
nouveaux y sont repris, avec la Popy et la teinte du design (D20).

**La fiche d'un succès :**

- **Compteur**, choisi dans la liste fermée du code :
  - bentos publiés, éditions comprises ;
  - bentos d'édition publiés ;
  - items proposés et validés ;
  - même item dans N bentos ;
  - abonnés ;
  - commentaires, les masqués exclus ;
  - jours d'ancienneté ;
  - vignettes différentes ;
  - boîtes complètes ;
  - codes d'épisode utilisés ;
  - échanges réussis ;
  - vignettes d'événement.
- **Seuil.**
- **Titre, description, règle**, affichés dans la feuille de l'app.
- **Popy** parmi les 9, et **teinte**.
- **Ordre**, et **actif ou non**.
- **Donne une capsule** : oui par défaut.

**Les garde-fous :**

- Le seuil se fige au premier déblocage.
- Un succès déjà obtenu ne se supprime pas. Désactivé, il reste à ceux qui
  l'ont.
- **À sa création**, un succès est accordé à tous ceux qui remplissent déjà
  la condition, avec sa capsule. Le rattrapage se lance du back-office et
  se journalise.

### 12.7 Les échanges (47)

- **Le journal des échanges** : qui, quoi, quand, état. On y retrouve
  l'histoire de chaque exemplaire.
- **Annuler un échange litigieux** : chaque exemplaire revient à son
  propriétaire ; motif obligatoire.
- **Couper l'échange pour un compte** qui abuse, et le lui rendre.
- **Les limites** sont des règles du code (§12.11) : une proposition à
  distance vit 3 jours (D37) ; 5 échanges par jour, à distance et en vrai
  ensemble, remis à zéro à minuit, heure de Paris (D38) ; le QR d'un
  échange en vrai vit 2 minutes, renouvelable (D39).
- **L'histoire d'un exemplaire** nomme ses propriétaires successifs, sauf
  ceux qui ont éteint « apparaître dans Trouver » : « un autre compte »
  (D40).

### 12.8 Un compte, le support (43)

Dans la fiche d'un compte (« Utilisateurs (mobile) ») :

- **Ce que le compte a** : son album, ses capsules en attente, ses codes
  utilisés, ses échanges.
- **Donner une vignette**, pour une carte abîmée, un concours ou un bug.
  - Pour une légendaire, elle prend le prochain numéro libre.
  - Le compte en est notifié.
- **Retirer un exemplaire** obtenu par fraude.

Chaque geste demande un motif et se journalise.

### 12.9 Le suivi

Un tableau en tête de rubrique, repris chaque matin dans le récap Discord
(§11) :

- capsules ouvertes par semaine ;
- comptes actifs ;
- codes utilisés ;
- boîtes complétées ;
- échanges ;
- stocks restants des salons.

### 12.10 Les interrupteurs

Dans « Configuration mobile ». Le back-office n'en a encore aucun : ceux
des succès, des commentaires ou de Notifs ne se changent qu'en SQL ; celui
des succès arrive au 42, sur la page des succès. S'ajoutent :

- **la collection entière** : l'onglet disparaît, Notifs revient dans la
  barre ;
- **les capsules** ;
- **les codes** ;
- **les échanges.**

Chacun se coupe sans mise à jour de l'app.

### 12.11 Ce qui reste dans le code

Un développeur n'est nécessaire que pour :

- **les chances** des capsules (D17) ;
- **les limites contre la triche** :
  - une capsule par semaine ;
  - échanges par jour ;
  - essais de code ;
  - durée de vie du QR du stand ;
- **la liste des compteurs** de succès : un nouveau compteur demande du
  code ;
- **les types de contenu** d'une vignette (Popy, détourée, 16:9, réplique) ;
- **le cadre et le gabarit d'impression** de Rob ;
- **les trois emballages** et leurs animations ;
- **la liste des 9 Popys.**
