# Chantier 39 · « Mêmes goûts » : un item nommé, les autres comptés

> Spécification écrite le 2 décembre 2026, à partir du code de `main`
> (`03c23d3`, le chantier 35 fusionné) et d'une lecture de la production en
> lecture seule, projet « My Bento Pop ». Aucune écriture en production.
>
> **Demandé par Clément le 2 décembre 2026**, avec quatre autres évolutions
> (chantiers 36 à 40) à intégrer à la 2.0.0 : « Dans « même goût » s'il y a
> plusieurs valeurs marqué par exemple « Amixem et 2 autres en commun » ».
> La règle est la sienne (D1), le reste est pris par la spécification.
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 39 ;
> [le chantier 20](./UX-20-MATCH-PAR-BENTO.md) pour les mêmes goûts ;
> [le chantier 33](./UX-33-TABLE-PROFILS-ET-SOCIAL.md) pour `AccountRow`.
>
> **Fait et recetté le 2 décembre 2026**, un lot, sur `feat/ux-39-memes-gouts`,
> DoD 4 sur 4, cf. §9. Une décision prise en route (D4).

---

## 1. Intention

L'écran « Ils ont les mêmes goûts » liste les bentos qui partagent au moins
un item avec celui qu'on regarde. Sous chaque compte, une ligne dit ce qu'ils
ont en commun. Aujourd'hui elle nomme jusqu'à trois items avant de compter
les autres : « Dune, Arcane, Severance et 2 autres en commun ». Trois titres
d'œuvres, souvent longs, remplissent deux ou trois lignes par compte et
noient le seul qui compte, le plus rare, celui qui rapproche vraiment.

Clément veut une ligne courte : le premier item nommé, les autres comptés.

**Mesuré le 2 décembre 2026 en production** : 85 paires de bentos publiés,
de deux comptes différents, partagent au moins un item ; 75 n'en partagent
qu'un, 5 en partagent deux, 4 trois et 1 quatre. Le changement touche donc
une ligne sur huit, mais ce sont les correspondances les plus fortes, en
tête de liste.

## 2. Objectif et critères de succès

- Un item en commun : « Amixem en commun », inchangé.
- Plusieurs : « Amixem et 1 autre en commun », « Amixem et 2 autres en
  commun ». L'item nommé est le plus rare, celui que `bento_matches` rend en
  premier.
- La puce de catégorie, déjà posée sur le premier item seulement, dit
  désormais la catégorie de l'item nommé, et de lui seul : l'écart d'aujourd'hui
  (une puce pour trois titres) disparaît.
- Le lecteur d'écran continue de lire **tous** les items communs : la ligne
  raccourcit à l'œil, pas à l'oreille.

## 3. Périmètre

Dans le chantier : le libellé `matchReasonLabel`, ses tests, la page
`Social` du catalogue de développement.

Hors du chantier : la fonction `bento_matches` (elle rend déjà tous les items,
rangés du plus rare au plus courant), le rangement des comptes, le nombre
« 3 mêmes goûts » de la page d'un compte, la landing (elle n'affiche pas les
mêmes goûts).

## 4. Ce que disent le code et la base

- `bento_matches(p_bento, lim)` (`apps/mobile/supabase/migrations/20261024100000_profile.sql:435-525`)
  rend dans `items` **tous** les items communs, du plus rare au plus courant
  puis par titre, et leur nombre dans `shared`.
- `apps/mobile/src/lib/matches.ts` :
  - `MATCH_REASON_ITEMS = 3` (`:58`) ;
  - `matchReasonLabel` (`:175-180`) nomme jusqu'à trois items, puis
    « et N autres » ;
  - `matchAccessibilityLabel` (`:187-194`) lit tous les items : « Bento de
    @alice : 2 items en commun, Dune et Arcane. ».
- `apps/mobile/app/matches/[bentoId].tsx:113-134` : chaque ligne est un
  `AccountRow` avec la puce de catégorie du premier item (`:117-119`) puis
  `matchReasonLabel`.
- Tests : `src/lib/matches.test.ts:98-116` (le libellé de 1 à 5 items),
  `:118-133` (le libellé lu).
- La spécification du 20 donnait en exemple « Dune, Arcane et 1 autre en
  commun » (`UX-20:161`), que le code n'a jamais suivi : elle est corrigée
  par ce chantier.

## 5. Design

Rien ne change que le texte de la troisième ligne de `AccountRow`.

| Items en commun | Affiché | Lu par VoiceOver et TalkBack |
|---|---|---|
| 1 | Amixem en commun | Bento de @alice : 1 item en commun, Amixem. |
| 2 | Amixem et 1 autre en commun | Bento de @alice : 2 items en commun, Amixem et Dune. |
| 3 | Amixem et 2 autres en commun | Bento de @alice : 3 items en commun, Amixem, Dune et Arcane. |

Le nombre vient de `shared` et non de la longueur de `items` : si un titre
illisible est écarté par `parseMatchRow`, il compte quand même parmi « les
autres ». Le titre nommé reste sans guillemets, comme aujourd'hui, et garde
ses insécables. Le nombre et « autre » ou « autres » sont liés par une
insécable : la ligne se coupe avant le nombre ou après le mot, jamais entre
les deux (D4).

## 6. Lot unique

1. `matchReasonLabel` réécrit : premier item, puis « et 1 autre » ou « et N
   autres » ; `MATCH_REASON_ITEMS` retiré s'il n'a plus d'emploi.
2. Tests : 1, 2, 3 et 5 items ; `shared` plus grand que les items lus ; un
   titre long sur une ligne.
3. Catalogue de développement : la page `Social` montre une ligne à
   plusieurs items.
4. Recette : l'écran à l'iPhone 17 Pro, au SE et au Pixel 8, à 100 et
   200 % ; aucun autre écran ne change (comparaison au pixel contre la base).

## 7. Définition de terminé

1. ✅ Les trois cas du §5 affichés et lus comme écrit, aux trois appareils.
2. ✅ Les tests de `matches.test.ts` couvrent la nouvelle règle, CI locale verte.
3. ✅ Aucun mot coupé au milieu à 200 % au SE.
4. ✅ La ligne du chantier 20 (`UX-20:161`) corrigée.

## 8. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | Un seul item nommé, le plus rare, les autres comptés : « Amixem et 2 autres en commun », dès deux items (« et 1 autre ») | Demandé par Clément le 2 décembre 2026, son exemple à la lettre ; « plusieurs valeurs » couvre deux items aussi |
| **D2** | Le lecteur d'écran lit toujours tous les items | Rien n'oblige à raccourcir à l'oreille ; la liste complète est la seule façon de les connaître sans ouvrir le bento |
| **D3** | Le nombre vient de `shared` | Un titre écarté à la lecture reste un item en commun |
| **D4** | Une insécable entre le nombre et « autre » ou « autres » | Prise à l'implémentation : au SE et à 200 %, la ligne tient sur deux ou trois lignes, et « 2 » seul en fin de ligne, « autres » en tête de la suivante, se lirait mal. Le titre, lui, se coupe librement |

## 9. Recette du 2 décembre 2026

Sur la pile locale, la page de `@theo.pixel`, qui a quatre bentos en commun
de 1 à 4 items, vue depuis le 17 Pro (`@bento43`), le SE (`@lucioletest`) et
le Pixel 8 (`@androtest`), chacun écartant son propre compte.

- **Affiché**, aux trois appareils : « Le Pont Neuf et 3 autres en commun »,
  « Le Pont Neuf et 2 autres en commun », « Alan Lee et 1 autre en commun »,
  « Squeezie en commun » ; la puce de catégorie, celle de l'item nommé (Lieu,
  Artiste, Créa).
- **Lu**, aux trois appareils (arbre d'accessibilité par `idb` et
  `uiautomator`) : tous les items, « Bento de @lucioletest : 4 items en
  commun, Le Pont Neuf, Alan Lee, How To Train Your Dragon et Squeezie. ».
- **À 200 %** (taille maximale d'iOS, plafonnée par le design ; 2,0 sur
  Android) : aucun mot coupé au milieu, le nombre jamais séparé de son mot,
  au SE comme ailleurs.
- **Catalogue** : la ligne `@lea.mtn`, « Amixem et 2 autres en commun »,
  puce Créa, au SE et au Pixel 8.
- **Aucun autre écran ne change** : le profil et la page de `@theo.pixel`
  comparés au pixel à la base (`ed4ecd5`), deux séries de chaque côté pour
  mesurer le bruit ; zéro écart, sauf au Pixel une rangée d'un pixel au bord
  des cartes de la page, écart déjà connu d'une série à l'autre. Seul l'écran
  des mêmes goûts diffère, comme prévu.
- **Tests** : `matches.test.ts`, 1, 2, 3 et 5 items, `shared` plus grand et
  plus petit que les items lus, un titre long.
