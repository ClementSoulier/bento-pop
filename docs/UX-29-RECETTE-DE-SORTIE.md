# Chantier 29 · La recette de sortie

> Spécification écrite le 27 octobre 2026, à partir du code de
> `feat/ux-27-succes` (`734d736`, la PR #105, elle-même sur la #104, la #103,
> la #102 et la #101), des spécifications des chantiers 1 à 28, et de lectures
> faites sans rien écrire : la base mobile, projet « My Bento Pop », la fiche
> publique de l'App Store, et les pages d'aide d'Apple et de Google. Aucune
> écriture en production.
>
> **Arbitrages rendus le 27 octobre 2026 par Clément**, en QCM, D1 à D3
> (§11) : la sortie s'appelle **2.0.0** ; elle **attend le lot 5b du 17**,
> donc la clé APNs et le compte FCM ; elle se met en ligne **d'un coup**,
> plutôt qu'en publication échelonnée. D4 à D24 sont pris par la
> spécification, sauf l'âge minimum (D23), rendu ensuite par Clément en
> QCM, l'option recommandée : **15 ans**.
>
> **Ce chantier ne se termine qu'à la sortie**, par la recette sur deux vrais
> téléphones, en build de production. Fait le 27 octobre, avant elle : la
> liste de sortie, rassemblée et dédoublonnée (§4) ; les fiches des stores,
> prêtes à recopier (§6) ; les notes de version (§7) ; la 2.0.0 dans
> `app.json` ; une répétition de la build de release au simulateur et à
> l'émulateur, sur une pile Supabase locale (§8). La liste se coche sur la
> page « Mes tâches Bento Pop » (D5). Le même jour, les deux suivis de code
> que la préparation a trouvés : VoiceOver en français (D18), et les textes
> légaux justes, l'âge de 15 ans compris (D14, D23). Sur
> `feat/ux-29-recette-de-sortie`, **PR #106**, fusionnée le 27 octobre au
> soir avec les PR #101 à #105 ; l'étape 1 de l'ordre de sortie faite le
> 28 octobre : tout est en service (§3).
>
> **Le 28 octobre, la sortie attend aussi la refonte visuelle** (D25),
> dessinée le même jour dans Claude Design et devenue les chantiers 30 à 34
> de la roadmap : une étape de plus au §3, entre le 5b et la répétition. Le
> dossier du design est dans [`docs/design-v2/`](./design-v2/LISEZMOI.md).
>
> **Le 2 décembre, la sortie attend aussi les chantiers 36 à 40** (D26),
> cinq évolutions demandées par Clément pour la 2.0.0 : les articles du
> blog, les podcasts écoutés dans l'app, le sondage de la semaine, « Mêmes
> goûts » et les push sociaux. Une étape de plus au §3, avant la build de
> production, et la répétition à refaire après eux.
>
> **Le 1er décembre, la répétition refaite**, après le 5b et toute la
> refonte (§8.2), sur `chore/ux-29-repetition-release` : la release, iOS et
> Android, démarre, se branche, publie et lit sans défaut bloquant. Elle a
> trouvé l'aide du pseudo inexacte à l'inscription, et le script de release
> locale trop confiant dans le Java de la machine : les deux corrigés le même
> jour (§9.2). Le même après-midi, Clément a choisi en QCM le correctif du
> plantage au rechargement, plus de rechargement au lancement (PR #130), et
> une police libre à la place d'Extenda, Gasoek One (PR #131) ; **la
> répétition est refaite sur l'ensemble des PR #127 à #131** (§8.3), sans
> défaut bloquant. Clément les a fusionnées le même jour : `main` (`63f9958`)
> est l'arbre répété, à l'octet près. Feu vert donné pour la build de
> production (§3, étape 5), lancée par l'agent.

---

## 1. Où en est la sortie

Relevé le 27 octobre 2026 ; la base et le back-office, le 28.

| Quoi | État |
|---|---|
| App Store | **1.1**, servie depuis le 7 septembre, classée **4+**, iOS 16.4 minimum |
| Play Store | **0.1.0**, relevé le 17 septembre |
| `app.json` | **2.0.0** (D1), au lieu de la 1.3.0 |
| Builds jamais publiées | la 1.2.0 et la 1.3.0, construites en septembre, sur TestFlight et le canal interne |
| Base de production | toutes les migrations des chantiers ; celles du 22, du 12, du 23, du 24, du 25 et du 27 appliquées le 28 octobre, chacune contrôlée en lecture |
| Back-office et landing | le code de toutes les fusions ; le domaine `moderation.bento-pop.com` posé chez Resend le 28 octobre |
| Notifications push | le battement du 17 en service depuis le 26 septembre, sans destinataire ; le 5b fait et recetté le 28 octobre (PR #108), la clé APNs et le compte FCM posés le même jour |
| Refonte visuelle | ajoutée le 28 octobre : les chantiers 30 à 34, avant la sortie (D25) ; le design versé dans `docs/design-v2/` ; les cinq faits, recettés et fusionnés du 30 octobre au 1er décembre (PR #110, #112, #119, #120 et #124), leurs parts versées au §4 |
| Répétition en release | refaite le 1er décembre sur `main` après la PR #124, sans défaut bloquant (§8.2) |

**Vingt-trois chantiers touchent l'app** depuis la 1.1 : les 2, 3, 5, 6, 7, 8,
9, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27 et 28. Le 4 est
absorbé par les 2 et 3, le 10 par le 21, le 26 par les 20, 22, 23 et 25 ; le
1 est sur le web et le 14 au back-office. S'y ajoutent, depuis le 28
octobre, les cinq de la refonte visuelle, les 30 à 34 (D25).

---

## 2. Pourquoi une recette à part

Décidé le 17 septembre 2026 : un chantier se fusionne après sa recette au
simulateur et à l'émulateur, ce qui demande un vrai téléphone s'ajoute à la
liste de ce chantier, et **la sortie store unique attend que la liste soit
vide**. Le simulateur ne montre ni la voix de VoiceOver et de TalkBack, ni
l'haptique, ni la fluidité d'une build de production, ni les notifications
de l'environnement de production d'APNs, ni les apps tierces (Instagram,
TikTok, WhatsApp, YouTube).

Une build de production ne se comporte pas non plus comme une build de
développement : pas de LogBox, le code embarqué plutôt que servi par Metro,
la mise à jour à distance active au lancement, cf.
[`DEPLOIEMENT-MOBILE.md`](./DEPLOIEMENT-MOBILE.md) §5. D'où la répétition du
§8, avant la build EAS.

---

## 3. L'ordre de sortie

| # | Étape | Qui | Fait quand |
|---|---|---|---|
| 1 | Les fusions et les mises en service des 22, 12, 23, 24, 25 et 27, le back-office redéployé | Clément ; l'agent passe les contrôles en lecture seule | chaque `scripts/check-*.sql` rend l'attendu : ✅ le 28 octobre, tous |
| 2 | Le lot 5b du 17 : la clé APNs et le compte FCM dans EAS, `google-services.json` dans l'app, la recette de bout en bout en local | Clément pour les clés et le fichier, l'agent pour le reste | une notification reçue et tapée au simulateur et à l'émulateur : ✅ le 28 octobre, PR #108 |
| 3 | La refonte visuelle, chantiers 30 à 34 de la roadmap (D25) | l'agent ; Clément pour les arbitrages de chaque chantier et ses fusions | chaque écran identique à sa maquette de `docs/design-v2/`, au simulateur et à l'émulateur : ✅ le 1er décembre, le 34 fusionné (PR #124) |
| 4 | La répétition de la build de release (§8), refaite après le 5b et la refonte | l'agent | elle démarre, se branche, publie et lit sans défaut bloquant : ✅ le 1er décembre (§8.2), et de nouveau sur l'ensemble des PR #127 à #131 (§8.3) |
| 4 bis | Les évolutions du 2 décembre, chantiers 36 à 40 de la roadmap (D26), puis la répétition refaite sur l'ensemble | l'agent ; Clément pour leurs fusions et leurs mises en service | les cinq faits, recettés au simulateur et à l'émulateur, fusionnés ; leurs parts versées au §4 ; la répétition sans défaut bloquant : ✅ les cinq fusionnés au 5 décembre ; la répétition locale n'est pas refaite, les builds iOS 20 et Android 19 de l'étape 5, recettées sur appareil à l'étape 6, en tiennent lieu |
| 5 | La build de production 2.0.0 : `pnpm release` depuis `apps/mobile`, avec la clé de site du captcha, `EXPO_PUBLIC_TURNSTILE_SITE_KEY`, posée le 1er décembre dans les environnements `production` et `preview` d'EAS (DEP §2.3 ; sans elle, la build s'arrête) ; les builds 2.0.0 d'avant la PR #142 n'ont pas le captcha, il en faut une après sa fusion ; à partir d'avril 2027, Apple refuse une build qui n'est pas compilée sous Xcode 27 : le chantier 41 de la roadmap d'abord | l'agent, sur le feu vert de Clément | elle arrive sur TestFlight et sur le canal interne de Play : ✅ le 5 décembre, iOS 20 et Android 19, depuis `main` 1e64a5a, tous chantiers compris ; ce sont les candidates de la sortie |
| 6 | La recette de sortie : la liste du §4 et les parcours du §5, sur un iPhone et un Android | Clément, l'agent lisant la base et les journaux sans rien écrire | la liste est vide |
| 7 | Les fiches des stores du §6, la déclaration de la lecture en arrière-plan (§6.7) et sa vidéo, les captures, les notes de version du §7 | l'agent, dans le Chrome de Clément, à sa demande (5 décembre) ; Clément pour la vidéo mise en ligne | chaque fiche enregistrée |
| 8 | La soumission : l'App Store en revue, Play du canal interne à la production | Clément | les deux stores servent la 2.0.0, à 100 % (D3) |
| 9 | Le jour même : `ios_latest_version` et `android_latest_version` à `2.0.0` ; puis « Captcha protection » allumé dans Supabase, jamais avant (DEP, « Le jour de la sortie : exiger le captcha ») | Clément, au back-office, puis au tableau de bord de Supabase, où il colle lui-même la clé secrète | le bandeau de mise à jour s'affiche dans la 1.1 ; un premier lancement de la 2.0 crée son compte, et un code part |
| 10 | Après : le plancher de version (D8 du 13), la première édition, une vraie mise à jour à distance, appliquée au démarrage suivant depuis le 1er décembre (12 quater) | Clément, l'agent pour la mise à jour | cf. §4, passe G |

**Une correction trouvée à l'étape 6** repart de l'étape 4 : correctif,
répétition, nouvelle build. Le numéro de build suit tout seul
(`autoIncrement`), la version reste 2.0.0.

---

## 4. La liste de sortie

Cinquante-quatre points, rassemblés le 27 octobre depuis la roadmap et les
vingt-six spécifications, puis dédoublonnés, deux de plus versés par le 30
le 30 octobre (30-a, 30-b), trois par le 31 le 5 novembre (31-a à 31-c) et un par
le 32 le 28 novembre (32-a) ; le 33 n'en ajoute aucun le 30 novembre, ses écrans se
relisant dans des points existants ; le 34 en verse un le 1er décembre (34-a), le 40
un le 2 décembre (40-a), le 36 un le même jour (36-a), le 38 un aussi (38-a) : un contrôle demandé par
plusieurs chantiers n'a qu'une ligne, numérotée au chantier qui en tient la
version la plus complète. Chaque point dit d'où il vient : *versé*, listé par
la roadmap au chantier 29 ; *spec seule*, laissé à l'appareil par une
spécification sans figurer dans cette liste ; *implicite*, jamais vu sur
l'appareil concerné, sans renvoi écrit. La liste se coche sur la page « Mes
tâches Bento Pop » (D5).

**Les sources**, abrégées : RM, la roadmap ; UX-NN, la spécification du
chantier NN ; REC, `RECETTE-MOBILE.md` ; MAJ, `MISES-A-JOUR-APP.md` ; DEP,
`DEPLOIEMENT-MOBILE.md` ; ROLES, `RELEVE-ROLES-IOS.md` ; SC,
`STORE-COMPLIANCE.md`.

**Les prérequis communs**, cités par leur code :

- **P1 · La build de sortie** : la 2.0.0 de production, installée par
  TestFlight et par le canal interne de Play, sur un vrai iPhone et un vrai
  Android, plus un second téléphone quand le point le dit. Une build de
  développement ne vaut pas : elle charge son code depuis Metro, la mise à
  jour au lancement y est éteinte, et LogBox y montre ce qu'une build de
  production tait.
- **P2 · Les migrations en production** : celles des 22, 12, 23, 24, 25 et
  27, dans cet ordre, chacune suivie du redéploiement qu'elle appelle.
  Rempli le 28 octobre : toutes appliquées et contrôlées, le back-office à
  jour.
- **P3 · Écrire en production**, avec les comptes de P6 seulement.
- **P4 · Le 5b du 17** : la clé APNs et le compte de service FCM dans EAS,
  `google-services.json` dans l'app et une build Android neuve ;
  `EXPO_ACCESS_TOKEN` posé sur le back-office. Rempli le 28 octobre (PR
  #108), sauf `EXPO_ACCESS_TOKEN`, qui attend le robot d'Expo (D17 du 17).
  Push est coché depuis le même jour sur l'identifiant d'app : les profils
  d'approvisionnement iOS sont à refaire à la build 2.0.0, ce qu'EAS fait
  seul s'il accède à Apple, connexion de Clément ou clé d'API App Store
  Connect ; Apple a refusé celle de l'outil le 28 octobre (`-20209`).
- **P5 · Resend** : `auth.bento-pop.com` en service depuis le 26 octobre,
  `moderation.bento-pop.com` depuis le 28, à la mise en service du 22 ; 100
  mails par jour pour tout le compte, codes et modération ensemble.
- **P6 · Deux comptes de recette** (D16) : celui de Clément et un compte de
  recette gardé par une adresse de l'équipe, supprimé à la fin avec tout ce
  qu'il a écrit. Les signalements de recette se classent sans suite au
  back-office.

**Avant la soumission, tout sauf la passe G** (D15).

**La refonte visuelle (D25)** change l'apparence de presque chaque écran :
les points qui tiennent à l'apparence se relisent après elle, comme 13-a,
dont la puce devient « CRÉA » et le titre passe en Fredoka SemiCondensed.
Chacun des chantiers 30 à 34 verse ici sa part à sa livraison, comme les
autres : au moins le mouvement réduit, les boîtes de dialogue qui gardent
le focus de VoiceOver et le nouvel ordre des onglets lu à voix haute. Le 30,
le socle, a versé la sienne le 30 octobre : 30-a et 30-b en passe B, les cinq
retours haptiques du design en 3-a, la boîte de dialogue, la feuille et la
notification reçue app ouverte en 11-a ; ses composants n'entrent dans les
écrans qu'aux 31 à 34, qui nommeront les leurs. Le 31 a versé la sienne le
5 novembre : 31-a et 31-b en passe B, 31-c en passe G, le retour d'un onglet
en 3-a, le gris de la barre refaite en 11-c, la barre, le bandeau, l'accueil
et la mise à jour requise en 11-a. Le 32 a versé la sienne le 28 novembre :
32-a en passe E, l'image partagée dans une vraie story ; ses retours haptiques
en 3-a ; la notification de validation sur le composer refait en 17-a ; le
composer, la recherche, les demandes et le pseudo en 11-a. Le 33 a versé la sienne
le 30 novembre : ses retours haptiques en 3-a ; le fil refait en 2-a et 2-b ; le
bandeau hors connexion du design en 2-c ; la ligne de date, la case Créateur vide et
l'onglet Profil refaits en 8-e, 13-a et 21-d ; La table, Trouver, les profils, les
listes et les feuilles en 11-a. Le 34 a versé la sienne le 1er décembre : 34-a en passe B,
l'export et sa feuille de partage ; la notification reçue app ouverte, montrée par l'app, et la
bannière du système sous une boîte, une feuille ou une modale (D6, D21 du 34), en 17-a, Android
compris ; les vrais codes de « Garde ton compte », « J'ai déjà un compte » et « Reconnecte-toi »
refaits en 28-a ; le compte, les réglages, le profil à modifier, les crédits et Notifs en 11-a.

**Les évolutions du 2 décembre (D26)** versent aussi leur part, chacune à sa livraison. Le 40 a
versé la sienne le 2 décembre : 40-a en passe D, les cinq sortes de push sociaux reçues et
touchées sur de vrais téléphones, l'écran verrouillé compris, avec le service de production
d'APNs ; les six interrupteurs des notifications, la carte « Sois prévenu tout de suite » et la
notification sociale reçue app ouverte en 11-a. Le 36 a versé la sienne le même jour : 36-a en passe E,
l'article partagé et ses liens suivis sur de vrais téléphones, le mail et l'app YouTube compris ;
la carte d'un article et l'article de haut en bas en 11-a. Le 38 aussi : 38-a en passe E, le vote
au sondage de la semaine contre la production, la migration du site jouée ; le bandeau, sa croix
et la feuille du sondage en 11-a.

### Passe A · Avant d'installer, puis au premier lancement

Sur chaque téléphone, dans cet ordre. Les deux premiers points supposent la version du store encore installée : les faire avant tout le reste.

- **21-b · La mise à jour depuis la 1.1, sur un téléphone qui bloquait des comptes.** iOS ; Android en 21-e. Versé.
  - Prérequis : Un téléphone sur la 1.1, avec des blocages ; P1, P2 (migration du 22).
  - Gestes : Sur un iPhone qui a la 1.1 de l'App Store et des comptes bloqués, installer la build de sortie par-dessus ; lancer.
  - Attendu : « les blocages repris au premier lancement, rattachés à leur compte » ; la session gardée ; au passage, la liste locale versée une fois en base (D9 du 22).
  - Sources : RM:1193-1195 ; UX-21:759-764, UX-21:882 ; UX-22:818 ; UX-28:546-548
- **21-e · La mise à jour depuis la 0.1.0 du Play Store, sur un Android qui bloquait des comptes.** Android. Ajouté le 27 octobre, pendant de 21-b.
  - Prérequis : Un Android sur la 0.1.0, avec des blocages ; P1, P2 (migration du 22).
  - Gestes : Sur un Android qui a la 0.1.0 du Play Store et des comptes bloqués, installer la 2.0.0 du canal interne par-dessus ; lancer.
  - Attendu : Comme 21-b : les blocages repris au premier lancement, rattachés à leur compte ; la session gardée.
  - Sources : RM:1193-1195 (pour la 1.1) ; relevé du 27 octobre, ambiguïté 12
- **11-b · Démarrage à froid en mode avion.** Les deux. Versé.
  - Prérequis : P1 : une build de développement « charge son code depuis Metro ».
  - Gestes : App fermée, mode avion activé, ouvrir l'app ; deux fois.
  - Attendu : « L'app doit s'ouvrir, sans rester sur le jaune » ; « aucune légende de mise à jour ». Hors ligne, un compte connu retombe sur l'accueil : défaut connu, hors du point.
  - Sources : RM:151-152, RM:1356 ; UX-11:417, UX-11:691-697, UX-11:1018-1023 ; MAJ:285-288
- **16-c · La reprise d'un brouillon, et un premier lancement sans réseau.** Les deux. Versé.
  - Prérequis : P1 ; une installation neuve.
  - Gestes : Installation neuve, réseau coupé au premier lancement, pour que `signInAnonymously` échoue ; parcourir l'accueil, composer ; fermer l'app ; rétablir le réseau, relancer ; publier.
  - Attendu : Le cas du rejet App Store 2bf822e0, « transformé en chemin qui marche » : on compose sans session, le brouillon est repris après le redémarrage, la publication passe une fois en ligne.
  - Sources : RM:1313-1316 ; UX-16:940-942, UX-16:1053-1058
- **8-c · La boîte d'autorisation d'iOS ouverte par la question du rappel, puis un refus.** iOS. Versé.
  - Prérequis : P1 ; une installation neuve.
  - Gestes : Sur un iPhone qui n'a jamais autorisé les notifications : répondre « Oui » à la question du rappel, refuser dans la boîte du système ; quitter à nouveau un bento prêt.
  - Attendu : « ni question ni lien ensuite » : quand le système ne peut plus demander, « ni la question ni le lien ne s'affichent ».
  - Sources : RM:1258-1259 ; UX-08:281-286
- **2-b · Le fil et la page d'un bento sur réseau mobile, cache vide.** Les deux. Versé (19) ; spec seule (2, budget du §8) ; spec seule, assumé (7).
  - Prérequis : P1 ; une carte SIM avec données ; la route des épisodes, en service depuis le 24/10.
  - Gestes : En 4G, Wi-Fi coupé, après une installation neuve : ouvrir « La table », défiler jusqu'aux épisodes et à leurs vignettes ; ouvrir la page d'un bento ; revenir sur l'onglet.
  - Attendu : Premier post peint en moins de 1,2 s, cache vide, en 4G ; les vignettes de YouTube et du site, de 78 à 166 ko, arrivent ; le fil n'attend pas les épisodes plus d'une seconde (D14 du 19) ; second passage sans requête d'image ; la page d'un bento sans attente (45 à 48 ms au p50 en filaire, le gain sur réseau mobile « extrapolé »).
  - **Versé par le 33 le 30 novembre : le fil et la page d'un compte sont refaits (`Post`, le plateau en `feed`, la carte d'un épisode du design), leurs requêtes inchangées (D5 du 33) ; les mesures ci-dessus se reprennent sur eux.**
  - Sources : RM:1242-1243 ; UX-02:586-593 ; UX-19:466-469, UX-19:733 ; UX-07:1225-1226, UX-07:1465
- **2-c · Passer hors ligne en cours d'usage.** Les deux, iPhone surtout. Spec seule (2) ; implicite sur iPhone (6, 7, 11) : le simulateur iOS n'a pas de mode avion.
  - Prérequis : P1
  - Gestes : En défilant « La table », passer en mode avion ; dans « Trouver », lancer une recherche ; ouvrir la page d'un bento, puis rétablir le réseau et taper « Réessayer » ; sur iPhone, ouvrir hors ligne la modale de recherche d'une case.
  - Attendu : Fil : « échec propre, pas d'écran blanc, la liste déjà chargée reste affichée » ; « Trouver » : « le message d'erreur et le bouton « Réessayer » » ; page : « Connexion perdue » et un bouton, « sans attendre », puis la page se remplit ; le bandeau « Pas de connexion » ne recouvre aucun contrôle ; dans la modale, feuille native d'iOS, le bandeau ne se voit pas, ce que le 11 assume.
  - **Versé par le 33 le 30 novembre (D9 du 33) : le bandeau est le `Banner` « offline » du design, une bande d'encre, la barre d'état peinte en encre au-dessus, qui pousse l'écran au lieu de le recouvrir, sur tous les écrans ; il s'annonce toujours. Vu à l'émulateur en mode avion, à 1,0 et 2,0, jamais sur un iPhone, que le simulateur ne met pas hors ligne.**
  - Sources : UX-02:771-772 ; UX-06:775 ; UX-07:1067-1069, UX-07:1110-1112, UX-07:1178-1179 ; UX-11:325-327, UX-11:560-564

### Passe B · Seul, sur chaque téléphone

Après les parcours du §5, ce que seul un vrai téléphone montre : l'haptique, la fluidité, l'iPhone SE en main.

- **3-a · Haptique.** Les deux. Versé (3, 11) ; spec seule (6).
  - Prérequis : P1 : ni simulateur ni émulateur ne restituent l'haptique.
  - Gestes : Dans le composer : taper une tuile d'« Au menu » ou d'un résultat, revenir sur la case remplie ; remplir les six cases d'affilée ; vider une case ; provoquer un échec d'écriture. Dans « Trouver » : taper une puce de suggestion.
  - Attendu : Selon le 3 : un impact léger au tap d'une tuile, un succès quand la case est remplie au retour sur le composer, une erreur à l'échec ; l'haptique « n'est pas envahissante au sixième déclenchement ». Selon le 11 : « se sentir une fois, au moment de la validation, jamais en double ». Puces : un retour de sélection. Les deux attendus divergent (D17).
  - **Décidé le 27 octobre (D17), d'après `src/lib/haptics.ts` : un impact léger au toucher d'une tuile, d'une puce de « Trouver » ou du cœur ; le motif « succès » quand la case est enregistrée ; le motif « erreur » sur un échec d'écriture. Rien en vidant une case.**
  - **Versé par le 30 le 30 octobre (D11, D23 du 30) : les écrans refaits aux 31 à 34 adoptent les cinq retours du design, une sélection légère (un onglet, une puce, un interrupteur), un impact moyen (le cœur), « succès » (une publication, un code validé), « avertissement » (l'ouverture d'une confirmation destructive) et « erreur » (un code faux), chacun joué une fois par l'écran ; les attendus ci-dessus se relisent avec eux. Appelés au simulateur et à l'émulateur sans erreur, jamais sentis.**
  - **Versé par le 31 le 5 novembre (D13 du 31) : une sélection légère à chaque changement d'onglet, une seule fois, et rien en retouchant l'onglet courant. Appelée sans erreur, jamais sentie.**
  - **Versé par le 32 le 28 novembre (D13, D18 du 32) : dans la recherche d'une case, une sélection légère au toucher d'un item, « succès » à la case enregistrée, « avertissement » à l'ouverture de la confirmation qui efface un pourquoi, « erreur » à un échec d'écriture ; au sixième item, un seul « succès », celui de la célébration et de ses confettis, et non deux ; un « succès » à la publication, avec ses confettis ; « erreur » quand la publication échoue au pseudo. Chacun une fois par événement, aucun à une relance, à une annulation ni à un remplacement. Appelés au simulateur et à l'émulateur, comptés dans le code, jamais sentis.**
  - **Versé par le 33 le 30 novembre (lot 7 du 33) : l'impact moyen du cœur à chaque appui, dans La table et sur la page d'un compte, « erreur » si l'écriture échoue ; une sélection légère au toucher d'une puce de « Trouver », au changement d'onglet de La table et des abonnés, rien en retouchant l'onglet courant, et au toucher d'un onglet de la barre que porte la page d'un compte ; « avertissement » à l'ouverture de « Bloquer », de « Retirer » et de « Supprimer ». « Suivre » ne joue rien, comme avant, le guide ne lui en donnant aucun. Les gestes ci-dessus s'y ajoutent : aimer puis retirer son cœur, changer d'onglet, bloquer, retirer un abonné, supprimer son commentaire. Appelés au simulateur et à l'émulateur, comptés dans le code, jamais sentis.**
  - Sources : RM:148, RM:216, RM:427-428, RM:1353, RM:1354 ; UX-03:55, UX-03:604-613, UX-03:929, UX-03:1009, UX-03:1052-1053 ; UX-06:440-442, UX-06:770-771, UX-06:921-923 ; UX-11:411, UX-11:676-678 ; DEP:163
- **2-a · Fluidité de « La table » en build de production.** Les deux. Versé.
  - Prérequis : P1 : au simulateur et en build de débogage, « ni l'un ni l'autre ne prouve quoi que ce soit ». Des bentos d'édition dans le fil pour la part du 13 (D15).
  - Gestes : Dérouler « La table » d'un bout à l'autre, deux fois ; sur Android, en défilement rapide ; avec des bentos d'édition, des boîtes de tailles différentes qui se succèdent (13). Mesurer si possible, `dumpsys gfxinfo` contre une app système, comme au §12.2 du 2.
  - Attendu : « pas de saccade perceptible, pas de cellule blanche persistante » ; « pas de cellule blanche visible plus d'une image » ; mémoire « stable, pas de croissance monotone ». Repère : 62,5 % de trames saccadées à l'émulateur en build de débogage, 1,3 % pour le témoin.
  - **La part des éditions passe en G, après le plancher (D15).**
  - **Versé par le 33 le 30 novembre : le fil est refait, chaque bento en `Post` du design et son plateau en `feed`, les épisodes en carte du design ; la fluidité se mesure sur lui. Le repère ci-dessus vient du fil d'avant.**
  - **Versé par la répétition du 1er décembre (§8.2) : sur Android, regarder aussi les changements d'écran, où Reanimated journalise des rafales d'avertissements. `adb logcat -s Reanimated` pendant la passe dit s'il en reste, et une saccade à ce moment-là les désignerait.**
  - Sources : RM:149-150, RM:215, RM:242, RM:402-404, RM:1352, RM:1354-1355 ; UX-02:586-593, UX-02:792-793, UX-02:924, UX-02:926-958 ; UX-11:414, UX-11:685-687 ; UX-13:979 ; DEP:161-162
- **8-e · La ligne de date et son compteur sur iPhone SE, en grand texte.** iOS (SE). Versé.
  - Prérequis : P1 ; un vrai iPhone SE.
  - Gestes : Sur un vrai iPhone SE, taille du texte au maximum, ouvrir la page d'un bento qui a des visites.
  - Attendu : Non écrit : la ligne n'a été vue qu'à la taille par défaut, où elle « tient en rétrécissant d'environ 5 % ».
  - **Versé par le 33 le 30 novembre : la ligne est celle du `ProfileHeader` du design, sous le nom, qui passe à la ligne au lieu de rétrécir ; vue au simulateur SE à 135 % et au-delà de 200 %, rien de coupé. Reste à la voir en main.**
  - Sources : RM:1265-1266 ; UX-08:656-657. Peut-être déjà vue au simulateur
- **13-a · « CRÉATEUR DE CONTENU » dans le fil sur iPhone SE.** iOS (SE). Versé par la ligne 29 du tableau, absent du §29.
  - Prérequis : P1 ; un post dont la case Créateur s'affiche vide, seul cas où l'intitulé se montre dans le fil (D20).
  - Gestes : Sur un vrai iPhone SE, dans « La table », regarder l'intitulé « CRÉATEUR DE CONTENU » dans la rangée à trois d'un bento principal.
  - Attendu : « coupé ou non » : « au calcul il déborde dans le fil sur iPhone SE », à 96 % de sa ligne, et « aucun écran ne l'a confirmé ».
  - **Décidé le 27 octobre (D20) : sur un vrai SE seulement si un bento de production a une case Créateur masquée ; sinon au simulateur SE, sur une pile locale, une case masquée posée exprès.**
  - **Versé par le 33 le 30 novembre : le fil refait n'écrit plus rien dans une case vide, un cadre pointillé sans texte (`BentoTile` en lecture), que le libellé lu du post omet ; l'intitulé ne peut plus déborder. Le point tombe, sauf à voir ce cadre en main.**
  - Sources : RM:242 ; UX-13:982-983 ; REC:1541-1544 ; `packages/supabase-mobile/src/bento.ts:363-366`
- **21-d · L'onglet Profil sur un vrai iPhone SE.** iOS (SE). Versé.
  - Prérequis : P1 ; un vrai iPhone SE.
  - Gestes : Sur un vrai iPhone SE, l'onglet Profil d'un compte publié, au repos puis en défilant.
  - Attendu : « à juger en main » : la boîte à son plancher, sa moitié basse, 172 points, sous les boutons au repos, la page qui défile ; deux pistes à trancher.
  - **Versé par le 33 le 30 novembre (D8 du 33, `r01`) : l'onglet Profil est la page d'un compte refaite, qui défile, l'en-tête puis le plateau en `feed` ; la boîte et son plancher sont partis, les deux pistes avec eux. Reste à juger en main l'en-tête et le haut du plateau au repos.**
  - Sources : RM:1199-1201 ; UX-21:771-775, UX-21:902-906
- **11-c · Le gris des onglets inactifs, à valider par la direction artistique.** Les deux. Spec seule.
  - Prérequis : P1 ; Rob.
  - Gestes : Rob regarde la barre d'onglets, les onglets inactifs à 60 % d'encre sur blanc.
  - Attendu : « à valider à l'œil par Rob, DA, avant la mise en revue ».
  - **Versé par le 31 le 5 novembre : la barre est refaite, ses onglets inactifs prennent `text-secondary`, le gris du design. Le point reste à l'œil de Rob, sur cette barre.**
  - Sources : UX-11:1028-1030
- **12-b · « AROUND THE WORLD » coupé dans sa case à 200 % sur Android.** Android. Versé, « Relevé en chemin, hors du 12 ».
  - Prérequis : P1 ; ce bento en production.
  - Gestes : Android, texte à 200 %, ouvrir le bento dont une case porte ce titre.
  - Attendu : Non écrit : à l'émulateur, il « se coupe dans sa case » ; à constater, puis corriger ou accepter (D19).
  - **Constaté le 27 octobre, build de release à l'émulateur, texte à 200 % : « AROUND THE WOR… ». C'est l'ellipse prévue par `tile-title.ts`, quand le titre a rétréci jusqu'à son plancher ; TalkBack lit le titre entier. Accepté (D19).**
  - Sources : RM:1339-1341 ; UX-12:613-614
- **12-c · Changer la taille du texte, écran ouvert, redémarre l'activité Android.** Android. Versé, « Relevé en chemin, hors du 12 ».
  - Prérequis : P1
  - Gestes : Android : commencer une saisie sans l'enregistrer, un pourquoi ou un commentaire, changer la taille du texte dans les réglages, revenir à l'app.
  - Attendu : Non écrit : à l'émulateur, l'activité redémarre et « perd un champ non enregistré », « comme partout ailleurs dans l'app » ; iOS change la taille à chaud (D19).
  - **Accepté (D19) : le comportement d'Android pour toute l'app, déjà décrit dans `RECETTE-MOBILE.md`.**
  - Sources : RM:1341-1342 ; UX-12:614-616 ; REC:1441-1445
- **14-a · L'étiquette « Invité » et la télémétrie, sur appareil.** Les deux + back-office. Spec seule : la livraison mobile « mérite sa propre recette d'un bloc, sur simulateur puis sur appareil ».
  - Prérequis : P1 ; un profil éditorial en production, aucun aujourd'hui, à supprimer ensuite.
  - Gestes : Au back-office, composer et publier le bento d'un profil éditorial ; dans l'app, le voir dans « La table » et sur sa page ; lancer l'app sur chaque téléphone, puis lire sa ligne dans « Utilisateurs ».
  - Attendu : Fil : « étiquette noire et jaune sur l'angle de la boîte » ; page de l'app : « pastille losange sur le Popy, à la place de l'étoile » ; « invité » l'emporte sur « coup de cœur » ; « Utilisateurs » montre la dernière visite, la plateforme et la version du téléphone.
  - Sources : RM:217 ; UX-14:789-790, UX-14:815-829, UX-14:831-841
- **30-a · Le catalogue du design system fermé en production.** Les deux. Versé par le 30 (D12).
  - Prérequis : P1.
  - Gestes : Sur chaque téléphone, ouvrir `bentopop://dev/catalogue`, puis `bentopop://dev/catalogue/calques` : l'adresse tapée dans Safari sur l'iPhone, un lien dans une note sur l'Android.
  - Attendu : l'app s'ouvre sur son accueil, aucune page du catalogue ; c'est le garde-fou de `app/dev/_layout.tsx`, éprouvé le 30 octobre sur des builds Release locales, au simulateur et à l'émulateur.
  - Sources : UX-30 §6, §10.5 ; D12 du 30
- **30-b · Le mouvement réduit suivi en direct, sur un écran refait.** Les deux. Versé par le 30 (D10).
  - Prérequis : P1 ; un écran refait aux 31 à 34 qui anime : la barre d'onglets, un toast, une feuille.
  - Gestes : L'app ouverte sur cet écran, allumer « Réduire les animations » (iPhone, Accessibilité, Mouvement) ou « Supprimer les animations » (Android, Accessibilité), revenir à l'app sans la relancer, ouvrir la feuille ou faire paraître le toast ; puis éteindre le réglage et recommencer.
  - Attendu : sans relance, ni rebond ni confettis, les apparitions en fondus de 120 ms ; tout revient une fois le réglage éteint. Vu au simulateur et à l'émulateur au lot 2 du 30, dans les deux sens.
  - Sources : UX-30 §4.6, §10.2 ; D10 du 30
- **31-a · L'icône d'app et la petite icône des notifications, sur de vrais téléphones.** Les deux. Versé par le 31 (D12).
  - Prérequis : P1 ; un Android 13 ou plus pour les icônes à thème.
  - Gestes : Regarder l'icône sur l'écran d'accueil et dans la liste des apps, hors du dock du lanceur Pixel, qui entoure et réduit l'app qu'il suggère. Sur l'Android : changer la forme des icônes si le lanceur le propose ; allumer les icônes à thème. Recevoir une notification, app fermée.
  - Attendu : iPhone : Popy sur le jaune à pois, les coins laissés au système. Android : Popy entière sous toutes les formes, le fond à pois jusqu'au bord ; à thème, sa silhouette, le visage évidé. La petite icône : la silhouette blanche dans la barre d'état, jamais un carré ; sa couleur `#b5751a` là où le système la montre, Android 17 montrant l'icône entière dans le volet. L'émulateur n'a permis de voir ni une autre forme ni le thème.
  - Sources : UX-31 §7.4, §11.4 ; D12 du 31
- **31-b · Le lancement en build de production.** Les deux. Versé par le 31 (D11).
  - Prérequis : P1 ; une installation neuve, puis un compte qui a publié.
  - Gestes : App fermée, l'ouvrir plusieurs fois, en installation neuve et avec le compte ; regarder du premier instant au premier écran.
  - Attendu : Le jaune `#f2a82a` du premier instant à l'accueil, Popy au centre sans disparaître ni sauter. Vu en développement, à revoir ici : au simulateur iOS, un premier instant plus saturé (`#ffa400`, Popy compris), le fichier étant juste ; au Pixel, un fond uni de 0,7 s avant le composer. Le composer garde son jaune d'avant jusqu'au 32.
  - Sources : UX-31 §7.3, §11.4 ; D11 du 31
- **34-a · L'export des données et sa feuille de partage, sur de vrais téléphones.** Les deux. Versé par le 34 (§13 du 34).
  - Prérequis : P1, P3 ; un compte qui a publié, avec des likes, des commentaires, des pourquoi et des abonnés.
  - Gestes : Réglages, « Exporter mes données » ; attendre la feuille de partage ; enregistrer le fichier dans Fichiers, puis l'envoyer par mail ; recommencer hors connexion.
  - Attendu : « Export en cours… » et son attente dans la ligne, puis la feuille du système ; le fichier se lit, ses données au complet ; hors connexion, le toast d'erreur du design, la ligne rendue. Vu au simulateur, la feuille refermée sans rien envoyer ; jamais sur un téléphone.
  - Sources : UX-34 §6, §13, §14.3 ; D2, D8 du 34
- **37-a · Un podcast écouté dans l'app, sur de vrais téléphones.** Les deux. Versé par le 37 (§10 du 37).
  - Prérequis : P1 ; la build de production de la 2.0.0, qui embarque `expo-audio` ; la landing redéployée après la fusion du 37, `/api/episodes` portant l'audio des podcasts ; un casque filaire, un casque Bluetooth ; l'autre téléphone pour appeler.
  - Gestes : Dans « La table », « Écouter » sur un podcast ; verrouiller l'écran, puis lecture, pause, recul de 15 s et avance de 30 s depuis l'écran verrouillé et le centre de contrôle (iPhone) ou la notification du lecteur (Android) ; débrancher le casque filaire, couper le Bluetooth ; recevoir un appel, raccrocher ; sur l'Android, une heure écran éteint ; tuer l'app, la rouvrir, réécouter ; passer en mode avion en pleine lecture, mini-lecteur à l'écran, puis le couper.
  - Attendu : le titre, « Bento Pop » et l'image sur l'écran verrouillé, chaque commande obéie ; le casque débranché et l'appel mettent en pause (§2 du 37) ; une heure plus tard, la lecture continue, la notification « Lecture des podcasts » toujours là (D36 du 37) ; l'app tuée arrête la lecture, qui reprend à sa position (D24 du 37) ; en mode avion, le tampon épuisé et 20 s sans avancer, la pause et « Impossible de lire l'épisode. Vérifie ta connexion. » au-dessus du mini-lecteur (D35 du 37), puis « Lire » reprend une fois le réseau revenu.
  - **Vu le 5 décembre au simulateur iOS et à l'émulateur Android, en build de développement : les commandes de l'écran verrouillé, envoyées par MediaRemote sous iOS, que le simulateur ne dessine pas ; la reprise après l'app tuée ; la coupure par un relais local qui ferme ses connexions, le mode avion de l'émulateur ne coupant pas le flux. Jamais de casque, d'appel, d'heure écran éteint ni de vrai mode avion.**
  - Sources : UX-37 §2, §5.4, §10, §14.1, §14.5 ; D21, D24, D35, D36 du 37

### Passe C · À deux téléphones

Un compte par téléphone, cf. P6. Les nombres d'un bento vivent une minute en mémoire : revenir sur l'écran plutôt qu'attendre.

- **2-d · Le reste de la checklist « sur device réel » du 2.** Les deux. Spec seule.
  - Prérequis : P1, P3 ; un second téléphone.
  - Gestes : Repérer un coup de cœur en haut d'écran, puis en cellule recyclée ; sur une installation neuve, regarder les cases avant l'arrivée des images ; publier depuis un second compte, puis tirer pour rafraîchir sur le premier téléphone ; bloquer un compte, revenir au fil.
  - Attendu : « COUP DE CŒUR » « n'est pas rognée en haut d'écran ni en cellule recyclée » ; « les cases affichent leur dégradé de palette avant l'image, jamais un rectangle gris » ; le post publié « apparaît en tête avec « à l'instant » » ; le post du compte bloqué « a disparu ».
  - Sources : UX-02:748, UX-02:758-759, UX-02:765-766, UX-02:769, UX-02:778-779. Les autres cases ouvertes du 2 sont soldées ailleurs
- **12-a · Les pourquoi, sur deux vrais téléphones.** Les deux + back-office + web. Versé.
  - Prérequis : P1, P2 : la migration du 12 après celle du 22, back-office redéployé ; P3 ; deux comptes.
  - Gestes : A, l'auteur : publier, trouver l'invitation sous la boîte, écrire trois pourquoi dont un qui porte un mot de la liste. B, un autre compte : lire la section, signaler un pourquoi. Au back-office, le masquer ; A lit le motif, puis réécrit ; au composer de A, remplacer un item expliqué ; sur le web, la section.
  - Attendu : Le pourquoi refusé l'est sous son champ ; masqué, il se grise chez A avec son motif et disparaît chez B ; réécrit, il revient, l'ancien motif parti ; au composer, la question d'abord, puis « Remplacer » efface le pourquoi ; le web suit, sans cache.
  - Sources : RM:242 ; UX-12:491-504, UX-12:581-605, UX-12:617-618, UX-12:716-717
- **20-a · « Apparaître dans la recherche » entre deux téléphones.** Les deux, deux téléphones. Versé.
  - Prérequis : P1, P3 ; deux comptes qui partagent un item.
  - Gestes : A éteint le réglage ; B cherche A dans « Trouver », puis ouvre un bento qui partage un item avec A ; A rallume.
  - Attendu : B ne le trouve « ni dans « Trouver » ni parmi ses mêmes goûts », « puis le retrouve une fois le réglage rallumé » ; la page de A reste ouverte par son lien.
  - Sources : RM:1215-1217 ; UX-20:244-245, UX-20:455-458, UX-20:557-559
- **21-c · Un changement de pseudo entre deux téléphones.** Les deux, deux téléphones. Versé.
  - Prérequis : P1, P3 ; deux comptes.
  - Gestes : A bloque B ; B change de pseudo ; A cherche B, puis ouvre Réglages.
  - Attendu : A « ne le voit toujours pas, et le retrouve sous son nouveau pseudo dans ses réglages ».
  - Sources : RM:1196-1198 ; UX-21:759-761, UX-21:882
- **22-a · Likes, commentaires, signalement et blocage, sur deux vrais téléphones.** Les deux, deux téléphones + back-office. Versé.
  - Prérequis : P1, P2 (mise en service du 22), P3, P5 ; « Les nombres d'un bento vivent une minute en mémoire » ; lire un blocage en base et dans le stockage des deux apps.
  - Gestes : Le propriétaire sur un téléphone, le commentateur sur l'autre, comptes gardés : aimer depuis « La table » puis la page ; commenter ; le filtre, un mot refusé, un lien, puis « en retard » ; supprimer ; signaler un commentaire, un compte, un bento ; bloquer, puis retrouver la liste après « J'ai déjà un compte » sur l'autre téléphone ; refuser les commentaires, puis les likes.
  - Attendu : Ceux du §7.2 du 22 : le nombre suit sur les deux téléphones au retour ; le bloqué ne commente ni n'aime plus, ses commentaires disparaissent ; le blocage suit le compte d'un téléphone à l'autre, sans qu'un déblocage soit défait par l'autre ; la barre et la base suivent les refus.
  - Sources : RM:242, RM:1335 ; UX-22:572-601, UX-22:717-722, UX-22:731-732 ; REC:1410-1422
- **23-a · Suivre et valider une demande, sur deux vrais téléphones.** Les deux, deux téléphones. Versé.
  - Prérequis : P1, P2 (migration du 23, après celles du 22 et du 12), P3 ; deux comptes qui ont un pseudo.
  - Gestes : B suit A depuis sa page, puis ne suit plus ; A allume « Valider mes abonnés » ; B demande ; A voit la demande, l'accepte, en refuse une autre, retire un abonné ; « Abonnements » dans « La table » de B ; A bloque B.
  - Attendu : Ceux du §7.2 du 23 : la ligne de date change ; « Suivre » à la place de « Compose le tien », sans que la boîte perde un point ; « Abonnements » vide, puis rempli ; le blocage retire l'abonnement des deux côtés.
  - Sources : RM:1343-1345 ; UX-23:357-369, UX-23:475-476, UX-23:505-507
- **24-a · La zone « Notifs » et sa pastille, sur deux vrais téléphones.** Les deux, deux téléphones + back-office. Versé.
  - Prérequis : P1, P2 (migration du 24, après celles du 22, du 12 et du 23), P3
  - Gestes : B aime et commente un bento de A, le suit, publie ; faire valider puis refuser des items de A au back-office ; A regarde la pastille, ouvre l'onglet, tape chaque ligne ; un like de plus. Puis A sur un second téléphone du même compte gardé.
  - Attendu : La pastille dit le bon nombre, « 9+ » au-delà de 9, la liste les bonnes lignes, regroupées ; ouvrir l'onglet lit tout ; chaque tap mène où dit le §5 du 24 ; deux téléphones d'un même compte gardé voient la même chose (D8).
  - Sources : RM:1343-1345 ; UX-24:150-157, UX-24:252-266, UX-24:357-358, UX-24:426
- **25-a · Instagram et TikTok ouverts pour de vrai.** Les deux, deux téléphones. Versé.
  - Prérequis : P1, P2 (migration du 25 après celle du 24, landing et back-office redéployés), P3 ; les apps Instagram et TikTok.
  - Gestes : Saisir ses deux pseudos, dont une adresse collée ; sur l'autre téléphone, depuis la page de ce compte, taper les deux glyphes, avec puis sans les apps ; éteindre « Afficher mes réseaux ».
  - Attendu : « l'app du réseau si elle est installée, le site sinon » ; réglage éteint, plus rien chez l'autre, ni sur le web.
  - Sources : RM:1346-1347 ; UX-25:57-59, UX-25:140-148, UX-25:241-243, UX-25:300
- **27-a · Gagner « Premier bento » en publiant.** Les deux, deux téléphones + web. Versé.
  - Prérequis : P1, P2 (migration du 27 après celle du 25), P3
  - Gestes : Un compte neuf publie son premier bento ; ouvrir sa page, puis « Notifs » ; sur l'autre téléphone, ouvrir sa page ; puis sur le web.
  - Attendu : « Premier bento » posé, la section aussitôt sur sa page, lue « Premier bento : un bento publié » ; « Notifs » : « Succès débloqué : Premier bento », et la ligne ouvre sa page ; l'autre compte et le web le voient.
  - Sources : RM:1343-1345 ; UX-27:69-77, UX-27:118-121, UX-27:200-204, UX-27:225-227
- **28-a · Un vrai code reçu par Resend, et le compte retrouvé sur un second téléphone.** Les deux + boîte mail réelle. Versé.
  - Prérequis : P1, P3 ; une vraie boîte mail ; Resend en service depuis le 26/10 ; 100 mails par jour pour tout le compte, partagés avec la modération.
  - Gestes : Téléphone A : juste après la première publication, « Garde ton compte » avec une vraie adresse, le code reçu. Téléphone B, ou A réinstallé : « J'ai déjà un compte », la même adresse, le code.
  - Attendu : Un code à 6 chiffres de `code@auth.bento-pop.com`, modèle « Ton code pour garder ton compte » ; même identifiant avant et après ; sur B, pseudo, bentos et identifiant retrouvés, le compte vide de B effacé ; « le premier vrai mail partira à la recette du chantier 29 ».
  - **Versé par le 34 le 1er décembre : « Garde ton compte », « J'ai déjà un compte » et « Reconnecte-toi » sont refaits, leurs erreurs sous leur champ, le code en six cases, les confirmations en boîte dessinée ; leur logique n'a pas changé (D5 du 34). Le code lu dans Mailpit à la recette, jamais dans un vrai mail.**
  - Sources : RM:1331-1332 ; UX-28:350-353, UX-28:425-455, UX-28:599-601, UX-28:616-624 ; UX-22:123-125

### Passe D · Avec le back-office : notifications et mails

Le back-office de production redéployé (P2), le 5b fait (P4), Resend en service (P5).

- **17-a · Une notification reçue en build de production.** Les deux. Versé.
  - Prérequis : P1, P3, P4
  - Gestes : Proposer un item, accepter la phrase puis la boîte du système ; le faire valider au back-office ; attendre ; taper la notification.
  - Attendu : Reçue « en moins d'une minute », par « l'environnement de production d'APNs, qu'aucune build de développement ne touche » ; le tap ouvre le composer sur la bonne case.
  - **Versé par le 32 le 28 novembre : le composer est refait, la case validée perd son sablier et garde sa place dans le plateau ; la logique de l'ouverture n'a pas changé (D16 du 32). Vu au simulateur avec une notification simulée, à revoir ici avec une vraie.**
  - **Versé par le 34 le 1er décembre : app ouverte, la notification est montrée par l'app, en haut, 4 s, sans bannière ni son du système, et reste dans son centre ; la toucher mène au composer et la retire du centre ; sous une boîte, une feuille ou une route en modale, le système la montre comme avant (D6, D21 du 34). Vu au simulateur avec des notifications simulées ; jamais à l'émulateur, dont la build de développement n'a pas Firebase : à voir ici sur les deux, l'Android rangeant la notification sans bandeau ni son. Les textes du volet du système, ceux de la maquette `n03`, n'ont pas changé.**
  - Sources : RM:782, RM:806, RM:1285-1288 ; UX-17:692-695, UX-17:700-702, UX-17:1047-1048, UX-17:1157-1158, UX-17:1183
- **17-b · L'écran verrouillé.** Les deux. Versé.
  - Prérequis : Comme 17-a.
  - Gestes : Téléphone verrouillé, faire valider un item ; déverrouiller en tapant la notification.
  - Attendu : La notification s'affiche sur l'écran verrouillé, « et son tap mène au bon écran une fois le téléphone déverrouillé ».
  - Sources : RM:1289-1290 ; UX-17:695, UX-17:1186
- **17-c · « Ouvrir les réglages » sur iOS.** iOS. Versé.
  - Prérequis : P1
  - Gestes : Refuser les notifications ; Profil, section Notifications, « Ouvrir les réglages ».
  - Attendu : La fiche de l'app dans Réglages ; au simulateur iOS 26.4, « il arrive à la racine des Réglages et non sur la fiche de l'app ».
  - Sources : RM:1291-1293 ; UX-17:1011, UX-17:1050
- **17-d · Une désinstallation réelle et son `DeviceNotRegistered`.** Les deux. Versé, « si la recette du lot 5b ne l'a pas vu ». **Vu au 5b sur Android le 28 octobre** : l'appareil révoqué 19 minutes après la désinstallation ; reste iOS.
  - Prérequis : P4 ; une lecture de `push_tokens` ; du temps.
  - Gestes : Désinstaller l'app d'un téléphone enregistré ; envoyer une notification à son compte ; relire l'appareil en base.
  - Attendu : L'accusé finit par dire `DeviceNotRegistered` et le jeton se révoque, puis « cesse d'être utilisé en moins de 24 heures » ; « Expo ne promet aucun délai ».
  - Sources : RM:1294-1295 ; UX-17:706-708, UX-17:1051, UX-17:1074-1075, UX-17:1164-1165, UX-17:1189
- **40-a · Les push sociaux reçus en build de production.** Les deux, à deux téléphones. Versé par le 40 (§8 du 40).
  - Prérequis : P1, P3, P4, P6 ; la migration du 40 appliquée en production et le back-office redéployé aussitôt après (§6.5 du 40) ; le compte de Clément sur le téléphone A, le compte de recette sur le téléphone B, un bento publié de chaque côté, aucun des deux abonné à l'autre.
  - Gestes : Sur A, ouvrir Notifs : si l'app n'a encore jamais demandé l'autorisation, la carte « Sois prévenu tout de suite » est en tête ; « Activer », puis accepter la boîte du système. Ensuite, une sorte à la fois, A tour à tour verrouillé, l'app en arrière-plan, tuée, ouverte, et ouverte sous une feuille :
    (abonné) B suit A, « Valider mes abonnés » éteint sur A ;
    (demande) « Valider mes abonnés » allumé sur B, A demande à suivre B : c'est B qui reçoit ;
    (j'aime) B aime le bento de A ;
    (commentaire) B commente le bento de A d'un texte de plus de 80 caractères ;
    (publication) A suit B, B publie un autre bento ;
    puis, sur A, éteindre « Commentaires » dans les réglages de l'app et faire commenter B une seconde fois ; sur l'Android, couper le canal « J'aime » dans les réglages d'Android et revenir aux réglages de l'app.
  - Attendu : Chaque push arrive en quelques secondes, avec le titre et le texte du §5.1 du 40 : « Nouvel abonné », « @… te suit. » ; « Demande d'abonnement » ; « Un j'aime », « Quelqu'un a aimé ton bento. » ; « @… a commenté ton bento », le commentaire coupé à 80 caractères ; « @… a publié son bento », « Découvre ses … cases. ». Sur l'écran verrouillé, la notification s'affiche, et son tap, une fois le téléphone déverrouillé, ouvre la cible : les abonnés, la demande en tête avec « Accepter » et « Refuser » ; la page du bento aimé ; la feuille des commentaires ; le bento publié, pas le principal. App ouverte, l'app montre la notification 4 s en haut et la liste de Notifs se relit ; sous une feuille, le système la garde, et son tap ferme la feuille avant d'ouvrir la cible (D30 du 40). « Commentaires » éteint, le second commentaire n'arrive pas, les autres sortes si (D26 du 40). Sur l'Android, les quatre canaux « Abonnés », « J'aime », « Commentaires » et « Comptes suivis » dans les réglages d'Android de l'app ; la notification attend dans le volet, sans bandeau en haut de l'écran, ses canaux étant d'importance normale comme ceux des items ; le canal coupé, « Coupé dans les réglages d'Android. » sous la ligne « J'aime », et « Ouvrir les réglages ».
  - Le j'aime groupé (« 2 personnes ont aimé ton bento. », une heure après le premier) demande un troisième compte : facultatif ici, vu au simulateur en avançant le journal.
  - **Vu le 2 décembre au simulateur iOS et à l'émulateur Android, avec le vrai Expo mais des builds de développement (APNs de test, FCM) : chaque sorte reçue et touchée, app ouverte, en arrière-plan et tuée. Jamais sur un vrai téléphone ni l'écran verrouillé, jamais par le service de production d'APNs : à voir ici.**
  - Sources : UX-40:172-191, UX-40:193-208, UX-40:237-262, UX-40:264-277, UX-40:393-396, UX-40:400-414, UX-40:595-686
- **18-a · « Bento publié » sur un vrai téléphone.** Les deux. Versé.
  - Prérequis : P1, P3, P4 : « Le tap sur Android se voit dès le lot 5b ».
  - Gestes : Compléter un bento par une proposition, le bouton dit « Publication à la validation » ; valider la proposition au back-office ; recevoir ; taper.
  - Attendu : Le bento sort à la validation, sans rouvrir l'app ; la notification dit « Bento publié », l'item nommé dessous ; le tap ouvre la page publique du bento.
  - Sources : RM:835, RM:1274-1277 ; UX-18:268-276, UX-18:428-430, UX-18:482-485, UX-18:491, UX-18:510, UX-18:522-524
- **18-b · Une validation reçue composer ouvert.** Les deux. Spec seule, un suivi.
  - Prérequis : Comme 18-a.
  - Gestes : Rester sur le composer pendant la validation au back-office.
  - Attendu : La notification arrive tout de suite ; le composer « attend le geste suivant pour dire « En ligne » » ; « À reprendre si la recette sur appareil le montre gênant ».
  - Sources : UX-18:525-528
- **22-b · Un vrai mail de modération, par Resend.** Boîte mail de l'équipe + back-office. Versé.
  - Prérequis : P2 : migrations du 22 puis du 12, back-office redéployé ; P5.
  - Gestes : Signaler un commentaire, puis un pourquoi ; attendre le battement ; ouvrir le mail ; « Ouvrir la modération » ; masquer. Si l'on bannit un compte de recette, le mail de son motif.
  - Attendu : Un mail de `moderation.bento-pop.com` aux adresses de l'équipe, au plus un par heure, groupé, qui nomme le commentaire et le pourquoi (« Pourquoi de @… · Spam ou arnaque · « … » ») et mène à l'écran où masquer prend un geste ; le battement suivant n'envoie rien ; le motif d'un bannissement part à l'adresse gardée.
  - Sources : RM:1335-1336, RM:1339 ; UX-22:743-750, UX-22:775-777, UX-22:820-822 ; UX-12:600-602, UX-12:650-652
- **19-c · Un épisode publié au back-office à une date proche.** Les deux + back-office. Versé.
  - Prérequis : P1 ; un épisode à publier en production.
  - Gestes : Au back-office, publier un épisode daté de quelques minutes ; tirer pour rafraîchir « La table » avant, puis après sa date.
  - Attendu : « absent puis présent dans la minute qui suit sa date, sans nouvelle version de l'app ».
  - Sources : RM:893, RM:1239-1241 ; UX-19:321-322, UX-19:600-602, UX-19:729
- **8-a · Le rappel reçu en build de production.** Les deux. Versé.
  - Prérequis : P1, P3 ; un brouillon ou un bento prêt, sans item en attente ; le rappel tombe « le premier 18 h qui tombe au moins 12 heures plus tard », donc le plus souvent le lendemain.
  - Gestes : Avec un bento complet, tout validé, jamais publié : le quitter pour un autre onglet, « Oui, rappelle-moi », ou le lien « Me le rappeler demain » ; laisser le téléphone verrouillé jusqu'au rappel ; taper la notification, l'app fermée.
  - Attendu : Reçu à 18 h sur iPhone, entre 18 h et 19 h sur Android, l'écran verrouillé, titre « Ton bento est prêt » ; « son tap, l'app fermée, ouvre le composer sur ce bento », « Publier mon bento » en évidence.
  - Sources : RM:860, RM:1251-1254 ; UX-08:292-296, UX-08:512-513, UX-08:708-711
- **8-b · Le rappel après un redémarrage, et Android en économie d'énergie.** Android (le même geste sur iPhone). Versé.
  - Prérequis : Comme 8-a.
  - Gestes : Programmer le rappel, redémarrer le téléphone avant l'heure ; refaire sur un Android en économie d'énergie.
  - Attendu : « Android le reprogramme au démarrage, ce que l'émulateur n'a pas montré » ; en économie d'énergie, l'arrivée dans « la fenêtre d'une heure ».
  - Sources : RM:1255-1257 ; UX-08:708-711

### Passe E · Hors de l'app : web, messageries, apps tierces

Ce que l'app produit et que d'autres affichent.

- **1-a · Rendu de la page web publique sur de vrais écrans.** Web : Safari iOS, Chrome Android, iPad, bureau. Versé : « la QA appareil de la page web publique ».
  - Prérequis : Production ; des bentos publiés qui couvrent ces cas. La checklist date du 11/09 : la page porte depuis ce qu'y ont ajouté les 8, 12, 21, 23, 25 et 27, qu'elle ne cite pas.
  - Gestes : Ouvrir `bento-pop.com/u/<pseudo>` sur un iPhone SE (375 px), un iPhone 15 Pro Max, un Pixel 8, un iPad et un bureau à 1440 px. Varier : bento à 6, à 3 et à 0 case visible ; item sans image, crédit long, titre très long, titre japonais ; pseudo de 3 et de 20 caractères, pseudo avec un point.
  - Attendu : Sur SE : « la grille tient entièrement, aucun débordement, le CTA ne recouvre rien » ; la même tenue sur les autres écrans.
  - Sources : RM:214, RM:361, RM:1351 ; UX-01:4, UX-01:507-520
- **1-b · Aperçus de partage dans les messageries.** Messageries sur iOS et Android (iMessage : iOS) ; débogueurs : bureau. Versé.
  - Prérequis : P1. Un bento secondaire et un bento d'édition publiés en production, ce que la production interdit avant la sortie (D15). « Afficher mes visites » allumé.
  - Gestes : « Partager » depuis l'app le bento principal, puis un bento secondaire (16) et un bento d'édition (13). Coller chaque lien dans iMessage, WhatsApp et Discord, au moins deux messageries ; pour le principal, aussi X et Slack, et LinkedIn et Facebook par leurs débogueurs d'URL. Relever le compteur de visites du bento avant et après.
  - Attendu : Un aperçu avec image et titre partout (WhatsApp n'en montre pas au-delà d'environ 300 Ko ; l'image fait 68 Ko en JPEG) ; une grande carte sur X. Le lien d'un secondaire ou d'une édition montre ce bento-là et non le principal : « Le HTML et l'image sont produits par deux requêtes séparées ». L'aperçu « ne doit rien compter » au compteur.
  - **Décidé le 27 octobre (D21) : deux messageries suffisent, iMessage et WhatsApp. La part d'un bento secondaire et d'un bento d'édition passe en G, après le plancher (D15).**
  - Sources : RM:150, RM:242, RM:1263-1264, RM:1309-1312, RM:1355-1356 ; UX-01:35, UX-01:322, UX-01:522-528, UX-01:617, UX-01:632 ; UX-08:173, UX-08:787 ; UX-11:415, UX-11:688-690 ; UX-13:980-981 ; UX-16:938-939
- **1-c · Liens universels et liens profonds.** iOS, Android. Versé.
  - Prérequis : P1 ; un téléphone sans l'app.
  - Gestes : Taper un lien `bento-pop.com/u/<pseudo>` sur un iPhone avec l'app, sur un iPhone sans l'app, sur un Android avec l'app ; ouvrir un lien `bentopop://` sur un téléphone sans l'app. Le navigateur intégré d'Instagram est en 8-d.
  - Attendu : iPhone avec l'app : « le lien ouvre l'app, pas Safari » ; sans l'app : « la page web s'affiche, la bannière Smart App apparaît dans Safari » ; Android avec l'app : « le lien ouvre l'app » ; `bentopop://` « ne casse rien si l'app est absente ».
  - Sources : RM:1351 ; UX-01:530-535
- **1-d · Accessibilité, performance et sécurité de la page web.** Hors appareil : navigateur de bureau, terminal. Versé (§11.4 du 1), hors appareil.
  - Prérequis : Production. `verify-prod.sh` couvre déjà statuts, métadonnées, image Open Graph et liens universels.
  - Gestes : Navigation au clavier ; zoom à 200 % ; contrastes à l'outil sur les tuiles à photo claire ; Lighthouse mobile en « Slow 4G » ; onglet réseau, puis second chargement ; `curl` de la page ; `/u/%25`, `/u/../../etc/passwd`, `/u/<script>`. VoiceOver sur la page : en 11-a.
  - Attendu : « Navigation clavier complète, focus toujours visible » ; « Zoom 200 %, aucun texte tronqué ni chevauchement » ; Lighthouse : Accessibilité 100, Performance, SEO et Bonnes pratiques à 95 au moins ; images en WebP par `/_next/image`, aucune requête directe vers `supabase.co`, servies du cache au second chargement ; clé anonyme absente de la sortie ; « 404 propre » sur les trois adresses.
  - Sources : RM:361 ; UX-01:511-513, UX-01:537-551
- **8-d · Les visites depuis de vrais navigateurs.** Web sur téléphone : Safari, Instagram, TikTok. Versé.
  - Prérequis : Production : le web compte depuis le 23/10 ; « Afficher mes visites » allumé ; deux jours de suite.
  - Gestes : Ouvrir la page web d'un bento dans Safari d'iPhone, puis le lendemain sans avoir relancé Safari ; ouvrir un lien vers ce bento depuis les apps Instagram et TikTok, dans leur navigateur intégré ; dans celui d'Instagram, taper le lien `bentopop://`.
  - Attendu : Une visite par personne et par jour, recomptée le lendemain dans Safari, « c'est le défaut corrigé au lot 5 » ; les navigateurs intégrés comptent ; Instagram : « la page web s'affiche, le lien `bentopop://` ouvre l'app ».
  - Sources : RM:1260-1263 ; UX-08:787, UX-08:795-801 ; UX-01:534
- **19-a · Le tap d'un épisode, les apps installées.** Les deux. Versé.
  - Prérequis : P1 ; les apps YouTube, Spotify, Deezer et Apple Podcasts ; aucun épisode Deezer ni Apple Podcasts en production.
  - Gestes : Taper une émission, puis un podcast de chaque plateforme, avec puis sans les apps ; un podcast que Spotify n'a pas encore repris.
  - Attendu : « une émission ouvre l'app YouTube, un podcast l'app Spotify, Deezer ou Apple Podcasts ; sans l'app, le navigateur » ; un épisode non repris ouvre sa page sur bento-pop.com.
  - **Aucun épisode Deezer ni Apple Podcasts en production : YouTube, Spotify et la page du site seulement.**
  - Sources : RM:1227-1230 ; UX-19:200-212, UX-19:583-586, UX-19:603-605
- **19-b · Les épisodes en production.** Les deux. Versé.
  - Prérequis : P1 : la variable vaut `https://bento-pop.com` par défaut.
  - Gestes : Avec la build de production, sans `EXPO_PUBLIC_LANDING_URL`, ouvrir « La table » et défiler ; comparer aux pages publiques des émissions et des podcasts.
  - Attendu : La route de bento-pop.com « y rend ce que montrent les pages publiques » : 40 épisodes au 24/10, chacun à sa date parmi les bentos.
  - Sources : RM:1236-1238 ; UX-19:285-286, UX-19:669-672
- **20-b · Un bento mis en avant d'un compte retiré, sur bento-pop.com.** Web + app. Versé.
  - Prérequis : P1 ; un bento mis en avant dont le compte est sur un téléphone de recette : seul son titulaire écrit le réglage.
  - Gestes : Le titulaire d'un bento mis en avant éteint le réglage dans l'app ; quelques minutes après, lire la page et le sitemap.
  - Attendu : La page en `noindex`, le compte absent du sitemap, « quelques minutes après le changement ».
  - Sources : RM:1218-1219 ; UX-20:560-561, UX-20:582, UX-20:603
- **21-a · Un lien partagé avant un changement de pseudo.** Les deux + messageries + web. Versé.
  - Prérequis : P1, P3 ; un compte de recette : un changement de pseudo par 30 jours.
  - Gestes : Partager le lien d'un compte ; changer son pseudo ; ouvrir l'ancien lien depuis iMessage et WhatsApp, sans puis avec l'app.
  - Attendu : Son aperçu dans les deux messageries ; la landing en 308 vers le nouveau pseudo ; l'app ouverte par le lien universel, « qui remplace l'adresse ».
  - Sources : RM:1189-1192 ; UX-21:880, UX-21:889
- **32-a · L'image partagée dans une vraie story.** Les deux, avec Instagram et TikTok. Versé par le 32 (D14, D19).
  - Prérequis : P1 ; un bento principal publié, une édition publiée de 2 à 5 cases, un compte au pseudo long ; Instagram et TikTok installés et connectés sur un compte de test.
  - Gestes : Sur la page de chaque bento, « Partager », puis la story d'Instagram, puis celle de TikTok ; regarder avant de publier, puis sur la story publiée ; enregistrer aussi l'image dans Photos.
  - Attendu : L'image entière, 1 080 × 1 920, sans bande ni recadrage : le logo et Popy, l'autocollant (« Mon bento pop culture », ou le titre de l'édition), le pseudo sur une ligne, le plateau aux couleurs de ses cases, les affiches chargées, l'adresse du bento et « Compose le tien sur Mon Bento Pop ». Ni le haut (logo, Popy) ni le pied (adresse) sous les boutons des deux apps : le contenu tient entre 120 et 1 620, mesuré sur les captures du 32 (123 à 1 619), et le pied de la maquette, qui descendait à 1 705, a été remonté exprès (D19). Les couleurs justes une fois postée : le JPEG d'iOS porte un profil Display P3. La même image quelle que soit la taille de texte du téléphone (D14).
  - Sources : UX-32 §9, §12, §13.5 ; D14, D19 du 32
- **36-a · Un article du blog partagé et ses liens suivis, sur de vrais téléphones.** Les deux. Versé par le 36 (§9 et §11.4 du 36).
  - Prérequis : P1 ; la landing redéployée après la fusion du 36, ses routes `/api/blog` en service ; un article publié qui porte un lien `mailto:`, une vidéo YouTube et un lien vers un compte (« Control Resonant » a la vidéo) ; l'app YouTube installée sur l'un des deux téléphones, pas sur l'autre ; Messages et WhatsApp.
  - Gestes : Dans « La table », ouvrir un article ; « Partager » vers Messages, puis WhatsApp ; dans le corps, toucher le lien `mailto:`, la carte « Regarder sur YouTube », un lien vers un compte, un lien vers un autre article, une ancre ; en bas, « Lire sur bento-pop.com ».
  - Attendu : Le message partagé porte l'adresse `https://bento-pop.com/blog/<slug>` (D14 du 36) et son aperçu, le titre et la couverture de l'article, tirés de la page du site ; le lien `mailto:` ouvre l'app de mail du téléphone, l'adresse remplie ; la vidéo s'ouvre dans l'app YouTube quand elle est installée, sinon dans le navigateur ; le compte et l'autre article s'ouvrent dans l'app, le retour ramène à la même place de l'article ; « Lire sur bento-pop.com » ouvre le navigateur sur la page de l'article.
  - **Vu le 2 décembre au simulateur iOS et à l'émulateur Android, contre la landing du worktree : chaque lien suivi, le partage jusqu'à la feuille du système. À l'émulateur, au lot 4, le lien `mailto:` ouvre Gmail, arrêté sur son accueil faute de compte, et la carte de la vidéo l'app YouTube. Jamais sur un vrai téléphone : le simulateur n'a ni app de mail ni YouTube, l'adresse remplie dans un mail n'a pas été vue, et aucun aperçu n'a été vu dans une messagerie.**
  - Sources : UX-36 §5.4, §9, §11.3, §11.4 ; D7, D14 du 36

- **38-a · Le sondage de la semaine voté depuis l'app, contre la production.** Les deux. Versé par le 38 (§13 du 38).
  - Prérequis : P1 ; la migration du site jouée (§13.5 du 38), la landing redéployée ; un sondage ouvert au back-office ; un compte gardé sur un téléphone, un compte invité sur l'autre.
  - Gestes : Dans « La table », toucher le bandeau ; avec le compte invité, « Garder mon compte » jusqu'au code reçu par mail, puis revenir ; voter, « Changer ma réponse », revoter ; fermer ; la croix ; relancer l'app ; publier un autre sondage au back-office, tirer pour rafraîchir ; clore le sondage au back-office.
  - Attendu : Le bandeau sous les onglets aux deux onglets ; l'invité mené à garder son compte, revenu sur les boutons ; « Vote enregistré », les résultats, sa réponse cochée, « Vote modifié », le total inchangé ; la réponse comptée sur la page d'accueil du site ; la croix tient après relance ; le nouveau sondage fait revenir le bandeau ; clos, le bandeau disparaît, et l'article de résultats publié compte les votes de l'app.
  - **Vu le 2 décembre au simulateur iOS et à l'émulateur Android, contre la landing du worktree branchée sur les piles locales : tout, sauf le code reçu par mail (pas de Mailpit sur la pile du banc ; le compte passé gardé dans la base) et l'article de résultats (sa lecture de la vue relue au code).**
  - Sources : UX-38 §2, §10, §13 ; D1, D5, D11, D12 du 38

### Passe F · À la voix : VoiceOver et TalkBack

Un seul point, le plus long : chaque écran neuf écouté, écouteurs mis.

- **11-a · VoiceOver et TalkBack à la voix.** Les deux ; (1) web, Safari iOS. Versé : « Les rôles et les libellés ont été relus par `idb` et `uiautomator`, jamais à l'oreille ».
  - Prérequis : P1, P2 : les écrans des 22, 12, 23, 24, 25 et 27 n'existent qu'une fois leurs migrations appliquées ; des likes, commentaires, abonnés, notifications, liens et succès à faire lire.
  - Gestes : Écouteurs mis, VoiceOver sur l'iPhone, TalkBack sur l'Android, téléphones en français :
    (11) un parcours entier : accueil, composer, une case remplie, publication, page publique ;
    (3) la modale de recherche après l'`autoFocus`, puis choisir une tuile ;
    (2) « La table », post par post ;
    (19) une carte d'épisode ;
    (20) la pastille « Mêmes goûts » et une ligne de son écran ;
    (21) un bento de la liste d'un compte, le crayon, la grille des Popys, le champ du pseudo ;
    (12) « Pourquoi ces choix », une ligne et ses options, « Tes pourquoi » ;
    (22) le cœur, la bulle, un commentaire, la feuille d'actions ;
    (23) « Suivre » et la ligne de date ;
    (24) l'onglet « Notifs » et ses lignes ;
    (25) les glyphes Instagram et TikTok ;
    (27) une médaille ;
    (28) « Garde ton compte », le champ du code, « J'ai déjà un compte » ;
    (30) sur les écrans refaits aux 31 à 34 : une confirmation dans sa boîte de dialogue, une feuille, une notification reçue app ouverte, un toast ;
    (31) les onglets l'un après l'autre, avec et sans nouveautés ; le bandeau de mise à jour ; les trois écrans de l'accueil ; la mise à jour requise ;
    (32) le composer refait, case par case, une case d'édition remplie ; la recherche d'une case, son champ, ses résultats, « Proposer » ; une demande (« Garde ton bento », l'accord des éditions, le rappel) ; le pseudo et sa vérification ;
    (33) La table refaite, post par post, un épisode, un bento d'édition ; Trouver, son champ, une puce, une ligne de résultat ; la page d'un compte de haut en bas, la sienne et celle d'un autre, sa barre d'onglets ; les options, « Bloquer », la feuille de signalement ; les mêmes goûts ; les abonnés, leurs onglets, une demande, « Retirer » ; les commentaires, un commentaire masqué, le champ ; « Tes pourquoi » ;
    (34) « Garde ton compte », « J'ai déjà un compte » et « Reconnecte-toi », leurs champs et leurs boîtes ; les réglages de haut en bas, un interrupteur, « Débloquer », les trois boîtes ; « Modifier le profil », le choix de Popy, les champs, le pseudo bloqué, « Passer à @… ? » ; les crédits ; « Quoi de neuf ? », « Nouveau », une ligne, la notification reçue app ouverte ;
    (40) les six interrupteurs de « Notifications » dans les réglages ; dans Notifs, la carte « Sois prévenu tout de suite », « Activer » et sa croix, avant d'avoir autorisé les notifications ; un push social reçu app ouverte ;
    (36) dans La table, la carte d'un article ; un article de haut en bas, « Control Resonant » ou un résultat du Thermomètre, ses intertitres, une liste, une citation, une image, la vidéo, le sondage, un lien ; « Partager » ; « Lire sur bento-pop.com » ;
    (38) dans La table, le bandeau du sondage de la semaine et sa croix ; la feuille du sondage : les réponses en boutons radio, un vote, les résultats, « Changer ma réponse », « Garder mon compte » ;
    (37) dans La table, la carte d'un podcast et « Écouter » ; l'écran du podcast de haut en bas, la barre réglée d'un balayage vers le haut puis vers le bas, une vitesse, un chapitre ; le mini-lecteur, son bouton et sa croix ;
    (1) la page web dans Safari d'iPhone.
  - Attendu : (11) l'ordre de lecture suit l'écran, « Case Film » s'annonce avant son contenu, un toast se dit tout seul, la perte et le retour de connexion s'annoncent, chaque élément tapable dit son rôle, « aucun libellé ne s'annonce en anglais » (D18) ;
    (3) la grille atteinte en balayant vers la droite, le nombre de propositions annoncé, le toast annoncé ;
    (2) un balayage par post, « La grille n'est pas parcourue case par case » ;
    (19) « un seul arrêt, le libellé lu en entier, le rôle « lien » […] et l'indication du tap » ;
    (20) « un seul arrêt, le libellé lu en entier, tous les items communs compris » ;
    (21) un bento « annoncé par son titre puis sa date » ; « Modifier le profil » ; le Popy choisi dit « sélectionné » ; « Libre. » ou « Déjà pris. », « qu'aucun lecteur n'annonce encore d'elle-même » ;
    (12) les options d'une ligne annoncées après elle ;
    (22) « J'aime, 12 » avec l'état sélectionné, « Commentaires, 3 » ;
    (23) « Suivre @pseudo », « Abonné à @pseudo », « Demande envoyée à @pseudo », la ligne de date en entier avec son indice ;
    (24) « Notifications, 3 nouvelles, onglet 4 sur 5 », chaque ligne en phrase, « nouveau » compris ;
    (25) « Instagram de @lea.cine : @lea_cine », indice « Ouvre Instagram » ;
    (27) « Premier bento : un bento publié » ;
    (28) non écrit, les rôles n'ont été relus qu'à l'arbre ;
    (30) le focus reste dans la boîte de dialogue et dans la feuille, l'action qui engage d'abord, « Annuler » en dernier ; le geste d'échappement (deux doigts en Z sur iPhone) ou le retour d'Android ferme la feuille et annule la boîte de dialogue ; la notification se dit toute seule, avec « Ouvrir » et « Fermer » parmi ses actions ; le toast se dit poliment, sans prendre le focus. Relu à l'arbre au simulateur et à l'émulateur aux lots 4 et 5 du 30, jamais entendu ;
    (31) chaque onglet dit son nom et « onglet n sur 5 », ou sur 4 quand Notifs est coupé ; le bandeau se lit le premier, « Nouvelle version dispo », « Mettre à jour », « Fermer » ; « Étape 2 sur 3 » et 67 %, jamais plus de 100 % ; le bento vide en un seul arrêt, ses six catégories dans l'ordre, ses autocollants tus ; l'affiche d'une traite, « Une boîte. Six envies. » ; les deux liens des règles atteints un à un. Relu à l'arbre, jamais entendu ;
    (32) chaque case remplie dit sa catégorie ou sa question, puis son titre et son sous-titre, une case vide « Ajouter : » et ce qu'elle attend ; dans la recherche, chaque affiche en un arrêt, en bouton, titre et sous-titre, le nombre de résultats n'étant pas annoncé ; une demande est seule à l'écran pour le lecteur, ses deux choix en boutons, le retour d'Android la ferme sans répondre ; « On vérifie… », « Libre » ou le refus se disent d'eux-mêmes, le compteur dans l'indice du champ ; l'image partagée, hors de l'écran, n'est jamais atteinte. Relu à l'arbre au simulateur et à l'émulateur aux lots 2 à 6 du 32, jamais entendu ;
    (33) le logo « Bento Pop », puis « Tout le monde, onglet 1 sur 2 » ; chaque post lu d'une traite, édition comprise, « Bento de @…, publié il y a 18 h. Édition « … ». », ses cases remplies dans l'ordre, puis « J'aime, 0 » et « Commenter » ; un épisode en lien, son titre, sa durée et sa date ; dans Trouver, « Trouve un bento. » en titre, la pastille « Recherche » et « Voir » tus (D1), chaque puce « Chercher …, présent dans 5 bentos », chaque ligne « Voir le bento de @… » ; sur la page d'un compte, la barre du haut d'abord, puis le nom et la date en toutes lettres, « Léa, bento publié le 28 septembre 2026 », les nombres, les boutons, le plateau, les pourquoi et leur menu après eux, les succès ; la feuille de signalement dit son titre, ses six motifs, son champ, « Envoyer » inactif avant un motif ; chaque ligne des mêmes goûts dit le bento et tous ses items ; les onglets des abonnés leur nombre et leur rang ; chaque commentaire d'une traite, son auteur en lien avant lui, son menu après ; les six champs des pourquoi nommés par leur case, « Pourquoi Lieu, Japon ». Relu à l'arbre au simulateur et à l'émulateur aux lots 2 à 6 du 33, jamais entendu ;
    (34) le titre de chaque étape en titre, le champ « Adresse email » et son aide, le champ du code « Code reçu par mail, 6 chiffres » ; dans les réglages, les en-têtes en titres, les deux pages web en liens, une ligne en attente « en cours », chaque interrupteur avec sa note ; « Popy gêné, sélectionné » (D20 du 34), le pseudo bloqué estompé ; aux crédits, les sources en liens ; la pilule « Notifications » tue (D1 du 34), chaque ligne de Notifs d'une traite, « nouveau » compris ; la notification de l'app avec « Ouvrir » et « Fermer ». Relu à l'arbre au simulateur et à l'émulateur aux lots 2 à 5 du 34, jamais entendu ;
    (40) chaque interrupteur de « Notifications » dit son titre, son état et son aide, comme ceux de la confidentialité ; la carte en trois arrêts, son titre et son message d'une traite, puis « Activer » et « Fermer » en boutons ; le push reçu app ouverte en un seul bouton, « Un j'aime, maintenant. Quelqu'un a aimé ton bento. ». Relu à l'arbre au simulateur et à l'émulateur au lot 4 du 40, jamais entendu ;
    (36) la carte d'un article en un seul arrêt, en lien, « Article du blog : », son titre, sa catégorie, sa date et sa durée de lecture ; l'article dans l'ordre de l'écran : la catégorie, le titre en titre, « Par Dark Hifus, le 27 novembre 2026, 13 minutes de lecture », le chapeau, puis le corps, chaque intertitre annoncé titre, chaque image par son texte alternatif, la vidéo « Vidéo YouTube », lien, « S'ouvre dans YouTube », chaque option du sondage d'une traite, « B, Le cosplay : 50 %, 1 vote, en tête », son pied avec le mois en entier, « 2 votes, résultats arrêtés le 30 novembre 2026 », un lien du texte atteint à part, les puces tues et les numéros lus. Relu à l'arbre au simulateur et à l'émulateur au lot 4 du 36 ; TalkBack allumé, ses annonces lues au journal (l'émulateur est en anglais), l'intertitre en « Heading », l'image en « Image », « Lire sur bento-pop.com » en bouton avec son indice, mais à la flèche, qui suit l'écran dans l'espace : son parcours élément par élément ne se pilote pas depuis l'ordinateur. Jamais entendu ;
    (38) le bandeau en un seul arrêt, en bouton, « Le sondage de la semaine : » puis la question, puis la croix, « Masquer le sondage jusqu'au prochain » ; dans la feuille, le titre et la question annoncés titre, chaque réponse en bouton radio avec son état, chaque résultat d'une traite, « GTA VI : 50 %, 1 vote, ta réponse, en tête », le total. Relu à l'arbre au simulateur et à l'émulateur au lot 4 du 38, jamais entendu ;
    (37) « Écouter » en bouton ; sur l'écran, « Lire » ou « Mettre en pause », « Vitesse, 1,5 fois », la barre en élément réglable, « 12 minutes 30 sur 39 minutes 48 », un balayage vers le haut avance de 30 s, vers le bas recule de 15 s ; chaque chapitre, son titre, « à 12 minutes 8 », « Va à ce chapitre » ; le mini-lecteur en trois arrêts, l'épisode et sa position (« Ouvre le lecteur »), le bouton, « Fermer le lecteur » (D48 du 37). Lu par `idb` et par TalkBack à l'émulateur, jamais piloté à la voix.
    (1) « chaque case annoncée avec sa catégorie et son titre ».
  - **Corrigé le 27 octobre (D18) : sur iOS, VoiceOver lisait en anglais les mots que React Native compose, « checkbox, unchecked », « radio button », « busy », même sur un iPhone en français. Relu sur une build Release corrigée, la case des conditions s'annonce « non coché » sur un bouton, cf. §8 ; la voix elle-même reste à entendre ici.**
  - Sources : RM:148-149, RM:1183-1188, RM:1211-1214, RM:1231-1235, RM:1328-1330, RM:1353, RM:1354-1355 ; UX-01:538 ; UX-02:394-406, UX-02:790-791 ; UX-03:437-449, UX-03:1054-1055 ; UX-11:306-309, UX-11:412, UX-11:528-550, UX-11:679-684 ; UX-12:607-609, UX-12:617-618, UX-12:716-717 ; UX-19:213-215, UX-19:609-613, UX-19:646-649, UX-19:710 ; UX-20:445-447, UX-20:459-463, UX-20:584 ; UX-21:765-769, UX-21:859-862 ; UX-22:289-290, UX-22:600-601, UX-22:731-732 ; UX-23:475-476, UX-23:558 ; UX-24:116, UX-24:357-358, UX-24:438 ; UX-25:57-59, UX-25:241, UX-25:307 ; UX-27:72-73, UX-27:225 ; UX-28:599-601 ; REC:995-997 ; ROLES:108-110, ROLES:517 ; UX-40:237-262, UX-40:393-396 ; UX-38 §5, §13.4 ; UX-37 §5.5, §14.5

### Passe G · Après la mise en ligne et le plancher de version

Ce qui demande une édition, un bento secondaire ou une mise à jour à distance en production, interdits avant (D15). Sur la 2.0.0 en ligne, dans les jours qui suivent.

- **M-a · La mise à jour à distance, qui « n'a jamais tourné pour de vrai ».** Les deux. Versé par l'en-tête de la roadmap, absent du §29.
  - **Changé le 1er décembre (12 quater, `MISES-A-JOUR-APP.md` §3.5) : plus de rechargement au lancement. Attendu désormais : rien au premier lancement à froid qui suit la publication, la mise à jour appliquée au deuxième, jamais d'écran « Mise à jour… », et un démarrage qui n'attend pas le réseau ; elle se reconnaît au journal d'`expo-updates` ou aux lancements que compte EAS. Les attendus ci-dessous sont ceux de l'ancien lot B.**
  - Prérequis : P1 ; un accès EAS ; une mise à jour à publier (D22) ; un vrai mauvais réseau, ou le conditionneur réseau.
  - Gestes : Installer la build de production ; publier une vraie mise à jour à distance sur la branche `production`, pour la `runtimeVersion` de cette build ; vérifier ce que sert le serveur par le `curl` de la roadmap ; relancer à froid ; refaire sur un réseau très lent.
  - Attendu : Téléchargée et appliquée au lancement courant ; la légende de mise à jour n'apparaît qu'au téléchargement ; jamais de `reloadAsync` sur un téléchargement incomplet ; réseau très lent : « l'app doit démarrer au bout des 1500 ms, sans attendre ». Le mode avion est en 11-b.
  - **Décidé le 27 octobre (D22) : aucune mise à jour publiée pour la runtime 2.0.0 avant la sortie. Après la mise en ligne, une mise à jour sans changement visible, `npx eas-cli update --branch production --environment production --message "…"` : sans `--environment`, le code publié perdrait l'adresse de Supabase. Reconnue à la légende de mise à jour, au lancement qui suit, puis plus jamais pour elle.**
  - Sources : RM:92-107, RM:140-143 ; MAJ:178-200, MAJ:278-294, MAJ:309 ; DEP:191-211
- **16-a · La matrice du 16 sur iPhone SE et Pixel 8.** iOS (SE), Android (Pixel 8). Versé.
  - Prérequis : P1 ; un compte à deux bentos en production (D15).
  - Gestes : Avec un compte à deux bentos publiés, sur un vrai iPhone SE et un vrai Pixel 8 : le composer et sa bande de sélection, la page publique et la sienne, la bascule d'un bento à l'autre, le lien `/u/<pseudo>/<slug>`, le parcours d'un nouveau venu.
  - Attendu : La boîte ne passe jamais sous le bouton : « l'écart au bouton ne descend jamais sous son minimum » ; un compte à un seul bento ne voit aucun changement.
  - **Après le plancher (D15). Déjà vue en partie au simulateur SE et à l'émulateur Pixel 8, par les 21 et 13.**
  - Sources : RM:1299-1305 ; UX-16:916-935, UX-16:1070-1075. Peut-être vue en partie au simulateur
- **16-b · Un signalement depuis un bento secondaire, jusqu'au back-office.** Les deux + back-office. Versé.
  - Prérequis : P1, P2 : le back-office redéployé avec la modération du 22 ; P3 ; un bento secondaire en production (D15).
  - Gestes : Depuis la page d'un bento secondaire, « Signaler » ; au back-office, suivre le lien de modération.
  - Attendu : « `target_bento_id` mène bien au bento signalé et non au principal du compte » ; à mesurer après la sortie : 100 % des signalements de bento le portent.
  - **Après le plancher (D15).**
  - Sources : RM:1306-1308 ; UX-16:936-937, UX-16:1114
- **16-d · La création d'un bento secondaire depuis le back-office, de bout en bout.** Les deux + back-office + web. Versé.
  - Prérequis : P1 ; « pas avant la sortie store unique et le plancher de version » (D15).
  - Gestes : Au back-office, ajouter un second bento à un compte (`addBentoToAccount`), le remplir, le publier ; l'ouvrir à son adresse dans l'app et sur le web ; rouvrir un ancien lien du compte.
  - Attendu : « un compte porte deux bentos publiés, chacun à son adresse » ; « tous les liens déjà partagés montrent toujours le bento principal ».
  - **Après le plancher (D15).**
  - Sources : RM:727, RM:1317-1319 ; UX-16:849, UX-16:1096-1097
- **13-b · Le back-office des éditions sur un écran étroit.** Web : back-office sur écran étroit. Spec seule : au §7.3 E du 13, ni dans la ligne ni dans le §29.
  - Prérequis : Accès au back-office de production ; une édition à ouvrir (D15).
  - Gestes : Ouvrir l'écran Éditions du back-office sur un écran étroit : la liste, l'éditeur de cases, l'aperçu.
  - Attendu : Non écrit. Au bureau, le lot 3 avait corrigé un sélecteur de genre qui affichait « ur », une adresse coupée sur deux lignes et une pastille passée sous un bouton.
  - **Après la première édition (D15).**
  - Sources : UX-13:984, UX-13:1061-1068
- **13-c · Le bento principal inchangé au pixel sur appareil réel.** Les deux. Spec seule : DoD 5 du 13, « ⬜ comparaison avant et après sur appareil réel ».
  - Prérequis : Une build d'avant le 13 installable (D20).
  - Gestes : Sur un même vrai téléphone, capturer le bento principal, page, fil et composer, avec une build d'avant le 13, puis avec la build de sortie ; comparer au pixel.
  - Attendu : Identique, hors les deux corrections voulues du lot 6, les défauts 9 et 12, qui changent le rendu des cases.
  - **Remplacé le 27 octobre (D20) par les comparaisons au pixel faites au simulateur à chaque chantier depuis le 13 ; sur l'appareil, un regard.**
  - Sources : UX-13:1140-1142, UX-13:1238, UX-13:1249-1254
- **17-e · Une édition annoncée, et chaque type coupé, en build de production.** Les deux. Spec seule : le « fait quand » du 17, que la roadmap renvoie au 29.
  - Prérequis : P1, P4 ; une édition qui sort en production (D15).
  - Gestes : Accepter « Les éditions » après une publication, ou en rejoignant une édition ; une édition sort ; taper la notification ; dans le profil, couper « Mes items » et faire valider un item ; couper « Les éditions » ; relancer l'app.
  - Attendu : Prévenu de la sortie d'une édition, « et personne d'autre » qui ne l'a pas acceptée ; le tap fait pulser son « + titre » ; « Couper « Mes items » : plus rien n'arrive, et « Les éditions » continue » ; la coupure « tient au redémarrage ».
  - **Après la première édition (D15).**
  - Sources : RM:782, RM:806 ; UX-17:703-705, UX-17:1016, UX-17:1160-1162, UX-17:1185, UX-17:1187
- **31-c · « Mettre à jour » jusqu'à la fiche de l'App Store.** iOS. Versé par le 31.
  - Prérequis : P1 ; une version publiée au-dessus de celle du téléphone, la première après la 2.0.0.
  - Gestes : Un iPhone resté sur la version d'avant, `ios_latest_version` à la nouvelle : toucher « Mettre à jour » dans le bandeau.
  - Attendu : La fiche de l'app dans l'App Store. Google Play a été vu à l'émulateur, le simulateur iOS n'a pas d'App Store, et `openStore` n'a pas changé au 31.
  - Sources : UX-31 §6, §11.4

### Hors appareil

- **22-c · Les fiches des stores, à la soumission.** Couverts par le §6 de cette spécification, à saisir dans les deux consoles à la soumission (§3, étape 7). Sources : RM:323-324, RM:1332-1334, RM:1336-1338 ; UX-22:107-110, UX-22:757-758, UX-22:848-849 ; UX-28:494-495, UX-28:637-639

---

## 5. Les parcours complets

Après les passes A à F, chaque chantier parcouru de bout en bout sur les
deux téléphones, d'après son « fait quand » ou sa définition de terminé.

- **1** · Partager un bento depuis l'app ; ouvrir le lien sur un téléphone sans l'app : le bento complet, l'appel vers les stores, la bannière Smart App ; puis avec l'app, par le lien universel ; la page d'un compte avec ce qu'y ont ajouté les 8, 12, 21, 23, 25 et 27. Fait quand : RM:382. `UX-01-PAGE-BENTO-PUBLIQUE.md`
- **2** · « La table » : défiler tout le fil, bentos et épisodes ; reconnaître un coup de cœur ; taper un post et revenir à la même position ; tirer pour rafraîchir après une publication ; repasser sans retélécharger d'image. RM:400. `UX-02-FIL-LA-TABLE.md`
- **3** · Le composer : ouvrir chacune des six cases sur « Au menu », clavier levé ; remplir d'un tap ; annuler par le toast ; proposer un item absent ; « Commence par ton film » sur un bento vide. RM:453. `UX-03-RECHERCHE-ITEM.md`
- **4** · Absorbé par les 2 et 3 (RM:218, RM:524-538), sans parcours propre.
- **5** · Publier, lire « Voir mon bento public » et l'état en ligne, se retirer du fil sans supprimer son compte, republier en tête. RM:565. `UX-05-BROUILLON-PUBLIE.md`
- **6** · « Trouver » : les puces « on retrouve souvent », `hifus` qui trouve `dark_hifus`, un titre qui ramène ses bentos en deux sections, un tap qui ouvre le bento, jamais « Bento introuvable ». RM:595. `UX-06-TROUVER.md`
- **7** · La page d'un bento, depuis le fil, « Trouver » et un lien : la boîte entière, la rangée basse en fin de défilement sur SE ; le retour sur un bento déjà vu sans requête ; « Rien en ligne » et « Connexion perdue ». Le « rendu sur appareil réel » y reste à voir (UX-07:1222). RM:631. `UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md`
- **8** · Ouvrir le bento d'un autre, dans l'app et sur le web : une visite par jour ; « Afficher mes visites » ; quitter un bento prêt sans publier, la question du rappel, puis la notification et son tap. RM:860. `UX-08-SIGNAUX-DE-RETOUR.md`
- **9** · Avec le 16, même spécification : un nouveau venu passe l'accueil et les règles, compose six cases sans compte, donne son pseudo et accepte les CGU au moment de publier, arrive sur sa page. RM:225, RM:743. `UX-16-PLUSIEURS-BENTOS.md`, lot 5
- **10** · Fondu dans le 21 (RM:234, RM:989-991) : « Modifier le profil » se parcourt avec lui.
- **11** · Toute l'app à la plus grande taille de police et au lecteur d'écran : l'action principale de chaque écran atteignable, aucun mot coupé ; bloquer puis débloquer depuis Réglages ; le bandeau hors ligne sans recouvrement. UX-11:70-82. `UX-11-ACCESSIBILITE-POLISH.md`
- **12** · Après la publication, écrire ses pourquoi depuis sa page ; en lire d'autres sous la boîte, dans l'app et sur le web ; en signaler un, le voir masqué ; remplacer un item expliqué au composer. UX-12:639-672. `UX-12-POURQUOI-PAR-CASE.md`
- **13** · Après le plancher (D15). L'équipe programme une édition au back-office, elle sort à sa date sans nouvelle version ; la rejoindre depuis le composer, la remplir, publier, la voir étiquetée dans « La table », la partager. Les seize étapes du §7.3 C et le contrôle D, que la DoD 12 veut sur appareils réels (UX-13:939-975, UX-13:1245). RM:776. `UX-13-BENTO-HEBDOMADAIRE.md`
- **14** · Back-office : lister les utilisateurs et l'entonnoir, en supprimer un avec son motif, composer le bento d'un créateur invité, qui paraît « Invité » dans le fil. RM:508-510. `UX-14-BACK-OFFICE-UTILISATEURS.md`
- **15** · La case Artiste qui trouve aussi un créateur, « Squeezie », et l'inverse ; au back-office, créer et activer un type, importer et valider ses candidats ; le bento principal inchangé. RM:658. `UX-15-NOUVELLES-CATEGORIES.md`
- **16** · Après le plancher (D15). Un compte à deux bentos publiés, chacun à son adresse, le second créé au back-office ; la bande de sélection dans le composer et sur la page ; les anciens liens qui montrent le principal. RM:727. `UX-16-PLUSIEURS-BENTOS.md`
- **17** · Proposer un item, la phrase puis la boîte du système, la validation au back-office, la notification et son tap ; accepter les éditions, en recevoir une ; couper chaque type dans le profil. RM:806. `UX-17-NOTIFICATIONS-PUSH.md`
- **18** · Compléter son bento par une proposition, « Publication à la validation », la validation au back-office : le bento sort sans rouvrir l'app, et « Bento publié » le dit. RM:835. `UX-18-PUBLICATION-AUTOMATIQUE.md`
- **19** · Les épisodes à leur date dans « La table », leur carte, le tap vers YouTube ou la plateforme du podcast. RM:893. `UX-19-EPISODES-LA-TABLE.md`
- **20** · Sur la page d'un bento, la pastille « Mêmes goûts », son écran et ses items communs, le tap vers un bento ; « Apparaître dans la recherche » éteint, puis rallumé. RM:927. `UX-20-MATCH-PAR-BENTO.md`
- **21** · La page d'un compte et tous ses bentos ; l'onglet Profil devenu sa page ; Réglages ; « Modifier le profil », Popy, nom, pseudo et ses 30 jours, ce qu'apportait le 10 ; un ancien lien redirigé. RM:979, RM:993. `UX-21-PROFIL.md`
- **22** · Aimer et commenter un bento, compte gardé ; le filtre ; signaler un commentaire, un compte, un bento ; bloquer ; refuser likes et commentaires ; l'équipe prévenue par mail masque d'un geste. RM:1055. `UX-22-LIKES-COMMENTAIRES.md`
- **23** · Suivre en un tap depuis la page d'un compte ; les bentos suivis dans « Abonnements » ; « Valider mes abonnés » et ses demandes. RM:1091. `UX-23-SUIVRE-UN-COMPTE.md`
- **24** · L'onglet « Notifs » : likes, commentaires, abonnés, bentos suivis et décisions de l'équipe, regroupés, la pastille exacte, chaque tap à sa destination. RM:1111. `UX-24-ZONE-DE-NOTIFICATIONS.md`
- **25** · Relier son Instagram et son TikTok par leurs pseudos ; les deux glyphes au bout de la ligne de date, leur tap vers le réseau ; « Afficher mes réseaux ». DoD : UX-25:270-288, le « fait quand » de RM:1140 ayant été revu par D1 (UX-25:296). `UX-25-COMPTES-INSTAGRAM-TIKTOK.md`
- **26** · Refermé par le 25 (RM:232, RM:933-935) : ses six réglages de la section Confidentialité se parcourent avec les 8, 20, 22, 23 et 25.
- **27** · Publier son premier bento et gagner « Premier bento », visible sur sa page dans l'app et sur le web, annoncé dans « Notifs ». RM:1160. `UX-27-SUCCES.md`
- **28** · Garder son compte par son adresse et un code, juste après la première publication ; le retrouver sur un autre téléphone ; se déconnecter et se reconnecter ; supprimer son compte. RM:1019. `UX-28-COMPTE-RECUPERABLE.md`

---

## 6. Les fiches des stores

Ce que les deux consoles demandent pour la 2.0.0, rempli d'après le code et
les migrations de la branche. Le 6 décembre 2026, l'agent a saisi ces
réponses lui-même dans App Store Connect et dans la Play Console, par le
Chrome de Clément et à sa demande ; l'envoi en revue reste à Clément.

**Les captures des stores** se prennent dans l'app refaite (D25), qui porte
aussi la nouvelle icône d'app : celles de la 1.1 ne montrent plus l'app.

**La fiche App Store** reprend la description 2.0 de la fiche Play, à un
détail près : App Store Connect refuse les emojis de la description
(« caractères non valides »), la version Apple garde donc ses titres en
capitales sans les six emojis. Le 6 décembre, Clément a aussi choisi en QCM
le sous-titre « Ta carte de visite pop culture » (30 caractères, il était
vide) et l'ajout de « podcast,blog » aux mots-clés (92 caractères sur 100).
Les neuf captures 6,9 pouces de la 2.0 servent toutes les tailles d'iPhone ;
les dix captures 6,5 pouces de la 1.1 ont été retirées de la version, elles
restent dans la bibliothèque de ressources.

### 6.1 Apple : la classification d'âge (D7)

Le questionnaire d'App Store Connect porte depuis juillet 2026 une question
« Social Media », obligatoire depuis septembre pour toute mise à jour. Apple
la définit ainsi : la redistribution, l'amplification ou l'interaction avec
le contenu des utilisateurs au travers d'un fil ou d'un moyen de découverte
semblable, qui le diffuse visiblement à beaucoup d'utilisateurs. « La
table », les j'aime, les commentaires et les abonnements en relèvent : **la
note minimale passe de 4+ à 13+**, 16+ en Australie et A16 au Brésil, avec
la mention « Social Media » sur la fiche.

| Rubrique | Question | Réponse | Pourquoi |
|---|---|---|---|
| In-App Controls | Parental Controls | Non | aucun réglage pour les parents |
| In-App Controls | Age Assurance | Non | aucune vérification d'âge |
| Capabilities | Unrestricted Web Access | Non | les liens s'ouvrent hors de l'app, dans le navigateur ou l'app concernée ; aucun navigateur intégré |
| Capabilities | User-Generated Content | **Oui** | bentos, commentaires, pourquoi, items proposés, pseudos et noms |
| Capabilities | Social Media | **Oui** | « La table », j'aime, commentaires, abonnements |
| Capabilities | Social Media Disabled for Users Under 13 | Non | demanderait l'API Declared Age Range, absente |
| Capabilities | Messaging and Chat | Non | aucun message privé : les commentaires sont publics, sous un bento |
| Capabilities | Advertising | Non | aucune publicité |
| Mature Themes | Profanity or Crude Humor | **Infrequent/Mild** | les podcasts de Bento Pop, écoutés dans l'app depuis le 37, et ses articles, lus dans l'app depuis le 36, ont parfois un gros mot léger (Clément, 5 décembre) ; sans effet sur la note, déjà 13+ |
| Mature Themes, Medical or Wellness, Sexuality or Nudity, Violence, Chance-Based Activities | les autres | Aucun | l'app montre des titres d'œuvres et leurs images libres, jamais leur contenu ; le contenu des utilisateurs passe un filtre et la modération |

La réponse « Messaging and Chat » ne change pas la note : 4+ dans le monde,
A12 au Brésil, où « Social Media » vaut déjà A16.

**Remontée à 16+ le 6 décembre (D23).** Le questionnaire calcule 13+, mais
l'app est réservée aux 15 ans et plus, et Apple demande une note conforme à
l'âge minimum que fixent les conditions de l'app. Clément a choisi en QCM
« Remplacer par une classification d'âge plus élevée » : **16+** dans 173
pays ou régions, le Brésil et la Corée du Sud (15+) gardant leur échelle.
Le questionnaire porte aussi deux questions nouvelles, « Position partagée »
et « Rencontres et relations » : non.

### 6.2 Apple : la confidentialité de l'app (D8, D13)

App Store Connect, App Privacy. L'inventaire du 27 octobre, tiré des
migrations et du code, fait foi : **aucune analytique, aucun rapport de
plantage, aucune publicité, aucun identifiant publicitaire**, aucune
connexion par un réseau social. Supabase, Expo, Apple, Google, Resend et,
depuis le captcha de la 2.0, Cloudflare traitent pour le compte de
l'éditeur ; Cloudflare se sert aussi des signaux de Turnstile pour améliorer
sa détection des robots, une mesure de sécurité, sans pistage.

**Collectez-vous des données ?** Oui. **Pistage** (« Used to Track You ») :
**non**, pour toutes.

| Type de données | Ce que c'est dans l'app | Lié à l'utilisateur | Finalités |
|---|---|---|---|
| Contact Info · Email Address | l'adresse d'un compte gardé, facultative (28) ; la newsletter, si la personne s'y abonne depuis Notifs (D11 de NEWSLETTER.md) | Oui | App Functionality, Developer's Advertising or Marketing |
| Contact Info · Name | le nom affiché, facultatif, qui peut porter un vrai nom (21) | Oui | App Functionality |
| Contact Info · Other User Contact Info | les pseudos Instagram et TikTok, facultatifs (25) | Oui | App Functionality |
| User Content · Other User Content | bentos, items proposés, pourquoi, commentaires, détail d'un signalement | Oui | App Functionality |
| Identifiers · User ID | l'identifiant du compte et le pseudo | Oui | App Functionality |
| Identifiers · Device ID | le jeton de notification (17), l'identifiant des mises à jour d'Expo, les signaux du navigateur intégré que lit le captcha (adresse IP, user-agent, empreinte TLS) | Oui | App Functionality |
| Usage Data · Product Interaction | j'aime, abonnements, blocages, votes au sondage de la semaine (38), lecture de « Notifs », dernier lancement, visites comptées | Oui | App Functionality, Analytics |
| Diagnostics · Other Diagnostic Data | la plateforme et la version de l'app à chaque lancement (14) | Oui | Analytics |

**Le captcha de la 2.0 (Cloudflare Turnstile) ne change aucune réponse.**
Il faut pourtant le déclarer : Apple compte ce que recueillent une page
dans une WebView et le code d'un tiers, et Cloudflare garde les signaux
au-delà de la demande, pour améliorer sa détection. Mais ils entrent dans
une ligne déjà cochée :

- Apple demande de déclarer une adresse IP selon son usage, et cite
  l'identifiant d'appareil parmi les types possibles. Ici, l'adresse et les
  signaux du navigateur caractérisent l'appareil, pour distinguer une
  personne d'un robot : **Identifiers · Device ID**, déjà déclaré, lié à l'utilisateur (une adresse
  IP est une donnée personnelle, qu'Apple compte comme liée), pour **App
  Functionality**, qu'Apple définit en y mettant la prévention des fraudes
  et les mesures de sécurité.
- **Pas de pistage** : Cloudflare ne relie ces signaux à aucune donnée de
  tiers pour de la publicité, ni ne les cède à un courtier, et déclare ne
  chercher à identifier, profiler ni cibler personne.
- **Pas de localisation** : Cloudflare ne déclare tirer aucune position de
  l'adresse, et l'app non plus.

**Non collectées** : localisation, contacts, santé, finances, données
sensibles, historique de navigation, **historique de recherche** (les
requêtes ne sont jamais gardées), achats, photos et vidéos, audio, données
de plantage et de performance, données publicitaires.

**Les chantiers 35 à 40 n'ajoutent que le vote** (relu le 5 décembre) :

- **le sondage de la semaine (38)** : la réponse d'un compte gardé, rangée
  avec l'identifiant du compte par le site ; une interaction de plus, avec
  les j'aime ;
- **les podcasts (37)** : le fichier se lit depuis le site, la position
  d'écoute reste sur le téléphone ; rien n'est enregistré, ni collecté ;
  « Audio » reste non coché, l'app n'enregistre jamais de son ;
- **les articles (36)** et **« Mêmes goûts » (39)** : des lectures, rien de
  gardé ;
- **les push des abonnés, des j'aime et des commentaires (40)** : des gestes
  déjà déclarés, un journal des envois gardé 30 jours, et le jeton, déjà
  déclaré ;
- **le code d'invité (35)** : l'adresse du compte gardé, déjà déclarée, et la
  date de réclamation ; ses entrées restent cachées jusqu'au drapeau du
  back-office, après la sortie.

**Le manifeste de confidentialité** que la build embarque est celui
qu'Expo génère, relevé au §8 : horodatage des fichiers, `UserDefaults`,
heure de démarrage du système, aucun pistage. Chaque bibliothèque y
ajoute le sien ; `react-native-webview` 13.16.1, ajouté pour le captcha,
n'en apporte pas. C'est le même mécanisme qu'a accepté la revue de la 1.1 ;
le rapport de confidentialité de l'archive (Xcode, Organizer, « Generate
Privacy Report ») le confirmera sur la build de production.

### 6.3 Apple : les notes pour la revue

À coller dans App Store Connect, App Review Information, Notes. En anglais,
la langue des équipes de revue.

```text
No sign-in is needed: the app creates an anonymous account on first launch, and every screen can be tried without one.

To publish a bento: open the "Compose" tab, fill the boxes with items, then publish. A pseudonym and the terms of use are asked at that moment.

Commenting requires a published bento and a kept account: Profile tab, "Réglages", "Garder mon compte", then an email address you can read and the 6-digit code sent to it.

User-generated content (guideline 1.2):
• pseudonyms, names, comments and "pourquoi" texts go through a filter before they are published;
• every bento, comment and "pourquoi" can be reported ("Signaler"), and any account blocked ("Bloquer");
• reports reach the team by email within the hour and are handled in our back-office, where a comment can be hidden and an account banned and erased.

Account deletion (guideline 5.1.1(v)): Profile tab, "Réglages", "Supprimer mon compte". Also on the web: https://bento-pop.com/suppression-compte

Podcasts: the Bento Pop podcast episodes in "La table" can be played inside the app ("Écouter"). Playback continues in the background and on the lock screen (background mode "audio"), and stops with the × of the mini player. The audio files are served by our website, bento-pop.com.

The weekly poll appears at the top of "La table"; voting requires a kept account.

Push notifications are optional: an item the team validated, a bento published, the weekly edition if accepted, and social activity (new followers and follow requests, likes, comments, bentos published by accounts you follow). Each kind has its own switch in Profile tab, "Réglages", "Notifications".

Terms: https://bento-pop.com/mentions-legales
Privacy: https://bento-pop.com/confidentialite
Contact: contact@bento-pop.com
```

### 6.4 Google Play : la sécurité des données (D13)

Play Console, Contenu de l'application, Sécurité des données. Google ne
compte pas comme un partage ce que traitent les prestataires pour le
compte de l'éditeur : **aucune donnée n'est partagée**.

| Question | Réponse |
|---|---|
| L'app collecte-t-elle ou partage-t-elle des données ? | Oui |
| Toutes les données sont-elles chiffrées en transit ? | Oui : HTTPS partout |
| Peut-on demander la suppression de ses données ? | Oui : dans l'app, Réglages, « Supprimer mon compte », et sur https://bento-pop.com/suppression-compte |

| Catégorie · type | Ce que c'est dans l'app | Obligatoire ou facultative | Finalités |
|---|---|---|---|
| Informations personnelles · Nom | le nom affiché | Facultative | Fonctionnement de l'app, gestion du compte |
| Informations personnelles · Adresse e-mail | l'adresse d'un compte gardé ; la newsletter, si la personne s'y abonne depuis Notifs (D11 de NEWSLETTER.md) | Facultative | Fonctionnement de l'app, gestion du compte, prévention des fraudes, sécurité et conformité, **communications du développeur, publicité ou marketing** |
| Informations personnelles · ID utilisateur | l'identifiant du compte, le pseudo | Obligatoire | Fonctionnement de l'app, gestion du compte |
| Informations personnelles · Autres informations | les pseudos Instagram et TikTok | Facultative | Fonctionnement de l'app |
| Activité dans l'app · Interactions avec l'app | dernier lancement, visites comptées, lecture de « Notifs » | Obligatoire | Fonctionnement de l'app, analyses |
| Activité dans l'app · Historique des recherches dans l'app | les requêtes, traitées sans être gardées : cocher « traitement éphémère » | Obligatoire | Fonctionnement de l'app |
| Activité dans l'app · Autres contenus générés par l'utilisateur | bentos, items proposés, pourquoi, commentaires, détail d'un signalement | Facultative | Fonctionnement de l'app |
| Activité dans l'app · Autres actions | j'aime, abonnements, blocages, votes au sondage de la semaine (38) | Facultative | Fonctionnement de l'app |
| Infos et performances de l'app · Autres données sur les performances | la plateforme et la version de l'app | Obligatoire | Analyses |
| Appareil ou autres ID | le jeton de notification, l'identifiant d'installation de Firebase une fois `google-services.json` ajouté (5b), celui des mises à jour d'Expo, les signaux du navigateur intégré que lit le captcha | Obligatoire | Fonctionnement de l'app, **prévention des fraudes, sécurité et conformité** |

**Le captcha de la 2.0 (Cloudflare Turnstile) change une réponse** : la
finalité « Prévention des fraudes, sécurité et conformité », à cocher en
plus sur « Appareil ou autres ID ». Pourquoi :

- Google demande de déclarer ce que recueille une WebView dont l'app tient
  le code, ce qu'est la page du captcha ; seule la navigation sur le web
  ouvert en est dispensée.
- Ce n'est pas un traitement éphémère : Cloudflare garde les signaux pour
  améliorer sa détection.
- Google range dans « Appareil ou autres ID » les identifiants associés à
  un appareil ou à un navigateur, ce que sont l'empreinte et les signaux que
  lit Turnstile ; la ligne est déjà déclarée, obligatoire.
- Google donne pour exemple de cette finalité la surveillance des tentatives
  de connexion : c'est l'usage du captcha.
- **Toujours aucun partage** : Cloudflare vérifie pour le compte de
  l'éditeur, en prestataire. Son usage propre, améliorer sa détection,
  reste au service de cette même vérification, sans publicité.
- **Pas de position approximative** : Google ne la demande que si on la
  déduit de l'adresse IP, ce que ni l'app ni Cloudflare ne déclarent faire.

### 6.5 Google Play : la classification, le public cible, l'accès

**La classification du contenu** (questionnaire IARC), catégorie des
réseaux sociaux et du contenu des utilisateurs :

| Question | Réponse |
|---|---|
| Les utilisateurs échangent-ils du contenu, du texte ou des images ? | **Oui** : bentos, commentaires, pourquoi |
| L'app partage-t-elle la position de l'utilisateur ? | Non |
| Des achats numériques ? | Non |
| Un accès libre à internet ? | Non |
| Langage grossier ou humour cru | **Oui, rare et léger** : les podcasts et les articles de Bento Pop, dans l'app depuis les 36 et 37 (Clément, 5 décembre) |
| Violence, sexualité, substances, jeux d'argent | Non |

Attendu : PEGI 3, avec la mention « Les utilisateurs interagissent », ou
PEGI 12 si l'IARC compte le langage léger : à relire sur le certificat
rendu, sans effet sur le public cible, déjà de 13 ans et plus.

**Le public cible** (D9) : **13 ans et plus**, aligné sur la note d'Apple.
Inclure les moins de 13 ans ferait entrer l'app dans le programme Familles
de Google et ses exigences, qu'elle ne remplit pas.

**L'accès à l'app** : tout est accessible sans compte, sauf commenter.

```text
Aucune connexion n'est nécessaire : l'app crée un compte anonyme au premier lancement.
Pour commenter, il faut un bento publié et un compte gardé : onglet Profil, « Réglages », « Garder mon compte », puis une adresse email que vous pouvez lire et le code à 6 chiffres reçu.
```

### 6.6 La politique de confidentialité et la page de suppression (D14)

Les deux stores comparent les fiches à la politique publiée. Relevé le
27 octobre dans `apps/landing/src/app/confidentialite/page.tsx` et
`apps/landing/src/app/suppression-compte/page.tsx`, **et corrigé le même
jour** (§9.1) : ce qui suit est le relevé d'avant la correction. Les
attributions des mentions légales à TMDb, MusicBrainz, OpenStreetMap et
Wikidata sont gardées : une partie du catalogue en vient.

**Ce qui est faux aujourd'hui**

- La session serait « persistée dans le stockage sécurisé de l'appareil » :
  elle vit dans AsyncStorage, par choix (`src/supabase/client.ts`).
- Le pseudo serait « choisi à l'onboarding » : il l'est à la première
  publication, depuis le 9.
- L'app « interroge en temps réel » TMDb, MusicBrainz, OpenStreetMap et
  Wikidata : elle ne cherche plus que dans le catalogue de Supabase ; seules
  les affiches se chargent encore depuis le CDN de TMDb. Les mentions légales
  citent toujours ces quatre sources.
- L'adresse email ne servirait qu'aux codes et ne serait jamais partagée :
  elle sert aussi au motif d'un bannissement, et Resend la reçoit. L'écran
  « Garder mon compte » dit de même : « Elle n'est jamais affichée ni
  partagée ».
- La suppression serait totale et immédiate : restent l'entrée du registre
  des suppressions, 12 mois ; les signalements qui visent le compte, jusqu'à
  un an après leur traitement ; ses propositions d'items, au catalogue, sans
  auteur.

**Ce qui manque** : les notifications push (le jeton, Expo, APNs et FCM,
les tickets gardés 30 jours) ; la télémétrie de lancement ; les items
proposés ; le Popy, les anciens pseudos et leur redirection ; le registre
des suppressions ; ce qui reste sur le téléphone ; l'export dans les
droits ; les durées de conservation ; et **un âge minimum**, que ni la
politique, ni les mentions légales, ni l'écran des règles ne fixaient :
15 ans, décidé le 27 octobre (D23).

**La page de suppression** ne cite que le compte, l'adresse, le pseudo, le
nom et les bentos : partent aussi commentaires, j'aime, pourquoi,
abonnements, réseaux, succès, appareils de notification, télémétrie, anciens
pseudos et blocages. Ses « 30 jours glissants » de sauvegardes et les « ~7
jours » de journaux de la politique sont à confronter au plan Supabase du
projet mobile.

**Relevé en chemin** : le plugin d'`expo-secure-store`, que l'app n'importe
plus, ajoute à l'Info.plist une phrase d'autorisation Face ID en anglais,
sans aucun usage. Retirée (D24).

**Mise à jour le 5 décembre pour les chantiers 35 à 40**, avant la
soumission : les épisodes et les articles dans « La table », le podcast
écouté dans l'app et ce qu'en voient le site et l'écran verrouillé, la
position d'écoute et les sondages masqués gardés sur le téléphone, les six
réglages des notifications et le journal des notifications d'activité,
gardé 30 jours. Le vote depuis l'app y était depuis le 38, la réclamation
d'un profil invité depuis le 35.

### 6.7 Google Play : la lecture en arrière-plan (D21 du 37)

Play Console, Contenu de l'application, la déclaration des services de
premier plan, exigée pour une app qui vise Android 14 et plus. Le manifeste
de la build déclare `FOREGROUND_SERVICE_MEDIA_PLAYBACK` pour le service
d'`expo-audio`. Google n'a pas demandé la déclaration pour le test interne
(build 19, 5 décembre) ; elle se remplit avant la production. Quatre
réponses par type déclaré, relues le 5 décembre sur l'aide de Google
(« Understanding foreground service and full-screen intent requirements ») :

| Champ | Réponse |
|---|---|
| Type | Lecture multimédia (`mediaPlayback`) |
| Cas d'usage | « Media Playback » |
| Description | le bloc ci-dessous |
| Effet d'un report ou d'une interruption | le second bloc |
| Vidéo | un lien vers une courte vidéo : un podcast lancé depuis sa carte, puis l'app quittée et la lecture qui continue, pilotée depuis la notification ; filmée à l'émulateur par l'agent, mise en ligne par Clément (YouTube, non répertoriée) |

```text
Les utilisateurs écoutent les épisodes du podcast Bento Pop dans l'app : ils touchent « Écouter » sur la carte d'un épisode. La lecture continue quand l'app passe en arrière-plan ou que l'écran se verrouille, et se pilote depuis la notification et l'écran verrouillé. Elle ne démarre jamais seule, et s'arrête avec la croix du mini-lecteur.
```

```text
Si le système reporte ou interrompt le service, l'épisode que l'utilisateur écoute s'arrête dès qu'il quitte l'app ou verrouille son écran : il ne peut plus écouter un épisode d'une heure en faisant autre chose. Sa position est gardée, il reprend en rouvrant l'app.
```

---

## 7. Les notes de version

Mises à jour le 5 décembre pour les chantiers 36 à 40.

**App Store**, « Nouveautés de cette version », 4 000 caractères au plus :

```text
Mon Bento Pop fait peau neuve.

• La table : le fil des bentos de la communauté, avec les émissions, les podcasts et les articles de Bento Pop à leur date.
• Les podcasts s'écoutent dans l'app, même écran verrouillé, et reprennent là où tu t'étais arrêté.
• Les articles du blog se lisent sans quitter l'app.
• Le sondage de la semaine, en haut de La table : vote, et change d'avis jusqu'à la clôture.
• Le bento de la semaine : chaque jeudi, une nouvelle édition à composer.
• Compose sans compte : ton pseudo ne se choisit qu'à la publication, et tu peux avoir plusieurs bentos.
• Trouver : cherche un item, découvre les bentos qui le contiennent, et ceux qui partagent tes goûts, avec l'item que vous avez en commun.
• Ton profil : tous tes bentos, ton Popy, ton nom et ton pseudo, tes comptes Instagram et TikTok.
• J'aime, commentaires, et le pourquoi de chaque case.
• Suis les comptes que tu aimes, et retrouve tout dans l'onglet Notifs.
• Des notifications pour tes nouveaux abonnés, tes j'aime, tes commentaires et les bentos des comptes que tu suis, chacune réglable, en plus de tes items validés, de tes bentos publiés et d'un rappel si ton bento attend.
• Les visites de ton bento, et huit succès à débloquer.
• Garde ton compte avec ton adresse email, et retrouve-le sur un autre téléphone.
• Six réglages de confidentialité, et une app plus lisible, en grand texte comme au lecteur d'écran.
```

**Google Play**, « Notes de version », 500 caractères au plus :

```text
Mon Bento Pop fait peau neuve : La table, le fil des bentos, des émissions, des podcasts et des articles de Bento Pop ; les podcasts écoutés dans l'app ; le sondage de la semaine ; le bento de la semaine, chaque jeudi ; plusieurs bentos par compte, composés sans compte ; j'aime, commentaires et pourquoi de chaque case ; suivre un compte, l'onglet Notifs et ses notifications ; ton profil, ton Popy, Instagram et TikTok ; tes visites et huit succès ; ton compte gardé par ton email.
```

483 caractères, compté.

Le bento de la semaine n'apparaît qu'à la première édition, composée une fois
le plancher de version relevé (D8 du 13) : quelques jours au plus après la
mise en ligne (D11).

---

## 8. La répétition en release

### 8.1 Le 27 octobre 2026

Faite le 27 octobre 2026 sur la 2.0.0 de la branche, branchée sur une pile
Supabase locale qui porte toutes les migrations jusqu'au 27, jamais sur la
production (D6). La landing par défaut, bento-pop.com, n'est lue que par
la route des épisodes, comme dans la vraie build.

**Les deux builds.**

- **iOS** : `expo prebuild`, `pod install`, puis `xcodebuild` en
  configuration **Release** pour le simulateur. Le code est embarqué
  (`main.jsbundle`), la version est 2.0.0, la mise à jour à distance active ;
  la cible compilée ne porte que l'adresse de la pile locale, aucune trace du
  projet de production.
- **Android** : `expo prebuild`, puis `gradlew :app:assembleRelease`, en
  11 minutes. Le code est embarqué ; la même cible. Deux écarts avec la build
  de production : le trafic HTTP en clair autorisé dans le manifeste généré,
  la pile locale n'ayant pas de TLS, et la signature par la clé de débogage
  du gabarit. Le dossier `android/` étant généré et ignoré par git, rien n'en
  part dans le dépôt.

**Ce qui a tourné**, au simulateur iPhone 17 Pro et à l'émulateur Pixel 8 :

| Geste | iOS | Android |
|---|---|---|
| Installée par-dessus une build de développement et ses données, comme une mise à jour | démarre sur le compte en place et son bento | idem, la pastille de « Notifs » à 1 |
| Les cinq onglets | Compose, « La table » et son filtre, Trouver, « Notifs » et le succès gagné, Profil et son compteur de visites | idem |
| Une écriture | un j'aime, relu en base | un j'aime sur le bento publié depuis l'iPhone, relu en base |
| Une installation neuve, de l'accueil à la publication | l'accueil, les règles et les conditions, six cases par leurs suggestions, un pseudo proposé, la publication, « Garde ton bento », la question des éditions, la page publique | idem jusqu'à « Garde ton bento » |
| En base après la publication | publié, 6 cases, les conditions horodatées, « Premier bento » posé | publié, « Premier bento » posé |
| Les journaux | une seule erreur, attendue : la vérification de mise à jour refusée en 400, faute du canal qu'EAS pose à la build ; l'app démarre sur son code embarqué en moins d'une seconde | aucune erreur JavaScript, aucun plantage |

**Aucun défaut propre à la release.** Deux constats en relisant l'arbre
d'accessibilité et l'Info.plist de la build, antérieurs à elle :

- **VoiceOver lit en anglais les mots que React Native compose lui-même**,
  sur un simulateur réglé en français : la case des conditions s'annonce
  « checkbox, unchecked ». React Native 0.86.3 n'embarque aucune traduction
  pour iOS : dans `React-Core.podspec`, la déclaration du bundle de
  confidentialité écrase celle du bundle des chaînes, et son fichier
  français est vide de toute façon, les traductions n'existant que dans un
  format interne à Meta. `CFBundleAllowMixedLocalizations`, essayé et
  relu sur la build, n'y change rien : retiré. **Corrigé le même jour**
  (D18, §9.1) : relu sur une nouvelle build Release, au simulateur en
  français, la case s'annonce « non coché » puis « coché », sur un bouton ;
  les motifs de signalement n'ont plus de valeur anglaise.
- **Une phrase d'autorisation Face ID, en anglais, sans aucun usage**, posée
  par le plugin d'`expo-secure-store`. Retirée par `faceIDPermission: false`,
  vérifié sur l'Info.plist régénéré, D24.

À l'émulateur, texte à 200 %, le point 12-b est constaté : « AROUND THE
WOR… », l'ellipse prévue (D19).

**Ce qu'elle ne tranche pas**, et qui reste à la liste du §4 : un vrai
téléphone, l'environnement de production d'APNs et de FCM, la signature des
stores, le démarrage en mode avion, le réseau mobile, la vérification de
mise à jour sur le canal `production`, que seule EAS pose.

**À refaire après le 5b et la refonte visuelle**, la build Android changeant
avec `google-services.json`, et toute l'app avec la refonte (§3, étape 4),
par
`apps/mobile/scripts/release-locale.sh ios|android [dossier de la pile]`.
Le script refuse toute cible qui n'est pas une pile locale, et tout `.env`
laissé dans `apps/mobile`. Refaite le 1er décembre (§8.2).

### 8.2 Refaite le 1er décembre 2026

Après le 5b et toute la refonte (§3, étape 4), sur la 2.0.0 de `main` au
1er décembre (`3f27aab`, la fusion de la PR #124), branchée sur une pile
Supabase locale qui porte toutes les migrations du dépôt, jamais sur la
production (D6). Les gestes du 27 octobre, aux mêmes appareils ; pour
l'installation neuve, un simulateur jetable réglé en français, supprimé
ensuite, et à l'émulateur, les données effacées puis rendues. `main` a
reçu le même matin les PR #125 et #126, la boutique et les polices du web,
sans rien dans `apps/mobile` : la répétition vaut aussi pour elle.

**Les deux builds**, par `scripts/release-locale.sh` :

- **iOS** : en 8 minutes. La cible compilée ne porte que l'adresse de la
  pile locale ; version 2.0.0, build 1.
- **Android** : en 15 minutes et demie, la même cible ; version 2.0.0,
  build 1, sans le drapeau de débogage, et le `google-services.json` du 5b
  compilé dedans (`processReleaseGoogleServices`). Gradle a d'abord refusé
  le Java 8 que trouvait un shell non interactif (« Gradle requires JVM 17
  or later ») : le script prend désormais le JDK d'Android Studio quand le
  Java de la machine est plus ancien que 17 (§9.2).

**Ce qui a tourné**, au simulateur iPhone 17 Pro et à l'émulateur Pixel 8 :

| Geste | iOS | Android |
|---|---|---|
| Installée par-dessus une build de développement et ses données, comme une mise à jour | démarre sur le compte en place, @bento43, et son bento | démarre sur @androtest et son bento |
| Les cinq onglets | Compose, « La table », Trouver, « Notifs », Profil | idem |
| Une écriture | un j'aime sur le bento de @theo.pixel, relu en base, puis retiré : 0, 1, 0 | un j'aime sur le bento publié depuis l'iPhone, relu en base, puis retiré : 0, 1, 0 |
| Une notification reçue app ouverte (D6 du 34) | montrée par l'app, sans bannière du système | non rejouée |
| Une installation neuve, de l'accueil à la page publique | l'accueil, les règles et les conditions, six cases par leurs suggestions, un pseudo proposé, la publication, « Garde ton bento » passé par « Plus tard », les éditions acceptées puis l'autorisation du système, la page publique, le succès dans « Notifs » | idem, l'autorisation d'Android 13 comprise ; la suggestion que l'iPhone venait de prendre, refusée par la vérification avant la publication |
| En base après la publication | un compte anonyme, les conditions horodatées, le bento principal publié, 6 cases, « Premier bento », un jeton iOS avec les éditions | idem, un jeton Android |
| Les journaux | la vérification de mise à jour refusée en 400, attendue, faute du canal qu'EAS pose à la build ; trois « Invalid state » d'un module Expo au lancement, déjà présents en développement | aucun plantage, aucune erreur JavaScript ; les avertissements de Reanimated ci-dessous |

**Aucun défaut propre à la release, aucun défaut bloquant.** Trois constats :

- **L'aide du pseudo, à l'inscription, oubliait les points** : « 3 à 20
  caractères, lettres, chiffres, underscores », alors que la règle, en base
  (`pseudo_format`) comme dans l'app (`PSEUDO_REGEX`), accepte les points,
  que quatre pseudos de la pile locale en portent et que les suggestions en
  proposent (« @bento.k »). La maquette avait la même phrase ; le profil à
  modifier disait déjà « points et underscores ». **Corrigée le même jour**
  (§9.2), à l'écran comme pour VoiceOver. Au SE, une ligne de plus, Popy
  toujours entier, à 20 points du bouton au lieu de 39 ; au Pixel, rien ne
  bouge.
- **Reanimated journalise des rafales d'avertissements sur Android**, en
  release comme en développement : « synchronouslyUpdateUIProps failed for
  tag … », chacun avec sa pile, quand une animation vise une vue déjà
  retirée (`RetryableMountingLayerException`). 449 à la mise à jour et ses
  cinq onglets, 497 à l'installation neuve, groupés en rafales de quelques
  dixièmes de seconde, aux changements d'écran. C'est le chemin par défaut
  de Reanimated 4.5.1, la version qu'attend Expo 57, sur React Native 0.86,
  sans drapeau à couper côté app ; aucun effet vu à l'émulateur. Versé au
  2-a du §4, pour la fluidité sur un vrai Android ; à revoir à la prochaine
  montée d'Expo.
- **Une suggestion de pseudo peut être déjà prise** : les puces se calculent
  sans demander à la base. La vérification de la saisie le dit (« Ce pseudo
  est déjà pris. Essaie @… ») et la publication reste impossible, comme
  prévu.

**Remis en état** : les deux comptes créés supprimés de la pile locale avec
tout ce qu'ils avaient écrit, les builds de développement et leurs données
rendues aux deux appareils, le simulateur jetable supprimé.

Ce qu'elle ne tranche pas reste celui du 27 octobre (§8.1), à la liste du §4.

### 8.3 Refaite le même jour, sur l'ensemble des PR #127 à #131

Le correctif du plantage au rechargement (PR #130) et Gasoek One à la place
d'Extenda (PR #131), décidés par Clément l'après-midi du 1er décembre,
changent la build. Répétée sur une branche locale, jamais poussée, qui
fusionne `main` (`98c0f32`) et les quatre PR ouvertes, #127, #129, #130 et
#131, sans conflit : ce que `main` sera après leurs fusions. Les gestes du
§8.2, aux mêmes appareils.

- **Les builds** : iOS en 6 min 30, Android en 5 min. Le script a pris seul
  le JDK d'Android Studio (§9.2) ; `ANDROID_HOME` doit être posé, sinon Gradle
  ne trouve pas le SDK (« SDK location not found »).
- **La mise à jour** : iOS sur @bento43, Android sur @androtest, les cinq
  onglets, un j'aime posé sur le bento d'un autre compte puis retiré, relu en
  base (0, 1, 0) ; sur iOS, la notification reçue app ouverte montrée par
  l'app.
- **L'installation neuve**, sur un simulateur jetable et l'émulateur effacé :
  l'accueil et « Une boîte. Six envies. » en Gasoek One, circonflexe entier ;
  l'aide du pseudo avec les points ; la publication, « Garde ton bento » par
  « Plus tard », les éditions et l'autorisation du système ; en base, le
  compte, les conditions, le bento publié, 6 cases, « Premier bento », un
  jeton avec les éditions.
- **Plus de rechargement au lancement** : aucune légende « Mise à jour… »,
  aucun `reloadAsync` au journal ; la vérification tourne en arrière-plan.
- **Les journaux** : aucune erreur JavaScript, aucun plantage. Sur iOS, les
  trois « Invalid state » d'un module Expo, déjà connus ; sur Android, les
  rafales de Reanimated, 626 à l'installation neuve, déjà versées au 2-a.
- **Remis en état** comme au §8.2 : les comptes créés supprimés, les builds
  de développement et leurs données rendues, le simulateur jetable supprimé.

**Aucun défaut propre à la release, aucun défaut bloquant.** Clément a
fusionné les quatre PR le même jour, de 11:34 à 12:29 UTC : `main`
(`63f9958`, CI verte) est exactement l'arbre répété.

---

## 9. Livraison

### 9.1 Fait le 27 octobre 2026

Sur `feat/ux-29-recette-de-sortie`, partie de la branche de la PR #105, le
27, et ouverte en **PR #106**, empilée sur la #105, fusionnée le soir même.

- **La spécification** : la liste de sortie (§4) et ses parcours (§5), les
  fiches des stores (§6), les notes de version (§7).
- **La 2.0.0** dans `apps/mobile/app.json` (D1), au lieu de la 1.3.0, et
  la phrase Face ID retirée de l'Info.plist (D24).
- **La répétition en release** (§8), et son script,
  `apps/mobile/scripts/release-locale.sh`.
- **La liste sur la page** « Mes tâches Bento Pop », à cocher pendant la
  recette (D5).
- **`docs/STORE-COMPLIANCE.md`** marqué périmé, renvoyant ici (D10).
- **Relevé en chemin, hors du 29** : la purge de nuit du chantier 8, passée
  chaque nuit depuis le 24 octobre, sans échec ; noté dans sa spécification
  et dans la roadmap.
- **Le français de VoiceOver** (D18) : `src/lib/a11y-states.ts`, testé sous
  `node:test`, remplace sur iOS les rôles et états que React Native lirait en
  anglais par des traits natifs et des valeurs françaises, et les garde sur
  Android. Dix endroits, un de plus que le relevé : le garde-fou ajouté à
  `src/components/accessibilite.test.ts` a trouvé « Voir les commentaires
  précédents », dont l'état tenait sur trois lignes. Deux défauts introduits
  exprès, un rôle radio et un état en attente écrits en dur, l'ont chacun
  fait tomber.
- **Les textes légaux** (D14, D23) : la politique de confidentialité, la
  page de suppression et les mentions légales disent ce que le code fait,
  d'après le §6.6, l'âge de 15 ans compris ; l'écran des règles le dit
  aussi, et « Garder mon compte » ne promet plus que l'adresse n'est jamais
  partagée. Les durées viennent de la page des tarifs de Supabase : sur le
  plan gratuit, les journaux sont gardés 1 jour, et la base n'a aucune
  sauvegarde automatique.

### 9.2 Fait le 1er décembre 2026

Sur `chore/ux-29-repetition-release`, partie de `main` après la fusion de la
PR #124, puis avancée sur la #126.

- **La répétition refaite** (§8.2), et le §3 à jour : la refonte et la
  répétition faites, étapes 3 et 4.
- **L'aide du pseudo à l'inscription** dit « lettres, chiffres, points et
  underscores », à l'écran et pour VoiceOver (`app/onboarding/pseudo.tsx`),
  comme la règle et le profil à modifier.
- **`scripts/release-locale.sh`** prend le JDK d'Android Studio quand le Java
  trouvé est plus ancien que 17, et le dit ; il refuse de continuer si
  Android Studio n'en fournit pas.

### 9.3 Ce qui attend

Le code attendu avant la sortie est écrit et fusionné le 1er décembre, en
quatre PR : la #127 (cette répétition), la #129 (la
phrase d'Expo dans la politique de confidentialité), la #130 (plus de
rechargement au lancement, contre facebook/react-native#58601, choisi par
Clément le 1er décembre) et la #131 (Gasoek One à la place d'Extenda, dont la
licence de bureau ne couvrait ni l'app ni le site). La répétition est refaite
sur leur ensemble (§8.3). Puis ce que la recette trouverait. Dans l'ordre du
§3 : la build de production (étape 5), **lancée par l'agent sur le feu vert
de Clément** (décidé le 1er décembre ; s'il faut la connexion d'Apple pour
refaire les profils, Clément reprend la main), la recette, les fiches et la
soumission. Les mises en service sont faites depuis le 28 octobre, et
les textes légaux corrigés sont en ligne depuis la fusion, servis par
bento-pop.com le 27 octobre à 20:00 UTC.

---

## 10. Definition of Done

| # | Point | État |
|---|---|---|
| 1 | La liste de sortie rassemblée, dédoublonnée et sourcée | ✅ le 27 octobre |
| 2 | Les fiches des stores prêtes à recopier | ✅ le 27 octobre |
| 3 | Les notes de version, dans les limites des deux stores | ✅ le 27 octobre |
| 4 | La 2.0.0 dans `app.json` | ✅ le 27 octobre |
| 5 | Une répétition en release sans défaut, sur iOS et Android | ✅ le 27 octobre |
| 6 | Le 5b du 17 fait et recetté, la répétition refaite | ✅ le 5b le 28 octobre (PR #108) ; la répétition le 1er décembre, après la refonte (§8.2), puis sur l'ensemble des PR #127 à #131 (§8.3) |
| 7 | La build de production 2.0.0 sur TestFlight et le canal interne | ⬜ |
| 8 | La liste vide, sur un iPhone et un Android | ⬜ |
| 9 | Les fiches saisies dans les deux consoles | ⬜ |
| 10 | Les deux stores servent la 2.0.0 | ⬜ |
| 11 | `app_config` : la dernière version à 2.0.0 le jour même, le plancher relevé une fois les deux stores à jour | ⬜ |
| 12 | VoiceOver ne lit plus aucun mot anglais de React Native (D18) | ✅ le 27 octobre, relu au simulateur ; la voix à la recette (11-a) |
| 13 | L'âge minimum fixé (D23) | ✅ le 27 octobre, 15 ans |
| 14 | Les textes légaux justes, l'âge minimum compris (D14) | ✅ le 27 octobre, en ligne depuis la fusion, le soir même |
| 15 | La refonte visuelle faite et recettée, chantiers 30 à 34 (D25) | ✅ ajoutée le 28 octobre ; le 30 fait et recetté le 30 octobre, le 31 le 5 novembre, le 32 le 28 novembre, le 33 le 30 novembre, le 34 le 1er décembre, leurs parts versées au §4 |
| 16 | Les évolutions du 2 décembre faites et recettées, chantiers 36 à 40 (D26) | ⬜ ajoutées le 2 décembre, spécifiées et arbitrées le même jour |

---

## 11. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | La sortie s'appelle **2.0.0** | Rendue par Clément en QCM, l'option recommandée. La refonte se voit, et la 2.0.0 ne se confond pas avec la 1.3.0 du 16 septembre, construite avec les seuls 16 et 9. Supérieure à la 1.1 servie par l'App Store, vérifiée le 27 octobre ; `runtimeVersion` suit la version, donc les mises à jour à distance viseront la runtime 2.0.0 |
| **D2** | La sortie attend le lot 5b du 17 | Rendue par Clément en QCM, l'option recommandée. Sans la clé APNs et le compte FCM, Android dit « Ce téléphone ne peut pas recevoir de notifications pour l'instant », et iOS demande l'autorisation sans que rien n'arrive ; brancher Android ensuite demanderait une build et une revue de plus |
| **D3** | La mise en ligne se fait d'un coup | Rendue par Clément en QCM, plutôt que la publication échelonnée recommandée : sur l'App Store, la publication sans échelonnement ; sur Play, la production à 100 % |
| **D4** | La recette se fait sur la build de production elle-même, installée par TestFlight et le canal interne | C'est elle qui part en revue. `pnpm release` la pose sur les deux canaux de test, et rien n'est soumis avant que la liste soit vide ; une correction repart de la répétition (§3) |
| **D5** | La liste se coche sur la page « Mes tâches Bento Pop » | Clément la tient sur un autre appareil que celui qu'il teste ; la spécification garde la référence et les sources |
| **D6** | Une répétition en release, au simulateur et à l'émulateur, sur une pile locale, avant la build EAS | Elle trouve à moindre coût ce qui ne casse qu'en release, sans toucher la production ni dépenser une build EAS ; refaite après le 5b |
| **D7** | La classification d'âge : contenu des utilisateurs et « Social Media », oui ; messagerie, navigateur, publicité, non. **13+**, remontée à **16+** le 6 décembre pour suivre l'âge minimum de D23 (§6.1) | La question « Social Media » est obligatoire depuis septembre 2026, et « La table » en relève d'après la définition d'Apple. Les commentaires sont publics, sous un bento : ce n'est pas une messagerie, et la réponse ne change pas la note |
| **D8** | Le jeton de notification est déclaré comme identifiant d'appareil, lié au compte, sans pistage | Déclarer une donnée de trop ne coûte rien ; en omettre une expose à un rejet |
| **D9** | Le public cible sur Play : 13 ans et plus | Aligné sur Apple, et hors du programme Familles, dont l'app ne remplit pas les exigences |
| **D10** | `docs/STORE-COMPLIANCE.md` est marqué périmé et renvoie ici | Écrit en mai 2026, il dit encore qu'il n'y a ni blocage ni modération au back-office |
| **D11** | Les notes de version ne promettent que ce que la 2.0.0 montre dans ses premiers jours | Le bento de la semaine attend le plancher de version, relevé quelques jours après la mise en ligne |
| **D12** | Le plancher de version se relève seulement quand les deux stores servent la 2.0.0, puis la première édition se compose | D8 du 13, inchangée : un compte à deux bentos casse sa page publique dans les versions publiées |
| **D13** | Les fiches de confidentialité suivent l'inventaire du §6, tiré des migrations et du code | Ce que la base garde fait foi, pas ce que l'app affiche |
| **D14** | La politique de confidentialité de la landing est complétée avant la soumission de ce qu'elle tait encore (§6.6) | Les deux stores la comparent aux fiches. Fait le 27 octobre, avec la page de suppression, les mentions légales et deux phrases de l'app (§9.1) |
| **D15** | La recette en deux temps : avant la soumission, tout sauf ce qui demande une édition, un bento secondaire ou une mise à jour à distance en production ; ces points-là après le plancher, sur la 2.0.0 en ligne (passe G) | La production les interdit avant le plancher (D8 du 13, et le 16 pour un second bento) ; leurs écrans sont recettés au simulateur et à l'émulateur, et un défaut s'y corrigerait par une mise à jour à distance |
| **D16** | La recette écrit en production avec deux comptes, celui de Clément et un compte de recette, supprimé à la fin avec tout ce qu'il a écrit | Seule la production porte les vrais services, APNs, FCM et Resend ; un compte de recette borne ce que voient les autres, comme l'exception de `RECETTE-MOBILE.md` §1 |
| **D17** | L'haptique attendue est celle du code : un impact léger au toucher, « succès » à la case enregistrée, « erreur » sur un échec | Le 3 et le 11 divergeaient ; `src/lib/haptics.ts` fait foi |
| **D18** | VoiceOver ne doit lire aucun mot anglais : les rôles et états que React Native compose en anglais sont remplacés par des traits natifs et des valeurs françaises portées par l'app, sur iOS ; Android garde ceux de React Native | Constaté le 27 octobre sur la build de release, simulateur en français : React Native n'a aucune traduction utilisable sur iOS (§8). Corrigé le même jour par `src/lib/a11y-states.ts`, dix endroits, et gardé par `accessibilite.test.ts` (§9.1) |
| **D19** | 12-b et 12-c sont acceptés | 12-b est l'ellipse prévue par `tile-title.ts`, sous le plancher de taille, TalkBack lisant le titre entier ; 12-c, le comportement d'Android pour toute l'app, déjà décrit |
| **D20** | 13-a se constate sur un vrai SE seulement si une case Créateur masquée existe en production ; 13-c est remplacé par les comparaisons au pixel du simulateur | L'intitulé ne paraît que sur une case vide ; la build « d'avant » de 13-c n'existe sur aucun store |
| **D21** | Deux messageries suffisent : iMessage et WhatsApp | Les plus utilisées ; les spécifications en demandaient deux, trois ou six |
| **D22** | La mise à jour à distance (au lancement par le lot B, au démarrage suivant depuis le 1er décembre, 12 quater) s'éprouve après la mise en ligne, par une mise à jour sans changement visible, publiée avec `--environment production` | Aucune mise à jour ne doit viser la runtime 2.0.0 avant la sortie ; sans `--environment`, et sans les variables dans l'environnement de la machine, le code publié perdrait l'adresse de Supabase. Corrigé dans `DEPLOIEMENT-MOBILE.md` §6, qui l'omettait |
| **D23** | L'âge minimum de l'app est de **15 ans**, écrit dans les règles, la politique et les mentions légales, sans contrôle d'âge | Rendue par Clément en QCM le 27 octobre, l'option recommandée. Aucun texte n'en fixait ; Apple et Play classeront l'app 13+ (Apple remontée à 16+ le 6 décembre, §6.1) ; la politique fonde le pseudo et le bento sur le consentement, et la loi Informatique et Libertés fixe à 15 ans l'âge d'un consentement seul. Ce n'est pas un avis juridique |
| **D24** | La phrase d'autorisation Face ID est retirée de l'Info.plist | Posée en anglais par le plugin d'`expo-secure-store`, que l'app n'importe plus, sans aucun usage ; `faceIDPermission: false` la supprime, vérifié sur l'Info.plist régénéré |
| **D25** | La sortie attend aussi la refonte visuelle, chantiers 30 à 34 de la roadmap | Rendue par Clément en QCM le 28 octobre, l'option recommandée (D1 de la refonte) : les écrans refaits ne passent qu'une fois par la recette sur deux vrais téléphones, et les captures des stores se prennent dans l'app refaite, avec sa nouvelle icône. La répétition se refait après elle ; le thème sombre attend après la sortie (D3 de la refonte) |
| **D26** | La sortie attend aussi les chantiers 36 à 40 : articles du blog, podcasts écoutés dans l'app, sondage de la semaine, « Mêmes goûts », push sociaux | Demandé par Clément le 2 décembre 2026, « à intégrer directement à la V2 ». Le 37 ajoute un module natif, qui ne peut partir que dans une build ; la build de production part de `main` après eux, et embarque le 35, fusionné le même jour. La Play Console gagne la déclaration du service de premier plan de la lecture (D21 du 37), à l'étape 7 |
