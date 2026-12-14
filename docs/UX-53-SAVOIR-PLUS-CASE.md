# Chantier 53 · En savoir plus sur une case

> Préparé dans la nuit du 14 au 15 décembre 2026, à partir de `main`
> (`c6ff837`, la PR #196 fusionnée), de lectures sur la production de « My Bento
> Pop », en lecture seule, et d'un essai de recherches web sur de vrais items.
>
> **Rien n'est arbitré : chaque décision du §10 est prise à l'option
> recommandée et marquée « à relire ».** Les écrans ne sont pas codés, ils
> attendent l'avis de Clément sur les dessins.
>
> En résumé : toucher une case ouvre une feuille avec l'image en grand, le nom
> et le sous-titre en entier, le pourquoi s'il y en a un, qui d'autre l'a choisi,
> et un bouton « Chercher sur le web ». Aucune migration, aucun module natif,
> aucun service appelé par l'app, zéro coût.
>
> Dessins à regarder au téléphone, page privée :
> [Fiche d'une case](https://claude.ai/artifact/TQFQr6KELHZxU9HS6pnrko).
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 53 ; [le chantier
> 7](./UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md) pour la page d'un bento ; [le
> chantier 12](./UX-12-POURQUOI-PAR-CASE.md) pour les pourquoi ; [le chantier
> 6](./UX-06-TROUVER.md) pour Trouver.

---

## 1. Le besoin

Un retour reçu sur le Discord, le 14 décembre 2026 : devant un nom d'artiste
inconnu dans le bento de quelqu'un, on voudrait pouvoir toucher la case pour
savoir qui c'est.

**Fait quand** : sur la page d'un bento, toucher n'importe quelle case dit ce
que c'est et donne un moyen d'en savoir plus en un geste, y compris pour un item
sans sous-titre ni source ; au lecteur d'écran, chaque case se lit et s'ouvre ;
Compose garde son geste.

---

## 2. Le constat, mesuré

Au 14 décembre 2026 : 1 467 items validés, 88 bentos publiés par 78 comptes, 508
cases remplies, qui posent 353 items différents.

### 2.1 La réponse est souvent déjà là, mais la case la coupe

- **Sur 156 cases Artiste et Créateur, 148 ont un sous-titre** écrit par
  l'équipe : « chanteuse japonaise », « vidéaste français ». C'est la réponse à
  « qui est-ce ? ».
- **La case n'a pas la place de le montrer.** Sur un iPhone 17 Pro, il est coupé
  dans environ 70 cases Créateur sur 74 et 21 cases Artiste sur 74 (largeur
  estimée, pas mesurée case par case). Dès que le texte du système grandit à
  130 %, il disparaît presque partout.
- **La feuille répond donc seule dans 95 % des cas**, sans quitter l'app. La
  recherche web sert à aller plus loin, et aux 5 % restants.

### 2.2 Ce qui manque

| Dans les bentos publiés                                 | Combien                                  |
| ------------------------------------------------------- | ---------------------------------------- |
| Items posés sans sous-titre                             | 22 sur 353, dont 8 personnes et 11 lieux |
| Items posés sans image                                  | 7                                        |
| Cases avec un pourquoi                                  | 14 sur 508                               |
| Cases dont l'item est partagé par au moins deux comptes | 212 sur 508, 42 %                        |

Les 263 items sans sous-titre du catalogue entier inquiètent moins qu'il n'y
paraît : 226 sont des plats et des activités que personne n'a encore posés.

### 2.3 L'année ne sert à rien

La roadmap proposait de montrer l'année. Elle n'apporte rien : pour un film ou
une série, **le sous-titre est déjà l'année**, 408 fois sur 408 ; pour une
personne, c'est une année de naissance ; pour une chanson, celle d'une réédition,
souvent fausse. La feuille ne la montre pas (D9).

### 2.4 Un lieu sur trois est « chez moi »

« Chez moi », « Maison », « Ma chambre », « Mon lit » : 25 cases. Rien à en
apprendre sur le web, la recherche rend un restaurant ou le dictionnaire.

---

## 3. L'essai de recherche

Le cœur du sujet : un artiste inconnu doit se comprendre en un geste. Quels mots
envoyer au moteur, et à quel moteur ?

### 3.1 Ce qui a été essayé

47 items réels, choisis parmi ceux posés dans un bento et parmi les titres les
plus trompeurs, cherchés sous quatre à cinq formes : le titre seul, le titre et le
sous-titre, le titre et le type, les trois, et avec des guillemets. On regarde si
**le premier résultat est le bon**. D'abord sur DuckDuckGo, puis à la main sur
Google pour quinze d'entre eux, dont les plus durs. Un seul plat essayé et aucune
activité : presque aucun n'est posé.

### 3.2 Ce que ça donne

Sur 23 personnes et chansons qui ont un sous-titre, DuckDuckGo, région France :

| Ce qu'on cherche                        | Premier résultat juste | Où ça casse                                                                                              |
| --------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------- |
| Le titre seul                           | 10 sur 23              | « Savant » rend le dictionnaire, « Ado » une radio, « Mercredi » la série. Aucune des 8 chansons ne sort |
| Le titre et « personne » ou « chanson » | 10 sur 23              | « Ado personne » rend l'adolescence, « Mercredi chanson » un remix de Lady Gaga                          |
| **Le titre et le sous-titre**           | **20 sur 23**          | « Sora » rend un générateur de vidéos, « Inari » une agence, « G G. G » est mal orthographié             |
| Les trois                               | 20 sur 23              | Les mêmes                                                                                                |

**Les autres types** : 3 films, 3 séries, 2 jeux, 2 livres, un plat et 7 lieux.

- Le titre seul y casse aussi : « H » rend un magasin de vêtements, « Journey » le
  groupe, « Gran Turismo » le jeu au lieu du film, « Ça » une règle
  d'orthographe.
- **Le mot du type rattrape « Doom »** : « Doom id Software » rendait le studio,
  « Doom id Software jeu vidéo » rend le jeu.
- Avec les trois, tout tombe juste, sauf « Chez moi », qui n'a rien à donner, et
  « Saint-Rémy, France », qui existe en plusieurs communes : au sous-titre de dire
  laquelle.

**Sans sous-titre**, « Théa », « brittany depalma », « Dr. Kyle » et « Interstate
Intercourse » sortent bien. « Laos », un créateur, rend le pays, et « J. » la
lettre : aucune formule ne les rattrape, seul un sous-titre le peut (§11).

### 3.3 La formule retenue

**Titre, sous-titre, mot du type** : « Ado chanteuse japonaise », « Avant Matild
chanson », « Fury 2014 film ».

- Le mot du type s'ajoute pour un film, une série, une chanson, un jeu, un livre,
  un plat, une activité. **Pas pour une personne ni pour un lieu** : leur
  sous-titre le dit mieux.
- Sans sous-titre, une personne prend le mot de sa case : « Théa artiste »,
  « Laos créateur de contenu ».
- **Pas de guillemets.** Sur Google, ils ne changeaient le premier résultat
  d'aucun des cas durs, et un titre mal tapé ne rendait plus rien de juste.

Appliquée aux 508 cases publiées : 456 recherches avec sous-titre, 26 sans, 26
cases sans recherche (les lieux à soi, et un item vide).

### 3.4 Le moteur

|                                                        | Google                                                                      | DuckDuckGo                                               |
| ------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------- |
| Les 15 titres essayés sur les deux, dont les plus durs | 14 justes, rate « G G. G »                                                  | 12 justes, rate aussi « Sora » et « Inari »              |
| Répondre à « qui c'est ? »                             | Souvent un résumé en français dès le premier écran                          | Une liste de liens, des publicités d'abord pour « Sora » |
| Avant la réponse                                       | Peut demander d'accepter ou de refuser ses cookies, une fois par navigateur | Rien                                                     |
| Vie privée                                             | Google sait ce qu'on cherche                                                | Meilleure                                                |
| Coût                                                   | Zéro, c'est un lien                                                         | Zéro, c'est un lien                                      |

**Google** (D3). Le résumé est automatique et peut se tromper : il n'est pas dans
l'app, la personne est sur Google.

Écartés : laisser l'app deviner le moteur du téléphone (iOS n'offre qu'une adresse
non documentée, qui n'ouvre que Safari) et un navigateur dans l'app (la personne y
perd ses réglages, son compte et son bloqueur de publicités).

### 3.5 Ce qu'il faut tenir

- **Le filtre pour adultes est demandé** dans l'adresse (`safe=active`). Le
  catalogue porte des titres comme « Hooker », et un sous-titre qui mène sinon à
  des sites pour adultes. Vérifié sur trois titres, les résultats restent justes.
- **L'adresse ne porte que les mots cherchés** : ni compte, ni identifiant, ni
  provenance. Rien à changer à la politique de confidentialité : l'app n'envoie
  rien, la personne ouvre un site.

---

## 4. Les sources de contexte, comparées

| Source                                   | Couverture                                                      | Français                                                                     | Licence, mention                                                   | Avis                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| **Le sous-titre de l'équipe**            | 331 des 353 items posés                                         | Oui, écrit par nous                                                          | Aucune                                                             | **Oui, en grand.** C'est déjà la meilleure source                                                      |
| **Lien de recherche web**                | Tout, sauf les lieux à soi                                      | Oui (`hl=fr`)                                                                | Aucune, c'est un lien                                              | **Oui, pour tous**                                                                                     |
| **Lien Wikipédia**                       | Sur 110 personnes posées : 73 pages, 10 homonymies, 27 absentes | Oui                                                                          | Aucune pour un lien ; CC BY-SA et mention si on recopiait le texte | Non comme seul lien : les absents sont justement les inconnus. La recherche le propose quand il existe |
| **Descriptions déjà en base**            | 73 items, 49 posés                                              | 51 synopsis de TMDb ; 22 phrases de Wikidata, dont 17 répètent le sous-titre | Mention TMDb obligatoire ; Wikidata libre                          | Non : 5 % du catalogue, surtout des films que tout le monde connaît                                    |
| **Précisions MusicBrainz**               | 17 items                                                        | Non, en anglais                                                              | Libre                                                              | Non                                                                                                    |
| **Page de la source**                    | 146 items                                                       | Rarement                                                                     | Aucune pour un lien                                                | Non : une fiche technique de MusicBrainz n'explique personne                                           |
| **Un texte de l'équipe, au back-office** | Ce qu'on écrirait                                               | Oui                                                                          | Aucune                                                             | Pas maintenant (D4) : compléter 8 sous-titres rend le même service, sans code                          |

Le catalogue reste interne : l'app n'appelle aucun service extérieur, elle ouvre
un lien que la personne a demandé.

---

## 5. Qui d'autre l'a choisi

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
  fois, et porte un bento de trop 5 fois. Accepté (D7).

---

## 6. La feuille

Le composant `Sheet` du design system, tel quel. De haut en bas, dans la mise en
page recommandée, « l'affiche » :

1. La puce de la case, et « Le choix de @pseudo ».
2. Le titre en entier, puis le sous-titre en entier.
3. L'image entière, jamais recadrée, sur la couleur de la case ; son crédit en
   entier dessous.
4. Le pourquoi, s'il y en a un.
5. « Dans 9 autres bentos », s'il y en a.
6. Le bouton « Chercher sur le web », seul bouton jaune, fixe en bas.

| Cas                      | Ce qui change                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------- |
| Sans sous-titre          | Rien à sa place. Le bouton cherche avec le mot de la case                               |
| Sans image               | La couleur de la case et l'initiale, comme dans la boîte                                |
| Lieu à soi, ou item vide | Pas de bouton                                                                           |
| Son propre bento         | « Ton choix », « Ton pourquoi »                                                         |
| Bento d'édition          | La question remplace « Le choix de » : la case la coupe souvent                         |
| Texte à 200 %            | L'image passe de 224 à 150 points, le contenu défile, le bouton reste                   |
| Petit iPhone             | L'image à 168 points, 120 à 200 % : tout tient sans défiler à 100 %                     |
| Hors connexion           | La feuille s'ouvre avec ce que la page a déjà ; seule la ligne des autres bentos manque |

### 6.1 Les textes

| Où            | Texte                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| Sur-titre     | « Le choix de @alice », « Ton choix », ou la question de l'édition                   |
| Pourquoi      | « Le pourquoi de @alice », « Ton pourquoi »                                          |
| Autres bentos | « Dans 1 autre bento », « Dans 9 autres bentos », « Dans plus de 100 autres bentos » |
| Bouton        | « Chercher sur le web »                                                              |
| Invitation    | « Touche une case pour en savoir plus. »                                             |

### 6.2 Faire comprendre qu'une case se touche

Rien ne dit aujourd'hui qu'une case se touche. **Une ligne sous la boîte**, qui
disparaît pour de bon dès la première feuille ouverte (D5). Elle est retenue sur
le téléphone seulement, sans compte ni base. Une bulle se verrait mieux, mais
couvre la boîte, et la 2.5 en a déjà une sous la cloche.

---

## 7. Au lecteur d'écran

- Chaque case remplie devient un bouton : son libellé actuel, puis « Ouvre sa
  fiche ». Une case vide reste un texte, elle ne s'ouvre pas.
- La feuille prend le focus sur son titre, et le rend à la case en se fermant.
- Le bouton dit « Chercher Ado sur le web », puis « Ouvre ton navigateur ».
- La ligne dit « Dans 9 autres bentos avec Ado. Voir lesquels ».
- **À corriger en chemin** : `BentoTile` annonce « Modifie cette case du bento »
  en dur dès qu'une case se touche. C'est vrai dans Compose, faux ici.

---

## 8. Ce qui est déjà codé

Sur la branche `claude/ux-53-cases-556756`, sans écran, rien d'importé par l'app :

- `src/lib/item-sheet.ts` : la recherche, les textes de la feuille, les lieux à
  soi. 21 tests.
- `src/lib/item-bentos.ts` : la lecture du §5 et son décompte. 8 tests contre un
  faux serveur.

Le moteur tient dans une constante : changer d'avis sur D3 change une ligne.

---

## 9. Ce qui reste à coder

### 9.1 Les fichiers touchés

| Fichier                                       | Ce qui change                                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/bento/ItemSheet.tsx`          | Neuf : la feuille                                                                                                                                             |
| `src/design/bento/BentoTile.tsx`, `Bento.tsx` | L'annonce de la case touchée devient un paramètre                                                                                                             |
| `src/design/social/Post.tsx`                  | `PostPlate` transmet le toucher                                                                                                                               |
| `src/lib/public-bento.ts`                     | L'identifiant de l'item, déjà lu, arrive jusqu'aux cases ; le type des cases d'édition s'ajoute à la lecture (`item_types ( key )`, comme dans `editions.ts`) |
| `app/u/[pseudo].tsx`                          | Monte la feuille et l'invitation ; l'onglet Profil en profite, il prend la même page                                                                          |
| `app/(tabs)/search.tsx`                       | Un paramètre de route pré-remplit la recherche                                                                                                                |

**Avec les chantiers voisins.** Le 54 ajoute sa route dans `app/_layout.tsx` et ne
touche pas à `app/u/[pseudo].tsx` : pas de conflit. Le 51 met la même page en
forme pour l'ordinateur : partir de `main` une fois sa branche fusionnée, ou
fusionner le 53 d'abord, mais pas les deux en même temps sur ce fichier.

### 9.2 Les lots

1. **La feuille** : le composant, ses états dans la page de catalogue de
   développement, le paramètre de `BentoTile`.
2. **La page** : les cases se touchent, l'invitation, la ligne vers Trouver.
3. **La recette** : iPhone 17 Pro, iPhone SE, Pixel 8, à 100 et 200 %, VoiceOver
   et TalkBack, un bento d'édition, son propre bento, hors connexion. Et la preuve
   au pixel que La table, Compose et l'image partagée n'ont pas bougé.

### 9.3 Mise en service

Rien à jouer en base, rien au back-office, rien de natif. Elle part avec la 2.5 ;
techniquement, elle pourrait aussi partir à distance avant, si Clément le voulait.

---

## 10. Décisions

Toutes **à relire**. Les quatre premières sont posées à Clément.

| #       | Décision                                                                                                           | Pourquoi                                                                                                                                                                                                             |
| ------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | La mise en page « l'affiche » : le nom d'abord, l'image entière et en grand dessous. _À relire_                    | La question est « qui c'est ? » : le nom et le sous-titre passent en premier. « La fiche », plus basse, laisse un vide quand il n'y a pas de pourquoi, soit 494 cases sur 508. « La case agrandie » recoupe le titre |
| **D2**  | Une ligne sous la boîte pour l'invitation. _À relire_                                                              | Elle ne cache rien et s'efface seule. Une bulle couvre la boîte ; sans rien, peu de gens devineraient                                                                                                                |
| **D3**  | Google, dans le navigateur du téléphone. _À relire_                                                                | 14 titres justes sur 15, contre 12, et souvent un résumé en français dès le premier écran. DuckDuckGo protège mieux la vie privée, mais rate des créateurs français                                                  |
| **D4**  | Pas de texte de l'équipe en plus, pas maintenant. _À relire_                                                       | 95 % des cases Artiste et Créateur ont déjà leur sous-titre. Huit à compléter (§11) valent mieux qu'un champ de plus à remplir pour 1 467 items                                                                      |
| **D5**  | L'invitation s'efface pour de bon après la première feuille ouverte, sur ce téléphone. _À relire_                  | Un geste appris n'a plus besoin de consigne                                                                                                                                                                          |
| **D6**  | Les cases se touchent sur la page d'un bento et dans Profil ; La table et Compose ne changent pas. _À relire_      | Dans La table, toucher un post ouvre déjà ce bento, à un geste de la case. Dans Compose, toucher une case la change                                                                                                  |
| **D7**  | « Dans N autres bentos » mène à Trouver, le titre déjà écrit. _À relire_                                           | L'écran existe, avec ses filtres et ses comptes bloqués. Une liste à part ferait un écran de plus pour 5 bentos de trop sur 59 items                                                                                 |
| **D8**  | La recherche web pour tous les items, jamais la page de la source. _À relire_                                      | Un seul geste, le même partout. Les sources ne couvrent que 10 % du catalogue                                                                                                                                        |
| **D9**  | Pas d'année. _À relire_                                                                                            | §2.3 : déjà dans le sous-titre, ou fausse                                                                                                                                                                            |
| **D10** | Pas de recherche pour un lieu à soi. _À relire_                                                                    | « Chez moi » rend un restaurant                                                                                                                                                                                      |
| **D11** | Le filtre pour adultes toujours demandé. _À relire_                                                                | L'app a un public jeune                                                                                                                                                                                              |
| **D12** | Le sous-titre d'une personne prend une majuscule dans la feuille. _À relire_                                       | Il y commence une ligne ; la base garde ses minuscules                                                                                                                                                               |
| **D13** | L'image entière, jamais recadrée, et son crédit en entier. _À relire_                                              | La case coupe les deux ; la feuille est l'endroit où les rendre justes                                                                                                                                               |
| **D14** | « Ajouter à mon bento » plus tard. _À relire_                                                                      | Il faut dire dans quelle case et ce qu'il remplace : un chantier à lui seul                                                                                                                                          |
| **D15** | La version web (51) reçoit la même feuille avec le reste de l'app ; la page publique du site plus tard. _À relire_ | La première partage le code. La seconde est un autre programme, et on y arrive d'un lien, sans avoir l'app                                                                                                           |
| **D16** | Sur son propre bento, la feuille s'ouvre aussi, avec « Ton choix ». _À relire_                                     | Voir qui d'autre a choisi la même chose vaut surtout pour les siens                                                                                                                                                  |

---

## 11. Ce qui peut se faire sans attendre

Au back-office, huit personnes posées dans un bento n'ont pas de sous-titre :
Théa, Interstate Intercourse, Dr. Kyle, brittany depalma, Laos, Keremasan, J. et
« [unknown] ». Un mot chacune, et leur case parle dès aujourd'hui, dans l'app
actuelle. Trois sont des cas à part :

- « brittany depalma » : deux majuscules au nom ;
- « J. » : introuvable sans en savoir plus ;
- « [unknown] » : l'artiste vide de MusicBrainz, à remplacer ou à retirer.

À relire aussi : « Star Treck » (une faute), et un sous-titre de personne qui
décrit un métier pour adultes, signalé à Clément hors du dépôt.

---

## 12. Ce qui change à la roadmap

À reporter dans le chantier 53 de `MON-BENTO-POP-UX-ROADMAP.md`, une fois les
choix faits :

- **Proposition** : retirer l'année ; « Dans 12 bentos » devient « Dans 11 autres
  bentos » ; dire que le bouton n'existe pas pour un lieu à soi.
- **Constat** : 226 des 263 items sans sous-titre ne sont posés nulle part ; sur
  les cases Artiste et Créateur, 148 sur 156 en ont un, mais la case le coupe.
- **À trancher** : remplacer la liste par les décisions de Clément, avec un lien
  vers ce fichier.
- **Statut** : préparé, dessiné, pas codé.
