# Chantier 53 · En savoir plus sur une case

> Préparé dans la nuit du 14 au 15 décembre 2026, puis refait le 15 au matin avec
> les réponses de Clément. À partir de `main` (`c6ff837`, la PR #196 fusionnée),
> de lectures sur la production de « My Bento Pop », en lecture seule, et de deux
> essais sur de vrais items.
>
> **Quatre choix sont tranchés, les autres décisions du §9 sont « à relire ».**
> Dessins validés par Clément le 15 décembre (« Oui, code-la »), puis tout est codé
> et recetté en local le même jour : la feuille, le champ et le filtre du
> back-office. La migration est jouée en production depuis le 15 décembre ; le
> reste attend la fusion (§8).
>
> En résumé : toucher une case ouvre une feuille avec le nom et le sous-titre en
> entier, l'image en grand, **deux phrases écrites par nous**, le pourquoi s'il y
> en a un, et qui d'autre l'a choisi. Les deux phrases viennent d'une passe d'une
> fois par semaine sur les nouvelles fiches. Ni recherche web, ni invitation à
> toucher. Une migration, aucun module natif, aucun service appelé par l'app, zéro
> coût.
>
> Dessins à regarder au téléphone, page privée :
> [Fiche d'une case](https://claude.ai/artifact/TQFQr6KELHZxU9HS6pnrko).
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 53 ; [le
> catalogue](./MON-BENTO-POP-CATALOG.md) §17 pour la passe ; [le chantier
> 7](./UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md) pour la page d'un bento ; [le
> chantier 12](./UX-12-POURQUOI-PAR-CASE.md) pour les pourquoi ; [le chantier
> 6](./UX-06-TROUVER.md) pour Trouver.

---

## 1. Le besoin

Un retour reçu sur le Discord, le 14 décembre 2026 : devant un nom d'artiste
inconnu dans le bento de quelqu'un, on voudrait pouvoir toucher la case pour
savoir qui c'est.

**Fait quand** : sur la page d'un bento, toucher n'importe quelle case dit ce
que c'est, en deux phrases dès que la fiche a son texte ; au lecteur d'écran,
chaque case se lit et s'ouvre ; Compose garde son geste.

---

## 2. Le constat, mesuré

Au 14 décembre 2026 : 1 467 items validés, 88 bentos publiés par 78 comptes, 508
cases remplies, qui posent 353 items différents.

- **La case coupe la réponse.** Sur 156 cases Artiste et Créateur, 148 ont un
  sous-titre écrit par l'équipe (« chanteuse japonaise »), mais il est coupé dans
  environ 70 cases Créateur sur 74 et 21 cases Artiste sur 74 sur un iPhone 17 Pro
  (largeur estimée). À 130 %, il disparaît presque partout.
- **Le sous-titre dit le métier, pas pourquoi on connaît la personne.** C'est ce
  que le texte ajoute.
- **22 items posés n'ont pas de sous-titre**, dont 8 personnes et 11 lieux ; 7
  n'ont pas d'image.
- **14 cases sur 508 ont un pourquoi** : la feuille doit se tenir sans.
- **212 cases sur 508 portent un item partagé** par au moins deux comptes.
- **25 cases sont des lieux à soi** : « Chez moi », « Ma chambre », « Maison »,
  « Mon lit ». Rien à en dire.
- **L'année ne sert à rien.** Pour un film ou une série, elle est déjà le
  sous-titre, 408 fois sur 408 ; pour une personne, c'est une année de naissance ;
  pour une chanson, souvent celle d'une réédition. La feuille ne la montre pas.
- **Les membres proposent 17 nouvelles fiches par semaine en moyenne**, 36 la plus
  chargée, sur les sept dernières semaines.

---

## 3. Le texte d'une fiche

### 3.1 Pourquoi un texte à nous

| Source                            | Ce qui ne va pas                                                                                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Les descriptions déjà en base     | 73 items, 49 posés : des synopsis de TMDb, avec mention obligatoire, et des phrases de Wikidata qui répètent le sous-titre                                            |
| Wikipédia                         | Sur 110 personnes posées, 27 sans page et 10 homonymies : les absents sont justement les inconnus. Et CC BY-SA                                                        |
| MusicBrainz                       | 17 précisions, en anglais                                                                                                                                             |
| Une recherche web, par un bouton  | Essayée sur 47 items, elle marchait (14 premiers résultats justes sur 15 chez Google avec le sous-titre). **Écartée par Clément** : c'est à nous de donner la réponse |
| **Deux phrases écrites par nous** | À écrire. **Retenu** : en français, au bon ton, vérifiées, sans mention à afficher                                                                                    |

### 3.2 L'essai

Quatorze noms choisis parmi les moins connus du catalogue, cherchés sur le web.

| Résultat                             | Combien | Lesquels                                                            |
| ------------------------------------ | ------- | ------------------------------------------------------------------- |
| Deux sources sûres, le texte s'écrit | 7       | Matild, Sora, Le Dok, Théa, Savant, « Almarita », « Lost Umbrella » |
| Des bribes, à vérifier               | 2       | Inari, « NonStop »                                                  |
| Rien de fiable                       | 5       | Interstate Intercourse, brittany depalma, Dr. Kyle, Laos, dawns7    |

La passe ne peut donc pas tout faire : **ce qu'elle ne trouve pas, elle le rend à
l'équipe, elle ne l'invente pas.** Ces quatorze-là sont les plus durs ; un film,
une série ou une chanson connue ne pose pas ce problème.

### 3.3 Les règles

Une ou deux phrases, 40 à 240 signes. Elles disent ce que c'est, puis pourquoi on
le connaît. La liste complète et des exemples sont au §17 du catalogue ;
`apps/admin/src/lib/item-about.ts` vérifie ce qu'une machine sait vérifier.

### 3.4 La passe

Une fois par semaine, sur les fiches validées sans texte, les plus posées d'abord.

1. `catalog:about` sort la liste dans un fichier ; il écarte les lieux à soi.
2. Claude cherche, avec deux sources concordantes par fiche, et remplit le
   fichier. Rien de sûr : `null`.
3. `--ranger` contrôle les règles, les sources et les titres, sans écrire.
4. `--ranger … --apply` range. Il ne remplace jamais un texte déjà là.
5. Les fiches à `null` portent la date de la passe et reviennent à l'équipe. La
   passe suivante ne les recherche pas.

**Le début est plus gros** : 347 fiches déjà posées dans un bento, à faire en
premier, puis environ 1 100 autres, par lots.

Le script ne parle qu'à notre base, et la recherche se fait pendant la séance de
Claude : aucun abonnement, aucune clé, aucun service payant.

### 3.5 En base

`20261215300000_item_about.sql`, sur le projet mobile :

- `items.about`, le texte, plafonné à 400 signes ;
- `items.about_checked_at`, la date d'une passe qui n'a rien trouvé de sûr ;
- un membre qui propose un item ne peut remplir ni l'un ni l'autre : la fonction
  `items_set_status_on_insert` les vide, comme elle vide déjà le crédit d'image.

**Éprouvée sur une pile locale à part**, le 15 décembre : rejouée deux fois, 20
contrôles sur 20 (`apps/mobile/scripts/check-item-about.mjs`), les 15 contrôles des
garde-fous du 1er décembre toujours justes, les quatre verdicts de sa requête de
vérification à vrai. **Pas jouée en production.**

À la fusion de deux doublons, la fiche gardée garde son texte. Si elle n'en avait
pas, la passe suivante s'en occupe : `admin_merge_items` ne change pas.

---

## 4. Qui d'autre l'a choisi

« Dans 9 autres bentos », avec trois têtes, mène à Trouver, le titre déjà écrit.

- **Une lecture neuve, sans migration** : les bentos publiés qui contiennent
  l'item, comptes retirés de la recherche exclus. Les deux fonctions existantes ne
  convenaient pas : `search_bentos` cherche un texte et prend « Maison » dans « La
  Maison du Bonheur » ; `shared_items` ne rend que les douze plus choisis.
- **On ne compte pas** le bento qu'on regarde, les siens, ni ceux des comptes
  bloqués. À zéro, la ligne n'existe pas.
- **Essayée en production**, en lecture, sur les 12 items les plus choisis : 12
  comptes justes sur 12, 43 à 131 ms (531 ms à froid), 1 à 2 ko.
- **Elle ne part qu'à l'ouverture de la feuille**, jamais pour les six cases d'un
  bento qu'on regarde. Si elle échoue ou dépasse cinq secondes, la ligne ne
  s'affiche pas et la feuille suffit.
- Trouver cherche un texte, pas un item : sur 59 items, la liste y est exacte 54
  fois, et porte un bento de trop 5 fois. Accepté (D6).

---

## 5. La feuille

Le composant `Sheet` du design system, tel quel, sans bouton en bas. De haut en
bas :

1. La puce de la case, et « Le choix de @pseudo ».
2. Le titre en entier, puis le sous-titre en entier.
3. L'image entière, jamais recadrée, sur la couleur de la case ; son crédit en
   entier dessous.
4. **Les deux phrases.**
5. Le pourquoi, s'il y en a un.
6. « Dans 9 autres bentos », s'il y en a.

| Cas                 | Ce qui change                                                                       |
| ------------------- | ----------------------------------------------------------------------------------- |
| Pas encore de texte | Rien à sa place, et aucun « bientôt » : le nom, le sous-titre et l'image suffisent  |
| Sans sous-titre     | Rien à sa place                                                                     |
| Sans image          | La couleur de la case et l'initiale, comme dans la boîte, sur 120 points            |
| Lieu à soi          | Jamais de texte ; qui d'autre l'a choisi reste                                      |
| Son propre bento    | « Ton choix », « Ton pourquoi »                                                     |
| Bento d'édition     | La question remplace « Le choix de » : la case la coupe souvent                     |
| Texte dès 160 %     | L'image passe de 224 à 150 points ; le titre défile avec le reste                   |
| Petit iPhone        | L'image à 168 points, 120 à 200 %                                                   |
| Hors connexion      | Le texte est déjà là, chargé avec la page ; seule la ligne des autres bentos manque |

| Où            | Texte                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| Sur-titre     | « Le choix de @alice », « Ton choix », ou la question de l'édition                   |
| Pourquoi      | « Le pourquoi de @alice », « Ton pourquoi »                                          |
| Autres bentos | « Dans 1 autre bento », « Dans 9 autres bentos », « Dans plus de 100 autres bentos » |

**Au lecteur d'écran** : chaque case remplie devient un bouton, son libellé actuel
puis « Ouvre sa fiche » ; une case vide reste un texte. La feuille prend le focus
sur son titre et le rend à la case en se fermant. La ligne dit « Dans 9 autres
bentos avec Ado. Voir lesquels ». Dans Compose, une case dit toujours « Modifie
cette case du bento ».

---

## 6. Ce qui est codé

Sur la branche `claude/ux-53-cases-556756`.

| Fichier                                                         | Quoi                                                                                                                   |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile/supabase/migrations/20261215300000_item_about.sql` | La migration du §3.5                                                                                                   |
| `apps/mobile/scripts/check-item-about.mjs`                      | Ses contrôles, sur une pile locale seulement                                                                           |
| `packages/supabase-mobile/src/types.ts`                         | Les deux colonnes                                                                                                      |
| `apps/admin/scripts/catalog-about.mjs`                          | La passe : liste, contrôle, rangement                                                                                  |
| `apps/admin/src/lib/item-about.ts`                              | Les règles d'un texte, les lieux à soi, l'état d'une fiche. Testé                                                      |
| Back-office, `catalogue/[id]`                                   | Le champ « Présentation », son compteur, les règles du §3.3 dites sous le champ, et le rappel quand la passe a renoncé |
| Back-office, `catalogue`                                        | Le filtre : à écrire par l'équipe, à la prochaine passe, écrite, rien à en dire                                        |
| `apps/mobile/src/lib/item-sheet.ts`                             | Ce que dit la feuille, et la place de l'image. Testé                                                                   |
| `apps/mobile/src/lib/item-bentos.ts`                            | La lecture du §4 et son décompte. Testée                                                                               |
| `apps/mobile/src/lib/public-bento.ts`                           | `about`, l'identifiant et le type de l'item arrivent jusqu'aux cases                                                   |
| `apps/mobile/src/design/bento/ItemHero.tsx`                     | Neuf : l'image entière sur la couleur de sa case                                                                       |
| `apps/mobile/src/design/bento/BentoTile.tsx`, `social/Post.tsx` | Une case d'un bento publié se touche et s'annonce « Ouvre sa fiche »                                                   |
| `apps/mobile/src/components/bento/ItemSheet.tsx`                | Neuf : la feuille. Ses états sont dans le catalogue de développement, page « Calques »                                 |
| `apps/mobile/app/u/[pseudo].tsx`, `app/(tabs)/search.tsx`       | La page monte la feuille ; Trouver s'ouvre avec sa recherche déjà écrite                                               |

Le type se lit sur l'item, pas sur la case : la couleur des cases d'une édition ne
change donc ni sur la page ni sur l'image partagée.

---

## 7. La recette, en local

Base locale avec la migration, comptes inventés, app compilée en version de
publication, aucune donnée de production.

| Ce qui est essayé                                                                                      | Où                          | Résultat                                                      |
| ------------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------- |
| Les six cases, avec et sans texte, sans sous-titre                                                     | iPhone 17 Pro               | Comme les dessins                                             |
| Sans image, image qui ne se charge pas                                                                 | iPhone 17 Pro, Pixel 8      | L'initiale sur sa couleur                                     |
| Édition, question de 80 signes                                                                         | iPhone 17 Pro, iPhone SE    | Dite en entier                                                |
| Son propre bento, pourquoi visible, pourquoi masqué                                                    | iPhone 17 Pro               | « Ton choix », « Ton pourquoi », « Masqué par l'équipe »      |
| Texte à 200 %                                                                                          | iPhone 17 Pro, SE, Pixel 8  | Tout se lit, le titre défile                                  |
| « Dans N autres bentos », deux fois de suite, depuis une page et depuis Profil                         | iPhone 17 Pro               | Trouver s'ouvre rempli, la bonne liste                        |
| Réseau coupé puis rendu, feuille ouverte                                                               | iPhone 17 Pro               | Tout sauf les autres bentos, qui arrivent au retour du réseau |
| Sans compte, par un lien ; bouton retour                                                               | Pixel 8                     | Même feuille, Trouver s'ouvre                                 |
| Cases vides ; toucher un post de La table ; toucher une case dans Compose                              | iPhone 17 Pro               | Comme avant                                                   |
| Avant et après au pixel : La table, Compose, Profil, Trouver et cinq pages, deux séries de chaque      | iPhone 17 Pro               | Aucun écart dû au chantier                                    |
| Le fichier de l'image partagée, avant et après                                                         | iPhone 17 Pro               | Identique à l'octet près                                      |
| Libellés du lecteur d'écran, dans l'ordre                                                              | iPhone 17 Pro, SE, Pixel 8  | Justes                                                        |
| Back-office : filtre, écrire, effacer, trop long, « la passe n'a rien trouvé », largeur d'un téléphone | Navigateur, session simulée | Juste, en base aussi                                          |

Deux corrections faites en chemin : sans image, le cadre gardait la hauteur d'une
affiche ; et à 200 % sur un petit iPhone, un long titre ne laissait qu'un tiers de
l'écran au reste.

**Pas essayé** : VoiceOver et TalkBack allumés, sur un vrai téléphone (le retour
du focus sur la case en fermant, en particulier) ; la tablette.

**Avec la version web (chantier 51)**, fusionnée dans `main` entre-temps et
intégrée à la branche le 15 décembre. Deux petits conflits réglés : l'import de
`search.tsx`, et la boîte de `app/u/[pseudo].tsx`, qui reçoit `onSlotPress`.
L'app compilée pour le navigateur est essayée dans Chrome, Safari (WebKit) et
Firefox, en largeur de téléphone et d'ordinateur :

- une fenêtre au centre sur un ordinateur, la feuille du bas sur un téléphone ;
- Entrée ouvre la case, Échap ou la croix ferment, le focus revient à la case ;
- « Dans N autres bentos » trois fois de suite sur la même case, sans recharger.

Un défaut trouvé là et corrigé : la recherche passait par l'adresse, qui la
gardait dans un navigateur, et la même ligne touchée une deuxième fois ne
remplissait plus Trouver. Elle passe maintenant par `src/state/search-request.ts`,
dans l'app comme dans le navigateur. Les iPhone et les Android n'avaient pas ce
défaut.

Aucun conflit avec le 54 à la fusion à blanc du 15 décembre.

---

## 8. Mise en service, dans cet ordre

1. ✅ **La migration**, sur le projet mobile « My Bento Pop », jouée et contrôlée
   le 15 décembre, **avant la fusion**. Sans effet sur les versions déjà
   installées : aucune ne lit ces colonnes.
2. **La fusion dans `main`**, qui redéploie le back-office toute seule. Sa page
   Catalogue lit les deux colonnes : sans la migration, elle ne s'ouvrirait plus.
3. **La première passe**, sur les 347 fiches déjà posées.
4. **L'app**, avec la 2.5. Elle ne doit pas partir avant la migration : la lecture
   d'un bento échouerait sur une colonne absente.
5. **La passe de la semaine**, à jour fixe.

---

## 9. Décisions

### Tranchées par Clément, le 15 décembre 2026

| #       | Décision                                                                            | Ce qu'il a dit                                                                                          |
| ------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **D1**  | La mise en page « l'affiche » : le nom d'abord, l'image entière et en grand dessous | Choisie parmi trois. « La fiche » laissait un vide sans pourquoi, « la case agrandie » coupait le titre |
| **D2**  | Aucune invitation à toucher                                                         | « Rien »                                                                                                |
| **D3**  | Pas de bouton de recherche                                                          | « Pas de bouton pour rechercher »                                                                       |
| **D4**  | Un texte à nous sur chaque fiche, écrit par une passe une ou deux fois par semaine  | « C'est même la base en fait »                                                                          |
| **D20** | Le crédit photo quitte les cases et se lit dans la fiche                            | « Pour gagner de la place sur les cases, maintenant qu'on a la fiche détails »                          |

### À relire

| #       | Décision                                                                                               | Pourquoi                                                                                                                             |
| ------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **D5**  | Les cases se touchent sur la page d'un bento et dans Profil ; La table et Compose ne changent pas      | Dans La table, toucher un post ouvre déjà ce bento. Dans Compose, toucher une case la change                                         |
| **D6**  | « Dans N autres bentos » mène à Trouver, le titre déjà écrit                                           | L'écran existe, avec ses filtres et ses comptes bloqués. Une liste à part ferait un écran de plus pour 5 bentos de trop sur 59 items |
| **D7**  | Un texte sûr est visible tout de suite ; un nom douteux n'a pas de texte et revient à l'équipe         | Tout relire ferait une vingtaine de validations par semaine, et 347 pour commencer. Le back-office corrige à tout moment             |
| **D8**  | Une passe par semaine                                                                                  | 17 fiches en moyenne, 36 au plus : une suffit. Deux si le rythme monte                                                               |
| **D9**  | Les fiches déjà posées d'abord, le reste du catalogue ensuite                                          | Ce sont les seules qu'on peut toucher                                                                                                |
| **D10** | Deux sources concordantes, sinon rien                                                                  | Un texte faux sur une vraie personne coûte plus qu'un texte absent                                                                   |
| **D11** | Pour une personne, son travail public seulement : ni âge, ni vrai nom, ni vie privée                   | Beaucoup de créateurs cachent leur nom                                                                                               |
| **D12** | Rien ne dit qu'un texte manque                                                                         | Le nom, le sous-titre et l'image répondent déjà                                                                                      |
| **D13** | Le texte se charge avec la page du bento                                                               | Environ 1,5 ko de plus par bento, au pire ; la feuille s'ouvre complète, même hors connexion                                         |
| **D14** | Pas d'année                                                                                            | §2 : déjà dans le sous-titre, ou fausse                                                                                              |
| **D15** | Le sous-titre d'une personne prend une majuscule dans la feuille                                       | Il y commence une ligne ; la base garde ses minuscules                                                                               |
| **D16** | L'image entière, jamais recadrée, et son crédit en entier                                              | La case coupe les deux                                                                                                               |
| **D17** | « Ajouter à mon bento » plus tard                                                                      | Il faut dire dans quelle case et ce qu'il remplace : un chantier à lui seul                                                          |
| **D18** | La version web (51) reçoit la même feuille avec le reste de l'app ; la page publique du site plus tard | La première partage le code. La seconde est un autre programme                                                                       |
| **D19** | Sur son propre bento, la feuille s'ouvre aussi, avec « Ton choix »                                     | Voir qui d'autre a choisi la même chose vaut surtout pour les siens                                                                  |

### Le crédit photo (D20)

Les cases ne l'écrivent plus, ni dans un bento publié, ni dans La table, ni dans
Compose. La place revient au titre et au sous-titre : sur une petite case, « How To
Train Your Dragon » tient sur trois lignes au lieu de deux, et une question sur deux
lignes n'efface plus le sous-titre. Cela remplace la fin de D7 du chantier 32, « le
crédit reste ».

**À relire : l'image partagée garde le sien.** Elle part sur Instagram ou ailleurs
sans la fiche, et les photos de Wikimedia demandent que leur auteur soit nommé. La
page publique du site n'a jamais eu de crédit sur ses cases : il est sous la boîte,
et n'a pas bougé.

---

## 10. Ce que l'équipe seule peut écrire

Neuf fiches où le web ne dit rien de sûr. Sept sont déjà posées dans un bento :
Interstate Intercourse, Dr. Kyle, brittany depalma (deux majuscules au nom),
Laos, J., Keremasan et « [unknown] », l'artiste vide de MusicBrainz, à remplacer
ou à retirer. Deux sont au catalogue seulement : Thodalf et dawns7. Un mot
chacune suffit, même sans attendre le chantier : un sous-titre se voit dès
aujourd'hui dans l'app.

À relire aussi : « Star Treck » (une faute), et un sous-titre de personne qui
décrit un métier pour adultes, signalé à Clément hors du dépôt.

---

## 11. Ce qui change à la roadmap

À reporter dans le chantier 53 de `MON-BENTO-POP-UX-ROADMAP.md` :

- **Proposition** : le texte de la fiche est la base de la feuille ; retirer la
  recherche web et l'année ; « Dans 12 bentos » devient « Dans 11 autres bentos ».
- **Constat** : 148 cases Artiste et Créateur sur 156 ont un sous-titre, mais la
  case le coupe.
- **À trancher** : remplacer la liste par D1 à D4, avec un lien vers ce fichier.
- **Ce que ça demande** : une migration, un champ et un filtre au back-office, une
  passe par semaine.
- **Le crédit photo** : dans la fiche, plus sur les cases, sauf l'image partagée (D20).
- **Statut** : codé et recetté en local le 15 décembre, migration jouée le même
  jour ; restent la fusion, la première passe et l'app avec la 2.5.
