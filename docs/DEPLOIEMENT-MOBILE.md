# Déploiement de l'app mobile

> Comment envoyer une version aux stores sans repasser par App Store Connect
> ni le Play Console à la main. Écrit le 13 septembre 2026, alors que les
> envois se faisaient encore entièrement à la main.

---

## 1. Où en est l'automatisation

| Étape | Avant | Maintenant |
|---|---|---|
| Construire l'app | EAS Build | inchangé |
| Numéroter la build | EAS, automatique | inchangé |
| Envoyer au store | **à la main, deux consoles** | `eas submit` |
| Déclencher l'envoi | à la main | à la main, une commande |
| Modification purement JS | build + revue | `eas update`, appliqué au lancement suivant |

La numérotation était déjà bien réglée avant ce document, et c'est ce que les
gens ratent le plus souvent : `appVersionSource: remote` avec
`autoIncrement`. EAS tient le compteur de builds côté serveur, personne ne
touche jamais à `buildNumber` ni à `versionCode`, et deux machines
différentes ne peuvent pas produire le même numéro.

---

## 2. Ce qu'il faut avoir déposé une fois

Ces deux clés ne vivent **pas dans le dépôt**. Elles sont déposées chez EAS,
qui les utilise pour toi. `.gitignore` bloque les extensions correspondantes,
mais c'est un filet, pas le plan.

### 2.1 Clé d'API App Store Connect

Bien meilleure qu'un identifiant Apple avec mot de passe d'application : pas
de double authentification à retaper, et elle fonctionne depuis une machine
de CI.

1. App Store Connect → **Utilisateurs et accès** → **Intégrations** → **Clés**
2. Créer une clé avec le rôle **App Manager**
3. Télécharger le `.p8`. **Il n'est téléchargeable qu'une fois.**
4. Noter le *Key ID* et l'*Issuer ID* affichés à côté

Puis la déposer chez EAS :

```bash
cd apps/mobile
npx eas-cli credentials --platform ios
```

Le menu propose quatre entrées ; celle qui nous intéresse est
**« App Store Connect: Manage your API Key »**, et non « Build Credentials »,
qui concerne la signature de la build et non l'envoi. Puis choisir d'ajouter
une clé et coller le *Key ID*, l'*Issuer ID* et le chemin du `.p8`.

### 2.2 Compte de service Google

1. Play Console → **Configuration** → **Accès à l'API** → lier un projet Google
   Cloud, puis créer un compte de service
2. Dans Google Cloud, créer une **clé JSON** pour ce compte
3. Revenir au Play Console → **Utilisateurs et autorisations**, inviter le
   compte de service et lui donner **Release manager** sur l'application

```bash
cd apps/mobile
npx eas-cli credentials --platform android
```

Choisir **« Google Service Account »**, puis la gestion de la clé utilisée
pour l'envoi (« used for Play Store submissions »), et donner le chemin du
JSON téléchargé.

**Le rôle compte.** « Release manager » suffit et ne donne pas accès aux
finances ni aux données utilisateurs. Ne pas prendre « Admin » par facilité.

### 2.3 La clé de site du captcha (Turnstile)

Depuis la 2.0, l'app joint un jeton Cloudflare Turnstile, gratuit, aux deux
appels de l'authentification qui partent sans session : la création du compte
anonyme au premier lancement, et l'envoi d'un code de connexion
(`src/lib/captcha.ts`). Supabase le fait vérifier par Cloudflare une fois
« Captcha protection » allumé, ce qui n'arrive que le jour de la sortie (§3).

Le site Turnstile « Mon Bento Pop » existe depuis le 1er décembre 2026 dans le
compte Cloudflare de Clément : nom d'hôte `bento-pop.com`, l'origine que prend
la page embarquée dans l'app ; mode « Managed » ; pré-autorisation éteinte. Il
a deux clés :

- la **clé de site**, publique, lue par l'app : `0x4AAAAAAGbcbdlTiao3_joi`.
  Elle est dans les environnements `production` et `preview` d'EAS, en
  clair, comme l'adresse de Supabase : posée le 1er décembre 2026 ;
- la **clé secrète**, qui ne sort de Cloudflare que pour Supabase, le jour de
  la sortie. Jamais dans le dépôt, ni dans EAS.

À refaire seulement si la clé change :

```bash
cd apps/mobile
npx eas-cli env:create --environment production --environment preview --name EXPO_PUBLIC_TURNSTILE_SITE_KEY --value 0x4AAAAAAGbcbdlTiao3_joi --visibility plaintext
```

**Garde-fou.** `app.config.ts` arrête une build `production` dont
l'environnement n'a pas cette variable : une 2.0 sans jeton ne pourrait plus
créer de compte une fois le captcha exigé. Une mise à jour à distance la
reçoit par `--environment production` (§6), comme l'adresse de Supabase.

Sans la variable, en local, l'app n'envoie aucun jeton : la pile locale et
les scripts `check-*` marchent sans captcha. La recette du captcha est dans
[`RECETTE-MOBILE.md`](./RECETTE-MOBILE.md), « Recetter le captcha ».

---

## 3. Livrer une version

```bash
cd apps/mobile
pnpm release          # construit les deux plateformes ET envoie
```

C'est tout. La commande enchaîne `eas build --platform all --profile
production --auto-submit`.

Pour découpler, quand on veut regarder la build avant de l'envoyer :

```bash
pnpm build:prod       # construit seulement
pnpm submit:prod      # envoie la dernière build terminée
```

### Où atterrit la version

**iOS** : dans TestFlight. Le passage en revue pour l'App Store reste un
geste manuel dans App Store Connect, et c'est voulu : c'est le dernier point
où l'on relit la fiche avant publication.

**Android** : sur le canal **interne**, immédiatement, sans revue. On y teste,
puis on promeut vers la production depuis le Play Console.

Pour viser directement la production Android, il existe un second profil qui
dépose en **brouillon**, donc sans publier :

```bash
npx eas-cli submit --platform android --profile store --latest
```

Le brouillon est délibéré : on ne veut pas qu'une commande mal tapée mette
quelque chose en ligne.

### Le jour de la sortie : exiger le captcha

Supabase n'exige le jeton de Turnstile qu'une fois « Captcha protection »
allumé. Allumé plus tôt, il gênerait la 1.1 et la 0.1.0, qui n'en envoient
pas : un compte neuf ne s'y créerait plus. On l'allume donc **le jour où les
deux stores servent la 2.0.0**, avec l'invitation à mettre à jour (étape 9 de
l'ordre de sortie, `UX-29-RECETTE-DE-SORTIE.md` §3), **jamais avant**.

1. Tableau de bord Supabase → projet **« My Bento Pop »**
   (`ggjgktbcqumfxrixcdyx`) → **Authentication** → **Attack Protection**.
2. **Enable Captcha protection**, fournisseur **Turnstile by Cloudflare**.
3. **Captcha secret** : Clément y colle lui-même la clé secrète du site
   « Mon Bento Pop », copiée dans Cloudflare (Turnstile → Mon Bento Pop →
   Settings). **Save**.

Puis vérifier, sans rien créer :

- la 2.0 installée à neuf arrive sur l'accueil, et `auth.users` compte un
  compte anonyme de plus ;
- « J'ai déjà un compte » envoie bien le code ;
- une demande de code sans jeton est refusée. Avec `create_user: false` et une
  adresse sans compte, elle ne crée rien et n'envoie rien, captcha ou pas :

```bash
curl -s -X POST "https://ggjgktbcqumfxrixcdyx.supabase.co/auth/v1/otp" \
  -H "apikey: <clé anonyme du projet>" -H 'Content-Type: application/json' \
  -d '{"email":"verif-captcha@bento-pop.com","create_user":false}'
```

Attendu : un refus qui parle de captcha (« captcha verification process
failed » sur la pile locale). Sans captcha, la réponse serait `otp_disabled`.

Les comptes déjà ouverts dans la 1.1 et la 0.1.0 le restent : le
renouvellement d'une session ne passe pas par le captcha. **En cas de
souci**, plus aucun compte créé par la 2.0 par exemple, éteindre
« Captcha protection » rend aussitôt l'état d'avant ; la 2.0 continue
d'envoyer ses jetons, que Supabase ignore alors.

---

## 4. Ce qu'il faut savoir avant d'appuyer

**Un module natif impose une build.** Ajouter une dépendance qui contient du
code natif, `expo-haptics` par exemple, rend toute mise à jour à distance
inopérante : il faut passer par les stores et leur revue.

**Régler `app_config` après la mise en ligne.** `ios_latest_version` et
`android_latest_version` pilotent l'invitation à mettre à jour, et
`ios_min_version` / `android_min_version` le blocage dur. Ils ne bougent pas
tout seuls : tant qu'ils portent l'ancienne version, les deux mécanismes
dorment. Back-office → Configuration → Mobile.

**Le numéro de version doit dépasser celui déjà publié sur l'App Store.**
Apple refuse une version dont le numéro n'est pas supérieur au précédent, et
c'est ce qui a bloqué le 13 septembre 2026 : le store servait `1.1` alors que
le dépôt en était à `0.2.0`, et la build partie ce jour-là ne pouvait pas
sortir publiquement. Toujours vérifier avant de bump :

```bash
curl -s "https://itunes.apple.com/lookup?id=6768764158" | grep -o '"version":"[^"]*"'
```

Le Play Store n'a pas cette contrainte, seul le `versionCode` doit croître, et
EAS s'en charge.

**La version de l'app se change à la main** dans `app.json`, champ `version`.
Seul le numéro de build est automatique. Et comme `runtimeVersion` suit la
politique `appVersion`, changer la version **coupe** les mises à jour à
distance destinées à l'ancienne : c'est le comportement voulu, mais il faut
le savoir avant de bump.

**Vérifier ce qui va partir** :

```bash
pnpm store:versions   # numéros de build courants, iOS et Android
```

---

## 5. La recette avant envoi

Une build de production ne se comporte pas comme un `expo run`. Ce qui change,
et qui s'est déjà vu :

- LogBox n'existe pas : un `console.error` ne se voit plus à l'écran ;
- les performances diffèrent, la mesure de fluidité du chantier 2 n'a de sens
  que sur une build de production ;
- l'haptique ne se restitue ni sur simulateur ni sur émulateur.

Le mode d'emploi de la recette et ses pièges sont dans
[`RECETTE-MOBILE.md`](./RECETTE-MOBILE.md).

---

## 6. Les mises à jour à distance

Tout est en place et vérifié sur la configuration résolue : `expo-updates` en
dépendance, `updates.url` renseignée, canal `production` mappé sur la branche
`production`, et `runtimeVersion` en politique `appVersion`. **Une seule mise
à jour publiée**, le 13 septembre 2026, pour la runtime `0.2.0`, orpheline
depuis le passage en 1.2.0 (cf. la roadmap). Aucune ne doit viser la runtime
`2.0.0` avant la sortie store (chantier 29, D22).

```bash
npx eas-cli update --branch production --environment production --message "…"
```

**`--environment production` est indispensable** : c'est lui qui verse dans
le code publié les variables d'EAS, dont l'adresse de Supabase. Sans lui, et
sans ces variables dans l'environnement de la machine, l'app mise à jour la
perdrait.

### 6.1 Ce que ça permet, et ce que ça ne permet pas

| Type de changement | Mise à jour à distance |
|---|---|
| Libellé, couleur, mise en page, logique JavaScript | **oui**, en minutes |
| Requête, règle d'affichage, correctif de bug JS | **oui** |
| Nouvelle dépendance native (`expo-haptics`…) | **non**, build obligatoire |
| Icône, écran de démarrage, permissions, plugins | **non**, ce sont des réglages natifs |
| Changement de `version` | **non**, cela crée une nouvelle `runtimeVersion` |

### 6.2 Le délai : la mise à jour s'applique au lancement courant

Par défaut, `expo-updates` démarre sur le bundle en cache, télécharge en
arrière-plan, et n'applique qu'au **prochain** démarrage à froid. Depuis la
0.2.0, l'app ne s'en contente plus : elle vérifie au lancement, télécharge, et
recharge.

Le mécanisme, ses deux plafonds et ses chemins d'échec sont décrits dans
[`MISES-A-JOUR-APP.md`](./MISES-A-JOUR-APP.md). Ce qu'il faut en retenir ici :

- la vérification est plafonnée à **1500 ms** et se cache derrière un boot qui
  dure déjà 500 ms à 2 s, donc elle ne coûte rien la plupart du temps ;
- quand elle dépasse, l'app démarre quand même et l'on retombe **exactement**
  sur le comportement par défaut décrit ci-dessus. Le chemin d'échec est
  l'ancien comportement, pas une panne ;
- l'écran « Mise à jour » n'apparaît qu'au téléchargement, jamais à la
  vérification.

Conséquence pratique pour qui publie : une mise à jour à distance atteint les
gens **à leur prochaine ouverture de l'app**, pas à la suivante. C'est le
délai qui compte quand on corrige quelque chose en urgence.

### 6.3 La discipline à tenir, et le piège

**Bump `version` dans `app.json` dès que le natif change.** C'est la seule
règle à ne jamais oublier, et elle n'est protégée par rien. Elle est d'autant
plus tranchante depuis que la mise à jour s'applique au lancement courant : la
casse serait immédiate, pas différée d'une ouverture.

`runtimeVersion` suit la version. Si on ajoute une dépendance native sans
changer la version, une mise à jour à distance partirait vers des binaires
qui ne contiennent pas ce module natif : l'app plante à l'ouverture, chez tout
le monde, sans possibilité de correctif par le même canal. Avec le bump, les
anciens binaires ne voient simplement pas la mise à jour, ce qui est le
comportement voulu.

Deux réserves de fond :

- **Apple tolère** les mises à jour à distance pour des correctifs et du
  contenu, pas pour changer la nature de l'app. La règle est floue mais
  réelle ;
- une mise à jour à distance **ne passe par aucune revue, ni par la nôtre**.
  Il faut une discipline au moins égale à celle d'une livraison de store,
  sans quoi c'est le meilleur moyen de casser la production un vendredi soir.

---

## 7. Suite prévue

**Déclencher depuis un tag.** `git tag v0.2.0 && git push --tags` lance la
build et l'envoi. Demande un `EXPO_TOKEN` en secret GitHub, à créer depuis
expo.dev → Account settings → Access tokens. Non fait à ce jour.

**Fiche de store versionnée** (`eas metadata`). Descriptions, mots-clés et
captures décrits dans un fichier plutôt que saisis dans deux consoles.
Intéressant le jour où la fiche bougera souvent ; inutile avant.
