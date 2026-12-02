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
- Les fichiers sont des MP3 de 38 à 61 Mo, servis par le stockage de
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
2. Le tap sur un podcast ouvre son écran dans l'app : pochette, titre,
   saison et numéro, date, durée, description, et le lecteur.
3. Lecture, pause, recul de 15 s, avance de 30 s, barre de progression où
   l'on glisse, vitesse 1, 1,25, 1,5 et 2 ; chapitres quand l'épisode en a.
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
- sinon la pochette carrée, toute la hauteur du cadre 16:9, centrée sur un
  aplat `wasabi`, contour encre, comme une pochette posée sur la carte ;
- au pied, « Écouter » avec l'icône de lecture, à la place de « Écouter sur
  Spotify ↗ » ;
- si l'épisode est commencé, un filet de progression sous l'image et
  « Reprendre · 12 min restantes ».

Lu « Podcast : <titre>, saison 2 épisode 4, 48 minutes. Ouvre l'épisode ».

### 5.2 L'écran du podcast

Route `app/podcast/[slug].tsx`, poussée, avec la barre d'onglets (D22 du 33) :

- `TopBar` : retour, « Partager » (l'adresse `/podcasts/<slug>` du site) ;
- la pochette carrée, grande, contour encre, ombre franche ;
- le titre, « S2 · E4 » en `Sticker`, la date et la durée ;
- la barre de progression, temps écoulé et temps restant ;
- les commandes : recul de 15 s, lecture ou pause (gros bouton rond, `yolk`,
  ombre franche), avance de 30 s ; la vitesse en pastille (« 1× ») qui
  tourne entre 1, 1,25, 1,5 et 2 ;
- les chapitres, s'il y en a : une ligne par chapitre, son heure, le courant
  marqué, le tap y saute ;
- la description, repliée à quatre lignes, « Lire la suite » ;
- au pied, « Écouter sur Spotify ↗ » (ou Deezer, Apple), pour qui préfère.

### 5.3 Le mini-lecteur

Au-dessus de la barre d'onglets, sur les onglets comme sur les pages
poussées qui portent la barre, tant qu'un épisode est chargé :

- la pochette en vignette, le titre sur une ligne, un filet de progression ;
- lecture ou pause à droite, et une croix qui arrête et ferme ;
- le tap ailleurs rouvre l'écran du podcast.

Il pousse l'écran comme le bandeau hors connexion (rien ne passe dessous),
et les toasts se posent au-dessus de lui. Il disparaît sur l'écran du
podcast lui-même, et sous les feuilles et modales.

### 5.4 L'écran verrouillé et le centre de contrôle

Titre de l'épisode, « Bento Pop » en artiste, la pochette carrée ; lecture,
pause, recul et avance (de 15 et 30 s sur iOS, selon ce que le système
propose sur Android).

### 5.5 Accessibilité

- La barre de progression est un élément `adjustable` : balayer vers le
  haut ou le bas avance ou recule de 30 et 15 s ; elle lit « 12 minutes 30
  sur 48 minutes ».
- Le bouton principal dit « Lire » ou « Mettre en pause », la pastille
  « Vitesse, 1,5 fois ».
- Le mini-lecteur est lu en deux éléments : l'épisode (« Ouvre le
  lecteur ») et le bouton.
- Mouvement réduit : pas d'animation d'apparition du mini-lecteur.
- 200 % : le titre passe à la ligne sur l'écran, reste sur une ligne dans le
  mini-lecteur (lu en entier).

## 6. Le site

`/api/episodes` gagne, pour un podcast seulement, des champs que les
versions d'avant ignorent :

| Champ | Source | Quand |
|---|---|---|
| `audioUrl` | `audio_url` | en https, et `audio_published_at` passée |
| `coverUrl` | `audio_image_url`, sinon `landing_podcast_settings.image_url` | en https |
| `description` | `audio_description`, sinon `description` | texte brut, 2 000 caractères au plus |
| `chapters` | `chapters` | `[{label, startSeconds}]`, triés, dans la durée |

Rien d'autre ne change dans la réponse : `thumbnailUrl` reste la miniature
16:9 seule, `platform` et `openUrl` restent ceux d'aujourd'hui (la carte
d'une vieille version garde son tap vers Spotify).

Au back-office, l'aide de la miniature dit la vérité : « Vide → la pochette
carrée de l'épisode est utilisée » (D9).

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
  VPS qui héberge Supabase, comme une écoute sur le site ; le cache disque de
  l'appareil garde les plages déjà lues.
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
| **D7** | Recul de 15 s, avance de 30 s | L'usage des applis de podcast ; l'écran verrouillé d'iOS les propose |
| **D8** | Quatre vitesses, 1, 1,25, 1,5, 2 | Celles du lecteur du site |
| **D9** | La pochette carrée remplace une miniature absente, centrée sur un aplat ; l'aide du back-office est corrigée | 11 podcasts sur 23 sans miniature ; le repli « cover Spotify » annoncé n'existe pas |
| **D10** | Un podcast sans fichier audio garde son lien vers sa plateforme | Aucun aujourd'hui, mais un épisode peut sortir sur Spotify avant son fichier |
| **D11** | La reprise rangée sur le téléphone, par épisode | Pas de compte exigé pour écouter ; pas de table de plus |
| **D12** | Écouté à 95 %, il repart du début | Le générique de fin ne doit pas bloquer l'épisode à 30 s de la fin |
| **D13** | Champs ajoutés à `/api/episodes`, pas de route nouvelle | Une seule lecture pour le fil et le lecteur ; les versions d'avant ignorent les champs en plus |
| **D14** | Le plugin d'`expo-audio` sans micro, ni phrase iOS, ni `RECORD_AUDIO` | Ses défauts les ajoutent ; une autorisation inutile se déclare aux stores et peut faire rejeter l'app, comme la phrase Face ID retirée (D24 du 29) |
| **D15** | Le mini-lecteur pousse l'écran, au-dessus de la barre | Rien ne doit passer dessous ; le bandeau hors connexion fait de même |
| **D16** | Le mini-lecteur se cache sous les feuilles et modales | Une feuille couvre tout, comme le veut le guide |
| **D17** | Les icônes de lecture prises au même jeu, Phosphor, en bold et fill (`play`, `pause`, `clock-counter-clockwise`, `clock-clockwise`), versées dans `docs/design-v2/design-system/icones/` | Aucune des 72 ne convient ; même règle qu'au 38 (D19) |
| **D18** | La barre de progression est un composant maison, `adjustable` | Aucun curseur dans le design system ; pas de module natif de plus pour un curseur |
| **D19** | Le partage donne la page du podcast sur le site | Elle s'ouvre partout et a son propre lecteur |
| **D20** | Pas de liens universels pour `/podcasts/*` | Comme `/blog/*` (D9 du 36) : la 1.1 les recevrait |
| **D21** | Le service de premier plan Android déclaré dans la Play Console à la sortie | Exigé pour une app qui joue en arrière-plan sur Android 14 et plus ; à vérifier dans la console |
| **D22** | Pas de décompte d'écoutes dans ce chantier | Non demandé ; signalé à l'équipe (§9) |
| **D23** | Le mini-lecteur garde l'épisode après une pause, jusqu'à la croix | Reprendre d'un tap, comme les applis de podcast |
| **D24** | L'app tuée, la lecture s'arrête et reprendra à sa position | Le système le veut ; la reprise est rangée |
