# Chantier 35 · Réclamer un profil invité, et le tampon d'invité

> Spécification écrite le 1er décembre 2026, à partir du code de `main`
> (`c775945`, le captcha de la 2.0 fusionné) et de lectures sur la
> production, en lecture seule : la base mobile, projet « My Bento Pop ».
> Aucune écriture en production.
>
> **Arbitrages rendus le 1er décembre 2026 par Clément**, en QCM, D1 à D8
> (§11) ; D9 à D27 sont pris par la spécification, et D26, l'exception à la
> sortie store unique, confirmée par Clément le même jour. En résumé : l'équipe
> donne à un invité un code tiré du back-office ; il le saisit dans l'app, à
> la première ouverture ou plus tard dans les réglages ; il garde son compte
> par une adresse, obligatoire, puis le profil composé pour lui devient le
> sien, bentos, abonnés et adresse `/u/<pseudo>` compris. S'il avait déjà un
> profil, les deux fusionnent. L'étiquette « Invité » s'efface alors, mais un
> petit tampon Bento Pop, collé au pseudo partout où il s'affiche, dit pour
> toujours qu'il est passé dans l'émission.
>
> **Fait et recetté le 1er décembre** (§9.1 à §9.6) : la base, avec 85
> contrôles verts, treize défauts introduits exprès tous attrapés et la
> batterie existante inchangée ; le back-office et la landing, recettés dans
> le navigateur contre la pile locale ; l'app, son tampon validé par Clément,
> recettée à l'iPhone 17 Pro, à l'iPhone SE et au Pixel 8, les neuf cas de
> §7.2, la taille du texte au plus grand, VoiceOver et TalkBack, deux défauts
> corrigés.
>
> **En service le 2 décembre** (§9.7) : PR #150 fusionnée, back-office et
> landing redéployés, migration appliquée en production et contrôlée, ses
> sept verdicts à `true`. **L'app depuis la 2.0.0**, sortie le 6 décembre, qui
> embarque le chantier ; le drapeau du back-office en service le 7 décembre
> (PR #168) : les codes peuvent partir.
>
> **Étendu le 13 décembre** par [le chantier 50](./UX-50-RECUPERER-UN-COMPTE.md) :
> le même code rend aussi son compte à un membre qui l'a perdu. L'entrée de
> l'app s'appelle depuis « J'ai un code de récupération », et les deux liens
> de l'accueil sont l'un sous l'autre à toutes les tailles.
>
> **Ce chantier ne retient pas la sortie store** (D26) : sa base, le
> back-office et la landing partent quand ils sont prêts, l'app par une mise à
> jour à distance après la 2.0.0.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 35 ;
> [le chantier 14](./UX-14-BACK-OFFICE-UTILISATEURS.md) pour le profil
> éditorial, dont la revendication était hors périmètre (D2 du 14) ;
> [le chantier 28](./UX-28-COMPTE-RECUPERABLE.md) pour le compte gardé ;
> [le chantier 21](./UX-21-PROFIL.md) pour les anciens pseudos ;
> [le chantier 16](./UX-16-PLUSIEURS-BENTOS.md) pour le bento principal.

---

## 1. Intention

### 1.1 Le besoin

Le back-office compose des bentos pour des créateurs rencontrés hors de
l'app, les invités de l'émission (chantier 14, §5.4). Leur profil n'a **pas
de compte d'authentification** : personne ne peut s'y connecter. Le
chantier 14 l'a voulu ainsi, pour ne pas inventer d'adresse ni gonfler le
compteur des installations, et a laissé la revendication à un chantier à
part, « avec une vraie authentification par email ».

Ce chantier-là : qu'un invité qui installe l'app **récupère son profil**,
son bento, ses abonnés et son adresse publique, sans que l'équipe touche à
la base ; et que son passage dans l'émission reste visible, comme une
certification, une fois le profil devenu le sien.

**Fait quand** : un invité qui a reçu un code de l'équipe le saisit dans
l'app, garde son compte par une adresse, et retrouve sur son profil le bento
composé pour lui, avec ses abonnés et un tampon d'invité à côté de son
pseudo ; s'il avait déjà un profil, il garde le sien et y retrouve les
bentos invités.

### 1.2 Mesuré le 1er décembre 2026, en production

- **Aucun profil invité** : `users.kind = 'editorial'` ne compte aucune
  ligne, contre 93 profils membres. Le chantier ne migre donc aucune donnée,
  et le tampon ne se pose sur personne à la migration.
- **149 comptes d'authentification, dont 147 anonymes** : deux comptes
  gardés. La 1.1 et la 0.1.0 ne proposent pas de garder son compte, la 2.0.0
  le fera (chantier 28).
- **Neuf clés étrangères pointent vers `public.users(id)`**, toutes
  `on update no action` et `on delete cascade` : `bentos.user_id`,
  `account_follows.follower_id` et `followed_id`, `account_achievements`,
  `account_links`, `pseudo_history`, `notification_reads`,
  `bento_comments.author_id`, `user_telemetry`. Les trois autres de l'époque
  du 14 (`items.submitted_by`, `push_tokens.user_id`, `reports.reporter_id`)
  pointent vers `auth.users` depuis le 17 septembre et le 26 octobre.
- **Ce qui pointe vers `auth.users` n'a rien à porter** : les cœurs posés,
  les blocages, les rythmes d'écriture. Un profil invité n'a pas de compte
  d'authentification, donc aucune ligne là.

### 1.3 Ce qui rend la réclamation simple

Un membre a toujours `users.id = auth.uid()` : c'est l'invariant des
politiques RLS (§4.4 du 14). Un profil invité a un identifiant tiré au
hasard. Réclamer, c'est **donner au profil invité l'identifiant du compte de
l'app** :

```sql
update public.users
   set id = <auth.uid()>, kind = 'member', terms_accepted_at = <CGU>
 where id = <profil invité>;
```

Avec des clés en `on update cascade`, tout suit en une instruction : les
bentos, et par eux leurs cases, cœurs, commentaires, pourquoi et visites ;
les abonnés ; les succès ; les liens sociaux ; les anciens pseudos. Aucune
politique ne change, et l'adresse `/u/<pseudo>` reste la même.

Un téléphone neuf a déjà un compte anonyme, mais **pas encore de ligne
`users`** : elle ne naît qu'au premier bento (`publish_first_bento`, chantier
9). C'est le cas de la première ouverture. Dans les réglages, le compte a
presque toujours déjà son profil : c'est la fusion (§5.3, §6.5).

---

## 2. Objectif et critères de succès

- **Réclamer en moins d'une minute**, code reçu, sans écrire à l'équipe.
- **Rien ne se perd** : bentos, cases, cœurs, commentaires, pourquoi,
  abonnés, succès et adresse publique passent au compte qui réclame.
- **Personne d'autre ne réclame** : seul qui a reçu le code de l'équipe, une
  fois, dans les 30 jours ; les essais sont plafonnés.
- **Le profil ne se perd plus** : on ne réclame qu'avec un compte gardé.
- **Le tampon se voit partout** où un pseudo s'affiche, dans l'app et sur
  le web, et dit au toucher ce qu'il veut dire.
- **Ne rien casser** : la 1.1, la 0.1.0 et la 2.0.0 sans la mise à jour
  lisent comme avant.

---

## 3. Périmètre

**Dans le chantier** :

- la base : les clés en cascade, le tampon, la date de réclamation, les codes
  et leurs fonctions, la fusion, les lectures qui rendent le tampon,
  l'interrupteur ;
- le back-office : tirer un code, poser ou retirer le tampon, lire la date de
  réclamation ;
- l'app : saisir un code à la première ouverture et dans les réglages,
  l'aperçu, l'enchaînement sur le compte gardé et les CGU, la réclamation et
  la fusion ; le tampon et sa feuille partout où un pseudo s'affiche ;
- la landing : le tampon à côté du pseudo.

**Hors du chantier** :

- un lien qui porte le code (`/u/<pseudo>?code=…`) : écarté au QCM (D1) ;
  les liens universels couvrent déjà `/u/*`, il pourra s'ajouter sans rien
  de natif ;
- réclamer depuis le web : le crochet « Before User Created » du 1er
  décembre ne laisse naître que des comptes anonymes (`garde_fous_clients`,
  §7), un compte par adresse ne peut se créer que dans l'app ;
- rendre un profil réclamé à l'état d'invité, ou le transférer à un autre
  compte : un compte gardé se retrouve par son adresse (chantier 28) ;
- relier le tampon à l'épisode où l'invité est passé (§12).

---

## 4. Ce que disent le code et la base

### 4.1 L'accueil

`app/index.tsx` (l. 30-48) envoie qui n'a ni profil ni CGU acceptées sur le
téléphone vers `onboarding/splash.tsx`. Deux boutons : « Commencer »
(l. 49-54), vers les CGU puis les mécaniques puis le composer, et « J'ai déjà
un compte » (l. 57-63), en `tertiary`, vers `/account/sign-in`.

Le compte anonyme ne naît qu'au besoin, par `ensureAccount()`, derrière le
captcha de la 2.0 (`CaptchaSheet`) ; la ligne `users` au premier bento, par
`publish_first_bento` (définition en vigueur :
`20260926100000_publish_on_validation.sql`). Aucun client n'insère dans
`users`.

### 4.2 Les réglages

`app/settings.tsx`, section « Compte » (l. 254-291), en `List` de `ListRow`
(`src/design/inputs/ListRow.tsx`) :

- compte gardé : « Compte gardé » (`seal-check`, l'adresse masquée), « Se
  déconnecter », « Retirer mon bento du fil » ;
- sinon : « Garder mon compte » (`lock-simple`, vers `/account/keep`), puis
  « J'ai déjà un compte » (`user-circle`, vers `/account/sign-in`) et
  « Retirer mon bento du fil ».

### 4.3 Garder son compte

`app/account/keep.tsx`, sans paramètre de route : l'adresse, puis un code à
six chiffres (`updateUser({ email })` puis `verifyOtp` en `email_change`).
L'identifiant du compte ne change pas : c'est le compte anonyme qui reçoit
l'adresse. À la fin, un toast « Compte gardé » et `router.back()`. Une
adresse déjà prise propose « J'ai déjà un compte », qui remplace l'écran par
`/account/sign-in`. On y entre aujourd'hui des réglages, de la feuille
d'après la première publication (`keep-offer.ts`), des commentaires et de
`sign-in.tsx`.

### 4.4 La session

`src/state/session.ts` : `refreshProfile()` (l. 247-280) relit `users`, puis
hydrate le bento depuis la base s'il y a un profil, depuis le brouillon
sinon. C'est l'appel à faire après un changement du profil côté serveur,
comme `terms.tsx` et `pseudo.tsx` le font.

### 4.5 Où un pseudo s'affiche

**Aucun composant commun** : chaque appelant compose `` `@${pseudo}` `` et le
passe à un composant du design, qui l'écrit dans un `Text` nu.

| Surface | Appelant | Composant du design |
| --- | --- | --- |
| « La table » | `components/feed/TablePost.tsx` l. 32 | `social/Post.tsx`, `PostHeader` l. 34-40 |
| Page d'un bento, en-tête | `app/u/[pseudo].tsx` l. 653 | `social/ProfileHeader.tsx` l. 100-106 |
| Page d'un bento, barre du haut | `app/u/[pseudo].tsx` l. 354 | `TopBar` |
| Recherche « Trouver » | `app/(tabs)/search.tsx` l. 329 | `social/AccountRow.tsx` l. 83-85 |
| « Mêmes goûts » | `app/matches/[bentoId].tsx` l. 120 | `AccountRow` |
| Abonnés, abonnements, demandes | `app/follows/[userId].tsx` l. 241 et 315 | `AccountRow` |
| Comptes bloqués | `app/settings.tsx` l. 232 | `AccountRow` |
| Commentaires | `app/comments/[bentoId].tsx` l. 447 | `social/Comment.tsx` l. 70 |
| Notifications | `app/(tabs)/notifications.tsx` l. 321, `lib/notifications.ts` l. 77 | `social/NotificationRow.tsx`, le pseudo en gras dans la phrase |
| Image partagée | `app/u/[pseudo].tsx` l. 715 | `ShareCard`, `bento/share-card-rules.ts` l. 111 |

Le pseudo n'apparaît ailleurs que dans des phrases : messages d'erreur de la
page d'un bento, titre de la feuille des pourquoi, phrase d'un succès,
avertissement de `sign-in.tsx`, libellés du lecteur d'écran.

Dans `Post`, l'en-tête est masqué au lecteur d'écran et pris dans un seul
`Pressable` (l. 128-152) ; dans `AccountRow`, toute la ligne est un
`Pressable`.

### 4.6 L'étiquette « Invité » aujourd'hui

- `lib/feed.ts` et `lib/public-bento.ts` lisent `kind` dans leur sélection et
  en tirent `isGuest` ; `lib/follows.ts` en tire `isEditorial`, qu'aucun
  écran ne lit. La recherche, « Mêmes goûts », les commentaires et les
  notifications ne lisent pas `kind`.
- `components/feed/sticker.ts` (l. 33-50) donne le `Sticker` « Invité », ton
  encre, prioritaire sur « Coup de cœur », posé **sur le plateau** du bento
  (`PostPlate`), pas à côté du pseudo. Le lecteur d'écran lit « Bento invité,
  composé par l'équipe. » (`lib/feed.ts` l. 261).
- Sur le web, `BentoIdentity.tsx` (l. 83-86) pose une pastille « ◆ Invité »
  sur l'avatar.

### 4.7 Le design system

`docs/design-v2/` n'a **aucun** badge, tampon ni pastille à poser à côté d'un
nom : `Sticker` est réservé aux moments de marque, `Badge` est le compteur,
`StatusPill` l'état d'un bento, `Medallion` la pastille d'une notification.
L'icône `seal-check` existe, et ne sert qu'à « Compte gardé ». Les ombres
franches sont réservées au bouton principal, au plateau, aux dialogues et
aux médailles ; le reste est à plat (`design-system/README.md` l. 10).

La petite feuille explicative a son modèle : `AchievementSheet.tsx`, une
`Sheet` avec une médaille, un titre, une phrase et une date, centrés.

### 4.8 Le back-office

`apps/admin/src/app/(protected)/utilisateurs/` : une liste, sans page de
détail. `page.tsx` lit `users` (`id, pseudo, display_name, kind, …`),
`user_telemetry`, les bentos et les comptes d'authentification.
`UsersClient.tsx` filtre (tous, publié, sans bento, profils éditoriaux),
montre les pastilles `Invité`, `Sans compte` et `Gardé` à côté du pseudo, et
offre « Modifier » (pseudo et nom, par `updateMobileUser`) et « Supprimer ».
`nouveau/actions.ts` crée le profil invité sans `terms_accepted_at`.

### 4.9 La landing

`lib/bento/queries.ts` lit `kind` (`BENTO_SELECT`) et en tire `isGuest`.
`BentoIdentity.tsx` écrit le pseudo dans le `<h1>` (l. 94-96). L'image OG
(`app/u/[pseudo]/opengraph-image.tsx`) écrit `@pseudo` sans rien lire de
l'invité. Un ancien pseudo redirige déjà, par `resolve_pseudo` et
`permanentRedirect` (`app/u/[pseudo]/page.tsx` l. 142).

### 4.10 Les mises à jour à distance

`docs/MISES-A-JOUR-APP.md` : une mise à jour se publie sur la branche
`production` d'EAS pour la `runtimeVersion` de la build, et s'applique au
démarrage à froid suivant. Elle ne porte que du JavaScript : écrans, textes,
logique, requêtes. Tout ce chantier en est (§5) : aucune dépendance native,
aucun lien à déclarer.

### 4.11 La base

- Les déclencheurs que la réclamation réveille : §6.6.
- Le crochet « Before User Created » (`20261201180000_garde_fous_clients.sql`
  §7) ne laisse naître que des comptes anonymes : on garde un compte en
  rattachant une adresse, jamais en en créant un.
- « Compte gardé » se lit déjà en base, pour commenter (chantier 22) :
  `not is_anonymous and email is not null` dans `auth.users`.
- Un plafond d'écritures a déjà sa forme : `account_follow_writes` (chantier
  23), une table sans accès client, comptée par la fonction.

---

## 5. Design

### 5.1 Les entrées (D1, D20)

- **À l'accueil** (`onboarding/splash.tsx`) : un second lien tertiaire,
  « J'ai un code d'invité », sous « J'ai déjà un compte », même taille, même
  centrage. Vers `/account/guest-code`.
- **Dans les réglages**, section « Compte » : une ligne « J'ai un code
  d'invité » (`sparkle`), dans les deux états du compte, gardé ou non, sous
  les lignes existantes et avant « Retirer mon bento du fil ».
- Les deux entrées disparaissent quand `guest_claims_enabled` est éteint
  (D27).

### 5.2 L'écran « Code d'invité » (D3, D11, D12, D18, D19)

Un écran neuf, `app/account/guest-code.tsx`, bâti sur `AccountScreen` comme
`keep.tsx`, en étapes :

1. **Le code.** « Ton code d'invité », un champ de 8 caractères, formaté
   `XXXX-XXXX` à la frappe, en capitales, sans correction ni suggestion ;
   « Vérifier ». Le compte anonyme naît ici s'il n'existe pas
   (`ensureAccount()`, captcha compris). L'appel est `preview_guest_claim`.
2. **L'aperçu.** « C'est bien toi ? » : le Popy du profil, son pseudo avec le
   tampon, son nom, et son bento principal en vignette. Puis « Oui, je le
   récupère », et en tertiaire « Ce n'est pas moi », qui revient au code.
   - En fusion (`has_profile`), une phrase de plus : « Ses bentos rejoignent
     ton profil @toi. @invite mènera vers toi, et tu pourras reprendre ce
     pseudo dans Modifier le profil. »
   - Sans profil mais avec un brouillon non vide sur le téléphone : « Ton
     brouillon sera remplacé par ce bento. » (D19)
3. **Garder son compte**, si le compte n'est pas gardé : « Pour récupérer ce
   profil, garde ton compte avec ton adresse. Tu le retrouveras même en
   changeant de téléphone. » et « Continuer », qui pousse `/account/keep`
   tel quel. Au retour, l'écran relit la session : gardé, il passe à la
   suite ; sinon il reste à cette étape.
4. **Les CGU**, sans profil et sans CGU acceptées sur le téléphone : le
   texte court de `onboarding/terms.tsx`, ses deux liens, et « J'accepte et
   je récupère ». Avec des CGU déjà acceptées sur le téléphone
   (`useDraft.termsAcceptedAt`), cette date sert, et l'étape saute.
5. **La réclamation** : `claim_guest_profile`, puis `refreshProfile()`, un
   toast « Profil récupéré », et `replace('/(tabs)/profile')`.

Le code n'est consommé qu'à l'étape 5 : quitter l'écran avant, ou passer par
« J'ai déjà un compte » depuis `keep.tsx` quand l'adresse est déjà prise, ne
perd rien ; on ressaisit le code depuis les réglages.

**Les erreurs**, sous le champ ou en toast :

| Erreur | Texte |
| --- | --- |
| `guest_code_invalid` | « Ce code ne marche pas. Vérifie-le, ou demande-en un nouveau à l'équipe. » |
| `guest_claim_rate_limited` | « Trop d'essais. Réessaie dans une heure. » |
| `guest_claim_edition_conflict` | « On ne peut pas réunir ces deux profils tout seuls. Écris-nous, on s'en occupe. » |
| `guest_claims_disabled` | « La récupération de profil est en pause. Réessaie plus tard. » |
| réseau | le message commun de l'app |

### 5.3 La fusion, vue par l'invité (D2, D14)

Il garde **son** pseudo, son Popy, son nom et son bento principal. Les
bentos invités arrivent en secondaires dans son profil, avec leurs cœurs,
commentaires et pourquoi ; ses abonnés s'ajoutent à ceux de l'invité ; le
tampon apparaît à côté de son pseudo. L'ancien pseudo d'invité redirige vers
lui, et reste à lui : « Modifier le profil » le lui rend s'il le veut.

### 5.4 Le tampon (D5, D21)

Un composant de marque neuf, `src/design/brand/GuestStamp.tsx`, et sa fiche
`docs/design-v2/design-system/components/GuestStamp/README.md` :

- **la forme** : le sceau dentelé de `seal-check`, en plein, rouge Bento,
  contour encre, la coche en crème ;
- **la taille** : un carré de la hauteur de ligne du pseudo qu'il suit,
  donc deux caractères de large au plus ; il suit la taille du texte,
  plafonnée à 130 % comme `Sticker` ;
- **la pose** : collé au pseudo, 4 points d'écart, centré sur la ligne,
  penché de −6°, à plat, sans ombre (§4.7) ;
- **le pseudo coupé** : sur une ligne étroite, le pseudo se tronque, le
  tampon reste entier.

Il se dessine d'abord au catalogue (`app/dev/catalogue/social.tsx`, à côté
du spécimen « Invité »), sur fond clair et sombre, aux trois tailles de texte,
et **Clément le valide là** avant qu'il se pose partout.

### 5.5 Où il se pose (D22)

Partout où le pseudo dit qui est le compte :

- `PostHeader` (« La table »), `ProfileHeader` et la barre du haut de la page
  d'un bento, `AccountRow` (recherche, « Mêmes goûts », abonnés, abonnements,
  demandes, comptes bloqués), `Comment`, `NotificationRow` après le pseudo en
  gras, et l'image partagée ;
- son propre pseudo aussi, dans l'en-tête du composer, s'il porte le tampon.

Pas dans les phrases : messages d'erreur, titre de la feuille des pourquoi,
phrase d'un succès, avertissement de `sign-in.tsx`.

Les composants du design prennent une prop `guest` à côté de `handle`, et
posent le tampon eux-mêmes : un seul endroit pour le dessin et l'écart.

### 5.6 La feuille (D8)

Toucher le tampon ouvre `GuestStampSheet`, sur le modèle
d'`AchievementSheet` : le tampon en grand, « Invité de Bento Pop »,
« Le compte @pseudo est passé dans l'émission. » (« le compte » porte l'accord, juste pour une invitée comme pour un invité), et pour un profil pas encore
réclamé, « Son bento a été composé par l'équipe. ». Un seul bouton,
« Fermer ».

Le tampon a sa propre zone de toucher (44 points, par `hitSlop`) : dans
`Post` et `AccountRow`, il l'emporte sur le `Pressable` qui l'entoure.

### 5.7 Le lecteur d'écran (D23)

- Dans les lignes et les cartes, le tampon n'est pas un élément à part :
  « invité de Bento Pop » s'ajoute au libellé de la ligne, après le pseudo.
- Dans `ProfileHeader`, il est un bouton : « Invité de Bento Pop », indice
  « Ouvre l'explication ».
- « Bento invité, composé par l'équipe. » reste pour un profil pas encore
  réclamé.

### 5.8 Le web (D24)

- Le tampon suit le `<h1>` de `BentoIdentity`, en SVG, même dessin ; un clic
  ouvre une bulle (`popover` du HTML, sans bibliothèque ni script : la page
  reste un composant serveur) avec la phrase de la feuille, centrée et fermée
  d'un clic à côté, par Échap ou par « Fermer ». Pour un lecteur d'écran, le
  bouton s'annonce « Invité de Bento Pop » ; le texte du titre reste le
  pseudo seul.
- Quand le pseudo et son tampon ne tiennent pas sur une ligne, le titre
  rétrécit juste assez, par la largeur de sa colonne (`cqi`) : le tampon ne
  passe jamais seul à la ligne.
- L'image OG le porte aussi, à côté de `@pseudo`, dont la taille suit la
  longueur pour tenir dans le panneau.
- La pastille « ◆ Invité » de l'avatar reste pour un profil pas encore
  réclamé, et disparaît avec la réclamation.

### 5.9 Le back-office (D25)

Dans la liste des utilisateurs :

- **la cellule du pseudo** montre le tampon quand il est posé, et
  « Réclamé le 12 déc. 2026 » pour un profil réclamé ;
- **un filtre de plus**, « Avec tampon » ;
- **« Modifier »** gagne une case « Tampon d'invité », pour tout compte ;
- **« Code »**, sur un profil invité seulement, ouvre un dialogue : l'état du
  dernier code (aucun, actif jusqu'au … et tiré par qui, échu, annulé),
  « Tirer un code », ou « Tirer un nouveau code » qui demande confirmation
  puisqu'il annule l'actif, et « Annuler le code » ; puis le code en clair,
  une seule fois, et le message à copier, avec « Copier le message » ;
- **la ligne** d'un profil invité dit « Code actif jusqu'au … » tant qu'un
  code vit ;
- **la création** d'un bento invité n'a rien à faire pour le tampon : la
  base le pose (§6.2).

Le message à copier, en texte brut, avec ses puces :

```text
Ton bento t'attend dans l'app Mon Bento Pop !
• Installe l'app : <lien de l'App Store> ou <lien du Play Store>
• À l'ouverture, touche « J'ai un code d'invité » (ou plus tard : Réglages, puis « J'ai un code d'invité »)
• Entre ce code : XXXX-XXXX
Il marche une fois, jusqu'au JJ/MM/AAAA.
```

Sous le bouton, tant que la mise à jour de l'app n'est pas publiée : « Ne
l'envoie qu'une fois la mise à jour de l'app publiée. » (§6.8).

### 5.10 Les textes

| Où | Texte |
| --- | --- |
| Accueil, réglages | « J'ai un code d'invité » |
| Titre de l'écran | « Code d'invité » |
| Étape 1 | « Ton code d'invité », « Il est dans le message de l'équipe. », « Vérifier » |
| Étape 2 | « C'est bien toi ? », « Oui, je le récupère », « Ce n'est pas moi » |
| Étape 3 | « Pour récupérer ce profil, garde ton compte avec ton adresse. Tu le retrouveras même en changeant de téléphone. », « Continuer » |
| Étape 4 | le texte court des CGU, « J'accepte et je récupère » |
| Fin | toast « Profil récupéré » |
| Feuille | « Invité de Bento Pop », « Le compte @pseudo est passé dans l'émission. », « Son bento a été composé par l'équipe. » |

---

## 6. Contrat

Une migration, `20261202100000_guest_claims.sql`, sur le projet « My Bento
Pop », à appliquer par Clément dans l'éditeur SQL une fois
`check-guest-claims.sql` passé sur la pile locale. Rejouable.

### 6.1 Les clés en cascade (D10)

Les neuf clés de §1.2 sont recréées à l'identique, `on update cascade` en
plus, chacune sous son nom :

```sql
alter table public.bentos
  drop constraint bentos_user_id_fkey,
  add constraint bentos_user_id_fkey
    foreign key (user_id) references public.users(id)
    on delete cascade on update cascade;
-- … et de même pour les huit autres.
```

`check-guest-claims.sql` vérifie qu'**aucune** clé vers `public.users(id)`
n'est sans `on update cascade` : une table ajoutée plus tard qui l'oublierait
ferait échouer toute réclamation sur un profil qui y a une ligne, et le
contrôle le dit avant.

### 6.2 Les colonnes

| Colonne | Type | Écrite par | Lue par |
| --- | --- | --- | --- |
| `users.guest_badge_at` | `timestamptz`, vide par défaut | le service seul (back-office, fonctions) | tous, comme le reste de `users` |
| `users.claimed_at` | `timestamptz`, vide par défaut | `claim_guest_profile` | tous ; le back-office l'affiche |
| `app_config.guest_claims_enabled` | `boolean not null default true` | le tableau de bord | l'app, au lancement |

Aucun `grant update` sur les deux colonnes de `users` : les droits des
clients y sont donnés colonne par colonne depuis le 15 septembre
(`close_privilege_gaps`, §2), une colonne neuve leur est donc fermée.
`check-guest-claims.sql` le prouve à la clé anonyme et à la clé d'un compte.

Un profil invité **naît avec son tampon**, quel que soit le chemin qui le
crée : le déclencheur `users_guest_badge_on_insert` le pose avant
l'insertion d'une ligne `editorial` qui n'en a pas. Le back-office n'a donc
rien à écrire à la création, et la version en service aujourd'hui pose le
tampon sans changer. La migration le pose aussi sur les profils invités déjà
là : aucun au 1er décembre (§1.2).

Un index partiel, `users_guest_badge_idx`, sert la liste des comptes à
tampon (§6.7).

### 6.3 Les tables

| Table | Colonnes | Clients |
| --- | --- | --- |
| `guest_claim_codes` | `id`, `user_id` → `users` (cascade en suppression et en mise à jour), `pseudo` (copie, pour l'historique), `code_hash` (`bytea`, unique), `created_at`, `created_by` (adresse de l'admin), `expires_at`, `revoked_at`, `used_at`, `used_by` (`uuid`, sans clé) | aucun droit |
| `guest_claim_attempts` | `user_id` → `auth.users` (cascade), `at` | aucun droit |

Un seul code vivant par profil : un index unique partiel sur `user_id`
`where used_at is null and revoked_at is null`.

### 6.4 Les fonctions

Toutes en `security definer`, `search_path = ''`.

- `admin_issue_guest_code(p_user uuid, p_admin text) returns text`, au seul
  rôle de service : refuse un profil qui n'est pas `editorial` ; révoque le
  code vivant du profil ; tire 8 caractères dans l'alphabet base 32 de
  Crockford (`0-9`, `A-Z` sans `I`, `L`, `O`, `U`) par
  `extensions.gen_random_bytes`, range leur `sha256` (`extensions.digest`)
  avec une échéance à 30 jours, et rend le code en clair, une fois, sous la
  forme `XXXX-XXXX` (D9).
- `admin_revoke_guest_code(p_user uuid)`, au seul rôle de service.
**Un refus attendu est rendu, pas levé** : les deux fonctions ouvertes aux
comptes rendent `{"error": "…"}`. Lever une exception annulerait
l'enregistrement de l'essai raté, et le plafond ne compterait jamais rien.
Seul un appel sans session lève (`guest_claim_needs_session`) : il ne peut
venir que d'un client cassé.

- `preview_guest_claim(p_code text) returns jsonb`, aux comptes connectés,
  anonymes compris : normalise le code (majuscules, sans tirets ni espaces,
  `O` lu `0`, `I` et `L` lus `1`, comme le veut Crockford), le cherche, et
  rend `pseudo`, `display_name`, `avatar`, `guest_badge`, `bento_id`,
  `bento_slug` (le principal, à défaut le plus récent) et `has_profile`, qui
  dit à l'app si ce sera une fusion. Ne consomme rien. Un code inconnu, échu,
  révoqué, servi ou vide rend la même erreur, `guest_code_invalid`, et compte
  dans le plafond.
- `claim_guest_profile(p_code text, p_terms_accepted_at timestamptz default
  null) returns jsonb`, aux comptes connectés : rend `{"pseudo", "merged"}`.
  Dans l'ordre :
  1. refuse l'interrupteur éteint (`guest_claims_disabled`), puis un compte
     non gardé, lu comme au chantier 22 : `not is_anonymous and email is not
     null` dans `auth.users` (`guest_claim_needs_kept_account`, D11) ;
  2. plafonne : au-delà de 10 essais ratés dans l'heure, aperçu et
     réclamation comptés ensemble, `guest_claim_rate_limited` (D13) ; un bon
     code ne compte pas ;
  3. trouve et verrouille le code et le profil invité (`for update`) : deux
     réclamations parties ensemble n'en servent qu'une ;
  4. refuse, **avant toute écriture**, un compte sans profil qui n'envoie pas
     ses CGU (`guest_claim_needs_terms`) et une édition composée des deux
     côtés (`guest_claim_edition_conflict`) : le code reste vivant ;
  5. marque le code servi (`used_at`, `used_by`), et efface les cœurs que le
     compte avait posés sur les bentos invités ;
  6. **sans profil** : l'`update` de §1.3, CGU à `least(p_terms_accepted_at,
     now())` comme `publish_first_bento`, `claimed_at = now()`, tampon gardé ;
  7. **avec un profil** : la fusion de §6.5 ;
  8. retire les abonnés bloqués dans un sens ou dans l'autre (D10 du 23) ;
  9. demande la revalidation des pages web (§6.6).

Quatre fonctions internes, fermées à tous les clients : `guest_code_hash`
(l'empreinte d'un code tel qu'on l'a tapé), `guest_claim_too_many` (le
plafond, qui purge les essais de plus d'un jour), `revalidate_landing_paths`
(une liste de chemins envoyée à la landing, comme les déclencheurs) et
`users_guest_badge_on_insert` (§6.2).

### 6.5 La fusion (D2, D14)

Quand le compte qui réclame a déjà son profil `M`, le profil invité `G` s'y
verse, dans une seule transaction, puis disparaît :

1. **Les bentos** de `G` passent à `M`, tous secondaires : `M` garde son
   principal. Si `M` n'a aucun bento, le principal de `G` le reste. Un `slug`
   déjà pris chez `M` prend le suffixe libre suivant (`-2`, `-3`…). Une
   édition que les deux ont déjà composée refuse la réclamation
   (`guest_claim_edition_conflict`) : le back-office ne compose aucun bento
   d'édition, le cas n'existe pas aujourd'hui, et le trancher en silence
   détruirait un bento.
2. **Les cœurs** que `M` avait posés sur les bentos de `G` sont effacés : on
   n'aime pas son propre bento (`set_like`, chantier 22).
3. **Les abonnés** de `G` deviennent ceux de `M`, sans doublon, et sans `M`
   lui-même (`account_follows_not_self`) ; une demande en attente le reste.
4. **Les succès** de `G` s'ajoutent à ceux de `M`, sans doublon.
5. **Les liens sociaux** : ceux de `M` ; à défaut, ceux de `G`.
6. **Les anciens pseudos** de `G` passent à `M`.
7. `M` prend le tampon (`guest_badge_at` de `G`, si `M` ne l'a pas) et
   `claimed_at = now()`.
8. `G` est supprimé, et une ligne de `user_deletions` le dit
   (`kind = 'editorial'`, motif « Fusionné avec un compte »,
   `deleted_by = 'reclamation'`).
9. **Le pseudo de `G` entre dans les anciens pseudos de `M`** : l'adresse
   `/u/<pseudo de G>` mène à `M` pour toujours, et `M` peut le reprendre
   depuis « Modifier le profil », sous les règles du chantier 21.

L'ordre compte : les lignes passent avant la suppression de `G`, dont la
cascade emporterait le reste ; le pseudo n'entre dans l'historique qu'après,
quand `G` ne le porte plus.

### 6.6 Les déclencheurs

- `revalidate_landing_visits`, sur `users`, revalide aussi quand `kind`,
  `guest_badge_at` ou `id` changent : l'étiquette s'efface et le tampon
  apparaît sur le web sans attendre.
- `revalidate_landing_bento` ne réagit qu'à `published_at` et `is_featured` :
  un bento qui change de compte ne revalide rien. `claim_guest_profile`
  demande donc lui-même, en fusion, la revalidation des pages des deux
  pseudos, par le même appel que les déclencheurs.
- La cascade réveille aussi, sur `bentos`, `achievements_on_bento` et
  `touch_updated_at`, et sur `account_follows`, `achievements_on_follow`.
  Les succès qu'ils accordent reviennent au compte qui réclame, ce qui est
  voulu. `updated_at` qui avance sur les bentos ne déplace rien : « La
  table » trie par `published_at` (`src/lib/feed.ts` l. 302), qui ne bouge
  pas, contrôle 7.
- Le déclencheur de `users` voit les bentos déjà déplacés quand
  l'identifiant change : les actions des clés étrangères passent avant lui.
  Le contrôle 13 le prouve, chemins des bentos compris.

### 6.7 Les lectures du tampon (D17, révisée au lot 1)

**L'app lit d'un coup la liste des comptes à tampon** :
`users?select=id,pseudo&guest_badge_at=not.is.null`, à la clé anonyme,
servie par l'index partiel de §6.2, gardée en cache et relue au retour au
premier plan. Chaque surface de §5.5 regarde si l'identifiant ou le pseudo
qu'elle affiche y est.

La première version de cette spécification faisait rendre le tampon par les
six fonctions qui rendent un pseudo (`search_bentos`, `bento_matches`,
`follow_list`, `list_bento_comments`, `post_comment`, `list_notifications`).
Écrire la migration a montré ce que cela coûtait : un `drop` puis un `create`
de six fonctions en service, et, pour les notifications, un tableau de
tampons à aligner sur `actor_pseudos`. Les comptes à tampon se comptent en
dizaines, pas en milliers : une liste lue une fois couvre toutes les surfaces,
sans toucher à une seule fonction en service.

La landing lit `guest_badge_at` dans sa sélection (`BENTO_SELECT`), à côté
de `kind` : une colonne de plus, pour la seule page qu'elle rend.

### 6.8 L'ordre de mise en service

La migration d'abord, prouvée compatible ; puis le back-office et la
landing, qui lisent le tampon et l'écrivent ; puis la mise à jour à distance
de l'app. **Aucun code ne s'envoie à un invité avant que la mise à jour soit
publiée** : le back-office le rappelle sous le bouton.

---

## 7. Recette

### 7.1 Les contrôles de la base

Deux scripts, dans `apps/mobile/scripts/` :

- **`check-guest-claims.sql`**, en lecture seule, à jouer en production juste
  après l'application : le détail, puis une ligne de sept verdicts, tous à
  `true` (fonctions et droits, tables fermées, clés en cascade, colonnes
  fermées, déclencheurs, interrupteur, données intactes).
- **`check-guest-claims.mjs`**, contre une pile Supabase locale à part
  (`RECETTE-MOBILE.md`), par le vrai `supabase-js`, à la clé anonyme, avec de
  vrais comptes, en treize sections :

1. le tampon : posé d'office sur un profil invité, même quand le créateur ne
   le pose pas ; lisible à la clé anonyme ; ni lui ni la date de réclamation
   ne s'écrivent par un compte ;
2. aucun accès client aux deux tables, ni aux fonctions du back-office, ni
   aux quatre fonctions internes ; l'aperçu et la réclamation exigent une
   session ;
3. tirer un code : la forme `XXXX-XXXX` en base 32 de Crockford, l'échéance
   à 30 jours, l'empreinte seule, l'admin noté, un seul vivant, un profil
   invité seulement ;
4. l'aperçu : il ne consomme rien, lit le code comme on le tape, dit s'il y
   aura fusion, et rend la même erreur pour un code inconnu, échu, révoqué
   ou vide ;
5. le plafond : le onzième essai raté de l'heure refusé, bon code compris ;
   un autre compte épargné ; un bon code jamais compté ; les essais de plus
   d'un jour effacés, ceux de tous les comptes (lot 3) ;
6. un compte anonyme refusé, des CGU exigées sans profil, et le code
   toujours vivant après ces refus ;
7. **sans profil** : l'identifiant pris, l'ancien disparu, CGU datées,
   bentos, abonnés (demande en attente comprise), cœurs, commentaires,
   succès, liens et anciens pseudos suivis, la date de publication
   inchangée, son propre cœur effacé, le code servi, les règles RLS qui le
   reconnaissent, le web qui lit le bento sous son compte, sans l'étiquette ;
8. **la fusion** : son principal gardé, `mon-bento-2`, un seul principal,
   jamais soi-même, un abonné des deux compté une fois, l'accepté qui
   l'emporte sur la demande, le compte bloqué écarté, son cœur effacé, les
   succès réunis, les liens de l'invité à défaut des siens, le tampon et la
   date, les deux anciens pseudos qui mènent à lui et que personne ne prend,
   le registre, le code parti avec le profil invité ;
9. l'édition en double, qui refuse sans rien bouger ;
10. deux réclamations simultanées du même code : une seule passe ;
11. l'interrupteur éteint refuse tout, le tampon reste, rallumé tout repasse ;
12. un compte réclamé se supprime comme un autre ; un profil invité qui a un
    code aussi, son code avec ;
13. la revalidation des pages web, lue par un petit serveur local qui joue la
    landing : les pages du pseudo sans profil, celles des deux pseudos en
    fusion, avec le jeton.

Chaque contrôle est éprouvé par un défaut introduit exprès dans une copie de
la migration, qui doit le faire tomber (§9.1).

### 7.2 Aux appareils

Au simulateur iPhone 17 Pro et iPhone SE, et à l'émulateur Pixel 8, sur la
pile locale :

1. Première ouverture, « J'ai un code d'invité » : code, aperçu, adresse et
   code reçu par Mailpit, CGU, profil récupéré avec son bento, ses abonnés et
   le tampon.
2. Réglages, compte qui a déjà un profil et une adresse : fusion, les
   bentos invités en secondaires, l'ancien pseudo qui redirige.
3. Réglages, compte qui a un profil sans adresse : l'étape du compte gardé,
   puis la fusion.
4. Adresse déjà prise à l'étape 3 : « J'ai déjà un compte », puis le code
   ressaisi depuis les réglages.
5. Code faux, échu, servi ; onze essais ; interrupteur éteint.
6. Brouillon non vide à la réclamation : l'avertissement, puis le bento
   invité à la place.
7. Le tampon sur chaque surface de §5.5, la feuille au toucher, le pseudo
   long coupé au SE, la taille de texte à 130 %, VoiceOver et TalkBack.
8. Le web : le tampon, sa bulle, l'image OG, l'étiquette effacée après
   réclamation.
9. Le back-office : tirer un code, le message, l'interrupteur, la date de
   réclamation, le filtre.

---

## 8. Lots

1. **La base** : la migration, `check-guest-claims.sql` et
   `check-guest-claims.mjs` contre une pile Supabase locale à part, avec des
   défauts introduits exprès (une clé sans cascade, un code échu accepté, la
   fusion qui perd un abonné, la colonne du tampon ouverte aux clients…), qui
   doivent tous être attrapés.
2. **Le back-office** : tirer et révoquer un code, le message à copier,
   l'interrupteur du tampon, la date de réclamation, le tampon posé à la
   création d'un bento invité ; leurs tests.
3. **La landing** : le tampon à côté du pseudo et son libellé, l'étiquette
   qui ne se montre plus pour un profil réclamé, l'e2e ; la politique de
   confidentialité relue.
4. **Les données de l'app** : les types, la lecture du tampon partout,
   `src/lib/guest-claim.ts` et ses tests contre le bouchon PostgREST, le
   composant du tampon et sa feuille.
5. **Les écrans de l'app** : la saisie du code à la première ouverture et
   dans les réglages, l'aperçu, l'enchaînement sur le compte gardé et les
   CGU, la réclamation, la fusion, les erreurs ; le tampon posé partout.
6. **La recette et les documents** : §7.2, la DoD point par point,
   `RECETTE-MOBILE.md`, la roadmap et cette spécification ; la mise à jour à
   distance préparée, publiée par Clément.

---

## 9. Livraison

Sur `feat/ux-35-reclamation`, partie de `main` après la fusion de la
spécification (PR #145).

### 9.1 Lot 1 · La base

Fait le 1er décembre 2026, contre une pile Supabase locale à part
(`bento-pop-c35`, API sur 54351, base sur 54352, montée comme le dit
`RECETTE-MOBILE.md`), à côté de celles des autres sessions, sans y toucher.

- **`20261202100000_guest_claims.sql`** : les neuf clés en cascade, les deux
  colonnes et leur index, le tampon posé d'office, l'interrupteur, les deux
  tables, les deux fonctions du back-office, l'aperçu, la réclamation et sa
  fusion, quatre fonctions internes, le déclencheur des pages web étendu.
  Rejouable : appliquée deux fois de suite, elle ne change rien de plus.
- **`check-guest-claims.mjs`** : 84 contrôles en treize sections (§7.1),
  tous verts. Le ménage de fin retire tout, et la pile en ressort vide.
- **`check-guest-claims.sql`** : sept verdicts, tous à `true` sur la pile
  locale.

**Douze défauts introduits exprès**, un par un, dans une copie de la
migration : une clé sans cascade, un code échu accepté, la fusion qui perd
les abonnés, la colonne du tampon ouverte aux clients, le plafond à 100, un
compte anonyme qui réclame, l'aperçu qui consomme le code, l'abonnement à
soi-même gardé, un profil invité sans tampon, la fusion qui ne revalide pas
le web, un compte bloqué devenu abonné, le déclencheur des pages web qui
ignore la réclamation. **Tous attrapés** par au moins un contrôle du script ;
trois aussi par les verdicts SQL.

Les défauts ont trouvé **deux failles dans les contrôles eux-mêmes**,
corrigées avant le second passage :

- le ménage oubliait un profil invité pris par un compte de test quand un
  défaut laissait passer la réclamation : il retire maintenant tout profil
  qui porte l'identifiant d'un compte de test ;
- le contrôle 13 se laissait tromper : créer un bento publié revalide déjà
  ses pages, en différé, et ces demandes arrivaient après le début du
  contrôle. Il attend maintenant que plus rien n'arrive avant de réclamer.

**Décidé en écrivant la base**, et reporté plus haut :

- **D17 révisée** : l'app lit d'un coup la liste des comptes à tampon,
  plutôt que de faire rendre le tampon par six fonctions en service (§6.7) ;
- un refus attendu est **rendu**, pas levé, pour que l'essai raté reste
  compté (§6.4) ;
- la base pose le tampon à la naissance d'un profil invité, le back-office
  n'a rien à écrire (§6.2) ;
- le registre des suppressions note `deleted_by = 'reclamation'` pour un
  profil fusionné (§6.5).

**Compatible : la batterie existante, avant et après.** Les treize contrôles
de `apps/mobile/scripts` qui tournent sur cette pile, joués sur la base remise
à la migration d'avant (`20261201190000`), puis après `migration up` :
**mêmes résultats, script par script**. `check-privileges.ts` (75 contrôles,
dont les lectures et écritures des versions publiées), `check-types.ts`,
`check-achievements.mjs`, `check-admin-users.mjs`, `check-follows.mjs`,
`check-notifications.mjs`, `check-popular-items.mjs`,
`check-social-links.mjs`, `check-social.mjs`, `check-whys.mjs` et
`check-write-path.mjs` passent des deux côtés. Deux échecs existaient déjà
avant la migration, à l'identique :

- `check-search-bentos.mjs` attend des items que le catalogue local, vide,
  n'a pas ;
- `check-public-bento.ts` bute sur le profil invité `invite<horodatage>` que
  chaque passage de `check-privileges.ts` laisse derrière lui, avec un bento
  publié : un après le premier passage, deux après le second. Sur une base
  neuve migrée, il n'a rien à vérifier et passe.

`check-account.mjs` n'a pas tourné : il lit ses codes dans Mailpit, que
cette pile ne démarre pas. La migration ne touche ni l'authentification ni
`delete_own_account`, que le contrôle 12 rejoue.


**Pas encore en production.** La migration attend que Clément l'applique,
dans l'éditeur SQL de « My Bento Pop », puis joue `check-guest-claims.sql`.

### 9.2 Lot 2 · Le back-office

Fait le 1er décembre 2026, sur la même branche.

- **`src/lib/guest-claim.ts`**, fonctions pures : l'état du dernier code de
  chaque profil, le message à copier (texte brut, trois puces, l'échéance à
  l'heure de Paris), la traduction des refus de la base, et
  `GUEST_CLAIM_APP_LIVE`, faux jusqu'à la mise à jour de l'app (lot 6) :
  tant qu'il l'est, le dialogue demande de ne rien envoyer. 12 tests.
- **La liste** (`utilisateurs/page.tsx`) lit le tampon et la date de
  réclamation, et relit sans eux si la migration n'est pas encore appliquée
  (`42703`) ; elle lit les codes sans leur empreinte, et une table absente
  (`PGRST205`) rend une liste vide : le back-office peut partir avant la
  migration sans casser l'écran.
- **Trois actions serveur**, chacune au journal (`invite.code_tire`,
  `invite.code_annule`, `compte.tampon`), inscrites au test de couverture du
  journal : `issueGuestCode`, `revokeGuestCode`, `setGuestBadge`. Le code en
  clair n'entre ni au journal ni dans les journaux du serveur.
- **L'écran** : la pastille « Tampon », « Réclamé le … » et « Code actif
  jusqu'au … » dans la cellule du pseudo ; le filtre « Avec tampon » ; la
  case « Tampon d'invité » dans « Modifier » ; le dialogue « Code ».
- **La page « Nouveau bento invité »** ne dit plus que personne ne pourra
  jamais s'y connecter : l'invité pourra le réclamer.
- **Les types** de `packages/supabase-mobile` portent les deux colonnes,
  l'interrupteur, la table des codes et les quatre fonctions.

**Recetté** contre la pile c35, session d'admin simulée, dans le navigateur :
la liste et ses pastilles, un code tiré dont l'empreinte rangée est bien
celle du code affiché, un nouveau tirage qui demande confirmation et révoque
l'ancien en base, l'annulation, le tampon posé puis retiré, le filtre. **Deux
défauts trouvés et corrigés** : le presse-papiers refusé par le navigateur
intégré laissait l'admin sans copie (repli sur la sélection et la copie
classique, qui a marché) ; la confirmation coupait « ? » seul sur sa ligne
et renvoyait « Fermer » à la ligne (espace insécable, dialogue élargi).

Lint, typage, 378 tests et `next build` du back-office au vert ; typage de
l'app et de la landing au vert avec les types étendus.

### 9.3 Lot 3 · La landing

Fait le 1er décembre 2026, sur la même branche.

- **`components/bento/GuestStamp.tsx`** : le dessin (le contour exact de
  `seal-check`, repris de l'icône, rouge Bento, contour encre, coche crème,
  penché de −6°), le bouton du titre et la bulle.
- **`lib/bento/queries.ts`** lit `guest_badge_at`, et relit sans lui sur une
  base d'avant la migration (`42703`), avant les replis plus anciens ; le
  tampon vaut pour un bento publié comme pour un compte en préparation.
- **`BentoIdentity`** pose le tampon dans le titre et la bulle juste après ;
  la pastille « Invité » de l'avatar reste réglée par `kind`, donc s'efface
  d'elle-même à la réclamation.
- **L'image OG** porte le tampon après le pseudo, dont la taille suit
  désormais la longueur. Corrigé en passant, **un défaut d'avant le
  chantier** : un pseudo de 14 caractères ou plus sortait du cadre ; jusqu'à
  13, rien ne change.
- **La politique de confidentialité** dit les profils d'invités : ce que
  l'équipe compose, le code et son empreinte, les essais erronés, la
  réclamation, la durée de chaque chose.
- **La migration du lot 1, corrigée** : la purge des essais erronés ne visait
  que le compte qui réessaie, alors que la politique promet leur effacement
  passé 24 heures. Elle les efface maintenant tous à chaque appel. Un 85e
  contrôle le garde, et un 13e défaut introduit exprès (l'ancienne purge) le
  fait tomber.
- **L'e2e** : cinq tests de plus. Le tampon et sa bulle sur un profil
  invité ; le tampon gardé, l'étiquette effacée et « À la une » revenue sur un
  profil réclamé ; aucun tampon sur un membre ; la page rendue sans tampon
  sur une base d'avant la migration ; l'image de partage d'un profil réclamé,
  qui ne doit pas retomber sur l'image de marque.

**Recetté** dans le navigateur, contre la pile c35, aux largeurs 375 et 1280
px : le tampon mesure 39 px pour un titre de 44, soit un caractère de large ;
la bulle s'ouvre et se ferme ; le profil réclamé garde le tampon sans
l'étiquette. **Trois défauts trouvés et corrigés** :

- avec un pseudo long, le tampon passait seul à la ligne : le titre
  rétrécit désormais pour les garder ensemble, mesuré jusqu'au pire cas, un
  pseudo de 20 caractères à 21,6 px sur un écran de 375 ;
- sur l'image de partage, le même pseudo sortait du cadre et le tampon se
  posait sur ses dernières lettres ;
- « @pseudo est passé dans l'émission » s'accordait au masculin pour une
  invitée : la phrase devient « Le compte @pseudo est passé dans
  l'émission », ici, dans l'app (§5.10) et au back-office.

### 9.4 Lot 4 · Les données de l'app

Fait le 1er décembre 2026, sur la même branche.

- **`src/lib/guest-claim.ts`** : le code tel qu'on le tape (lu comme la base
  le lit, formaté `XXXX-XXXX` pendant la frappe, complet à huit caractères),
  l'aperçu et la réclamation, les textes des refus (§5.2), la liste des
  comptes à tampon et sa lecture, la phrase de la feuille. 19 tests, dont 9
  contre le bouchon PostgREST : noms des fonctions, arguments, refus rendus
  sans lever, liste vide sur une base d'avant la migration.
- **`components/guest/use-guest-badges.ts`** : la liste lue une fois pour
  toute l'app, à la clé anonyme, gardée dix minutes, relue au retour au
  premier plan par un seul écouteur ; `useHasGuestBadge` pour une surface.
- **`lib/app-config.ts`** lit `guest_claims_enabled`, et relit sans elle sur
  une base d'avant la migration (`42703`) : sans ce repli, une colonne
  manquante aurait fait tomber toute la configuration, maintenance comprise.
- **`design/brand/GuestStamp.tsx`** et ses règles sans React Native
  (`guest-stamp-rules.ts`, 4 tests, dont un qui vérifie que l'app et le web
  dessinent le même sceau), **`components/guest/GuestStampSheet.tsx`**, et
  la fiche `docs/design-v2/design-system/components/GuestStamp/README.md`.
  Le tampon porte son rôle et son libellé en clair, comme le garde-fou
  d'accessibilité l'exige de tout tapable, et se tait hors de l'en-tête d'un
  profil.
- **Le spécimen** au catalogue, page « Marque » : le tampon après un pseudo
  en `title-2`, `body-strong` et `subhead-strong`, un pseudo trop long
  tronqué, quatre tailles seules, la feuille.

Lint, typage et 1 182 tests de l'app au vert. **Rendu au simulateur** iPhone
17 Pro, sur un jeu de simulateurs à part et un Metro à part (8095), avec la
build de développement du jour copiée dans le banc c35 : le tampon et la
feuille rendent comme prévu. **Validé par Clément le 1er décembre** (D21),
sur deux captures du catalogue : le dessin tel quel, à poser partout au lot 5.

### 9.5 Lot 5 · Les écrans de l'app

Fait le 1er décembre 2026, sur la même branche.

- **Le tampon posé partout** (D22) : une prop `guest` sur `PostHeader`,
  `AccountRow`, `ProfileHeader`, `Comment` et `TopBar` (titre et sur-titre),
  un morceau `guest` dans `NotificationRow`, `guest` sur `ShareCard`, dont
  le pseudo garde la place du tampon dans son calcul de taille. Branchés sur
  « La table », la page d'un bento (en-tête, barre du haut, image partagée,
  profil pas en ligne), « Trouver », « Mêmes goûts », les abonnés, les
  demandes, les comptes bloqués, les commentaires, les notifications et le
  sur-titre du composer.
- **Une feuille pour toute l'app** : `GuestStampHost`, monté à la racine
  comme les autres hôtes, ouvert par `useGuestMarks`, qui rend pour chaque
  compte de quoi poser son tampon. La liste des comptes à tampon dit aussi
  lesquels ne sont pas réclamés : leur feuille ajoute « Son bento a été
  composé par l'équipe ».
- **Le lecteur d'écran** (D23) : « invité de Bento Pop » après le pseudo
  dans le libellé du post, de la ligne, du commentaire, de la notification
  et du résultat de recherche ; un bouton dans l'en-tête du profil.
- **L'écran « Code d'invité »** (`app/account/guest-code.tsx`) et ses quatre
  étapes : le code, l'aperçu, « Garde ton compte » qui pousse l'écran du 28
  et reprend seul au retour, les CGU sans profil. Les deux entrées, à
  l'accueil et dans les réglages, derrière l'interrupteur.
- **Écarts au dessin de §5**, sans changer une décision : l'aperçu montre le
  Popy, le pseudo, son tampon et le nom, sans la vignette du bento ; la
  feuille se ferme par sa croix, comme celle d'un succès, sans bouton
  « Fermer » ; dans une notification, le tampon ne se touche pas, la ligne
  entière s'ouvre déjà.

Typage, lint et 1 190 tests de l'app au vert, dont huit de plus pour les
libellés et l'image partagée.

**Recetté au simulateur iPhone 17 Pro**, contre la pile c35 relancée avec
Mailpit : à la première ouverture, « J'ai un code d'invité », le code formaté
à la frappe, l'aperçu, le compte gardé par une adresse et son code reçu par
Mailpit, les CGU, la réclamation, et l'arrivée sur son profil avec son tampon
et son abonné ; puis, depuis les réglages, la fusion d'un second profil
invité, son bento devenu `mon-bento-2` ; le tampon dans le fil, sur le profil,
dans le composer et dans « Trouver », sa feuille ouverte depuis le fil et
depuis le profil ; un code faux refusé sous le champ. Vérifié en base à chaque
étape. **Trois défauts trouvés et corrigés** :

- le profil pas encore en ligne n'avait pas de tampon (`NotPublished`) ;
- les résultats de « Trouver », qui ont leur propre libellé, ne disaient pas
  le tampon au lecteur d'écran ;
- les messages de refus et la phrase de la feuille mêlaient l'apostrophe
  droite à l'apostrophe typographique des écrans.

**Laissé au lot 6**, avec la recette de §7.2 : l'iPhone SE, l'émulateur
Android, la taille du texte à 130 %, VoiceOver et TalkBack en vrai.

La build de développement copiée dans le banc visait la pile d'une autre
session : son adresse est figée dans `EXConstants.bundle/app.config`, pas dans
le code servi par Metro. Rebranchée sur la pile c35 en modifiant ce fichier
dans la copie, re-signée, réinstallée, comme le dit `RECETTE-MOBILE.md`.

### 9.6 Lot 6 · La recette et les documents

Fait le 1er décembre 2026, sur la même branche, contre la pile c35 : un
iPhone SE neuf dans le jeu de simulateurs du banc, avec la même build
rebranchée ; un Pixel 8 à l'émulateur, avec une build de debug Android
construite depuis le worktree (`RECETTE-MOBILE.md`, « Une build de debug
Android sans dev client »).

| Cas de §7.2 | Où |
| --- | --- |
| 1. Première ouverture, code, aperçu, adresse, CGU, profil | 17 Pro (lot 5), SE, Pixel 8 |
| 2. Fusion d'un compte gardé, depuis les réglages | 17 Pro (lot 5) |
| 3. Profil sans adresse : « Garde ton compte », puis la fusion | Pixel 8 |
| 4. Adresse déjà prise, « J'ai déjà un compte », code ressaisi | SE |
| 5. Code faux, servi ; interrupteur éteint | 17 Pro (lot 5), Pixel 8 ; échu et onze essais par les contrôles 4 et 5 de la base |
| 6. Brouillon d'une case : l'avertissement, puis le bento invité | Pixel 8 |
| 7. Le tampon partout, la feuille, le pseudo long, le texte grand, les lecteurs d'écran | les trois |
| 8. Le web | navigateur (lot 3) |
| 9. Le back-office | navigateur (lot 2) |

Ce qui a été vu :

- **Au SE**, un invité au pseudo de 20 caractères, le plus long permis :
  pseudo et tampon tiennent sur une ligne dans l'aperçu, le profil et le fil.
  Texte du système au plus grand (l'app plafonne à 130 %) : dans l'en-tête
  du profil, le pseudo passe sur deux lignes et le tampon reste à sa droite ;
  dans le fil et « Trouver », le pseudo se coupe par l'ellipse et le tampon
  reste visible ; l'aperçu d'une fusion défile ; l'accueil remet ses deux
  liens l'un sous l'autre.
- **Au Pixel 8**, à 100 et 200 % : le code tapé en minuscules sans tiret,
  affiché `XXXX-XXXX` ; le composer, le profil, le fil, « Trouver » et
  l'accueil. Après la fusion du cas 3, le bento du membre reste son
  principal, celui de l'invité devient `mon-bento-2`, et l'ancien pseudo
  entre dans son historique ; vérifié en base à chaque cas.
- **VoiceOver** lit les lignes du fil et de « Trouver » avec « invité de
  Bento Pop », et l'en-tête du profil comme un bouton. **TalkBack** annonce
  « Invité de Bento Pop. Button. Ouvre l'explication » (l'AVD est en
  anglais), ouvre la feuille au clavier, le focus sur « Fermer ». Dans le
  fil, le tampon est absent de l'arbre que lit TalkBack
  (`uiautomator dump --compressed`), et la ligne le dit : D23 tenu aux deux
  plateformes.
- Les 85 contrôles de la base, rejoués après la recette : aucun échec. La CI
  rejouée en local sur la tête de la branche : lint, typage, tests et builds
  au vert ; l'e2e de la landing, au vert au lot 3, n'a pas bougé depuis.

**Deux défauts trouvés et corrigés** (`6d3f6be`) :

- au SE, le lien « J'ai un code d'invité » faisait déborder le texte
  d'accueil de 29 points, qu'il fallait défiler pour lire en entier, ce qui
  n'arrivait pas avant le 35. Sur un écran de moins de 720 points de haut,
  les deux liens tertiaires partagent une rangée, et reviennent l'un sous
  l'autre dès que le texte grandit : un écart à D20 (« sous »), sur les
  petits écrans seulement ;
- dans l'aperçu, le titre se lisait sans le tampon : il dit maintenant
  « @pseudo, invité de Bento Pop » (D23).

**Constatés et laissés** :

- au SE, clavier levé, « Vérifier » passe sous le clavier : la touche
  « accéder » valide, et la page défile, comme les autres écrans du compte
  (chantier 34) ;
- sur Android, l'ellipse d'un pseudo coupé laisse avant le tampon un blanc
  d'un caractère au plus : la coupe tombe sur un caractère entier ;
- « Trouver » montre deux fois un compte fusionné, un résultat par bento,
  voulu depuis le chantier 20 ;
- le drapeau `GUEST_CLAIM_APP_LIVE` du back-office reste faux dans cette
  branche : il ne passe à vrai qu'une fois la mise à jour publiée (§9.7).

### 9.7 La mise en service

Dans l'ordre de §6.8, chaque étape seulement quand la précédente est faite.

1. **Fusionner la PR du chantier.** Rien ne change en production : le
   back-office et la landing tiennent sans la migration (repli sur `42703`
   et `PGRST205`), et l'app en service ne connaît pas le 35.
2. **Appliquer la migration** sur la base mobile, projet « My Bento Pop »
   (`ggjgktbcqumfxrixcdyx`), dans un onglet vide de l'éditeur SQL du
   Studio : `apps/mobile/supabase/migrations/20261202100000_guest_claims.sql`,
   en entier. Relu en production le 1er décembre au soir, en lecture seule :
   les neuf clés vers `users` sont exactement celles que la migration
   recrée, aucun profil invité, la migration pas encore appliquée.
3. **Contrôler** par `apps/mobile/scripts/check-guest-claims.sql`, en
   lecture seule, dans un autre onglet vide : la dernière ligne, sept
   verdicts, tous à `true`.
4. **Redéployer** le back-office puis la landing sur Coolify. Le tampon se
   pose alors au back-office et se voit sur le web ; aucun code ne s'envoie
   encore : le dialogue le rappelle.
5. **Après la sortie de la 2.0.0**, publier la mise à jour à distance de
   l'app, depuis `main`, sur la branche `production` d'EAS, pour la runtime
   `2.0.0` (`DEPLOIEMENT-MOBILE.md` §6, `--environment production`
   indispensable). Vérifier ce que sert le serveur par le `curl` de la
   roadmap, puis l'écran « Code d'invité » sur un téléphone, après deux
   démarrages.
6. **Passer `GUEST_CLAIM_APP_LIVE` à `true`** (`apps/admin/src/lib/guest-claim.ts`),
   dans un commit à part, et redéployer le back-office : le dialogue cesse de
   demander d'attendre. Les codes peuvent partir.

**Étapes 1 à 4 faites le 2 décembre 2026.** La PR #150 fusionnée par
Clément à 9 h 36, heure de Paris (`03c23d3`), le back-office et la landing
redéployés par lui avant la migration : la landing servait le texte du 35 et
les pages publiques s'affichaient, par le repli prévu. La migration jouée
ensuite par l'agent, à la demande de Clément, d'un bloc en transaction, par
l'outil Supabase plutôt que par l'éditeur SQL, sans ligne dans
`schema_migrations`, comme les migrations jouées au Studio depuis le
23 octobre. Avant, en lecture seule : la fonction
`revalidate_landing_visits` en production identique à celle de
`20261024100000_profile.sql`, que la migration étend. Après : les neuf
fonctions identiques au fichier de `main` (empreintes md5), les sept
verdicts de `check-guest-claims.sql` à `true`, dix clés vers `users` (les
neuf et celle des codes), toutes en cascade, 94 profils, aucun code ; les
pages publiques toujours servies. Restent les étapes 5 et 6, après la
sortie de la 2.0.0.

**Étapes 5 et 6, le 7 décembre 2026.** L'étape 5 n'a plus d'objet : les
builds de sortie de la 2.0.0, iOS 21 (`62b2abd`) et Android 19 (`1e64a5a`),
partent de `main` après la fusion du 35 et l'embarquent, publiées sur les
deux stores le 6 décembre ; `guest_claims_enabled` est allumé en production.
Le drapeau passe à `true` dans un commit à part (branche
`feat/codes-invites-en-service`, PR #168), fusionné et le back-office
redéployé le même jour : les codes peuvent partir.

---

## 10. Definition of Done

Relue point par point le 1er décembre 2026, au lot 6 ; le treizième point
refermé le 7 décembre.

1. ✅ Un invité réclame son profil à la première ouverture, avec un code de
   l'équipe, et retrouve bento, abonnés, succès et adresse publique :
   contrôle 7 de la base, cas 1 à l'iPhone 17 Pro, au SE et au Pixel 8.
2. ✅ Un membre réclame depuis les réglages, et la fusion ne perd rien
   (§6.5), son ancien pseudo d'invité redirigeant vers lui : contrôle 8, cas
   2 au 17 Pro, cas 3 au Pixel 8, cas 4 au SE.
3. ✅ On ne réclame qu'avec un compte gardé, exigé par la base : contrôle 6,
   « Garde ton compte » aux cas 1 et 3.
4. ✅ Un code ne sert qu'une fois, dans les 30 jours ; les essais sont
   plafonnés ; la base ne garde que son empreinte : contrôles 3 à 5, code
   servi refusé au Pixel 8.
5. ✅ Toute clé vers `users` est en cascade, et un contrôle le garde : le
   verdict `cles_en_cascade` de `check-guest-claims.sql`, et un défaut
   introduit exprès qu'il attrape (§9.1).
6. ✅ Le tampon, validé au catalogue par Clément, se voit sur chaque surface
   de §5.5, et ouvre sa feuille : lots 4 et 5, aux trois appareils au lot 6.
7. ✅ L'étiquette « Invité » s'efface à la réclamation, dans l'app et sur le
   web : lots 3 et 5, contrôle 7.
8. ✅ Le back-office tire un code, pose ou retire le tampon, et montre la
   date de réclamation : lot 2.
9. ✅ `guest_claims_enabled` coupe la réclamation sans nouvelle version :
   contrôle 11, les entrées disparues au Pixel 8.
10. ✅ La 1.1, la 0.1.0 et la 2.0.0 sans la mise à jour lisent comme avant :
    la batterie existante inchangée avant et après la migration (§9.1) ;
    aucune fonction en service ne change de signature (D17).
11. ✅ Le lecteur d'écran dit le tampon, et la taille du texte le fait
    grandir sans casser une ligne : VoiceOver et TalkBack, 130 % au SE,
    200 % au Pixel 8 (§9.6).
12. ✅ La recette de §7.2 aux trois appareils (§9.6).
13. ✅ La migration prouvée compatible ; la CI rejouée en local ; appliquée et
    contrôlée le 2 décembre (§9.7) ; la mise à jour à distance sans objet, la
    2.0.0 des stores embarquant le chantier (étape 5 de §9.7).

---

## 11. Décisions

| # | Décision | Pourquoi |
| --- | --- | --- |
| **D1** | On réclame dans l'app, par un code, à la première ouverture ou plus tard dans les réglages ; pas de lien qui porte le code | QCM. Un seul endroit pour l'invité ; le lien reste possible plus tard, sans rien de natif (§3) |
| **D2** | Un compte qui a déjà un profil fusionne avec le profil invité, sans passer par l'équipe | QCM. Le créateur qui a déjà l'app est le plus engagé ; lui dire « écris-nous » serait le freiner |
| **D3** | L'adresse est obligatoire pour réclamer | QCM. Le profil public d'un créateur ne doit pas se perdre avec le téléphone ; c'est la condition du 14 (« une vraie authentification par email ») |
| **D4** | L'étiquette « Invité » s'efface à la réclamation | QCM. Elle dit « composé par l'équipe », ce qui n'est plus vrai |
| **D5** | Un petit tampon Bento Pop, de quelques caractères au plus, collé au pseudo partout où il s'affiche, comme la coche d'Instagram | Demandé par Clément après le QCM, puis précisé en QCM : le passage dans l'émission doit rester visible |
| **D6** | Tous les invités portent le tampon, réclamés ou non | QCM. Avant réclamation, il s'ajoute à l'étiquette ; après, il reste seul |
| **D7** | Le back-office pose ou retire le tampon sur n'importe quel compte | QCM. Un invité qui avait déjà son compte doit pouvoir l'avoir ; une erreur doit pouvoir se retirer |
| **D8** | Toucher le tampon ouvre une petite feuille explicative | QCM. Peu de travail, sur le modèle d'`AchievementSheet` |
| **D9** | Le code : 8 caractères en base 32 de Crockford, lu `XXXX-XXXX` ; seule son empreinte `sha256` est rangée ; une fois, 30 jours, un seul vivant par profil invité ; montré une seule fois au back-office | Facile à dicter et à taper ; 2⁴⁰ codes contre quelques profils vivants et 10 essais par heure ; une fuite de la base ne livre aucun code |
| **D10** | Réclamer change l'identifiant du profil invité ; les neuf clés vers `users` passent en `on update cascade`, et un contrôle exige qu'une clé future suive | Une instruction, atomique, qui porte tout et ne touche aucune politique ; copier ligne à ligne oublierait la prochaine table |
| **D11** | La base exige un compte gardé, lu comme pour commenter | D3 tenu par la base, pas seulement par l'écran ; la règle du 22 existe déjà |
| **D12** | Un aperçu vérifie le code sans le consommer ; toutes les causes de refus rendent la même erreur | On montre « C'est bien toi ? » avant d'engager le compte ; une erreur unique n'apprend rien à qui essaie |
| **D13** | 10 essais ratés par compte et par heure, aperçu et réclamation comptés ensemble | Arrête un script, ne gêne pas une faute de frappe ; un compte anonyme neuf coûte un captcha |
| **D14** | En fusion, le membre garde son pseudo, son principal et ses liens ; les bentos invités deviennent secondaires ; le pseudo invité entre dans ses anciens pseudos | Son identité dans l'app ne change pas sous ses pieds ; les liens partagés de l'invité mènent à lui, et la règle du 21 lui rend le pseudo s'il le veut |
| **D15** | Le tampon est une colonne, `users.guest_badge_at`, écrite par le service seul et posée par la base à la naissance d'un profil invité ; `kind` garde l'étiquette | `kind` passe à `member` à la réclamation, il ne peut pas porter le tampon ; une colonne fermée aux clients empêche de se le poser soi-même |
| **D16** | `users.claimed_at` date la réclamation | Le back-office le montre ; le registre des codes le dit aussi, mais un profil fusionné y perd sa trace |
| **D17** | **Révisée au lot 1** : l'app lit d'un coup la liste des comptes à tampon, et chaque surface y regarde ; la landing lit la colonne dans sa sélection | Partout où un pseudo s'affiche (D5), sans refaire six fonctions en service ; les comptes à tampon se comptent en dizaines (§6.7) |
| **D18** | Le parcours : code, aperçu, compte gardé par l'écran existant, CGU s'il n'y a pas de profil, réclamation, profil | Réutiliser `keep.tsx` tel quel évite un second parcours d'adresse à tenir |
| **D19** | Un brouillon local non publié est remplacé par le bento invité, et l'aperçu le dit | Le profil réclamé porte déjà son bento ; garder les deux demanderait un second parcours de publication |
| **D20** | À l'accueil, un lien tertiaire sous « J'ai déjà un compte » ; dans les réglages, une ligne dans les deux états du compte | Même place que l'entrée voisine ; un membre gardé doit pouvoir fusionner aussi |
| **D21** | Le tampon : le sceau de `seal-check` en plein, rouge Bento, contour encre, coche crème, un peu plus que la taille du texte qu'il suit, penché de −6°, à plat ; **validé au catalogue par Clément le 1er décembre** | La marque (rouge, encre, « collé à la main ») sans copier la coche bleue ; les ombres franches sont réservées (§4.7) |
| **D22** | Le tampon se pose sur chaque surface d'identité de §5.5, pas dans les phrases | Une marque d'identité suit le nom, pas le texte qui le cite |
| **D23** | Le lecteur d'écran lit « invité de Bento Pop » dans le libellé des lignes ; le tampon n'est un bouton que dans l'en-tête du profil | Un bouton de plus dans chaque ligne alourdirait la lecture de tout le fil |
| **D24** | Sur le web, le tampon suit le `<h1>`, avec une bulle au clic, et l'image OG le porte ; la pastille « ◆ Invité » reste pour un profil non réclamé | Le web suit le profil de l'app (21) |
| **D25** | Au back-office : le code dans un dialogue, avec un message à copier en texte brut à puces, le tampon dans « Modifier », la date de réclamation et un filtre « Avec tampon » ; la base pose le tampon à la création d'un bento invité (§6.2) | Pas de page de détail aujourd'hui (§4.8) : la liste et ses dialogues suffisent |
| **D26** | Le chantier ne retient pas la sortie store : la base, le back-office et la landing partent quand ils sont prêts, l'app par une mise à jour à distance après la 2.0.0 ; aucun code envoyé avant | **Une exception à la règle du 17 septembre**, qui attend tous les chantiers de la roadmap avant la sortie : celui-ci, ajouté après la refonte, n'a besoin d'aucune build (§4.10), et le compter retarderait une 2.0.0 qui n'attend plus que sa build de production. **Confirmée par Clément le 1er décembre** |
| **D27** | `app_config.guest_claims_enabled` coupe la réclamation sans nouvelle version ; le tampon reste | Comme `follows_enabled` (23) et `comments_enabled` (22) |

---

## 12. Suivis

- **Le lien qui porte le code** (D1), si saisir le code s'avère pénible.
- **Relier le tampon à l'épisode** où l'invité est passé : la feuille y
  mènerait, mais le profil vit dans la base mobile et l'épisode dans celle de
  la landing.
- **Une page de détail d'un utilisateur** au back-office, si la liste
  s'alourdit de dialogues.
- **La politique de confidentialité** : relue au lot 3, elle dit déjà, ou
  dira, que l'équipe compose des profils pour ses invités et qu'ils peuvent
  les réclamer.
