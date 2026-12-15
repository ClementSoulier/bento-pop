# Chantier 51 · Mon Bento Pop en version web

> Planifié le 14 décembre 2026, sur la branche `claude/ux-51-web-3a1e89`, à
> partir de `main` (`5a9570c`). Rien n'est en ligne, rien n'est changé en
> production.
>
> **État** : lots 1 et 2 faits et recettés le 14 décembre 2026 (§7.1, §7.2),
> lots 3 et 4 dans la nuit du 14 au 15 (§7.3, §7.4), lots 5 et 6 le 15 (§7.5,
> §7.6). PR #197 fusionnée le 15 décembre à 8 h 16, **en ligne depuis 9 h 13 sur
> <https://app.bento-pop.com>**, annoncée sur le site depuis 15 h 49 (§8).
> Recette en production au §7.7. Restent un vrai Android, le Safari d'un vrai
> Mac et les décisions à relire.
>
> **Ce que demande Clément** : « Activer - Développer Mon Bento Pop version
> web (desktop et mobile) » (14 décembre 2026). La proposition de la
> [roadmap](./MON-BENTO-POP-UX-ROADMAP.md) (§51) est gardée : partir de la
> version web de l'app, un seul code, plutôt que la réécrire dans le site.
>
> **Ses quatre choix, en QCM le 14 décembre 2026** : l'adresse
> `app.bento-pop.com` (D1), toute l'app dès la première version (D2),
> l'adresse mail demandée pour publier (D3), les pages publiques gardées avec
> un lien en plus (D4). Les autres décisions sont prises à l'option
> recommandée et marquées **(à relire)**.
>
> **Planches validées le 14 décembre 2026**, en second QCM : Composer en
> version A, le panneau à droite (D13) ; le pseudo et l'adresse sur le même
> écran (D3) ; les deux ajouts à la base (M1) ; feu vert pour le lot 1.
>
> Voisins : [le chantier 28](./UX-28-COMPTE-RECUPERABLE.md) pour le compte et
> ses codes, [le 48](./UX-48-WEB.md) et [le 1](./UX-01-PAGE-BENTO-PUBLIQUE.md)
> pour les pages publiques du site, le 52 (tablette), qui reprendra la mise en
> page d'ordinateur.

---

## 1. L'état des lieux, vérifié

Fait le 14 décembre 2026, sur l'app compilée (`expo export --platform web`),
ouverte dans Chromium, Firefox et WebKit par Playwright, contre une base
d'essai locale : 1 467 items, 87 bentos réels recopiés des lectures publiques.
Largeurs : 390 × 844 et 1440 × 900.

### 1.1 Ce qui marche déjà

| Parcours                                                          | Chromium | WebKit     | Firefox    |
| ----------------------------------------------------------------- | -------- | ---------- | ---------- |
| Un nouveau venu compose, prend un pseudo, publie (captcha éteint) | 390      | 390        | 1440       |
| Garder son compte par une adresse, code reçu par mail             | 390      | pas essayé | pas essayé |
| Le retrouver dans un navigateur neuf, même pseudo, même bento     | 390      | pas essayé | pas essayé |

- Au téléphone, La table, Trouver, Compose, Notifs, Profil, Réglages, la page
  d'un compte, Crédits et Modifier le profil s'affichent comme dans l'app.
- **Sans aucun compte, on lit tout** : le fil, la recherche, les profils, les
  réglages. Seuls les nombres de j'aime et de commentaires sont refusés.
- Chaque bouton s'atteint par Tab et porte son nom pour le lecteur d'écran.
- Compilation : 4,1 Mo de JavaScript en un fichier, environ 1 Mo compressé.

### 1.2 Ce qui bloque la sortie

| #   | Constat                                                                                                                                                                                                    | Conséquence                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| B1  | Le captcha ne s'affiche pas sur le web (`Captcha.tsx:66` et `:126`). Essai avec une clé posée : 6 s d'attente au lancement, six cases remplies, puis « Publier mon bento » n'aboutit pas                   | Personne ne peut créer de compte, ni recevoir un code de connexion                               |
| B2  | Aucune route du site n'accepte une autre adresse que la sienne. Vu à l'écran sur `/api/blog`, `/api/episodes` et `/api/thermometre/app`                                                                    | Ni articles, ni podcasts, ni sondage, ni newsletter sur `app.bento-pop.com`                      |
| B3  | Sur le web, l'app se compare à la version minimale **d'Android** (`app-config.ts:183`)                                                                                                                     | Le jour où ce minimum passe à 2.5, la version web se bloque sur « Mets l'app à jour »            |
| B4  | Une visite web écrit sa version et une plateforme vide dans `user_telemetry`, à la place de celles du téléphone. Le back-office y lit qui reçoit les notifications de la collection (`push/recipients.ts`) | Un membre en 2.5 qui passe sur le web pourrait ne plus recevoir ces notifications                |
| B5  | Chaque visite crée un compte anonyme, même sans rien faire                                                                                                                                                 | Des comptes vides à chaque curieux, et une limite de créations par adresse IP atteinte pour rien |

### 1.3 Ce qui gêne

1. **Sur ordinateur, tout s'étire.** La case Film fait environ 1 400 points de
   large et la boîte dépasse l'écran ; Trouver, Notifs, Réglages et les
   boutons prennent toute la largeur ; la barre d'onglets du téléphone reste
   en bas. La table et les profils tiennent dans 420 points, le reste est vide.
2. **La recherche d'une case** : le champ sort par le haut une fois le texte
   saisi. Échap ne ferme pas la feuille, et Tab finit par en sortir.
3. **La page d'un compte mesure 4 080 points de large** : l'image de partage,
   cachée hors de l'écran, élargit la page, et le lecteur d'écran la lit.
4. La page se dit **en anglais** (`<html lang="en">`), message sans JavaScript
   compris : un lecteur d'écran lirait le français avec une voix anglaise.
5. Le contour du focus est celui du navigateur, pas celui du design.
6. Tous les titres sont de niveau 1, et l'onglet du navigateur dit toujours
   « Mon Bento Pop ».
7. Des phrases parlent du téléphone : « coupées dans les réglages du
   téléphone », « si tu changes de téléphone ou réinstalles l'app ».
8. Les messages passagers recouvrent le bouton « Publier mon bento ».
9. Rien ne remplace le « tirer pour rafraîchir ».

### 1.4 Ce qui n'est pas vérifié

Le captcha de bout en bout sur le web (il n'existe pas encore), le lecteur de
podcast, les commentaires et les j'aime au navigateur, l'export des données,
un vrai Safari et un vrai téléphone (depuis : le podcast, au lot 2).
L'effacement par Safari vient de la
documentation de WebKit, pas d'une mesure.

### 1.5 Ce que disent les navigateurs et l'hébergement

- **Safari efface ce qu'un site a rangé au bout de 7 jours** d'utilisation du
  navigateur sans visite du site. Une page ajoutée à l'écran d'accueil ou au
  Dock y échappe ([WebKit](https://webkit.org/tracking-prevention/)).
- **Turnstile** : un nom d'hôte autorisé couvre ses sous-domaines
  ([Cloudflare](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)).
  L'app se présente déjà comme `bento-pop.com`.
- **Les mails** : 30 par heure côté Supabase, 100 par jour côté Resend, sans
  dépassement facturé ([UX-28](./UX-28-COMPTE-RECUPERABLE.md), §1.3).
- `app.bento-pop.com` n'existe pas encore chez OVH. Le site et le back-office
  pointent vers `51.91.76.179`.

---

## 2. Objectif et critères de fin

1. Sur Chrome, Safari et Firefox, à largeur de téléphone et d'ordinateur, un
   nouveau venu compose et publie son bento.
2. Un membre retrouve son compte par son adresse, celui de l'app compris.
3. Tout se fait au clavier.
4. Les liens des pages publiques, leurs aperçus et l'ouverture de l'app
   installée marchent comme avant.
5. Les écrans iPhone et Android n'ont pas bougé d'un pixel.
6. 0 € : aucun service payant, aucun dépassement facturable.

## 3. Périmètre

**Dans le chantier.** Toute l'app au navigateur : La table, Trouver, Compose,
les éditions, les profils, j'aime, commentaires, abonnements, signalement,
blocage, notifications lues dans l'app, réglages, articles, podcasts, sondage,
newsletter, code de récupération et profils invités.

**Hors du chantier.**

- Les notifications du téléphone et l'image de story : le partage envoie un
  lien.
- La collection : elle s'affichera quand Clément l'allumera pour les stores
  (D10). Ses écrans sont mis à largeur d'ordinateur, sans dessin à part.
- La tablette dans l'app installée : le chantier 52.
- La connexion par Google ou Apple.
- La traduction, le mode sombre.

---

## 4. Décisions

**D1. `app.bento-pop.com`** (Clément). Une application à part dans Coolify,
sur le même serveur : une panne de l'une n'arrête pas l'autre, et ce que le
navigateur range pour l'app reste séparé du site. Les liens partagés restent
ceux de `bento-pop.com`.

**D2. Toute l'app dès la première version** (Clément).

**D3. L'adresse pour publier** (Clément). On compose librement. Au moment de
publier : le pseudo et l'adresse sur le même écran, le code à 6 chiffres,
puis le bento sort.

- Si le mail ne peut pas partir (plafond, panne), le bento se publie quand
  même ; l'adresse est redemandée à la visite suivante et dans les réglages.
- Une adresse déjà prise propose « J'ai déjà un compte », comme dans l'app.
- Le pseudo et l'adresse saisis survivent au rechargement de la page : sur un
  téléphone, on quitte l'onglet pour lire son mail.
- Dans l'app installée, rien ne change : l'adresse reste proposée après.
- Le code reçu attend lui aussi le rechargement, dix minutes, sa durée de vie,
  à la publication comme aux trois autres écrans à code.
- Un compte sans adresse se la voit redemander une fois par jour, au lieu d'une
  fois pour toutes dans l'app : le navigateur, lui, peut l'oublier.

**D4. Les pages publiques restent** (Clément), avec un lien « Compose dans ton
navigateur » sous les badges des stores. Même adresse, mêmes aperçus.

**D5. Un compte seulement quand il sert (à relire).** Sur le web, le lancement
ne crée plus de compte. Il naît au premier geste qui en demande un : publier,
proposer un item, saisir un code. `ensureAccount` fait déjà ce travail dans
ces parcours. Corrige B5, et enlève les 6 secondes d'attente de B1.

Précisé au lot 3 : aimer, signaler, lire les commentaires d'un bento et la
liste des abonnés d'un compte en demandent un aussi, la base les refuse à un
visiteur. Le compte naît donc à ce geste-là (`state/need-account.ts`), sans
rien demander au visiteur, comme celui que l'app crée à son ouverture.
L'autre voie, ouvrir ces lectures à tout le monde dans la base, laisserait
n'importe quel robot lire les commentaires.

Précisé au lot 6 **(à relire)** : dans l'app installée, le compte existe dès
l'ouverture et ces gestes n'y changent rien. Un seul cas bouge : quand le
compte n'a pas pu être créé à l'ouverture (réseau coupé), ces gestes retentent
de le créer, au lieu de montrer tout de suite l'erreur.

**D6. Le captcha posé dans la page (à relire).** Le même courtier
(`lib/captcha.ts`), la même clé, les mêmes délais, sans la vue web de
l'app : le widget Turnstile se charge au premier besoin, invisible d'abord,
avec sa case seulement si Cloudflare la demande.

**D7. Le site ouvre ses routes à une seule autre adresse (à relire).**
`Access-Control-Allow-Origin: https://app.bento-pop.com`, jamais `*`, sur les
routes que l'app appelle : `/api/blog`, `/api/blog/[slug]` (un article),
`/api/episodes`, `/api/thermometre/app`, `/api/newsletter/app`. Plutôt qu'un
relais par l'app web, qui cacherait l'adresse IP des visiteurs aux limites
d'appels.

Précisé au lot 5 : chaque réponse porte l'en-tête, erreurs comprises, et chaque
route répond à la question préalable du navigateur (`OPTIONS`). L'adresse est
écrite dans `src/lib/app-cors.ts` ; la variable `APP_WEB_ORIGIN` ne sert qu'aux
essais en local.

**D8. Pas de version à mettre à jour (à relire).** Le web sert toujours la
dernière version : ni blocage, ni bandeau de mise à jour. Le mode maintenance,
lui, s'applique. Corrige B3.

**D9. Une visite web n'écrase plus rien** (Clément). Le web n'écrit pas dans
la télémétrie du téléphone. Corrige B4. Pour compter les visites web et
montrer les nombres de j'aime aux visiteurs sans compte, une petite migration
est écrite (§6, M1) : sans elle, le reste marche. Un visiteur sans compte lit
le compteur de visites d'un bento sans l'augmenter : la base ne compte, dans
l'app, que les visites d'un compte.

**D10. La collection suit son interrupteur (à relire).** Sur le web, sans
condition de version : elle s'allume en même temps que dans les stores.

**D11. Les pages de l'app web ne sont pas référencées (à relire).** `noindex`
sur tout `app.bento-pop.com` : Google garde les pages du site. Posé trois fois
au lot 5 : la balise de la page, l'en-tête `X-Robots-Tag` sur chaque fichier,
et un `robots.txt` qui ferme tout.

**D12. Trois largeurs (à relire).**

| Largeur       | Mise en page                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| moins de 768  | l'app du téléphone, telle quelle                                                                     |
| 768 à 1 099   | une colonne de navigation en icônes à gauche, une colonne de contenu                                 |
| 1 100 et plus | la navigation avec ses noms à gauche, le contenu, et une colonne à droite quand l'écran en a l'usage |

Ces largeurs ne servent que sur le web : une tablette avec l'app installée
garde ses écrans, jusqu'au 52.

**D13. Les feuilles sur ordinateur** (Clément, planche 2). Une grande feuille
(recherche d'une case, commentaires, sondage, pourquoi) devient un panneau à
droite, et le bento reste visible à côté ; en composant, choisir un item passe
à la case vide suivante. Une petite feuille (options,
question) devient une fenêtre centrée. Un seul composant à changer,
`SheetLayer`.

**D14. Le clavier (à relire).** Échap ferme la feuille du dessus ; Tab reste
dedans et le focus revient au bouton qui l'a ouverte ; un lien « Aller au
contenu » passe la navigation ; le contour de focus est celui du design ; un
titre de niveau 1 par page ; l'onglet du navigateur nomme la page.

Précisé au lot 4, **(à relire)** :

- une boîte de confirmation donne le focus à son titre, pas à son premier
  bouton : « Supprimer mon compte » ne part pas d'un second appui sur Entrée ;
- un bouton qui s'éteint le temps d'un envoi garde le focus, et un élément
  remplacé (« Suivre » devenu « Abonné ») le passe à celui qui prend sa place ;
- revenir sur une page rend le focus au dernier élément touché ; une page neuve
  le donne à son titre ;
- la navigation de gauche est faite de vrais liens : Cmd-clic ou clic du
  milieu ouvrent un onglet ;
- la jauge du podcast se règle aux flèches (5 s), Page haut et bas (comme les
  boutons), Début et Fin ;
- une image sans texte est décorative, son cadre la dit déjà ;
- La table n'a pas de grand titre à l'écran : elle en a un, lu seulement.

**D15. À l'écran d'accueil (à relire).** Un manifeste et ses icônes : la
version web s'ajoute à l'écran d'accueil ou au Dock, et échappe alors à
l'effacement des 7 jours. Sur iPhone, la bannière de Safari propose aussi
l'app de l'App Store, comme sur les pages du site. Les icônes sont celles de
l'app, réduites (`public/icons/`).

**D16. `version` ne bouge pas.** Rien dans `app.json` : la sortie 2.5 se
prépare en même temps. Aucun module natif ajouté : pas de nouvelle build à
refaire pour ce chantier.

---

## 5. Les lots

Chaque lot se recette dans Chrome, Safari et Firefox, à 390 et 1440, au
clavier, puis se commite sur la branche. Un compte rendu, et le feu vert de
Clément avant le suivant.

### Lot 1 · Entrer et publier

Captcha dans la page (D6), compte au premier besoin (D5), adresse pour publier
(D3), version et télémétrie (D8, D9), phrases du web, page en français.

**Fait quand** : captcha allumé sur la base d'essai, un nouveau venu publie
avec son adresse ; une simple visite ne crée aucun compte ; mail en panne, le
bento sort quand même ; un membre retrouve son compte dans un navigateur neuf.

**Fait le 14 décembre 2026**, sur la branche, rien en ligne. Recette : §7.1.

- L'écran du pseudo a deux versions : celle du web,
  `src/components/onboarding/PseudoScreen.web.tsx`, et celle de l'app, déplacée
  telle quelle dans `PseudoScreen.tsx`. Toutes deux publient par
  `src/lib/first-publication.ts`. **Une version `.web.tsx` vit dans `src/`,
  jamais dans `app/`** : posée là, elle entrerait aussi dans l'app installée.
- `src/lib/on-web.ts` porte les deux seuls outils du partage : `ON_WEB` et
  `webOr('phrase du web', 'phrase du téléphone')`.
- Une notification ne se demande ni ne s'enregistre dans un navigateur : sans
  cela, l'app posait la question, et aurait rangé le navigateur comme un
  Android.
- `public/index.html` est la page du web : en français, `noindex`, avec un
  message sans JavaScript. Elle corrige aussi deux rendus propres aux
  navigateurs : une icône cachée par le rond posé derrière elle, et le double
  contour des champs.
- Le back-office dit qui vient par le navigateur, dans la liste et la fiche
  d'un compte. Un compte né sur le web compte dans « Installations ».

### Lot 2 · La mise en page d'ordinateur

La navigation à gauche, les largeurs (D12), les feuilles (D13), les messages
passagers, les formulaires et les réglages en colonne, la page d'un compte
ramenée à sa largeur. Les écrans lisent leur largeur par un crochet commun,
qui rend celle de la fenêtre sur iPhone et Android.

**À faire d'abord, vu en recette du lot 1** : `react-native-web` ignore
`onTextLayout`, dont l'app se sert pour mesurer un texte avant de le poser.
Cinq endroits ne mesurent donc rien dans un navigateur : `useWidest`,
`Display`, `ItemCard`, `ShareCard`, `EpisodeAbout`. Effet visible : à 390,
« Compose le tien » est coupé sur la page d'un compte, les deux boutons ne
s'empilent pas. Il faut une mesure propre au web, derrière le même crochet.

Le fond à points (`BrandGround`) ne couvre que 300 sur 150 points, la taille
qu'un navigateur donne à un dessin sans dimensions : vu sur l'accueil. Chercher
les autres dessins posés de la même façon.

**Fait quand** : aucun écran ne déborde ni ne s'étire de 320 à 2 560 points ;
iPhone et Android identiques au pixel, avant et après.

**Fait le 14 décembre 2026**, sur la branche, rien en ligne. Recette : §7.2.

- **Les règles de largeur sont dans un seul fichier**, testé :
  `src/design/structure/wide-rules.ts`. Trois colonnes : 480 points pour un
  bento, 680 pour une liste ou un texte, 440 pour un formulaire. Un écran dit la
  sienne par `<Screen column="…">`, et lit sa largeur par `useScreenWidth`.
- **C'est le navigateur qui centre** (`column.web.ts`), pas chaque écran : une
  page qui défile garde toute la largeur et rentre son contenu, la molette
  marche donc partout et l'ascenseur reste au bord. Pour cela un écran prend
  `ScrollView`, `FlatList` et `SectionList` dans `@/design/structure/scroll`.
- **Une grande feuille est un panneau de 440 points à droite, une petite une
  fenêtre de 420 au centre** (D13), dans `SheetLayer` seulement. Le panneau
  pousse la page vers la gauche sans la rétrécir, et la navigation reste active
  à côté.
- **« Précédent » revient à l'onglet d'avant**, et non au premier onglet comme
  dans l'app.
- La mesure de texte propre au web est dans `text-layout.web.ts`, derrière le
  même crochet que l'app.
- **Les podcasts s'écoutent dans le navigateur**, mini-lecteur compris : l'app y
  cherchait un module de téléphone.
- Corrigé au passage, sur le web seulement : la feuille de recherche s'ouvrait
  sur un téléphone avec son titre coupé ; « Pas de connexion » ne s'affichait
  pas dans Chrome ; un trait restait sous un titre de case raccourci ; le champ
  de commentaire écrivait en haut de sa bulle ; l'écran du pseudo s'ouvrait par
  son adresse sans que les règles soient acceptées.

**Deux pièges, à connaître avant d'ajouter un fichier.** Une version `.web.tsx`
demande que sa jumelle soit aussi en `.tsx` : à côté d'un `.ts`, le navigateur
prend celle du téléphone sans rien dire. Et une zone de tap ne reçoit pas son
style par une fonction (`accessibilite.test.ts`) : le survol se lit par
`onHoverIn`.

**Laissé au lot 3** : un panneau ouvert par son adresse n'a rien derrière lui ;
un message passager peut couvrir le bouton du composer sur un ordinateur.
**Laissé au lot 5** : « Partager » un article ou un podcast ne fait rien dans
Firefox sur ordinateur, qui n'a pas de menu de partage.

### Lot 3 · Composer, La table et les profils sur ordinateur

La boîte et la recherche côte à côte, le fil et sa colonne de droite, la page
d'un compte en deux colonnes, Trouver. Le fil garde 480 points de large, la
taille d'un grand téléphone : au-delà, une boîte ne tient plus dans la hauteur
d'un écran d'ordinateur portable.

**Fait quand** : les écrans sont ceux des planches validées.

**Fait dans la nuit du 14 au 15 décembre 2026**, sur la branche, rien en ligne.
Recette : §7.3.

- **Composer et la recherche côte à côte.** Le panneau s'ouvre à droite, la
  case qu'on remplit est entourée, choisir un item passe à la case vide
  suivante, et le panneau se ferme quand la boîte est pleine.
- **La table et sa seconde colonne** : le sondage, où l'on vote d'un clic, « Mêmes
  goûts que toi » et trois comptes à suivre, les liens du bas. Les cartes restent
  en vue quand le fil défile.
- **La page d'un compte en deux colonnes** : le bento à gauche, qui reste en vue,
  et à droite le compte, ses pourquoi, ses commentaires, ses succès. Même chose
  pour son propre profil.
- **Trouver montre les boîtes**, deux par rangée, au lieu de lignes.
- **L'accueil et le pseudo** en deux moitiés. Le bento de l'accueil est le
  dernier coup de cœur de l'équipe dont les six cases sont remplies : il change
  tout seul, rien à choisir. Sans réponse du serveur, Popy prend sa place.
- **Corrigé au passage** : un visiteur sans compte ne pouvait ni aimer, ni lire
  les commentaires, ni voir des abonnés (D5) ; un panneau ouvert par son adresse
  a maintenant sa page derrière lui ; un message passager ne couvre plus le
  bouton du composer.

**Écarts avec les planches, tous à relire.**

- La seconde colonne paraît à 1 160 points et non à 1 100 : en dessous, elle
  touchait le bord.
- Le panneau garde le titre de l'app, « Série », plutôt que « Ta série » : le même
  mot sur le téléphone et sur l'ordinateur.
- Sous 1 100 points, la boîte se resserre quand le panneau est ouvert ; sous 884,
  le panneau se réduit, pour que les six cases restent visibles.

**Vu, laissé tel quel, sans lien avec le web** : Trouver range parmi les
« Comptes » un bento trouvé par un item du catalogue qui n'a pas de catégorie
(651 des 1 000 premières fiches en production), au lieu de « Dans les bentos ».
C'est vrai aussi dans l'app du téléphone ; l'ordinateur, lui, les montre en
boîtes.

### Lot 4 · Le clavier et le lecteur d'écran

D14 sur tous les écrans, animations réduites, texte agrandi à 200 %.

**Fait le 15 décembre 2026** (§7.4). Deux couches :

- **une retouche de react-native-web** (`patches/react-native-web@0.21.2.patch`,
  web seulement) : ce que l'app dit déjà à VoiceOver et TalkBack (coché,
  choisi, en cours, valeur d'une jauge, indication, élément caché) passe enfin
  au navigateur ; la barre d'espace coche et choisit ; un bouton éteint garde
  le focus ; un seul titre de niveau 1 ;
- **`src/components/web-page.ts`**, tenu par `WideFrame.web.tsx` : l'onglet du
  navigateur, le titre de niveau 1, le nom des fenêtres, l'écran du dessous
  rendu inerte sous un panneau (le composer reste vivant à côté du sien), le
  focus à l'arrivée, au retour et quand un élément est remplacé, Tab gardé
  dans un panneau, le champ de commentaire qui grandit sous Firefox. Échap des
  panneaux dans `layer-keys.web.ts`, le voile hors du clavier dans
  `pointer-only.web.ts`.

Dans l'app iPhone et Android, les fichiers jumeaux ne font rien.

**Fait quand** : composer, publier, aimer, commenter, suivre, retrouver son
compte et supprimer son compte se font sans souris ; contrôle automatique
d'accessibilité sans défaut bloquant.

### Lot 5 · Le site et l'hébergement

Les routes du site (D7), le lien des pages publiques (D4), l'image Docker de
l'app web (fichiers statiques servis par nginx), ses en-têtes de sécurité,
`noindex` (D11), le manifeste (D15), la mise en service écrite.

**Fait le 15 décembre 2026** (§7.5).

- **Le site** : les routes ouvertes (D7, `src/lib/app-cors.ts`) ; le lien
  « Compose dans ton navigateur » sous les badges des pages de bentos
  (`AppWebLink`, dans `StoreBadges.tsx`), affiché seulement si la variable
  `APP_WEB_URL` est posée (`src/lib/bento/app-web.ts`). Le fichier Docker du
  site la reçoit au build.
- **Le bouton du site**, demandé par Clément le 15 décembre 2026 : « Mon Bento »
  dans le menu du site (`sections/Nav`), et « Compose le tien » sous
  le titre « Le Bento Pop de nos invités » de l'accueil (`sections/Invites`).
  Même variable `APP_WEB_URL`, donc allumé en même temps que le lien des pages
  de bentos. Sans elle, le menu est identique au pixel près à celui d'avant.
- **L'app web** : `apps/mobile/Dockerfile.web` compile la version web et la
  sert par nginx (`apps/mobile/docker/app-web.conf.template`). Toute adresse
  rend la page de l'app ; le code compilé, dont le nom change à chaque version,
  se garde un an, la page jamais. En-têtes : `noindex`, `nosniff`, pas
  d'affichage dans un cadre, une politique de contenu qui n'ouvre que le code
  de l'app et Turnstile, HSTS. Une adresse `/sante` pour Coolify.
- **Le manifeste et la bannière** (D15) dans `public/`.
- **Partager** un article ou un podcast : Firefox sur ordinateur n'a pas de
  feuille de partage ; le lien est alors copié, avec le message « Lien copié »
  (`shareContent`, `lib/share.ts`).

**Fait quand** : l'image tourne en local à côté du site, articles, podcasts,
sondage et newsletter répondent d'une adresse à l'autre ; les pages publiques
et leurs aperçus sont inchangés, le lien excepté ; la mémoire prise par la
compilation est mesurée.

### Lot 6 · La recette d'ensemble

Le tableau du §7 en entier, la comparaison au pixel des écrans iPhone et
Android, puis la PR.

**Fait le 15 décembre 2026** (§7.6). PR #197, fusionnée le même jour.

---

## 6. La base

**Aucune migration n'est nécessaire** pour la sortie. Une améliore le suivi :

**M1** (Clément, 14 décembre 2026 : « Oui, les deux »). Deux ajouts,
`apps/mobile/supabase/migrations/20261214200000_version_web.sql`, à jouer à la
mise en service, avec son accord ; contrôles en lecture seule dans
`apps/mobile/scripts/check-version-web.sql`. Écrite et jouée deux fois sur la
base d'essai, jamais en production :

- `user_telemetry.web_seen_at`, la dernière visite web d'un compte, et une
  fonction qui l'écrit : le back-office saura qui vient par le web, sans
  toucher à la version du téléphone (B4) ;
- `bento_social` ouverte aux visiteurs sans compte : elle ne rend que des
  nombres de bentos publiés. Sans elle, un visiteur voit les bentos sans
  leurs nombres de j'aime et de commentaires.

---

## 7. Recette

| #   | Contrôle                                                                                                      | Navigateurs et largeurs   |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------------- |
| R1  | Nouveau venu : composer, pseudo, adresse, code, publier ; la page publique du site le montre                  | les 3, 390 et 1440        |
| R2  | Même parcours, captcha qui demande sa case                                                                    | Chrome, 390               |
| R3  | Même parcours, mail en panne : publié, adresse redemandée ensuite                                             | Chrome, 1440              |
| R4  | Adresse déjà prise : « J'ai déjà un compte », compte retrouvé                                                 | les 3, 390                |
| R5  | Compte gardé dans l'app, retrouvé sur le web, et l'inverse                                                    | Chrome et simulateur      |
| R6  | Une visite sans geste ne crée aucun compte                                                                    | les 3                     |
| R7  | Page rechargée pendant l'attente du code : on reprend au même endroit                                         | Safari, 390               |
| R8  | J'aime, commentaire, abonnement, signalement, blocage                                                         | les 3, 1440               |
| R9  | Article, podcast (lecture, avance, vitesse), sondage, newsletter                                              | les 3, 1440               |
| R10 | Tout R1 et R8 au clavier                                                                                      | les 3, 1440               |
| R11 | Texte à 200 %, animations réduites                                                                            | Chrome, 390 et 1440       |
| R12 | Aucun débordement de 320 à 2 560                                                                              | Chrome, tous les écrans   |
| R13 | Version minimale montée à 9.9.9 sur la base d'essai : le web reste ouvert ; maintenance allumée : il se ferme | Chrome                    |
| R14 | Lien `bento-pop.com/u/…` : ouvre l'app installée, et la page sinon ; aperçu de lien inchangé                  | simulateur, émulateur     |
| R15 | iPhone et Android identiques au pixel, avant et après                                                         | simulateur, émulateur     |
| R16 | Vrai iPhone, vrai Android, vrai Safari sur Mac                                                                | passe finale avec Clément |

Le banc vit hors du dépôt, dans `~/.cache/bento-recette/c51/`.

### 7.1 Lot 1, 14 décembre 2026

Sur une pile Supabase locale, captcha vérifié par GoTrue avec les clés de test
de Cloudflare. « Safari » est le moteur WebKit de Playwright, pas encore le
Safari d'un vrai Mac ni d'un vrai iPhone.

| #   | Résultat                                                                                                                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | ✅ les 3 navigateurs, 390 et 1440 : bento publié, un seul compte créé, code faux refusé, visite web datée. La page publique du site pour ces bentos n'a pas été ouverte                                                                              |
| R2  | 🟡 Chrome et Safari, 390 : la feuille du captcha s'ouvre et se ferme, aucun compte créé, on peut redemander. **La case n'a pas été cochée : geste de Clément, à la passe finale**                                                                    |
| R3  | ✅ mail en panne : publié sans adresse, adresse redemandée à la visite suivante, compte gardé ensuite dans les 3                                                                                                                                     |
| R4  | ✅ les 3, 390                                                                                                                                                                                                                                        |
| R5  | 🟡 compte gardé dans l'app Android, retrouvé dans Safari : ✅. L'inverse n'a pas été joué                                                                                                                                                            |
| R6  | ✅ les 3 : ni le lancement, ni La table, ni la page d'un compte, ni les réglages ne créent de compte, et la base ne refuse rien à ce visiteur                                                                                                        |
| R7  | ✅ les 3, aussi sur « Garder mon compte », « J'ai déjà un compte » et « Reconnecte-toi »                                                                                                                                                             |
| R10 | 🟡 l'écran du pseudo et celui du code se font au clavier dans les 3 ; le reste au lot 4                                                                                                                                                              |
| R13 | ✅ Chrome                                                                                                                                                                                                                                            |
| R15 | ✅ iPhone SE et Pixel simulés, 14 écrans, deux séries de chaque version. 0 pixel d'écart hors de ce qui bouge déjà d'une série à l'autre de la même version : Popy qui se balance, « il y a N min », suggestions de pseudo. Collection : iPhone seul |

Publier depuis l'app Android, par le code désormais partagé : ✅, compte et
visite rangés comme avant, aucune visite web. Tests : 1 751 réussis pour
l'app, 613 pour le back-office.

Ni `public/index.html` ni l'écran web du pseudo n'entrent dans les paquets
iPhone et Android : **aucun changement natif, aucune build à refaire**.

La carte « Garde ton compte » de l'onglet Collection n'a pas été photographiée,
faute de boîte publiée sur la base d'essai : sa phrase est la même, lettre pour
lettre, dans l'app.

### 7.2 Lot 2, 14 décembre 2026

Même banc, même réserve sur Safari : c'est le moteur WebKit de Playwright.

| #   | Résultat                                                                                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R12 | ✅ plus large que demandé. Chrome : 24 écrans à 320, 390, 600, 767, 768, 900, 1100, 1280, 1440, 1920 et 2560. Safari et Firefox : 36 écrans chacun à 390, 768, 1100, 1440 et 2560. Aucun débordement, aucun écran étiré ; captures regardées à 320, 390, 768, 1100, 1440 et 2560                                                              |
| R1  | ✅ rejoué en entier sur la nouvelle mise en page : les 3 navigateurs à 1440, et Chrome à 390. Quatre comptes, quatre bentos publiés, six cases chacun                                                                                                                                                                                         |
| R9  | 🟡 article et podcast, les 3 à 1440 : lire, avancer, reculer, vitesse, tirette à la souris, chapitres, mini-lecteur, reprise. Sondage et newsletter attendent les routes du lot 5                                                                                                                                                             |
| R15 | ✅ iPhone SE simulé, 38 écrans, collection et échanges compris ; Pixel simulé, 29 écrans, plus le mini-lecteur et un message passager. Deux séries de chaque version, alternées : 0 pixel d'écart hors de ce qui bouge déjà entre deux prises de la même version (Popy qui se balance, « il y a N min », curseur, image encore en chargement) |

Vus aussi : la navigation de gauche et son onglet courant, « Précédent » et
« Suivant » du navigateur, le panneau des commentaires qui pousse la page, les
fenêtres centrées, les messages passagers, et le bandeau « Pas de connexion ».
Les écrans de la collection et des échanges ont été vus ouverts, interrupteurs
allumés sur la base d'essai.

Tests : 1 762 réussis pour l'app. **Aucun changement natif, aucune build à
refaire.**

À reprendre au lot 4 : la tirette du podcast ne répond pas aux flèches du
clavier ; ses boutons, si. Sous Firefox, le champ de commentaire ne grandit pas
avec le texte, il défile.

### 7.3 Lot 3, nuit du 14 au 15 décembre 2026

Même banc, même réserve sur Safari. Les écrans ont été comparés un par un aux
planches 1, 2, 4, 5 et 6.

| #   | Résultat                                                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R12 | ✅ Chrome, 36 écrans à 390, 1160 et 1440 : aucun débordement. La table à 1160, 1280, 1440 et 1920 ; un compte et son propre profil à 768, 1160, 1280, 1440 et 1920 ; composer et sa recherche à 768, 900, 1280 et 1440                                                                                                                                             |
| R1  | ✅ Chrome, 1440, sur les nouveaux écrans : de l'accueil au bento publié, code faux refusé, page rechargée pendant l'attente, un seul compte créé                                                                                                                                                                                                                   |
| R6  | ✅ Chrome : lancer, La table, un compte, Profil, Notifs, Compose et Trouver ne créent aucun compte. Aimer, lire les commentaires, voir les abonnés et signaler en créent un, et un seul                                                                                                                                                                            |
| R8  | 🟡 La table, composer côte à côte et Trouver, les 3 à 1440 : voter, changer de vote, molette sur la seconde colonne, panneau qui prend sa place puis la rend. J'aime et signalement : Chrome. Commenter, suivre et bloquer au clavier : lot 4                                                                                                                      |
| R15 | ✅ iPhone SE simulé, 28 écrans, Pixel simulé, 16 écrans, deux séries de chaque version, alternées. Rien ne bouge plus d'une version à l'autre qu'entre deux prises de la même : affiche en chargement, Popy qui se balance, curseur. Le compte créé au premier geste (D5) est arrivé après ces prises, sans rien changer au dessin : ses écrans repassent au lot 6 |

Le sondage a été joué avec un faux site : la vraie route s'ouvre au lot 5.

Tests : 1 772 réussis pour l'app. **Aucun changement natif, aucune build à
refaire.**

### 7.4 Lot 4, 15 décembre 2026

Même banc. Le contrôle automatique est axe-core 4.11.4 (WCAG 2.2 AA et bonnes
pratiques), déjà présent dans le dépôt.

| #   | Résultat                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R10 | ✅ Sans souris, dans les 3 à 1440 et dans Chrome à 390 : accueil, règles cochées à l'espace, six cases choisies, pseudo, adresse, code, bento publié ; aimer, commenter, suivre ; se déconnecter, retrouver son compte par son adresse, le supprimer. Signaler, bloquer et débloquer : les 3 à 1440. Échap ferme la recherche d'une case, les commentaires, le signalement, les pourquoi et les boîtes, et rend le focus au bouton d'ouverture ; Tab reste dans le panneau |
| R11 | ✅ Zoom à 200 % (720 × 450) et 320 de large : tous les écrans, aucun débordement, rien de coupé. Animations réduites : aucune animation en cours sur La table                                                                                                                                                                                                                                                                                                              |
| R12 | ✅ Contrôle automatique : 0 défaut sur 22 écrans à 390 et à 1440 avec un compte, 6 sans compte, et 11 fenêtres ou panneaux ouverts. Les 16 défauts du premier passage sont corrigés : images sans texte, tampon d'invité focalisable sous un bouton, lien trop petit pour le doigt, contenu hors repères                                                                                                                                                                   |
| R9  | ✅ La jauge du podcast aux flèches, dans les 3                                                                                                                                                                                                                                                                                                                                                                                                                             |
| R15 | Les fichiers partagés changés ne bougent rien dans l'app (jumeaux vides, `ON_WEB`) : la comparaison au pixel complète est au lot 6                                                                                                                                                                                                                                                                                                                                         |

Le Safari réel ne passe d'un bouton à l'autre par Tab que si l'option
« Appuyer sur Tab pour sélectionner chaque élément » est cochée (Réglages de
Safari, Avancé), ou avec Option-Tab : c'est le réglage de Safari pour tous les
sites. La recette l'a fait avec Option-Tab.

Tests : 1 775 réussis pour l'app. **Aucun changement natif, aucune build à
refaire.**

### 7.5 Lot 5, 15 décembre 2026

L'image de l'app web construite en local depuis la branche, contre la pile
locale, servie par nginx sur `127.0.0.1:3354` ; le site en développement sur
`127.0.0.1:3360`, avec `APP_WEB_ORIGIN` sur l'adresse de l'image.

| #       | Résultat                                                                                                                                                                                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Image   | ✅ Construite en 31 s (cache chaud), 112 Mo. Contrôlé dans l'image : l'adresse de la pile locale, aucune de la production. En-têtes lus sur la page, le code et le manifeste ; `robots.txt` ferme tout                                                                                   |
| R10     | ✅ Le parcours complet sans souris rejoué **sur l'image** dans les 3 à 1440 et dans Chrome à 390 : la politique de contenu ne bloque rien, Turnstile compris                                                                                                                             |
| R9, R11 | ✅ Sur l'image, dans les 3 : jauge du podcast, Échap des panneaux, champ qui grandit, titres d'onglet, Cmd-clic, aller au contenu, animations réduites. Contrôle automatique : 0 défaut sur 22 écrans                                                                                    |
| D7      | ✅ Depuis l'image, les 3 navigateurs lisent la réponse des 5 routes du site, lecture et envoi avec jeton. Depuis une autre adresse (3353), le navigateur refuse : seule l'adresse de l'app web est ouverte. Les données elles-mêmes demandent la base du site, vues à la mise en service |
| D4      | ✅ Page `/u/keremasan` : avec la variable, le lien sous les badges ; sans elle, aucun. En-tête de la page (titre, adresse canonique, aperçus) identique au caractère près, et le texte visible ne diffère que du lien                                                                    |
| Partage | ✅ Article et podcast dans Firefox et Chrome à 1440 : le lien `bento-pop.com/blog/…` ou `/podcasts/…` dans le presse-papiers, et « Lien copié » à l'écran                                                                                                                                |

**Mémoire de la compilation**, mesurée dans un conteneur limité, sans cache :
3 Go au pic avec un processus par processeur (le réglage par défaut, 10 sur
le Mac) ; 670 à 735 Mo avec deux processus (22 s) ; 440 Mo avec un seul (24 s).
Le fichier Docker en fixe deux : le VPS (4 cœurs, 8 Go) porte aussi le site et
sa base.

Le fichier Docker du site, avec sa nouvelle variable, se construit toujours.

Tests : 1 775 réussis pour l'app, 439 pour le site (dont 10 nouveaux). **Aucun
changement natif, aucune build à refaire.**

### 7.6 Lot 6, recette d'ensemble, 15 décembre 2026

Le tableau du §7 en entier, les cinq lots faits. « Safari » reste le moteur
WebKit de Playwright.

| #   | État final                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | ✅ Les 3, 390 et 1440 (lots 1 à 4), puis sur l'image nginx (lot 5). La page publique du site montre le bento né dans le navigateur (`/u/l6.web`, site local sur la base d'essai)                                                                                    |
| R2  | 🟡 La feuille du captcha s'ouvre et se ferme, aucun compte créé. La vraie vérification est passée en production sur un iPhone (§7.7), sans qu'on sache si elle a demandé sa case                                                                                    |
| R3  | ✅ Lot 1                                                                                                                                                                                                                                                            |
| R4  | ✅ Les 3, 390 (lot 1)                                                                                                                                                                                                                                               |
| R5  | ✅ Dans les deux sens. Gardé dans l'app Android, retrouvé dans le navigateur (lot 1). Né dans le navigateur (`l6.web`), retrouvé dans l'app Android par son adresse et un code : son bento revient, le compte anonyme du téléphone est effacé, aucun compte en trop |
| R6  | ✅ Lots 1 et 3                                                                                                                                                                                                                                                      |
| R7  | ✅ Lot 1, rejoué sur l'image                                                                                                                                                                                                                                        |
| R8  | ✅ J'aime, commentaire, abonnement, signalement, blocage : les 3 à 1440, à la souris et au clavier (lots 3 et 4)                                                                                                                                                    |
| R9  | ✅ Article et podcast, les 3 (lot 2, jauge au lot 4). Sondage et newsletter, les 3, depuis l'image, le site remplacé par une réponse aux en-têtes exacts des routes ouvertes : voter, voir les résultats, s'abonner. Les vraies données : à la mise en service (§8) |
| R10 | ✅ Lot 4, rejoué sur l'image                                                                                                                                                                                                                                        |
| R11 | ✅ Lot 4                                                                                                                                                                                                                                                            |
| R12 | ✅ Lots 2 et 3                                                                                                                                                                                                                                                      |
| R13 | ✅ Chrome (lot 1)                                                                                                                                                                                                                                                   |
| R14 | ✅ Par le code : ni les fichiers `.well-known` du site, ni `app.json`, ni les aperçus de liens ne changent, et l'en-tête des pages publiques est identique (§7.5). L'ouverture de l'app par un vrai lien se voit sur un vrai téléphone (R16)                        |
| R15 | ✅ Ci-dessous                                                                                                                                                                                                                                                       |
| R16 | 🟡 Vrai iPhone : ✅ publié par Clément (§7.7). Restent un vrai Android et le Safari d'un vrai Mac                                                                                                                                                                   |

**R15, la comparaison au pixel complète.** Les builds de release du banc, avec
le JavaScript d'avant le chantier (`5a9570c`) puis celui de la tête
(`a23aaec`), quatre séries alternées par appareil, l'app relancée à froid avant
chaque écran.

| Appareil                                                      | État        | Écrans | Identiques | Le reste, du bruit seulement                                                   |
| ------------------------------------------------------------- | ----------- | ------ | ---------- | ------------------------------------------------------------------------------ |
| iPhone SE simulé, copie 2.5.0, collection et échanges allumés | avec compte | 28     | 20         | 8 : Popy qui se balance, « il y a 3 h » devenu « il y a 4 h », flou du clavier |
| Pixel simulé                                                  | avec compte | 17     | 11         | 6 : Popy, un bento publié pendant les prises, curseur, première série          |
| iPhone SE simulé                                              | sans compte | 13     | 9          | 4 : Popy                                                                       |
| Pixel simulé                                                  | sans compte | 13     | 8          | 5 : Popy, première série                                                       |

Chaque écart a été regardé recadré, côte à côte : aucun ne sépare les deux
versions plus que deux prises de la même. Les écrans que touche le compte au
premier geste (commentaires, abonnés, signaler, page d'un compte) sont dans les
quatre séries. Sans compte, ils montrent la même erreur avant et après, et
aucun compte n'est créé.

Le sondage des séries montre son état d'erreur dans les deux versions : l'app
du banc interroge le vrai site avec un jeton de la base d'essai, qui le refuse.

Qualité complète comme la CI, sous Node 20 : lint, typage, tests et builds,
22 tâches sur 22 ; tests 1 775 pour l'app, 613 pour le back-office, 439 pour le
site ; e2e du site 131 sur 131. La branche se fusionne avec `main` sans
conflit. **Aucun changement natif, aucune build à refaire.**

### 7.7 En production, 15 décembre 2026

- **Clément, avec un compte existant** (10 h 01) : connexion par adresse et code.
- **Clément, en nouveau venu** (15 h 09), dans Safari sur son iPhone : six cases,
  pseudo, adresse neuve, vraie vérification de Cloudflare, code reçu par mail,
  bento publié. La page s'est rechargée pendant l'attente du code : rien de
  perdu. La page publique du site et son image de partage montraient le bento.
  Compte d'essai supprimé ensuite, en base, sans reste.
- **L'agent, sans compte**, dans le navigateur interne : accueil, La table,
  Trouver, composer, notifications, réglages, profils, article, podcast lu pour
  de vrai, routes du site lues depuis l'app, 375, 768 et 1440 de large.
- **Un défaut trouvé, corrigé** (PR #209) : une petite feuille partie en fenêtre,
  à 768 ou plus, restait invisible une fois la page passée sous 768 (navigateur
  rétréci, téléphone redressé). La case de la vérification anti-robot était alors
  ouverte sans se voir, et « Recevoir mon code » tournait sans fin. Comparé avant
  et après dans les trois moteurs, puis revu en ligne.
- **À savoir** : Cloudflare refuse la vérification dans un navigateur piloté par
  un programme (code 600010), même quand une personne coche la case. Créer un
  compte en production s'essaie donc dans un vrai navigateur.

Pas essayé en production : aimer et commenter depuis un compte web, « Supprimer
mon compte » depuis les réglages, un vrai Android, le Safari d'un vrai Mac.

---

## 8. Mise en service

**Faite le 15 décembre 2026**, chaque étape sur l'accord de Clément : la PR #197
fusionnée à 8 h 16, M1 jouée à 8 h 26, le nom posé à 9 h 10, l'application
Coolify en ligne à 9 h 13, le contrôle du §7.7, puis le lien du site, visible à
15 h 49 et vérifié dans le menu, sur l'accueil et sur les pages des bentos, à
largeur d'ordinateur et de téléphone. Le détail reste ici pour la refaire.

1. **Le nom** : chez OVH, `app` en adresse A vers `51.91.76.179`.
2. **Fusion de la PR.** Le site se redéploie seul, avec le lien et les routes
   ouvertes. Le lien vers l'app web dépend d'une variable du site : il
   n'apparaît pas tant qu'elle n'est pas posée.
3. **Coolify** : une application neuve, depuis le dépôt, branche `main`.
   - Base Directory `/`, Dockerfile Location `/apps/mobile/Dockerfile.web`,
     port **80**, vérification de santé sur `/sante`.
   - Domaine `https://app.bento-pop.com`.
   - Les quatre variables publiques de l'app, les mêmes que pour les stores,
     cochées **« Build Variable »** : `EXPO_PUBLIC_SUPABASE_URL`,
     `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_LANDING_URL` (facultative,
     `https://bento-pop.com` par défaut), `EXPO_PUBLIC_TURNSTILE_SITE_KEY`.
     Posées seulement au runtime, elles seraient ignorées en silence : la
     compilation s'arrête si les deux premières manquent.
   - Rien d'autre : aucune variable de runtime, aucun volume.
4. **M1** sur le projet « My Bento Pop ». Avant ou après l'app web, sans ordre
   imposé : l'app et le back-office marchent sans elle.
5. **Contrôle** : un bento publié depuis un vrai téléphone et un ordinateur,
   puis supprimé. C'est là que se voit le vrai captcha : la clé du site n'est
   acceptée que sur `bento-pop.com` et ses sous-domaines, elle ne s'essaie pas
   en local.
6. **Le lien du site** : dans l'application Coolify du site (`bento-pop.com`),
   `APP_WEB_URL` = `https://app.bento-pop.com`, cochée **build et runtime** :
   les pages des bentos rendues au build la lisent au build, celles rendues
   ensuite au runtime. Puis redéployer le site. La même variable allume aussi
   « Mon Bento » dans le menu et « Compose le tien » sur l'accueil : posée au
   runtime seulement, le bouton manquerait au menu des pages rendues au build
   (mentions légales, confidentialité).

**Retour arrière** : retirer la variable du lien, puis arrêter l'application
dans Coolify. Ni le site ni les apps n'en dépendent.

**À savoir.** Après la sortie, une fusion sur `main` qui touche à l'app met la
version web à jour aussitôt, sans attendre les stores. Les nouveautés à garder
pour une version des stores restent derrière leur interrupteur, comme la
collection.
