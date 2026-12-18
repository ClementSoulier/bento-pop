# Mon Bento Pop · Roadmap

> **À jour le 16 décembre 2026.** Cette page dit ce qui reste à faire, et rien
> d'autre. Le détail de chaque chantier vit dans sa spécification ; les
> constats, les mesures et les arbitrages d'avant cette date sont dans
> [l'historique](./MON-BENTO-POP-UX-HISTORIQUE.md), gardé tel quel.

## Où on en est

Les deux stores servent la **2.5.0** depuis le 18 décembre 2026 ; la version web
est en ligne depuis le 15 décembre sur <https://app.bento-pop.com>.

**Tout le code de la 2.5 est écrit, recetté et fusionné.** Il ne reste que la
sortie elle-même, puis un chantier à mettre en service, le premier de la v3, et
deux à ouvrir.

| Où | Version | Depuis |
| --- | --- | --- |
| App Store | 2.5.0 (build 25) | 18 décembre 2026 |
| Google Play | 2.5.0 (build 23) | 18 décembre 2026 |
| Version web | `main` | à chaque fusion |
| `main` pour les téléphones | 2.5.0, par mise à jour à distance | |

## Ce qui reste, dans l'ordre

### 1. Sortir la 2.5 (chantier 49)

**Faite.** Servie par l'App Store et Google Play le 18 décembre 2026 ; le jour J
(§7 de [`UX-49-SORTIE-2-5.md`](./UX-49-SORTIE-2-5.md)) a été joué le matin même.
Ce qui suit dit ce qu'elle a apporté.

**Envoi visé : le vendredi 18 décembre, ou le lundi 21**, sinon le 4 janvier. Le
plan, étape par étape, est dans
[`UX-49-SORTIE-2-5.md`](./UX-49-SORTIE-2-5.md) (§7). Elle allume ou apporte :

- **la collection** : l'album (43), les capsules (44) et sa part du site (48),
  avec onze boîtes et 90 vignettes dès le premier jour ;
- **le thème sombre** sur les téléphones (55), déjà en ligne sur la version web ;
- **répondre à un commentaire** (62), demandé sur Discord le 16 décembre : le plan
  est dans [`UX-62-REPONDRE-AUX-COMMENTAIRES.md`](./UX-62-REPONDRE-AUX-COMMENTAIRES.md) ;
- **les quiz** ([58](./UX-58-LES-QUIZ.md)) et **la série par jour**
  ([59](./UX-59-LA-SERIE.md)), en service éteints, allumés par Clément ;
- **les étapes des quiz** ([65](./UX-65-LES-ETAPES-DES-QUIZ.md)), construites et
  programmées au back-office : écrites et recettées en local le 17 décembre, à mettre en
  service **avant d'allumer les quiz** ;
- **les notifications demandées une bonne fois**
  ([63](./UX-63-DEMANDER-LES-NOTIFICATIONS.md)), dès le premier bento complet ;
- **noter l'app sur les stores** ([64](./UX-64-NOTER-L-APP.md)), à la première série
  complétée et dans les Réglages ;
- **qui a aimé son bento** (54), allumé une fois la 2.5 dans les stores ;
- les liens d'une vignette et d'un échange qui ouvrent l'app.

Ce qui reste éteint à la sortie, et s'allume au back-office, sans build :

- **l'échange** (47), après un essai entre deux comptes de l'équipe ;
- **les codes** (45), le jour où un épisode a le sien. Il faut d'abord une
  boîte « épisode », que les onze ne sont pas ;
- **les événements** (46), après l'essai complet d'un faux salon.

### 2. Mettre en service « Mesurer le retour » (chantier 56)

**Après l'envoi de la 2.5**, pour ne rien bouger en base avant. Attendre ne fait
rien perdre : les jours passés sont repris depuis le 11 mai. Le code est écrit et
recetté ; il ne demande ni build, ni mise à jour à distance.

C'est le premier chantier de la v3 : elle veut faire revenir, il fallait pouvoir
le lire. Le back-office gagne une page « Fréquentation » (qui vient, qui revient,
au bout de combien de jours), les jours d'affilée de chaque membre, et le récap
Discord une ligne par jour. L'ordre à suivre, politique de confidentialité en
tête, est dans [`UX-56-MESURER-LE-RETOUR.md`](./UX-56-MESURER-LE-RETOUR.md) (§12).

### 3. Les neuf gestes au téléphone (chantier 29, passe H)

Ce qui ne se voit que dans la main : notifications écran verrouillé, story
Instagram, aperçu dans les messageries, podcast au casque, fil en 4G, sondage,
compte retrouvé sur un second téléphone, dix minutes à la voix. La liste vit
sur la page « Mes tâches Bento Pop ». **Le plus simple : la dérouler sur la
build 2.5**, en même temps que sa propre recette.

### 4. Compiler avec Xcode 27 (chantier 41), avant avril 2027

À partir d'avril 2027, l'App Store refuse toute build qui n'est pas faite avec
le SDK d'iOS 27. Deux voies, à trancher à la planification :

- monter au SDK 58 d'Expo, fait pour Xcode 27 (effort M) ;
- rester au SDK 57, choisir l'image de build en Xcode 27 et activer les scènes
  d'iOS (effort S).

**Fait quand** une build de test passe chez Apple sans l'avertissement
ITMS-90725 et se vérifie sous iOS 27 et iOS 26 : lancement, liens,
notifications, podcast en arrière-plan.

### 5. La tablette (chantier 52)

Ni planifié ni arbitré. L'iPad n'est pas pris en charge, et une tablette
Android montre l'app dans une colonne de téléphone. La mise en page de grand
écran existe depuis la version web (51) et servira de base. À trancher : les
écrans à refaire, et Android d'abord ou les deux ensemble. Allumer l'iPad est
sans retour, et demande une build et des captures de plus.

Le constat complet des chantiers 41 et 52 est dans
[l'historique](./MON-BENTO-POP-UX-HISTORIQUE.md#41-compiler-lapp-ios-avec-xcode-27).

### Pour la v3, à réfléchir

- **Annoncer les sorties de boîtes.** Après les onze du lancement, les boîtes
  suivantes seront des sorties événementielles. Aujourd'hui, le back-office
  sait seulement envoyer une notification pour une boîte. Pas encore un
  chantier : à penser avec la v3.

### Au fil de l'eau

- Les textes des nouvelles fiches du catalogue (53) : une passe, lancée par
  Clément.
- La version web sur un vrai Android et dans le Safari d'un vrai Mac (51).
- Le texte crème des boutons rouges du site : contraste de 3,76 pour 4,5
  recommandés.

## Ce qui est parti à distance depuis la 2.0.0

Une mise à jour à distance porte le JavaScript et les images, jamais la partie
native ([`DEPLOIEMENT-MOBILE.md`](./DEPLOIEMENT-MOBILE.md), §6).

| Envoi | Commit | Ce que les membres voient |
| --- | --- | --- |
| 7 décembre, 9 h 02 | `ac5a21a` | rien, essai du circuit |
| 8 décembre, 17 h 48 | `e60e6ed` | les succès à débloquer et leur progression (42) |
| 13 décembre, 21 h 33 | `35934c7` | « Rien par ici » sur un lien inconnu, « J'ai un code de récupération » (50) |
| 14 décembre, 11 h 59 | `5a9570c` | les corrections de la recette, les éditions annoncées le lundi |
| 15 décembre, 14 h 04 | `a2ce06d` | la fiche d'une case (53), les commentaires ouverts sur les derniers, des corrections d'affichage |
| 15 décembre, 15 h 40 | `f73acaa` | l'accent corrigé sur l'image de partage |

Depuis, `main` n'apporte rien de visible à une 2.0.0.

## Les règles

- **Un chantier à la fois**, planifié et arbitré avant d'être codé, avec sa
  spécification. Le numéro est un identifiant stable, pas un rang ; le
  prochain libre est le **57**.
- **La recette se fait au simulateur et à l'émulateur** avant la fusion
  ([`RECETTE-MOBILE.md`](./RECETTE-MOBILE.md)) ; ce qui demande un vrai
  téléphone se regarde à la sortie.
- **Hors périmètre** tant que ce n'est pas demandé : connexion par mot de
  passe, messagerie, internationalisation.

## Les 56 chantiers

« Éteint » : le code est en production, un interrupteur le cache.

| # | Chantier | État | PR | Détail |
| --- | --- | --- | --- | --- |
| 1 | Page web /u/[pseudo] + OG image | livré | [#45](https://github.com/ClementSoulier/bento-pop/pull/45), [#46](https://github.com/ClementSoulier/bento-pop/pull/46) | [spec](./UX-01-PAGE-BENTO-PUBLIQUE.md) |
| 2 | « La table » : fil de bentos complets | livré | [#47](https://github.com/ClementSoulier/bento-pop/pull/47) | [spec](./UX-02-FIL-LA-TABLE.md) |
| 3 | Recherche d'item : suggestions, autofocus, haptique | livré | [#50](https://github.com/ClementSoulier/bento-pop/pull/50) | [spec](./UX-03-RECHERCHE-ITEM.md) |
| 4 | `expo-image` sur le reste de l'app | livré | avec les 2 et 3 |  |
| 5 | Modèle brouillon / publié + dépublication | livré | [#54](https://github.com/ClementSoulier/bento-pop/pull/54) | [spec](./UX-05-BROUILLON-PUBLIE.md) |
| 6 | Onglet « Trouver » : recherche par item | livré | [#58](https://github.com/ClementSoulier/bento-pop/pull/58) | [spec](./UX-06-TROUVER.md) |
| 7 | Page bento public : scale + React Query | livré | [#59](https://github.com/ClementSoulier/bento-pop/pull/59) | [spec](./UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md) |
| 8 | Signaux de retour : compteur de visites, rappel de publication | livré | [#90](https://github.com/ClementSoulier/bento-pop/pull/90), [#91](https://github.com/ClementSoulier/bento-pop/pull/91) | [spec](./UX-08-SIGNAUX-DE-RETOUR.md) |
| 9 | Onboarding : pseudo au moment de publier | livré | [#70](https://github.com/ClementSoulier/bento-pop/pull/70) | [spec](./UX-16-PLUSIEURS-BENTOS.md) |
| 10 | Profil éditable (nom, pseudo, Popy) | livré | [#96](https://github.com/ClementSoulier/bento-pop/pull/96) | [spec](./UX-21-PROFIL.md) |
| 11 | Accessibilité et polish | livré | [#68](https://github.com/ClementSoulier/bento-pop/pull/68) | [spec](./UX-11-ACCESSIBILITE-POLISH.md) |
| 12 | Le « pourquoi » par case | livré | [#100](https://github.com/ClementSoulier/bento-pop/pull/100) | [spec](./UX-12-POURQUOI-PAR-CASE.md) |
| 13 | Bento hebdomadaire | livré | [#74](https://github.com/ClementSoulier/bento-pop/pull/74) | [spec](./UX-13-BENTO-HEBDOMADAIRE.md) |
| 14 | Back-office : utilisateurs, suppression, bentos éditoriaux | livré | [#51](https://github.com/ClementSoulier/bento-pop/pull/51) | [spec](./UX-14-BACK-OFFICE-UTILISATEURS.md) |
| 15 | Types d'éléments et cases : jeux vidéo, livres, plats, activités | livré | [#63](https://github.com/ClementSoulier/bento-pop/pull/63), [#64](https://github.com/ClementSoulier/bento-pop/pull/64), [#65](https://github.com/ClementSoulier/bento-pop/pull/65), [#66](https://github.com/ClementSoulier/bento-pop/pull/66) | [spec](./UX-15-NOUVELLES-CATEGORIES.md) |
| 16 | Plusieurs bentos par compte | livré | [#70](https://github.com/ClementSoulier/bento-pop/pull/70) | [spec](./UX-16-PLUSIEURS-BENTOS.md) |
| 17 | Notifications push | livré | [#80](https://github.com/ClementSoulier/bento-pop/pull/80), [#108](https://github.com/ClementSoulier/bento-pop/pull/108) | [spec](./UX-17-NOTIFICATIONS-PUSH.md) |
| 18 | Publication automatique à la validation | livré | [#86](https://github.com/ClementSoulier/bento-pop/pull/86) | [spec](./UX-18-PUBLICATION-AUTOMATIQUE.md) |
| 19 | Émissions et podcasts dans « La table » | livré | [#93](https://github.com/ClementSoulier/bento-pop/pull/93), [#97](https://github.com/ClementSoulier/bento-pop/pull/97) | [spec](./UX-19-EPISODES-LA-TABLE.md) |
| 20 | Recherche « match » par bento | livré | [#94](https://github.com/ClementSoulier/bento-pop/pull/94), [#95](https://github.com/ClementSoulier/bento-pop/pull/95) | [spec](./UX-20-MATCH-PAR-BENTO.md) |
| 21 | Profil : tous les bentos d'un compte | livré | [#96](https://github.com/ClementSoulier/bento-pop/pull/96) | [spec](./UX-21-PROFIL.md) |
| 22 | Likes, commentaires et modération | livré | [#99](https://github.com/ClementSoulier/bento-pop/pull/99) | [spec](./UX-22-LIKES-COMMENTAIRES.md) |
| 23 | Suivre un compte | livré | [#102](https://github.com/ClementSoulier/bento-pop/pull/102) | [spec](./UX-23-SUIVRE-UN-COMPTE.md) |
| 24 | Zone de notifications dans l'app | livré | [#103](https://github.com/ClementSoulier/bento-pop/pull/103) | [spec](./UX-24-ZONE-DE-NOTIFICATIONS.md) |
| 25 | Comptes Instagram et TikTok | livré | [#104](https://github.com/ClementSoulier/bento-pop/pull/104) | [spec](./UX-25-COMPTES-INSTAGRAM-TIKTOK.md) |
| 26 | Paramètres de confidentialité | livré | [#104](https://github.com/ClementSoulier/bento-pop/pull/104) | [spec](./UX-25-COMPTES-INSTAGRAM-TIKTOK.md) |
| 27 | Succès | livré | [#105](https://github.com/ClementSoulier/bento-pop/pull/105) | [spec](./UX-27-SUCCES.md) |
| 28 | Compte récupérable | livré | [#98](https://github.com/ClementSoulier/bento-pop/pull/98) | [spec](./UX-28-COMPTE-RECUPERABLE.md) |
| 29 | La dette de recette sur appareil | reste les neuf gestes au téléphone | [#106](https://github.com/ClementSoulier/bento-pop/pull/106), [#127](https://github.com/ClementSoulier/bento-pop/pull/127), [#132](https://github.com/ClementSoulier/bento-pop/pull/132), [#164](https://github.com/ClementSoulier/bento-pop/pull/164), [#165](https://github.com/ClementSoulier/bento-pop/pull/165) | [spec](./UX-29-RECETTE-DE-SORTIE.md) |
| 30 | Socle du design system v2 : tokens, polices, icônes, composants | livré | [#110](https://github.com/ClementSoulier/bento-pop/pull/110) | [spec](./UX-30-SOCLE-DESIGN-SYSTEM.md) |
| 31 | La coque et les moments de marque | livré | [#112](https://github.com/ClementSoulier/bento-pop/pull/112) | [spec](./UX-31-COQUE-ET-MARQUE.md) |
| 32 | Composer et publier, refaits | livré | [#119](https://github.com/ClementSoulier/bento-pop/pull/119) | [spec](./UX-32-COMPOSER-ET-PUBLIER.md) |
| 33 | La table, les profils et le social, refaits | livré | [#120](https://github.com/ClementSoulier/bento-pop/pull/120) | [spec](./UX-33-TABLE-PROFILS-ET-SOCIAL.md) |
| 34 | Le compte, les notifications et les réglages, refaits | livré | [#124](https://github.com/ClementSoulier/bento-pop/pull/124) | [spec](./UX-34-COMPTE-NOTIFS-ET-REGLAGES.md) |
| 35 | Réclamer un profil invité, et le tampon d'invité | livré | [#145](https://github.com/ClementSoulier/bento-pop/pull/145), [#150](https://github.com/ClementSoulier/bento-pop/pull/150), [#151](https://github.com/ClementSoulier/bento-pop/pull/151), [#168](https://github.com/ClementSoulier/bento-pop/pull/168) | [spec](./UX-35-RECLAMER-UN-PROFIL-INVITE.md) |
| 36 | Les articles du blog dans « La table », lus dans l'app | livré | [#158](https://github.com/ClementSoulier/bento-pop/pull/158) | [spec](./UX-36-ARTICLES-LA-TABLE.md) |
| 37 | Les podcasts écoutés dans l'app | livré | [#161](https://github.com/ClementSoulier/bento-pop/pull/161), [#162](https://github.com/ClementSoulier/bento-pop/pull/162) | [spec](./UX-37-PODCASTS-DANS-L-APP.md) |
| 38 | Le sondage de la semaine dans « La table » | livré | [#159](https://github.com/ClementSoulier/bento-pop/pull/159) | [spec](./UX-38-SONDAGE-DE-LA-SEMAINE.md) |
| 39 | « Mêmes goûts » : un item nommé, les autres comptés | livré | [#155](https://github.com/ClementSoulier/bento-pop/pull/155) | [spec](./UX-39-MEMES-GOUTS-EN-COMMUN.md) |
| 40 | Push des abonnés, des j'aime et des commentaires | livré | [#156](https://github.com/ClementSoulier/bento-pop/pull/156), [#157](https://github.com/ClementSoulier/bento-pop/pull/157) | [spec](./UX-40-PUSH-SOCIAUX.md) |
| 41 | Compiler l'app iOS avec Xcode 27 | **à faire**, avant avril 2027 |  |  |
| 42 | Les succès visibles | livré | [#173](https://github.com/ClementSoulier/bento-pop/pull/173) | [spec](./UX-42-SUCCES-VISIBLES.md) |
| 43 | Le socle de la collection : séries, vignettes, album | éteint, 2.5 | [#174](https://github.com/ClementSoulier/bento-pop/pull/174) | [spec](./UX-43-ALBUM-VIGNETTES.md) |
| 44 | Les capsules | éteint, 2.5 | [#175](https://github.com/ClementSoulier/bento-pop/pull/175) | [spec](./UX-44-CAPSULES.md) |
| 45 | Les codes | éteint, au premier code d’épisode | [#177](https://github.com/ClementSoulier/bento-pop/pull/177), [#181](https://github.com/ClementSoulier/bento-pop/pull/181) | [spec](./UX-45-CODES.md) |
| 46 | Les événements | éteint, après la 2.5 | [#187](https://github.com/ClementSoulier/bento-pop/pull/187) | [spec](./UX-46-EVENEMENTS.md) |
| 47 | L'échange | éteint, après la 2.5 | [#188](https://github.com/ClementSoulier/bento-pop/pull/188) | [spec](./UX-47-ECHANGE.md) |
| 48 | La collection sur le web | éteint, 2.5 | [#183](https://github.com/ClementSoulier/bento-pop/pull/183), [#190](https://github.com/ClementSoulier/bento-pop/pull/190) | [spec](./UX-48-WEB.md) |
| 49 | La sortie de la 2.5 | livré, 18 décembre 2026 | [#184](https://github.com/ClementSoulier/bento-pop/pull/184), [#226](https://github.com/ClementSoulier/bento-pop/pull/226) | [spec](./UX-49-SORTIE-2-5.md) |
| 50 | Récupérer un compte perdu avec un code de l'équipe | livré | [#180](https://github.com/ClementSoulier/bento-pop/pull/180) | [spec](./UX-50-RECUPERER-UN-COMPTE.md) |
| 51 | Mon Bento Pop en version web, ordinateur et téléphone | livré | [#197](https://github.com/ClementSoulier/bento-pop/pull/197), [#204](https://github.com/ClementSoulier/bento-pop/pull/204), [#209](https://github.com/ClementSoulier/bento-pop/pull/209), [#210](https://github.com/ClementSoulier/bento-pop/pull/210) | [spec](./UX-51-VERSION-WEB.md) |
| 52 | Mon Bento Pop sur tablette, iPad et Android | **à faire** |  |  |
| 53 | En savoir plus sur une case | livré | [#198](https://github.com/ClementSoulier/bento-pop/pull/198), [#202](https://github.com/ClementSoulier/bento-pop/pull/202) | [spec](./UX-53-SAVOIR-PLUS-CASE.md) |
| 54 | Voir qui a aimé son bento | livré, allumé le 18 décembre 2026 | [#199](https://github.com/ClementSoulier/bento-pop/pull/199), [#200](https://github.com/ClementSoulier/bento-pop/pull/200) | [spec](./UX-54-QUI-A-AIME.md) |
| 55 | Le thème sombre, dans l'app et sa version web | sur le web, 2.5 pour les téléphones | [#211](https://github.com/ClementSoulier/bento-pop/pull/211) | [spec](./UX-55-THEME-SOMBRE.md) |
| 56 | Mesurer le retour : la page « Fréquentation » du back-office | **à mettre en service**, après l'envoi de la 2.5 | [#214](https://github.com/ClementSoulier/bento-pop/pull/214) | [spec](./UX-56-MESURER-LE-RETOUR.md) |

Les 42 à 49 ont aussi leur feuille de route,
[`ROADMAP-2-5-COLLECTION.md`](./ROADMAP-2-5-COLLECTION.md), avec les décisions
D1 à D43.
