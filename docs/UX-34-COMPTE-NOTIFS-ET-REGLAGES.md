# Chantier 34 · Le compte, les notifications et les réglages, refaits

> Spécification écrite le 30 novembre 2026, à partir du dossier de la refonte
> versé dans [`docs/design-v2/`](./design-v2/LISEZMOI.md), l'export du 28
> octobre, et du code de `feat/ux-33-table-profils` (`3275b9f`, la PR #120,
> empilée sur la #119). Le canevas en ligne ne s'ouvre pas depuis la session de
> développement : l'export fait foi, tant que Clément ne signale pas d'évolution
> du canevas. Lectures seules en production ; ce chantier n'y écrit rien et n'a
> besoin d'aucune migration.
>
> **Arbitrages rendus le 30 novembre 2026 par Clément**, en QCM, D1 à D4 (§16),
> chaque fois l'option recommandée : **la pilule « Notifications » reste une
> étiquette décorative**, comme « Recherche » (D1 du 33) ; **les onze alertes du
> système sont remplacées**, les confirmations en `Dialog`, les erreurs en toast ;
> **les comptes bloqués restent dans Réglages**, une ligne par compte et
> « Débloquer » dessus ; **les nouvelles notifications sur le jaune doux**
> (`accent-soft`), sous « Nouveau », sans point rouge. D5 à D20 sont prises par la
> spécification. **Le 1er décembre, au lot 5**, D21, prise par la spécification : **sous une
> boîte, une feuille ou une route en modale, la notification reçue app ouverte reste au
> système**, comme avant ; validée par Clément le même jour.
>
> **Fait et recetté du 30 novembre au 1er décembre**, six lots (§14), sur
> `feat/ux-34-compte-reglages`, PR #124, fusionnée le 1er décembre ; DoD 12 sur 12 (§15).
>
> **26 écrans** : `a01` à `a11`, `n01` à `n05`, `g01` à `g10`. C'est le dernier
> chantier de la refonte : après lui, plus aucun écran de l'app n'est hors du
> design, et la sortie (13) peut commencer. Même sortie store unique que tous les
> chantiers, qui attend la refonte entière (D25 du 29) : rien ne part vers les
> téléphones à la fusion.

---

## 1. Ce que le design demande

Lu dans `docs/design-v2/` : le guide (`design-system/README.md`), les composants
`NotificationRow`, `Medallion`, `PopyPick`, `InAppNotice`, `Dialog`, `List`, `ListRow`,
`TextField`, `CodeField`, `Button`, leur dessin dans `code-source/src/index.jsx` et
`bundle.css`, et les 26 arbres (`ecrans/ecrans.json`). Mêmes PNG qu'au 33 : 804 × 1 748
pixels pour un iPhone 17 Pro de 402 × 874 points.

### 1.1 Garder et retrouver son compte

- **Garder son compte** (`a01` à `a03`) : la `TopBar` en ligne, le retour seul ; Popy
  « intello » de 88, penchée de 4 degrés ; « Garde ton compte » en `title-1` ; le texte
  en 17/24 ; le `TextField` « Adresse email », « ton@adresse.fr », et sous lui l'aide
  « Ton adresse ne sert qu'à garder ton compte… » ; « Recevoir un code », bouton plein,
  inactif tant que le champ est vide. Puis « Ton code », sans Popy : « Code envoyé à
  t•••@bento.test. Il est valable une heure. », le `CodeField`, « Garder mon compte », et
  deux boutons tertiaires centrés, « Renvoyer le code dans 57 s » et « Changer
  d'adresse ». Partout, 16 entre deux éléments, 16 de marge.
- **Compte gardé** (`a04`) : retour sur Réglages, la ligne « Compte gardé » et
  l'adresse masquée, le toast « Compte gardé ».
- **J'ai déjà un compte** (`a05` à `a08`) : pour un compte qui a publié, Popy « gêné »,
  « Le compte de ce téléphone, **@theo.pixel**, a déjà publié… », une précision en 15/21
  secondaire, « Le garder d'abord » et, en tertiaire rouge, « Le supprimer et
  continuer ». L'adresse (`a06`) et l'aide « Le brouillon de ce téléphone sera remplacé
  par ton compte. » ; le code (`a07`), « Retrouver mon compte » ; « Connexion… » en
  attente, les deux tertiaires inactifs (`a08`).
- **Reconnecte-toi** (`a09`, `a10`) : sans barre, 52 points d'espace en haut ; Popy
  « gêné », « Ta session a expiré sur ce téléphone… », « Recevoir un code », « Continuer
  sans compte » en tertiaire ; puis le code, « Retrouver mon compte », « Renvoyer le code
  dans 56 s », « Continuer sans compte ».
- **Se déconnecter** (`a11`) : sur Réglages, un `Dialog` Popy « content », « Se
  déconnecter ? », « Ton compte reste gardé : un code à t•••@bento.test suffira pour le
  retrouver. », « Se déconnecter » puis « Annuler ».

### 1.2 Les notifications

- **App ouverte** (`n01`, `n02`) : l'`InAppNotice` en haut de l'écran, l'icône de l'app,
  « Proposition validée », « maintenant », « « Ponyo » est au catalogue : ta case est en
  ligne. », sur le composer comme sur un autre onglet. Le guide : 4 s en haut de
  l'écran, app ouverte ; app fermée, la notification du système.
- **App fermée** (`n03`) : le volet du système, inchangé. Ses trois textes, « Proposition
  validée », « Proposition non retenue » et « Nouvelle édition », sont déjà ceux que le
  back-office envoie (`apps/admin/src/lib/push/content.ts`, testé).
- **Quoi de neuf ?** (`n04`) : la `TopBar` au grand titre et la pilule « Notifications »
  et sa cloche (D1) ; le sur-titre « Plus tôt » ; une **`NotificationRow`** par sujet : le
  **`Medallion`** de 44 (l'avatar d'un compte, un cœur sur `ume-300`, une coche sur
  `wasabi-300`, la Popy d'un succès sur sa teinte, son trophée en coin), la phrase en
  15/20, les pseudos et le nom d'un succès en gras, l'heure à la suite, « · il y a
  44 min », en `text-tertiary`. Ni carte ni filet : 12 points au-dessus et au-dessous
  de chaque ligne.
- **Vide** (`n05`) : l'`EmptyState`, Popy « content », « Ici arrivent les likes, les
  commentaires et les abonnés de ton bento. », « Compose le tien ».

### 1.3 Les réglages

- **Réglages** (`g01`) : la `TopBar` au grand titre et le retour ; des `List` à en-tête :
  « À propos » (Crédits & attributions, Politique de confidentialité, Conditions
  d'utilisation, Exporter mes données), « Notifications » (« Mes items » et « Les
  éditions », deux interrupteurs, et en pied « Réglé sur ce téléphone. »),
  « Confidentialité » (six interrupteurs, chacun son icône, son titre et sa
  description). Au défilement (`g02`), la barre en ligne, « Réglages » et un filet.
- **Le compte** : anonyme (`g02`), « Compte », « Garder mon compte », le pied « Pour le
  retrouver sur un autre téléphone, ou après une réinstallation. », puis une liste sans
  en-tête, « J'ai déjà un compte » et « Retirer mon bento du fil » ; gardé (`g03`),
  « Compte gardé » et l'adresse masquée à droite, « Se déconnecter », « Retirer mon bento
  du fil ». Enfin, seule dans sa liste, « Supprimer mon compte » en rouge, la conséquence
  en pied.
- **Sans bento** (`g04`) : ni Confidentialité ni retrait du fil.
- **Valider mes abonnés**, allumé (`g05`) : la note « Les demandes t'attendent en tête de
  tes abonnés. L'éteindre les accepte toutes. »
- **Exporter mes données** (`g06`) : la ligne devient « Export en cours… » et son
  attente, puis la feuille de partage du système.
- **Retirer mon bento du fil** (`g07`) et **Supprimer mon compte** (`g08`) : des `Dialog`
  Popy « gêné » ; « Retirer » puis « Annuler » ; « Supprimer » en rouge puis
  « Annuler ».
- **Modifier le profil** (`g09`) : le grand titre ; « Ton Popy », six **`PopyPick`** sur
  trois colonnes, la choisie cerclée d'encre et de jaune, sa coche ; « Ton nom », le
  `TextField` « Facultatif », « 0 / 30 », l'aide ; « Enregistrer le nom » en secondaire ;
  « Tes réseaux », Instagram et TikTok, leur « @ » devant. Le cadre coupe l'écran après
  TikTok (D7).
- **Crédits** (`g10`) : le grand titre, « Mon Bento Pop · v2.0.0 » dessous ; « Légal » et
  « Sources de données », des lignes qui sortent de l'app, chaque source en gras et son
  explication.

## 2. Ce que le code dit

- **Le compte** : `app/account/keep.tsx` (181 lignes), `sign-in.tsx` (191) et
  `reconnect.tsx` (144), leurs pièces dans `src/components/account/AccountParts.tsx`
  (328) : la pastille retour, le titre en Extenda, le champ blanc cerclé, le champ du code
  et son focus redemandé sur Android, le compte à rebours (`useResendCountdown`). Le code
  se vérifie de lui-même au sixième chiffre. `AccountResponder` mène à « Reconnecte-toi »
  quand la session d'un compte gardé est perdue (D6 du 28). Deux `Alert.alert` :
  « Supprimer @… ? » et « Continuer sans compte ? ».
- **Les réglages** : `app/settings.tsx` (539), `NotificationSettings` (192), ses états
  (prêt, à demander, coupé par le système, indisponible, un type coupé par Android),
  `PrivacySettings` (156), six interrupteurs dont quatre portent une note éteints et un
  allumé ; `SettingSwitch`, `SectionTitle`, `YellowBg`, Extenda et Bungee en dur. La liste
  des comptes bloqués et « Débloquer » (D4 du 33). Sept `Alert.alert` : trois
  confirmations (retirer du fil, se déconnecter, supprimer) et quatre erreurs.
- **Modifier le profil** : `app/profile/edit.tsx` (757) : le Popy enregistré au tap, le nom
  (30 caractères), les réseaux (un seul bouton pour les deux) et **le pseudo**, une fois
  tous les 30 jours, sa disponibilité lue 350 ms après la frappe, que la maquette ne montre
  pas (D7). Un `Alert.alert` : « Passer à @… ? ».
- **Les crédits** : `app/credits.tsx` (327) : la version et le numéro de build, « Légal »,
  cinq sources, Wikidata comprise, « Polices » (Fredoka, Bungee, Extenda), une phrase de
  pied.
- **Notifs** : `app/(tabs)/notifications.tsx` (409) : `TopChip` « NOTIFICATIONS », le
  titre en Extenda, des cartes cerclées, les nouvelles sur fond jaune avec un point rouge
  sous « Nouveau », puis « Plus tôt ». Onze sortes de lignes (`lib/notifications.ts`,
  testé), leur cible, la date de lecture et la pastille de l'onglet (D8, D9 du 24), les
  pages.
- **App ouverte** : `push-runtime.ts` demande au système sa bannière, son son et sa liste
  (D23 du 17) ; le composer relit ses cases à une modération reçue
  (`onItemModeratedReceived`). Quatre sortes de notifications peuvent arriver : un item
  validé ou fusionné, un item refusé, une édition, le rappel d'un bento prêt, programmé
  par le téléphone (D11 du 8). `InAppNotice` existe depuis le 30 (lot 4), au catalogue
  seulement.
- **Une autre alerte** : `app/onboarding/terms.tsx`, l'erreur à l'acceptation des règles
  (`p02`, refait au 31). **Onze `Alert.alert` en tout dans l'app** : six confirmations,
  dont trois que la maquette dessine, et cinq erreurs.
- **Le design system** a `List`, `ListRow` (icône, description, note, valeur, interrupteur,
  attente, lien sortant, ton rouge), `TextField`, `CodeField`, `Button` (secondaire,
  tertiaire, tertiaire rouge, attente), `Dialog`, `Toast`, `InAppNotice`, `EmptyState`,
  `Skeleton`, `AccountRow`, `Popy`, `TopBar` (grand titre, sous-titre, pilule, filet).
  **Il lui manque `NotificationRow`, `Medallion` et `PopyPick`**, les trois derniers de la
  famille sociale.
- **Deux tests lisent les sources** : `font-scaling.test.ts`, où ne restent que les écrans
  du 34 depuis le lot 7 du 33, et `accessibilite.test.ts` (les sections des réglages, leurs
  rôles). Ils se réécrivent avec les écrans (D19 du 33).
- **En production**, le 30 novembre, en lecture : 90 comptes, aucun blocage, aucune date de
  lecture des notifications, aucune Popy choisie. Ces fonctions attendent la 2.0.

## 3. Le périmètre

- **Les 26 écrans**, sur le dessin du dossier ; `n03` est au système, seuls ses textes se
  vérifient.
- **La logique ne bouge pas** (D5) : les codes, leur délai, la bascule de compte, la
  session perdue, l'export, le retrait du fil, la suppression, les interrupteurs et leurs
  écritures, le profil et ses règles, la zone de notifications, sa lecture et sa
  pastille.
- **La notification reçue app ouverte** passe à `InAppNotice` (D6).
- **Le dernier écran d'avant refait**, Bungee et les primitives d'avant partent avec leur
  dernier emploi (D13 du 30, D11 ici).
- **La page web ne bouge pas** (D1 du 32).

## 4. Les composants (D12, D20)

- **`Medallion`** : 44 de diamètre, un contour intérieur d'encre de 2. `like`, un cœur
  plein sur `ume-300` ; `validated`, une coche sur `wasabi-300` ; `refused`, une croix
  sur `neutral-100` ; `edition`, une étincelle sur `yolk-300` ; icônes de 22, à l'encre.
  `achievement`, la Popy du succès sur sa teinte, à 84 % du disque, et en coin un trophée
  plein de 12 dans un rond de 20 sur `yolk-300`, cerné d'encre et du fond de l'écran.
  Sinon, l'`Avatar` du compte, sa Popy et sa teinte (D18 du 33).
- **`NotificationRow`** : le médaillon, puis la phrase en 15/20, 2 points plus bas, les
  morceaux forts en 600, l'heure à la suite, « · il y a 44 min », en `text-tertiary`.
  12 points en haut et en bas, 16 sur les côtés, 12 entre le médaillon et la phrase. Une
  ligne qui mène quelque part est un bouton ; elle se lit d'une traite, la phrase puis
  l'heure, comme aujourd'hui (D20 du 24).
- **`PopyPick`** : un disque de 84 sur `bg-surface`, un contour `border-default` de 1,5 ;
  choisi, un contour d'encre de 3, un anneau `accent` de 4 et la coche de 26 en bas à
  droite. La Popy à 82 % du disque, la « diable » à 100 % ; le nom en 14/18, Fredoka 500,
  600 une fois choisi. Les six sur trois colonnes, 16 entre deux lignes, 8 entre deux
  colonnes.
- **Leurs règles pures, testées** : le dessin de chaque médaillon, l'heure collée au dernier
  mot, les colonnes du choix aux grandes tailles ; le médaillon de chaque sorte de ligne
  (D12) vient avec Notifs, au lot 5. La page `Social` du catalogue les montre, leurs états
  compris.

## 5. Le compte (D2, D10, D16, D18)

- **Les trois écrans du compte** passent au design, leur logique intacte (D5) : `Screen`,
  la `TopBar` en ligne, la `Popy` de 88 où la maquette la met, le `title-1`, le texte en
  17/24, le `TextField` et son aide, le `CodeField`, le `Button` plein et les tertiaires.
  `AccountParts` part (D11).
- **Les erreurs** se lisent sous leur champ, dans le `TextField` (`error`), et se disent au
  lecteur d'écran ; après une adresse déjà prise, « J'ai déjà un compte » reste en
  tertiaire (D10).
- **Les attentes** : « Envoi… », « Vérification… » et « Connexion… » dans le bouton en
  attente (`a08`) ; « Renvoyer le code dans 57 s », puis « Renvoyer le code ».
- **« Compte gardé »**, ouvert par un lien profond sur un compte déjà gardé, garde son
  texte, au dessin de l'écran (D8).
- **Les deux confirmations** que la maquette ne dessine pas, « Supprimer @… ? » et
  « Continuer sans compte ? », passent en `Dialog` (D2, D18).

## 6. Les réglages (D2, D3, D8, D9, D13, D15)

- **L'écran** : `Screen`, la `TopBar` au grand titre et le retour ; au défilement, la barre
  en ligne, son titre et son filet (D9). Les sections dans l'ordre de la maquette (D15) :
  « À propos », « Notifications », « Confidentialité », les comptes bloqués (D3),
  « Compte », une liste sans en-tête, « Supprimer mon compte » seul.
- **Chaque ligne** prend l'icône de la maquette (D13) ; les deux pages web s'ouvrent comme
  des liens, le reste comme des boutons, comme aujourd'hui.
- **Notifications** : les deux interrupteurs en `ListRow`, « Réglé sur ce téléphone. » en
  pied. Les états que la maquette ne dessine pas (D8) : à demander, « Activer les
  notifications » ; coupé par le système, « Ouvrir les réglages », qui sort de l'app ;
  indisponible, la phrase d'aujourd'hui en pied ; un type coupé par Android, sa note sous
  l'interrupteur.
- **Confidentialité** : les six interrupteurs en `ListRow`, leur note quand elle
  s'applique (D8). « Valider mes abonnés » et « Afficher mes réseaux » restent derrière
  leur interrupteur de fonctionnalité.
- **Les comptes bloqués** (D3), s'il y en a : une `List` « Comptes bloqués » entre
  Confidentialité et Compte, une `AccountRow` par compte, sa Popy et son @pseudo,
  « Débloquer » sur la ligne comme « Retirer » chez les abonnés, le toast « @… débloqué »,
  et la phrase d'aujourd'hui en pied. Pour la Popy, la relecture des pseudos lit aussi
  l'avatar, dans la même requête.
- **Compte** : `g02`, `g03` et `g04`, selon que le compte est gardé et qu'il a un bento en
  ligne ; « Supprimer mon compte » reste pour un compte sans bento (D7).
- **Les attentes** : « Export en cours… » et son attente (`g06`), « Retrait en cours… »,
  « Déconnexion… » et « Suppression… » dans leur ligne.
- **Les confirmations** : `g07`, `g08`, `a11` en `Dialog`, leurs textes d'aujourd'hui (le
  nom du bento retiré quand le compte en a plusieurs, l'adresse dans la suppression d'un
  compte gardé). Les quatre erreurs passent en toast (D2).

## 7. Modifier le profil et les crédits (D7, D20)

- **Modifier le profil** : `Screen`, la `TopBar` au grand titre ; « Ton Popy » et ses six
  `PopyPick`, enregistrés au tap comme aujourd'hui ; « Ton nom » en `TextField`, son
  compteur et son aide, « Enregistrer le nom » ou « Retirer le nom » en secondaire ;
  « Tes réseaux », deux `TextField` au « @ » devant.
- **Sous le pli** (D7) : l'aide des réseaux et « Enregistrer tes réseaux » ; « Ton pseudo »,
  le `TextField` au « @ » devant, l'adresse `bento-pop.com/u/…` en aide, le compteur sur
  20, la disponibilité en aide ou en erreur, « Changer de pseudo » en secondaire ; bloqué,
  le pseudo en lecture et « Prochain changement possible le… ». « Passer à @… ? » passe en
  `Dialog` (D2, D18).
- **Les crédits** : `Screen`, la `TopBar` au grand titre et son sous-titre, la version et le
  numéro de build ; « Légal » en lignes sortantes ; les sources en gras, leur explication,
  Wikidata comprise ; « Polices » : Fredoka et Extenda, Bungee partant (D11) ; la phrase de
  pied.

## 8. Notifs (D1, D4, D8, D12)

- **L'onglet** : `Screen`, la `TopBar` au grand titre, « Quoi de neuf ? », la pilule
  « Notifications » en étiquette décorative, sans rôle et cachée aux lecteurs d'écran
  (D1 : l'action `label` de `TopBar` prend une icône) ; les sur-titres « Nouveau » et
  « Plus tôt », chaque nouvelle ligne sur `accent-soft`, sans point rouge (D4) ; une
  `NotificationRow` par ligne de la zone, son médaillon (D12) et sa cible d'aujourd'hui.
  Le tirage pour rafraîchir et les pages restent.
- **Les états** (D8) : sans profil, `n05` ; au chargement, le `Skeleton` « list » ; une
  erreur, l'`EmptyState` Popy « gêné » et « Réessayer », son texte d'aujourd'hui ; rien de
  neuf, l'`EmptyState` et son texte d'aujourd'hui, sans bouton.
- **La date de lecture, la pastille de l'onglet, la relecture à chaque arrivée** ne
  changent pas (D5).

## 9. La notification reçue app ouverte (D6)

- **App ouverte, l'app la montre elle-même** : l'`InAppNotice` en haut, son titre et son
  texte, 4 s ; la toucher mène où mène le tap de la notification ; la glisser vers le haut
  la ferme. Une nouvelle remplace celle qui est à l'écran.
- **Le système ne la montre plus en bannière, ni ne sonne**, app ouverte ; elle reste dans
  son centre de notifications. Les quatre sortes sont concernées ; le composer relit
  toujours ses cases à une modération.
- **App fermée** (`n03`), rien ne change.

## 10. Les confirmations et les erreurs (D2, D18)

- **Une confirmation** est un `Dialog` du design : une Popy (celle de la maquette, sinon
  celle de D18), le titre et le texte d'aujourd'hui, l'action qui engage en premier, en
  rouge si elle détruit, « Annuler » en dernier ; la boîte garde le focus, et ce qu'elle
  lance attend qu'elle soit sortie (`onHidden`, lot 5 du 33).
- **Une erreur** est un toast `danger`, son texte d'aujourd'hui (« Export impossible »
  devient la phrase seule).

## 11. Ce que le 34 ne fait pas

- **Le sombre**, après la sortie (D1 de la refonte).
- **La page web et l'aperçu de lien** (D1 du 32).
- **Changer l'adresse d'un compte gardé** (D15 du 28).
- **Le volet du système** (`n03`) et les textes des notifications, déjà justes.

## 12. Tests

- **Les règles pures** des trois composants, sans `react-native`, sous `node:test`.
- **La logique** garde ses tests ; aucun ne change de sens.
- **`font-scaling.test.ts` et `accessibilite.test.ts`** se réécrivent avec les écrans
  (D19).
- **Un garde** : plus aucun `Alert.alert` dans l'app (D2), vérifié par un test qui lit les
  sources.
- **Le catalogue** montre les trois composants, leurs états, à 100, 130 et 200 %.

## 13. Recette

Au simulateur iPhone 17 Pro, au simulateur iPhone SE et à l'émulateur Pixel 8, sur la pile
locale, avec un compte anonyme, un compte gardé et un compte sans bento.

- **Les 26 écrans contre leur PNG**, à 100 % au 17 Pro, en tolérant la police du système
  (D14 du 30) et les écarts écrits ici ; à 130 et au-delà de 200 %, jusqu'à l'iPhone SE,
  rien de coupé.
- **Les parcours** : garder un compte (le code lu dans Mailpit sans être affiché), se
  déconnecter, le retrouver, une session perdue et « Continuer sans compte » ; « J'ai déjà
  un compte » d'un compte qui a publié ; exporter, retirer du fil, supprimer un compte ;
  chaque interrupteur ; débloquer ; changer de Popy, de nom, de réseaux et de pseudo ; une
  notification reçue app ouverte, sur le composer et sur un autre onglet, et son tap.
- **Les états** : chargement, vide, erreur, hors connexion ; les notifications refusées
  par le système.
- **Les lecteurs d'écran** : les arbres relus aux deux plateformes, dans l'ordre de
  lecture ; la pilule « Notifications » ne se dit pas (D1).
- **Les autres écrans**, La table, Trouver, le composer, les profils, les listes et les
  feuilles, contre la base du 34 : identiques au pixel.
- **La CI rejouée en local**.
- **La part du 29** : la notification reçue app ouverte et la feuille de partage de
  l'export sur de vrais téléphones, les vrais mails, la voix des écrans du 34.

## 14. Les lots

1. **Les composants** : `NotificationRow`, `Medallion`, `PopyPick`, leurs règles, la page
   au catalogue. Aucun écran ne change.
2. **Le compte** : `a01` à `a03`, `a05` à `a10`, les deux confirmations de D2.
3. **Les réglages** : `g01` à `g08`, `a04`, `a11`, les comptes bloqués (D3), trois
   confirmations et quatre erreurs.
4. **Modifier le profil et les crédits** : `g09`, `g10`.
5. **Notifs** : `n04`, `n05`, puis `n01`, `n02` (D6), et les textes de `n03`.
6. **La recette** du §13, les retraits (D11), le dernier `Alert.alert` (D2), la roadmap et
   la part du 29.

Comme aux 32 et 33, un compte rendu à la fin de chaque lot, et le feu vert de Clément avant
le suivant.

### 14.1 Lot 1 · fait le 30 novembre 2026

- **Les trois composants** dans `src/design/social/` : `Medallion`, `NotificationRow`, et
  `PopyPick` avec sa grille, `PopyPicks`. Leurs règles pures, testées (`social-rules.ts`) :
  le dessin de chaque médaillon (`medallionDrawing`), ce que lit le lecteur d'écran d'une
  ligne (`notificationRowLabel`), l'heure à la suite de la phrase (`notificationTimeText`),
  les colonnes du choix (`popyPickColumns`). Le médaillon de chaque sorte de ligne (D12)
  vient avec Notifs, au lot 5.
- **L'heure ne se coupe pas** : le dossier la garde d'un bloc (`white-space: nowrap`),
  l'espace qui l'ouvre compris, si bien qu'elle reste collée au dernier mot de la phrase,
  « Premier / bento · il y a 44 min » (`n04`). Des espaces insécables font de même à la
  taille par défaut ; dès 130 %, ils redeviennent sécables, le bloc ne tenant plus sur une
  ligne sans couper un mot (D24 du 30). Relevé contre l'aperçu, corrigé.
- **Une nouvelle notification** (D4) sur `accent-soft`, son texte en `on-accent-soft` ; le
  liseré du trophée d'un succès reprend le fond sous le médaillon (`surface`), sans quoi il
  ferait une bague claire sur le jaune.
- **Le choix de Popy** est un groupe de boutons radio (D20) : « Popy gêné, sélectionné ». Le
  contour passe sous la Popy et la coche par-dessus, coupée par le disque, comme le dessin.
- **Un défaut trouvé par la CI locale et corrigé** : `PopyPick` posait le rôle `radio` et
  l'état `checked` en dur, que React Native lit en anglais sur iOS (« radio button,
  checked ») ; `accessibilite.test.ts` l'a refusé (D18 du 30). Il passe par `radioA11y`,
  comme `RadioRow` : sur iOS, un bouton au trait « sélectionné », lu sans un mot d'anglais ;
  au Pixel, un vrai bouton radio, coché pour la Popy choisie ; les deux relus à l'arbre.
- **L'étiquette décorative de `TopBar`** prend une icône (D1) : avec la cloche, elle se
  dessine comme la pilule de l'aperçu, au pixel près (une capture de chaque, 0 pixel
  d'écart), sans rôle ni action ; sans icône, « Recherche » de Trouver ne change pas.
- **Contre les aperçus du dossier**, à l'échelle 1 au 17 Pro (`?only=`) : les médaillons
  à 44 de diamètre et 14 d'écart, au point près, la Popy et le trophée en place ; les
  lignes, le médaillon à 16, la phrase à 72, 68 points d'une ligne à l'autre, les retours à
  la ligne de l'aperçu, hors police (D14 du 30) ; le choix, des disques de 84 dans des
  colonnes de 108, la Popy à moins d'un point de l'aperçu, mesurée dans son disque.
- **Aux grandes tailles**, au SE au-delà de 200 % et au Pixel 8 à 2,0 : les phrases et leur
  heure vont à la ligne entre deux mots, les noms des Popy sur deux lignes (« Popy /
  content »), trois colonnes gardées ; rien ne se coupe.
- **Au catalogue**, la page `Social` : les contenus des aperçus, puis deux nouvelles et un
  refus à la raison longue, et les six Popy de `g09`, qui se touchent. La page `Structure`
  montre l'étiquette à la cloche.
- **Aucun écran ne change**, prouvé au pixel contre la base du 34, la tête du 33 (`3275b9f`),
  copiée hors du dépôt et servie par le même Metro, deux séries de chaque côté, aux trois
  appareils : le composer, La table, Trouver, Notifs, le profil, les réglages, les crédits, la
  page d'un compte, une édition et la recherche d'une case. La seconde série de la base est
  identique au pixel à la seconde de la tête, hors deux écarts du 17 Pro qui ne tiennent pas
  au code : une heure relative de Notifs, passée de « il y a 3 h » à « il y a 4 h » entre les
  séries, et la phase du curseur qui clignote dans la recherche d'une case. La première série
  de la base a pris au Pixel la page d'un compte en plein chargement, et le bruit connu des
  photos du composer.
- **La CI rejouée en local** sur l'arbre du lot 1, sans cache : verte, lint et typage 8 sur
  8, tests (mobile 1 096, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65 ; la
  première passe avait trouvé le défaut d'accessibilité ci-dessus.

### 14.2 Lot 2 · fait le 30 novembre 2026

- **Les trois écrans du compte au design** (`app/account/keep.tsx`, `sign-in.tsx`,
  `reconnect.tsx`), leur logique intacte (D5) : `Screen`, la `TopBar` au retour seul, ou 52
  d'espace sans retour pour « Reconnecte-toi » (D16) ; Popy de 88 penchée de 4 degrés,
  « intello » pour garder son compte, « gêné » pour un compte qui a publié et pour une
  session perdue ; le `title-1` et le texte en 17/24 ; le `TextField` « Adresse email » et
  son aide ; le `CodeField` en six cases ; le bouton plein, et ses attentes « Envoi… »,
  « Vérification… », « Connexion… » (D10, `a08`) ; sous lui, les tertiaires « Renvoyer le
  code dans 57 s », « Changer d'adresse », « Continuer sans compte », et « Le supprimer et
  continuer » en rouge. Une pièce commune, `AccountScreen`, remplace `AccountParts`, retiré
  (D11) ; le compte à rebours du renvoi et le focus du code redemandé sur Android passent
  dans `lib/use-resend-countdown.ts`, sans changer.
- **Les erreurs sous leur champ** (D10) : l'adresse dans le `TextField`, le code dans le
  `CodeField`, dites au lecteur d'écran ; l'envoi refusé de « Reconnecte-toi » sous son
  bouton, et dans son indication. Après une adresse déjà prise, « J'ai déjà un compte » en
  tertiaire, sous le bouton.
- **Les deux confirmations en `Dialog`** (D2, D18) : « Supprimer @… ? », Popy « gêné »,
  « Supprimer et continuer » en rouge, le retour haptique d'avertissement à l'ouverture ;
  « Continuer sans compte ? », Popy « content ». Ce qu'elles lancent attend que la boîte soit
  sortie (`onHidden`, lot 5 du 33). Deux `Alert.alert` de moins sur onze ; restent ceux des
  réglages, du profil à modifier et des règles de l'accueil.
- **Les états que la maquette ne dessine pas** (D8) : « Compte gardé », ouvert sur un compte
  déjà gardé, au dessin des autres étapes, Popy « content » ; l'aide du brouillon, seulement
  quand le téléphone en a un, comme aujourd'hui.
- **Un défaut trouvé et corrigé** : d'une étape à l'autre, React réemployait la vue du titre
  « Reconnecte-toi » pour le texte « Code envoyé à… », que l'arbre d'accessibilité lisait
  alors comme un titre. Chaque étape pose sa clé, ses vues sont neuves ; relu à l'arbre, un
  texte. Le 28 avait vu le même recyclage garder l'espacement d'un champ.
- **Contre les maquettes** : `a01`, `a03`, `a05` et `a07` au 17 Pro, à un ou deux points près,
  hors les données (l'adresse masquée, le pseudo, le compte à rebours) et le champ que la
  maquette montre actif ; `a09` et `a10` au SE, mis à l'échelle. Les textes de la maquette,
  apostrophes courbes comprises.
- **Les parcours**, sur la pile locale. Au SE, une session refusée pour de bon (ses sessions
  effacées en base, la session rangée donnée pour expirée) mène à « Reconnecte-toi » ; la
  boîte de « Continuer sans compte » s'ouvre et se referme ; le code demandé, collé depuis
  Mailpit sans être affiché, retrouve le compte, une session de nouveau en base. Au 17 Pro,
  une adresse de test mène au code de « Garder mon compte » ; « Le supprimer et continuer »,
  sa boîte, puis l'adresse une fois la boîte sortie, et le code demandé pour le compte du SE.
  Le 17 Pro reste anonyme, son adresse en attente effacée en base.
- **Aux grandes tailles**, au SE au-delà de 200 % et au Pixel 8 à 2,0 : titres et textes vont à
  la ligne entre deux mots, l'adresse masquée à son trait d'union ; la boîte reste lisible,
  son bouton rouge sur deux lignes ; rien ne se coupe.
- **Les lecteurs d'écran**, aux deux plateformes : le titre de chaque étape en titre, ses
  textes en texte, le champ « Adresse email » et son aide, le champ du code « Code reçu par
  mail, 6 chiffres », les boutons et la boîte ; tout en français.
- **`font-scaling.test.ts`** (D19) : les en-têtes du compte passés au `Text` du design, le seuil
  des titres en Extenda de 5 à 4, celui des titres à accents de 3 à 2.
- **Aucun autre écran ne change**, contre les séries du lot 1, deux séries de la tête, aux
  trois appareils : le composer, La table, Trouver, Notifs, le profil, les réglages, les
  crédits, la page d'un compte, une édition et la recherche d'une case, identiques au pixel ;
  seuls bougent l'heure relative d'une notification, la phase du curseur qui clignote dans la
  recherche d'une case, et le bruit connu des photos du composer au Pixel.
- **La CI rejouée en local** sur l'arbre du lot 2, sans cache : verte, lint et typage 8 sur
  8, tests (mobile 1 096, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65.

### 14.3 Lot 3 · fait le 30 novembre 2026

- **Les réglages au design** (`app/settings.tsx`), leur logique intacte (D5) : `Screen`, et le
  grand titre « Réglages » qui se replie au défilement (D9), par un composant que reprendront
  les crédits, le profil à modifier et Notifs, `LargeTitlePage` : la barre au retour reste en
  place, le grand titre défile avec la page, 4 points plus haut que dans la `TopBar` au grand
  titre, pour tomber au même point que la maquette ; passé dessous, la barre prend le titre et
  son filet (`g02`).
- **Les sections en `List`**, dans l'ordre de la maquette (D15) : « À propos » (les crédits,
  les deux pages web, des liens au lecteur d'écran sous leur chevron, D13, par une option
  `link` de `ListRow`, l'export), « Notifications » et « Confidentialité » (`NotificationSettings`
  et `PrivacySettings`, passés au `List`), les comptes bloqués (D3), « Compte », une liste sans
  en-tête, et « Supprimer mon compte » en rouge, seul, sa conséquence en pied. Chaque ligne
  porte l'icône de la maquette (D13).
- **Les états que la maquette ne dessine pas** (D8), leurs textes d'aujourd'hui : les
  notifications à demander, coupées par le système ou indisponibles, un type coupé par
  Android ; les notes des interrupteurs éteints ; « Valider mes abonnés » allumé et sa note
  (`g05`).
- **Les comptes bloqués** (D3) : une `List` sans carte, entre Confidentialité et Compte, une
  `AccountRow` par compte, sa Popy (D18 du 33), « Débloquer » sur la ligne, le toast « @…
  débloqué », la phrase d'aujourd'hui en pied. La liste des blocages ne garde que le compte et
  son pseudo : l'avatar se lit à part, et seulement s'il y a des comptes bloqués.
- **Les trois confirmations en `Dialog`** (D2, D18) : « Retirer mon bento du fil ? » (`g07`) et
  « Supprimer mon compte ? » (`g08`), Popy « gêné », le retour haptique d'avertissement à
  l'ouverture de la seconde ; « Se déconnecter ? » (`a11`), Popy « content ». Ce qu'elles
  lancent attend que la boîte soit sortie. **Les quatre erreurs en toast** : l'export
  (« Export impossible » devient la phrase seule), le retrait du fil, la déconnexion, la
  suppression. Restent deux `Alert.alert` sur onze : « Passer à @… ? », au lot 4, et l'erreur
  des règles de l'accueil, au lot 6.
- **Les attentes dans leur ligne** : « Export en cours… » et son attente (`g06`), « Retrait en
  cours… », « Déconnexion… », « Suppression… », lues « en cours » sur iOS.
- **Deux défauts trouvés et corrigés** : une ligne qui cessait d'être un bouton pendant qu'on
  la touchait gardait son fond d'appui gris tout le temps de l'attente (« Export en cours… ») ;
  `ListRow` l'efface désormais. Et « 18 h » se coupait en fin de ligne au SE au-delà de 200 % :
  une insécable le tient d'un bloc.
- **`SettingSwitch` retiré** avec son dernier emploi (D11). `font-scaling.test.ts` (D19) : les
  réglages, leurs notifications et leur confidentialité sortis de la liste des fichiers à
  textes, le seuil des titres en Extenda de 4 à 3, celui des titres à accents de 2 à 1.
  `accessibilite.test.ts` : les titres de section lus aussi dans l'en-tête des `List`, qui le
  rendent en titre.
- **Contre les maquettes** : `g01`, `g02`, `g05`, `g06`, `g07` et `g08` au 17 Pro, au point
  près, hors police (D14 du 30) ; `g03`, `g04`, `a04` et `a11` au SE, mis à l'échelle. Au SE, la
  longue adresse de test fait passer « Compte gardé » sur deux lignes, sans couper de mot ; un
  compte neuf montre la phrase des notifications indisponibles, que la maquette ne dessine pas.
- **Les parcours**, sur la pile locale. Au SE : se déconnecter d'un compte gardé, par la boîte ;
  l'app repartie sur un compte neuf, ses réglages sans bento (`g04`) ; « Garder mon compte »
  avec une adresse de test, le code de Mailpit collé sans être affiché, le retour sur les
  réglages et le toast « Compte gardé » (`a04`) ; puis se déconnecter de nouveau et retrouver le
  compte du SE par son code. Les comptes créés en route effacés en base ensuite. Au 17 Pro :
  « Valider mes abonnés » allumé puis éteint, écrit en base puis rendu ; l'export, sa ligne en
  attente et la feuille de partage du système, refermée ; @lea.cine bloquée depuis sa page, puis vue dans les réglages, sa ligne et « Débloquer », et débloquée depuis eux, la liste repartie et la base rendue à zéro blocage ; les boîtes du
  retrait et de la suppression ouvertes puis refermées, rien de retiré ni d'effacé.
- **Aux grandes tailles**, au SE au-delà de 200 % et au Pixel 8 à 2,0 : les titres, les
  descriptions et les notes vont à la ligne entre deux mots, l'adresse masquée passe sous
  « Compte gardé » ; la barre repliée garde son titre ; rien ne se coupe.
- **Les lecteurs d'écran** : les en-têtes de section en titres, les deux pages web en liens,
  les interrupteurs en interrupteurs, une ligne en attente « en cours », la boîte et ses deux
  boutons ; tout en français, aux deux plateformes.
- **Aucun autre écran ne change**, contre les séries du lot 2, deux séries de la tête, aux trois
  appareils : le composer, La table, Trouver, Notifs, le profil, les crédits, la page d'un compte,
  une édition et la recherche d'une case, identiques au pixel ; seuls changent les réglages,
  comme voulu. Restent l'heure relative d'une notification, la phase du curseur qui clignote
  dans la recherche d'une case, et quelques pixels pâles, aucun franc.
- **La CI rejouée en local** sur l'arbre du lot 3, sans cache : verte, lint et typage 8 sur
  8, tests (mobile 1 093, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65 ; côté
  mobile, trois tests de moins, ceux des fichiers des réglages sortis de la liste de
  `font-scaling.test.ts`.

### 14.4 Lot 4 · fait le 1er décembre 2026

- **Modifier le profil au design** (`app/profile/edit.tsx`), sa logique intacte (D5) : `Screen` et le
  grand titre qui se replie (D9), par `LargeTitlePage` ; « Ton Popy » en sur-titre et les six
  `PopyPick` du lot 1, un groupe de boutons radio (D20), enregistrés au tap comme avant ; « Ton nom »
  en `TextField`, « Facultatif », son compteur dans le champ, son aide, le refus d'un nom trop long
  sous le champ ; « Enregistrer le nom » ou « Retirer le nom » en bouton secondaire, et son attente ;
  « Tes réseaux » en sur-titre, Instagram et TikTok au « @ » devant.
- **Sous le pli** (D7), au dessin de ce que la maquette montre, ses textes d'aujourd'hui : l'aide des
  réseaux et « Enregistrer tes réseaux » ; « Ton pseudo », le champ au « @ », l'adresse en aide et le
  compteur sur 20 à sa droite, comme à la publication (`u01`), la vérification à la place de
  l'adresse, « Libre. » en succès, les refus en erreur ; l'avertissement des liens et des 30 jours ;
  « Changer de pseudo » en secondaire. **Bloqué, le pseudo en lecture** : un état que la maquette ne
  dessine pas, ajouté au `TextField` du design (`readOnly`), en creux sur `bg-sunken` comme un bouton
  inactif, son filet adouci, sans focus, « Prochain changement possible le… » en aide ; lu « estompé »
  par VoiceOver. La page `Saisie` du catalogue le montre.
- **« Passer à @… ? » en `Dialog`** (D2, D18) : Popy « content », le texte d'aujourd'hui, « Changer »
  puis « Annuler » ; le changement attend que la boîte soit sortie. Reste un `Alert.alert` sur onze,
  l'erreur des règles de l'accueil, au lot 6.
- **Les crédits au design** (`app/credits.tsx`) : le grand titre, la version en sous-titre (D9) ;
  « Légal », trois lignes qui sortent de l'app ; « Sources de données », chaque source en gras et son
  explication, des liens au lecteur d'écran. Sous le pli (D7) : OpenStreetMap garde son texte, que la
  maquette coupe pour finir son cadre, la licence de ses données en demandant la mention ; Wikidata ;
  « Polices », Fredoka et Extenda, Bungee n'y figurant plus (D11) ; la phrase de pied, centrée.
- **`SectionTitle` retiré** avec son dernier emploi (D11). `font-scaling.test.ts` (D19) : le bloc des
  réglages devient une garde, six fichiers (les réglages, leurs notifications et leur confidentialité,
  l'onglet Profil, le profil à modifier, les crédits) sans texte ni champ de React Native, sans
  plafond, ni Extenda ni Bungee ; plus aucun titre en Extenda tronqué ni à accent, les deux règles
  restant pour qui en écrirait un ; reste le titre de Notifs, au lot 5. `accessibilite.test.ts` : les
  titres de section lus aussi dans les sur-titres posés en titre, « Ton Popy » et « Tes réseaux » ;
  « Ton nom » et « Ton pseudo » deviennent les libellés de leur champ, que le champ lit ; les trois
  sections des crédits.
- **Contre les maquettes, au 17 Pro** : `g10` au point près, ses filets aux mêmes pixels, ses textes à
  un point, hors police (D14 du 30) ; `g09` au point près jusqu'au champ du nom, puis un point de plus
  par champ, le cadre du `TextField` faisant 53 points contre 52 sur la maquette (D17 du 30), deux
  points et demi au bas de l'écran. La « diable » remplit son disque : l'original de `packages/brand`
  (D15 du 30).
- **Les parcours**, sur la pile locale, au 17 Pro : Popy content choisi, écrit en base, son toast ; un
  nom enregistré puis retiré, et le refus d'un nom de 35 caractères, « 30 caractères au plus. » sous
  le champ ; un réseau enregistré puis retiré ; un pseudo pris (« Déjà pris. »), un libre (« Libre. »),
  la boîte refermée sans rien écrire, puis acceptée : @bentopixel en base, l'ancien pseudo gardé, le
  toast « Tu es maintenant @bentopixel », et l'écran passé de lui-même au pseudo en lecture,
  « Prochain changement possible le 31 décembre. ». La base rendue ensuite : @bento43, sans date de
  changement, sans Popy choisie, sans nom, sans réseau ni ancien pseudo.
- **Aux grandes tailles**, au SE au-delà de 200 % et au Pixel 8 à 2,0 : le titre sur deux lignes, les
  noms des Popy aussi, trois colonnes gardées ; l'adresse coupée à sa barre oblique ; au SE,
  « Enregistrer tes réseaux » sur deux lignes ; aux crédits, titres et textes à la ligne entre deux
  mots ; la barre repliée garde son titre ; rien ne se coupe.
- **Les lecteurs d'écran** : le grand titre et les sur-titres en titres, le choix de Popy en boutons
  radio (« sélectionné » sur iOS, coché au Pixel), les champs par leur libellé, le pseudo bloqué
  estompé, la boîte seule lue tant qu'elle est ouverte ; aux crédits, les lignes en liens ; tout en
  français, aux deux plateformes.
- **Une limite relevée, inchangée** : clavier levé, iOS amène le champ au-dessus du clavier, pas la
  ligne qui le suit ; la vérification du pseudo, ou le refus d'un nom, reste sous le clavier jusqu'à
  ce qu'on le referme, comme sur l'écran d'avant, où elle se lisait aussi sous le champ. Le lecteur
  d'écran la dit dès qu'elle paraît.
- **Aucun autre écran ne change**, deux séries de la tête aux trois appareils : le composer, La table,
  Trouver, Notifs, le profil, les réglages, la page d'un compte, une édition et la recherche d'une
  case. Entre les deux séries, seuls bougent le curseur qui clignote dans la recherche d'une case et
  28 pixels pâles. Contre les séries du lot 3, prises la veille, seuls changent les crédits, comme
  voulu, et ce que le jour passé fait bouger : les dates relatives (« hier » devenu « il y a 2
  jours »), les visites du jour d'une page et d'une édition, une de plus par appareil, et le bruit
  connu des photos au Pixel.
- **La CI rejouée en local** sur l'arbre du lot 4, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 096, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65 ; côté mobile, trois
  tests de plus, la garde des six écrans passés au design.

### 14.5 Lot 5 · fait le 1er décembre 2026

- **Notifs au design** (`app/(tabs)/notifications.tsx`), sa logique intacte (D5) : `Screen`, la
  `TopBar` au grand titre « Quoi de neuf ? » et la pilule « Notifications » et sa cloche,
  décorative (D1), dans l'en-tête de la liste : ils défilent avec elle ; passé sous la zone sûre,
  une barre en ligne prend le titre et son filet, par-dessus la liste (D9). Les sur-titres
  « Nouveau » et « Plus tôt » ; chaque nouvelle ligne sur `accent-soft`, sans point rouge (D4) ;
  une `NotificationRow` par ligne, ses pseudos et le nom d'un succès en gras, l'heure à la suite,
  sa cible d'aujourd'hui. Le tirage pour rafraîchir, les pages, la date de lecture et la pastille
  ne changent pas.
- **Le médaillon de chaque sorte de ligne** (D12), une règle pure de `lib/notifications.ts`,
  testée pour les onze sortes : un compte, son avatar, sa Popy et sa teinte ; un like, le cœur ;
  un item validé ou un bento publié, la coche ; un item refusé, un commentaire ou un pourquoi
  masqués, la croix ; un succès, sa Popy sur sa teinte et son trophée. Le nom d'un succès passe
  en gras, comme dans `n04`.
- **Les états** (D8), au guide, leurs textes d'aujourd'hui, apostrophes courbes : sans profil,
  `n05`, Popy « content » et « Compose le tien », qui ouvre le composer ; au chargement, le
  `Skeleton` « list » ; une erreur, Popy « gêné » et « Réessayer » en secondaire ; rien de neuf,
  la phrase seule.
- **La notification reçue app ouverte** (D6) : le gestionnaire des notifications reçues la pose
  dans un magasin (`state/in-app-notice.ts`), et un hôte à la racine, `InAppNoticeHost`, la
  montre en `InAppNotice`, en haut, 4 s, une nouvelle remplaçant celle qui est à l'écran. La
  toucher suit le chemin du tap d'une notification (`usePushTarget`) et la retire du centre de
  notifications ; la glisser vers le haut la ferme. Le système ne la montre plus en bannière, ni
  ne sonne ; elle reste dans son centre. Le composer relit toujours ses cases à une modération.
  La D23 du 17 change.
- **Sous une boîte, une feuille ou une route en modale** (D21, nouvelle) : la notification reste
  au système, sa bannière et son son, comme avant, l'`InAppNotice` de la racine restant sous leur
  fenêtre. Les boîtes et les feuilles du design se comptent dans l'hôte des calques
  (`coveringLayers`), les routes en modale par leur nom ; la règle est pure et testée
  (`lib/in-app-notice.ts`).
- **Les textes de `n03`** sont déjà ceux du back-office (`apps/admin/src/lib/push/content.ts`) :
  « Proposition validée », « Proposition non retenue » et « Nouvelle édition », avec leurs
  phrases ; rien ne change.
- **`TopChip` et `YellowBg` retirés** avec leur dernier écran (D11). `font-scaling.test.ts`
  (D19) : Notifs rejoint la garde des écrans passés au design, et plus aucun titre en Extenda
  n'est écrit à la main dans l'app, ce que le test vérifie désormais.
- **Contre les maquettes** : `n04` au 17 Pro, au point près, le grand titre et la pilule aux mêmes
  pixels, « Plus tôt » à un demi-point, chaque médaillon et chaque ligne à leur place, hors police
  (D14 du 30) et données ; `n05` au SE ; `n01` et `n02`, la notification sur le composer et sur
  Notifs, au 17 Pro.
- **Les parcours**, au 17 Pro, par `simctl push` (une validation, ses données sous `body`) : sur
  le composer, l'`InAppNotice` sans bannière du système, partie d'elle-même ; sur Notifs, touchée,
  le composer ouvert ; touchée dans l'app, elle a quitté le centre de notifications, qui garde les
  autres ; sous la recherche d'une case, route en modale, la bannière du système (D21).
  « Nouveau » sur le jaune doux, la date de lecture reculée d'un jour en base locale, puis rendue.
  Au SE, déconnecté : Notifs sans profil (`n05`) et « Compose le tien » ; puis le compte retrouvé
  par son code. La passerelle de la pile locale arrêtée : l'erreur, et « Réessayer » ramène la
  liste une fois relancée ; le service REST suspendu : le squelette.
- **Android** : la build de développement de l'émulateur n'a pas de Firebase (`google-services`
  absent) et aucune notification distante n'y arrive. Ce qu'y fait le système, la notification
  rangée sans bandeau ni son, se lit dans `expo-notifications` (`setSilent`, l'importance du
  canal) ; il se recette à la part du 29, sur de vrais téléphones.
- **Aux grandes tailles**, au SE au-delà de 200 % et au Pixel 8 à 2,0 : le titre sur deux lignes,
  la pilule dessous, les phrases et leur heure à la ligne entre deux mots ; au 17 Pro au-delà de
  200 %, les sept lignes débordent et la barre repliée prend le titre ; rien ne se coupe.
- **Les lecteurs d'écran** : le titre et les sur-titres en titres, la pilule cachée aux deux
  plateformes (D1), chaque ligne un bouton qui se lit d'une traite, « nouveau » compris ; la
  notification de l'app, un bouton qui se lit « Proposition validée, maintenant. » puis son texte,
  avec « Ouvrir » et « Fermer ».
- **Aucun autre écran ne change**, deux séries de la tête aux trois appareils : le composer, La table,
  Trouver, le profil, les réglages, les crédits, la page d'un compte, une édition et la recherche
  d'une case, identiques à celles du lot 4, hors quelques pixels pâles et le bruit connu des photos
  d'une page de compte au Pixel ; seul Notifs change, comme voulu. Une première prise au Pixel
  montrait sur chaque écran le surlignage de focus d'Android, et le clavier fermé dans la recherche,
  laissés par une saisie de l'essai d'erreur ; repris au toucher, les écarts sont partis.
- **La CI rejouée en local** sur l'arbre du lot 5, sans cache : verte, lint et typage 8 sur 8, tests
  (mobile 1 107, landing 231, back-office 277), builds 3 sur 3, e2e 65 sur 65 ; côté mobile, onze
  tests de plus : la règle de la notification reçue app ouverte, le médaillon de chaque sorte de
  ligne, le nom d'un succès, et Notifs dans la garde des écrans passés au design.

### 14.6 Lot 6 · fait le 1er décembre 2026

- **La dernière alerte du système partie** (D2) : l'erreur à l'acceptation des règles de l'accueil
  (`app/onboarding/terms.tsx`) passe en toast `danger`, son texte d'aujourd'hui, la case restant
  cochée pour réessayer. Plus aucun `Alert.alert` dans l'app : `accessibilite.test.ts` le garde,
  sur tous les fichiers, `.ts` compris, ni appel ni import d'`Alert`.
- **Les retraits** (D11), trouvés par l'analyse des imports du lot 7 du 33, depuis les écrans :
  `StampButton`, son encre (`primitives/ink.ts`) et son ombre (`primitives/shadow.ts`) ; Bungee,
  qui ne se charge plus (`lib/fonts.ts`) ; dans `font-scaling.ts`, les trois plafonds des écrans
  d'avant et la hauteur naturelle de Bungee, que seul `StampButton` employait. L'index des
  primitives ne garde que `useToast`, que l'app importe encore par lui. Avec les lots 2 à 5
  (`AccountParts`, `SettingSwitch`, `SectionTitle`, `TopChip`, `YellowBg`), plus aucune primitive
  d'avant le design ; l'analyse ne trouve plus de fichier mort, hors les index et les bouchons des
  tests.
- **Le paquet de Bungee reste**, en dépendance de développement du mobile : la table de largeurs
  de Bungee, partagée (`packages/supabase-mobile`), sert encore la page web et le back-office (le
  titre d'une case qui tient dans sa rangée), et `bungee-metrics.test.ts` la compare au fichier de
  la police. Le fichier de verrouillage ne change que de ces trois lignes, vérifiées par une
  installation figée.
- **Les tests** (D19) : `font-scaling.test.ts` prend les plafonds du design pour seuls plafonds
  nommés et laisse partir ceux de la hauteur naturelle ; `accessibilite.test.ts` n'a plus de
  tapable qui reçoive son rôle de qui le rend.
- **La recette d'ensemble** (§13), en plus de celle de chaque lot (§14.2 à §14.5) : l'erreur des
  règles au 17 Pro, la date d'acceptation effacée en base locale puis rendue, la passerelle de la
  pile arrêtée : « Continuer » échoue et le toast le dit ; relancée, « Continuer » mène au
  composer. Notifs « rien de neuf » avec un profil, au SE, sa seule notification mise de côté puis
  rendue : l'`EmptyState` et sa phrase, sans bouton. Et 130 %, que les lots avaient laissé entre
  la taille par défaut et 200 % : le SE en « xxxLarge » (environ 135 %) et le Pixel 8 à 1,3, pour
  garder son compte (« Compte gardé » au SE), « J'ai déjà un compte », les réglages, le profil à
  modifier, les crédits et Notifs, en haut et défilés ; rien de coupé, la pilule « Notifications »
  passée sous le titre, comme le veut la `TopBar` dès 130 %.
- **Aucun écran ne change** avec les retraits, deux séries de la tête aux trois appareils contre
  celles du lot 5 : le composer, La table, Trouver, Notifs, le profil, les réglages, les crédits,
  la page d'un compte, une édition et la recherche d'une case, identiques au pixel ; seuls bougent
  l'heure relative d'une notification, passée de « il y a 18 h » à « il y a 19 h », le curseur qui
  clignote dans la recherche d'une case, le bruit connu des photos d'une page de compte au Pixel et
  quelques pixels pâles.
- **La part du 29** versée dans sa spécification (§4) : un point, 34-a, l'export des données et sa
  feuille de partage sur de vrais téléphones ; la notification reçue app ouverte en 17-a, Android
  compris ; les vrais codes du compte refait en 28-a ; la voix des écrans du 34 en 11-a. Sa ligne
  15, la refonte faite et recettée, est cochée.
- **La CI rejouée en local** sur l'arbre du lot 6, sans cache : verte, l'installation figée
  acceptant le fichier de verrouillage, lint et typage 8 sur 8, tests (mobile 1 107, landing 231,
  back-office 277), builds 3 sur 3, e2e 65 sur 65 ; côté mobile, autant de tests qu'au lot 5 : les
  deux de la hauteur naturelle partis, les deux de la garde des alertes venus.

## 15. Definition of Done

| # | Point | État |
| --- | --- | --- |
| 1 | `a01` à `a11`, `n01`, `n02`, `n04`, `n05`, `g01` à `g10` identiques à leur PNG au simulateur et à l'émulateur, tenus à 130 et 200 % jusqu'à l'iPhone SE ; les textes de `n03` | ✅ lots 2 à 6 : chaque écran contre sa maquette au 17 Pro ou au SE, au point près hors police (D14 du 30) et données ; tenus à 130 % au SE et au Pixel 8 (lot 6), au-delà de 200 % au SE et à 2,0 au Pixel (lots 2 à 5) ; les textes de `n03`, ceux du back-office (lot 5) |
| 2 | `NotificationRow`, `Medallion` et `PopyPick` au catalogue, à leurs mesures | ✅ lot 1 : contre les aperçus au 17 Pro, tenus au SE au-delà de 200 % et au Pixel 8 à 2,0 |
| 3 | La logique inchangée : garder, retrouver, reconnecter, se déconnecter, exporter, retirer du fil, supprimer, les interrupteurs, le profil, la zone de notifications | ✅ lots 2 à 6 : chaque parcours rejoué sur la pile locale, la base rendue après |
| 4 | La notification reçue app ouverte en `InAppNotice`, son tap comme celui de la notification (D6) | ✅ lot 5 : au 17 Pro, sur le composer et sur un autre onglet, touchée, sortie du centre ; sous une route en modale, la bannière du système (D21) ; Android à la part du 29 |
| 5 | Plus aucun `Alert.alert` dans l'app : les confirmations en `Dialog`, les erreurs en toast (D2) | ✅ lot 6 : la dernière, l'erreur des règles de l'accueil, en toast ; un test garde l'app sans `Alert.alert` |
| 6 | Les comptes bloqués dans Réglages, une `AccountRow` par compte, « Débloquer » sur la ligne (D3) | ✅ lot 3 : au 17 Pro, un compte bloqué depuis sa page, vu dans les réglages, débloqué depuis eux, la base rendue |
| 7 | La pilule « Notifications » décorative (D1), les nouvelles sur `accent-soft` sous « Nouveau » (D4) | ✅ lot 5 : la pilule cachée aux lecteurs d'écran des deux plateformes ; « Nouveau » sur le jaune doux au 17 Pro |
| 8 | Ce que la maquette ne montre pas gardé, à son dessin (D7, D8) | ✅ lots 2 à 6 : « Compte gardé », les notifications à demander, coupées ou indisponibles, le pseudo bloqué, le chargement, l'erreur et le vide de Notifs, avec et sans profil ; ce que la maquette coupe, à son dessin |
| 9 | Les lecteurs d'écran en français, aux deux plateformes | ✅ lots 2 à 5 : les arbres relus au simulateur et à l'émulateur, rien en anglais ; la voix à la part du 29 (11-a) |
| 10 | Les autres écrans inchangés au pixel | ✅ lots 1 à 6 : deux séries à chaque lot, aux trois appareils, contre le lot d'avant |
| 11 | Bungee, `YellowBg`, `StampButton`, `TopChip`, `SettingSwitch`, `SectionTitle` et `AccountParts` retirés : plus aucun écran hors du design | ✅ lots 2 à 6 : chacun avec son dernier emploi ; le paquet de Bungee gardé en dépendance de développement, pour le test de la table de largeurs partagée |
| 12 | Les tests de règles verts, la CI rejouée en local, verte | ✅ lot 6 : la CI rejouée en local sur l'arbre du lot, verte |

## 16. Décisions

| # | Décision | Pourquoi |
| --- | --- | --- |
| **D1** | **La pilule « Notifications » de « Quoi de neuf ? » reste une étiquette décorative**, sa cloche comprise, sans rôle et cachée aux lecteurs d'écran | Rendue par Clément en QCM, l'option recommandée. La maquette la garde sans lui donner de rôle ; « Recherche » de Trouver suit la même règle (D1 du 33). Un bouton sans action serait annoncé pour rien |
| **D2** | **Les onze alertes du système sont remplacées** : les six confirmations en `Dialog`, les cinq erreurs en toast `danger`, celle des règles de l'accueil comprise ; un test garde l'app sans `Alert.alert` | Rendue par Clément en QCM, l'option recommandée. Trois confirmations seulement sont dessinées (`a11`, `g07`, `g08`) ; le 33 a déjà sorti les siennes (D11 du 33). Une alerte du système ne suit ni le dessin, ni la voix, ni les gestes de l'app |
| **D3** | **Les comptes bloqués restent dans Réglages**, entre Confidentialité et Compte, s'il y en a : une `AccountRow` par compte, sa Popy et son @pseudo, « Débloquer » sur la ligne, la phrase d'aujourd'hui en pied | Rendue par Clément en QCM, l'option recommandée. La maquette n'en montre aucun ; le 33 (D4) les renvoie aux réglages du 34. C'est leur place depuis leur ajout, sans route de plus ; en production, aucun blocage le 30 novembre |
| **D4** | **Les nouvelles notifications sur le jaune doux** : « Nouveau » en sur-titre, chaque nouvelle ligne sur `accent-soft`, plus de point rouge | Rendue par Clément en QCM, l'option recommandée. La maquette ne montre que « Plus tôt » ; `accent-soft` est le fond de mise en avant du guide, le rouge y marque les compteurs. Le sur-titre dit aussi ce qui est neuf, la couleur n'est pas seule à le porter |
| **D5** | La logique ne bouge pas ; seul le dessin change | « Aucune fonctionnalité ne change » (le dossier), comme la D16 du 32 et la D5 du 33 |
| **D6** | La notification reçue app ouverte passe à l'`InAppNotice` : ni bannière ni son du système app ouverte, la notification reste dans son centre ; son tap suit le chemin du tap d'une notification ; une nouvelle remplace la précédente. La D23 du 17 change | Le guide (« Plateformes ») et `n01`, `n02`. La bannière du système recouvrait l'écran sans le style de l'app |
| **D7** | Ce que la maquette ne montre pas sous le pli suit le dessin de ce qu'elle montre, ses textes d'aujourd'hui : « Supprimer mon compte » d'un compte sans bento (`g04`), l'enregistrement des réseaux et « Ton pseudo » (`g09`), Wikidata, « Polices », la phrase de pied et le numéro de build des crédits (`g10`) | Les écrans du dossier s'arrêtent à 874 points : `g09` coupe TikTok à mi-hauteur. Retirer une fonction n'est pas l'objet de la refonte |
| **D8** | Les états que la maquette ne dessine pas suivent le guide, leurs textes d'aujourd'hui : chargement, erreur et vide de Notifs ; les états des notifications dans les réglages ; les notes des interrupteurs éteints ; « Compte gardé » d'un compte déjà gardé | Comme la D10 du 33 |
| **D9** | Réglages, Modifier le profil, Crédits et Quoi de neuf ? : le grand titre défile avec la page ; passé sous la barre, elle prend le titre et un filet | `g01` puis `g02` ; la page d'un compte fait de même depuis le 33 (`r02`) |
| **D10** | Les erreurs du compte sous leur champ, dans le `TextField` ; « J'ai déjà un compte » en tertiaire après une adresse déjà prise | Le champ du design porte son erreur ; la sortie vers « J'ai déjà un compte » existe depuis le 28 |
| **D11** | Partent avec leur dernier emploi : Bungee (`src/lib/fonts.ts` et son paquet), `YellowBg`, `StampButton`, `TopChip`, `SettingSwitch`, `SectionTitle`, `AccountParts`, et ce qu'ils étaient seuls à employer, trouvé par l'analyse des imports du lot 7 du 33 | La D13 du 30 : Bungee et les primitives d'avant restent jusqu'au chantier qui refait leur dernier écran, qui les retire |
| **D12** | Le médaillon d'une ligne : un compte (commentaire, abonnement, demande, bento publié d'un compte suivi), son avatar ; un j'aime, `like` ; un item validé ou un bento publié par la validation, `validated` ; un item refusé, un commentaire ou un pourquoi masqués par l'équipe, `refused` ; un succès, `achievement` | Les sept sortes du dossier pour les onze de la zone ; une décision de l'équipe qui retire se lit comme un refus |
| **D13** | Chaque ligne des réglages prend l'icône de la maquette ; les deux pages web restent des liens au lecteur d'écran | `g01` à `g04` ; les rôles d'aujourd'hui, chantier 21 |
| **D14** | Les toasts restent : « Compte gardé », « Compte retrouvé », « @… débloqué », le Popy, le nom, les réseaux et le pseudo enregistrés | Ce sont des retours d'une action, que le guide met en toast |
| **D15** | L'ordre des réglages : À propos, Notifications, Confidentialité, comptes bloqués, Compte, une liste sans en-tête, Supprimer | La maquette, et la place d'aujourd'hui des comptes bloqués |
| **D16** | « Reconnecte-toi » reste sans retour | `a09` ; il n'y a rien derrière (D6 du 28) |
| **D17** | « Renvoyer le code dans 57 s », puis « Renvoyer le code » ; le code se vérifie de lui-même au sixième chiffre | `a03` ; le délai de la configuration (D7 du 28) |
| **D18** | Les Popy des confirmations que la maquette ne dessine pas : « Supprimer @… ? », « gêné » ; « Continuer sans compte ? » et « Passer à @… ? », « content » | Comme `g08` pour ce qui détruit, comme `a11` pour ce qui se rattrape |
| **D19** | `font-scaling.test.ts` et `accessibilite.test.ts` se réécrivent avec les écrans | Leurs seuils comptent les textes d'avant ; comme aux 32 et 33 |
| **D20** | Le choix du Popy est un groupe de boutons radio : « Popy gêné, sélectionné » | `role="radiogroup"` dans la maquette ; aujourd'hui des boutons « sélectionnés » |
| **D21** | Sous une boîte, une feuille ou une route présentée en modale, la notification reçue app ouverte reste au système, sa bannière et son son, comme avant (prise au lot 5, validée par Clément le 1er décembre) | Chacune a sa propre fenêtre, au-dessus de la racine : l'`InAppNotice` y resterait dessous, et la notification serait perdue de vue. Hors de ces moments, rares, la D6 s'applique |

## 17. Suivis

- **La licence d'Extenda** pour une app mobile : Clément (tâche 12 ter).
- **Les licences des icônes et des polices** (Phosphor sous MIT, Fredoka sous OFL) : une
  mention dans les crédits, à voir avec Clément ; les crédits n'en ont aucune aujourd'hui.
- **Une passe web après la sortie** (D1 du 32).
