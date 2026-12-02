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
> (D2). D3 à D18 sont pris par la spécification.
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
  (dont le 30 novembre).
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

- en-tête `PostHeader` « Bento Pop · Le blog », avatar de marque, date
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
| tout autre chemin du site, http(s), `mailto:` | le navigateur ou l'app de mail |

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

**`GET /api/blog/<slug>`** : l'article entier, mêmes champs plus
`authors` (`name`, `nick`), `content` (le document tel que rangé) et
`episodes` (au format de `/api/episodes`), 404 s'il n'est pas visible.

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

1. Les trois articles de la production apparaissent à leur date dans La
   table, au simulateur et à l'émulateur.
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
