# Chantier 33 · La table, les profils et le social, refaits

> Spécification écrite le 28 novembre 2026, à partir du dossier de la refonte
> versé dans [`docs/design-v2/`](./design-v2/LISEZMOI.md), l'export du 28
> octobre, et du code de `feat/ux-32-composer` (`d6b0b33`, la PR #119). Le canevas
> en ligne ne s'ouvre pas depuis la session de développement : l'export fait
> foi, tant que Clément ne signale pas d'évolution du canevas. Lectures seules
> en production ; ce chantier n'y écrit rien et n'a besoin d'aucune migration.
>
> **Arbitrages rendus le 28 novembre 2026 par Clément**, en QCM, D1 à D3 (§16),
> chaque fois l'option recommandée : **la pastille « Recherche » de Trouver reste
> une étiquette décorative** ; **les comptes à plusieurs bentos gardent leur bande
> et leur liste**, au dessin du design ; **la carte d'un épisode prend le dessin
> du design et garde son contenu**. D4 à D20 sont prises par la spécification.
> **Le 29 novembre, au lot 2**, D21 : **les étiquettes d'un post restent, dans le
> `Sticker` du design**, l'option recommandée. **Le 30 novembre, au lot 4**, D22,
> prise par la spécification : **la page d'un compte porte elle-même la barre
> d'onglets**, sans qu'aucune route ne bouge.
>
> **Fait et recetté du 29 au 30 novembre**, sept lots (§14), sur `feat/ux-33-table-profils`,
> PR #120, empilée sur la #119 ; DoD 12 sur 12 (§15).
>
> **26 écrans, et 2 du 32** : `t01` à `t07`, `r01` à `r15`, `s01` à `s04`, plus
> `u04` et `u06`, « Mon profil » après une publication, que le 32 a renvoyés ici
> (sa D4). Même sortie store unique que tous les chantiers, qui attend la refonte
> entière (D25 du 29) : rien ne part vers les téléphones à la fusion.

---

## 1. Ce que le design demande

Lu dans `docs/design-v2/` : le guide (`design-system/README.md`), les composants
`Post`, `PostHeader`, `ActionBar`, `ProfileHeader`, `Achievements`, `Achievement`,
`WhyEntry`, `WhyField`, `Comment`, `CommentComposer`, `AccountRow`, `Bento`, leur
dessin dans `code-source/src/index.jsx` et `bundle.css`, et les 28 écrans et leurs
arbres (`ecrans/ecrans.json`). Les PNG font 804 × 1 748 pixels pour un iPhone 17
Pro de 402 × 874 points : un facteur 2 exact, 62 points de zone sûre en haut, 34 en
bas.

### 1.1 La table et Trouver

- **La table** (`t01`, `t03`) sort du jaune : le fond `bg-app`, la `TopBar` de
  marque (le logo seul), les `Tabs` « Tout le monde » et « Abonnements », puis les
  posts. Un **`Post`** : son en-tête (`PostHeader`, avatar de 44, le pseudo, « Léa
  · il y a 4 semaines »), le plateau en densité `feed`, l'`ActionBar` (le cœur et
  son nombre, la bulle et le sien, ou « Commenter »). Rien entre deux posts qu'un
  espace de 22 points. L'en-tête et les onglets restent en haut au défilement
  (`t02`).
- **Un épisode du podcast** (`t02`) : un `PostHeader` « Bento Pop - Podcast »,
  sans arobase, puis une carte au fond `wasabi-300`, contour encre de 2, rayon
  20, et la pastille « S2 · E4 » d'un `Sticker` jaune. La maquette ne dessine rien
  d'autre (D3).
- **Trouver** (`t04`) : la `TopBar` large, « Trouve un bento. » et la pastille
  « Recherche » (D1) ; `SearchField` ; « On retrouve souvent » et ses `Chip` de
  suggestion, chacune avec le nombre de bentos qui la portent. Une recherche
  (`t05`, `t06`) donne « Comptes » et « Dans les bentos », des `AccountRow` avec
  « Voir », la seconde avec l'item en commun et sa catégorie.
- **Hors connexion** (`t07`) : la barre d'état peinte en encre, le `Banner`
  « Pas de connexion » dans le flux, qui pousse l'écran de 36 points.

### 1.2 Les profils

- **Mon profil** (`r01`, `r02`) : la `TopBar` sans titre, le crayon (« Modifier le
  profil ») et la roue (« Réglages ») ; le **`ProfileHeader`** : l'avatar de 96, le
  pseudo, « publié le 28 oct. 2026 », les nombres (abonnés, visites, mêmes goûts),
  « Modifier » et « Partager » ; le plateau `feed` ; l'`ActionBar`. Plus bas,
  « Pourquoi ces choix » (une carte, Popy « intello », « Écrire mes pourquoi »),
  puis « Succès » (`Achievements`, des médailles de 68). Au défilement, la barre
  prend le pseudo pour titre et un filet.
- **Sans bento publié** (`r03`) : l'avatar, le pseudo, `StatusPill` « Pas encore
  publié », « Reprendre mon bento ».
- **Le profil d'un autre** (`r04`, `r05`) : le retour, « Options pour @lea.cine » ;
  le nom avant la date, ses réseaux en icônes ; « Abonné » et « Partager » ; ses
  pourquoi en `WhyEntry` (la vignette, la catégorie, le titre, « la citation »,
  le menu) ; ses succès. Vu par un compte sans bento (`r06`) : « Compose le tien ».
- **Options, blocage, signalement** (`r07` à `r09`) : un `ActionSheet` (« Signaler
  ce bento », « Signaler @lea.cine », « Bloquer @lea.cine » en danger,
  « Annuler ») ; un `Dialog` Popy « énervé », « Bloquer cet utilisateur ? » ; une
  `Sheet` pleine, « Signaler le bento de @lea.cine », six `RadioRow`, « Un détail,
  si tu veux », « Envoyer ».
- **Les listes** (`r10` à `r13`) : « Ils ont les mêmes goûts » et l'item en
  commun ; « Abonnés » et « Abonnements » en `Tabs` ; « Retirer » sur la ligne ;
  **« Accepter » et « Refuser » sur la ligne**, sous « 2 demandes ».
- **Une demande d'abonnement** (`r14`, `r15`) : « Demandé », le toast « Demande
  envoyée à @mika.lit », puis « Annuler la demande » dans un `ActionSheet`.
- **Après une publication** (`u04`, `u06`) : « Mon profil » poussé depuis le
  composer, « bento publié le 28 octobre 2026 », puis « Partager » qui passe à
  « Préparation… » le temps de l'image.

### 1.3 Commentaires et pourquoi

- **Les commentaires** (`s01` à `s03`) : une `Sheet` de 82 % sur la page, « Commentaires »,
  les `Comment` (avatar de 36, le pseudo, la date, le texte, le menu) ; au pied,
  le `CommentComposer` (« Ajoute un commentaire… », « Envoyer »), ou une
  `PromptCard` : « Publie ton bento pour commenter. » ou « Garde ton compte pour
  commenter. ».
- **Écrire ses pourquoi** (`s04`) : une `Sheet` pleine, « Tes pourquoi », un
  `WhyField` par case (la vignette, la catégorie, le titre, « Pourquoi ce
  choix ? »), « Enregistrer ».

### 1.4 Le plateau en densité `feed`

`feed` est le dessin par défaut du `Bento` : contour 2, marge 8, écart 6, rayon 28,
ombre 5, comme `compose`, mais la grande case en 16/9 au lieu de 2/1. Ses cases
sont celles du composer : mêmes titres (28, 20, 15), sous-titres, crédits et puces.
Sur 370 points de large, le plateau mesure 485 points, mesurés sur `t01`. La
densité `mini` est définie par le dossier mais **aucun écran ne l'emploie** (D6).

## 2. Ce que le code dit

- **La table** : `app/(tabs)/table.tsx`, 536 lignes, `src/components/feed/` (`FeedPost`,
  `FeedPostHeader`, `FeedLabel`, `FeedEpisodePost` de 247 lignes, `FeedPostSkeleton`,
  `layout.ts`, `ribbon.ts`), l'`ActionBar` de `components/social` (215), `SegmentPills`.
  `YellowBg`, Extenda et Bungee en dur, `BentoGrid`. Deux pages infinies (`loadFeedPage`,
  `loadFollowingPage`), les épisodes mêlés par `interleaveFeed`, le filtre gardé par
  `useTableFilter`. Tests : `feed`, `feed-merge`, `episodes`, `social`, `layout`, `ribbon`.
- **Trouver** : `app/(tabs)/search.tsx`, 614 lignes, huit composants locaux, un champ
  maison, `TopChip` « RECHERCHE » (une vue sans rôle). `searchBentos`, `loadSharedItems`,
  `splitResults`, dans `lib/search.ts`, testés.
- **La page d'un compte** : `app/u/[pseudo].tsx`, 1 539 lignes, seize composants locaux,
  dont son en-tête, la pastille « Mêmes goûts », la bande des bentos, « Ses autres
  bentos » en `FeedPost`, la barre d'actions et le menu « Options ». L'onglet Profil
  (`app/(tabs)/profile.tsx`, 116 lignes) la rend en mode `tab`. La boîte tient sans
  défiler par `publicBentoScale` (`components/bento/public-layout.ts`, 263 lignes).
  Trois `Alert.alert`.
- **Les options, le blocage, le signalement** : le menu de la page (l'ancien
  `ActionSheet`), un `Alert.alert` de confirmation, `useBlocked` (file hors ligne,
  `set_block`) ; `app/report.tsx`, 262 lignes, ses six motifs (`REPORT_REASONS`), déjà
  ceux de la maquette mot pour mot. **La liste des comptes bloqués existe** dans
  `app/settings.tsx`, la section « Comptes bloqués » et « Débloquer » (D4).
- **Les listes** : `app/matches/[bentoId].tsx` (317), `app/follows/[userId].tsx` (500).
  « Accepter » et « Refuser » sont **sous** la ligne d'une demande ; « Retirer » à côté,
  confirmé par `Alert.alert`. Réponses optimistes, `useFollowsRefresh`.
- **Les commentaires** : `app/comments/[bentoId].tsx`, 623 lignes, une route modale au
  fond `#fbf3de` en dur, pages inversées, 280 caractères, `commentGate`. **Les
  pourquoi** : `WhySection` (239) sur la page, `app/whys/[bentoId].tsx` (333), 120
  caractères. **Les succès** : `AchievementSection` (122), `medalGrid`.
- **Le bandeau hors connexion** : `src/components/OfflineBanner.tsx`, une bande rouge en
  surimpression, sa place réservée par `useOfflineInset`.
- **Le design system** a déjà `Avatar`, `Tabs`, `SearchField`, `Chip`, `SectionHeader`,
  `TopBar`, `StatusPill`, `Banner`, `ActionSheet`, `Dialog`, `Sheet`, `SheetFooter`,
  `PromptCard`, `Toast`, `RadioRow`, `List`, `TextField`, `Skeleton`, `EmptyState`. Il
  lui manque `Post`, `PostHeader`, `ActionBar`, `ProfileHeader`, `Achievements`,
  `Achievement`, `WhyEntry`, `WhyField`, `Comment`, `CommentComposer`, `AccountRow`,
  et la densité `feed`. L'avatar d'un compte se tire déjà de son Popy (`popyKeyFor`,
  `popyTint`), comme dans la barre d'onglets.
- **Deux tests lisent les sources** : `font-scaling.test.ts` (les textes de la page
  publique, des matchs, de l'onglet Profil, « 2 grilles ») et `accessibilite.test.ts`
  (rôles, libellés, sections des réglages). Leurs seuils se réécrivent avec les écrans
  (D19), comme au 32.

## 3. Le périmètre

- **Les 26 écrans et `u04`, `u06`**, sur le dessin du dossier, et le bandeau hors
  connexion, qui change partout (D9).
- **La logique ne bouge pas** (D5) : les requêtes, les pages, les curseurs, le filtre
  des bloqués, les réponses optimistes, les gardes des commentaires, les limites de
  saisie, les règles des visites. Seul le dessin change, comme au 32 (sa D16).
- **Le nouveau bento sur La table et les profils** : `BentoGrid`, `Tile`, `EmptyTile` et
  `BentoBoxSkeleton` partent avec leur dernier emploi (D17).
- **La page web ne bouge pas** (D1 du 32) : la passe web reste pour après la sortie.

## 4. Les composants sociaux (D6, D18)

Dans `src/design/social/`, aux mesures de `bundle.css`, leurs règles pures et testées
à part, une page `social` au catalogue.

- **`Post`** : `PostHeader`, `Bento` en `feed`, `ActionBar`, en colonne d'écart 10. Le
  post est un seul élément pour le lecteur d'écran, le cœur et la bulle à côté, comme
  aujourd'hui (`feedAccessibilityLabel`).
- **`PostHeader`** : avatar de 44, le pseudo en 600 16/20, « Léa · il y a 4 semaines »
  en 400 13/18 secondaire, hauteur minimale 44.
- **`ActionBar`** : hauteur 44, le cœur et la bulle en 26, 600 15/20 en chiffres
  tabulaires ; aimé, le cœur plein en `like` ; « Commenter » sans nombre ; le nombre
  masqué quand le propriétaire l'a choisi (`showLikes`). Les libellés : « J'aime,
  12 », « Commentaires, 3 », le singulier compris.
- **`ProfileHeader`** : en colonne centrée d'écart 10, l'avatar de 96, le pseudo en
  Fredoka 600 22/28, « nom · date » en 400 14/20, les réseaux en `IconButton` de 36,
  les nombres (valeur 600 18/24, libellé 400 13/18, séparés d'un filet, un lien
  souligné), deux boutons `md` côte à côte.
- **`Achievements`, `Achievement`** : trois colonnes, écart 16 × 8 ; une médaille de 68,
  fond `-300`, contour 2, ombre `pop-sm`, le libellé 600 13/16 sur 12 caractères.
- **`WhyEntry`** : la vignette de 44 (`Thumb`, initiale Extenda 22), `Tag` « plain »,
  le titre 600 16/22, « la citation » 400 16/22, le menu de 44 « Options pour le
  pourquoi de Inception », absent sur son propre profil.
- **`WhyField`** : l'en-tête (vignette de 40, `Tag`, titre) et un `TextField` sans
  libellé visible, « Pourquoi ce choix ? », son libellé accessible la case.
- **`Comment`** : avatar de 36, le pseudo 600 15/20 et la date 400 13/18 sur la même
  ligne de base, le texte 400 16/22, le menu de 44.
- **`CommentComposer`** : le champ en pilule de 46, contour 1,5 `border-strong`,
  « Envoyer » `primary md`. Le texte saisi s'écrit en `text-primary`, la maquette le
  laissant en tertiaire par une règle CSS qui ne vise que l'exemple.
- **`AccountRow`** : avatar de **48**, comme le code du dossier et ses PNG (le guide
  dit 44) ; le pseudo 600 16/22 coupé d'une ellipse, le nom ou l'item en commun 400
  14/19, sa catégorie en `Tag` « plain » ; des boutons `sm` sur la ligne, ou un
  chevron.
- **`Bento` en `feed`**, ajoutée aux règles du plateau à côté de `compose` et `share`.

## 5. La table (D3, D10, D15)

- **`t01` à `t03`** : la `TopBar` de marque, les `Tabs`, la liste des `Post`, collés en
  haut au défilement. « Abonnements » garde son état vide et son invitation.
- **Le chargement** en `Skeleton` « post », **l'erreur** et **le pied** « C'est tout
  pour l'instant » au gabarit du guide, leurs textes d'aujourd'hui (D10).
- **Un épisode** (D3) : le `PostHeader` « Bento Pop - Podcast », puis la carte du design,
  fond `wasabi-300`, contour encre de 2, rayon 20, la pastille « S2 · E4 », qui garde
  ce que montre la carte d'aujourd'hui : la vignette, le titre, la durée, le lien vers
  l'épisode, son rôle de lien et `isAllowedOpenUrl`. Sa hauteur suit son contenu.
- **Une petite case** ne fait pas passer son titre sous la puce (D15) : la règle du 32
  (D7) s'applique au `feed`, le PNG `t01` montrant le chevauchement que le 32 a
  retiré.

## 6. Trouver (D1, D9)

- **`t04` à `t06`** : la `TopBar` large, la pastille « Recherche », **étiquette
  décorative**, cachée aux lecteurs d'écran, sans rôle (D1) ; `SearchField` ; les
  suggestions en `Chip`, « 2 bentos » dit avec le nombre ; « Comptes » et « Dans les
  bentos » en `AccountRow` avec « Voir ». Une suggestion touchée remplit le champ.
- **L'état sans résultat et l'erreur** au gabarit du guide, leurs textes d'aujourd'hui,
  « Recherche indisponible. Vérifie ta connexion. » et « Réessayer » compris (D10).
- **`t07`, le bandeau hors connexion** (D9) : le `Banner` « offline » du design, la barre
  d'état peinte en encre, dans le flux, qui pousse l'écran ; il remplace la bande rouge
  partout, sa réserve (`useOfflineInset`) et son annonce gardées.

## 7. Les profils (D2, D7, D8, D16)

- **`r01` à `r06`, `u04`, `u06`** : la page d'un compte et l'onglet Profil, sur un fond
  clair, sous la barre d'onglets (D7) : `TopBar`, `ProfileHeader`, le plateau `feed`,
  l'`ActionBar`, « Pourquoi ces choix », « Succès ». **L'avatar est entier** (D8).
- **Les nombres** (D16) : « abonnés », lien vers la liste, quand les abonnements sont
  ouverts ; « visites » si le compte les affiche ; « mêmes goûts », lien vers `r10`, dès
  un compte en commun, bloqués retirés. Accordés au nombre : « 1 abonné », « 1
  visite », « 1 même goût ». La date garde ses deux formes d'aujourd'hui.
- **Les boutons** : sur son profil, « Modifier » (le composer) et « Partager » ; chez un
  autre, « Suivre », « Abonné » ou « Demandé », et « Partager » ; sans bento publié,
  « Compose le tien ». « Partager » passe à « Préparation… » le temps de l'image (`u06`).
- **Un compte à plusieurs bentos** (D2) : la bande de ses bentos en `Chip` sous les deux
  boutons, « Bento principal » puis ses éditions et ses autres bentos ; « Ses autres
  bentos » en `Post`, densité `feed`, sous les succès, chargés par page comme
  aujourd'hui. **Revu au retour de recette de la 2.0.0, le 1er décembre 2026** : la
  bande porte tous les bentos, celui affiché en encre, et en change sur place ; la
  liste du bas est retirée (cf. le chantier 21, §5.1).
- **« Pourquoi ces choix »** : sur son profil sans pourquoi, la carte de `r02` ; avec,
  ses `WhyEntry` sans menu et « Modifier » ; chez un autre, ses `WhyEntry` avec menu,
  « Masqué par l'équipe » gardé.
- **Sans bento publié** (`r03`) : `StatusPill` « Pas encore publié » et « Reprendre mon
  bento ».
- **Le partage** ne change pas : `ShareCard` hors de l'écran, capturée au toucher (32).

## 8. Options, blocage, signalement (D4, D11, D12)

- **Les options** (`r07`) : l'`ActionSheet` du design, « Signaler ce bento », « Signaler
  @lea.cine », « Bloquer @lea.cine » en danger, ou « Débloquer @lea.cine » pour un
  compte déjà bloqué.
- **Bloquer** (`r08`) : le `Dialog` du design, son texte mot pour mot, qui renvoie aux
  réglages, où la liste existe (D4) ; puis le toast et le retour d'aujourd'hui.
- **Signaler** (`r09`, D12) : une `Sheet` pleine, pour un bento, un compte, un
  commentaire ou un pourquoi, son titre selon la cible (« Signaler le bento de
  @lea.cine », « Signaler @lea.cine », « Signaler ce commentaire », « Signaler ce
  pourquoi ») ; les six motifs en `RadioRow`, le détail en `TextField` multiligne,
  « Envoyer » actif dès un motif ; puis la feuille se ferme sur le toast « Merci.
  L'équipe regarde ton signalement sous 24 heures. ».
- **Plus aucun `Alert.alert`** dans les écrans du 33 (D11).

## 9. Mêmes goûts, abonnés et demandes (D11)

- **`r10`** : la `TopBar` large, « Ils ont les mêmes goûts », « que ce bento » ou « que
  toi » ; une `AccountRow` par compte, l'item en commun et sa catégorie, le chevron.
- **`r11` à `r13`** : la `TopBar`, `@pseudo`, les `Tabs` « Abonnés » et « Abonnements »
  avec leurs nombres ; « Retirer » sur la ligne, confirmé par un `Dialog` (D11) ; en
  tête de ses abonnés, « 2 demandes », **« Accepter » et « Refuser » sur la ligne**,
  puis un filet et « Abonnés ». Les réponses restent optimistes.
- **`r14`, `r15`** : « Demandé », le toast « Demande envoyée à @mika.lit » ; un toucher
  sur « Demandé » ouvre l'`ActionSheet` « Annuler la demande », sur « Abonné » celui
  de « Ne plus suivre @mika.lit », sans `Dialog` ensuite, comme aujourd'hui.

## 10. Commentaires et pourquoi (D13, D14)

- **Des feuilles sur la page** (D13), comme la recherche d'une case au 32 : une route
  transparente qui rend la `Sheet` du design, `large` pour les commentaires, `full`
  pour les pourquoi et le signalement. Le retour d'Android et le geste ferment.
- **Les commentaires** (`s01` à `s03`) : les `Comment`, « Voir les précédents », le menu
  d'un commentaire (« Supprimer », confirmé par un `Dialog`, « Signaler ce
  commentaire », « Bloquer @x ») ; au pied, le `CommentComposer` au-dessus du clavier,
  ou la `PromptCard` de l'étape à franchir, dans l'ordre d'aujourd'hui (le bento
  d'abord). 280 caractères, le compteur sous 30, l'erreur sous le champ.
- **Les pourquoi** (`s04`, D14) : un `WhyField` par case remplie, **les six**, le lieu
  compris, que la maquette oublie ; 120 caractères, le compteur sous 20 ; seules les
  modifications partent ; une erreur sous son champ ; « Enregistrer » actif dès une
  modification.

## 11. Ce que le 33 ne fait pas

- **Les réglages, Notifs, le compte et le profil à modifier** (34), la liste des comptes
  bloqués comprise, que le 34 dessine.
- **La densité `mini`** (D6) : aucun écran ne l'emploie.
- **La page web et l'aperçu de lien** (D1 du 32).
- **Le jaune d'avant** reste sur les écrans du 34 jusqu'à lui, avec `YellowBg`,
  `StampButton` et `TopChip`.

## 12. Tests

- **Les règles pures** des nouveaux composants, sans `react-native`, testées sous
  `node:test` : les mesures du `feed`, les nombres d'un profil et leurs accords, les
  libellés de l'`ActionBar`, d'un post et d'une ligne de compte, la grille des succès.
- **La logique** garde ses tests ; aucun ne change de sens.
- **`font-scaling.test.ts` et `accessibilite.test.ts`** se réécrivent avec les écrans
  (D19) : leurs seuils suivent les écrans passés au `Text` du design.
- **Le catalogue** montre chaque composant social, ses états, à 100, 130 et 200 %.

## 13. Recette

Au simulateur iPhone 17 Pro, au simulateur iPhone SE et à l'émulateur Pixel 8, sur la
pile locale, avec des comptes qui s'abonnent, commentent, écrivent leurs pourquoi, ont
des succès et plusieurs bentos.

- **Les 26 écrans et `u04`, `u06` contre leur PNG**, à 100 % au 17 Pro, en tolérant la
  police du système (D14 du 30) et les écarts écrits ici ; à 130 et au-delà de 200 %,
  jusqu'à l'iPhone SE, rien de coupé.
- **Les parcours** : un fil qui se charge, se rafraîchit et se termine, épisodes
  compris ; une recherche par pseudo et par titre ; s'abonner, une demande, l'annuler,
  l'accepter, la refuser, retirer un abonné ; aimer, commenter, supprimer ; écrire ses
  pourquoi ; signaler chaque cible ; bloquer puis débloquer depuis les réglages.
- **Les états** : chargement, vide, erreur, hors connexion ; un compte sans bento ; un
  compte à plusieurs bentos ; un pourquoi masqué.
- **Les lecteurs d'écran** : les arbres relus aux deux plateformes, dans l'ordre de
  lecture ; la pastille « Recherche » tue.
- **Les autres écrans**, le composer, la recherche d'une case, Notifs, les réglages et
  les crédits, contre une copie de `main` : identiques au pixel, hors le bandeau hors
  connexion (D9).
- **La CI rejouée en local**.
- **La part du 29** : les retours haptiques du cœur et de l'abonnement ressentis ; la
  voix sur La table, les profils et les feuilles.

## 14. Les lots

1. **Les composants sociaux** : `Post`, `PostHeader`, `ActionBar`, `ProfileHeader`,
   `Achievements`, `Achievement`, `WhyEntry`, `WhyField`, `Comment`, `CommentComposer`,
   `AccountRow`, la densité `feed`, la page au catalogue. Aucun écran ne change.
2. **La table** : `t01` à `t03`, l'épisode, ses états.
3. **Trouver et le bandeau hors connexion** : `t04` à `t07`.
4. **Les profils** : `r01` à `r06`, `u04`, `u06`, la bande et la liste des bentos, les
   pourquoi et les succès.
5. **Options, listes et demandes** : `r07` à `r15`, la feuille de signalement.
6. **Commentaires et pourquoi** : `s01` à `s04`.
7. **La recette** du §13, les retraits (D17), la roadmap et la part du 29.

Comme au 32, un compte rendu à la fin de chaque lot, et le feu vert de Clément avant
le suivant.

### 14.1 Lot 1 · fait le 29 novembre 2026

- **Les composants sociaux** dans `src/design/social/` : `Post` et `PostHeader`, `ActionBar`,
  `ProfileHeader`, `Achievements` et `Achievement`, `WhyEntry` et `WhyField` (`Why.tsx`),
  `Comment` et `CommentComposer`, `AccountRow` ; `Thumb`, la vignette d'un item, dans la famille
  du bento. Leurs règles pures, testées (`social-rules.ts`) : les textes de la barre, les nombres
  d'un profil et leurs accords (D16), ce que lit le lecteur d'écran d'une ligne, d'un
  commentaire, d'un pourquoi.
- **La densité `feed`** dans les règles du plateau : celle du composer, la grande case en 16/9 ;
  485 points de haut sur 370, comme `t01`, testé.
- **La logique reste** (D5) : l'`ActionBar` rend le modèle d'aujourd'hui (`actionBarModel`), ses
  libellés lus compris ; le modèle gagne seulement le nombre lui-même (`count`), pour n'écrire
  rien sous un cœur à zéro et « Commenter » tant que personne n'a commenté. `ProfileHeader` reçoit
  ses deux boutons en données, pour en mesurer les libellés.
- **Le socle gagne trois choses** : `Button` un libellé lu facultatif (« Accepter @tomkun ») ;
  `resizedTextStyle`, pour les tailles que le guide ne nomme pas (16/20, 14/19, 14/20), qui
  grandissent comme leur style voisin ; `useWidest`, la largeur du plus long texte mesurée à
  l'écran, comme `Display`.
- **Contre les aperçus du dossier**, à l'échelle 1 au 17 Pro (`?only=`) : les onze composants à
  leur place, à quelques points près, les photos mises à part (Popy au catalogue). Écarts voulus :
  « 1 même goût » (D16), le texte saisi d'un commentaire en `text-primary` (D20). Trois corrections
  pour coller au dossier : le champ du commentaire en 16 et 46 de haut, « Premier abonné » sur deux
  lignes (`12ch`, le « 0 » de Fredoka SemiBold valant 0,572 em), l'item en commun d'une ligne de
  compte qui passe à la ligne plutôt que d'être coupé.
- **Aux grandes tailles, aucun mot coupé** (D24 du 30), mesuré au SE au-delà de 200 % et au Pixel 8
  à 200 % : les deux boutons de l'en-tête passent l'un sous l'autre (« Partag / er »), un nombre
  passe sur deux lignes (« même / goût »), « Accepter » et « Refuser » passent sous la ligne au lieu
  d'écraser le pseudo, « Envoyer » sous le champ (« commenta / ire… »), les succès sur deux colonnes
  (« Défriche / ur »). Des règles pures décident (`achievementColumns`, `buttonsStack`,
  `composerStacks`) d'après les largeurs mesurées. À la taille par défaut, au SE comme au 17 Pro,
  tout reste côte à côte, comme le dessin.
- **Au catalogue**, la page `Social` : les contenus des aperçus, puis les états des écrans (le sien,
  le partage qui se prépare, un pourquoi masqué, un champ presque plein, une ligne de recherche).
- **Aucun écran ne change**, prouvé au pixel contre la tête du 32 (`d6b0b33`), copiée hors du dépôt
  et servie par le même Metro, aux trois appareils, deux séries de chaque côté : la première série
  de la tête est identique à la seconde de la base, à un pixel faible près et au bruit connu des
  photos du composer au Pixel.
- **Une erreur vue une fois, non reproduite** : « Can't perform a React state update on a component
  that hasn't mounted yet », en bas de tous les écrans de la seconde série de la tête au Pixel 8,
  levée dès le premier démarrage à froid. Ni les trois autres séries, ni trois démarrages à froid de
  plus, ni une série rejouée console écoutée ne l'ont montrée, et aucun fichier de ces écrans n'a
  changé de comportement. Notée au §17, à guetter aux lots suivants.
- **La CI rejouée en local** : lint, typage, tests (mobile 1 210) et builds, 22 tâches sur 22 ; e2e
  vert.

### 14.2 Lot 2 · fait le 29 novembre 2026

- **La table au design** (`app/(tabs)/table.tsx`), sa logique intacte (D5) : la `TopBar` de marque et
  les `Tabs`, hors de la liste, restent en haut au défilement (`t02`) ; les bentos en `Post`
  (`TablePost`), leur auteur et son Popy (D18), le plateau en `feed`, l'`ActionBar` du design ; les
  épisodes en carte du design (`EpisodePost`, D3) ; 22 entre deux posts, 12 sous les onglets, 16 de
  marge. Le cœur et la bulle sortent de l'ancienne barre dans `useBentoActions`, que la page d'un
  compte garde jusqu'au lot 4. `FeedEpisodePost` et `FeedPostSkeleton` partent avec leur dernier
  emploi (D17) ; `FeedPost` et son en-tête restent pour « Ses autres bentos ».
- **Les étiquettes d'un post** (D21, rendue par Clément en QCM) : « Invité », le titre d'une édition,
  « Coup de cœur », dans le `Sticker` du design au coin du plateau, une seule, dans l'ordre
  d'aujourd'hui. Droites : penchée, « La semaine du film qui pique » descendait de son bout gauche
  sur la question de la grande case à l'iPhone SE ; droite, elle s'arrête 5 points au-dessus, mesuré
  au pixel. Au-delà de 130 %, une longue édition finit par des points de suspension, comme un long
  titre dans une case, le lecteur d'écran la lisant entière.
- **La carte d'un épisode** (D3) : « Bento Pop - Podcast » en en-tête, comme `t02`
  (`episodeAuthor`, le lecteur d'écran gardant « Bento Pop · Podcast ») ; fond `wasabi-300`, contour
  2, rayon 20, la pastille « S2 · E4 » d'un `Sticker` jaune droit de 28 de haut (`compact`) ; la
  vignette, la durée, le titre sur trois lignes et où mène le tap, gardés ; ni émoji ni glyphe à la
  place d'une vignette absente, une icône.
- **Les états** au gabarit du guide (D10), leurs textes d'aujourd'hui : deux `Skeleton` « post » au
  chargement ; l'erreur en `EmptyState`, Popy gêné, « Réessayer », éprouvée au Pixel 8 pile débranchée
  (une minute, le temps des nouvelles tentatives) puis rebranchée ; « La table est vide » ;
  « Abonnements » vide, « Trouver des comptes » ; le pied « C'est tout pour l'instant » en note.
- **Contre `t01`**, au 17 Pro : le logo, les onglets, leur filet, l'avatar, le pseudo, la date et le
  haut du plateau tombent à leur place. Les libellés des onglets restent en 15 et non 16, comme
  `Tabs` le fait depuis le 30. Le fil réel défilé : les éditions et leur question, un bento à six
  cases, la barre sous chacun.
- **Aux grandes tailles** : à 135 % et au-delà de 200 % à l'iPhone SE, à 1,3 et 2,0 au Pixel 8, rien ne
  se coupe en son milieu ni ne se chevauche ; les onglets défilent, comme `Tabs` le prévoit.
- **Les lecteurs d'écran**, à l'arbre, aux deux plateformes, dans l'ordre : le logo « Bento Pop »,
  « Tout le monde, onglet 1 sur 2 », chaque post lu en entier, édition comprise (« Bento de @bento43,
  publié il y a 18 h. Édition « Le duel du samedi ». … »), puis « J'aime, 0 » et « Commenter » ; un
  épisode en lien, son titre, sa durée et sa date.
- **Vus en passant, la logique d'avant** : hors connexion au lancement, le profil ne se lit pas et les
  onglets n'apparaissent qu'au lancement suivant ; la feuille « Ton bento est prêt » du 32 s'ouvre
  aussi sur La table. Rien de neuf, rien de changé ici.
- **Aucun autre écran ne change**, contre les captures du lot 1 (`492d401`), deux séries de la tête,
  aux trois appareils : le composer, Trouver, Notifs, le profil, les réglages, les crédits, la page
  d'un compte et une édition tombent sur les leurs, au bruit connu près ; Notifs ne diffère que par
  ses heures relatives, « il y a 10 h » devenu « il y a 19 h ». Le `Sticker` et le `Post` touchés
  ne changent que La table et le catalogue.
- **La CI rejouée en local** sur l'arbre du lot 2, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 217, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.3 Lot 3 · fait le 30 novembre 2026

- **Trouver au design** (`app/(tabs)/search.tsx`), sa logique intacte (D5) : la `TopBar` large,
  « Trouve un bento. », la pastille « Recherche » en étiquette décorative, sans rôle et cachée aux
  lecteurs d'écran (D1, une nouvelle action `kind: 'label'` de `TopBar`, que « Notifications »
  reprendra au 34) ; le `SearchField` ; « On retrouve souvent » et ses `Chip` de suggestion avec
  leur nombre, 18 sous le champ ; « Comptes » et « Dans les bentos » en `AccountRow`, l'avatar du
  compte (D18), l'item en commun et sa puce, « Voir ». Toute la ligne ouvre le bento trouvé et se
  lit d'une traite, comme avant ; « Voir », qui fait la même chose, est caché aux lecteurs d'écran
  (`hidden` d'une action d'`AccountRow`).
- **Les états** au gabarit du guide (D10), leurs textes d'aujourd'hui : le premier passage d'une
  recherche en `Skeleton` « list » ; « Rien pour « … ». » en `EmptyState`, Popy surpris, puis « Ou
  pioche ici » et les suggestions ; « Recherche indisponible. Vérifie ta connexion. » et
  « Réessayer ».
- **Le bandeau hors connexion du design, partout** (D9, `t07`) : `OfflineBanner` garde son rôle,
  posé à la racine par-dessus tous les écrans, et rend le `Banner` « offline », une bande d'encre de
  36 qui grandit avec son texte (`offlineBannerHeight`, testé), la barre d'état peinte en encre et
  ses lettres passées en clair. `Screen` réserve sa place sous la zone sûre : il pousse ainsi tous
  les écrans du design, La table comprise, qui ne la réservait pas au lot 2, et le composer perd sa
  réserve à lui. `YellowBg`, les feuilles et la page d'un compte gardent la leur. Son annonce reste.
- **Retirés** avec leur dernier emploi (D17) : `SEARCH_ICON_BOX` et l'ancienne loupe `SearchIcon` ;
  Trouver sort de `YellowBg`, de `TopChip`, d'Extenda et de Bungee. Le seuil des textes en Extenda
  de `font-scaling.test.ts` passe de 10 à 8, les deux de Trouver partis (D19).
- **Contre `t04` et `t06`**, au 17 Pro : le titre, la pastille, le champ, le sur-titre, les puces et
  les lignes tombent à leur place, les données mises à part. **`t07`** au Pixel 8, en mode avion :
  la bande pousse Trouver, La table et le composer, à 1,0 et à 2,0, et part au retour du réseau.
- **Aux grandes tailles** : à 135 % et au-delà de 200 % à l'iPhone SE, à 1,3 au Pixel 8, le titre va à
  la ligne et la pastille passe dessous, les puces et les lignes suivent, rien ne se coupe en son
  milieu. Au-delà de 200 %, le texte d'exemple du champ finit coupé par le champ, comme tout texte
  d'exemple natif.
- **Les lecteurs d'écran**, à l'arbre, aux deux plateformes : « Trouve un bento. » en titre, le champ
  « Chercher un pseudo ou un titre » et sa croix « Effacer la recherche », chaque puce « Chercher
  Breaking Bad, présent dans 5 bentos », « Comptes » en titre, chaque ligne « Voir le bento de
  @theo.pixel » ; ni « Recherche » ni « Voir » ne se disent.
- **Vu en passant, la logique d'avant** : un compte à plusieurs bentos donne une ligne par bento, sans
  dire lequel (« @theo.pixel » trois fois) ; c'était déjà le cas, D5 le garde.
- **Aucun autre écran ne change**, contre les séries du lot 2, deux séries de la tête, aux trois
  appareils : le composer, La table, Notifs, le profil, les réglages, les crédits, la page d'un compte
  et une édition. Seuls bougent les heures relatives (« il y a 19 h » devenu « hier »), le compteur
  de visites de la page d'un compte, que chaque série fait monter (15, 17, puis 18 visites), et le
  bruit connu des photos du composer au Pixel 8. En ligne, `Screen` ne réserve rien.
- **La CI rejouée en local** sur l'arbre du lot 3, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 220, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.4 Lot 4 · fait le 30 novembre 2026

- **La page d'un compte au design** (`app/u/[pseudo].tsx`, que l'onglet Profil rend aussi), sa logique
  intacte (D5) : une page qui défile sur le fond clair, la `TopBar` posée dessus, sans fond tant que
  rien ne défile et l'avatar entier dessous (D8), puis opaque, le pseudo pour titre et un filet
  (`r02`) ; le crayon et la roue dans l'onglet, le retour et « Options pour @… » en route. Le
  `ProfileHeader` : le nom devant la date, qui garde ses deux formes (D16), les réseaux, les nombres
  accordés et leurs liens, les deux boutons, « Modifier » et « Partager », « Suivre », « Abonné » ou
  « Demandé », ou « Compose le tien », et « Préparation… » le temps de l'image (`u06`). Puis le
  plateau en `feed` (`PostPlate`, sorti de `Post`, son étiquette gardée, D21), la barre d'actions du
  fil (`useBentoActions`), « Pourquoi ces choix », « Succès » et « Tes autres bentos » ou « Ses
  autres bentos » en `Post`, l'en-tête de chacun disant le bento (D2).
- **La bande des bentos** (D2) en `Chip` sous les deux boutons, « Bento principal » puis ses
  éditions et ses autres bentos ; rien tant que le compte n'en a qu'un.
- **Les pourquoi** : sur son profil sans pourquoi, la carte de `r02`, Popy « intello » et « Écrire
  mes pourquoi » ; avec, ses `WhyEntry` et « Modifier » ; chez un autre, ses `WhyEntry` et leur
  menu, « Masqué par l'équipe » gardé. **Les succès** en `Achievements`, la Popy de chaque médaille
  sur sa teinte (D18).
- **Les états** au gabarit du guide (D10), leurs textes d'aujourd'hui : le chargement en os (l'avatar,
  le pseudo, la date, le plateau), « Bento introuvable », « Rien en ligne », « Connexion perdue » et
  « Réessayer » en `EmptyState` ; sans bento publié, `r03` : l'avatar, « @… », « Pas encore
  publié » et « Reprendre mon bento ». Les libellés lus d'avant restent (« Réessayer de charger le
  bento de @… », « Reprendre mon bento dans le composer »), par une option nouvelle d'`EmptyState`.
- **La barre d'onglets sous la page poussée** (D7, D22) : `RouteTabBar`, la `TabBar` du design
  branchée sur le routeur, l'onglet d'où l'on vient actif (`originTab`, testé, qui cherche les
  onglets sous la route `__root` dont expo-router enveloppe l'app) ; toucher un onglet referme les
  écrans poussés et l'ouvre. Les routes des onglets passent dans `tab-routes.ts`, que la barre des
  onglets lit aussi.
- **Les lecteurs d'écran** : la date en toutes lettres, « Léa, bento publié le 28 septembre 2026 »,
  « sept. » pouvant s'entendre « sept » (une option nouvelle de `ProfileHeader`, comme l'ancienne
  page) ; la barre du haut lue d'abord, et la ligne avant le bouton d'Instagram : iOS range les
  éléments par position, la page commence donc sous la barre et la ligne est aussi haute que le
  bouton, sans que rien ne bouge à l'écran.
- **Retirés de l'écran** (D17) : l'ancien en-tête, ses hauteurs et ses plafonds, la grille,
  `YellowBg`, Extenda et Bungee ; les modules qu'il était seul à employer partent au lot 7, avec les
  autres retraits. `font-scaling.test.ts` (D19) : la page vérifiée passer par le `Text` du design,
  l'onglet Profil sorti de la liste des fichiers à textes, les seuils d'Extenda (8 à 5) et de ses
  capitales (15 à 14), une grille de moins (`FeedPost`, que plus rien n'affiche).
- **Contre `r01`, `r02`, `r04`, `r05`, `u04` et `u06`**, au 17 Pro : chaque position tombe à 3 points
  au plus de la maquette, l'avatar entier (D8), la bande en plus pour un compte à plusieurs bentos.
  **`r03` et `r06`** au Pixel 8, par une session dont le profil n'a pu se lire, pile débranchée :
  la même branche qu'un compte sans pseudo, `r03` à 1 point de la maquette.
- **Aux grandes tailles** : à 135 % et au-delà de 200 % à l'iPhone SE, à 1,3 et 2,0 au Pixel 8, la date
  et les nombres passent à la ligne, les deux boutons l'un sous l'autre, les médailles en colonnes,
  rien ne se coupe en son milieu.
- **Vu en passant** : le §7 écrivait « S'abonner », la maquette et le code disent « Suivre » ; corrigé.
- **Aucun autre écran ne change**, contre les séries du lot 3, deux séries de la tête, aux trois
  appareils : le composer, La table, Trouver, Notifs, les réglages et les crédits, barre d'onglets
  comprise, identiques au pixel ; seuls diffèrent les trois écrans de profil (le sien, la page d'un
  compte, une édition). Entre deux séries de la même tête, le bruit tient en 28, 8 et 13 pixels
  pâles, aucun franc.
- **La CI rejouée en local** sur l'arbre du lot 4, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 223, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.5 Lot 5 · fait le 30 novembre 2026

- **Les options d'une page** (`r07`) : l'`ActionSheet` du design, « Signaler ce bento » (drapeau),
  « Signaler @… » (avertissement), « Bloquer @… » en rouge, ou « Débloquer @… ». **Bloquer**
  (`r08`) : le `Dialog` du design, Popy « énervé », son texte mot pour mot (D4), « Bloquer » en danger
  et « Annuler », le retour haptique d'avertissement à l'ouverture, puis le toast et le retour
  d'aujourd'hui. Ce qu'ouvre une option attend que le menu soit sorti, et le départ de la page que
  la boîte le soit (`onHidden`, ajouté à l'`ActionSheet` et au `Dialog`) : iOS refuse une fenêtre
  présentée pendant qu'une autre se ferme.
- **Signaler** (`r09`, D12, D13) : une `Sheet` pleine dans une route transparente, comme la recherche
  d'une case ; le titre selon la cible (« Signaler le bento de @… », « Signaler @… », « Signaler ce
  commentaire », « Signaler ce pourquoi ») ; les six motifs en `RadioRow` d'une `List`, le détail en
  `TextField` multiligne, « Envoyer » actif dès un motif ; la feuille redescend et le merci se dit en
  toast sur la page qu'on retrouve. Le clavier levé, la feuille défile jusqu'au champ, qui passait
  sinon sous son pied. Le menu d'un pourquoi passe au design et y mène ; les commentaires, encore une
  modale jusqu'au lot 6, ont leur propre hôte de toasts, pour que le merci s'y voie.
- **« Ils ont les mêmes goûts »** (`r10`) : la `TopBar` au grand titre, « que ce bento », « que @… »
  ou « que toi », une `AccountRow` par compte, l'item en commun et la catégorie du plus rare
  (`CATEGORY_BY_ID`), la ligne lue d'une traite avec tous ses items ; les états du guide, leurs textes.
- **Abonnés et abonnements** (`r11` à `r13`) : la `TopBar` au pseudo, les `Tabs` et leurs nombres, une
  `AccountRow` par compte ; sur sa propre liste, « 2 demandes » en sur-titre, **« Accepter » et
  « Refuser » sur la ligne**, un filet et « Abonnés », puis « Retirer », confirmé par un `Dialog`
  (D11), Popy « gêné ». Les réponses restent optimistes ; la liste vide dit « Personne ne te suit
  encore. » en `EmptyState`.
- **Les demandes** (`r14`, `r15`) : « Demandé » et le toast « Demande envoyée à @… » ; « Demandé » ou
  « Abonné » ouvrent l'`ActionSheet` du design, « Annuler la demande » ou « Ne plus suivre @… » en
  rouge, sans confirmation ensuite, comme aujourd'hui.
- **Trois défauts trouvés et corrigés** : le trait de l'onglet actif des `Tabs` glissait de 10 à 14
  points vers la gauche, `left: '50%'` se lisant sur sa largeur sans ses marges (La table l'avait
  depuis le lot 2 : 124 points contre 135 sur `t01`, 138 désormais) ; en mode défilant, à 200 %, les
  `Tabs` prenaient la moitié de l'écran au-dessus d'une liste, un `ScrollView` grandissant par défaut ;
  et un toast se posait sur la barre d'onglets que porte la page d'un compte depuis le lot 4, l'hôte
  des toasts ne la connaissant que sous les onglets (`showsTabBar`, testé).
- **Plus d'`Alert.alert`** sur la page d'un compte ni dans les abonnés ; restent ceux des commentaires,
  refaits au lot 6, et des écrans du 34.
- **Contre `r07` à `r15`**, au 17 Pro et au SE : chaque position tombe à 2 points au plus de la
  maquette, une fois resserrés le contenu de la feuille (20 points de marge en trop) et le bloc des
  demandes (6 à 10 points trop bas). **Le parcours entier** joué sur la pile locale : bloquer puis
  débloquer, signaler un bento (le signalement enregistré), demander, annuler, redemander depuis le SE
  et le Pixel, accepter, retirer et refuser au 17 Pro ; la base rendue ensuite à son état de départ.
- **Aux grandes tailles** : à 200 % au SE et à 2,0 au Pixel, le titre de la feuille sur trois lignes,
  les motifs et les lignes de compte à la ligne, les onglets qui défilent.
- **Les lecteurs d'écran** : chaque ligne des mêmes goûts dit le bento et tous ses items, les onglets
  leur nombre et leur rang, la feuille son titre, ses six motifs (boutons radio au Pixel) et son
  champ ; « Envoyer » inactif avant un motif.
- `font-scaling.test.ts` (D19) : l'écran des mêmes goûts vérifié sans texte à lui, les seuils
  d'Extenda (5 à 3) et de ses capitales (14 à 10), les deux listes étant passées au design.
- **Les autres écrans**, contre les séries du lot 4, deux séries de la tête, aux trois appareils : seul
  change le trait des onglets de La table, recentré. Le reste vient des données du parcours : le
  succès « Premier abonné » de @bento43 dans Notifs et son badge, deux visites de plus sur son
  profil ; ces séries deviennent la référence du lot 6.
- **La CI rejouée en local** sur l'arbre du lot 5, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 224, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.6 Lot 6 · fait le 30 novembre 2026

- **Les commentaires** (`s01` à `s03`, D13) : une `Sheet` de 82 % sur la page, dans une route
  transparente, « Commentaires » ; les `Comment` du design, auxquels s'ajoutent l'avatar qui mène au
  profil de l'auteur et « Masqué par l'équipe » d'un commentaire masqué (D5) ; « Voir les
  précédents » ; au pied, le `CommentComposer`, le compteur sous les 30 derniers caractères et
  l'erreur sous le champ, ou la `PromptCard` de l'étape à franchir, « Publie ton bento… » d'abord,
  puis « Garde ton compte… », Popy content ou intello. Le menu d'un commentaire en `ActionSheet`
  (« Signaler ce commentaire », « Bloquer @… », « Supprimer »), « Supprimer » et « Bloquer »
  confirmés par un `Dialog` (D11), Popy gêné ou énervé : plus aucun `Alert.alert` dans les écrans
  du 33. Les états du guide : chargement, vide, fermé, erreur. Le clavier levé, les derniers
  commentaires restent en vue.
- **Tes pourquoi** (`s04`, D13, D14) : une `Sheet` pleine dans une route transparente, un `WhyField`
  par case remplie, les six, le lieu compris ; des champs d'une ligne, comme la maquette, le retour du
  clavier passant au suivant ; le compteur sous les 20 derniers caractères, « N de trop » en erreur
  au-delà, « Masqué par l'équipe » sous son champ ; « Enregistrer » actif dès une modification, la
  feuille redescendue une fois tout enregistré. Le champ actif remonte en vue au-dessus du clavier.
  `WhyField` prend de `TextField` ce qu'il faut pour cela (clavier, aide, référence).
- **L'écart de la feuille** : 16 entre deux enfants (`.mbp-sheet__body`), qu'un séparateur rend dans la
  liste des commentaires ; il manquait 15 points entre deux commentaires.
- **Un défaut trouvé et corrigé** : le menu d'un commentaire et celui d'un pourquoi se lisaient avant
  eux, remontés de 10 et 8 points pour s'aligner sur leur première ligne ; l'avatar et le texte
  commencent désormais aussi haut, sans rien bouger à l'écran (la cause du lot 4 : iOS range les
  éléments par position).
- **Contre `s01` à `s04`** : `s01` au 17 Pro, dont le compte est anonyme ; `s02` au Pixel, son bento
  dépublié le temps d'une capture ; `s03` au SE, son compte gardé par « Garder mon compte », le code
  lu dans Mailpit sans être affiché ; `s04` au 17 Pro. Chaque position tombe à 3 points au plus de la
  maquette. **Les parcours** : écrire, envoyer puis supprimer son commentaire au SE ; signaler un
  commentaire d'autrui, la feuille « Signaler ce commentaire » par-dessus les commentaires et le
  merci en toast sur eux ; écrire et enregistrer un pourquoi, lu ensuite sur la page. La base locale
  rendue à son état, hormis le compte du SE, gardé désormais.
- **Aux grandes tailles** : à 200 % au SE et à 2,0 au Pixel, les commentaires vont à la ligne, le champ
  et « Envoyer » s'empilent, l'invitation reste lisible, les champs des pourquoi tiennent.
- **Les lecteurs d'écran** : chaque commentaire lu d'une traite, son auteur en lien avant lui, son menu
  après ; les six champs des pourquoi nommés par leur case (« Pourquoi Lieu, Japon »), aux deux
  plateformes. Relu sur une feuille ouverte à neuf : un champ qu'un rechargement à chaud fait passer
  de plusieurs lignes à une seule perd son libellé sur iOS jusqu'au remontage.
- **Aucun autre écran ne change**, contre les séries du lot 5, deux séries de la tête, aux trois
  appareils : seuls bougent une heure relative dans Notifs, le bruit connu des photos du composer au
  Pixel 8 et 13 pixels pâles de La table au SE.
- **La CI rejouée en local** sur l'arbre du lot 6, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 224, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.7 Lot 7 · fait le 30 novembre 2026

- **Les retraits** (D17) : vingt-neuf fichiers partent avec leur dernier emploi, trouvés par une
  analyse des imports depuis les écrans, export par export (les index des dossiers gardaient vivant
  ce que plus rien n'affichait). L'ancienne grille, `BentoGrid`, `Tile`, `EmptyTile` et
  `BentoBoxSkeleton`, avec ses règles (`tile-text`, `tile-title`, `tile-pending`, `geometry`,
  `cases`, `categories`) ; le modèle de l'ancienne page publique (`public-layout`) ; le fil d'avant,
  `FeedPost`, `FeedPostHeader`, `FeedLabel`, et sa barre, l'ancienne `ActionBar` ; l'ancien
  `ActionSheet` ; `SegmentPills` ; le `Sticker` des primitives (D21) ; `TabIcons`, `PageTitle` et
  `Pagination`, que la D15 du 31 gardait pour les 32 et 33 ; le relais mobile de `PALETTES`, son
  paquet restant pour la landing. Restent `TilePulse` au composer, `YellowBg`, `StampButton` et
  `TopChip` pour le 34, et `OfflineBanner`, refait sur le `Banner` du design au lot 3.
- **Ce qui en survivait** : la donnée d'une case, `TileData`, quitte le composant pour
  `lib/tile-data.ts`, avec `BentoItems` ; `ribbon.ts` devient `sticker.ts`, sans les rubans, sa règle
  de priorité gardée et testée ; `feed/layout.ts` ne garde que la largeur du plateau de La table ; le
  plafond des cases d'avant, `TILE_MAX_FONT_MULTIPLIER`, part ; `paletteKeyForItem` se prend au
  paquet.
- **Les tests** (D19) : ceux des modules retirés partent avec eux, de 1 224 à 1 089 côté mobile ;
  `font-scaling.test.ts` perd les cases d'avant et ses seuils d'Extenda (3 à 1) et de ses capitales
  (10 à 5, et 6 à 3 pour celles qui portent des accents), ne restent que les écrans du 34 ;
  `box-layouts.test.ts` garde la table des dispositions, que la page web et l'aperçu d'un lien
  dessinent toujours, les nombres de l'ancienne grille écrits en clair.
- **Un défaut trouvé et corrigé, les retours haptiques** : les écrans du 33 jouaient encore ceux
  d'avant, un impact léger sur le cœur et sur une puce de Trouver, rien sur les onglets, alors qu'un
  écran refait adopte ceux du guide avec son chantier (D11 du 30) : l'impact moyen du cœur à chaque
  appui, « erreur » si l'écriture échoue, une sélection légère sur une puce de Trouver et au
  changement d'onglet de La table et des abonnés, rien en retouchant l'onglet courant.
  `tapFeedback` et `failureFeedback` partent avec leur dernier emploi. « Suivre » ne joue rien, comme
  avant, le guide ne lui en donnant aucun (§17).
- **DoD 11** : plus aucun écran du 33 n'emploie Bungee, Extenda hors des cases, `YellowBg`,
  `StampButton` ni `TopChip` ; seuls les écrans du 34 les gardent.
- **La recette d'ensemble** (§13), sur l'arbre final et la pile locale. **Les parcours** au 17 Pro :
  La table rafraîchie puis déroulée jusqu'à « C'est tout pour l'instant », épisodes compris ;
  Trouver par pseudo (« Voir le bento de @lea.cine, Léa ») et par titre (trois lignes « … qui a
  Breaking Bad dans sa case série ») ; aimer puis retirer son cœur sur le bento de @lea.cine,
  « J'aime, 4 » passé à 5 puis revenu, la ligne écrite puis effacée en base ; signaler @lea.cine
  puis un de ses pourquoi, les deux signalements enregistrés avec leur motif, le merci en toast ;
  bloquer depuis la page, puis débloquer depuis les réglages. Les lots 2 à 6 avaient joué le reste,
  s'abonner, demander, annuler, accepter, refuser, retirer, commenter, supprimer, écrire ses
  pourquoi, signaler un bento et un commentaire. La base locale rendue à son état.
- **Les arbres relus d'un trait** aux deux plateformes, sur les neuf écrans du 33 (La table,
  Trouver, le profil, la page d'un compte, les mêmes goûts, les abonnés, les commentaires, « Tes
  pourquoi », le signalement) : en français, aucun contrôle sans nom. Au Pixel ne ressortent que
  la croix de l'avertissement LogBox du développement et le « busy » d'un chargement, l'émulateur
  étant réglé en anglais.
- **Les écrans du 33 contre le lot 6**, trois séries de la tête aux trois appareils, la dernière
  sur l'arbre final : identiques au pixel, hors une heure relative de Notifs et 41 pixels pâles au
  composer. Dans les deux premières, la deuxième rangée du plateau de @lea.cine avait au Pixel un
  pixel de moins ; l'écart va et vient d'une série à l'autre sur le même code, et la page ouverte
  directement est identique au pixel, écran entier, à celle de l'arbre du lot 6 servi à nouveau :
  il tient à ce que la série a ouvert avant elle, pas au code.
- **Les autres écrans**, contre la base du 33, la tête du 32 (`d6b0b33` ; la PR #119 n'étant pas
  fusionnée, `main` n'a pas le 32), servie depuis une copie, deux séries de chaque côté aux trois
  appareils : le composer, la recherche d'une case, Notifs, les réglages et les crédits identiques
  au pixel, barre d'onglets comprise. Seuls changent l'écran resté sous la feuille de recherche,
  une page d'un compte refaite par le 33, qui teinte le voile et le clavier translucide, la feuille
  elle-même identique ; et l'avertissement LogBox du démarrage à froid au Pixel, dans une série de
  la base (§17). Hors connexion, le bandeau (D9) n'est pas repris ici, vu au lot 3.
- **La part du 29** (`UX-29-RECETTE-DE-SORTIE.md`) : aucun point nouveau ; les retours haptiques en
  3-a ; le fil refait en 2-a et 2-b ; le bandeau du design en 2-c ; la ligne de date en 8-e ; la
  case Créateur vide, un cadre sans texte qui ne peut plus déborder, en 13-a ; l'onglet Profil
  refait en 21-d ; la voix de La table, de Trouver, des profils, des listes et des feuilles en
  11-a. Sa ligne de la refonte tient le 32 et le 33 faits.
- **La CI rejouée en local** sur l'arbre du lot 7, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 089, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

## 15. Definition of Done

| # | Point | État |
| --- | --- | --- |
| 1 | `t01` à `t07`, `r01` à `r15`, `s01` à `s04`, `u04`, `u06` identiques à leur PNG au simulateur et à l'émulateur, tenus à 130 et 200 % jusqu'à l'iPhone SE | ✅ lots 2 à 7 : les 26 écrans et `u04`, `u06`, à 3 points au plus de leur PNG, tenus au SE au-delà de 200 % et au Pixel 8 à 2,0 ; au lot 7, l'arbre final identique au pixel à celui du lot 6, aux trois appareils |
| 2 | Les composants sociaux et la densité `feed` au catalogue, à leurs mesures | ✅ lot 1 : contre les aperçus au 17 Pro, tenus au SE au-delà de 200 % et au Pixel 8 à 200 % |
| 3 | La logique inchangée : fil, recherche, abonnements, commentaires, pourquoi, signalements, blocage, visites | ✅ lots 2 à 6 : le fil, ses pages, ses épisodes, son filtre, son erreur et ses états vides ; la recherche ; la page d'un compte, ses visites, ses mêmes goûts, ses abonnés, son partage, ses pourquoi, ses succès et ses autres bentos ; les abonnements, les demandes, le retrait, le blocage et le signalement ; les commentaires, leurs étapes, leur menu, et l'écriture des pourquoi |
| 4 | « Accepter » et « Refuser » sur la ligne, comme « Retirer » | ✅ lot 5 (`r13`) |
| 5 | Les comptes à plusieurs bentos, leur bande et leur liste (D2) | ✅ lot 4 : la bande en `Chip`, la liste en `Post` |
| 6 | L'épisode du podcast à la carte du design, son contenu gardé (D3) | ✅ lot 2 |
| 7 | Le bandeau hors connexion du design partout (D9) | ✅ lot 3 : à la racine, réservé par `Screen`, `YellowBg` et les modèles |
| 8 | Plus aucun `Alert.alert` dans les écrans du 33 ; signaler chaque cible par la même feuille | ✅ lots 5 et 6 : plus aucun `Alert.alert` dans la page d'un compte, les abonnés et les commentaires ; une seule feuille pour les quatre cibles |
| 9 | Les lecteurs d'écran en français, les posts et les lignes annoncés en entier | ✅ lots 2 à 7 : La table, Trouver, les profils, les listes, le signalement, les commentaires et les pourquoi, à l'arbre, aux deux plateformes ; au lot 7, les neuf écrans relus d'un trait, en français, aucun contrôle sans nom |
| 10 | Les autres écrans inchangés au pixel, hors le bandeau | ✅ lots 2 à 7 : chaque lot contre le précédent, aux trois appareils ; au lot 7, le composer, la recherche d'une case, Notifs, les réglages et les crédits identiques au pixel à la base du 33, la tête du 32 |
| 11 | `BentoGrid`, `Tile`, `EmptyTile`, `BentoBoxSkeleton`, l'ancien `ActionSheet`, `SegmentPills` retirés ; Bungee, Extenda hors des cases et `YellowBg` sortis des fichiers du 33 | ✅ lots 2 à 7 : les écrans du 33 sortis de `YellowBg`, d'Extenda et de Bungee ; au lot 7, vingt-neuf fichiers retirés, ces six-là compris, avec le fil, la barre et la feuille d'avant (D17) |
| 12 | Les tests de règles verts, la CI rejouée en local, verte | ✅ lots 1 à 7, chaque lot sur son arbre ; au lot 7, lint et typage 8 sur 8, tests (mobile 1 089, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65 |

## 16. Décisions

| # | Décision | Pourquoi |
| --- | --- | --- |
| **D1** | **La pastille « Recherche » reste une étiquette décorative**, cachée aux lecteurs d'écran, sans rôle | Rendue par Clément en QCM, l'option recommandée. C'est déjà le cas aujourd'hui (`TopChip`, une vue). Un bouton de 32 points sans action serait annoncé pour rien ; la même règle vaudra pour « Notifications » au 34 |
| **D2** | **Les comptes à plusieurs bentos gardent leur bande et leur liste** : la bande en `Chip` sous les boutons de l'en-tête, « Ses autres bentos » en `Post` sous les succès | Rendue par Clément en QCM, l'option recommandée. La maquette ne dessine qu'un compte à un bento ; le 21 (D1, D2) veut les autres bentos en entier. Au 24/10, aucun compte de production n'en avait plus d'un |
| **D3** | **La carte d'un épisode prend le dessin du design et garde son contenu** : fond `wasabi-300`, contour, « S2 · E4 », plus la vignette, le titre, la durée et le lien | Rendue par Clément en QCM, l'option recommandée. `t02` ne dessine que le fond et la pastille ; sans titre, un épisode ne se reconnaît qu'à son numéro |
| **D4** | Le message de blocage garde « depuis tes réglages » | La liste « Comptes bloqués » existe dans `app/settings.tsx`, avec « Débloquer » ; le point que la roadmap laissait à trancher tient à la maquette, qui ne dessine pas les réglages réels. Le 34 la dessine |
| **D5** | La logique ne bouge pas ; seul le dessin change | « Aucune fonctionnalité ne change » (le dossier), comme la D16 du 32. Elle est testée et le fruit de recettes |
| **D6** | `feed` partout ; `mini` n'est pas construite | Aucun des 75 écrans n'emploie `mini`, et D2 garde les autres bentos en `Post` |
| **D7** | Les profils sous la barre d'onglets, `u04` et `u06` compris ; les listes, les feuilles et le signalement sans elle | La D4 du 31. `u04` et `u06` la masquent, mais ce sont les mêmes profils |
| **D8** | L'avatar de l'en-tête entier, le reste aux positions du PNG | La maquette le rogne de 18 points sous une barre opaque, un effet du canevas : l'aperçu de `ProfileHeader` le montre entier |
| **D9** | Le `Banner` « offline » du design remplace la bande rouge, partout, dans le flux | `t07` ; le `Banner` est fait pour pousser l'écran (le guide). Il garde la réserve de place et l'annonce d'aujourd'hui. Il change aussi les écrans du 34, comme le 31 a changé la barre partout |
| **D10** | Les états que la maquette ne dessine pas suivent le guide : `Skeleton`, `EmptyState`, une erreur en place ; leurs textes d'aujourd'hui | Chargement, vide et erreur n'ont aucun écran au 33 ; le guide en donne les gabarits |
| **D11** | Plus d'`Alert.alert` : « Bloquer », « Retirer » et « Supprimer » en `Dialog` ; « Annuler la demande » et « Ne plus suivre » en `ActionSheet`, sans `Dialog` ensuite | `r08`, `r15` ; le README de `Dialog` cite « retirer ». Comme la D10 du 32 pour les demandes |
| **D12** | Une seule feuille de signalement pour un bento, un compte, un commentaire et un pourquoi, son titre selon la cible ; le merci en toast | `r09` ne dessine que le bento. Les six motifs d'aujourd'hui sont déjà ceux de la maquette. Le toast sortait sous une modale iOS ; la feuille se rend dans la page (D13) |
| **D13** | Commentaires, pourquoi et signalement en `Sheet` sur la page, par une route transparente | La D9 du 32 pour la recherche d'une case, éprouvée : `s01` à `s04` et `r09` sont des feuilles |
| **D14** | Les pourquoi : six champs, le compteur et « Masqué par l'équipe » gardés | `s04` oublie le lieu et le compteur ; la limite de 120 caractères est en base |
| **D15** | Dans une petite case, le titre ne passe pas sous la puce | La D7 du 32 ; le PNG `t01` montre le chevauchement que le 32 a retiré |
| **D16** | Les nombres d'un profil : abonnés si les abonnements sont ouverts, visites si affichées, mêmes goûts dès un compte en commun ; accordés au nombre | Les règles d'aujourd'hui (8, 20, 23) ; la maquette écrit « 1 mêmes goûts » |
| **D17** | `BentoGrid`, `Tile`, `EmptyTile`, `BentoBoxSkeleton`, l'ancien `ActionSheet`, `SegmentPills`, `FeedPost` et ses voisins, `OfflineBanner` partent avec leur dernier emploi ; `TilePulse` reste au composer ; le relais mobile de `PALETTES` part, son paquet reste pour la landing. Au lot 7, partent avec eux `TabIcons`, `PageTitle` et `Pagination` (D15 du 31), le `Sticker` des primitives (D21), `tapFeedback` et `failureFeedback` ; `OfflineBanner`, refait au lot 3 sur le `Banner` du design, reste | La D13 du 30 : une primitive part avec son dernier emploi. `YellowBg`, `StampButton`, `TopChip` restent pour le 34 |
| **D18** | L'avatar d'un compte se tire de son Popy (`popyKeyFor`, `popyTint`), partout | Déjà le cas de la barre d'onglets ; une seule source |
| **D19** | `font-scaling.test.ts` et `accessibilite.test.ts` se réécrivent avec les écrans | Leurs seuils comptent les textes d'aujourd'hui ; les écrans passent au `Text` du design. Comme au 32 |
| **D20** | `AccountRow` à 48, le texte saisi d'un commentaire en `text-primary` | Le code du dossier et ses PNG posent 48 ; la règle qui laisse le texte en tertiaire ne vise que l'exemple |
| **D21** | **Les étiquettes d'un post restent, dans le `Sticker` du design**, au coin du plateau, droites : « Invité » en encre, le titre d'une édition en jaune, « Coup de cœur » en riz, une seule, dans l'ordre d'aujourd'hui (`stickerFor`) ; le cadre épaissi part | Rendue par Clément en QCM le 29 novembre, l'option recommandée. La maquette n'en dessine aucune ; « Invité » est la seule information qu'un lecteur ne peut déduire de rien. En production : 32 bentos publiés, 3 coups de cœur, aucun invité ni aucune édition. Droites et non penchées : une longue édition descendait sinon sur la question de la grande case, à l'iPhone SE |
| **D22** | **La page d'un compte, poussée sur les onglets, porte leur barre elle-même** (`RouteTabBar`) : l'onglet d'où l'on vient actif ; toucher un onglet referme les écrans poussés et l'ouvre | La D4 du 31 : aucune route ne bouge. Une pile par onglet aurait déplacé toutes les adresses des profils (liens partagés, notifications, listes) au lot 4 ; la barre portée rend le même écran que `r04`. Seule différence : un onglet quitté ne garde pas le profil ouvert sur lui |

## 17. Suivis

- **Le 34 dessine la liste des comptes bloqués** dans ses réglages (D4), et la pastille
  « Notifications » suit D1.
- **L'écriture inclusive du `Dialog` de blocage** (« cet utilisateur », « Il ») : le
  guide la demande, la maquette ne la suit pas ; à revoir avec Rob, le texte restant
  celui de la maquette jusque-là.
- **Une passe web après la sortie** (D1 du 32).
- **Un retour haptique pour « Suivre »** : le guide n'en donne aucun, et le bouton n'en
  jouait pas avant ; il n'en joue toujours pas (lot 7). À voir avec Rob, si l'on veut
  sentir un abonnement.
- **La licence d'Extenda** pour une app mobile : Clément (tâche 12 ter).
- **« Can't perform a React state update on a component that hasn't mounted yet »**, vue au Pixel 8
  au démarrage à froid (lot 1) : sa source est connue, `useLinking.native.js:127` d'expo-router
  (`url.then`), relevée au lot 1 du 31 et au lot 2 du 32 ; une course au lancement, pas une
  régression des lots. Elle couvre le bas des captures du Pixel : la masquer dans les comparaisons.
