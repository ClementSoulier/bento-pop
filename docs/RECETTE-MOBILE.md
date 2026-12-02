# Recette de l'app mobile sur simulateur

> Mode d'emploi pour faire tourner `apps/mobile` sur simulateur iOS et
> émulateur Android, avec de vraies données de production et sans rien y
> écrire, sauf l'exception arbitrée d'un compte de recette (§1). Écrit après
> la recette du chantier 2, où la moitié du temps est partie dans les pièges
> listés en §4 plutôt que dans la recette elle-même.

---

## 1. Le principe

L'app pointe sur un proxy local qui relaie les lectures vers Supabase et
bloque tout le reste. On obtient les vraies données, le vrai rendu, les vraies
images, sans compte anonyme créé ni écriture possible.

**Jamais une build pointée sur la production.** Sans session, l'app appelle
`signInAnonymously` dès son lancement : une build pointée sur la production y
crée un compte anonyme avant qu'on ait pu vérifier sa cible. D'où l'ordre :
compiler sans lancer, vérifier la cible compilée (§4, « L'URL Supabase est
compilée dans l'app »), fermer l'app partout, puis lancer Metro, installer et
lancer. `expo run:ios` et `expo run:android` lancent l'app sitôt compilée : ils
ne conviennent que si les variables visent le proxy sans doute possible.

```bash
# iOS, depuis apps/mobile/ios
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:8098 EXPO_PUBLIC_SUPABASE_ANON_KEY=recette \
  xcodebuild -workspace MonBentoPop.xcworkspace -scheme MonBentoPop \
  -configuration Debug -sdk iphonesimulator -destination 'id=<UDID>' build

# Android, depuis apps/mobile
export EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:8098 EXPO_PUBLIC_SUPABASE_ANON_KEY=recette
CI=1 npx expo prebuild --platform android --no-install
(cd android && ./gradlew :app:assembleDebug --console=plain)

# Metro, avec les mêmes variables
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:8098 EXPO_PUBLIC_SUPABASE_ANON_KEY=recette \
  npx expo start --dev-client --port 8081
```

Sont relayés : tous les `GET`, et les `POST` vers les fonctions RPC de la liste
blanche (`search_items`, `find_similar_items`, `popular_items`, et depuis le
chantier 7 `search_bentos` et `shared_items`, celles de « Trouver »), qui sont
`stable` en SQL donc en lecture. Tout le reste répond 405, et chaque refus
s'écrit au journal du proxy. Pour une recette qui a besoin d'une autre
fonction :

```bash
RPC_ALLOW=search_items,ma_fonction TARGET=… KEY=… node …/readonly-proxy.mjs
```

### Recetter un écran qui écrit, sans écrire

Sans session, `useSession().user` reste nul et **tous les gestionnaires
d'écriture sortent immédiatement** : le tap ne fait rien, et on ne voit ni
l'écriture optimiste, ni son retour arrière, ni le toast d'erreur.

`FAKE_AUTH=1` fait répondre à `/auth/*` une session synthétique au lieu d'un
503. L'app se croit connectée, et la première écriture se heurte au 405 du
proxy :

```bash
FAKE_AUTH=1 TARGET=… KEY=… node apps/mobile/scripts/readonly-proxy.mjs
```

On exerce ainsi tout le chemin d'écriture **sauf le succès**, sans créer le
moindre compte anonyme en production. Le chemin nominal, lui, demande une
vraie session : c'est la seule partie qui reste à recetter à la main.

```bash
# 1. le proxy, dans un terminal à part
set -a && . apps/landing/.env && set +a
TARGET="$NEXT_PUBLIC_MOBILE_SUPABASE_URL" KEY="$MOBILE_SUPABASE_ANON_KEY" \
  node apps/mobile/scripts/readonly-proxy.mjs

# 2. l'app
cd apps/mobile
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:8098 \
EXPO_PUBLIC_SUPABASE_ANON_KEY=recette \
  npx expo run:ios --device "iPhone 17"
```

Les identifiants viennent de `apps/landing/.env`, qui porte déjà la clé
anonyme du projet mobile pour la page publique.

### Recetter un parcours qui publie : l'exception, arbitrée à chaque fois

Publier son bento et arriver sur sa page, ou ouvrir sa propre page sans bento,
ne se recette qu'avec un vrai compte qui écrit. Au chantier 7, lot 4, c'est
fait **en production**, sur arbitrage explicite, par
`apps/mobile/scripts/recette-write-proxy.mjs`, qui prend la place du proxy de
lecture sur le port 8098 : les apps compilées gardent leur cible.

Ses garde-fous, éprouvés au `curl` avant tout lancement, sans rien créer : une
seule inscription, et 503 aux suivantes ; les écritures du seul compte de
recette, reconnu au jeton, et 405 à toute autre ; quatre routes
d'authentification ; un fichier coupe-circuit qui gèle tout ; un journal où
chaque écriture est marquée. Il retarde aussi à la demande la lecture de la
page, pour le réseau ralenti.

```bash
cd apps/mobile && set -a && . ./.env && set +a
TARGET="$EXPO_PUBLIC_SUPABASE_URL" KEY="$EXPO_PUBLIC_SUPABASE_ANON_KEY" \
READONLY_FLAG=/tmp/recette-coupe-circuit DELAY_FILE=/tmp/recette-retard \
  node scripts/recette-write-proxy.mjs
```

L'ordre, qui compte :

1. arrêter l'app sur **tous** les appareils, et ne garder qu'un appareil
   allumé avec elle : n'importe quelle app qui démarre sans session s'inscrit,
   et prendrait la place du compte de recette ;
2. retirer de cet appareil la session `sb-127-auth-token` d'une recette
   `FAKE_AUTH` (§4) ;
3. choisir un pseudo sans `a q z w m` si on le tape par `idb` (§4), et vérifier
   par une lecture qu'il est libre et hors des motifs bloqués ;
4. remplir les cases **par les suggestions** du catalogue, jamais par
   « Proposer », qui créerait un item ;
5. garder le bento publié le moins longtemps possible : il apparaît en tête du
   fil de tout le monde. 2 min 21 s au chantier 7 ;
6. supprimer le compte dans l'app, « Supprimer mon compte », poser le
   coupe-circuit, arrêter le proxy, puis relire avec la clé anonyme que profil,
   bento et cases ont disparu ;
7. supprimer enfin le compte d'authentification anonyme, que l'app laisse
   orphelin : profil **puis** authentification. Au tableau de bord Supabase,
   ou par l'API d'administration avec `MOBILE_SUPABASE_SERVICE_ROLE_KEY` de
   `apps/admin/.env`, jamais affichée : relire d'abord le compte
   (`GET /auth/v1/admin/users/<id>`, anonyme, créé à l'heure du journal du
   proxy, sans profil), le supprimer (`DELETE` sur la même adresse), puis
   vérifier le 404.

### Éprouver des droits d'écriture : le Supabase local, jamais la production

Une policy ou un privilège se prouve en tentant l'écriture interdite, ce qui
ne se fait pas en production. Le Supabase local, construit depuis les
migrations du dépôt, sert à ça : Docker Desktop lancé, puis

```bash
cd apps/mobile
supabase start -x studio,logflare,vector,imgproxy,edge-runtime,realtime,mailpit,supavisor
supabase db reset --local
npx tsx scripts/check-privileges.ts
npx tsx scripts/check-types.ts
docker exec -i supabase_db_bento-pop-mobile psql -U postgres -d postgres -q < scripts/check-editions.sql
docker exec -i supabase_db_bento-pop-mobile psql -U postgres -d postgres -q < scripts/check-push.sql
TARGET=http://127.0.0.1:54321 ANON_KEY=… SERVICE_KEY=… DB_CONTAINER=supabase_db_bento-pop-mobile \
  node scripts/check-guest-claims.mjs
cd ../admin && npx tsx scripts/check-catalogue-types.ts
```

`check-guest-claims.mjs` garde la réclamation d'un profil invité et le tampon
(chantier 35) : 85 contrôles au 1er décembre 2026, chacun éprouvé par un
défaut introduit exprès. Les clés viennent de `supabase status -o env` ; sans
`DB_CONTAINER`, le contrôle de la revalidation des pages web est sauté, et le
dit. Son pendant en production, `check-guest-claims.sql`, ne fait que lire.

Les trois scripts refusent toute cible qui n'est pas `127.0.0.1`.
`check-catalogue-types.ts` rejoue la couche de données du catalogue par type
du back-office et l'import des listes de départ (25 contrôles). L'interface, elle, passe par l'authentification
de production : elle ne se clique en local que sur accord explicite de
Clément, dans une copie jetable (worktree détaché, jamais commitée) où la
session admin est simulée, toute cible Supabase non locale refusée et le
serveur ouvert sur `127.0.0.1` seulement. Aucun compte n'est créé pour ça.
`check-privileges.ts` rejoue les attaques connues et tout le parcours
d'écriture de l'app, avec les fonctions de l'app quand elles prennent leur
client en paramètre : au 15 septembre 2026, 42 contrôles, dont 11 en échec
sans `20260915000000_close_privilege_gaps.sql`. C'est aussi la preuve qu'une
migration ne casse pas les versions publiées. `check-types.ts` vérifie le
modèle type et case du chantier 15 : 18 contrôles. Toute migration qui touche
aux droits ou au catalogue doit les laisser verts, et ajouter ses propres
contrôles.

Deux précautions. Toujours passer par `db reset` avant de mesurer : c'est ce
qui garantit une base qui reflète exactement les migrations du dépôt, sans
reste d'une session précédente. Et pour comparer avant et après une
migration, `supabase db reset --local --version <horodatage d'avant>`, puis
`supabase migration up --local` : la migration s'applique sur les mêmes
lignes, sans sortir de fichier du dossier.

### Prouver au pixel qu'une migration ne change pas l'écran : l'A/B local

Une fois la migration en production, aucune capture d'avant n'existe plus. Le
chantier 15, lot 3, a comparé l'avant et l'après sur le Supabase local, avec
**une seule compilation par plateforme**, pointée sur le proxy de lecture, et
le proxy tourné vers la base locale (`TARGET` et `KEY` tirés de
`supabase status -o env`, `FAKE_AUTH=1` pour le composer « 0 / 6 ») :

1. base remise juste avant la migration, jeu de données fixe inséré en SQL
   (profils `editorial`, horodatages et identifiants fixes pour des tris
   identiques) ;
2. barre d'état figée, app réinstallée à neuf, série de captures A ;
3. `migration up`, app réinstallée à neuf, **même série**, captures B ;
4. comparaison pixel à pixel de chaque paire, avec l'image des pixels changés.

Le bruit rencontré, à reconnaître avant de conclure : le curseur d'un champ
capturé à deux instants de son clignotement, le clavier Android, une icône de
la barre d'état Android malgré le mode démo, et des pixels à un écart de 1
sur 255. Tout le reste est un vrai changement.

```bash
# barre d'état figée, puis rendue
xcrun simctl status_bar <UDID> override --time 9:41 --batteryState charged --batteryLevel 100 \
  --wifiBars 3 --cellularBars 4
xcrun simctl status_bar <UDID> clear
adb shell settings put global sysui_demo_allowed 1
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941
adb shell am broadcast -a com.android.systemui.demo -e command exit
```

Les dates relatives du fil (« il y a 12 h ») changent à l'heure pile : prendre
A et B dans la même heure.

**L'image de partage se récupère sans l'envoyer nulle part.** Toucher
« Partager » l'écrit avant d'ouvrir la feuille de partage : sur iOS dans
`tmp/ReactNative/*.jpg` du conteneur de données de l'app
(`xcrun simctl get_app_container <UDID> com.bentopop.mobile data`), sur Android
dans `cache/ReactNative-snapshot-image*.jpg`, par
`adb exec-out run-as com.bentopop.mobile cat <chemin>`.

### Recetter à côté d'une autre session : ne rien partager

Le 17 septembre 2026, une session recettait le chantier 17 sur le simulateur,
l'émulateur, Metro 8081 et le Supabase local, pendant qu'une seconde
reproduisait un défaut d'affichage. Tout ce que touche une recette se double,
sans rien arrêter chez l'autre.

**Le Supabase local.** Celui du projet mobile écoute sur **54331** (API) et
**54332** (base), et non 54321 : le 54321 de la machine appartient à un autre
projet, « lokkal ». Une seconde pile se monte depuis une copie du dossier
`supabase`, sous un autre `project_id` et d'autres ports. Sans
`.temp/postgres-version`, la CLI y prend une image Postgres qui plante sur tout
appel d'une fonction sans droit :

```bash
W=<dossier de travail>
cp -R apps/mobile/supabase "$W/supabase" && rm -rf "$W/supabase/.temp" && mkdir "$W/supabase/.temp"
printf '17.6.1.167' > "$W/supabase/.temp/postgres-version"
sed -i '' -e 's/^project_id = .*/project_id = "bento-pop-recette2"/' \
  -e 's/^port = 54331/port = 54341/' -e 's/^port = 54332/port = 54342/' \
  -e 's/^shadow_port = 54330/shadow_port = 54340/' -e 's/^port = 54333/port = 54343/' \
  "$W/supabase/config.toml"
supabase start --workdir "$W" -x studio,logflare,vector,imgproxy,edge-runtime,realtime,mailpit,supavisor
docker exec -i supabase_db_bento-pop-recette2 psql -U postgres -c 'create schema recette_marker'
```

Le conteneur de l'autre session, `supabase_db_bento-pop-mobile`, répond aux
mêmes commandes : tout script de données refuse une base qui ne porte pas le
schéma marqueur, et ce refus s'éprouve une fois, dans une transaction qui retire
le marqueur puis s'annule.

**Les builds**, pointées sur `http://127.0.0.1:54341` et contrôlées comme plus
bas, compilent dans leur propre `-derivedDataPath` : le
`find … DerivedData/MonBentoPop-* | head -1` de l'autre session installerait
sinon la leur.

**Les simulateurs iOS, dans un jeu d'appareils à part.** Créés et démarrés par
`xcrun simctl --set <dossier>`, ils n'apparaissent ni dans `simctl list`, ni
dans Simulator.app, ni derrière un `booted` de l'autre session. `idb` s'y branche
par un compagnon dédié :

```bash
xcrun simctl --set <dossier> create "Recette 17 Pro" com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro <runtime>
idb_companion --udid <UDID> --device-set-path <dossier> --grpc-port 10882 &
idb connect localhost 10882
```

**Metro sur un autre port.** L'app de développement iOS charge
`localhost:8081` : React Native est précompilé, `RCT_METRO_PORT` ne se change
pas à la compilation. Sans rien de plus, elle exécute le code servi par le Metro
de l'autre session. Le port se passe au lancement, et s'écrit aussi dans les
préférences de l'app, pour un lancement sans argument :

```bash
xcrun simctl --set <dossier> launch <UDID> com.bentopop.mobile -RCT_jsLocation 127.0.0.1:8082
D=$(xcrun simctl --set <dossier> get_app_container <UDID> com.bentopop.mobile data)
/usr/libexec/PlistBuddy -c "Add :RCT_jsLocation string 127.0.0.1:8082" "$D/Library/Preferences/com.bentopop.mobile.plist"
```

Le journal de Metro doit afficher « iOS Bundled » au lancement : c'est la preuve
que l'app lit le bon.

**Android : un AVD dédié, et jamais deux émulateurs à la fois.** `adb shell`
sans numéro de série échoue dès que deux appareils sont branchés : démarrer un
second émulateur casse les commandes de l'autre session. Attendre que le sien
soit arrêté, lancer l'AVD dédié sur un port à part, puis toujours
`adb -s emulator-5580`. Un AVD se crée sans `avdmanager`, en recopiant le
`config.ini` d'un AVD existant sous un autre `AvdId`.

```bash
emulator -avd Recette_Pixel_8 -no-window -no-snapshot -port 5580 &
adb -s emulator-5580 reverse tcp:8082 tcp:8082
adb -s emulator-5580 reverse tcp:54341 tcp:54341
```

**L'app Android d'un émulateur vise l'hôte en `10.0.2.2:8081`**, sans passer
par `adb reverse` : « Unable to load script » si ce Metro n'existe pas, le code
de l'autre session s'il existe. L'adresse du bundler s'écrit dans les
préférences de l'app, app arrêtée :

```bash
printf '%s' "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"debug_http_host\">localhost:8082</string></map>" > /tmp/rn.xml
adb -s emulator-5580 push /tmp/rn.xml /data/local/tmp/rn.xml
adb -s emulator-5580 shell "run-as com.bentopop.mobile mkdir -p shared_prefs && run-as com.bentopop.mobile cp /data/local/tmp/rn.xml shared_prefs/com.bentopop.mobile_preferences.xml"
```

Enfin, un réglage posé juste avant `adb emu kill` peut ne pas survivre : la
taille de police était restée à 2,0 au démarrage suivant. Relire le réglage
après chaque démarrage.

### Recetter le captcha (Turnstile)

Depuis la 2.0, la connexion anonyme et l'envoi d'un code portent un jeton
Turnstile (`src/lib/captcha.ts`, `DEPLOIEMENT-MOBILE.md` §2.3). Il se recette
contre une pile locale **à part**, montée comme plus haut, jamais celle du
dépôt : les scripts `check-*` y créent des comptes sans jeton. Dans le
`config.toml` de la copie :

```toml
[auth.captcha]
enabled = true
provider = "turnstile"
secret = "env(CAPTCHA_SECRET)"
```

`CAPTCHA_SECRET` est une des clés **de test** publiées par Cloudflare,
choisie au démarrage de la pile : `1x0000000000000000000000000000000AA`
accepte tout jeton de test, `2x0000000000000000000000000000000AA` les refuse
tous. Côté app, une build de release par `scripts/release-locale.sh`, avec une
clé de site de test : `1x00000000000000000000BB` (invisible, passe),
`2x00000000000000000000BB` (invisible, échoue), `3x00000000000000000000FF`
(case à toucher, pour la feuille).

```bash
EXPO_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000BB scripts/release-locale.sh ios <dossier de la pile>
```

Ce que la recette du 1er décembre 2026 a vérifié, aux deux plateformes : le
compte anonyme créé au lancement et le code envoyé, avec un jeton que GoTrue
exige (`POST /signup` et `POST /otp` en 200 dans `docker logs
supabase_auth_<projet>`) ; jeton refusé, l'accueil quand même, puis « La
vérification anti-robot n'a pas abouti. Réessaie. » sous l'adresse et en toast
au pseudo ; la feuille et sa case avec la clé `3x…FF`, fermée sans message.
Avec la vraie clé de site, le widget accepte l'origine `bento-pop.com` de la
page embarquée et rend un vrai jeton, que Cloudflare refuse alors à la clé
secrète de test (« invalid-input-secret ») : c'est la preuve attendue, la
vraie clé secrète n'étant posée que dans Supabase. Simulateur et émulateur
demandent toujours la case avec la vraie clé : au lancement, l'app s'ouvre
sans compte et le crée au pseudo, par la feuille. Sur un vrai téléphone, la
case devrait rester rare ; à regarder à la recette de sortie.

Pièges :

- **GoTrue 2.188.1 répond deux choses** : sans jeton, une 500
  `unexpected_failure`, « captcha verification process failed » ; jeton
  refusé, une 400 `captcha_failed`. L'app reconnaît les deux.
- **Gradle ne voit pas une autre clé de site** : effacer
  `android/app/build/generated/assets` avant de reconstruire, puis lire
  `assets/app.config` de l'APK pour savoir laquelle il porte.
- **Un émulateur chargé dépasse les 6 secondes du lancement** : l'app s'ouvre
  alors sans compte, comme hors ligne, et le crée au pseudo. C'est le repli
  voulu, pas un défaut.

---

## 2. iOS

```bash
xcrun simctl list devices available | grep iPhone     # choisir un appareil
npx expo run:ios --device "iPhone 17"
xcrun simctl io <UDID> screenshot --type=png /tmp/s.png
```

`idb` est installé et permet les gestes, ce que `simctl` ne fait pas :

```bash
idb ui tap   --udid <UDID> <x> <y>                    # en points, pas en pixels
idb ui swipe --udid <UDID> --duration 0.25 200 700 200 180
```

**Liens profonds.** Le groupe de routes n'apparaît pas dans l'URL :
`bentopop:///table`, pas `bentopop:///(tabs)/table`. iOS ouvre une boîte de
confirmation « Ouvrir dans Mon Bento Pop ? » qu'il faut taper une fois. Sur un
iPhone 17, le bouton est autour de (274, 474).

---

## 3. Android

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$PATH"

$ANDROID_HOME/emulator/emulator -list-avds
$ANDROID_HOME/emulator/emulator -avd Pixel_8 -no-snapshot-load &
adb wait-for-device
adb reverse tcp:8098 tcp:8098      # sans ça l'émulateur ne voit pas le proxy
npx expo run:android --device Pixel_8
```

`--device` attend le **nom de l'AVD**, pas le numéro de série adb :
`Pixel_8` et non `emulator-5554`.

Gestes et captures :

```bash
adb shell input swipe 540 1900 540 400 150            # en pixels
adb shell input tap <x> <y>
adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png /tmp/s.png
adb shell "am start -a android.intent.action.VIEW -d 'bentopop:///table' com.bentopop.mobile"
```

**Mesurer la fluidité**, ce que le simulateur iOS ne permet pas :

```bash
adb shell dumpsys gfxinfo com.bentopop.mobile reset
# ... défiler ...
adb shell dumpsys gfxinfo com.bentopop.mobile | grep -A 8 "Total frames"
```

Toujours prendre un témoin sur le même appareil, par exemple l'application
Réglages, sinon le chiffre ne veut rien dire : un émulateur saccade de base.

---

## 4. Les pièges, tous rencontrés pour de vrai

### Metro sert un bundle périmé, et `watchman` n'est pas installé

Le rechargement à chaud rate des fichiers. On peut passer une heure à
« corriger » du code qui n'a jamais tourné.

**Toujours vérifier ce que Metro sert réellement** avant de conclure quoi que
ce soit sur un rendu :

```bash
curl -s "http://localhost:8081/apps/mobile/index.bundle?platform=ios&dev=true" -o /tmp/b.js
node -e "const b=require('fs').readFileSync('/tmp/b.js','utf8');
         console.log(b.match(/H_PADDING\s*=\s*(\d+)/)?.[1]);"
```

Et en cas de doute, `npx expo start --clear`, ou un build `--configuration
Release` (iOS) qui embarque le bundle et ne dépend plus de Metro.

**Les écrans chargés à la demande restent périmés, même quand le bundle
entier est juste.** Recette du chantier 23 : `curl …index.bundle?…&lazy=false`
rendait le dernier code, et l'app, relancée à froid, montrait encore l'ancien
écran de `app/follows/[userId].tsx`, qu'expo-router charge à part. Deux
corrections ne tournaient pas. Seul un Metro relancé par `--clear` a servi le
bon : le relancer ainsi après chaque lot de modifications, avant toute
recette à froid. La preuve qu'un écran est à jour se lit dans l'écran
lui-même, un libellé qui vient de changer, pas dans le bundle.

### `console.log` n'arrive plus dans le journal de Metro

Depuis React Native 0.76, les journaux de l'app vont aux outils de
développement, et ni le terminal de Metro ni `log show` du simulateur ne les
montrent. Pour lire une mesure pendant une recette, la poser le temps du
diagnostic dans un `accessibilityLabel`, que `idb ui describe-all` rend, puis
la retirer : au chantier 23, `room=245.7 size=17.00` a dit en une capture ce
que trois `console.log` n'avaient pas montré.

### Changer le port de Metro d'une app déjà lancée : `defaults write`, pas le fichier

Réécrire `RCT_jsLocation` dans le fichier
`Library/Preferences/com.bentopop.mobile.plist` d'une app qui a déjà tourné ne
change rien : `cfprefsd` garde l'ancienne valeur, et l'app relancée charge le
Metro d'avant, sans un mot. Au chantier 23, le premier A/B a ainsi comparé le
code du 23 à lui-même, « identique au pixel ». Passer par le démon, et par un
argument de lancement, qui l'emporte pour ce lancement :

```bash
xcrun simctl --set <dossier> spawn <UDID> defaults write com.bentopop.mobile RCT_jsLocation -string 127.0.0.1:8093
xcrun simctl --set <dossier> launch <UDID> com.bentopop.mobile -RCT_jsLocation 127.0.0.1:8093
```

**Prouver ensuite quel code tourne**, sur un écran que les deux versions
rendent différemment (le filtre de « La table », une ligne de date), et par
le nombre de modules de « iOS Bundled » dans le journal du bon Metro : 2 280
pour le code d'avant le 23, 2 286 pour le 23.

### Mesurer les captures, ne pas les regarder

Une marge, un écart, une largeur : ça se mesure au pixel, ça ne s'estime pas à
l'œil sur une image réduite. Le profil d'une ligne horizontale suffit :

```js
const nom = ([r,g,b]) =>
  (r>215 && g>150 && g<215 && b<90) ? 'FOND'
  : (r>240 && g>230 && b>200)       ? 'creme'
  : (r<40 && g<40 && b<40)          ? 'ink' : 'autre';
```

Corollaire : **regarder aussi le reste de l'image**. Un bandeau d'erreur en bas
d'une capture passe inaperçu quand on ne cherche qu'une marge à gauche.

### Le bandeau blanc à pastille rouge en bas d'écran

C'est LogBox, l'overlay d'erreur du mode développement. `AppContainer.js`
choisit entre `AppContainer-dev` et `AppContainer-prod` selon `__DEV__` : il
n'existe pas en production. Pour lire le message, taper dessus. Pour vérifier
qu'il s'agit bien de lui, poser un `console.error` volontaire et comparer.

### Couper tout le réseau bloquait l'app sur le splash

**Corrigé le 13 septembre 2026.** Le garde-fou de 12 s du root layout ne
remettait que `initialized`, pas `appStatusLoading` : si `app_config`
n'aboutissait jamais, l'écran jaune ne partait pas. Il libère désormais les
trois verrous, y compris la phase de mise à jour à distance ajoutée en même
temps. La note reste ici parce que le mode de défaillance, lui, reste le bon
premier soupçon devant un splash qui ne part pas.

Pour atteindre l'état d'erreur d'un écran, faire échouer **une seule** route :

```bash
FAIL=/rest/v1/bentos TARGET=... KEY=... node apps/mobile/scripts/readonly-proxy.mjs
# ou, pour un écran qui tape une RPC :
FAIL=/rest/v1/rpc/popular_items TARGET=... KEY=... node apps/mobile/scripts/readonly-proxy.mjs
```

Avec `FAIL`, qui répond 500, compter environ trois secondes de squelette avant
l'erreur : React Query retente deux fois, et `postgrest-js` ne réessaie pas un
500. **Ce chiffre ne vaut que pour `FAIL`.** Une vraie panne réseau, un 503 ou
un 520 déclenchent en plus, sous chaque tentative, trois réessais cachés de
`postgrest-js` après 1, 2 puis 4 s : environ 24 s calculées avant l'erreur d'un
écran resté à la politique globale, et 10 à 12 s mesurées sur la page bento
publique, qui les coupe (chantier 7).

### « Search failed: undefined », ou une RPC qui ne répond pas en recette

PostgREST expose les fonctions SQL en `POST`, pas en `GET`. Une fonction absente
de `RPC_ALLOW` répond donc 405 et l'écran affiche une erreur réseau, alors que
la base va très bien. Le journal du proxy le dit : chaque ligne porte désormais
la méthode et le poids de la réponse, et chaque refus sa propre ligne.

```
200 POST /rest/v1/rpc/search_items 245o
405 POST /rest/v1/rpc/ma_fonction refusé
```

Jusqu'au chantier 7, les refus ne s'écrivaient pas : la recherche de
« Trouver », par `search_bentos`, restait vide en recette sans aucune trace au
journal. Ses deux fonctions sont désormais dans la liste par défaut.

C'est aussi le moyen de **mesurer l'egress d'un parcours** : additionner la
colonne de droite sur la durée de la recette.

### Un bandeau LogBox après un échec d'écriture, c'est voulu

`search-modal.tsx` journalise les échecs d'écriture avec `console.warn`, ce
qui déclenche l'encadré jaune de LogBox en développement. C'est le bon signal
pour un développeur, mais il ressemble au bandeau blanc à pastille décrit plus
bas : avant de partir en chasse, vérifier si une écriture vient d'échouer,
notamment derrière le proxy où elles échouent toutes.

### L'URL Supabase est **compilée dans l'app**, pas servie par Metro

C'est le piège le plus coûteux rencontré jusqu'ici, et il ne se voit nulle
part dans le code de l'écran.

`app.config.ts` recopie `process.env.EXPO_PUBLIC_SUPABASE_URL` dans
`extra.SUPABASE_URL`, et `src/supabase/client.ts` lit
`Constants.expoConfig?.extra?.[key]` **avant** `process.env[key]`. Or
`app.config.ts` est évalué par `expo run:ios` au moment de la **compilation**,
et son résultat est figé dans `MonBentoPop.app/EXConstants.bundle/app.config`.

Conséquences, toutes vérifiées :

- relancer Metro avec d'autres variables ne change **rien** à la cible de
  l'app ;
- le bundle servi par Metro contient bien la nouvelle URL, mais seulement
  dans le shim `process.env`, qui n'est jamais atteint puisque `extra` gagne.
  **Vérifier le bundle ne prouve donc rien** ;
- changer de cible impose une **reconstruction**.

Le seul contrôle qui fait foi :

```bash
APP=$(find ~/Library/Developer/Xcode/DerivedData/MonBentoPop-* -name "*.app" -type d | grep simulator | head -1)
strings "$APP/EXConstants.bundle/app.config" | grep -o "127.0.0.1:8098\|ggjgktbcqumfxrixcdyx"
```

Le même contrôle sur l'app **installée**, qui peut venir d'une autre
compilation, et sur Android, où la configuration est dans l'APK :

```bash
D=$(xcrun simctl get_app_container <UDID> com.bentopop.mobile app)
strings "$D/EXConstants.bundle/app.config" | grep -o "127.0.0.1:8098\|ggjgktbcqumfxrixcdyx"

unzip -p apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk assets/app.config \
  | grep -o "127.0.0.1:8098\|ggjgktbcqumfxrixcdyx"
adb pull "$(adb shell pm path com.bentopop.mobile | head -1 | tr -d '\r' | sed 's/^package://')" /tmp/installe.apk
unzip -p /tmp/installe.apk assets/app.config | grep -o "127.0.0.1:8098\|ggjgktbcqumfxrixcdyx"
```

Second contrôle, côté données cette fois : la clé de session dans
AsyncStorage porte la référence du projet.

```bash
D=$(xcrun simctl get_app_container <UDID> com.bentopop.mobile data)
cat "$D/Library/Application Support/com.bentopop.mobile/RCTAsyncLocalStorage_V1/manifest.json"
# sb-<ref>-auth-token  → la référence dit sur quel projet l'app est branchée
```

Vécu : une session de recette entière passée à croire que l'app tapait le
proxy alors qu'elle écrivait en production, en s'appuyant sur le contrôle du
bundle, qui est insuffisant.

### Ne jamais réinstaller un `.app` traînant dans le dépôt

Variante du piège précédent, et elle contourne même le contrôle de
`EXConstants.bundle/app.config`.

Le 16 septembre 2026, `apps/mobile/MonBentoPop.app` a été réinstallé sur le
simulateur pour repartir d'un état propre. Ce fichier n'était pas un dev
client : une build EAS de canal `preview`, version 0.0.1, datée du 12 mai 2026.
Son `Expo.plist` porte `EXUpdatesEnabled = true` et
`EXUpdatesCheckOnLaunch = ALWAYS`, donc **elle charge une mise à jour OTA et
ignore Metro en silence**. Aucun message, aucun bandeau : l'app démarre, elle
est simplement branchée sur la production.

Coût : trois `signInAnonymously` sur le projet de production, donc jusqu'à trois
lignes `auth.users` à nettoyer, et une mesure d'onboarding faite sur une build
de mai prise pour le code courant.

Les trois contrôles, dans cet ordre :

```bash
# 1. Ce .app est-il un dev client, ou une build à canal de mise à jour ?
plutil -p <chemin>.app/Expo.plist 2>/dev/null
#    EXUpdatesEnabled = true  →  elle ignorera Metro. Ne pas l'installer.

# 2. Après lancement, sur quoi l'app est-elle réellement branchée ?
D=$(xcrun simctl get_app_container <UDID> com.bentopop.mobile data)
python3 -c "import json;print(list(json.load(open('$D/Library/Application Support/com.bentopop.mobile/RCTAsyncLocalStorage_V1/manifest.json')).keys()))"
#    ['sb-127-auth-token']            → le proxy, tout va bien
#    ['sb-ggjgktbcqumfxrixcdyx-...']  → LA PRODUCTION, arrêter l'app

# 3. Une mise à jour OTA a-t-elle été téléchargée ?
ls "$D/Library/Application Support/.expo-internal" | head
```

La bonne façon de repartir d'un état propre : **reconstruire**, avec
`EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:8098 npx expo run:ios`, qui installe
un dev client et l'ouvre avec l'URL `expo-development-client/?url=…`. Les `.app`
du dépôt ne sont pas des outils de recette.

### `idb ui tap` prend deux arguments, pas une chaîne

Coûteux parce qu'invisible. Une cible calculée puis passée telle quelle :

```bash
F=$(… python3 …)        # "74 287"
idb ui tap --udid "$SIM" $F 2>/dev/null
```

échoue avec `argument x: invalid int value: '74 287'`, et le `2>/dev/null`
avale le message. À l'écran, rien ne bouge : on croit que l'app ignore le tap,
on cherche un défaut dans le code, on relance, on rebâtit. Vécu le 16 septembre
2026, cinq cycles perdus sur la recette du chantier 9.

```bash
read -r X Y <<< "$(… python3 … print(int(cx), int(cy)) …)"
idb ui tap --udid "$SIM" "$X" "$Y"      # et SANS 2>/dev/null
```

**Règle : jamais de `2>/dev/null` sur `idb`.** Ses erreurs d'usage sont le seul
signal qu'un tap n'est pas parti.

### Un toucher par libellé atteint aussi les lignes sous le pli, et les manque

`idb ui describe-all` rend aussi les lignes d'une liste qui sont sous le pli,
avec un cadre hors de l'écran : toucher le centre de ce cadre ne touche rien,
ou la barre d'onglets. À la recette du 24, trois lignes de la zone de
notifications « ne menaient nulle part » : elles étaient sous la barre. Faire
défiler d'abord, `idb ui swipe --udid <UDID> 200 640 200 200 --duration 0.4`,
puis toucher. Et une fenêtre modale, comme les commentaires, se ferme par
« Fermer », pas par « Retour » : un script qui ne cherche que « Retour » y
reste.

### Un bandeau LogBox couvre le bas de l'écran, boutons compris

Déjà noté pour la barre d'onglets ; il vaut pour **tout** ce qui touche le bas.
Sur iPhone 17 Pro, le bandeau occupe `y=800..822` en points, soit la moitié
basse d'un `StampButton` posé à `y=770`. Les taps y atterrissent et la page ne
réagit pas.

```bash
idb ui describe-all --udid "$SIM" | grep -i "Open debugger"
#   !, Open debugger to view warnings.   y=800
idb ui tap --udid "$SIM" 388 811        # la croix, pour le fermer
```

Le fermer avant toute série de taps, ou viser la moitié **haute** du bouton.

### Le proxy de recette n'autorise qu'une inscription

`recette-write-proxy.mjs` refuse la deuxième par construction, et c'est voulu.
Mais après une désinstallation de l'app, le lancement suivant redemande une
inscription : le proxy répond `503 inscription déjà faite, refusée`, l'app
démarre sans session, et **tout ce qui exige `userId` retourne en silence**.
Symptôme : des taps sans effet, aucune erreur.

```bash
grep -i "inscription" "$SC/wproxy.log" | tail -2
```

Le relancer remet son compteur à zéro. Lui rappeler l'existence du coupe-circuit
`READONLY_FLAG`, obligatoire au démarrage avec `TARGET`, `KEY` et `DELAY_FILE`.

### Une colonne `not null` sans défaut, contre les droits de colonne

Piège de schéma, pas d'écran, et le plus cher du chantier 16.

Le client n'a le droit d'écrire qu'une colonne de `bentos` :
`grant insert (user_id) to authenticated`. Ajouter une colonne `not null`
**sans valeur par défaut** rend donc toute insertion client impossible :

```
ERROR: null value in column "slug" violates not-null constraint
```

Aucun test applicatif ne peut le voir : ils bouchonnent PostgREST, donc aucune
contrainte de base ne s'y exerce. Le seul contrôle qui l'attrape rejoue
l'insertion réelle avec une session simulée, cf. `scripts/check-bentos-multi.sql`
cas 6a :

```sql
begin;
select set_config('request.jwt.claims',
  json_build_object('sub','<uuid d''un users sans bento>','role','authenticated')::text, true);
set local role authenticated;
insert into public.bentos (user_id) values ('<le même uuid>');
rollback;
```

**Règle : toute migration qui ajoute une colonne `not null` à une table écrite
par le client se teste avec cette insertion-là**, avant d'être appliquée.

### Deux requêtes dans un même `psql -c` : une seule transaction

`psql -c "insert …; select …"` envoie les deux requêtes d'un coup, que Postgres
exécute dans une même transaction implicite : si la seconde échoue, la
première est annulée, sans autre message que l'erreur de la seconde. À la
recette du 24, un like posé ainsi a disparu, la seconde requête visant une
colonne qui n'existait pas. Une requête par `-c`, ou `returning` pour voir ce
qui a été écrit.

### Metro dit les cycles d'imports, et personne ne lit Metro

```
WARN  Require cycle: src/state/draft-mirror.ts -> src/state/session.ts -> src/state/draft-mirror.ts
Require cycles are allowed, but can result in uninitialized values.
```

Ni le typecheck ni les tests ne le voient : le cycle se résout à l'exécution,
et il ne casse que selon l'ordre d'évaluation des modules. Trouvé le 16
septembre en cherchant autre chose dans le journal.

```bash
grep -iE "require cycle|error" "$SC/metro.log" | tail
```

À passer après chaque lot qui déplace des modules d'état.

### `expo run:ios` ne relance pas Metro

`pkill -f "expo start"` ne suffit pas, le processus s'appelle
`expo/bin/cli run:ios` et garde le port 8081. Une nouvelle `expo run:ios`
affiche alors « Skipping dev server » et se raccroche à l'instance existante.

```bash
lsof -ti :8081 | xargs -I{} ps -o command= -p {}
pkill -f "expo/bin/cli"
```

### `idb ui text` tape sur le clavier matériel, avec la mauvaise disposition

Les lettres passent, mais les chiffres et la ponctuation sortent faux :
`recette_ux03` est devenu `recette)uxà »`. Et les caractères parasites se
retrouvent **après** le curseur, donc les retours arrière ne les effacent pas.

Pour saisir un texte fiable : n'utiliser que des lettres hors `a q z w m`, ou
passer par l'interface (les puces de suggestion du champ pseudo remplissent le
champ sans clavier). Et dans tous les cas, **relire la capture** avant de
valider : l'écran affichait bien « Invalide ».

Pour n'importe quel texte, « Squeezie » compris : le poser dans le
presse-papiers du simulateur, puis coller par l'interface. Un appui long sur
le champ fait paraître « Paste », qu'on touche. Sur Android,
`adb shell input text` tape juste, lettres comprises.

```bash
printf "Squeezie" | xcrun simctl pbcopy <UDID>
idb ui tap --udid <UDID> --duration 1.2 <x du champ> <y du champ>
# puis toucher « Paste », trouvé par idb ui describe-all
```

### `idb ui text` fait disparaître le clavier logiciel

`idb ui text` tape via le **clavier matériel**, ce qui le « connecte » pour le
reste de la session de démarrage du simulateur : le clavier logiciel ne
remonte plus, même sur un écran qui a bien un `autoFocus`. On croit alors à une
régression de l'app.

Symptôme : le curseur clignote dans le champ mais aucun clavier n'est affiché.
Remède : `xcrun simctl shutdown <UDID>` puis `boot`, et prendre la capture du
clavier **avant** toute frappe via `idb`. Pour saisir du texte sans perdre le
clavier logiciel, taper les touches une par une avec `idb ui tap` sur les
coordonnées du clavier.

Le redémarrage ne suffit pas toujours : au lot 5 du chantier 30, un iPhone SE
démarré le matin, sans aucune frappe, n'affichait toujours pas son clavier.
Remède sûr : débrancher le clavier matériel comme le fait le menu de
Simulator.app, que ce soit pour un appareil du jeu par défaut ou d'un jeu à
part, puis le rebrancher après la capture.

```bash
cd apps/mobile
xcrun swift scripts/clavier-simulateur.swift <UDID> 0 [jeu d'appareils]
# toucher le champ par idb ui tap, sans rien taper ; capturer
xcrun swift scripts/clavier-simulateur.swift <UDID> 1 [jeu d'appareils]
```

### Installer une build déjà compilée sur un second simulateur

Inutile de recompiler pour comparer deux tailles d'écran. Le `.app` vit dans
DerivedData :

```bash
APP=$(find ~/Library/Developer/Xcode/DerivedData/MonBentoPop-* -name "*.app" -type d | grep simulator | head -1)
xcrun simctl boot "iPhone SE (3rd generation)"
xcrun simctl install <UDID> "$APP" && xcrun simctl launch <UDID> com.bentopop.mobile
```

Vérifier ensuite dans le journal du proxy que le second appareil passe bien par
lui, et pas directement en production.

### Brancher une build déjà compilée sur une pile Supabase à part

Une build de développement compilée pour le Supabase local, `127.0.0.1:54331`,
sert aussi une recette sur une seconde pile, sans recompiler, tant que le lot
ne touche à aucun module natif. Les piles locales partagent la clé anonyme de
démonstration : le comparer avant, sans l'afficher.

- **Android** : `adb -s emulator-5580 reverse tcp:54331 tcp:<port de la pile>`.
  L'app croit parler au port compilé.
- **iOS**, où le simulateur partage le réseau de l'hôte : copier le `.app`
  installé, remplacer le port dans `EXConstants.bundle/app.config` par un
  port de même longueur, resigner, installer dans son propre jeu d'appareils.

```bash
perl -pi -e 's#127\.0\.0\.1:54331#127.0.0.1:54361#g' MonBentoPop.app/EXConstants.bundle/app.config
codesign -d --entitlements - --xml MonBentoPop.app > droits.plist
codesign --force --sign - --entitlements droits.plist --timestamp=none MonBentoPop.app
```

Fait le 24 octobre 2026, à côté d'une session qui tenait 8082 et sa propre
pile : la copie des données de la pile partagée, `pg_dump --data-only
--inserts --on-conflict-do-nothing` en lecture, rechargée sous
`session_replication_role = replica`, donne un vrai fil sans rien écrire
chez l'autre.

### `INSTALL_FAILED_VERSION_DOWNGRADE` sur Android

Une build plus récente occupe déjà l'émulateur. `adb uninstall
com.bentopop.mobile` avant d'installer, en sachant que les données locales de
cette build partent avec.

### Un module natif impose un rebuild

`expo-image`, `expo-haptics` et consorts ne se chargent pas par rechargement à
chaud. Le projet est en génération native continue : ni `ios/` ni `android/`
n'est versionné, `expo run:*` les régénère. Les deux dossiers sont ignorés par
git (`apps/mobile/.gitignore`) : les garder d'une recette à l'autre évite une
compilation native, les supprimer force une génération propre.

### Une session périmée et `/auth` en 503 figent tout le client principal

Rencontré au chantier 7, puis mesuré. Une recette avec `FAKE_AUTH=1` laisse
dans l'app une session factice d'une heure. Relancée plus tard sans
`FAKE_AUTH`, l'app trouve cette session périmée et veut la renouveler ; le
proxy répond 503, `auth-js` réessaie en tenant sa file d'attente, et **toutes
les requêtes du client principal attendent**, lectures comprises.

Mesuré sur l'émulateur : des boucles de 8 tentatives sur 25,5 s, enchaînées
sans pause. Au lancement, la lecture de session attend le délai de 8 s de
`session.init`, l'inscription anonyme qui suit est refusée, et l'app s'ouvre
sans session sur l'accueil. Chaque lecture du client principal attend ensuite
la boucle en cours, alors que le proxy relaie normalement ce qu'il reçoit.
LogBox affiche une « Console Error » sans message, levée par
`_recoverAndRefresh` dans `GoTrueClient.js`.

La page bento publique n'y est plus sensible, elle lit par un client sans
session (`UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md` §6.4). Pour le reste, relancer
le proxy avec `FAKE_AUTH=1`, qui répond au renouvellement, ou retirer la
session factice, app arrêtée. Vérifier d'abord que la clé porte le compte
factice `00000000-0000-4000-8000-0000000000fa` : une clé `sb-<ref>-auth-token`
d'un autre projet est une vraie session.

```bash
# iOS : la clé sb-127-auth-token du manifest.json d'AsyncStorage
xcrun simctl terminate <UDID> com.bentopop.mobile
D=$(xcrun simctl get_app_container <UDID> com.bentopop.mobile data)
M="$D/Library/Application Support/com.bentopop.mobile/RCTAsyncLocalStorage_V1/manifest.json"
python3 -c "import json; print(json.load(open('$M')).get('sb-127-auth-token'))"
python3 -c "import json; m = json.load(open('$M')); m.pop('sb-127-auth-token'); json.dump(m, open('$M', 'w'))"

# Android : la ligne du même nom dans la base RKStorage
adb shell am force-stop com.bentopop.mobile
adb exec-out run-as com.bentopop.mobile cat databases/RKStorage > /tmp/RKStorage
sqlite3 /tmp/RKStorage "select value from catalystLocalStorage where key = 'sb-127-auth-token'"
sqlite3 /tmp/RKStorage "delete from catalystLocalStorage where key = 'sb-127-auth-token'"
adb push /tmp/RKStorage /data/local/tmp/RKStorage.bentopop
adb shell chmod 644 /data/local/tmp/RKStorage.bentopop
adb shell run-as com.bentopop.mobile cp /data/local/tmp/RKStorage.bentopop databases/RKStorage
adb shell rm /data/local/tmp/RKStorage.bentopop
```

Pour reproduire la panne exprès, le chantier 7 a servi une session factice de
30 s, déjà périmée pour `auth-js` qui renouvelle 90 s avant l'expiration, et un
503 sur `grant_type=refresh_token`, dans une copie du proxy.

### Une app restée ouverte se raccroche au nouveau Metro

Un dev client resté ouvert sur un simulateur ou un émulateur se reconnecte
seul au Metro qu'on démarre, et exécute aussitôt le bundle avec la cible pour
laquelle il a été compilé. Fermer l'app sur tous les appareils allumés **avant** de lancer Metro :

```bash
xcrun simctl terminate <UDID> com.bentopop.mobile
adb shell am force-stop com.bentopop.mobile
```

### Suspendre le proxy : viser le processus qui écoute

Pour simuler un réseau qui accepte les connexions sans jamais répondre, on
suspend le proxy. `pgrep -f readonly-proxy.mjs | head -1` désigne souvent le
shell parent, dont la ligne de commande contient aussi le nom du script : le
proxy continue alors de répondre. Viser le processus qui écoute le port, et
vérifier son état :

```bash
P=$(lsof -nP -iTCP:8098 -sTCP:LISTEN -t)
kill -STOP $P && ps -o stat= -p $P    # T : suspendu
kill -CONT $P
```

### `adb reverse` passe outre le mode hors ligne de l'émulateur

`adb shell svc wifi disable` et `svc data disable` coupent le réseau de
l'émulateur : NetInfo dit hors ligne, et l'app montre ses états hors ligne.
Mais les connexions redirigées par `adb reverse` passent toujours, et le proxy
continue de répondre. Pour un réseau qui ne répond pas, suspendre le proxy.

**Pour l'état hors ligne aussi.** Au chantier 7, lot 4, la page publique
ouverte réseau coupé s'est remplie : sa requête est passée par `adb reverse`
avant que NetInfo ne signale la coupure, et une réponse arrivée l'emporte sur
l'état hors ligne. L'essai n'éprouvait rien. Couper le réseau, suspendre le
proxy, attendre le bandeau « Pas de connexion », puis seulement ouvrir la page.

### `adb reverse` saute quand on change la navigation système

Après `cmd overlay enable …navbar.threebutton`, l'app relancée affichait
« Unable to load script » : `adb reverse --list` montrait toujours les
redirections, mais plus rien ne passait. Les recréer suffit :

```bash
adb reverse --remove-all && adb reverse tcp:8081 tcp:8081 && adb reverse tcp:8098 tcp:8098
```

### Une tablette en paysage ouvre l'app en boîte aux lettres

L'app est verrouillée en portrait. Sur l'AVD `Pixel_Tablet`, en paysage, elle
tourne dans une fenêtre de 600 × 800 dp au milieu de l'écran, et une bulle
d'aide du système, « See and do more », la recouvre au premier lancement :
toucher « Got it », qui n'est pas dans l'arbre de `uiautomator`, au centre
bas de la bulle. Les coordonnées de balayage doivent tomber dans la fenêtre,
et les captures se recadrent sur elle. Pour la voir en plein écran portrait :

```bash
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1      # 0 et accelerometer_rotation 1 pour revenir
```

### Voir ce qui s'affiche entre deux captures : enregistrer l'écran

Un squelette de 50 ms, ou un ancien item le temps d'un rendu, passent entre
deux captures. L'enregistrement du simulateur n'écrit une image que quand
l'écran change, donc toutes les étapes y sont, et `ffmpeg` les sort une à une :

```bash
xcrun simctl io <UDID> recordVideo --codec h264 --force /tmp/v.mp4 &   # puis kill -INT
ffmpeg -i /tmp/v.mp4 -vsync vfr -vf scale=402:874 /tmp/images/%04d.png
```

Une planche de ces images suffit à lire la séquence. Les horodatages de
`showinfo` n'y sont pas fiables : la durée d'un état se lit au journal du
proxy.

### Le type d'un élément dans `idb` dit son rôle, lu par un compagnon neuf

`idb ui describe-all` rend un `role` par élément : `AXButton` pour un bouton
annoncé comme tel, `AXLink` pour un lien, `AXGenericElement` pour un élément
sans rôle. Relever le `role`, pas seulement le libellé, et le relever avec un
compagnon `idb` neuf : le sien garde en mémoire le rôle de chaque vue, cf. le
piège suivant.

### `idb` garde le rôle de la première vie d'une vue recyclée

Fabric recycle les vues natives : une vue démontée attend dans une réserve, par
type de composant, et sert au montage suivant, sur n'importe quel écran. Elle
garde ses traits d'accessibilité jusqu'à recevoir ses nouvelles props, qui
posent le nouveau rôle : la vue elle-même est juste. Le compagnon d'`idb`, lui,
retient le rôle qu'il a lu la première fois sur une vue, et ne le relit plus.

Mesuré le 24 octobre 2026 sur « La table », cartes d'épisode en « lien », avec
une sonde qui relève les traits UIKit de chaque vue
(`apps/mobile/scripts/ax-probe.m`) :

| Compagnon `idb` | Posts | Traits UIKit faux | Rôle lu par `idb` faux |
| --- | --- | --- | --- |
| le même tout le parcours | 44 | 0 | 18 |
| neuf à chaque lecture | 44 | 0 | 0 |

Les 18 venaient de trois vues, celles des trois bentos du haut, reprises
ensuite par des cartes d'épisode : `idb` les lisait « bouton » à chaque
passage. C'était le défaut des « 12 cartes sur 40 » du chantier 19, lot 4, qui
n'en était pas un. Le constat du chantier 7, les boutons des états sans bento
de la page publique lus `AXGenericElement` alors qu'ils déclarent « bouton »,
a la même forme : leur vue reprend celle du libellé de chargement, sans rôle.
Sur 34 relevés de 9 écrans, chacun lu par un compagnon neuf, 249 éléments sur
249 avaient leur rôle déclaré, dont 18 sur des vues venues d'un autre rôle, cf.
[le relevé](./RELEVE-ROLES-IOS.md). Réglages, relu après le chantier 21, a le
même dessin : 5 lectures fausses sur 66 avec un seul compagnon, aucune avec un
compagnon neuf.

**Règle : un compagnon neuf avant chaque relevé d'arbre où le rôle compte.**
Viser le sien, par son UDID, et jamais `idb kill`, qui vide la liste partagée
des compagnons et tue ceux des autres sessions :

```bash
# Jeu d'appareils par défaut : idb en relance un à la commande suivante.
pkill -f "idb_companion --udid $SIM"
idb disconnect $SIM
# Jeu d'appareils à part (§1) : le relancer à la main, sur son port.
kill $(lsof -nP -iTCP:10882 -sTCP:LISTEN -t)
idb_companion --udid $SIM --device-set-path <dossier> --grpc-port 10882 &
idb connect localhost 10882
```

`pkill` seul ne suffit pas : `/tmp/idb/state` garde l'adresse du compagnon
mort, et la commande suivante échoue.

**Pour trancher entre l'app et l'outil**, la sonde, injectée au lancement,
écrit chaque seconde les traits UIKit de tous les éléments, et à chaque
montage les traits d'avant et d'après. `lldb` ne s'attache pas ici, le mode
développeur du Mac étant désactivé.

```bash
xcrun -sdk iphonesimulator clang -arch arm64 -mios-simulator-version-min=15.1 \
  -dynamiclib -fobjc-arc -framework UIKit -o /tmp/ax-probe.dylib apps/mobile/scripts/ax-probe.m
SIMCTL_CHILD_DYLD_INSERT_LIBRARIES=/tmp/ax-probe.dylib xcrun simctl launch $SIM com.bentopop.mobile
D=$(xcrun simctl get_app_container $SIM com.bentopop.mobile data)
cat "$D/tmp/ax-probe.json"    # les éléments : libellé, traits, cadre
cat "$D/tmp/ax-events.json"   # les montages et recyclages des vues libellées
```

VoiceOver ne passe pas par le compagnon d'`idb` : il lit les traits de la vue
dans l'app, ceux que relève la sonde. Ce qu'il dit à voix haute s'entend sur un
vrai téléphone, au chantier 29.

### Android ignore `color: 'transparent'` sur un `Text`

Un texte de gabarit rendu transparent pour donner sa hauteur à un os de
squelette reste invisible sur iOS, et s'affiche en clair sur Android. Rendre
l'os par un fond, et le texte par `opacity: 0`. Vu au chantier 7 sur la date du
squelette de la page publique.

### `uiautomator dump` compte en pixels

Les `bounds` sont en pixels physiques, pas en dp : diviser par 2,625 à 420 dpi
(411 dp de large, le réglage du Pixel 8), par 3 à 480 dpi (360 dp). Les marges
système se lisent dans `adb shell dumpsys window`, aux lignes `InsetsSource`.
Un relevé prend une à deux secondes, ce qui borne la précision d'un
chronométrage fait par l'arbre.

### Un seul `uiautomator dump` à la fois

Deux relevés simultanés échouent, « UiAutomation already registered » dans
`adb logcat`, et rendent un arbre vide. Juste après une modification du code,
le premier lancement de l'app peut aussi rester noir plus de 12 s, le temps du
bundle : attendre un libellé de l'écran plutôt qu'un délai fixe.

### Lire ce que dit TalkBack, sans l'entendre

TalkBack écrit le texte de chaque annonce dans le journal quand la synthèse
vocale n'est pas prête : sur un AVD de recette, désactiver le moteur de
synthèse suffit pour lire ses annonces en entier, rôle et indication compris.
Relevé le 24 octobre 2026, Android 17 : « Émission Bento Pop, saison 2,
épisode 5 : … Publiée il y a 15 h.. Link. S'ouvre dans YouTube. ».

```bash
adb -s $EMU shell pm disable-user --user 0 com.google.android.tts
adb -s $EMU shell settings put secure enabled_accessibility_services \
  com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService
adb -s $EMU shell settings put secure accessibility_enabled 1
adb -s $EMU logcat -c
adb -s $EMU shell input keyevent KEYCODE_TAB      # élément suivant, annoncé
adb -s $EMU logcat -d | grep -oE "fragments:\[\{text:[^]]*" | sed 's/, earcons:.*//'
```

Trois pièges :

- **TalkBack ne capte pas un `input tap` injecté** : le tap active l'élément au
  lieu de le cibler, et une carte d'épisode a ouvert l'app YouTube. Passer
  d'un élément à l'autre par la tabulation ;
- **à chaque démarrage, TalkBack demande à envoyer des notifications**,
  par-dessus l'app. Refuser, puis fixer le refus :
  `pm revoke com.google.android.marvin.talkback android.permission.POST_NOTIFICATIONS`
  et `pm set-permission-flags … user-fixed` ;
- **la tabulation ne fait pas charger la suite d'une liste** : défiler par
  `input swipe`, puis tabuler.

Les mots de TalkBack suivent la langue de l'appareil : un AVD en anglais dit
« Link » et « Button ». En fin de recette, `pm enable` du moteur de synthèse,
et TalkBack éteint (`enabled_accessibility_services null`,
`accessibility_enabled 0`).

### Un lien envoyé pendant le démarrage de l'app se perd

Relancer l'app par `am start -n …/.MainActivity`, attendre 12 s, puis envoyer
`am start -d bentopop://u/<pseudo>` : l'app restait sur le composer, quatre
fois sur quatre, cause non établie. Un démarrage à froid par le lien lui-même
ouvre bien la page, en 20 s sur le dev client. Dans
un script de recette, attendre un libellé du premier écran avant d'envoyer un
lien, ou ouvrir d'abord une page témoin.

### `adb shell` vide une boucle `while read`

Il lit l'entrée standard : dans `while read P; do adb …; done < liste`, le
premier appel avale le reste de la liste, et la boucle s'arrête après une
itération sans erreur. Lire la liste d'avance dans un tableau, ou passer
`</dev/null` à chaque commande `adb`.

### Changer la taille de police système

```bash
xcrun simctl ui <UDID> content_size accessibility-extra-extra-extra-large   # 3,571 ; extra-extra-large : 1,235
adb shell settings put system font_scale 2.0
```

Puis **relancer l'app** : un changement à chaud laisse des mises en page
périmées, l'image de partage la première. Remettre `large`, `1.0` et
`adb shell wm density reset` en fin de recette.

### Sur iPhone SE, la rangée basse de la page publique est sous les boutons

Au repos, les boutons collants la recouvrent : c'est le recouvrement accepté
du chantier 7. Pour lire les cases du bas, où les titres sont les plus
serrés, capturer après deux balayages vers le haut.

### Sur Android, `maxFontSizeMultiplier` ne plafonne pas la hauteur de ligne

React Native 0.86 plafonne la police, `toPixelFromSP(fontSize,
maxFontSizeMultiplier)`, mais convertit `lineHeight` sans plafond
(`TextAttributeProps.kt`), et selon la courbe non linéaire d'Android 14 : à
la taille 2,0, 24 devient 36 et 16 devient 28. Un texte à hauteur de ligne
posée grossit donc plus que son plafond ne le laisse croire ; l'en-tête de la
page publique dépassait son modèle de 8,6 dp. Remède du chantier 7 :
`allowFontScaling={false}` et un facteur appliqué par l'écran, `fontScaleFor`.

### Android arrondit la taille de police au pixel supérieur

`TextAttributeProps.setFontSize` fait `ceil(toPixelFromDIP(fontSize))` : un
titre de 11,57 dp passe à 31 px sur un écran à 2,625 px par dp, soit 2 % de
plus que demandé. Tout calcul de largeur de texte doit prendre la taille
arrondie, cf. `tileTitleScale`.

### `minimumFontScale` n'a aucun effet

Le rendu Fabric de React Native 0.86 le lit sans l'appliquer :
`adjustsFontSizeToFit` rétrécit jusqu'à `minimumFontSize`, 4 pt par défaut.
Sur Android, il ne rétrécit en outre que si le texte dépasse son nombre de
lignes ou sa hauteur : un mot coupé en pleine lettre, qui tient dans ses
lignes, ne déclenche rien.

### Sur Android, l'ellipse d'un texte en Extenda tronqué est rognée

Le `TextView` de React Native 0.86 reçoit la taille et l'espacement du texte,
mais pas sa police (`ReactTextViewManager` n'a pas de propriété
`fontFamily`) : Android mesure l'ellipse avec la police par défaut de la vue
et la dessine en Extenda, dont « … » est plus large. Ce qui dépasse sort de
la vue, qui le rogne. Selon la place que laisse la coupure, il manque la
moitié du dernier point, un filet, ou le point entier : « LA COM.. », « POUR
VOIR .. ». Fredoka n'a pas le défaut ; iOS non plus.

**Il dépend du texte** : à la recette du 24 octobre 2026, l'ellipse de deux
pseudos de « Trouver » restait entière, celle de l'étiquette d'un post et de
deux cases était rognée. Une recette qui n'en regarde qu'un conclut à tort.

Ni l'espacement des lettres à zéro, ni une marge, ni un retrait à droite n'y
font rien. Les deux remèdes de l'app, vérifiés pour toute l'app par
`font-scaling.test.ts` : rétrécir pour tenir, `adjustsFontSizeToFit`, ou
couper soi-même sur une ellipse mesurée, `fittedTitle` de `tile-title.ts`,
pour les titres qu'une mise en page coupe à dessein.

### Sur iOS, un texte réduit par la plateforme garde sa réduction après un changement de taille

« Rien pour … », sur trois lignes, `adjustsFontSizeToFit` et
`maxFontSizeMultiplier` : passé de la plus grande taille à la taille par
défaut écran ouvert, il gardait la boîte et la réduction d'avant, le texte
trop petit, sa dernière ligne presque vide, la phrase suivante repoussée.
Rendu à neuf, il remplissait ses trois lignes. Remède : la police appliquée
par l'écran, `allowFontScaling={false}` et `fontScaleFor`, qui fait refaire
la mise en page à chaque changement de taille. Le mesurer par l'arbre
d'accessibilité, `idb ui describe-all`, avant, pendant et après l'aller et
retour : les cadres doivent revenir au point près.

### Comparer les captures au pixel, avant et après

Pour montrer qu'un changement ne touche que ce qu'il doit, recadrer les mêmes
captures avant et après et en faire la différence, avec `PIL` :
`ImageChops.difference`, seuil 40, puis `getbbox()`. La zone qui change se lit
en coordonnées. Au chantier 7, sur 27 bentos et trois appareils, seules les
cases de titre prévues par le calcul ont bougé.

Mesurer d'abord le bruit : deux captures du **même** code diffèrent déjà de
quelques centaines de pixels, ceux des animations du logo et des cases (200
au 17 Pro, chantier 24). Comparer la zone en jeu, et non l'écran entier : la
barre d'onglets du 24, interrupteur éteint, différait de 0 pixel sur 305 118
de celle du 23, l'écran entier de 131, tous dans les cases animées.

### Un test qui échoue une fois sur dix

Le reproduire sous charge plutôt que de relancer jusqu'au vert :

```bash
for c in $(seq 1 $(( $(sysctl -n hw.ncpu) * 2 ))); do (yes > /dev/null &); done
npm test > suite.log 2>&1; pkill -x yes
```

Au chantier 7, trois échecs sur neuf passages ont désigné le test, et un
message d'échec enrichi de ses compteurs en a donné la cause.

### Le style d'un `Pressable` en fonction de `pressed` n'est pas appliqué

Sous le runtime JSX de NativeWind, `style={({ pressed }) => …}` sur un
`Pressable` **ne donne rien du tout**, silencieusement. Au chantier 11, le
`StampButton` de l'app avait ainsi perdu son ombre stamp, son enfoncement à
l'appui et le grisé de son état désactivé : un bouton inerte se présentait comme
actif. Le style en tableau, lui, s'applique ; l'appui se suit alors à la main par
`onPressIn` / `onPressOut`.

Pour trancher entre « la propriété n'a pas d'effet » et « le style n'arrive
pas », poser une sonde impossible à manquer, ici une bordure bleue de 6 pt, et
mesurer la capture : en forme fonction, bordure noire pleine et fond inchangé ;
en forme tableau, bordure bleue à 50 % et fond composité. `FeedPost` avait relevé
le même symptôme sur ses marges sans en tirer la règle.

### Un `ScrollView` qui ne défile pas et rogne quand même sa fin

`contentContainerStyle={{ flexGrow: 1 }}` avec un enfant en `flex: 1` et une
`minHeight` : quand le contenu grossit, l'enfant ne peut plus se réduire sous sa
hauteur minimale, la boîte de contenu reste à la hauteur de l'écran, et ce qui
dépasse est **rogné sans que rien ne défile**. Mesuré au chantier 11 sur l'écran
splash d'un iPhone SE à la troisième taille d'accessibilité : la fin de la phrase
d'accroche disparaissait sous le bouton, et deux balayages n'y changeaient rien.
Le ressort d'un décor ne porte donc pas de `minHeight` ; le décor s'efface quand
la place manque, sa place étant mesurée par `onLayout`.

Le symptôme se reconnaît à ceci qu'un balayage ne bouge rien : capturer, balayer,
recapturer, faire la différence. Identique, le contenu ne défile pas.

### Une pastille en position absolue n'a que la largeur que son parent lui laisse

Yoga donne à un enfant en position absolue, sans largeur posée, la largeur de
son parent moins ses décalages. La pastille du chantier 24, à `left: 12` dans
une icône de 22 pt, n'avait que 10 pt pour grandir : `minWidth: 19` la tenait
à 19, et « 9+ » perdait son « + », au 17 Pro comme au Pixel 8. Elle prend
désormais une largeur posée, mesurée sur son texte par `bungeeTextWidth`.

### `adjustsFontSizeToFit` avec une hauteur de ligne posée

Sur iOS, un texte qui porte à la fois `adjustsFontSizeToFit` et un `lineHeight`
explicite rétrécit jusqu'à la trace : le moteur fait tenir la police dans la
hauteur de ligne, et non l'inverse. Vu au chantier 11 sur le pseudo du composer,
réduit à quelques pixels. Ne le poser que là où le texte peut vraiment déborder,
jamais avec une hauteur de ligne posée.

**Il frappe aussi la première ligne d'une liste**, et ce qu'un écran voisin
déplace. Au chantier 23, le pseudo de la première ligne de l'écran des
abonnés tombait à la trace, à froid, trois fois sur trois, les suivantes à
leur taille ; et l'étiquette du premier post de « La table », que le chantier
ne touchait pas, dès que le filtre « Abonnements » s'est ajouté à l'en-tête.
Sur le code d'avant, la même étiquette tenait. Le remède des deux : ne plus
confier la taille à la plateforme, mais la calculer, `lineFitScale`, sur la
largeur mesurée de la colonne (`onLayout`) ou connue de la boîte
(`FeedLabel`). Un défaut de ce genre se cherche en comparant au code d'avant,
cf. « Changer le port de Metro d'une app déjà lancée ».

### Un accent qui manque en haut d'un titre Extenda : rogné, pas absent

Rencontré le 26 septembre 2026 : le composer affichait « EDITION DE RECETTE »
pour « Édition de recette ». Extenda a bien ses capitales accentuées, mais les
dessine au-dessus de son ascendante, et iOS commence la ligne à l'ascendante :
l'accent tombe hors de la boîte du texte, qui le rogne. Pour trancher entre
rogné et absent, comparer deux mesures :

- la hauteur de l'accent dans la police, en unités sur 2 048, par `fontTools`
  (installé pour le Python 3.14 du Mac) : « É » monte à 1 699, soit 23,2 pt à
  28 pt ;
- la ligne de base à l'écran, dernière rangée d'encre du « E », et le haut du
  cadre du texte dans `idb ui describe-all`.

La règle, ses mesures et sa garde sont dans `lib/display-title.ts` et
`font-scaling.test.ts`. Deux pièges vus en la posant : l'accent enfin visible
peut toucher le texte du dessus, le pseudo du composer, qui s'écarte donc
(`composePseudoLift`) ; et sur Android, une réserve en dp qui ne tombe pas sur un
pixel entier remonte le titre d'un pixel : `extendaAccentRoom` prend la densité.

### La barre d'onglets en navigation à trois boutons

Sa hauteur se calcule sur la marge basse du système, 34 pt en gestes sur iOS,
24 dp en trois boutons sur Android. Prendre la valeur d'iOS des deux côtés
coupait les libellés en deux sur l'émulateur en trois boutons. Une base par
plateforme, cf. `tab-bar.ts`, et 108 dp en trois boutons.

### `simctl io screenshot` échoue en silence sur un chemin relatif

Aucune erreur, aucun fichier : toute une série de captures peut se perdre. Passer
un chemin absolu, et vérifier que le fichier existe avant d'enchaîner. La
sous-commande de taille de police, elle, s'écrit `content_size` avec un
souligné, quand la plupart des autres prennent un tiret.

### LogBox masque la barre d'onglets, et les taps par libellé échouent

Le bandeau de développement couvre le bas de l'écran : un script qui tape sur
« La table » tape dans le bandeau et reste sur l'écran précédent, sans erreur. Le
chercher dans l'arbre avant chaque série, le fermer par « Dismiss », et
recommencer la série. Au chantier 11, trois écrans d'une série avaient ainsi été
capturés deux fois le même. Son texte se lit en le dépliant : un avertissement
d'expo-router pendant la navigation vient de la bibliothèque, sa pile de
composants ne citant que `ContextNavigator` et `ExpoRoot`.

---

### Lire un code de connexion dans Mailpit

Chantier 28. Garder son compte et se reconnecter passent par un code à 6
chiffres envoyé par mail. En local, Mailpit reçoit tout et rien ne part : la
pile ne doit donc pas l'exclure (`-x … mailpit` du montage à part, plus haut).
Il écoute sur 54334 pour la pile du projet mobile (`[inbucket]` de
`config.toml`), et sur le port que lui donne une pile à part.

```bash
curl -s "http://127.0.0.1:54334/api/v1/search?query=to:%22adresse@recette.test%22"   # la liste, champ ID
curl -s "http://127.0.0.1:54334/api/v1/message/<ID>"                                  # le corps, champ Text
```

Le corps ne porte qu'un nombre de six chiffres, le code. Derrière le filtre
`rtk`, `curl` rend une version abrégée du JSON : `rtk proxy curl`. Une même
adresse ne reçoit qu'un code par minute (`max_frequency`) : l'app le dit,
« Attends encore 12 secondes… », il suffit d'attendre.
`apps/mobile/scripts/check-account.mjs` joue les mêmes allers-retours sans
écran.

### Le clavier matériel d'un simulateur neuf suit l'AZERTY du Mac

Un simulateur créé dans un jeu d'appareils à part hérite du français. `idb ui
text` tape en positions QWERTY : « garde28@recette.test » devient
« gqrdeé!2recette:test », et les chiffres d'un champ numérique n'entrent pas du
tout. Lui donner un clavier américain, puis le redémarrer :

```bash
xcrun simctl --set <dossier> spawn <UDID> defaults write -g AppleKeyboards -array "en_US@sw=QWERTY;hw=US"
xcrun simctl --set <dossier> shutdown <UDID> && xcrun simctl --set <dossier> boot <UDID>
```

`hw=Automatic` a suffi à l'iPhone 17 Pro, pas à l'iPhone SE : poser `hw=US`.
En AZERTY, l'arobase est la touche HID 100, `idb ui key --udid <UDID> 100`.
Enfin, `idb ui text` perd ce qui suit un point dans un même appel : taper
« adresse@recette », « . » et « test » en trois fois.

### Un champ de saisie recyclé garde l'espacement de sa vie précédente

Fabric recycle les champs de saisie sans remettre à zéro leurs attributs de
texte : un attribut facultatif, absent des propriétés du champ suivant, y
survit. Au chantier 28, le champ du code, espacé de 8 points, a ressorti
l'exemple du champ d'adresse affiché après lui en « t o n @ a d r e s s e . f
r », le texte tapé restant normal. Aucun champ de l'app ne pose donc
d'espacement, de soulignement ni d'ombre, ce que garde
`src/components/accessibilite.test.ts`.

### Sur Android, Bungee rogne le haut d'un champ de saisie

Le champ du code, en Bungee, montrait la moitié basse de ses chiffres sur
l'émulateur Pixel 8, à la hauteur posée par l'écran. Il est en police système
grasse. Un rechargement à chaud ne suffit pas à le constater : la police d'un
champ déjà monté reste celle d'avant, relancer l'app.

### Sur Android, `autoFocus` ne prend pas quand un champ en remplace un autre

Le champ du code arrive à la place du champ d'adresse, qui rend le focus au
même moment : sur Android, il ne le prenait pas, `focused="false"` dans
`uiautomator dump`. Il le redemande une fois monté, cf. `CodeField`.

### Ralentir ou refuser le renouvellement d'une session, exprès

Pour le lancement du chantier 28 (D5, D6), sur une pile à part seulement :

- **le jeton expiré** : app arrêtée, la session rangée vit dans un fichier de
  `Library/Application Support/com.bentopop.mobile/RCTAsyncLocalStorage_V1/`
  du conteneur de données, nommé par le MD5 de sa clé, `sb-127-auth-token`
  pour une pile locale. Y reculer `expires_at` d'une heure ;
- **un renouvellement qui traîne** : `docker pause supabase_auth_<projet>`,
  lancer l'app, puis `docker unpause`. Aucun compte ne doit naître pendant la
  pause, et le compte doit revenir seul à la reprise ;
- **un refus définitif** : `delete from auth.sessions where user_id = …` sur la
  base de la pile, avec le jeton expiré. Un compte gardé mène à « Reconnecte-toi »,
  un anonyme à un compte neuf.

En développement, LogBox affiche alors l'erreur qu'`auth-js` écrit lui-même
dans la console, « Invalid Refresh Token » : elle n'existe pas en production.

### Un lien profond `bentopop://` demande une confirmation

`xcrun simctl openurl <UDID> bentopop://account/keep` affiche « Ouvrir dans
« Mon Bento Pop » ? » avant d'ouvrir l'écran : toucher « Ouvrir ».

### Un toast ne se voit pas derrière un écran modal

`ToastHost` vit sous la pile : sur iOS, un écran présenté en `modal` le
couvre. Le merci d'un signalement, ouvert depuis les commentaires, ne se
voyait donc pas (chantier 22). Ce qui doit se lire sur un écran modal se dit
dans l'écran même.

### Une alerte système n'a que trois boutons sur Android

`Alert.alert` en affiche trois au plus sur Android et ignore les suivants,
sans erreur. Au-delà, une feuille à soi : `ActionSheet` du chantier 22. Son
fond touchable doit être le **frère** du panneau, pas son parent : un élément
accessible masque ses enfants sur iOS, et `idb` ne lisait plus qu'un bouton,
« Fermer ».

### Le clavier d'Android couvre un champ posé en bas d'écran

L'affichage bord à bord du SDK 57 ne redimensionne plus la fenêtre sous le
clavier : `KeyboardAvoidingView` en `padding` **sur les deux plateformes**,
pas seulement sur iOS. Relevé sur l'écran des commentaires, le premier de
l'app à avoir son champ en bas.

### LogBox couvre le bas de l'écran à chaque `console.warn`

En développement, un avertissement ouvre un bandeau qui cache le bas de
l'écran, là où se disent les erreurs d'un champ. Ne journaliser que
l'inattendu : un refus du filtre ou du rythme se dit à l'écran, sans
`console.warn`. Pour fermer un bandeau resté, toucher sa croix.

### Le bouton retour d'Android ferme l'écran quand le clavier est déjà baissé

Dans un script, `adb shell input keyevent 4` « pour baisser le clavier » ferme
l'écran entier si le clavier l'est déjà, et sort de l'app au second appui.
Relire l'écran entre deux appuis.

### `window.prompt` dans le panneau navigateur

Le panneau ne pilote pas les boîtes natives du navigateur. Pour un geste du
back-office qui demande un motif, substituer `window.prompt` par
`javascript_tool` juste avant le clic, en recette locale seulement.

### Le back-office de recette depuis l'arbre de travail

Tant que rien n'est commité, la copie détachée de la mémoire ne voit pas les
changements : copier `apps/admin` par `rsync`, les fichiers de la racine, et
lier `node_modules` et `packages`. Les mails de modération partent alors dans
le Mailpit de la pile, par son API d'envoi (`MAIL_TRANSPORT=mailpit`), et le
battement s'appelle à la main, `POST /api/push/tick` avec le jeton de la
copie : rien à poser dans le coffre. Son `.env.local` : les adresses et clés
de la pile locale, `MAIL_TRANSPORT=mailpit`, `MAILPIT_URL`, `MODERATION_FROM`,
`MODERATION_ALERT_TO`, `ADMIN_PUBLIC_URL` et un `PUSH_WEBHOOK_TOKEN` tiré au
hasard, rangé dans un fichier sans être affiché.

### Les nombres d'un bento vivent une minute en mémoire

`useSocial` garde likes et commentaires une minute. Un réglage changé ou un
blocage posé par un autre compte ne se voit sur un téléphone qu'après cette
minute, ou une relance ; ceux de ce téléphone sont relus aussitôt.

### Deux téléphones, un compte : ne pas croire un blocage local

Le blocage vit en base depuis le chantier 22, et chaque téléphone garde une
copie. Pour vérifier qu'un geste fait sur l'un est suivi par l'autre, lire
`account_blocks` en base **et** `bp_blocked_accounts` dans le stockage des
deux apps (manifeste de `RCTAsyncLocalStorage_V1`), après une relance de
chacune. C'est ce qui a montré un déblocage défait par l'autre téléphone.

### `idb` ne tape ni accent, et le clavier américain corrige les mots

Chantier 12. `idb ui text` n'a pas de touche pour « ê » (`No keycode found`),
et le clavier américain posé contre l'AZERTY corrige ce qu'il reçoit :
« quel connard ce refrain » arrivait « Quel Conrad cue refrain », que le
filtre laissait passer. Pour un texte exact, passer par le presse-papiers du
simulateur, puis un appui long sur le champ et « Paste » :

```bash
printf '%s' "Le rêve dans le rêve 🌀" | LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 \
  xcrun simctl --set <dossier> pbcopy <UDID>
```

Sans la locale UTF-8, le texte arrive lu en MacRoman, « r√™ve ». Coller dans
un champ vide : effacer demande de poser le curseur au coin bas droit du
champ, puis des retours arrière ; fermer l'écran sans enregistrer vide tout.

### Changer la taille du texte d'Android, écran ouvert, redémarre l'activité

`adb shell settings put system font_scale 2.0` relance l'app, qui revient au
compositeur et perd un champ non enregistré. iOS change la taille à chaud.
Poser la taille avant d'ouvrir l'écran à recetter, puis la rendre à 1,0.

### Le lecteur d'écran d'iOS lit de haut en bas

Un bouton dont le cadre remonte au-dessus de la ligne qu'il sert, par un
`marginTop` négatif, s'annonce avant elle : « Options du pourquoi » passait
avant le pourquoi. Aligner les cadres, et placer l'icône dans le sien.

### Comparer deux versions au pixel

La même page avec le JavaScript de la branche et celui d'avant : un Metro
depuis l'arbre d'avant sur un autre port, l'app relancée par
`-RCT_jsLocation 127.0.0.1:<port>`, les captures recadrées sous la barre
d'état, où l'heure change, puis `PIL.ImageChops.difference(a, b).getbbox()`,
`None` quand rien ne diffère. Éteindre `show_visits` du compte : le compteur
change à chaque affichage. Le nombre de modules du bundle, dans le journal de
Metro, dit quelle version l'app a chargée.

### Le battement du back-office veut un corps

`POST /api/push/tick` répond 400 sans `{"type":"tick"}` en JSON, jeton ou
non.

### La purge de la landing, en local

Le mode développement ne garde aucun cache : `next build` puis `next start`,
contre la pile à part, `NEXT_PUBLIC_MOBILE_SUPABASE_URL` se figeant au
build. Le coffre de la pile reçoit `landing_base_url`,
`http://host.docker.internal:<port>`, et `landing_revalidate_token`, le
`REVALIDATE_TOKEN` de la landing. `x-nextjs-cache: MISS` à la lecture qui
suit une écriture prouve la purge, `HIT` à la suivante. Un `NEXT_DIST_DIR`
neuf ajoute son dossier de types à l'`include` du `tsconfig.json` : construire
dans `.next-e2e`, déjà listé.

### Le bouchon de l'e2e de la landing rend ce que rend PostgREST

`edition_id` manquait aux bentos du bouchon, que PostgREST rend toujours,
nul pour un bento libre : la landing lisait chacun comme une édition sans
cases, et depuis le chantier 13 l'e2e dessinait des boîtes vides sans
qu'aucun test le voie, les titres passant par la description. Relevé au
chantier 12, quand la section des pourquoi n'a trouvé aucune case. Un champ
que la requête demande se pose dans le bouchon, même nul.

### Sous une feuille, `uiautomator` liste aussi l'écran caché

Depuis le lot 3 du chantier 32, la recherche d'une case est une route en
`transparentModal` : le composer reste dessous, et `uiautomator dump` en garde
tous les nœuds, ceux de la feuille à la suite. Un toucher par libellé peut donc
viser un bouton du composer et tomber dans la feuille ouverte, sur un item qui
se trouve à sa place : « Le Voyage de Chihiro » s'est choisi ainsi, et a d'abord
ressemblé à un défaut de l'app. Avant de toucher par libellé, savoir si la
feuille est ouverte (« Fermer la recherche » dans l'arbre). TalkBack, lui,
reste dans la feuille, vérifié à la tabulation.

### Une API locale en pause ne fait pas d'erreur

Pour voir l'erreur réseau d'un écran, `docker pause` ou `docker stop` du
conteneur `supabase_rest_<projet>` font pendre la requête : le relais `kong`
attend son amont une minute. `adb reverse --remove` ne coupe pas non plus une
connexion déjà ouverte, gardée vivante. Ce qui marche : arrêter le relais
lui-même, `docker stop supabase_kong_<projet>`, la connexion est refusée et
l'écran tombe en erreur après les trois essais de React Query, environ
7 secondes ; puis `docker start` et attendre une réponse 200.

### Metro en mode CI ne recharge rien

`CI=1 expo start` affiche « Metro is running in CI mode, reloads are disabled » :
aucune modification n'arrive à l'app, ni par le rafraîchissement, ni par un
rechargement. C'est ce qui servait l'ancien code au lot 3 du chantier 32, pris
d'abord pour l'absence de `watchman`. Avec `CI=1`, relancer Metro à vide après
chaque retouche ; sans, le rafraîchissement suit.

### Une `Modal` présentée pendant qu'une route se ferme, sur iOS

Une demande du chantier 32 (`AskSheet`, dans une `Modal`) levée juste après une
proposition s'est présentée pendant qu'iOS fermait encore la recherche, une
route en `transparentModal`. Le journal du simulateur l'a dit (`log show
--predicate 'process == "MonBentoPop"'`) : « Attempt to present
RCTFabricModalHostViewController … which is already presenting RNSScreen ». La
présentation refusée, la route est restée posée, transparente : l'écran
s'affichait normalement et ne répondait plus. La navigation dit la route
partie avant la fin de sa fermeture native : une `Modal` attend un instant
après elle (`ASK_SETTLE_MS`).

### Relancer une pile Supabase dont le dossier a disparu

Une pile montée depuis le dossier temporaire de la session (cf. « Recetter à
côté d'une autre session ») survit à la disparition de ce dossier, mais ne
redémarre plus : `supabase start` la croit lancée, et `docker start` échoue sur
`kong`, qui monte les modèles de mails du dossier effacé. Recréer le dossier,
ailleurs et durablement, avec le même `project_id` et les mêmes ports
(`docker inspect` les donne), `.temp/postgres-version` compris, puis
`supabase stop --workdir <dossier>`, qui garde le volume de la base, et
`supabase start --workdir <dossier>` : les données de la recette d'avant sont là.

### Récupérer l'image partagée, et la lire en sRGB

L'image du partage (chantier 32, lot 5) se reprend telle que l'app l'a capturée,
sans passer par la feuille du système. Sur iOS, dans le conteneur de l'app :
`xcrun simctl get_app_container <appareil> com.bentopop.mobile data`, puis le
plus récent de `tmp/ReactNative/*.jpg`. Sur Android : le plus récent de
`adb shell run-as com.bentopop.mobile ls -t cache` nommé
`ReactNative-snapshot-image…jpg`, sorti par `adb exec-out run-as
com.bentopop.mobile cat cache/<fichier>`. Elle mesure 1 080 × 1 920 points à la
densité de l'écran : 3 240 × 5 760 au 17 Pro, 2 160 × 3 840 au SE, 2 835 × 5 040
au Pixel 8. Le JPEG d'iOS porte un profil **Display P3** : lu sans lui, le jaune
`yolk-500` sort à (231, 172, 72) au lieu de (242, 168, 42) et passe pour faux.
Appliquer le profil avant de mesurer (`ImageCms.profileToProfile` de Pillow) ;
celui d'Android est sRGB. La feuille du système se ferme d'un toucher au-dessus
d'elle, pas sur « dismiss popup », que VoiceOver liste mais qui ne fait rien.

### L'émulateur perd son DNS au bout d'un jour

Des affiches absentes de l'image partagée sur Android, au lot 5 du chantier 32,
venaient de l'émulateur : `Glide` journalisait « Unable to resolve host
image.tmdb.org », alors que `adb shell ping 8.8.8.8` répondait. Le résolveur de
l'émulateur (`10.0.2.3`) était tombé, l'émulateur tournant depuis la veille. Le
relancer avec un DNS posé, `emulator -avd Pixel_8 -dns-server 1.1.1.1,8.8.8.8`,
puis reposer `adb reverse` (Metro, la pile locale). Avant de croire à un défaut
d'image sur Android, `adb shell ping -c1 image.tmdb.org`.

## 5. Après la recette

```bash
pkill -f readonly-proxy; pkill -f "expo start"
xcrun simctl shutdown all
adb reverse --remove-all; adb emu kill
# facultatif : repartir d'une génération native propre à la prochaine recette
rm -rf apps/mobile/ios apps/mobile/android
```

Après une recette en `FAKE_AUTH=1`, retirer la session factice des appareils
(§4) : sinon la recette suivante, sans `FAKE_AUTH`, tombe sur une session
périmée et un client principal figé.

Remettre aussi ce que la recette a changé sur les émulateurs : police,
densité, taille, navigation par gestes, réseau, rotation. Désinstaller l'app
d'un AVD où elle n'était pas. Et après un compte de recette en production
(§1), vérifier que profil et compte d'authentification sont supprimés.

### Un garde-fou qui lit la mauvaise variable ne garde rien

Le 16 septembre 2026, la recette du back-office a été montée avec deux
bouchons portant chacun un contrôle de cible : refuser toute base qui ne soit
pas `127.0.0.1`. Ils lisaient `NEXT_PUBLIC_MOBILE_SUPABASE_URL`.

Le client réel, lui, lit `MOBILE_SUPABASE_URL` (`lib/supabase/mobile.ts:28`).
Les deux variables n'ont pas à porter la même valeur, et ce jour-là la seconde
n'était pas définie du tout : le contrôle voyait une chaîne vide, la jugeait
non conforme ou conforme selon l'écriture, et **n'avait aucun rapport avec la
base réellement interrogée**. Il aurait laissé passer la production.

> **Un contrôle de cible lit exactement la variable que le code contrôlé
> utilise.** Pas une qui lui ressemble, pas une qui la préfixe. Et on l'éprouve
> en lui présentant une cible interdite, une fois, avant de s'en servir.

Même règle pour les scripts SQL de données de recette :
`seed-editions-local.sql` refuse une base qui porte un pseudo de l'équipe, et
ce refus a été vérifié en faisant passer la base locale pour la production.

### Une règle d'affichage qui refuse ce qui existe déjà est fausse

En écrivant la règle qui dit si un intitulé de case tient à l'écran, une marge
de 7 % a paru prudente : elle couvrait le fil sur iPhone SE, mesuré 6 % plus
serré que l'échelle de référence.

Elle refusait « Créateur de contenu », affiché dans la rangée à trois du bento
principal **depuis le premier jour**.

> **Avant d'écrire une règle de validation, la passer sur les données qui
> existent.** Si elle en refuse une seule, c'est la règle qui est fausse, pas
> la donnée. Une règle prudente qui interdit le présent n'est pas prudente,
> elle est inapplicable, et elle finira contournée.

La règle rend donc deux verdicts : `fits`, qui bloque, et `tight`, qui
avertit. L'avertissement a servi tout de suite : « CRÉATEUR DE CONTENU »
occupe 96 % de sa ligne, et **au calcul il déborde dans le fil sur iPhone
SE**. À confirmer sur appareil, chantier 29.

### Mesurer du texte sans canevas, et le prouver deux fois

Un back-office en Node n'a pas de canevas, et l'app ne peut pas mesurer avant
de dessiner. Les largeurs de Bungee sont donc extraites du vrai fichier de
police, `Bungee_400Regular.ttf` de `@expo-google-fonts` : tables `head`,
`hhea`, `hmtx` et `cmap` format 4, une centaine de lignes, aucune dépendance.

Deux précautions rendent la table fiable :

- `bungee-metrics.test.ts` **la redérive du fichier** à chaque exécution, donc
  elle ne peut pas dormir périmée après une montée de version ;
- elle a été recoupée avec une mesure au canevas dans un vrai navigateur,
  police réellement chargée : 199,8 contre 199,3 pour « LE FILM QUI T'A FAIT
  PLEURER », soit 0,3 % d'écart.

> Deux méthodes indépendantes qui tombent d'accord valent mieux qu'une méthode
> sûre d'elle.

### Un module « pur » cesse de l'être au premier import distrait

`bento-actions-pure.ts` existe pour une raison écrite dans son en-tête : rester
chargeable sous `node:test`, sans monter React Native. Le 17 septembre, un
nouveau module de domaine a importé le client Supabase pour y ajouter deux
lectures, et `bento-actions-pure.ts` a cessé de se tester, avec une erreur
d'esbuild sur `react-native/index.js` qui ne nomme aucun des deux fichiers.

> **Quand un module porte « ne rien importer de lourd » dans son en-tête,
> c'est une contrainte, pas une préférence.** Les lectures en base vont dans un
> module voisin, et le module pur porte l'avertissement en tête.

### Une jointure qui manque ne casse pas, elle efface

Depuis le chantier 13, une case peut appartenir à une édition, et sa clé n'est
plus forcément l'une des six. Le code qui traduisait `category_id` vers une
clé passait par une table compilée dans l'app : pour une case d'édition, elle
rend `undefined`, et la boucle **saute la case en silence**.

Le résultat n'est pas une erreur, c'est une boîte qui se dessine avec des
cases vides. Les requêtes publiques joignent donc la case pour obtenir sa clé,
avec l'ancienne table en repli :

```ts
const cat = link.bento_categories?.key ?? CATEGORY_BY_ID[link.category_id];
```

> Chercher les endroits où une donnée inconnue est **sautée** plutôt que
> signalée : ce sont ceux qui mentiront le plus longtemps.

### Les cases vides n'ont pas de ligne, et c'est la disposition qui en dépend

Une case qu'on n'a pas remplie n'existe pas dans `bento_items`. Déduire la
liste des cases des lignes présentes marche tant que les bentos sont complets,
et casse dès qu'ils ne le sont pas : la boîte **rétrécit** au lieu de montrer
des emplacements vides, parce que c'est le nombre de cases qui décide de la
disposition.

La liste complète vient donc de l'édition, imbriquée dans la même requête :

```
editions ( slug, title, bento_categories ( key, prompt, … ) )
```

> Quand une liste décide d'une mise en page, la lire à sa source, pas la
> déduire de ce qui la remplit.

### Un défaut qui ne se montre qu'à froid

Le piège « `adjustsFontSizeToFit` avec une hauteur de ligne posée » décrit plus
haut ne se déclenche pas à chaque rendu. Le 16 septembre 2026, « TITANIC »
s'écrivait en 5 pt dans la grande case d'une édition, **à la première ouverture
de la page publique**, et à sa taille normale dès la seconde, page en cache.
Une recette qui revient sur la page pour « vérifier » voit un écran juste.

Le reproduire, c'est tuer l'app et rouvrir la page à froid, trois fois, en
mesurant la capture : la hauteur du plus grand bloc de pixels blancs du titre
passait de 51 px à 8 px, trois fois sur trois. Après correction, 51 px trois
fois sur trois.

> **Un défaut intermittent se reproduit dans l'état où il est apparu**, ici
> une page sans cache, avant d'être déclaré corrigé ou imaginaire.

La correction n'a pas été de retirer la hauteur de ligne, que le budget vertical
compte, mais de ne plus déléguer la taille à la plateforme : un titre d'un mot
se mesure désormais comme les autres, `lineFitScale`.

### Deux lectures de la même chose finissent par diverger

Le composer se remplit par deux lectures : celle du démarrage, et celle du
changement de bento. Chacune écrivait sa liste de colonnes. La seconde avait
perdu `image_credit` et `status` : revenir à son bento principal par le
sélecteur **effaçait les crédits d'image**, qu'une photo sous licence CC BY
exige, et **l'état « en attente »**, qui bloque la publication d'une case non
modérée. Rien ne cassait, les cases s'affichaient, un peu moins complètes.

Vu en comparant deux captures du même bento à une heure d'écart, pas en
regardant l'écran.

> **Une liste de colonnes lue par une même fonction de mapping s'écrit une
> fois**, `REMOTE_SLOT_COLUMNS`, et un test vérifie que les deux lectures s'en
> servent.

### Revenir au premier plan n'est pas revenir sur l'onglet

`useFocusEffect` se déclenche quand l'onglet reprend le focus de navigation,
pas quand l'app revient de l'arrière-plan. Une édition programmée qui sortait
pendant que l'app dormait n'apparaissait qu'après un changement d'onglet :
contrôle D de la recette du chantier 13, même processus avant et après,
vérifié par son pid.

> Ce qui doit se relire « au retour » se branche sur les deux :
> `useFocusEffect` **et** `AppState` à `active`, abonnement retiré quand
> l'onglet perd le focus.

### Un tap hors de l'écran tombe sur le voisin

`idb ui tap` à une abscisse au-delà de la largeur de l'écran ne refuse rien :
le tap est ramené au bord, et touche l'élément qui s'y trouve. Le 16 septembre,
viser une pastille défilée hors champ a sélectionné sa voisine, et l'écran
suivant montrait un autre bento que celui demandé.

> **Taper au centre de la partie visible**, et refuser un élément dont il reste
> moins de 8 points à l'écran : faire défiler d'abord.

### Un test ajusté à une régression la protège

« Commence par ton film » était devenu « Commence par film » pendant la
généralisation du bouton aux éditions, et le test avait été modifié pour
accepter la nouvelle chaîne. La recette l'a vu, pas la suite de tests, qui
passait.

> Quand un refactor oblige à changer l'assertion d'un test existant, **l'ancienne
> assertion est la spécification** jusqu'à preuve du contraire. Changer le test
> demande une raison écrite, pas un rendu différent.

### `find … | head -1` installe n'importe quelle build

Pour installer « la » build du simulateur, `find DerivedData -name "*.app" |
head -1` a pris une build Release d'une session précédente, pointée sur un
proxy local. Aucun compte n'a été créé, mais la cible n'était plus celle
vérifiée.

> Installer par le **chemin exact** de la build qu'on vient de produire, puis
> contrôler son `app.config` et la clé de session, comme en §2, avant de lancer.

### Un rechargement complet peut rouvrir une modale comme écran racine

Après certaines modifications à chaud, Metro recharge tout le bundle, et
l'app peut revenir sur la modale de recherche **sans écran derrière** :
« Fermer » ne fait rien, et LogBox affiche `The action 'GO_BACK' was not
handled`. Ce n'est pas un défaut de l'app, mais une recette qui continue dans
cet état capture des écrans faux.

> Au premier `GO_BACK was not handled`, relancer l'app avant la suite.

### Reposer un état identique ne doit rien effacer

Le composer relit le bento courant à chaque retour sur l'onglet, et la
relecture reposait son jeu de cases. Poser un jeu de cases vidait les cases
remplies, ce qui est juste quand on change de bento et faux quand on repose le
même. Pendant qu'une écriture était en vol, `hydrate` ignorait ensuite l'état
distant, comme il le doit : **une case choisie à l'instant restait vide à
l'écran alors qu'elle était enregistrée en base**. Vu à la recette de la
proposition A, sur une case d'édition, en tapant vite.

Le défaut dépend du rythme : à la première recette, les écritures finissaient
avant la relecture, et rien ne se voyait. Reproduit ensuite dans un test du
store, en rejouant l'ordre des événements, avant d'être corrigé.

> **Une action qui efface ce qu'elle remplace compare d'abord.** Reposer la
> même valeur ne touche à rien ; l'effacement voulu, au changement de bento,
> devient une action explicite, `clearSlots`.

### Un fond sous un texte qui passe à la ligne prend toute la largeur

Sur React Native comme en CSS, une boîte ajustée à son texte prend **toute la
largeur permise dès que le texte passe à la ligne**, et non celle de sa plus
longue ligne. « TON VOYAGE / RÊVÉ » posait ainsi un pavé noir sur toute la
largeur de la case, deux tiers de vide à droite de « RÊVÉ ».

Aucune propriété ne rétrécit la boîte après la coupure. La coupe se calcule
donc avant de dessiner, avec les largeurs de la police, et la boîte reçoit la
largeur de la plus longue ligne, plus 2 % et un point de marge pour les écarts
de rendu. Une seule implémentation pour l'app, la page web et l'aperçu de lien :
`fitLabel`, dans le package partagé.

### Un mot plus large que sa colonne se coupe au milieu, sur iOS

Sur iOS, un mot plus large que la boîte de son texte ne rétrécit pas et ne
passe pas entier à la ligne : il se coupe entre deux lettres. Au chantier 27,
« Inconditionnel », le nom d'une médaille, sortait « Inconditionn » puis
« el » au SE, dans une colonne de 84 pt, quand il tenait au 17 Pro, à 93 pt.
La grille partait d'une largeur estimée, 81 pt ; mesuré au pixel sur la
capture du 17 Pro, le mot en faisait 88.

> **La largeur minimale d'une colonne vient du plus long mot qu'elle porte,
> mesuré à l'écran, pas estimé.** Puis un test parcourt toutes les largeurs,
> du SE au plus large, texte agrandi compris : `medalGrid`, dans
> `src/lib/achievements.ts`.

### Prouver qu'un rendu web n'a pas bougé

Pour montrer qu'un changement laisse le bento principal intact sur la page
web : extraire la liste des cases du HTML servi, remettre les fichiers
modifiés dans leur version du dernier commit, laisser le serveur de
développement recompiler, extraire de nouveau, remettre les fichiers, et
comparer à l'octet.

**Une comparaison identique ne prouve rien si l'ancienne version n'a pas été
servie**, par exemple si la recompilation n'a pas eu le temps de se faire.
Extraire donc dans le même geste une page **témoin**, qui elle doit différer :
la page d'une édition. Au chantier 13, la boîte du bento principal sortait
identique, 12 398 octets, pendant que celle de l'édition passait de 12 230 à
13 740 octets. Même méthode pour l'aperçu de lien, comparé au pixel : 0 pixel
différent pour le bento principal, et des différences limitées aux étiquettes
pour l'édition.

### Mesurer la landing dans le vrai WebKit d'iPhone : le Safari du simulateur

Le Safari du simulateur iOS est le moteur des iPhone, et il atteint le
`127.0.0.1` du Mac. Au 26 septembre 2026, la page publique d'un bento de la base
locale s'y mesurait au pixel, sans banc à compiler : landing en développement,
page publique branchée sur la base locale par `NEXT_PUBLIC_MOBILE_SUPABASE_URL`
et `MOBILE_SUPABASE_ANON_KEY` tirées de `supabase status -o env`, aucun `.env`
dans `apps/landing`, puis

```bash
npx next dev --hostname 127.0.0.1 --port 3102      # depuis apps/landing
xcrun simctl openurl <UDID> "http://127.0.0.1:3102/u/<pseudo>"
xcrun simctl io <UDID> screenshot --type=png /chemin/absolu/landing.png
```

La capture est en densité 3, comme celles de l'app. Chromium se contrôle à côté
par le panneau navigateur, en mesurant par `getBoundingClientRect` et
`measureText`.

### Un fichier `.env` de la landing pointe sur la production

`apps/landing/.env` porte les adresses et une clé service-role de la
production. Des variables passées au shell l'emportent sur lui, mais seulement
pour celles qu'on pense à passer. Pour une recette locale, le mettre hors
service, `mv .env .env.recette-hors-service`, lancer avec les seules variables
locales, et le remettre en place à la fin, comme celui de l'app.

### La base locale plante sur une fonction sans droit : l'image Postgres

Rencontré le 17 septembre 2026, au lot 1 du chantier 17. Après un
`supabase db reset --local` lancé depuis un worktree neuf, **tout appel d'une
fonction sans droit d'exécution fait planter Postgres** au lieu de répondre
`permission denied for function` :

```
server closed the connection unexpectedly
LOG:  server process (PID 317) was terminated by signal 11: Segmentation fault
```

Le processus serveur tombe, et Postgres redémarre toutes les connexions.

**La cause est l'image, pas la migration.** Mesuré sur des conteneurs vierges,
avec une fonction neuve et le rôle `anon` : les images `17.6.1.105`, `106` et
`111` plantent, la `17.6.1.167` répond normalement. Le coupable est
`supautils` 3.2.0, qui ajoute un conseil (« Grant the required privileges… »)
aux erreurs de droits et supposait l'objet refusé toujours une table. Corrigé
dans `supautils` 3.2.2 ([PR 190](https://github.com/supabase/supautils/pull/190),
dont le test rejoue exactement ce cas).

**La production n'est pas concernée** : elle tourne en `17.6.1.121`, qui
embarque `supautils` 3.2.2 d'après `nix/ext/supautils.nix` du dépôt
`supabase/postgres` à cette étiquette. Ne jamais le vérifier en production :
le test lui-même la ferait tomber si c'était faux.

**Pourquoi un worktree neuf.** La CLI choisit l'image d'après
`apps/mobile/supabase/.temp/postgres-version`, ignoré par git, donc absent
d'un worktree neuf : elle prend alors son image par défaut, `17.6.1.106` pour
la CLI 2.98.2. La parade, sans rien télécharger quand l'image est déjà là :

```bash
cd apps/mobile
docker images | grep supabase/postgres     # images disponibles
printf '17.6.1.167' > supabase/.temp/postgres-version
supabase stop
supabase start -x studio,logflare,vector,imgproxy,edge-runtime,realtime,mailpit,supavisor
supabase db reset --local
```

**Règle : avant de conclure qu'une migration plante la base, rejouer le cas sur
un conteneur vierge de la même image.** Si le conteneur vierge plante aussi,
c'est l'image.

### `pod install` échoue sur l'encodage, hors d'un terminal interactif

Rencontré le 17 septembre 2026, au lot 2 du chantier 17, en régénérant le projet
iOS par `npx expo prebuild --platform ios --clean` depuis un script :

```
Unicode Normalization not appropriate for ASCII-8BIT (Encoding::CompatibilityError)
```

CocoaPods lit le chemin du projet sans langue UTF-8 quand le shell n'en déclare
aucune, ce qui arrive dans un script ou un terminal non interactif. `prebuild`
laisse alors un dossier `ios` sans `MonBentoPop.xcworkspace`, et `xcodebuild`
échoue ensuite sur un workspace introuvable, loin de la vraie cause.

```bash
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
cd apps/mobile/ios && pod install
```

### `pg_net` abandonne à 3 secondes, et une route lente perd son travail

Rencontré le 23 septembre 2026, au lot 3 du chantier 17, en recettant le
battement de `pg_cron` contre un back-office en mode développement. La route
venait d'être recompilée, elle a mis 3 secondes à répondre, et `pg_net` l'a
abandonnée :

```sql
select status_code, timed_out, error_msg from net._http_response order by created desc limit 1;
-- sans statut · true · Timeout of 3000 ms reached
```

Le battement avait été noté, mais le travail prévu après la réponse, par
`after()`, n'a jamais tourné. Deux conséquences :

- **une route appelée par `pg_net` répond sans rien attendre**, et fait tout
  après la réponse, battement compris ;
- **en développement, préchauffer la route avant le passage de `pg_cron`**,
  par un appel au faux jeton qui la compile sans rien faire :

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:3101/api/push/tick \
  -H 'Authorization: Bearer faux' -H 'Content-Type: application/json' -d '{"type":"tick"}'
```

`pg_net` atteint le back-office local par `http://host.docker.internal:<port>`,
même quand `next dev` n'écoute que sur `127.0.0.1`. Ces secrets de coffre ne se
posent que dans la base **locale**, et `supabase db reset --local` les efface :
`check-push.sql` refuse de tourner tant qu'ils existent.

### Le back-office de recette dans une copie : lier `node_modules` et `packages`

La copie de `apps/admin` qui sert à la recette (sans `.env` de production, avec
une session simulée) doit lier `node_modules` **et** `packages` depuis le
worktree : la mise en page racine charge sa police par un chemin relatif,
`../../../../packages/brand/assets/fonts/`, et sans lui toutes les routes
répondent 500, API comprises.

Rencontré le 26 septembre 2026, au chantier 18 : les pages protégées créent
aussi le client Supabase auto-hébergé, celui des comptes du back-office
(`src/lib/supabase/server.ts`), qui lève sans `NEXT_PUBLIC_SUPABASE_URL` ni
sa clé : le tableau de bord répondait 500. Faire viser **la base locale** à
ces deux variables, jamais `supabase.bento-pop.com`, et bouchonner alors
`src/middleware.ts` : avec elles, il renvoie vers `/login` toute requête sans
utilisateur. La garde de lancement vérifie les deux cibles.

### Une image Docker se teste en la lançant, pas seulement en la construisant

Le 23 septembre 2026, l'image du back-office se construisait sans erreur, et
**chaque envoi de notification y aurait échoué** : le SDK d'Expo 6.1.0 relit son
`package.json` à chaque requête par un `createRequire` que webpack ne suit pas,
et la sortie autonome de Next ne l'embarquait pas. En développement, tout
marchait. Seul l'appel réel, dans le conteneur lancé contre la base locale, l'a
montré :

```
RequestFailed : Cannot find module '../package.json'
```

Corrigé par `serverExternalPackages: ['expo-server-sdk']` dans
`apps/admin/next.config.ts`. Pour construire et lancer l'image comme Coolify :

```bash
docker build -f apps/admin/Dockerfile -t bento-admin:recette \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=http://localhost:54331 \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=cle-factice \
  --build-arg NEXT_PUBLIC_ADMIN_URL=http://localhost:3300 .
docker run -d --name bento-admin-recette -p 127.0.0.1:3300:3300 \
  -e MOBILE_SUPABASE_URL=http://host.docker.internal:54331 \
  -e MOBILE_SUPABASE_SERVICE_ROLE_KEY=<clé de service LOCALE> \
  -e PUSH_WEBHOOK_TOKEN=<jeton local> bento-admin:recette
```

Depuis le même jour, `.dockerignore` écarte `apps/mobile/ios` et
`apps/mobile/android` : 8 Go ignorés par git mais envoyés à Docker depuis un
worktree, qui rendaient la construction locale impossible. Coolify part d'un
clone et ne les a jamais vus.

### `postgres` n'écrit pas dans l'historique de `pg_cron` sans numéro de passage

Pour éprouver une purge de `cron.job_run_details` dans un contrôle,
`insert … values (…)` échoue sur `permission denied for sequence runid_seq` :
seul le travailleur de `pg_cron` avance cette séquence. Donner un `runid`
explicite, négatif pour ne jamais croiser un vrai passage. La purge elle-même
ne fait qu'effacer, et n'en a pas besoin.

### Simuler une notification distante au simulateur iOS, sans clé APNs

`xcrun simctl push` livre au simulateur une notification distante, que
l'app reçoit comme d'Expo. Rencontré le 23 septembre 2026 au lot 4 du chantier
17 : les données doivent être sous la clé `body`, où `expo-notifications` les
lit pour une notification distante (`NotificationRecords.swift`).

```bash
cat > notif.json <<'JSON'
{
  "aps": { "alert": { "title": "Proposition validée", "body": "« Titre » est au catalogue : ta case est en ligne." }, "sound": "default" },
  "body": { "type": "item_moderated", "status": "validated", "itemId": "<uuid>" }
}
JSON
xcrun simctl push <UDID> com.bentopop.mobile notif.json
```

Trois pièges :

- **la bannière disparaît en quelques secondes** : la toucher aussitôt, sans
  capture entre l'envoi et le tap. Sinon le tap tombe sur ce qui est dessous,
  une icône de l'écran d'accueil par exemple ;
- **toucher la notification sur l'écran verrouillé n'ouvre pas l'app** dans le
  simulateur : repasser par l'écran d'accueil et la bannière ;
- sur Android, sans compte de service FCM, aucune notification distante ne se
  simule : le tap s'y recette avec le lot 0.

### L'émulateur Android reprend son instantané, app comprise

`emulator -avd Pixel_8` recharge l'instantané `default_boot`, et avec lui le
processus de l'app tel qu'il était ce jour-là : son ancien JavaScript, déjà
chargé, sans rien demander à Metro. Rencontré le 23 septembre 2026 : l'app
affichait l'état du 17 septembre, et aucune ligne « Android Bundled » n'était
apparue dans Metro. Avant toute recette :

```bash
adb shell am force-stop com.bentopop.mobile
adb shell am start -n com.bentopop.mobile/.MainActivity
# puis vérifier « Android Bundled » dans le journal de Metro
```

Même vigilance que pour la cible : un compte créé à ce moment-là doit
apparaître dans la base locale, et jamais en production.

### L'onglet que le panneau navigateur ouvre sur Metro est l'app, en version web

Lancer Metro par `preview_start` ouvre un onglet sur `localhost:8081`, qui
charge la **version web** de l'app. Elle s'ouvre, se connecte en anonyme et
crée un compte dans la base visée par Metro. Le 23 septembre 2026, c'était la
base locale : un compte de trop, et une énigme de plus. Fermer l'onglet aussitôt.

### Remettre une autorisation Android à « jamais demandée »

Android ne dit pas si une autorisation n'a jamais été demandée ou si elle a été
refusée pour de bon : `expo-notifications` le déduit, en partie d'un repère
qu'il garde dans les données de l'app. `pm revoke` suivi de
`pm clear-permission-flags … user-set user-fixed` ne suffit donc pas : l'app
continue de répondre « refusée ». Seul un effacement des données de l'app
rend l'état neuf, session et brouillon compris :

```bash
adb shell pm clear com.bentopop.mobile
```

### Mesurer une animation de moins d'une demi-seconde

Une capture fixe ne prouve pas un pouls de 230 ms. Filmer le simulateur, puis
mesurer l'élément image par image, avec un témoin voisin qui ne doit pas
bouger :

```bash
xcrun simctl io <UDID> recordVideo --codec=h264 --force tap.mov &   # arrêter par SIGINT
ffmpeg -ss 3.3 -t 1.6 -i tap.mov -vf "fps=60,crop=700:170:380:505" p%03d.png
```

puis compter les pixels sombres de chaque image (Python et Pillow). Le 23
septembre 2026 : la pastille de l'édition passait de 616 à 640 px et revenait,
quand la pastille voisine restait à 340 px sur les 77 images.

### Mettre le `.env` de production de côté, hors du suivi de git

Rencontré le 26 septembre 2026, au chantier 18 : renommé en
`apps/mobile/.env.hors-recette` pour la recette, le fichier **n'était plus
ignoré par git** : `apps/mobile/.gitignore` n'exclut que `.env` et une liste
fermée de variantes (`.env.local`, `.env.production`…). Un `git add -A`
l'aurait commité, clés comprises. Le ranger dans `.context/`, exclu du suivi
par `.git/info/exclude`, le temps de la recette, et le noter dans le document
de reprise : c'est ce qui permet de le remettre en place si la session
s'interrompt.

### Au simulateur, un tap instantané ne déclenche pas un `Pressable`

Rencontré le 26 septembre 2026 : les onglets répondaient, mais ni les cases de
la grille ni les cartes de la recherche. Un tap d'une durée de 0,15 seconde
les déclenche. Et une capture prise juste après un geste montre souvent
l'état d'avant la transition : en prendre une seconde avant de conclure que le
geste n'a rien fait.

### Clavier levé, le premier tap ne fait que le baisser

Sur iOS comme sur Android, dans la recherche d'une case : le premier tap sur
une carte baisse le clavier, le second choisit la carte. Enchaîner les deux,
sans quoi une suite de gestes se décale d'un cran : chaque geste tombe sur
l'écran d'avant.

### Le clavier du simulateur est en AZERTY

L'outil de simulateur envoie la position des touches d'un clavier QWERTY, et
le simulateur les lit en AZERTY : « Nantes » s'écrit « Nqntes ». Rencontré
le 26 septembre 2026. La disposition déplace aussi `q`, `z`, `w` et `m` :
choisir des mots sans ces lettres ni `a` (« Rennes », « Porto », « Berlin »),
ou vérifier le champ avant de valider. Sur Android, `adb shell input text` a
tapé « androidbento » tel quel.

### Une session survit à la remise à zéro de la base locale

Rencontré le 26 septembre 2026, au chantier 18 : après `supabase db reset
--local`, l'app garde la session de son ancien compte anonyme, dont le jeton
est encore accepté, alors que la base ne connaît plus le compte. Aucun compte
neuf ne se crée, et l'enregistrement de l'appareil échoue sur une clé
étrangère, visible dans Metro (`23503`, `push_tokens_user_id_fkey`) : le
compte n'existe plus. Repartir d'un compte neuf, c'est effacer les
données de l'app : `adb shell pm clear com.bentopop.mobile` sur Android ; sur
iOS, réinstaller la build de développement depuis une copie d'elle-même, sans
rien reconstruire :

```bash
APP=$(xcrun simctl get_app_container "$SIM" com.bentopop.mobile app)
cp -R "$APP" "$SC/MonBentoPop.app"      # $SC : le scratchpad de la session
xcrun simctl uninstall "$SIM" com.bentopop.mobile
xcrun simctl install "$SIM" "$SC/MonBentoPop.app"
```

C'est la même build, donc la même cible : la relire quand même dans
`EXConstants.bundle/app.config` (`extra.SUPABASE_URL`) avant de recetter.

### Recevoir pour de vrai une notification locale : avancer l'horloge de l'émulateur

Rencontré le 23 octobre 2026, au lot 5 du chantier 8 : le rappel d'un bento
prêt est une notification **locale**, programmée par le téléphone pour le
lendemain à 18 h. L'horloge du simulateur iOS suit celle du Mac et ne s'avance
pas. Celle de l'émulateur s'avance, mais pas par `adb` :
`cmd time_detector suggest_manual_time` est refusé au shell, faute de
`SUGGEST_MANUAL_TIME_AND_ZONE`. Par les Réglages :

```bash
adb shell settings put global auto_time 0      # l'heure devient modifiable
adb shell am start -a android.settings.DATE_SETTINGS
# Date, puis Heure : dépasser l'heure prévue, fenêtre comprise (une heure sur Android)
adb shell dumpsys notification --noredact | grep -A3 "pkg=com.bentopop.mobile"
adb shell settings put global auto_time 1      # l'heure revient, avant de toucher la notification
```

L'alarme part dès que l'heure la dépasse, et la notification reste dans le
volet. Rendre l'heure **avant** de la toucher, par précaution : un téléphone en
avance d'un jour tient son jeton de session pour expiré.

Sur iOS, la date programmée se lit dans le journal de SpringBoard, et
l'arrivée se simule par `xcrun simctl push`, données sous `body` comme
ci-dessus. Une annulation s'y lit aussi : « Remove 1 pending notifications by
identifier », puis « Load 0 pending notification dictionaries ».

```bash
xcrun simctl spawn <UDID> log show --last 2m --info --debug --style compact \
  --predicate 'process == "SpringBoard"' \
  | grep -E "identifier: ready-bento|has a trigger date|pending notification"
```

### Une vraie notification distante, de bout en bout, en local

Depuis le lot 5b du chantier 17, le 28 octobre 2026, le simulateur iOS et
l'émulateur Android reçoivent les vraies notifications d'Expo : la clé APNs et
le compte FCM sont dans les identifiants EAS, et `google-services.json` dans
l'app. La chaîne entière tourne sur ce Mac, sans rien toucher en production :

- la base locale, avec les deux secrets de coffre, `push_webhook_url` vers
  `http://host.docker.internal:<port>` et un `push_webhook_token` tiré au
  hasard dans un fichier ;
- le back-office en `next dev`, sans `NEXT_PUBLIC_SUPABASE_*` (jamais
  `supabase.bento-pop.com`), avec `MOBILE_SUPABASE_*` de la pile locale et le
  même `PUSH_WEBHOOK_TOKEN` : seules ses routes `/api/push*` servent ;
- une proposition validée comme le fait le back-office, la même écriture dans
  `items` (`status`, `validated_by`), donc le même déclencheur.

L'arrivée se mesure dans le journal de SpringBoard (« inserting notification
request » pour `com.bentopop.mobile`) et dans le volet d'Android
(`adb shell dumpsys notification --noredact`, `pkg=com.bentopop.mobile`) : 1,8
et 3,3 secondes après l'écriture, au 5b.

### Ce qu'Apple ou Google ont répondu : les accusés d'Expo

Un ticket accepté par Expo ne dit pas que la notification est arrivée. Son
accusé, si : il se lit sans jeton d'accès tant que la sécurité renforcée n'est
pas allumée, avec l'identifiant du ticket de `push_tickets` (jamais celui de
l'appareil).

```bash
curl -s https://exp.host/--/api/v2/push/getReceipts \
  -H 'Content-Type: application/json' -d '{"ids":["<ticket_id>"]}'
```

`BadDeviceToken` : le jeton n'est pas de l'environnement d'APNs où Expo l'a
envoyé. C'est ce que faisait le simulateur avant D29 du 17 : sans profil
d'approvisionnement, `expo-notifications` le déclarait en production.
`DeviceNotRegistered` : l'app est désinstallée ; au 5b, l'accusé l'a dit une
minute après la désinstallation sur Android, et le battement révoque
l'appareil quand il relit les accusés, 15 minutes après l'envoi. Python n'a
pas les certificats sur ce Mac : `curl` ou Node.

### Une boîte d'Android commence comme son bouton

« Allow Mon Bento Pop to send you notifications? », puis « Allow » : un
toucher sur le premier élément dont le libellé commence par « Allow » touche
le titre, et rien ne se passe. Viser le libellé exact, et le dernier qui le
porte, le bouton passant après le titre dans l'arbre d'`uiautomator`.

### Une build de debug Android sans dev client cherche Metro sur `10.0.2.2:8081`

Au lot 6 du chantier 35, aucun APK de développement récent n'existait : les
APK du banc du captcha sont des release, bundle embarqué, et l'APK de debug
du 26 novembre n'a pas le module de la page de vérification. Une build de
debug se construit depuis le worktree, en une dizaine de minutes :

```bash
cd apps/mobile   # EXPO_PUBLIC_SUPABASE_URL et _ANON_KEY de la pile locale exportées
./node_modules/.bin/expo prebuild --platform android --no-install
cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
  ANDROID_HOME=$HOME/Library/Android/sdk ./gradlew :app:assembleDebug
```

Elle n'a pas de dev client : au lancement, React Native cherche Metro sur
`10.0.2.2:8081` et non sur `localhost`, donc sans passer par `adb reverse`.
Écrire l'adresse du Metro de la recette dans les préférences de l'app, comme
le dit « Recetter à côté d'une autre session », puis `adb reverse` pour ce
port et celui de la pile. `pm clear` efface ces préférences avec le reste :
les réécrire après chaque remise à zéro, avant de relancer l'app.

### `uiautomator dump` : « could not get idle state »

Tant qu'une animation tourne, Popy qui se dandine à l'accueil, un `Spinner`,
le relevé échoue et ne rend rien. Couper les animations du système le temps
de la recette, Popy cessant alors de bouger :

```bash
for k in animator_duration_scale transition_animation_scale window_animation_scale; do
  adb shell settings put global $k 0; done
```

Et les remettre à `1` après.

### Ce que voit TalkBack : `uiautomator dump --compressed`

Le relevé ordinaire liste toutes les vues, y compris celles qu'on a retirées
de l'accessibilité : au chantier 35, le tampon d'un post apparaissait en
bouton cliquable « Invité de Bento Pop », alors que TalkBack ne s'y arrête
jamais (`importantForAccessibility="no-hide-descendants"`). `--compressed` ne
garde que les vues importantes pour l'accessibilité, celles que lit TalkBack :
c'est lui qui prouve qu'un élément se tait.

### TalkBack au clavier ne passe que par les éléments focalisables

`KEYCODE_TAB` mène d'un bouton ou d'un lien à l'autre, et saute les titres et
les textes, que le balayage lirait. Pour revenir en arrière :
`adb shell input keycombination KEYCODE_SHIFT_LEFT KEYCODE_TAB`, puis
`KEYCODE_ENTER` pour activer l'élément annoncé. Le texte d'une feuille se lit
alors dans `uiautomator dump --compressed`, pas dans les annonces.
