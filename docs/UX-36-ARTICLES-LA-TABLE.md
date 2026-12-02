# Chantier 36 · Les articles du blog dans « La table », lus dans l'app

> Spécification écrite le 2 décembre 2026, à partir du code de `main`
> (`03c23d3`, le chantier 35 fusionné) et de lectures publiques de bento-pop.com. Aucune écriture en
> production.
>
> **Demandé par Clément le 2 décembre 2026**, avec quatre autres évolutions
> (chantiers 36 à 40) à intégrer à la 2.0.0 : « Intégrer les articles de blog
> clickable dans le feed « la table » : ouvrable in-app ». **Arbitré le même
> jour en QCM**, chaque fois l'option recommandée : l'app dessine l'article
> elle-même, sans vue web (D1) ; les écrans nouveaux sont composés avec le
> design system v2 et validés par Clément sur capture au lot qui les fait
> (D2). D3 à D18 sont pris par la spécification, D19 et D20 en écrivant
> les routes (lot 1, §11.1), D21 et D22 en écrivant le fil (lot 2, §11.2),
> D23 à D27 en écrivant l'article (lot 3, §11.3), D28 à D30 en recettant
> (lot 4, §11.4).
>
> **Planifié le 2 décembre 2026** sur `feat/ux-36-articles-la-table`, depuis
> `main` (`7dadcf2`, le chantier 40 fusionné). **Lot 1, la landing, fait le
> même jour** (§11.1). **Lot 2, le fil, fait aussi** (§11.2), la carte
> validée par Clément le même jour. **Lot 3, l'article, fait aussi**
> (§11.3), l'écran validé par Clément le même jour. **Lot 4, la recette
> d'ensemble, fait aussi** (§11.4) : les trois vrais articles aux trois
> appareils et aux trois tailles, cinq défauts trouvés et corrigés. **PR
> #158 ouverte le même jour, fusionnée le même soir** (`ae084af`) : la
> landing redéployée, les deux routes lues en production (§11.5). Le point 1
> du §9, les vrais articles dans La table, se voit sur les builds de test
> iOS 19 et Android 18, qui visent la production.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 36 ;
> [le blog](./BLOG.md) pour le format des articles ;
> [le chantier 19](./UX-19-EPISODES-LA-TABLE.md) pour les épisodes dans le
> fil, dont ce chantier reprend la mécanique ;
> [le chantier 33](./UX-33-TABLE-PROFILS-ET-SOCIAL.md) pour La table au design.

---

## 1. Intention

### 1.1 Le besoin

Le blog de bento-pop.com vit depuis le 26 novembre : des articles de
l'équipe, et les résultats du Thermomètre publiés tout seuls à chaque
clôture. L'app n'en sait rien. La table montre déjà les bentos et les
épisodes ; les articles y prennent leur place, à leur date, et s'ouvrent dans
l'app sans renvoyer vers le site.

### 1.2 Mesuré le 2 décembre 2026

- **3 articles publiés** (flux `/blog/feed.xml`) : un article de l'équipe
  (« Control Resonant », 27 novembre) et deux résultats du Thermomètre
  (dont le 30 novembre). **Relu l'après-midi, à la planification : 2
  articles**, un résultat du Thermomètre ayant été retiré ; restent « Control
  Resonant » (intertitres, listes, citations, cinq images, une vidéo) et
  les résultats du 30 novembre (une liste numérotée, une image, le bloc du
  sondage, un lien vers `/#thermometre`).
- Un article est un document Tiptap en JSON, validé à l'écriture par
  `validateBlogDoc` (`apps/admin/src/lib/blog/document.ts`) : 12 sortes de
  nœuds, 5 marques.
- **Le site n'a aucune API JSON pour le blog** : des pages, et un flux RSS
  sans couverture ni contenu.

### 1.3 Ce qui rend le chantier simple

Le chantier 19 a posé le modèle : une route de lecture de la landing, seule
à connaître la base du site, que l'app appelle sans jeton ; une fusion par
date dans La table (`interleaveFeed`) ; une carte dessinée au 33. Le format
des articles est fermé et validé à l'écriture : l'app sait d'avance tout ce
qu'elle peut recevoir.

## 2. Objectif et critères de succès

1. Dans La table, onglet « Tout le monde », chaque article publié apparaît à
   sa date parmi les bentos et les épisodes, sous une carte « Le blog ».
2. Le tap ouvre l'article dans l'app : couverture, catégorie, titre, auteurs,
   date, temps de lecture, puis le corps entier, dessiné par l'app.
3. Les liens internes restent dans l'app : un profil `/u/…` ouvre sa page, un
   autre article s'ouvre dans l'app, un podcast ouvre son écran (après le
   37), le Thermomètre ouvre le sondage (après le 38) ; les autres liens
   ouvrent le navigateur.
4. L'article se partage par son adresse publique,
   `https://bento-pop.com/blog/<slug>`.
5. Texte jusqu'à 200 %, VoiceOver et TalkBack lisent l'article dans l'ordre,
   titres annoncés comme titres, images par leur texte alternatif.
6. Un article retiré du site entre l'affichage du fil et le tap donne un état
   vide propre, pas une erreur.

## 3. Périmètre

**Dans le chantier** : deux routes de lecture de la landing, les données et
la carte dans l'app, l'écran de l'article et son rendu, les liens, le
partage, la recette.

**Hors du chantier** :
- les liens universels `/blog/*` (D9) ;
- une liste « Le blog » à part, des catégories filtrables, une recherche ;
- les commentaires ou j'aime sur un article ;
- la lecture hors connexion ;
- toute modification du back-office ou du format des articles.

## 4. Ce que disent le code et la base

### 4.1 Le blog côté site

- Tables (`supabase/migrations/20261126000000_landing_blog.sql`) :
  `landing_blog_posts` (`slug`, `title`, `excerpt`, `content` jsonb,
  `cover_url`, `cover_alt`, `category_id`, `status`, `published_at`,
  `reading_minutes`, …), `landing_blog_categories`,
  `landing_blog_post_authors` vers `landing_team`,
  `landing_blog_post_episodes` (épisodes liés, montrés en bas d'article).
- Lisible si `published` et `published_at` nul ou passé (RLS du 1er
  décembre, `20261201170000_contenus_et_medias.sql:24-32`).
- Chargeurs : `apps/landing/src/content/blog.ts` (`getBlogPosts`,
  `getBlogPostBySlug`).
- Rendu : `BlogContent` (`apps/landing/src/components/blog/BlogContent.tsx`),
  `BlogArticle` (sans auteur : « Par Bento Pop »), `PollResults` pour le
  bloc de sondage figé.
- Couvertures en WebP 16:9 de 1600 px, images d'article en WebP, bucket
  public `blog-media`.

### 4.2 Le format d'un article

| Nœud | Contenu | Attributs |
|---|---|---|
| `doc` | les blocs ci-dessous | |
| `paragraph` | texte, `hardBreak` | |
| `heading` | texte, `hardBreak` | `level` 2 ou 3 |
| `bulletList`, `orderedList` | `listItem` | `start` pour la seconde |
| `listItem` | `paragraph`, listes | |
| `blockquote` | `paragraph`, listes | |
| `horizontalRule` | | |
| `image` | | `src`, `alt` (obligatoire), `title` (légende), `width`, `height` |
| `youtube` | | `src` |
| `poll` | | `question`, `options` (`label`, `votes`), `total`, `weekTag`, `closedAt`, `weekId` |

Marques : `bold`, `italic`, `underline`, `strike`, `link` (`href` en
http(s), `mailto:`, chemin relatif ou ancre). Le site ramène un lien absolu
vers bento-pop.com à son chemin (`safeLink`).

### 4.3 L'app

- `src/lib/episodes.ts` : chargement, validation champ par champ, un
  élément invalide écarté seul.
- `src/lib/feed-merge.ts` : `interleaveFeed(bentos, episodes, complete)`.
- `app/(tabs)/table.tsx` : la requête des épisodes, l'attente d'une seconde
  (D14 du 19), la fusion dans « Tout le monde » seulement, `renderItem`.
- `src/components/feed/EpisodePost.tsx` : la carte d'un épisode, modèle de
  la carte d'un article.
- `LANDING_URL` (`src/lib/landing-url.ts`).
- Aucune bibliothèque de rendu riche ; `expo-image` pour les images.

## 5. Design (D2)

Composé avec les composants du design v2, à valider par Clément sur capture
au lot 2 (la carte) et au lot 3 (l'écran).

### 5.1 La carte dans La table

Un `Post` comme celui d'un épisode :

- en-tête `PostHeader` « Bento Pop - Le blog » (D21), avatar de marque, date
  relative ;
- la couverture en 16:9, `expo-image`, texte alternatif `cover_alt` ; sans
  couverture, un aplat `yolk` avec Popy, comme l'état vide d'une case ;
- la catégorie en `Sticker` (« Le Thermomètre », « Jeux vidéo », …) ;
- le titre en trois lignes au plus, le chapô en deux ;
- au pied, « Lire l'article · 4 min ».

Toute la carte est un seul élément, rôle `link`, lu « Article du blog :
<titre>, <catégorie>, il y a 2 jours, 4 minutes de lecture ».

### 5.2 L'écran de l'article

Route `app/article/[slug].tsx`, poussée depuis La table, avec sa barre
d'onglets comme la page d'un compte (D22 du 33) :

- `TopBar` : retour, et « Partager » à droite ;
- la couverture pleine largeur, 16:9 ;
- la catégorie en `Sticker`, le titre en `Display`, puis « Par Léa et
  Thomas · 27 nov. 2026 · 4 min » (« Par Bento Pop » sans auteur) ;
- le chapô en texte de lecture renforcé ;
- le corps (§5.3) ;
- les épisodes liés, en cartes d'épisode (`EpisodePost`), sous le titre
  « À écouter, à regarder » ;
- au pied, « Lire sur bento-pop.com ↗ ».

### 5.3 Le rendu du corps

Un composant `ArticleContent` qui parcourt le document et rend chaque nœud
avec les styles de texte du design system :

| Nœud | Rendu |
|---|---|
| `paragraph` | `Text` de lecture ; un paragraphe vide ne rend rien |
| `heading` 2 et 3 | deux tailles de titre, rôle `header` |
| listes | puces ou numéros, retrait par niveau, imbrication gardée |
| `blockquote` | filet `yolk` à gauche, texte en italique |
| `horizontalRule` | un filet |
| `image` | pleine largeur à son ratio (`width`, `height`), `alt` lu, légende dessous |
| `youtube` | la vignette `i.ytimg.com` en 16:9 et un bouton lecture ; le tap ouvre YouTube |
| `poll` | les résultats figés : la question, une barre par option, pourcentages au plus fort reste, le total ; rien à voter |
| marques | gras, italique, souligné, barré ; un lien en couleur d'accent, souligné |

Un nœud que l'app ne connaît pas (un type ajouté plus tard au site) est
remplacé par une ligne « Ce passage se lit sur le site », qui ouvre la page
de l'article (D6).

### 5.4 Les liens (D7)

| Lien | Ouvre |
|---|---|
| `/u/<pseudo>` | la page du compte dans l'app |
| `/blog/<slug>` | l'article dans l'app |
| `/podcasts/<slug>` | l'écran du podcast une fois le 37 livré ; avant, la page du site |
| `/emissions/<slug>` | la vidéo YouTube de l'émission si elle est connue, sinon la page du site |
| `/#thermometre` | le sondage de la semaine une fois le 38 livré ; avant, la page du site |
| tout autre chemin du site, `/blog/categorie/…` compris, http(s), `mailto:` | le navigateur ou l'app de mail |

Un lien est lu par le lecteur d'écran comme un lien, dans sa phrase.

## 6. La landing

Deux routes de lecture, sur le modèle de `/api/episodes` : publiques, sans
jeton, `Cache-Control: public, max-age=60, s-maxage=60,
stale-while-revalidate=300`, `X-Robots-Tag: noindex`, 503 si la base ne
répond pas.

**`GET /api/blog`** : les 30 derniers articles visibles, du plus récent au
plus ancien.

```json
{
  "articles": [
    {
      "id": "…",
      "slug": "control-resonant",
      "title": "Control Resonant : l'univers de Control sort de sa boîte",
      "excerpt": "…",
      "coverUrl": "https://…/blog-media/covers/….webp",
      "coverAlt": "…",
      "category": { "slug": "jeux-video", "name": "Jeux vidéo" },
      "publishedAt": "2026-11-27T07:00:00.000Z",
      "readingMinutes": 4
    }
  ]
}
```

**`GET /api/blog/<slug>`** : l'article entier, `{ "article": … }`, mêmes
champs plus `authors` (`name`, `nick`), `content` (le document tel que
rangé) et `episodes` (au format de `/api/episodes`), 404 sans cache s'il
n'est pas visible ou si l'adresse ne peut pas être celle d'un article (le
motif du back-office, sans interroger la base), 503 sans cache si la base ne
répond pas (D20).

Un article sans date est écarté des deux routes (D19).

Les adresses d'images sont rendues telles que rangées, en https seulement.
Le contenu n'est pas retouché : l'app le valide à son tour (D5).

## 7. L'app

- `src/lib/articles.ts` : chargement, validation champ par champ (un article
  invalide écarté seul), clés de requête, comme `episodes.ts`.
- `src/lib/article-doc.ts` : la validation du document, pure et testée, qui
  garde la structure du §4.2 et remplace l'inconnu par un nœud « sur le
  site ».
- `interleaveFeed` reçoit les contenus du site (épisodes et articles) en une
  seule liste datée ; l'attente d'une seconde vaut pour les deux requêtes.
  Les articles ne vont que dans « Tout le monde », comme les épisodes.
- `ArticlePost`, `ArticleContent`, `app/article/[slug].tsx`, et la page
  `Contenus` du catalogue de développement.
- Les liens par une fonction pure `articleLinkTarget(href)`, testée sur
  chaque ligne du §5.4.
- Le tirer pour rafraîchir relit aussi les articles.

## 8. Lots

1. **La landing** : les deux routes, leurs tests et la recette contre la
   base locale du site ; elles partent en production avec le prochain
   redéploiement, sans rien changer d'autre.
2. **Le fil** : données, fusion à trois, `ArticlePost` ; capture validée par
   Clément ; aucun autre élément du fil ne bouge (comparaison au pixel).
3. **L'article** : l'écran, `ArticleContent` sur un article de test qui
   porte chaque nœud et chaque marque, les liens, le partage ; captures
   validées par Clément.
4. **La recette d'ensemble** : les trois vrais articles, 17 Pro, SE et
   Pixel 8, 100, 130 et 200 %, VoiceOver et TalkBack, hors connexion, article
   retiré ; la part du 29.

## 9. Définition de terminé

1. Les articles de la production (deux le 2 décembre) apparaissent à leur
   date dans La table, au simulateur et à l'émulateur.
2. Chaque nœud et chaque marque du §4.2 rendus comme au §5.3, sur l'article
   de test.
3. Chaque ligne du §5.4 éprouvée.
4. Aucun mot coupé au milieu à 200 % au SE ; l'article se lit dans l'ordre
   à VoiceOver et TalkBack, titres annoncés.
5. Un nœud inconnu donne la ligne « sur le site », un article retiré un état
   vide, une coupure réseau l'erreur du guide avec « Réessayer ».
6. Les deux routes en production, vérifiées en lecture.
7. CI locale verte, e2e de la landing compris ; part du 29 versée.

## 10. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | L'article est dessiné par l'app, sans vue web | Rendue par Clément en QCM le 2 décembre 2026, l'option recommandée : 200 %, lecteur d'écran, liens qui restent dans l'app |
| **D2** | Les écrans nouveaux sont composés avec le design system v2 et validés sur capture | Rendue par Clément en QCM le même jour, l'option recommandée, commune aux 36, 37 et 38 |
| **D3** | Les articles vont dans « Tout le monde », pas dans « Abonnements » | Comme les épisodes (19) : « Abonnements » ne montre que les comptes suivis |
| **D4** | Tous les articles, résultats du Thermomètre compris | Ce sont des articles du blog ; ils referment la boucle du sondage de la semaine (38) |
| **D5** | Le document est revalidé par l'app | Une vieille app reçoit des contenus plus récents qu'elle ; rien d'imprévu ne doit la faire tomber |
| **D6** | Un nœud inconnu renvoie au site, le reste de l'article se lit | Le format peut grandir côté back-office sans attendre une version de l'app |
| **D7** | Les liens internes restent dans l'app quand l'app a l'écran ; sinon le site | Ce que demande « ouvrable in-app », sans écran à moitié fait |
| **D8** | Les vidéos YouTube d'un article en vignette qui ouvre YouTube | Un lecteur intégré demanderait une vue web et les cookies de YouTube ; c'est ce que fait déjà la carte d'une émission |
| **D9** | Pas de liens universels pour `/blog/*` | Le fichier `apple-app-site-association` vaut pour toutes les versions installées : la 1.1 recevrait des liens qu'elle ne sait pas ouvrir |
| **D10** | Deux routes JSON de la landing, sur le modèle de `/api/episodes` | L'app ne connaît pas la base du site, et ne doit pas la connaître |
| **D11** | 30 articles dans le fil | Le fil remonte deux à trois mois ; au-delà, le site |
| **D12** | Sans couverture, un aplat jaune avec Popy | Le champ est facultatif au back-office |
| **D13** | Le bloc de sondage est rendu figé, sans vote | C'est un résultat ; le vote est au 38 |
| **D14** | Le partage donne l'adresse du site | Elle s'ouvre partout ; l'aperçu du lien vient de la page du site |
| **D15** | La page porte la barre d'onglets | Comme la page d'un compte (D22 du 33) |
| **D16** | Pas d'image en plein écran ni de zoom | Les images d'un article sont des illustrations, à la largeur du texte |
| **D17** | Pas de lecture hors connexion | Les articles sont rares et courts ; l'erreur du guide suffit |
| **D18** | Les images d'article passent par `expo-image`, cache disque | Comme les vignettes, l'egress du site reste bas |
| **D19** | Un article publié sans date est écarté des deux routes | Prise en écrivant les routes : l'app ne saurait pas le ranger dans le fil ; le back-office pose toujours une date à la publication, seul un article écrit à la main en base peut en manquer. Comme un épisode sans date (D6 du 19) |
| **D20** | 404 et 503 sans cache, l'article entier sous `article` | Prise en écrivant les routes : un article remis en ligne se relit aussitôt ; l'enveloppe laisse la place d'un champ de plus sans casser l'app |
| **D21** | L'en-tête signé « Bento Pop - Le blog », avec un tiret | Prise en écrivant la carte : comme « Bento Pop - Podcast » (D3 du 33), le point médian sépare déjà l'auteur de la date sous lui |
| **D22** | La route de l'article existe dès le lot 2, en écran minimal | Prise en écrivant la carte : les routes typées d'expo-router refusent un lien vers un écran absent, et un tap ne doit mener nulle part de faux ; le titre, « Lire sur bento-pop.com » et la barre d'onglets, que le lot 3 remplace par l'article |
| **D23** | Le titre de l'écran en `title-1`, pas en `Display` | Prise en écrivant l'écran : `Display` est réservé à quatre mots au plus et ne grandit pas au-delà de 130 % ; un titre d'article en compte souvent dix et doit grandir jusqu'à 200 % (§2, 5) |
| **D24** | Sans couverture, l'écran commence à la catégorie | Prise en écrivant l'écran : l'aplat jaune avec Popy (D12) tient la place de la couverture dans la carte du fil ; en tête d'article, il ne serait qu'un grand vide |
| **D25** | Un lien en encre sur le surligneur jaune, souligné | Prise en écrivant le corps : le jaune de la couleur d'accent ne se lit pas en texte sur le fond crème (1,5:1) ; en fond, il garde le lien lisible (12,5:1) et visible, aux deux plateformes, quand Android ne colore pas un soulignement |
| **D26** | Une ancre `#…` fait défiler l'article jusqu'à son intertitre ; une image en `http` renvoie au site ; ce que le site ne montre pas, l'app ne le montre pas | Prise en écrivant le corps : l'ancre est calculée comme sur le site, un lien mène au même endroit ici et là-bas ; l'app ne charge que du `https` (D18) ; une image sans adresse, une vidéo ou un sondage illisibles ne rendent rien sur le site non plus |
| **D27** | 10 s avant l'erreur pour un article, sans réessai de lui-même | Prise en écrivant l'écran : un article pèse plus qu'une liste, le double du délai du fil ; « Réessayer » est sous le doigt |
| **D28** | L'app pose les insécables de la typographie française : avant « : ; ! ? », à l'intérieur des guillemets, entre un nombre et son mot | Prise en recettant : à 200 %, « : En convention » commençait une ligne, « 1 » et « 19 » partaient seuls ; le back-office laisse le rédacteur taper une espace simple, et le site ne les pose pas davantage |
| **D29** | Le titre, les intertitres et la question du sondage ne coupent jamais un mot : ils mesurent le plus long et se réduisent juste assez | Prise en recettant : « Thermomètr / e » à 200 % au 17 Pro et au SE ; la règle des titres du design (D24 du 30), par la même sonde invisible ; rien ne bouge tant que le mot tient |
| **D30** | « bento-pop.com » ne se coupe pas au trait d'union | Prise en recettant : iOS coupait le bouton du bas en « bento- / pop.com » ; un gluon (U+2060) après le trait d'union, que le lecteur d'écran ne lit pas, l'adresse lui étant donnée sans |

## 11. Livraison

### 11.1 Lot 1 · La landing

Fait le 2 décembre 2026, sur `feat/ux-36-articles-la-table`.

**Le code.** La mise en forme est pure et testée sans réseau, dans
`apps/landing/src/lib/blog-api.ts`, sur le modèle de `episodes-api.ts`, dont
elle reprend la date et le filtre https (`publishedAtOf` et `httpsUrl`,
exportés pour l'occasion) et la forme des épisodes. Deux chargeurs à part
dans `content/blog.ts`, `getApiBlogRows` et `getApiBlogPostRow`, qui
distinguent une base en panne (`null`, 503) d'un blog vide, ce que
`getBlogPosts` ne fait pas. Deux routes, `app/api/blog/route.ts` et
`app/api/blog/[slug]/route.ts`, sans rien changer aux pages du blog.

- La liste : les colonnes de la carte seulement, filtrées par la base
  (`status`, date passée ou absente), puis par la route (D19), du plus
  récent au plus ancien, l'identifiant à date égale, 30 au plus.
- L'article : les mêmes champs, les auteurs dans l'ordre du back-office
  (pseudo et rôle), le document tel que rangé, les épisodes liés au format
  de `/api/episodes`, sans brouillon ni programmé.
- Une couverture qui n'est pas en https est rendue `null` ; le document
  n'est pas retouché, l'app le revalide (D5).

**Les tests.** 16 tests unitaires (`blog-api.test.ts`), qui attrapent les
douze défauts introduits exprès dans la mise en forme (le podcast lié en
brouillon une fois son cas ajouté) ; 6 cas dans l'e2e de
la landing (`e2e/smoke.test.ts`, « articles pour l'app »), contre le
bouchon, qui rend aussi un article programmé et un article sans date sans
filtrer : les colonnes demandées, le filtre de visibilité daté de la
requête, l'ordre et la limite demandés à la base, l'article entier, les 404
sans cache, l'adresse malformée refusée sans interroger la base, la panne en
503 sans cache.

**La recette**, contre une pile Supabase locale du site, à part de celles
des autres sessions (`bento-pop-c36`, API 55621), la landing du worktree sur
127.0.0.1:3236. Sept articles de recette : l'article de test, qui porte
chaque nœud et chaque marque du §4.2, deux auteurs, quatre épisodes liés
dont un brouillon et un programmé, une image en http et un nœud inconnu ;
un résultat du Thermomètre sans auteur ni couverture ; une couverture en
http ; deux articles à la même date ; un programmé, un brouillon, un publié
sans date. Vérifié :

- `/api/blog` : les quatre visibles, dans l'ordre, le programmé, le
  brouillon et l'article sans date absents, la couverture en http à `null`,
  les deux articles de même date rangés par identifiant ;
- `/api/blog/article-de-test-36` : les deux auteurs dans l'ordre, l'émission
  publiée vers YouTube et le podcast sans plateforme vers sa page du site,
  le brouillon et le programmé absents, le document identique à celui de la
  base, nœud inconnu et image en http compris ;
- 404 sans cache pour le programmé, le brouillon, l'article sans date, une
  adresse inconnue, une adresse en majuscules et `categorie` ;
- PostgREST arrêté : 503 sans cache sur les deux routes, 200 dès son retour.

**La CI locale**, sous Node 20 : lint, typage, tests et builds, 22 tâches
vertes (app 1 231 tests, back-office 411, landing 364), puis l'e2e de la
landing, 90 tests.

Les deux routes partiront en production au redéploiement de la landing qui
suit la fusion du chantier, sans rien changer d'autre sur le site.

### 11.2 Lot 2 · Le fil

Fait le 2 décembre 2026, sur `feat/ux-36-articles-la-table`.

**Le code.**

- `src/lib/articles.ts` : la liste de `/api/blog`, validée champ par champ
  comme les épisodes (un article invalide écarté seul, une couverture qui
  n'est pas en https oubliée, au moins une minute de lecture), les options
  de requête des épisodes (5 s, 5 min de fraîcheur, aucun réessai), les
  libellés de la carte. `parseUrl` de `episodes.ts` est exporté pour
  l'occasion.
- `src/lib/feed-merge.ts` : `interleaveFeed` reçoit les contenus du site,
  épisodes et articles, en une seule liste datée ; à date égale,
  l'émission, le podcast, puis l'article. La règle du 19 ne change pas :
  un contenu plus ancien que le dernier bento chargé attend la page
  suivante.
- `app/(tabs)/table.tsx` : la requête des articles à côté de celle des
  épisodes, la seconde de grâce qui attend les deux, « Abonnements » qui
  n'en montre aucun (D3), le tirer pour rafraîchir qui relit aussi les
  articles. Une landing en panne laisse le fil sans article, sans message.
- `ArticlePost` (`src/components/feed/`), sur le dessin de la carte d'un
  épisode : l'en-tête signé « Bento Pop - Le blog » (D21), la carte en
  `ramune-300` (l'épisode est en `wasabi-300`), la couverture en 16:9 ou
  l'aplat jaune avec Popy (D12), la catégorie en `Sticker` riz au coin, le
  titre en trois lignes, le chapô en deux, « Lire l'article · 4 min » et
  une flèche vers la droite, quand celle d'un épisode, qui quitte l'app,
  monte. Un seul élément pour le lecteur d'écran, rôle lien.
- `app/article/[slug].tsx`, l'écran minimal de D22.
- La page « Contenus du site » du catalogue de développement : trois
  cartes, avec couverture, sans couverture, au titre long sans catégorie.

**Les tests.** 21 de plus dans l'app : `articles.test.ts` (lecture de la
réponse, adresse de la route, panne, délai, libellés) et `feed-merge.test.ts`
(articles seuls, mêlés aux épisodes à date égale, attente de la page
suivante, ordre total).

**La recette**, au simulateur iPhone 17 Pro et à l'émulateur Pixel 8,
contre la pile mobile du 40 (`bento-pop-c40`) et la landing du banc du
lot 1. Les trois bentos de la pile, vides donc écartés du fil, ont été
remplis et datés entre les articles (le 1er décembre, le 30 novembre et le
25 novembre) : le fil mêle un bento, l'article de test, un bento, les trois
autres articles, un bento, le podcast et l'émission. Les quatre articles à
leur date, aux deux appareils ; le tap ouvre l'écran minimal.

**La carte**, validée par Clément sur capture le même jour (D2) : la planche
montre, aux deux appareils, l'article avec couverture, le résultat du
Thermomètre sans couverture et la carte d'un épisode, pour comparer.

**Rien d'autre ne bouge dans le fil**, mesuré au pixel. Une série : l'app
relancée à froid, La table par lien profond, des glissés lents sans élan
et une capture après chacun ; les captures recousues en une seule image du
fil, au décalage où leurs lignes sont identiques. La base est le commit du
lot 1, copié hors du dépôt et servi par Metro à son tour ; les deux côtés
sur la même build. Preuve du code servi : au Pixel, la tête compte 4
modules de plus que la base (2 454 contre 2 450), ses quatre fichiers
nouveaux.

| Comparaison | iPhone 17 Pro | Pixel 8 |
|---|---|---|
| Bruit : deux séries de la tête, deux de la base | aucun pixel | aucun pixel franc à une ligne près (une couture d'une ligne) |
| Le blog vidé : la tête contre la base | 15 pixels faibles, aucun franc | 12 pixels faibles, aucun franc |
| Le blog en ligne : la tête, ses quatre articles retirés, contre la base | même fil à une ligne près ; restent les icônes et les avatars | même fil ; restent les icônes et les avatars |

Avec les articles, chaque bloc retiré va de l'en-tête de l'article au post
suivant. Une carte ne fait pas un nombre entier de pixels (deux articles de même
hauteur y prennent 1 285 et 1 286 lignes, selon leur place) : tout ce qui la suit est tramé à une autre phase,
sous le pixel. Le texte n'en bouge pas ; les contours et les images si :
le cœur, la bulle, la pastille certifiée et les avatars (842 pixels francs
à l'iPhone, 1 462 au Pixel, en admettant un décalage d'une ligne),
identiques à l'œil sur les recadrages côte à côte. Aucun bento, aucun
épisode n'est déplacé ni redessiné.

**La CI locale**, sous Node 20 : lint, typage, tests et builds, 22 tâches
vertes (app 1 252 tests, back-office 411, landing 364). L'e2e de la
landing n'est pas rejoué : le lot ne touche pas au site.

### 11.3 Lot 3 · L'article

Fait le 2 décembre 2026, sur `feat/ux-36-articles-la-table`.

**Le code.**

- `src/lib/article-doc.ts` : le document revalidé (D5), bloc par bloc,
  avant d'être dessiné. Les douze nœuds et les cinq marques du §4.2 ; un
  paragraphe vide oublié ; l'ancre de chaque intertitre, calculée comme sur
  le site (D26) ; les listes imbriquées et leur numéro de départ ; l'image à
  son ratio, sa légende, son texte alternatif ; la vidéo par son identifiant
  YouTube, lu sans `URL` ; le sondage relu comme sur le site, pourcentages au
  plus fort reste, option en tête. Ce que l'app ne sait pas dessiner devient
  une ligne « Ce passage se lit sur le site » (D6), une seule pour plusieurs
  à la suite ; une marque inconnue est oubliée, son texte reste ; au-delà de
  douze niveaux, le site.
- `src/lib/article-links.ts` : `articleLinkTarget`, chaque ligne du §5.4,
  l'ancre en plus. Une émission s'ouvre sur YouTube quand l'app connaît sa
  vidéo (épisodes liés, épisodes du fil) ; les pages du site sur la landing
  de la build.
- `src/lib/articles.ts` : `/api/blog/<slug>` lu et vérifié comme la liste
  (un auteur sans nom ou un épisode invalide écarté seul), `null` pour un
  article retiré (404) ou une adresse impossible, sans appel ; la ligne
  « Par Léa et Thomas · 27 nov. 2026 · 4 min » et sa version lue, sans
  `Intl` ; le partage (D14), titre et adresse à part sur iOS, ensemble dans
  le message sur Android.
- `ArticleContent` (`src/components/article/`) : le texte en `body-l`, les
  intertitres en `title-2` et `title-3`, rôle `header` ; les marques sur des
  fragments imbriqués, qui refusent la taille du système que le paragraphe
  applique déjà ; un lien en encre sur le surligneur jaune, souligné, rôle
  lien, lu dans sa phrase (D25) ; la puce muette, le numéro lu ; la citation
  au filet jaune, en italique ; les images bordées d'encre, une image plus
  haute que 3:4 entière dans sa case (D16) ; la vidéo en vignette, bouton
  lecture jaune, « Regarder sur YouTube » (D8) ; le sondage en barres
  jaunes, l'option en tête en rouge, rien à voter (D13).
- `app/article/[slug].tsx` remplace l'écran minimal de D22 : la couverture
  pleine largeur, ou rien (D24) ; la catégorie en `Sticker` jaune ; le titre
  en `title-1` (D23) ; la ligne des auteurs, réservée dès l'ouverture ; le
  chapô ; le corps ; « À écouter, à regarder » et les cartes d'épisode ;
  « Lire sur bento-pop.com ». La couverture, la catégorie et le titre de la
  carte du fil s'affichent tout de suite, le reste à l'arrivée de la route.
  « Partager » dans la barre du haut ; un article retiré donne « Article
  introuvable », une panne « Connexion perdue » et « Réessayer » (D27).
- La page « Contenus du site » du catalogue de développement montre le
  corps d'un article, chaque nœud et chaque marque.

**Les tests.** 47 de plus dans l'app : `article-doc.test.ts` (chaque nœud,
chaque marque, l'inconnu, la profondeur, les liens refusés, YouTube, les
ancres, le sondage), `article-links.test.ts` (une ligne du §5.4 par cas) et
`articles.test.ts` (l'article entier, 404, panne, délai, la ligne des
auteurs, le partage).

**La recette**, au simulateur iPhone 17 Pro et à l'émulateur Pixel 8, sur le
banc du lot 2. L'article de test, ouvert depuis La table et par lien
profond, rend chaque nœud et chaque marque aux deux appareils, l'image en
`http` et le nœud inconnu en deux lignes « sur le site ». Les liens, tapés
un à un à l'iPhone :

| Lien | Ouvert |
|---|---|
| `/u/keremasan` | la page du compte dans l'app (« Bento introuvable », le compte n'existant pas sur la pile locale) |
| `/blog/thermometre-test-36`, et le même en absolu | le résultat du Thermomètre dans l'app, sans couverture ; le retour revient à l'article, à sa place |
| `/blog/categorie/jeux-video-36` | la page de la catégorie dans Safari |
| `/podcasts/podcast-a-remplacer-36` | la page du podcast dans Safari |
| `/emissions/emission-publiee-36` | la vidéo sur YouTube, connue par les épisodes liés |
| `/#thermometre` | la section du Thermomètre de l'accueil, dans Safari |
| `https://www.remedygames.com/` | le site dans Safari |
| `mailto:` | rien au simulateur, qui n'a pas d'app Mail ; à éprouver sur appareil au lot 4 |

« Partager » ouvre la feuille avec l'adresse de bento-pop.com à l'iPhone, et
au Pixel le titre et `https://bento-pop.com/blog/article-de-test-36` ;
« Lire sur bento-pop.com » ouvre le navigateur. Un article retiré donne
« Article introuvable » ; la landing coupée de l'émulateur (`adb reverse
--remove tcp:3236`), « Connexion perdue », puis « Réessayer » charge
l'article une fois la landing revenue. À 200 % au Pixel, les liens et les
marques gardent la taille du texte qui les porte, aucun mot n'est coupé ;
la recette complète des tailles et des lecteurs d'écran est au lot 4.

**L'écran**, validé par Clément sur captures le même jour (D2) : la première planche
montre l'article de test aux deux appareils, du haut au pied ; la seconde,
l'article sans couverture, le texte à 200 %, l'article retiré et la panne.

**La CI locale**, sous Node 20 : lint, typage, tests et builds, 22 tâches
vertes (app 1 299 tests, back-office 411, landing 364). Un premier passage
a été arrêté par le garde-fou des tapables (`accessibilite.test.ts`) : les
deux tapables du corps, la vidéo et la ligne « sur le site », marquaient
leur appui par un style en fonction de `pressed`, que le moteur JSX de
NativeWind peut ne pas appliquer ; ils le font par un état, à l'écran
identique. L'e2e de la landing n'est pas rejoué : le lot ne touche pas au
site.

### 11.4 Lot 4 · La recette d'ensemble

Fait le 2 décembre 2026, sur `feat/ux-36-articles-la-table`.

**Les vrais articles.** Relus au lot 4, trois articles en ligne : « Control
Resonant : l'univers de Control sort de sa boîte » (Dark Hifus, 27 novembre,
13 min) et deux résultats du Thermomètre, du 27 et du 30 novembre, celui du
27 remis en ligne depuis la planification (§1.2). Aucune clé de la
production : le site rend chaque article côté serveur, nœud par nœud
(`BlogContent`), et sa page publique se remonte en document Tiptap. Les trois
documents passent la validation du back-office (`validateBlogDoc`) et sont
versés, couvertures comprises, dans la base locale du site du banc.
« Control Resonant » porte 21 intertitres, 76 paragraphes, 5 listes à puces,
2 citations, 3 images, une vidéo, du gras, de l'italique et un lien ; chaque
Thermomètre, deux paragraphes, un lien et le sondage. Dans La table, les
trois à leur date, entre les bentos et les épisodes, au 17 Pro et au Pixel.

**Les tailles.** Chaque article lu de haut en bas, une capture par glissé,
l'app relancée à froid à la taille demandée :

| Appareil | 100 % | 130 % | 200 % |
|---|---|---|---|
| iPhone 17 Pro | Thermomètre du 30 | le haut de « Control Resonant », Thermomètre du 30 | Thermomètre du 30, trois fois (avant, pendant et après les correctifs) |
| iPhone SE | | Thermomètre du 27 | « Control Resonant » (137 captures), Thermomètre du 30 deux fois |
| Pixel 8 | « Control Resonant » (36 captures) | Thermomètre du 27 | « Control Resonant » (117 captures), Thermomètre du 30 deux fois |

**Ce que la recette a trouvé, corrigé dans le lot.** Le corps de
« Control Resonant » ne coupait aucun mot, à 200 % au SE comme au Pixel ; ce
sont les titres, le sondage et quelques espaces qui ont cédé.

- **Un mot coupé au milieu.** À 200 % au 17 Pro et au SE, le titre
  « Résultats du Thermomètre » cassait « Thermomètr / e » : en `title-1`
  à 200 %, le mot est plus large que l'écran. Le titre, les intertitres et la
  question du sondage mesurent désormais leur mot le plus long, par la sonde
  invisible du design, et se réduisent juste assez pour qu'il tienne
  (`useWordFit`, D29) ; à 100 % comme à 130 %, rien ne bouge.
- **La lettre hors de son rond.** À 200 %, la lettre d'une option du
  sondage débordait de son rond de 26 points : le rond grandit avec la
  lettre.
- **« bento- / pop.com ».** iOS coupait l'adresse du bouton du bas au trait
  d'union. Un gluon (U+2060) la garde entière (D30) ; le lecteur d'écran lit
  l'adresse sans lui.
- **Un deux-points en tête de ligne.** « Thermomètre » renvoyé à la ligne,
  « : En convention » commençait la suivante. L'app pose les insécables de
  la typographie française, avant « : ; ! ? » et à l'intérieur des
  guillemets, dans le titre, le chapô, le texte et le sondage (D28) : le
  back-office les laisse au rédacteur, qui tape une espace simple. La même
  insécable colle un nombre à son mot, « 1 min » sous le titre, que le Pixel
  laissait seul en bout de ligne, « Semaine 19 » au-dessus du sondage, dont
  le SE renvoyait « 19 » à la ligne à 130 %, et le numéro qui finit une
  option, « Forza Horizon 6 », dont le Pixel isolait « 6 » à 200 %.
- **Le pied du sondage** se lisait « 2 votes · résultats arrêtés le 30 nov.
  2026 » ; il se lit « 2 votes, résultats arrêtés le 30 novembre 2026 ».

Après les correctifs, le Thermomètre du 30 à 200 % aux trois appareils : le
titre entier, le deux-points collé à « Thermomètre », chaque lettre dans son
rond, l'adresse d'un seul tenant, aucun mot coupé. 6 tests de plus dans
l'app (`type.test.ts`, `article-doc.test.ts`), et les attendus des tests existants mis aux insécables.

**Les lecteurs d'écran.** VoiceOver relu à l'arbre au 17 Pro (`idb`), sur
La table et les deux sortes d'articles : la carte en un seul arrêt, en lien ;
l'article dans l'ordre de l'écran, « Retour » et « Partager », la couverture
par son texte alternatif, la catégorie, le titre en titre, « Par Bento Pop,
le 30 novembre 2026, 1 minute de lecture », le chapô, le corps, chaque
intertitre en titre, chaque option du sondage d'une traite, « B, Le
cosplay : 50 %, 1 vote, en tête », le pied du sondage, un lien du texte
atteint à part, « Lire sur bento-pop.com » en bouton, puis les onglets.
TalkBack allumé au Pixel, ses annonces lues au journal, l'émulateur étant en
anglais : « Control Resonant : l'univers de Control sort de sa
boîte. Heading », chaque image par son texte alternatif suivi de « Image »,
chaque option du sondage d'une traite, « Lire sur bento-pop.com. Button.
S'ouvre dans le navigateur. ». Son parcours élément par élément ne se pilote
pas depuis l'ordinateur : la flèche du clavier suit l'écran dans l'espace et
saute des textes, les raccourcis de TalkBack n'arrivent pas par `adb`. L'ordre
est donc relu à l'arbre d'Android (`uiautomator`), le même que celui de
l'écran, une image en un seul nœud, chaque option du sondage en un seul arrêt
qui tait ses morceaux. L'écoute, écouteurs mis, reste au 29 (11-a).

**Hors connexion et article retiré**, au 17 Pro. Un article retiré du site
donne « Article introuvable », et quitte le fil au rechargement. La landing
coupée, un article déjà lu dans la session s'affiche encore, gardé en
mémoire par l'app (D17 tient : rien n'est écrit sur le téléphone) ; un
article jamais lu donne « Connexion perdue », et « Réessayer » le charge une
fois la landing revenue.

**Les liens vers les autres apps**, au Pixel, qui a Gmail et YouTube : le
lien `mailto:` de l'article de test ouvre Gmail, arrêté sur son accueil faute
de compte sur l'émulateur ; la carte de la vidéo ouvre l'app YouTube, arrêtée
sur son écran de consentement, laissé tel quel. Le retour ramène à l'article.
L'adresse remplie dans un mail et l'aperçu d'un lien partagé restent au 29
(36-a), sur de vrais téléphones.

**Un redémarrage de l'émulateur**, une fois, en lisant l'arbre juste après
Gmail : le système d'Android est reparti de zéro, emportant le journal qui
en disait la cause ; l'app s'est rouverte sans rien perdre. Ni l'app ni le
lot n'y sont pour rien de connu ; noté pour le cas où il reviendrait.

**La part du 29**, versée : le point 36-a en passe E (le partage et les
liens sur de vrais téléphones, l'aperçu d'un lien dans une messagerie
compris) ; en 11-a, les gestes et l'attendu du 36 à VoiceOver et TalkBack,
relus à l'arbre au lot 4, jamais entendus.

**La CI locale**, sous Node 20, sans cache : lint, typage, tests et builds,
22 tâches vertes (app 1 305 tests, back-office 411, landing 364), rejouée
après le dernier correctif, le numéro collé d'une option ; les deux
avertissements du lint de l'app sont antérieurs au chantier
(`social-actions.ts`). L'e2e de la landing rejoué à part, 90 sur 90.

### 11.5 Fusion et mise en service

Le 2 décembre 2026 au soir, sur la demande de Clément, absent (« Merge
tout ») : PR #158 fusionnée (`ae084af`), CI de GitHub verte sur sa tête. La
landing s'est redéployée seule (Coolify) ; `/api/blog` a répondu 200 un peu
plus de trois minutes après la fusion.

**Les deux routes en production** (§9, point 6), lues sans aucune écriture :
`/api/blog` rend les trois articles en ligne (« Control Resonant », les deux
résultats du Thermomètre du 27 et du 30 novembre), au format du §6 ;
`/api/blog/<slug>` rend un article, 200 ; un article absent, 404. Le
simulateur joint la production (`/api/episodes` ouverte dans son Safari).

**Les vrais articles dans La table** (§9, point 1) : pas vus au banc. Le dev
client, relancé sur la landing de production, n'y a montré aucun contenu du
site, épisodes compris, alors que les routes répondaient ; la cause n'a pas
été élucidée, le débogueur ne répondant pas. Les builds de test iOS 19 et
Android 18, construites depuis `main` (`17f8d3d`), envoyées dans la nuit
du 2 au 3 décembre, et qui visent la production,
font la preuve : le point se coche à leur recette.
