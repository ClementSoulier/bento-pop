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
« @pseudo est passé dans l'émission. », et pour un profil pas encore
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
  ouvre une bulle (`popover` du HTML, sans bibliothèque) avec la phrase de la
  feuille. Pour un lecteur d'écran, le texte « invité de Bento Pop ».
- L'image OG le porte aussi, à côté de `@pseudo`.
- La pastille « ◆ Invité » de l'avatar reste pour un profil pas encore
  réclamé, et disparaît avec la réclamation.

### 5.9 Le back-office (D25)

Dans la liste des utilisateurs :

- **la cellule du pseudo** montre le tampon quand il est posé, et
  « Réclamé le 12 déc. 2026 » pour un profil réclamé ;
- **un filtre de plus**, « Avec tampon » ;
- **« Modifier »** gagne une case « Tampon d'invité », pour tout compte ;
- **« Code »**, sur un profil invité seulement, ouvre un dialogue : l'état du
  code vivant (« Actif jusqu'au … », tiré par qui), « Tirer un nouveau
  code » (qui annule l'ancien, et le dit), puis le code en clair, une seule
  fois, et le message à copier ;
- **la création** d'un bento invité pose le tampon.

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
| Feuille | « Invité de Bento Pop », « @pseudo est passé dans l'émission. », « Son bento a été composé par l'équipe. » |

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

La migration pose `guest_badge_at = now()` sur tout profil `editorial` : il
n'y en a aucun au 1er décembre (§1.2), la ligne est là pour la pile locale et
pour ce qui naîtrait d'ici l'application.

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
- `preview_guest_claim(p_code text) returns table (pseudo, display_name,
  avatar, bento_id, bento_slug, has_profile)`, aux comptes connectés, anonymes
  compris : normalise le code (majuscules, sans tirets ni espaces, `O` lu `0`,
  `I` et `L` lus `1`, comme le veut Crockford), le cherche, et rend de quoi
  montrer l'aperçu, plus `has_profile`, qui dit à l'app si ce sera une fusion.
  Ne consomme rien. Un code inconnu, échu, révoqué ou déjà servi rend la même
  erreur, `guest_code_invalid`, pour ne rien apprendre à qui essaie.
- `claim_guest_profile(p_code text, p_terms_accepted_at timestamptz) returns
  text`, aux comptes connectés : rend le pseudo du profil obtenu. Dans
  l'ordre :
  1. refuse sans session, interrupteur éteint (`guest_claims_disabled`), ou
     compte non gardé, lu comme au chantier 22 :
     `not is_anonymous and email is not null` dans `auth.users`
     (`guest_claim_needs_kept_account`, D11) ;
  2. plafonne : au-delà de 10 essais ratés dans l'heure, aperçu et
     réclamation comptés ensemble, `guest_claim_rate_limited` (D13) ;
  3. trouve et verrouille le code (`for update`) et le profil invité ;
  4. **sans profil** à `auth.uid()` : exige `p_terms_accepted_at`, puis
     l'`update` de §1.3, avec `claimed_at = now()` et `guest_badge_at`
     gardé ;
  5. **avec un profil** : la fusion de §6.5 ;
  6. marque le code servi (`used_at`, `used_by`) ;
  7. demande la revalidation des pages web des deux pseudos (§6.6).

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
   (`kind = 'editorial'`, motif « Fusionné avec un compte »).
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
  voulu ; `updated_at` qui avance sur les bentos est à vérifier contre le tri
  de « La table » (§7.1).

### 6.7 Les lectures du tampon (D17)

Le tampon se lit dans `users.guest_badge_at`, à côté du pseudo :

- par les sélections PostgREST de l'app et de la landing, qui lisent déjà
  `kind` : une colonne de plus ;
- par les six fonctions qui rendent un pseudo : `search_bentos`,
  `bento_matches`, `follow_list`, `list_bento_comments`, `post_comment`,
  `list_notifications`. Changer leur forme de retour demande un `drop` puis
  un `create`, et leurs droits redonnés à l'identique ; une colonne de plus en
  fin de ligne, que la 1.1 et la 0.1.0 ignorent, comme au chantier 21 (D14 du
  21).

### 6.8 L'ordre de mise en service

La migration d'abord, prouvée compatible ; puis le back-office et la
landing, qui lisent le tampon et l'écrivent ; puis la mise à jour à distance
de l'app. **Aucun code ne s'envoie à un invité avant que la mise à jour soit
publiée** : le back-office le rappelle sous le bouton.

---

## 7. Recette

### 7.1 Les contrôles de la base

`check-guest-claims.sql` et `check-guest-claims.mjs`, contre une pile
Supabase locale à part (`RECETTE-MOBILE.md`), sur une base peuplée d'un
profil invité qui a deux bentos, des cases, des cœurs, des commentaires, des
pourquoi, des abonnés, une demande en attente, un succès, des liens sociaux
et un ancien pseudo :

1. Toute clé vers `public.users(id)` est en `on update cascade`.
2. Les deux colonnes de `users` et les deux tables sont fermées aux clés
   anonyme et `authenticated` ; seules les fonctions y écrivent.
3. Un code tiré par `admin_issue_guest_code` n'est rangé qu'haché ; en tirer
   un second révoque le premier ; un profil membre est refusé.
4. L'aperçu rend le profil sans rien changer ; un code inconnu, échu,
   révoqué ou servi rend la même erreur.
5. Le onzième essai raté de l'heure est refusé, le bon code compris.
6. Un compte anonyme est refusé ; un compte gardé est accepté.
7. **Sans profil** : après réclamation, `users.id = auth.uid()`,
   `kind = 'member'`, CGU, `claimed_at` et tampon posés ; chaque ligne de la
   base peuplée a suivi ; les politiques RLS laissent le compte écrire sur
   son bento.
8. **Avec un profil** : la fusion de §6.5, ligne par ligne : principal
   gardé, slugs renommés, cœurs sur soi effacés, abonnés sans doublon ni
   soi-même, demande en attente gardée, succès réunis, liens, anciens
   pseudos, pseudo de l'invité redirigé par `resolve_pseudo`, ligne de
   `user_deletions`.
9. Une édition commune refuse la fusion, et rien n'a bougé.
10. Un code ne sert qu'une fois, même par deux appels simultanés.
11. L'interrupteur éteint refuse l'aperçu et la réclamation.
12. Les six fonctions rendent le tampon ; leurs droits sont ceux d'avant.
13. Les lectures embarquées de la 1.1 et de la 0.1.0 rendent comme avant.
14. `updated_at` des bentos déplacés ne fait pas remonter un vieux bento en
    tête de « La table » ; sinon, la réclamation le rétablit.

Chaque contrôle est vérifié avec un défaut introduit exprès, qui doit le
faire tomber.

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

À faire.

---

## 10. Definition of Done

1. ⬜ Un invité réclame son profil à la première ouverture, avec un code de
   l'équipe, et retrouve bento, abonnés, succès et adresse publique.
2. ⬜ Un membre réclame depuis les réglages, et la fusion ne perd rien
   (§6.5), son ancien pseudo d'invité redirigeant vers lui.
3. ⬜ On ne réclame qu'avec un compte gardé, exigé par la base.
4. ⬜ Un code ne sert qu'une fois, dans les 30 jours ; les essais sont
   plafonnés ; la base ne garde que son empreinte.
5. ⬜ Toute clé vers `users` est en cascade, et un contrôle le garde.
6. ⬜ Le tampon, validé au catalogue par Clément, se voit sur chaque surface
   de §5.5, et ouvre sa feuille.
7. ⬜ L'étiquette « Invité » s'efface à la réclamation, dans l'app et sur le
   web.
8. ⬜ Le back-office tire un code, pose ou retire le tampon, et montre la
   date de réclamation.
9. ⬜ `guest_claims_enabled` coupe la réclamation sans nouvelle version.
10. ⬜ La 1.1, la 0.1.0 et la 2.0.0 sans la mise à jour lisent comme avant.
11. ⬜ Le lecteur d'écran dit le tampon, et la taille du texte le fait
    grandir sans casser une ligne.
12. ⬜ La recette de §7.2 aux trois appareils.
13. ⬜ La migration prouvée compatible, appliquée et contrôlée ; la CI
    rejouée en local ; la mise à jour à distance publiée.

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
| **D15** | Le tampon est une colonne, `users.guest_badge_at`, écrite par le service seul ; `kind` garde l'étiquette | `kind` passe à `member` à la réclamation, il ne peut pas porter le tampon ; une colonne fermée aux clients empêche de se le poser soi-même |
| **D16** | `users.claimed_at` date la réclamation | Le back-office le montre ; le registre des codes le dit aussi, mais un profil fusionné y perd sa trace |
| **D17** | Le tampon se lit par les sélections et par les six fonctions qui rendent un pseudo, refaites avec une colonne de plus | Partout où un pseudo s'affiche (D5) ; une colonne en fin de ligne est ignorée des versions publiées (21) |
| **D18** | Le parcours : code, aperçu, compte gardé par l'écran existant, CGU s'il n'y a pas de profil, réclamation, profil | Réutiliser `keep.tsx` tel quel évite un second parcours d'adresse à tenir |
| **D19** | Un brouillon local non publié est remplacé par le bento invité, et l'aperçu le dit | Le profil réclamé porte déjà son bento ; garder les deux demanderait un second parcours de publication |
| **D20** | À l'accueil, un lien tertiaire sous « J'ai déjà un compte » ; dans les réglages, une ligne dans les deux états du compte | Même place que l'entrée voisine ; un membre gardé doit pouvoir fusionner aussi |
| **D21** | Le tampon : le sceau de `seal-check` en plein, rouge Bento, contour encre, coche crème, carré de la hauteur de ligne, penché de −6°, à plat ; validé au catalogue avant d'être posé | La marque (rouge, encre, « collé à la main ») sans copier la coche bleue ; les ombres franches sont réservées (§4.7) |
| **D22** | Le tampon se pose sur chaque surface d'identité de §5.5, pas dans les phrases | Une marque d'identité suit le nom, pas le texte qui le cite |
| **D23** | Le lecteur d'écran lit « invité de Bento Pop » dans le libellé des lignes ; le tampon n'est un bouton que dans l'en-tête du profil | Un bouton de plus dans chaque ligne alourdirait la lecture de tout le fil |
| **D24** | Sur le web, le tampon suit le `<h1>`, avec une bulle au clic, et l'image OG le porte ; la pastille « ◆ Invité » reste pour un profil non réclamé | Le web suit le profil de l'app (21) |
| **D25** | Au back-office : le code dans un dialogue, avec un message à copier en texte brut à puces, le tampon dans « Modifier », la date de réclamation et un filtre « Avec tampon » ; la création d'un bento invité pose le tampon | Pas de page de détail aujourd'hui (§4.8) : la liste et ses dialogues suffisent |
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
