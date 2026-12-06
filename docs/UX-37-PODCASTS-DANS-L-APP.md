# Chantier 37 · Les podcasts écoutés dans l'app

> Spécification écrite le 2 décembre 2026, à partir du code de `main`
> (`03c23d3`, le chantier 35 fusionné), de lectures publiques de bento-pop.com et du paquet
> `expo-audio` 57.0.5 lu au registre npm. Aucune écriture en production.
>
> **Demandé par Clément le 2 décembre 2026**, avec quatre autres évolutions
> (chantiers 36 à 40) à intégrer à la 2.0.0 : « Afficher la miniature des
> podcasts dans le feed « la table ». Les podcasts deviennent ouvrable et
> écoutable in-app plutôt que d'ouvrir le site ». **Arbitré le même jour en
> QCM**, chaque fois l'option recommandée : un lecteur complet, avec un
> mini-lecteur au-dessus des onglets, la lecture qui continue écran éteint et
> les commandes de l'écran verrouillé (D1) ; les émissions gardent YouTube
> (D2) ; les écrans composés avec le design system v2, validés sur capture
> (D3). D4 à D24 sont pris par la spécification.
>
> **Planifié le 3 décembre 2026** sur `feat/ux-37-podcasts` (§13), D25 à D27
> rendues par Clément en QCM, l'option recommandée chaque fois : les défauts
> d'`expo-audio` 57 corrigés dans le dépôt (D25), la carte à deux zones de tap
> (D26), trois icônes téléchargées de Phosphor (D27). D28 à D36, prises à la
> planification, corrigent ou précisent la spécification sur ce qui a été
> mesuré.
>
> **Le lot 1 est fait le 3 décembre 2026** (§14). **Le dessin du lecteur est
> choisi par Clément le même jour** entre quatre propositions : « le plateau
> jaune » (D38), avec la miniature en 16:9 (D39) ; il remplace le dessin des
> §5.2 et 5.3 d'origine.
>
> **Le lot 2 est fait le 5 décembre 2026** (§14.2) : la route et la carte,
> D43 et D44 prises en recette.
>
> **Le lot 3 est fait le même jour** (§14.3) : l'écran du podcast, D45 et D46
> prises en recette.
>
> **Le lot 4 est fait le même jour** (§14.4) : le mini-lecteur, D47 à D49
> prises en recette.
>
> **Le lot 5 est fait le même jour** (§14.5) : la recette d'ensemble, la
> lecture qui survit au changement de taille du texte sous Android (D50), la
> part du 29 versée.
>
> **En production le même jour** (§14.5) : PR #161 fusionnée, la landing et
> le back-office redéployés par Coolify, la route lue en production. L'app ne
> lit les podcasts qu'à partir de la prochaine build, `expo-audio` étant un
> module natif.
>
> **D46 étendue à toute l'app le 5 décembre 2026** (§14.6) : la dernière ligne
> d'un texte se perdait aussi ailleurs que sur l'écran du podcast, dès 100 %.
> Clément a choisi, entre deux options, la recommandée : la marge dans le
> `Text` du design plutôt qu'écran par écran.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 37 ;
> [le chantier 19](./UX-19-EPISODES-LA-TABLE.md) pour les épisodes dans le
> fil, dont la D11 (« pas de lien audio ») est levée ici ;
> [le chantier 31](./UX-31-COQUE-ET-MARQUE.md) pour la barre d'onglets.

---

## 1. Intention

### 1.1 Le besoin

La table montre les podcasts de Bento Pop à leur date. Mais la moitié n'a
pas d'image, une carte verte vide, et le tap quitte l'app pour Spotify ou le
site. On veut voir chaque podcast avec son image et l'écouter sans sortir :
lancer un épisode, continuer à parcourir l'app, éteindre l'écran, reprendre
plus tard là où on s'était arrêté.

### 1.2 Mesuré le 2 décembre 2026

- `/api/episodes` rend **46 épisodes : 23 podcasts et 23 émissions**.
  **11 podcasts sur 23 n'ont pas de vignette** : la route ne rend que la
  miniature 16:9, facultative au back-office, sans repli.
- Le flux audio du site (`/feed.xml`) porte **46 fichiers, un par épisode,
  émissions comprises**, et une image carrée `itunes:image` pour chacun.
- Les fichiers sont des MP3 de 10 à 45 Mo pour les podcasts (jusqu'à 128 Mo
  pour une émission ; remesuré le 3 décembre), servis par le stockage de
  `supabase.bento-pop.com` (bucket public `episode-audio`), **avec les
  requêtes par plage** (réponse 206, `accept-ranges: bytes`) et
  `cache-control: max-age=31536000` : on peut avancer dans un épisode sans
  le télécharger en entier.
- L'app n'a aucune bibliothèque audio, et pas de mode d'arrière-plan.

### 1.3 Ce qui rend le chantier faisable

- Le site héberge lui-même l'audio depuis le 24 septembre (il fabrique le
  flux que lisent Spotify et Apple) : `audio_url` est une adresse publique,
  stable, qui sert les plages.
- `expo-audio` 57.0.5 (le canal `sdk-57` d'Expo) lit une adresse distante,
  joue en arrière-plan (`enableBackgroundPlayback`, mode `audio` sur iOS,
  service `mediaPlayback` sur Android) et pose les commandes de l'écran
  verrouillé (`setActiveForLockScreen`, avance et recul).
- La 2.0.0 est de toute façon à reconstruire (captcha, chantiers 36 à 40) :
  le module natif part dans la même build.

## 2. Objectif et critères de succès

1. Chaque podcast de La table a une image : sa miniature 16:9, ou à défaut
   sa pochette carrée.
2. Le tap sur un podcast ouvre son écran dans l'app, « Écouter » l'ouvre et
   lance la lecture (D26) : pochette, titre,
   saison et numéro, date, durée, description, et le lecteur.
3. Lecture, pause, recul de 15 s, avance de 30 s, barre de progression où
   l'on glisse, vitesse 1, 1,25, 1,5, 2 et 0,75 (D28) ; chapitres quand l'épisode en a.
4. En quittant l'écran, un mini-lecteur se tient au-dessus de la barre
   d'onglets, partout, avec lecture et pause ; son tap rouvre l'écran.
5. Écran éteint ou app en arrière-plan, la lecture continue ; l'écran
   verrouillé et le centre de contrôle montrent l'épisode, avec lecture,
   pause, recul et avance.
6. Un épisode commencé reprend là où on s'était arrêté.
7. Un appel, une autre app audio ou un casque débranché mettent en pause.
8. Les émissions gardent leur carte et leur tap vers YouTube (D2).

## 3. Périmètre

**Dans le chantier** : la route des épisodes (champs audio), la carte, le
module audio et sa configuration native, le moteur de lecture, l'écran du
podcast, le mini-lecteur, la reprise, les icônes ajoutées, la recette.

**Hors du chantier** :
- le téléchargement pour écouter hors connexion ;
- une file d'attente, la lecture enchaînée, une liste « Podcasts » à part ;
- les émissions en audio (D2) ;
- le minuteur de sommeil, AirPlay et Chromecast au-delà de ce que le
  système offre seul ;
- le décompte des écoutes (§9).

## 4. Ce que disent le code et la base

### 4.1 Le site

- `landing_podcast_episodes` porte, depuis le flux du 24 septembre
  (`supabase/migrations/20260924000000_podcast_flux_rss.sql`,
  `20260924120000_podcast_textes_audio.sql`) : `audio_url`, `audio_bytes`,
  `audio_mime`, `audio_published_at`, `audio_title`, `audio_description`,
  `audio_image_url` (carrée, 1 400 px au moins), `chapters`
  (`[{label, start_seconds}]`), `duration_seconds`.
- `/api/episodes` (`apps/landing/src/lib/episodes-api.ts`) ne lit ni
  `audio_url`, ni `audio_image_url`, ni description, ni chapitres (D11 du
  19). Pour un podcast, `thumbnailUrl` vaut `thumbnail_url` en https, **sans
  repli** (`:170`).
- La page `/podcasts/<slug>` du site a déjà son lecteur (`PodcastPlayer`,
  chapitres, vitesse), avec l'image `audio_image_url` ou la miniature.
- L'aide du back-office annonce « Vide → la cover Spotify par défaut sera
  utilisée » (`apps/admin/src/app/(protected)/podcasts/PodcastsClient.tsx:473`) :
  **ce repli n'existe nulle part**. Corrigé par ce chantier (D9).

### 4.2 L'app

- `src/lib/episodes.ts` : `parseEpisode` valide champ par champ ; un champ
  en plus est ignoré, une `platform` inconnue écarte l'épisode.
- `src/components/feed/EpisodePost.tsx` : sans vignette, l'icône
  `music-notes` sur fond `nori-900` ; le tap fait `Linking.openURL`.
- La barre d'onglets (`TabBar`, branchée en `tabBar` des `Tabs`) et sa
  variante portée par les pages poussées (`RouteTabBar`, D22 du 33).
- Les toasts se posent au-dessus de la barre (`ToastHost`) ; le bandeau hors
  connexion est réservé par `Screen`.
- Le jeu d'icônes (`docs/design-v2/design-system/icones/`, 72 Phosphor) n'a
  ni lecture, ni pause, ni recul, ni avance (D17).

### 4.3 `expo-audio` 57.0.5

- `useAudioPlayer`, `createAudioPlayer`, `setAudioModeAsync`
  (`playsInSilentMode`, `shouldPlayInBackground`,
  `interruptionMode: 'doNotMix'`, exigé par l'écran verrouillé).
- `setActiveForLockScreen(active, metadata, {showSeekForward,
  showSeekBackward})`, `updateLockScreenMetadata`, `clearLockScreenControls`.
- Sur Android, **sans `setActiveForLockScreen`, la lecture en arrière-plan
  s'arrête au bout de trois minutes environ** (note du paquet).
- Le plugin de configuration : `enableBackgroundPlayback` (vrai par défaut),
  mais aussi, **par défaut**, `microphonePermission` (une phrase anglaise
  dans l'Info.plist) et `recordAudioAndroid` (`RECORD_AUDIO`) : à couper
  (D14).

## 5. Design (D3)

Composé avec le design v2, à valider par Clément sur capture aux lots 2, 3
et 4.

### 5.1 La carte dans La table

Inchangée pour une émission. Pour un podcast :

- miniature 16:9 si elle existe ;
- sinon la pochette carrée recadrée en 16:9, par son centre (D39) ;
- au pied, le bouton « Écouter » avec l'icône de lecture, à la place de
  « Écouter sur Spotify ↗ » ; il ouvre l'écran et lance la lecture, le reste de
  la carte ouvre l'écran en pause (D26) ;
- si l'épisode est commencé, un filet de progression sous l'image et
  « Reprendre · 12 min restantes ».

Deux éléments pour le lecteur d'écran : la carte, lue « Podcast : <titre>,
saison 2 épisode 4, 48 minutes. Ouvre l'épisode », puis « Écouter l'épisode »
(« Reprendre l'épisode, 12 minutes restantes »).

### 5.2 L'écran du podcast

« Le plateau jaune », la proposition B choisie par Clément le 3 décembre 2026
(D38) ; planches dans `.context/screenshots/37-lecteur/`, sources du banc dans
`~/.cache/bento-recette/c37/design`.

Route `app/podcast/[slug].tsx`, **plein écran, sans barre d'onglets**, montée
par le bas et refermée par le chevron, le geste de retour ou, sous iOS, en
tirant la page vers le bas depuis son haut (D40, D45) :

- la scène : le fond de marque jaune à pois (`BrandGround`), la miniature 16:9
  (D39) dans un plateau `bg-plate` au contour encre et à l'ombre franche,
  penché de 1,5° vers la gauche, un Popy posé sur son bord, « S2 · E4 » en
  `Sticker` à cheval sur le bas ;
- le tiroir, `bg-app`, coins hauts arrondis et filet encre, qui défile :
  - le titre ; l'invité (ce qui suit « | » dans le titre publié) et la date ;
  - la jauge : rail au contour encre, partie écoutée `yolk`, un cran par
    chapitre, **un Popy pour curseur**, que l'on glisse ; temps écoulé et temps
    restant ;
  - le chapitre en cours, en ligne qui mène à la liste ;
  - les commandes sur une rangée : vitesse en pastille (« 1× », qui tourne entre
    1, 1,25, 1,5, 2 et 0,75, D28), recul de 15 s, lecture ou pause (gros bouton
    rond, `yolk`, ombre franche), avance de 30 s, « Partager » (l'adresse
    `/podcasts/<slug>` du site) ;
  - en défilant : les chapitres (une ligne par chapitre, son heure, le courant
    marqué, le tap y saute), la description repliée à quatre lignes et « Lire la
    suite », puis « Écouter sur Spotify ↗ » (ou Deezer, Apple).

Au SE, la scène se réduit : titre, jauge et commandes tiennent sans défiler
(vérifié sur la planche, 375 × 667).

### 5.3 Le mini-lecteur

Celui de la proposition B : un bandeau jaune (`bg-brand`) sur toute la largeur,
au-dessus de la barre d'onglets, sur les onglets comme sur les pages poussées
qui portent la barre, tant qu'un épisode est chargé :

- la progression en filet, sur son bord haut ;
- la miniature 16:9 en vignette, le titre sur une ligne, « 12:30 sur 39:48 » ;
- lecture ou pause à droite (bouton rond crème, ombre franche), et une croix
  qui arrête et ferme ;
- le tap ailleurs rouvre le lecteur.

Il pousse l'écran comme le bandeau hors connexion (rien ne passe dessous),
et les toasts se posent au-dessus de lui. Il disparaît sur l'écran de
l'épisode chargé, reste sur celui d'un autre (D33), et passe sous les feuilles
et modales.

### 5.4 L'écran verrouillé et le centre de contrôle

Titre de l'épisode, « Bento Pop » en artiste, la pochette carrée ; lecture,
pause, recul de 15 s et avance de 30 s, aux deux plateformes (D25).

### 5.5 Accessibilité

- La barre de progression est un élément `adjustable` : balayer vers le
  haut ou le bas avance ou recule de 30 et 15 s ; elle lit « 12 minutes 30
  sur 48 minutes ».
- Le bouton principal dit « Lire » ou « Mettre en pause », la pastille
  « Vitesse, 1,5 fois ».
- Le mini-lecteur est lu en trois éléments : l'épisode (« Ouvre le
  lecteur »), le bouton et la croix (D48).
- Mouvement réduit : pas d'animation d'apparition du mini-lecteur.
- 200 % : le titre passe à la ligne sur l'écran, reste sur une ligne dans le
  mini-lecteur (lu en entier), dont la vignette s'efface (D47).

## 6. Le site

`/api/episodes` gagne, pour un podcast seulement, des champs que les
versions d'avant ignorent :

| Champ | Source | Quand |
|---|---|---|
| `audioUrl` | `audio_url` | en https, l'épisode publié, comme la page du site (D30) |
| `coverUrl` | `audio_image_url`, sinon `landing_podcast_settings.image_url` | en https, réduite à 1 080 px par l'optimiseur du site (D31, D43) |
| `description` | `description`, sinon `audio_description` sans ses balises | texte brut, 4 000 caractères au plus (D29) |
| `chapters` | `chapters` | `[{label, startSeconds}]`, triés, dans la durée |

Rien d'autre ne change dans la réponse : `thumbnailUrl` reste la miniature
16:9 seule, `platform` et `openUrl` restent ceux d'aujourd'hui (la carte
d'une vieille version garde son tap vers Spotify).

Au back-office, l'aide de la miniature dit la vérité : « Vide → la pochette
carrée de l’épisode est utilisée dans l’app, recadrée en 16:9 » (D9, D39).

## 7. L'app

- `expo-audio` ajouté, plugin configuré : `enableBackgroundPlayback: true`,
  `microphonePermission: false`, `recordAudioAndroid: false`,
  `enableBackgroundRecording: false` (D14). Builds de développement refaites
  (iPhone 17 Pro, SE, Pixel 8).
- `src/state/player.ts` : un seul lecteur pour toute l'app, l'épisode
  chargé, l'état, la vitesse ; `PlayerProvider` à la racine.
- `src/lib/player-rules.ts`, pur et testé : reprise, temps restant,
  chapitre courant, sauts bornés, vitesse suivante, épisode « écouté ».
- La reprise rangée par épisode en `AsyncStorage` (toutes les 10 s, à la
  pause, en quittant) ; un épisode passé à 95 % est « écouté » et repart du
  début.
- Les interruptions par le mode audio du système (`doNotMix`) ; casque
  débranché, pause.
- Erreur de chargement ou réseau coupé : le toast d'erreur du guide,
  « Impossible de lire l'épisode. Vérifie ta connexion. », le lecteur reste
  en pause à sa place.
- `PodcastScreen`, `MiniPlayer`, `Scrubber` (barre de progression maison,
  sur `react-native-gesture-handler` déjà présent), page `Lecteur` du
  catalogue de développement.
- `EpisodePost` : la pochette de repli, « Écouter », la reprise ; le tap
  d'un podcast qui a `audioUrl` ouvre l'écran, sans `audioUrl` il garde son
  lien d'aujourd'hui (D10).
- Un lien `/podcasts/<slug>` dans un article (36) ouvre l'écran.

## 8. Lots

1. **Le module** : `expo-audio` et son plugin, builds de développement aux
   trois appareils, le moteur sans écran (une page du catalogue qui lit un
   vrai épisode) : lecture, arrière-plan au-delà de cinq minutes, écran
   verrouillé, interruption, Info.plist et manifeste relus (aucun micro).
2. **La route et la carte** : les champs du §6 et leurs tests, l'aide du
   back-office ; la carte avec pochette de repli et « Écouter » ; capture
   validée par Clément.
3. **L'écran du podcast** : lecteur, barre, vitesse, chapitres, description,
   reprise ; captures validées par Clément.
4. **Le mini-lecteur** : au-dessus des onglets et des pages poussées, toasts
   au-dessus, croix ; capture validée par Clément.
5. **La recette d'ensemble** : les 23 podcasts chargés, trois écoutés de
   bout en bout en vitesse 2, 17 Pro, SE, Pixel 8, 130 et 200 %, VoiceOver et
   TalkBack, mouvement réduit, mode avion en pleine lecture ; la part du 29
   (§10).

## 9. Ce que le chantier change ailleurs

- **Les écoutes dans l'app ne comptent ni chez Spotify ni chez Apple** :
  l'app lit le fichier du site, pas la plateforme. Rien ne les compte non
  plus côté site aujourd'hui (cf. les statistiques du podcast, aucun
  compteur en place). Un compteur maison d'écoutes est possible, hors de ce
  chantier : à décider s'il compte pour l'équipe.
- **La bande passante du serveur** : une écoute complète tire 40 à 60 Mo du
  VPS qui héberge Supabase, comme une écoute sur le site. Rien ne reste sur
  l'appareil : ni `AVPlayer` ni `ExoPlayer`, tels que les monte `expo-audio`,
  ne gardent de cache disque (relu le 3 décembre) ; réécouter retélécharge.
- **La Play Console** : le service de premier plan `mediaPlayback` se
  déclare dans « Contenu de l'app » (types de services de premier plan), à
  vérifier à la sortie, étape 7 du 29.
- **App Store** : le mode d'arrière-plan `audio` est justifié par la lecture
  elle-même ; une ligne dans les notes pour la revue (§6.3 du 29).

## 10. Part du 29

Sur deux vrais téléphones, en build de production : écran verrouillé et
centre de contrôle, casque filaire et Bluetooth, appel entrant, une heure de
lecture écran éteint sur Android, reprise après avoir tué l'app.

## 11. Définition de terminé

1. Les 23 podcasts ont une image dans La table.
2. Lecture, pause, sauts, barre, vitesse, chapitres et reprise éprouvés aux
   trois appareils.
3. Le mini-lecteur sur les quatre onglets et sur une page poussée, jamais
   sous une feuille, toasts au-dessus.
4. Lecture continue plus de cinq minutes en arrière-plan au simulateur et à
   l'émulateur, commandes de l'écran verrouillé visibles et actives.
5. Aucune autorisation de micro dans l'Info.plist ni le manifeste.
6. 130 et 200 % sans mot coupé ; VoiceOver et TalkBack pilotent le lecteur
   et la barre.
7. La route en production, vérifiée en lecture ; l'aide du back-office
   corrigée.
8. CI locale verte, e2e de la landing compris ; part du 29 versée.

## 12. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | Un lecteur complet : écran de l'épisode, mini-lecteur, arrière-plan, écran verrouillé, reprise | Rendue par Clément en QCM le 2 décembre 2026, l'option recommandée |
| **D2** | Les émissions gardent leur tap vers YouTube | Rendue par Clément en QCM le même jour, l'option recommandée : ce sont des vidéos |
| **D3** | Les écrans composés avec le design system v2, validés sur capture | Rendue par Clément en QCM le même jour, l'option recommandée, commune aux 36, 37 et 38 |
| **D4** | `expo-audio`, la bibliothèque d'Expo | Suivie avec le SDK de l'app (57), arrière-plan et écran verrouillé compris ; pas de dépendance tierce à maintenir |
| **D5** | La lecture en flux, par plages, sans téléchargement | Le stockage du site sert les plages ; le hors connexion n'est pas demandé |
| **D6** | Un seul lecteur pour toute l'app | Un seul épisode joue à la fois ; le mini-lecteur et l'écran en sont deux vues |
| **D7** | Recul de 15 s, avance de 30 s | L'usage des applis de podcast ; sur l'écran verrouillé, par le correctif de D25 (le paquet fige 10 s) |
| **D8** | Quatre vitesses, 1, 1,25, 1,5, 2 | Celles du lecteur du site ; corrigée par D28, il en a cinq |
| **D9** | La pochette carrée remplace une miniature absente, centrée sur un aplat ; l'aide du back-office est corrigée | 11 podcasts sur 23 sans miniature ; le repli « cover Spotify » annoncé n'existe pas |
| **D10** | Un podcast sans fichier audio garde son lien vers sa plateforme | Aucun aujourd'hui, mais un épisode peut sortir sur Spotify avant son fichier |
| **D11** | La reprise rangée sur le téléphone, par épisode | Pas de compte exigé pour écouter ; pas de table de plus |
| **D12** | Écouté à 95 %, il repart du début | Le générique de fin ne doit pas bloquer l'épisode à 30 s de la fin |
| **D13** | Champs ajoutés à `/api/episodes`, pas de route nouvelle | Une seule lecture pour le fil et le lecteur ; les versions d'avant ignorent les champs en plus |
| **D14** | Le plugin d'`expo-audio` sans micro, ni phrase iOS, ni `RECORD_AUDIO` | Ses défauts les ajoutent ; une autorisation inutile se déclare aux stores et peut faire rejeter l'app, comme la phrase Face ID retirée (D24 du 29) |
| **D15** | Le mini-lecteur pousse l'écran, au-dessus de la barre | Rien ne doit passer dessous ; le bandeau hors connexion fait de même |
| **D16** | Le mini-lecteur se cache sous les feuilles et modales | Une feuille couvre tout, comme le veut le guide |
| **D17** | Les icônes de lecture prises au même jeu, Phosphor, en bold et fill (`play`, `pause`, `clock-counter-clockwise`, `clock-clockwise`), versées dans `docs/design-v2/design-system/icones/` | Aucune des 72 ne convient ; même règle qu'au 38 (D19) ; les horloges remplacées par D27 |
| **D18** | La barre de progression est un composant maison, `adjustable` | Aucun curseur dans le design system ; pas de module natif de plus pour un curseur |
| **D19** | Le partage donne la page du podcast sur le site | Elle s'ouvre partout et a son propre lecteur |
| **D20** | Pas de liens universels pour `/podcasts/*` | Comme `/blog/*` (D9 du 36) : la 1.1 les recevrait |
| **D21** | Le service de premier plan Android déclaré dans la Play Console à la sortie | Exigé pour une app qui joue en arrière-plan sur Android 14 et plus ; à vérifier dans la console |
| **D22** | Pas de décompte d'écoutes dans ce chantier | Non demandé ; signalé à l'équipe (§9) |
| **D23** | Le mini-lecteur garde l'épisode après une pause, jusqu'à la croix | Reprendre d'un tap, comme les applis de podcast |
| **D24** | L'app tuée, la lecture s'arrête et reprendra à sa position | Le système le veut ; la reprise est rangée |
| **D25** | Les défauts d'`expo-audio` 57 corrigés dans le dépôt, par un correctif pnpm (`patches/`) repris de la version 58, retiré au passage à Expo 58 | Rendue par Clément en QCM le 3 décembre 2026, l'option recommandée. Sans lui : sauts figés à 10 s sur l'écran verrouillé, commandes iOS doublées après une fermeture, pas de pause au casque débranché sur Android, app iOS figée en changeant d'épisode (§13.2) |
| **D26** | Deux zones sur la carte : elle ouvre l'écran en pause, « Écouter » ou « Reprendre » l'ouvre et lance la lecture | Rendue par Clément en QCM le même jour, l'option recommandée : rien ne démarre par accident |
| **D27** | Trois icônes téléchargées du dépôt officiel de Phosphor (`play`, `pause`, `arrow-clockwise`) ; le recul prend `arrow-counter-clockwise`, déjà au jeu ; « 15 » et « 30 » écrits au centre | Rendue par Clément en QCM le même jour ; remplace les horloges de D17, qui disent l'historique plus que le saut |
| **D28** | Cinq vitesses, 1, 1,25, 1,5, 2 puis 0,75 | Corrige D8 : ce sont celles du lecteur du site (`PLAYBACK_SPEEDS`), que D8 voulait reprendre |
| **D29** | La description est celle de la page du site, pas celle des plateformes | Elle est en texte brut (22 podcasts sur 23) ; celle des plateformes est en HTML, et renvoie à Spotify (« laissez 5 étoiles ») ; elle ne sert que de repli, sans ses balises |
| **D30** | `audioUrl` dès que le fichier existe et que l'épisode est publié, sans attendre `audio_published_at` | La page du site fait de même ; cette date ne règle que le flux RSS. L'app ne doit pas en savoir moins que le site |
| **D31** | La pochette passe par l'optimiseur d'images du site (828 px), quand il l'accepte, sinon brute | Mesuré : 431 Ko à 3,3 Mo par pochette, 29 Mo pour les 23 ; 66 Ko une fois réduite |
| **D32** | `expo-audio` n'est chargé que si son module natif est là ; sinon la carte garde son lien d'aujourd'hui (D10) | Les builds de test 15 à 19 ont le même runtime 2.0.0 sans le module : une mise à jour à distance les ferait planter au lancement |
| **D33** | Le mini-lecteur reste sur l'écran d'un autre épisode | C'est lui qui commande ce qu'on entend ; il ne double que l'écran de l'épisode chargé |
| **D34** | `article` et `podcast` rejoignent les routes qui portent la barre d'onglets pour les toasts | Défaut du 36 relevé à la planification : sur un article, un toast se pose sur la barre au lieu d'au-dessus |
| **D35** | Vingt secondes d'attente sans avancer, et la lecture se met en pause avec le toast d'erreur | iOS n'annonce aucune erreur quand le réseau tombe : le lecteur attend sans fin |
| **D36** | Le canal de notification Android s'appelle « Lecture des podcasts », ses boutons sont dits en français | Le paquet nomme le canal `expo_audio_channel`, visible dans les réglages du téléphone, et ses boutons « Seek Backward », que TalkBack lit |

| **D37** | `expo.autolinking.buildFromSource: ["expo-audio"]` dans `apps/mobile/package.json` | Les modules Expo précompilés servent par défaut : sans lui, la build Android prendrait l'AAR du paquet et le correctif n'y serait pas (§13.3) |
| **D38** | Le lecteur est « le plateau jaune » (proposition B), mini-lecteur compris | Rendue par Clément en QCM le 3 décembre 2026, l'option recommandée, sur quatre propositions dessinées à sa demande (« ça doit être un player avec miniature, jauge, etc. ») |
| **D39** | La miniature est partout en 16:9 ; sans miniature, la pochette carrée est recadrée par son centre, sans aplat | Remplace D9 pour l'image : **42 des 46 pochettes du flux sont une image 16:9 entre deux bandes blanches** (15 à 24 % en haut comme en bas), mesuré ; les quatre pleines gardent leur titre au centre. L'aide du back-office corrigée au lot 2 |
| **D40** | Le lecteur est en plein écran, sans barre d'onglets, et se ferme vers le bas | Découle de D38 ; les trois autres routes poussées gardent leur barre. Ses toasts par un `ToastHost` de modale, comme le sondage (38) |
| **D41** | En plus des quatre défauts de D25, le correctif garde le focus audio d'Android pendant un saut ou une attente, et l'arrêt de la musique d'une autre app est durable (`doNotMixPersistent`) | Relevé à la relecture : le paquet rendait le focus à chaque mise en tampon, et la musique d'une autre app repartait à chaque pause |
| **D42** | Le correctif relaie aussi à la session d'Android tous les événements du lecteur | Relevé en recette : saut, vitesse et fin d'épisode n'arrivaient au volet et à l'écran verrouillé que par une relève toutes les 3 s, jamais en pause. `Player.Listener by listener` (`MetadataInjectingPlayer.kt`) ne délègue aucune méthode Java par défaut, et elles le sont toutes ; la 58 a le même défaut |
| **D43** | La pochette est demandée à l'optimiseur à 1 080 px, pas 828 | Prise au lot 2 : la carte du fil fait 1 026 pixels de large sur un iPhone 17 Pro, une image de 828 y serait agrandie. Mesuré en production : 15 à 91 Ko par pochette à 1 080 px, au lieu de 431 Ko à 3,3 Mo |
| **D44** | Pendant la lecture, le pied de la carte dit « En lecture · 46 min restantes », avec l'icône des notes, et ouvre l'écran sans rien changer ; les minutes restantes sont arrondies vers le bas, une au moins | Prise au lot 2 : le §5.1 ne disait rien de l'épisode en cours, et « Écouter » l'aurait relancé ; arrondies vers le haut, elles donnaient « 34 min restantes » sous une durée affichée de 33 min |
| **D45** | L'écran du podcast est une page de la pile montée par le bas (`slide_from_bottom`, geste vertical), pas une modale native ; sous iOS, la tirer vers le bas depuis son haut, de 90 points, la referme aussi | Prise au lot 3, corrige D40 pour les toasts : ceux de la racine s'y posent, sans hôte à part (le toast d'erreur de lecture vu sur l'écran au 17 Pro). Le geste vertical de la pile ne part que de la barre du chevron : sur le reste de l'écran, iOS le cède au défilement (`react-native-screens`), d'où la page tirée |
| **D46** | Sous iOS, tout texte de l'app a une hauteur de ligne d'un centième de point plus courte (`DEEP_TEXT_LINE_SLACK`), posée par le `Text` du design (`lineSlackStyle`) depuis le 5 décembre ; d'abord sur les seuls textes de cet écran (`useDeepLine`, retiré) | Prise au lot 3 : à 200 %, « Shigeru Mizuki, le mangaka qui a perdu un bras » perdait sa troisième ligne, collée coupée au bout de la deuxième. Yoga arrondit chaque bord d'un cadre au pixel puis le range en flottant simple : quand le haut d'un texte et son bas tombent de part et d'autre de 2 048, 4 096, 8 192 ou 16 384 points (depuis le haut de la fenêtre, contenu défilé compris), son cadre sort plus bas que sa mesure (119,99988 points pour 120), et iOS n'y pose pas sa dernière ligne. Mesuré ensuite (§14.6) : dès 100 %, sur d'autres écrans (un titre et des cases du fil, un paragraphe d'article), sur les seuls écrans 3x (le SE est épargné), jamais pour un texte d'une ligne ; étendue à toute l'app par Clément. La mesure, arrondie au pixel au-dessus, ne change pas à 100 %, ni à 200 % pour la lecture et l'action ; les lignes d'un long texte peuvent remonter d'un pixel dans leur cadre (§14.6) ; rien ne bouge sous Android |
| **D47** | Aux tailles d'accessibilité (plus de 150 % : 1,79 et plus sous iOS, 1,8 et 2 sous Android), la vignette du mini-lecteur s'efface ; le titre et le temps prennent sa place | Prise au lot 4 : à 200 % sur l'iPhone SE, « 0:14 sur 39:… » était coupé à côté d'elle. Sans elle, la colonne du texte passe de 159 à 249 points, assez pour « 1:02:30 sur 1:10:00 ». La dernière taille ordinaire d'iOS (1,35) la garde, la hauteur du bandeau ne change pas (`miniPlayerShowsThumb`) |
| **D48** | Le mini-lecteur est lu en trois éléments : l'épisode (son titre entier et sa position, « Ouvre le lecteur »), le bouton, la croix (« Fermer le lecteur », « Arrête l'épisode ») | Le §5.5 en comptait deux, avant que la proposition B (D38) n'ajoute la croix |
| **D49** | Sur l'écran de l'épisode chargé, sans mini-lecteur, le toast garde sa place en bas | Le seul toast de cet écran est « Impossible de lire l'épisode », le temps de sa lecture ; le monter au-dessus des commandes demanderait à l'écran de publier sa hauteur pour un message rare, et il couvrirait alors la jauge |
| **D50** | Le lecteur est branché une fois pour la vie du runtime JS : la racine qui se démonte ne le ferme plus, seule la croix le ferme | Prise au lot 5, sur le relevé du lot 4 : sous Android, changer la taille du texte recrée l'activité, la racine remonte dans le même runtime et le lecteur natif joue toujours ; le nettoyage de `startPlayer` l'arrêtait, puis remettait l'état à zéro. Rien de natif à changer (`OnDestroy` d'`expo-audio` ne suit que le module) ; éprouvé au Pixel, 100 % puis 200 % puis 100 % en pleine lecture |

## 13. Planification

Faite le 3 décembre 2026, sur `feat/ux-37-podcasts`, partie de `main`
(`5da9a39`, les 36, 38, 39 et 40 fusionnés). Le premier commit porte aussi la
migration du site du 38, jouée le matin même.

### 13.1 Remesuré en production, en lecture

- `/api/episodes` : 46 épisodes, 23 podcasts, **11 sans miniature** ; 17
  s'ouvrent dans Spotify, **6 sur le site**, leur plateforme ne les ayant pas
  encore repris. Tous ont une durée, de 10 min 44 à 46 min 41. La réponse
  pèse 21,8 Ko ; les champs du §6 la porteront à une centaine de Ko avant
  compression, à mesurer au lot 2 (D13 tient).
- Le flux porte un fichier pour chacun des 23, `audio/mpeg`, servi par plages
  (206, `accept-ranges: bytes`) ; chaque page `/podcasts/<slug>` du site le
  joue déjà.
- **20 podcasts sur 23 ont des chapitres**, de 6 à 23 : l'écran doit tenir une
  longue liste.
- Les pochettes : 17 PNG et 6 JPEG de 1 920 px, 431 Ko à 3,3 Mo (D31).
- Les descriptions de page : 22 sur 23, en texte brut, 224 à 2 390 signes, six
  avec une adresse ; celles des plateformes sont toutes en HTML (D29).

### 13.2 `expo-audio` 57.0.5, relu dans ses sources

La version qu'attend Expo 57.0.31 (`bundledNativeModules.json`, `~57.0.5`).
Le lecteur, l'arrière-plan, l'écran verrouillé, les interruptions et le
branchement iOS y sont. Quatre défauts, **corrigés seulement dans la 58**, qui
demande Expo 58 (D25) :

| Défaut de la 57.0.5 | Où | Dans la 58 |
|---|---|---|
| Les sauts de l'écran verrouillé sont figés à 10 s, aux deux plateformes | `MediaController.swift`, `AudioControlsService.kt` | options `seekForwardIntervalSeconds` et `seekBackwardIntervalSeconds` (58.0.10) |
| iOS : les commandes s'ajoutent à chaque activation et ne se retirent jamais (`removeTarget(self)` ne vise aucune fermeture) : après la croix puis un autre épisode, « lecture, pause » joue deux fois et s'annule, un saut compte double | `MediaController.swift` | cibles gardées, puis retirées |
| Android : aucune pause au casque débranché | `AudioPlayer.kt` | `setHandleAudioBecomingNoisy(true)` |
| iOS : `replace()` fige l'app plusieurs secondes pendant le chargement (`currentDate`) | `AudioPlayer.swift` | 58.0.7 |

S'y ajoute, au même endroit, le focus audio repris quand la lecture part de la
notification (58.0.8, l'appel entrant). Et deux choses à savoir : `seekTo`
est approximatif sans tolérance donnée ; un saut fait en pause depuis l'écran
verrouillé n'est pas annoncé à l'app, qui relit la position au retour.

**Le micro.** Le plugin, `microphonePermission: false` et
`recordAudioAndroid: false` posés, n'écrit ni phrase ni autorisation ; le
manifeste du paquet ne demande que `MODIFY_AUDIO_SETTINGS`. Sa 57.0.4 ne
plante plus sans la phrase. Reste un risque que seul l'envoi à App Store
Connect lève : l'analyse d'Apple qui réclame une phrase (ITMS-90683) pour du
code d'enregistrement embarqué. Le paquet masque l'appel pour cela ; si elle la
réclamait quand même, une phrase française serait ajoutée, sans demande à
l'écran.

### 13.3 Les pièges prévus

- **Le correctif pnpm et les images Docker.** Les Dockerfiles de la landing et
  du back-office installent depuis `package.json` et le lockfile seuls : sans
  une ligne qui copie `patches/`, l'installation échoue et **aucun des deux ne
  se redéploie**. La ligne ajoutée aux deux, et l'étape d'installation
  construite en local pour les deux avant toute fusion.
- **Prouver que le correctif est compilé.** Corrigé au lot 1 : les modules
  Expo précompilés servent **par défaut** aux deux plateformes. Sur Android,
  le paquet embarque son AAR (`local-maven-repo`), et le correctif Kotlin n'y
  serait pas ; sur iOS, le `Podfile` pose `EXPO_USE_PRECOMPILED_MODULES=1`, et
  seul le fait que la 57.0.5 n'embarque pas de `prebuilds/` la fait compiler.
  D'où `expo.autolinking.buildFromSource: ["expo-audio"]` dans
  `apps/mobile/package.json`, qui vaut aux deux (D37).
- **Les builds en circulation** (15 à 19, runtime 2.0.0, sans le module) :
  D32, et rien par mise à jour à distance avant la sortie.
- **Les icônes de `docs/design-v2`** sont relues par `icons.test.ts` : les
  trois nouvelles au format d'un tracé de 256, comme au 38.
- **Le disque** de la machine, 21 Go libres : une build à la fois, les caches
  de build vidés entre deux si besoin.

### 13.4 Dans l'app, relu sur le code

- La barre d'onglets n'a que deux porteurs, `AppTabBar` (`(tabs)/_layout`) et
  `RouteTabBar` (`u`, `article`) : le mini-lecteur se pose dans les deux,
  au-dessus de `TabBar`, dans le flux. Il pousse donc l'écran sans calcul, et
  `useBottomTabBarHeight`, que personne ne lit, n'a pas à le connaître.
- `toastBottom` ajoute sa hauteur quand il est à l'écran ; `showsTabBar`
  ignore `article` (D34).
- `articleLinkTarget` rend `/podcasts/<slug>` au site, un test le fige : une
  cible `podcast` de plus. Les épisodes liés d'un article sont les mêmes
  cartes (`EpisodePost`), donc la même route.
- L'écran se lit dans la liste des épisodes déjà en mémoire, et la demande si
  elle n'y est pas (arrivée par un article). Un slug inconnu : « Épisode
  introuvable », comme l'article.
- Pour un épisode que sa plateforme n'a pas repris, le lien du pied mène à sa
  page du site.

### 13.5 Le banc

`~/.cache/bento-recette/c37` : la pile locale du site du 36 (`bento-pop-c36`)
avec 23 podcasts semés d'après le flux public, leurs fichiers et pochettes
restant aux adresses de production, lues seulement ; la pile mobile du 40
(`bento-pop-c40`) ; la landing du worktree sur 3236 ; Metro 8081. Les builds de
développement du banc n'ont pas le module : refaites au lot 1, 17 Pro, SE et
Pixel 8. L'optimiseur local refuse l'hôte de production : la pochette y est
brute, sa réduction se vérifie par les tests et par lecture en production.

### 13.6 Les lots

Ceux du §8, chacun validé par Clément avant le suivant :

1. **Le module** : `expo-audio`, son plugin, le correctif et les deux
   Dockerfiles ; `player-rules.ts` et `state/player.ts`, avec leurs tests ;
   une page du catalogue qui lit un vrai épisode. Éprouvé aux trois appareils :
   lecture, plus de cinq minutes en arrière-plan, écran verrouillé (15 et
   30 s), croix puis autre épisode sans commande doublée, réseau coupé (D35) ;
   Info.plist et manifeste relus, aucun micro.
2. **La route et la carte** : les champs du §6, leurs tests, l'e2e de la
   landing ; l'aide du back-office (D9) ; la carte, sa pochette de repli, ses
   deux zones ; les émissions inchangées, mesuré au pixel ; captures à valider.
   Les trois icônes y sont arrivées, la carte s'en servant déjà.
3. **L'écran** : lecteur, barre, vitesses, chapitres,
   description, partage, reprise, le lien d'un article ; captures à valider.
4. **Le mini-lecteur** : aux onglets et aux pages poussées, toasts au-dessus,
   croix, D33 et D34 ; capture à valider.
5. **La recette d'ensemble et la mise en service** : comme au §8 ; la PR
   fusionnée, la landing et le back-office redéployés seuls par Coolify, la
   route lue en production ; puis de nouvelles builds de test, sur demande de
   Clément.

## 14. Livraison

### 14.1 Lot 1, le module (3 décembre 2026)

**Posé** : `expo-audio` ~57.0.5 et son plugin sans micro (`app.json`) ; le
correctif `patches/expo-audio@57.0.5.patch` (les quatre défauts de D25, D36,
D41 et D42, les types du paquet compris) ; `COPY patches ./patches` dans les deux
Dockerfiles ; D37. Dans l'app : `lib/player-rules.ts` (reprise, sauts bornés,
vitesses, chapitre courant, attente trop longue), `state/player.ts` (le
magasin, sans import natif), `lib/player-runtime.ts` (le seul endroit qui
touche `expo-audio`, chargé seulement s'il est là, D32) ; `startPlayer()` au
lancement, qui n'ouvre rien avant le premier « Écouter ». 36 tests. La page
« Banc audio » du catalogue de développement est le **banc du moteur**, pas le
lecteur : l'app livrée ne la montre pas.

**Éprouvé** sur l'iPhone 17 Pro, le SE et le Pixel 8 (builds de développement
compilées depuis la source corrigée, vraies adresses d'épisodes lues par un
relais local en lecture seule) :

| Point | iPhone 17 Pro | iPhone SE | Pixel 8 (émulateur) |
|---|---|---|---|
| Lecture, +30, −15, cinq vitesses, pause | ✅ | ✅ | ✅ |
| Arrière-plan, écran verrouillé | 7 min 40, position juste à la seconde | 5 min 28, idem | 6 min 45, idem |
| Commandes du système | 15 et 30 s annoncés, joués | 15 et 30 s joués | volet et écran verrouillé, icônes « 15 » et « 30 », pochette |
| Croix, puis autre épisode | un seul récepteur par commande, aucun doublon | | session et service retirés, une seule session ensuite |
| Saut en pause hors de l'app, relu au retour | ✅ | | ✅ |
| Réseau figé, puis coupé (D35) | pause et toast à 20 s, reprise au même endroit | | idem |
| Fichier absent | toast immédiat | | toast |
| Fin d'épisode, puis « Lire » | repart du début, reprise effacée | | idem, et par la commande du système ; session à zéro |
| App tuée puis relancée | reprise à 10:10 et 10:29 | | reprise à 3:12 |
| Focus audio (Android) | | | gardé pendant un saut, rendu en pause et à la croix |

Info.plist relu : `UIBackgroundModes: audio`, aucune phrase de micro. Manifeste
fusionné relu : `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, service non exporté, **pas
de `RECORD_AUDIO`**. `:expo-audio:compileDebugKotlin` joué : la source corrigée
est bien celle compilée. Images Docker : l'étape d'installation passe pour les
deux avec `patches/`, et échoue sans (contre-épreuve).

CI rejouée en local : installation au verrou, lint, typage, tests, builds, puis
les 93 tests e2e de la landing.

**À savoir.**

- Le simulateur iOS 26 ne dessine pas les commandes de l'écran verrouillé : les
  ordres y ont été envoyés par MediaRemote (`~/.cache/bento-recette/c37/mr`),
  comme le ferait le système ; leur aspect se regarde sur un vrai iPhone.
- Sur Android, la jauge du volet ne suivait ni un saut en pause, ni la vitesse,
  ni le retour à zéro en fin d'épisode : cause trouvée et corrigée (D42), app
  recompilée, puis relu par `dumpsys media_session` : les cinq vitesses, +30 et
  −15 en pause, la fin d'épisode (0, en pause, focus rendu) et la croix (plus de
  session ni de service) y sont tout de suite. La 58 ayant le même défaut, cette
  partie du correctif se garde à la montée de version.
- Non éprouvables ici, pour la même passe : le casque débranché, un appel
  entrant, le Bluetooth.

### 14.2 Lot 2, la route et la carte (5 décembre 2026)

**Posé, côté site** : `/api/episodes` donne à un podcast `audioUrl`,
`coverUrl`, `description` et `chapters` (§6), dans `lib/episodes-api.ts` : la
description HTML ramenée à du texte (listes en puces, sauts de ligne, entités),
coupée à 4 000 caractères ; les chapitres triés, ceux au-delà de la durée
retirés ; la pochette par l'optimiseur du site à 1 080 px (D43), brute si son
hôte n'y est pas admis. La pochette de l'émission n'est lue que si un épisode
n'a pas la sienne. Les émissions et les champs d'avant ne changent pas. 28
tests de la route, un test e2e de plus sur le bouchon de la landing. Au
back-office, l'aide de la miniature dit « Vide → la pochette carrée de
l'épisode est utilisée dans l'app, recadrée en 16:9 » (D9, D39).

**Posé, côté app** : `lib/episodes.ts` lit les quatre champs (https
seulement) ; `lib/episode-listening.ts` (9 tests) dit où en est l'écoute d'une
carte : nouvel épisode, commencé, en lecture (D44). `EpisodePost` dessine la
carte d'un podcast : la miniature 16:9 ou la pochette recadrée par son centre
(D39), le filet de progression, le titre, et au pied « Écouter »,
« Reprendre · 12 min restantes » ou « En lecture · 46 min restantes » ; deux
zones (D26), l'en-tête et le reste du pied ouvrant l'épisode comme la carte,
pour le doigt seulement (`accessibilite.test.ts` les nomme, et refusera toute
autre zone retirée du lecteur d'écran). Sans `audioUrl`, ou sans le module
audio (D32), la carte d'avant. Les trois icônes de D27, `Button` qui prend
`iconWeight`, et un spécimen « Podcast » au catalogue de développement, ses
trois états. **L'écran `app/podcast/[slug].tsx` est provisoire** : le titre,
le temps et « Lire » ou « Mettre en pause », le temps du lot 3, qui dessine le
plateau jaune.

**Mesuré.** La route, sur la pile locale semée des épisodes publics de la
production (lus seulement) : 23 podcasts avec leur fichier et leur pochette, 20
avec des chapitres, 22 avec une description ; 90,4 Ko (28,3 Ko compressés) au
lieu de 21,9 Ko (6,8 Ko). Les pochettes passées par l'optimiseur de la
production à 1 080 px : 15 à 91 Ko. Les 11 pochettes des podcasts sans
miniature, recadrées en 16:9 : toutes lisibles, mises en planche.

**Éprouvé** sur les builds de développement du lot 1, contre la pile locale :

| Point | iPhone 17 Pro | iPhone SE | Pixel 8 (émulateur) |
|---|---|---|---|
| La carte, l'en-tête, le pied vide : l'écran s'ouvre, rien ne se lance | ✅ | | ✅ |
| « Écouter » lance et ouvre l'écran | ✅ | | ✅ |
| « En lecture » ouvre sans rien changer (D44) | ✅ | | ✅ |
| Pause, puis « Reprendre » au retour au fil | ✅ | | ✅ |
| App relancée | « Reprendre · 33 min restantes » | | |
| Les trois états, au catalogue | ✅ | ✅, bouton sur une ligne | ✅ |
| Plus grande taille de texte | | celle d'iOS : bouton sur deux lignes, rien de coupé | 200 % : idem |
| Sans le module audio (build du 40) | | l'ancienne carte et son lien ↗, aucun plantage | |
| Lecteur d'écran | deux éléments, libellés du §5.1 | | idem, lus par `uiautomator` |
| Émissions | identiques au pixel (écart 0, témoin de l'ancien code chargé) | | |

CI rejouée en local : installation au verrou, lint, typage, tests (1 375 pour
l'app, 385 pour la landing, 411 pour le back-office), builds, puis les 94 tests
e2e de la landing.

**À savoir.**

- Le « S2 · E4 » de la carte recouvre le logo Bento Pop, en haut à gauche des
  pochettes, comme il le fait déjà des miniatures en production.
- Les miniatures des podcasts pèsent 686 Ko en moyenne, servies brutes :
  c'était déjà le cas, et `thumbnailUrl` ne change pas (§6). À reprendre avec
  les autres images du fil, si l'on veut.
- Au banc, le bandeau « Open debugger to view warnings » est l'avertissement
  « Cannot connect to Expo CLI » de la build de développement, sans rapport avec
  le code : lu par le protocole de débogage de Metro, qui exige l'origine
  `http://127.0.0.1:8081` exacte. Toucher le bandeau ouvre React Native
  DevTools, qui prend la place.
- `uiautomator dump` échoue (« could not get idle state ») à 200 % et pendant
  une transition : relire par capture.

### 14.3 Lot 3, l'écran du podcast (5 décembre 2026)

**Posé.** `app/podcast/[slug].tsx` dessine « le plateau jaune » (D38) à partir
de pièces de `src/components/podcast/` : `PodcastScene` (le plateau penché, son
Popy, « S2 · E6 » en `Sticker`, caché au lecteur d'écran), `Scrubber` (la jauge
de D18 : rail encre, partie écoutée jaune, un cran par chapitre, Popy pour
curseur ; glissée en travers seulement, touchée, ajustable au lecteur d'écran
de 30 s et 15 s), `CurrentChapter` et `ChapterList`, `PlayerControls`
(vitesse, 15, lecture ou pause avec l'attente, 30, partage), `EpisodeAbout`
(la description repliée à quatre lignes, puis le lien de la plateforme),
assemblées par `PodcastPlayer`. `usePodcastPlayback` montre l'épisode chargé,
ou, s'il ne l'est pas, sa reprise : sauter, glisser ou toucher un chapitre y
place la lecture sans la lancer (D26). La scène se réduit pour que titre,
jauge et commandes tiennent sans défiler (§5.2) ; un retour haptique marque le
passage d'un chapitre sous le doigt. `lib/podcast-screen.ts` (16 tests) : le
titre sans l'invité, la ligne de l'invité et de la date et ce qu'en lit le
lecteur d'écran (« Saison 2, épisode 6, avec …, publié le … »), les heures
dites, la jauge, les chapitres, la taille de l'image, le partage
(`/podcasts/<slug>`). Un lien `/podcasts/<slug>` d'un article ouvre l'écran
quand l'app sait lire (`article-links`, un test de plus). Au catalogue de
développement, la page « Lecteur » montre les pièces au-dessus du banc audio.

**Éprouvé** sur les builds de développement du lot 1, contre la pile locale :

| Point | iPhone 17 Pro | iPhone SE | Pixel 8 (émulateur) |
|---|---|---|---|
| L'écran, sans défiler jusqu'aux commandes | ✅ | ✅ | ✅ |
| Lecture, pause, 15 et 30, vitesse | ✅ | | lecture, 30 et vitesse ✅, lues par la session Android |
| Jauge glissée et touchée, chapitre touché | ✅ | | jauge touchée et chapitre ✅ |
| La ligne du chapitre en cours mène à la liste | ✅ | | ✅ |
| Description repliée puis dépliée, lien de la plateforme | ✅ | | |
| Un autre épisode ouvert pendant la lecture : rien ne change | ✅ | | |
| Fermer : chevron, glissé depuis sa barre, page tirée (D45) | ✅ | | retour Android ✅ |
| Toast de la racine sur l'écran (D45) | ✅ | | |
| Plus grande taille de texte | 200 % : rien de coupé (D46) | | 200 % : idem |
| Lecteur d'écran | libellés relus par `idb` | | libellés relus par `uiautomator`, plateau et heures cachés |

CI rejouée en local : lint, typage, tests (1 391 pour l'app), builds, puis
les tests e2e de la landing.

**À savoir.**

- Le toast se pose en bas, au-dessus de la zone sûre, et couvre la rangée des
  commandes le temps qu'il reste. Le lot 4 place les toasts au-dessus du
  mini-lecteur ; c'est là que se reprend sa place sur cet écran.
- Ouvert à froid par un lien, l'écran est seul dans la pile : le retour
  d'Android quitte alors l'app (relevé au Pixel) ; le chevron, lui, mène à La
  table.
- À 200 %, « Écouter sur bento-pop.com » passe sur deux lignes au trait
  d'union : c'est le `Button` du design, partout le même.

### 14.4 Lot 4, le mini-lecteur (5 décembre 2026)

**Posé.** `MiniPlayer` (`src/components/podcast/MiniPlayer.tsx`) dessine le
bandeau de la proposition B (D38) : le fond de marque, la progression en filet
sur son bord haut, la vignette 16:9 (la miniature, ou la pochette recadrée,
D39 ; Popy sans image), le titre sur une ligne et « 12:30 sur 39:48 », le
bouton rond crème de l'écran en petit (`PlayButton`, sorti de
`PlayerControls`), et la croix qui arrête et ferme. Le toucher ailleurs rouvre
l'écran de l'épisode. Il se pose au-dessus de `TabBar` dans ses deux porteurs,
`AppTabBar` et `RouteTabBar` (page d'un compte, article, D34), et au bas de
l'écran d'un autre épisode que celui qu'on écoute (D33), dont le tiroir rend
alors la zone sûre au bandeau. Il pousse l'écran, sans animation (D15, §5.5),
et passe sous les feuilles (D16). `PlayableEpisode` porte l'image du bandeau
(`imageUrl`). `lib/mini-player.ts` (10 tests) : sa hauteur selon la taille du
texte, que `toastBottom` ajoute aux toasts quand il est à l'écran
(`miniPlayerShown`, d'après la route de devant), l'heure, ce qu'en lit le
lecteur d'écran, la vignette effacée aux grandes tailles (D47). Au catalogue
de développement, la page « Lecteur » montre deux bandeaux.

**Éprouvé** sur les builds de développement du lot 1, contre la pile locale :

| Point | iPhone 17 Pro | iPhone SE | Pixel 8 (émulateur) |
|---|---|---|---|
| Au-dessus de la barre, sur les cinq onglets | ✅ | La table ✅ | Compose ✅ |
| Page d'un compte, article (D34) | ✅ | | |
| Toucher : l'écran se rouvre, sans bandeau (D33) | ✅ | | |
| Lecture, pause, croix qui arrête et ferme | ✅ | croix ✅ | pause ✅ |
| Au bas de l'écran d'un autre épisode (D33) | ✅ | | |
| Sous une feuille (D16) | ✅ | | |
| Toast au-dessus, 8 points d'écart | ✅ | 200 % ✅ | |
| Plus grande taille de texte | 200 % : 95 points mesurés, comme calculé | 200 % : le temps entier (D47), retour en direct à 100 % | 200 % ✅ |
| Lecteur d'écran | trois éléments relus par `idb` (D48) | | trois éléments relus par `uiautomator` |

CI rejouée en local : lint, typage, tests (1 402 pour l'app), builds. La
landing n'a pas bougé : ses tests e2e n'ont pas été rejoués.

**À savoir.**

- Sous Android, changer la taille du texte recrée l'activité : l'arbre React
  remonte, `startPlayer` se défait puis se refait, et la lecture s'arrête, le
  bandeau avec ; la position est gardée. C'est le lot 1, corrigé au lot 5
  sans rien de natif (D50).
- `uiautomator dump` ne rend pas la main tant que le bandeau compte les
  secondes : mettre en pause avant de relever les libellés.
- Au premier essai, le Pixel montrait l'app d'avant le lot (aucun bandeau) :
  une build de développement Android se recharge (R deux fois) avant la
  recette.

### 14.5 Lot 5, la recette d'ensemble (5 décembre 2026)

**Corrigé (D50).** Sous Android, changer la taille du texte recrée l'activité :
la racine React se démonte puis remonte dans le même runtime JS, quand le
lecteur natif joue toujours. `startPlayer` (`src/lib/player-runtime.ts`)
défaisait le lecteur au démontage, et l'épisode s'arrêtait. Il ne le branche
plus qu'une fois par runtime ; au remontage, seul l'écouteur de l'état de l'app
est rebranché. Rien de natif : la croix reste seule à fermer le lecteur, et le
runtime part avec l'app.

**Éprouvé** sur les builds de développement du lot 1, contre la pile locale :

| Point | iPhone 17 Pro | iPhone SE | Pixel 8 (émulateur) |
|---|---|---|---|
| Les 23 podcasts ouverts et lancés | 23 sur 23 | | |
| Un épisode de bout en bout en vitesse 2 | ✅, puis 0:00 et « Lire » (D12) | idem | idem |
| Taille du texte changée en pleine lecture (D50) | | | 100, 200 puis 100 %, puis 130 % : la lecture continue |
| 130 % | 135 %, la dernière taille ordinaire : l'écran, les chapitres | 135 % : l'écran défile, le mini-lecteur | l'écran, le mini-lecteur au-dessus des onglets |
| 200 % | lot 4 | lot 4 | lot 4 |
| Lecteur d'écran | libellés relus par `idb` aux lots 3 et 4 | | TalkBack : l'écran et le mini-lecteur parcourus, chaque annonce relue |
| Mouvement réduit | | | animations coupées : l'écran se ferme d'un coup, le mini-lecteur est là, la lecture continue |
| Réseau coupé en pleine lecture, mini-lecteur à l'écran (D35) | le tampon épuisé, 20 s, puis la pause et le toast au-dessus du mini-lecteur ; « Lire » reprend au retour du réseau | | le lecteur passe en erreur au bout du tampon : la pause et le toast au-dessus du mini-lecteur ; « Lire » reprend |

Les 23 fichiers audio répondent par plages (206) et ont chacun leur image,
relus en GET. TalkBack, parcouru à la tabulation, lit chaque élément en
français avec son rôle et son indication : « Vitesse, 1 fois », « Change la
vitesse de lecture » ; « Position dans l'épisode, 2 minutes 54 sur 39 minutes
47 », en curseur ; « Chapitres, 23 », en titre ; chaque chapitre, « Akira
Toriyama, le révolutionnaire du shōnen, à 12 minutes 8 », « Va à ce
chapitre » ; le mini-lecteur en trois éléments (D48). Les rôles sont dits dans
la langue de l'émulateur, l'anglais.

Images Docker de la landing et du back-office reconstruites avec le correctif
d'`expo-audio` : l'étape d'installation passe. CI rejouée en local : lint,
typage, tests (1 402 pour l'app, 385 pour la landing, 411 pour le
back-office), builds ; puis les 94 tests e2e de la landing.

**Définition de terminé (§11).** Les points 1 à 5 et 8 sont tenus. Le point 6
l'est pour les tailles ; les lecteurs d'écran lisent le lecteur, mais ne l'ont
pas piloté : les gestes de VoiceOver et de TalkBack ne s'éprouvent que sur un
vrai téléphone, versés au 29 (11-a et 37-a). Le point 7 attend la fusion :
l'aide du back-office est corrigée depuis le lot 2, et la route se lit en
production depuis la mise en service ci-dessous.

**Mis en service le 5 décembre 2026.** PR #161 fusionnée à 17 h 55
(`788859f`) ; Coolify a redéployé la landing et le back-office seuls, sans
migration. Lu en production, en GET seulement : `/api/episodes` rend 46
épisodes, dont les 23 podcasts, chacun avec son fichier, sa pochette et sa
description, 20 avec leurs chapitres ; les 23 émissions sans champ audio,
comme avant. Un fichier répond par plages (206, `audio/mpeg`). Le
back-office sert une nouvelle build, `/login` en 200 ; son aide, derrière la
connexion, se voit en l'ouvrant. Dans l'app, rien ne change avant la
prochaine build : les builds 19 et 18 n'ont pas `expo-audio` et gardent le
lien vers le site (D10, D32). De nouvelles builds de test, sur demande de
Clément.

**Versé au 29.** Le point 37-a (passe B) : l'écran verrouillé et le centre de
contrôle, les casques filaire et Bluetooth, l'appel entrant, une heure écran
éteint sous Android, la reprise après l'app tuée et le vrai mode avion, en
build de production. Au point 11-a (passe F), le lecteur et le mini-lecteur à
la voix, la barre réglée d'un balayage.

**À savoir.**

- Le mode avion de l'émulateur ne coupe pas le flux (sa carte réseau reste
  active), et le simulateur n'en a pas : la coupure passe par un relais local
  du stockage, qui ferme ses connexions sur commande
  (`~/.cache/bento-recette/c37/relais.mjs`, `/__mode?m=ok|gel|coupe`), et la
  page « Lecteur » du catalogue lit à travers lui
  (`bentopop://dev/catalogue/lecteur?base=http://127.0.0.1:8137`).
- Les touchers d'`adb shell input` passent sous TalkBack sans être des gestes :
  ils agissent comme un doigt sans lecteur d'écran. Ils ne disent donc rien de
  ce que TalkBack active.
- La recréation de l'activité, sous Android, remet aussi la navigation à sa
  première route : le manifeste ne compte pas `fontScale` parmi les
  `configChanges` de l'activité, et toute l'app repart ainsi, pas seulement le
  lecteur. Lancée par un lien profond, l'app y revient.

### 14.6 La dernière ligne, pour toute l'app (5 décembre 2026)

**Cherché.** Après le lot 3, une session à part a cherché la perte de la
dernière ligne (D46) sur les autres écrans longs, au 17 Pro et au SE, avec
une sonde temporaire dans le `Text` du design (`onTextLayout` contre
`onLayout`) et une page témoin : deux lignes de `body` posées à cheval sur
chaque puissance de deux, à 0, 1/3 et 2/3 de point.

| Borne (points depuis le haut de la fenêtre) | Cadre raccourci de | Haut à 1/3 de point | Haut à 2/3 |
|---|---|---|---|
| 256, 512, 1 024 | 0,00002 à 0,00006 | rien | rien |
| 2 048 | 0,00012 | ligne perdue | ramené à 1/3 par Yoga : perdue |
| 4 096 | 0,00024 | rien | ligne perdue |
| 8 192 | 0,00049 | ligne perdue | ramené à 1/3 : perdue |
| 16 384 | 0,00098 | rien | ligne perdue |

- Même résultat à 100 % et à 200 % : seule la position compte, la grande
  police ne fait qu'allonger les écrans. TextKit tolère 0,00006 point, pas
  0,00012 : le seuil « au-delà de 1 024 points » noté au lot 3 est la borne
  de 2 048.
- Seuls les écrans 3x : au SE (2x), les bords tombent au demi-point, exact
  en binaire, et rien ne se perd. Un texte d'une ligne ne se perd jamais ;
  Android n'est pas concerné.
- **Cas réels**, sur la pile locale : à 100 %, les trois petites cases d'un
  bento du fil (deux lignes sur trois, « TRACK 8230… ») et le titre d'un
  épisode (une ligne sur deux) ; à 200 %, un paragraphe de l'article
  « Control Resonant » (douze lignes sur treize). Le texte touché change
  avec les données, la largeur de l'écran et la taille du texte.

**Choisi par Clément** entre deux options : la marge dans le `Text` du design,
pour toute l'app (recommandée), ou écran par écran (trois endroits vus,
le reste exposé).

**Posé.** `lineSlackStyle` (`src/design/type.ts`) : sous iOS, la hauteur de
ligne finale d'un texte, celle de son style ou celle que l'appelant impose,
moins `DEEP_TEXT_LINE_SLACK` (0,01). Le `Text` du design la pose sur tous les
textes ; `useDeepLine` et ses cinq appels de l'écran du podcast disparaissent
(ils auraient ôté deux centièmes). Trois tests (`type.test.ts`) : iOS
seulement ; plus de marge que l'arrondi n'en ôte jusqu'à 65 536 points ; la
mesure au pixel inchangée jusqu'à 33 lignes au 3x (49 au 2x), à 100 %, et à
200 % pour la lecture et l'action.

**Comparé au pixel**, sous iOS, entre `main` et la branche, chacune servie par
son Metro à la même build de développement : treize écrans (le fil, deux
articles, l'écran d'un podcast, le profil, celui d'un autre, les réglages, les
crédits, les notifications, Trouver, des commentaires, des abonnés, l'écriture
d'un post), au 17 Pro et au SE, à 100 % et à 200 %, chaque écran lancé à froid
puis défilé jusqu'au bout. Quatre séries alternées (`main`, branche, `main`,
branche), 574 captures chacune : le bruit se lit entre deux séries du même
code, le changement entre deux séries de codes différents seulement.

- **Identiques, au bruit près** : l'écran du podcast, le profil, les réglages,
  les crédits, Trouver, l'écriture d'un post. Les états vides (abonnés,
  commentaires, notifications, profil d'un autre) ne diffèrent que par le
  Popy animé, autant d'une série à l'autre du même code.
- **Réparé** : au 17 Pro à 100 %, les trois petites cases du bento du fil
  montrent leurs trois lignes (« 8230840 » au lieu de « 8230… »).
- **Les lignes des longs textes** : dans un cadre qui ne bouge pas, à partir
  d'une certaine ligne, le texte remonte d'un pixel exact (un tiers de point
  au 17 Pro, un demi au SE). iOS pose chaque ligne au pixel, et le centième
  ôté par ligne s'additionne : au 17 Pro à 100 %, dans un paragraphe de
  l'article « Control », les lignes 1 à 4 restent, les lignes 5 à 8 montent
  d'un pixel, le paragraphe suivant repart à sa place. Vu dans les deux
  articles, aux deux téléphones et aux deux tailles, et dans les titres de
  plusieurs lignes du fil, où un émoji peut aussi se dessiner autrement.
- **Deux bords d'un pixel**, et rien dessous ne bouge : au 17 Pro à 100 %, le
  bas de la vignette d'un épisode du fil (1 592 puis 1 593, son haut à 973,
  l'image recadrée d'autant) ; au SE à 200 %, dans un bento, le bas d'une
  case (513 puis 514) et celui de la rangée du milieu (790 puis 789), leurs
  hauts inchangés. La cause n'est pas prouvée : un arrondi qui bascule, comme
  il en bascule un entre deux séries de `main` (le bas de la case « FILM » du
  SE, 731 puis 732).
- Aucun autre bloc ne se déplace : aucun cadre de texte n'a changé de hauteur
  sur ces écrans. Aux tailles intermédiaires, et pour les styles de la
  catégorie fixe à 200 %, un texte de plusieurs lignes dont la hauteur de
  ligne tombe hors du pixel peut perdre un pixel de mesure (le test le borne
  aux cas sûrs) ; ces tailles n'ont pas été capturées.

Banc dans `~/.cache/bento-recette/derniere-ligne/` (scripts des séries et des
comparaisons, `README.md`).

**À savoir.**

- La build de développement du lot 1 lit la landing à l'adresse figée à sa
  compilation (`expoConfig.extra`), pas à celle du manifeste servi par Metro :
  une autre landing sur un autre port n'y change rien, il faut la servir au
  port compilé.
- Une comparaison de captures de texte se lit en deux métriques : les pixels
  de couleur (saturation au-dessus de 0,25), qui ne bougent qu'avec un bloc,
  et la position de chaque ligne, au centième de pixel ; un écart de glyphe
  seul ne dit rien d'un déplacement.
