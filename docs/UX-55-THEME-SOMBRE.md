# Chantier 55 · Le thème sombre

> Spécification écrite le 15 décembre 2026, à partir du code de `main`
> (`a6766c6`) et de deux essais forcés sur la version web, retirés ensuite.
>
> **La demande**, reçue sur le Discord et jugée « très pertinente aussi bien
> pour l'app mobile que web » par Clément : un thème sombre, réglable.
>
> **Arbitré par Clément le 15 décembre 2026**, quatre planches à l'appui : il
> part avec la 2.5 (D1), l'app suit le téléphone au départ (D2), les écrans
> jaunes et les cartes colorées gardent leurs couleurs (D3), le réglage tient en
> trois lignes (D4). Les autres décisions du §2 sont prises à l'option
> recommandée, « à relire ».
>
> Cf. [le chantier 30](./UX-30-SOCLE-DESIGN-SYSTEM.md) pour les couleurs des
> deux thèmes, [le 51](./UX-51-VERSION-WEB.md) pour la version web et
> [le 49](./UX-49-SORTIE-2-5.md) pour l'ordre de la sortie.

---

## 1. Intention

Ouvrir l'app le soir sans être ébloui, et ne pas être la seule app claire d'un
téléphone réglé en sombre. La marque, elle, ne change pas de couleur : le jaune
reste jaune, les bentos, les Popys et les vignettes aussi.

## 2. Décisions

| N°  | Décision                                                                                                                                                                                                             | Statut          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| D1  | Il part avec la 2.5. Sur une version native plus ancienne, l'app reste claire et le réglage ne se montre pas, même si elle reçoit ce code par une mise à jour à distance.                                            | Clément, 15/12  |
| D2  | Au départ, l'app suit le téléphone, ou le navigateur sur la version web.                                                                                                                                             | Clément, 15/12  |
| D3  | Les écrans jaunes (premier lancement, app bloquée, page introuvable, podcast, capsule, code, échange conclu) et les cartes colorées (article, épisode, sondage) gardent leurs couleurs claires dans les deux thèmes. | Clément, 15/12  |
| D4  | « Apparence », première section des Réglages, trois lignes : « Comme le téléphone », « Clair », « Sombre ». Sur la version web, « Comme l'appareil ».                                                                | Clément, 15/12  |
| D5  | Le choix vaut pour l'appareil, pas pour le compte : il reste après une déconnexion, et ne s'envoie nulle part.                                                                                                       | prise, à relire |
| D6  | Les images partagées (le bento, une boîte, une vignette) sont les mêmes dans les deux thèmes.                                                                                                                        | prise, à relire |
| D7  | Les résultats d'un sondage gardent des lignes claires : leurs barres jaunes et rouges passent sous le texte, qu'un texte crème rendrait illisible.                                                                   | prise, à relire |
| D8  | Le site `bento-pop.com` ne change pas : il a ses propres couleurs.                                                                                                                                                   | prise, à relire |
| D9  | La version web porte le thème dès sa première mise en ligne après la fusion, sans attendre la 2.5 des stores : il n'y a pas d'ancienne version d'un site.                                                            | prise, à relire |

## 3. Comment ça marche

- **Le choix** vit dans `src/state/appearance.ts`, gardé sur l'appareil sous
  `bp_appearance`. Une valeur absente ou inconnue vaut « Comme le téléphone ».
  Les règles, sans React, sont dans `src/lib/appearance.ts` et ont leurs tests.
- **La racine** attend cette lecture derrière l'écran de lancement, jaune dans
  les deux thèmes : aucun écran ne s'affiche clair puis sombre. Elle passe le
  thème à `ThemeProvider`, que tous les écrans lisent déjà.
- **Ce que dessine le téléphone** (clavier, alertes, feuille de partage) suit le
  choix par `Appearance.setColorScheme`. Cela demande `userInterfaceStyle:
automatic` dans `app.json`, un réglage **inscrit dans la build** : c'est la
  raison de D1.
- **Les écrans jaunes** repassent en clair à un seul endroit, dans `Screen` pour
  `tone="brand"`. Ils redemandent aussi des icônes noires à la barre d'état, que
  le thème sombre passe en blanc.
- **Les feuilles et les boîtes de dialogue** ont, en sombre, un fond plus clair
  que la page, de la couleur des boutons et des champs en creux. `Layer` et
  `Dialog` passent leur contenu dans `<SheetTheme>`, qui creuse ces pièces d'un
  cran. Une feuille qui lit ses couleurs avant eux prend `onSheet(useTheme())`.
- **L'heure et la batterie** se lisent en blanc sur les écrans sombres, en noir
  sur les jaunes : c'est `Screen` qui le demande. La page du captcha, une
  WebView, remettait la couleur de son ouverture sur iPhone : toute WebView de
  l'app porte `autoManageStatusBarEnabled={false}`.
- **La barre du bas d'Android** ne prend ses couleurs qu'à l'ouverture de l'app.
  Le greffon `plugins/with-navigation-bar-theme.js` ajoute à l'activité de quoi
  suivre le thème ensuite, visible surtout sur les téléphones à trois boutons.
- **Les cartes colorées** s'enveloppent dans `<ThemeProvider scheme="light">`,
  leur ombre restant celle de la page. Le mini-lecteur aussi, jaune lui-même.
- **La page du navigateur** (`public/index.html`) prend le fond, la barre de
  défilement, la couleur de la barre d'adresse et le contour du clavier du thème
  par `data-theme` sur `<html>`, posé par l'app. Avant l'app, elle suit
  `prefers-color-scheme`.

**Pour un nouvel écran** : lire ses couleurs dans `useTheme().colors`, jamais
dans `palette`, sauf pour une surface dont la couleur ne change pas de thème.
Une telle surface s'enveloppe dans `<ThemeProvider scheme="light">`, sinon ses
textes passent en crème. Ne pas lire `useTheme()` au-dessus d'un
`<Screen tone="brand">` pour peindre ce qu'il contient.

## 4. Vérifié le 15 décembre 2026

Sur une base locale, jamais la production.

| Quoi                                | Résultat                                                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le clair ne bouge pas               | 48 captures au pixel, à 390 et 1440 px, avant et après : seuls les Réglages changent, de leur nouvelle section. Le reste tient dans l'écart de deux captures de la même version.        |
| Le sombre se lit                    | 923 textes et icônes mesurés à 390 px. Sous le seuil : les titres blancs sur photo et ce qui se trouve derrière un voile, comme en clair.                                               |
| Image partagée                      | Les deux fichiers sortis de l'iPhone, en clair et en sombre, sont identiques au pixel.                                                                                                  |
| Navigateurs                         | Chrome, Safari et Firefox (leurs moteurs) : suivi de l'appareil page ouverte, choix gardé au rechargement.                                                                              |
| iPhone 17 Pro simulé, app de sortie | Suivi du téléphone app ouverte, choix gardé après relance, barre d'état, clavier, feuille de partage ; ouverture filmée, du jaune au sombre sans passer par le clair.                   |
| Android 17 émulé, app de sortie     | Mêmes gestes, plus la barre du bas, en gestes et à trois boutons. Le clavier et la feuille de partage y suivent le téléphone, pas le choix de l'app : Android ne laisse pas en décider. |
| Les 2.0.0 déjà installées           | Le code de la branche posé dans de vraies 2.0.0, iPhone et Android, téléphone en sombre : l'app reste claire et le réglage ne se montre pas (D1).                                       |
| Tests                               | 1 856 réussis, typage et lint sans erreur.                                                                                                                                              |

**Corrigé en chemin**, vu seulement à l'écran : les boutons et les champs
fondus dans les feuilles, l'heure noire sur fond noir au premier lancement sur
iPhone, la barre du bas d'Android restée claire, le contour du champ de
commentaire et l'avancement du mini-lecteur, noirs sur noir.

**Reste à voir sur de vrais téléphones**, avec la build de la 2.5 : un iPhone et
un Android, réglés en sombre, puis passés au clair app ouverte.
