# Mon Bento Pop 3.0 · Roadmap des quiz et de la série

> Écrite le 15 décembre 2026, pendant la deuxième session de la v3, et arbitrée le 16. Rien n'est en production. Les chiffres viennent de la production en lecture seule (projet « My Bento Pop »,
> des totaux, jamais une liste de personnes) et de la base de quiz fournie par
> Clément.
>
> **Arbitré par Clément** : D1 à D16 le 15 décembre 2026, D32 à D44 le 16. D17 à D31,
> prises à l'option recommandée, sont validées le même jour.
>
> **Maquettes** : une page privée où le quiz du jour se joue, [Quiz et série, les
> maquettes](https://claude.ai/artifact/CgNGyfPij9o2vuMDSRySaP). Premier chantier
> spécifié et écrit : [le 57](./UX-57-RESERVE-DE-QUESTIONS.md). Deuxième, écrit et
> recetté le 17 décembre : [le 58](./UX-58-LES-QUIZ.md). Clément a décidé le 17 de
> faire partir les quiz avec la 2.5 (58, §11.1), puis d'y embarquer aussi la série.
> Troisième, spécifié, codé et essayé en local le 17 : [le 59](./UX-59-LA-SERIE.md).
>
> Suite du [chantier 56](./UX-56-MESURER-LE-RETOUR.md), qui donne l'« avant », et
> sœur de la [roadmap de la collection](./ROADMAP-2-5-COLLECTION.md), dont elle
> reprend la forme.

---

## 1. Le principe en une phrase

Chaque jour, une bonne raison d'ouvrir l'app et de quoi y rester : **des quiz de
pop culture**, courts, qu'on enchaîne autant qu'on veut, et **une série** qui
compte les jours où l'on est venu jouer.

Le modèle est Duolingo. La matière est la pop culture, et le sujet est le goût de
chacun : l'app sait ce que tu as mis dans ton bento, elle peut t'interroger
dessus. Aucune autre app de quiz ne peut le faire.

## 2. Pourquoi maintenant

| Ce qu'on sait                                 | Chiffre                                         |
| --------------------------------------------- | ----------------------------------------------- |
| Membres revenus au moins une fois             | 47 sur 102, dont 41 dans les six premiers jours |
| Membres venus trois jours de suite au moins   | 16 sur 102                                      |
| Record de jours d'affilée                     | 11                                              |
| Comptes gardés avec une adresse               | 19 sur 107                                      |
| Membres joignables par notification           | 15                                              |
| Visites sans aucun geste, depuis le 5 octobre | 65 sur 147                                      |

Trois conséquences :

- **la série doit faire plaisir dès le deuxième jour**, pas au trentième ;
- **elle se voit à l'ouverture de l'app**, sur Compose (D33) ; un rappel ne touche que
  15 personnes ;
- **il faut quelque chose à faire** : près d'une visite sur deux repart sans rien.

## 3. Ce que voit un membre

1. **Chaque jour**, le quiz du jour : huit questions, deux minutes, les mêmes pour
   tout le monde. Le finir fait tenir la série.
2. **Quand il en veut plus**, des thèmes à étapes, du plus facile au plus
   difficile, sans limite et sans vies.
3. **Rien que pour lui**, le quiz des œuvres de son bento : « Tu as mis Breaking
   Bad. Prouve-le. »
4. **Le lundi**, l'édition de la semaine compte aussi comme l'activité du jour.
5. **Après un podcast ou un article**, son petit quiz, qui compte aussi.
6. **Au fil des jours**, une capsule tous les sept jours, des jokers pour les
   absences, des succès. Plus tard, de quoi habiller son Popy.

## 4. D'où viennent les questions

### 4.1 La base d'Anjou Pop Corner

Fournie par Clément le 15 décembre 2026. 2 769 questions, classées par script ; les
tables de comptes, de joueurs et de classements n'ont pas été lues.

| Sorte                                      | Nombre | Sort                                                    |
| ------------------------------------------ | ------ | ------------------------------------------------------- |
| QCM à quatre propositions, une seule bonne | 861    | à vérifier                                              |
| Une seule réponse, sans choix              | 766    | écrire les trois autres                                 |
| Deux ou trois propositions, ou bancales    | 111    | compléter                                               |
| Vrai ou faux                               | 18     | réécrire en QCM                                         |
| « Donne-moi dix personnages de… »          | 100    | écarter : ça se dit à voix haute                        |
| Logos de marques, en image                 | 493    | écarter (§8)                                            |
| Drapeaux, en image                         | 58     | plus tard : libres, mais ce n'est pas de la pop culture |
| Silhouettes et autres images               | 22     | écarter (§8)                                            |
| Extraits de musiques et de films           | 340    | écarter (§8)                                            |

Rangées par sujet, parmi les questions en texte :

| Sujet                                       | Prêtes  | À compléter | Ensemble  |
| ------------------------------------------- | ------- | ----------- | --------- |
| Jeux vidéo                                  | 171     | 108         | 279       |
| Devine le film : emojis et résumés absurdes | 0       | 169         | 169       |
| Manga et animé                              | 131     | 21          | 152       |
| Qui a dit ?                                 | 0       | 101         | 101       |
| Années 80 et 90                             | 83      | 16          | 99        |
| Séries et télé                              | 23      | 43          | 66        |
| Livres, BD et arts                          | 51      | 6           | 57        |
| Horreur                                     | 51      | 0           | 51        |
| Cosplay                                     | 50      | 1           | 51        |
| Voix françaises                             | 50      | 0           | 50        |
| Cinéma                                      | 6       | 12          | 18        |
| Streameurs                                  | 6       | 12          | 18        |
| Musique                                     | 0       | 3           | 3         |
| **Pop culture**                             | **622** | **492**     | **1 114** |
| Expressions françaises                      | 0       | 318         | 318       |
| Culture générale                            | 23      | 44          | 67        |
| Dark romance et alcool                      | 99      | 10          | 109       |
| Toulouse, Angers, airsoft, partenaire       | 117     | 31          | 148       |

**Une question sur dix est à reprendre.** Sur 130 QCM relus de tête, sept réponses
sont fausses et une dizaine bancales : le « hérisson bleu de Nintendo », un jeu au
gaz vespène qui serait « Dragon Quest 3 », une Palme d'or 1981 donnée au
« Tambour ». Le thème Toulouse concentre les erreurs. Plus de la
moitié des questions de pop culture (622 sur 1 114) n'ont donc besoin que d'une
vérification ; pour les autres, il faut aussi écrire les mauvaises réponses.
Quatorze y sont deux fois : il en reste 1 100 à reprendre.

### 4.2 Ce qui manque

- **La musique.** Trois questions y sont rangées, une trentaine se cache dans
  « Années 80 et 90 ». Le catalogue comble le reste : 283 chansons validées ont leur artiste,
  et 82 ont un texte vérifié.
- **Le cinéma et les séries**, qui sont pourtant ce que les membres mettent dans
  leur bento.
- **Les œuvres des bentos.** « Le Seigneur des anneaux » est dans le bento de dix
  membres, Breaking Bad et Game of Thrones dans celui de six. La base n'a que cinq
  questions sur le premier, deux sur Breaking Bad, une sur Arcane, aucune sur Doctor
  Who.

### 4.3 Écrire d'abord ce qui est dans les bentos

| Œuvres écrites, les plus mises d'abord | Questions à dix par œuvre | Membres qui ont au moins un quiz à eux |
| -------------------------------------- | ------------------------- | -------------------------------------- |
| 10                                     | 100                       | 38 sur 107                             |
| 20                                     | 200                       | 52 sur 107                             |
| 40                                     | 400                       | 64 sur 107                             |

**Vingt œuvres suffisent pour que la moitié des membres aient leur quiz.** La base
d'Anjou Pop Corner en couvre déjà une dizaine d'autres : Pokémon (23 questions),
One Piece (22), Naruto (21), Dragon Ball (19), Death Note (13), Minecraft (13),
L'Attaque des Titans, Zelda, Undertale, Harry Potter.

### 4.4 Ranger une question

Une question peut être dans plusieurs quiz (D9). Elle porte donc des **étiquettes**
et non une catégorie :

| Étiquette                 | Exemple                                 | Ce qu'elle permet                      |
| ------------------------- | --------------------------------------- | -------------------------------------- |
| Rayon, un au moins        | Séries et télé                          | les thèmes                             |
| Œuvres, autant qu'il faut | Breaking Bad, la fiche du catalogue     | le quiz d'une œuvre, celui d'un bento  |
| Angle, facultatif         | Emojis, Qui a dit ?, Années 90, Horreur | des thèmes en plus, sans rien réécrire |
| Difficulté                | 1, 2 ou 3                               | l'ordre des étapes                     |

« Dans quelle ville vit Walter White ? » est à la fois dans Séries et télé et dans
le quiz Breaking Bad. Un **thème** n'est qu'un choix d'étiquettes : en ouvrir un
ne demande aucune question nouvelle.

## 5. La série

### 5.1 Les règles

| Règle                 | Détail                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Ce qui compte         | Finir un quiz, quel qu'il soit et quel que soit le score, ou publier le bento de l'édition en cours                |
| Le jour               | De minuit à minuit, heure de Paris                                                                                 |
| Passer minuit         | Un quiz commencé avant minuit et fini avant 0 h 30 compte pour la veille, si la veille en a besoin                 |
| Le joker              | Un offert au 3e jour, une seule fois, puis un à chaque quinzaine de série (15, 30, 45…) ; trois en réserve au plus |
| Un jour raté          | Un joker se dépense tout seul. La série ne monte pas ce jour-là, elle ne tombe pas non plus                        |
| Plusieurs jours ratés | Un joker par jour, tant qu'il en reste                                                                             |
| Plus de joker         | La série repart de zéro. Le record reste, les capsules et les succès aussi                                         |
| Au 3e jour            | Le compte doit être gardé pour que le 4e compte. Le joker et la première capsule attendent derrière                |
| Qui                   | Tous les membres. Ni les profils d'invités, ni les ouvertures sans pseudo                                          |

### 5.2 Ce qu'elle rapporte

| Jour                | Récompense                                                |
| ------------------- | --------------------------------------------------------- |
| 3                   | une capsule et le premier joker, une fois le compte gardé |
| 7, puis 14, 21, 28… | une capsule                                               |
| 15, 30, 45…         | un joker                                                  |
| 7, 30, 100          | un succès, qui donne sa capsule comme tous les autres     |

Au 7e jour, le succès apporte déjà sa capsule : on n'en ajoute pas une seconde.

**L'effet sur la collection.** Un membre fidèle reçoit aujourd'hui quatre à six
capsules par mois. La série en ajoute quatre. Il en fallait 144 en médiane pour une
première boîte complète avec les onze boîtes du lancement : on passe de plus de
deux ans à environ seize mois.

### 5.3 Le rappel

Un seul, vers 19 h, à qui a au moins deux jours de série et n'a rien fait ce
jour-là. Il s'accepte après le 2e jour, jamais avant. Après deux rappels sans
effet, l'app se tait jusqu'au retour du membre.

## 6. Les chantiers

M = quelques jours ; L = plus long, ou beaucoup à relire.

| #      | Chantier                                                                                                                                                                                                | Effort | Dépend de      | Ce que voit un membre                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------- | ------------------------------------------------------------------- |
| **57** | **La réserve de questions** : la base, les étiquettes, la reprise d'Anjou Pop Corner, la vérification par Claude, la page du back-office où Clément tranche les douteuses, les premières œuvres écrites | L      | la 2.5 envoyée | rien                                                                |
| **58** | **Les quiz** : leur place dans l'app, l'écran de jeu, les erreurs rejouées, le quiz du jour composé tout seul, les thèmes et leurs étapes, les sons, « Signaler cette question »                        | L      | 57             | éteint jusqu'au 59                                                  |
| **59** | **La série** : les jours, les jokers, le compte au 3e jour, les capsules, les succès, le rappel du soir, le profil                                                                                      | M      | 58             | **les deux s'allument ensemble**                                    |
| **60** | **Le quiz de ton bento** et d'une œuvre : proposé d'après ses cases, depuis la fiche d'une case, et sur le bento des autres ([plan](./UX-60-LE-QUIZ-D-UNE-OEUVRE.md))                                   | M      | 58             | codé le 17 décembre, à mettre en service par mise à jour à distance |
| **61** | **Le quiz d'un épisode ou d'un article** : sur sa page, préparé avec l'épisode                                                                                                                          | M      | 58             | fait écouter l'émission                                             |
| **65** | **Les étapes des quiz** : huit questions fixes, un nom, une date de sortie ; construire et programmer au back-office ([plan](./UX-65-LES-ETAPES-DES-QUIZ.md))                                           | M      | 58             | à mettre en service avant d'allumer les quiz                        |

**Le 58 et le 59 s'allument ensemble.** Des quiz sans série donnent de quoi rester,
pas de quoi revenir ; une série sans quiz n'aurait que l'édition du lundi.

**Une évolution gardée pour plus tard : « Contre la montre »** (D39). Un mode à part,
que le membre choisit, avec un minuteur et ses sons. Le quiz du jour, lui, reste sans
limite de temps.

Restent dans leurs sessions, et se brancheront sur ces quiz : les points
d'expérience et les niveaux (session 4), le classement et les défis entre membres
(session 5), le MCP du back-office, qui préparera les questions (session 3), les
éléments à débloquer pour Popy (session 8, au rythme des dessins de Rob).

## 7. Les jalons

1. **Avant tout code** : la 2.5 envoyée aux stores, puis la migration du 56, pour
   avoir l'« avant ». Les dessins et les règles validés.
2. **Jalon A, la réserve** : le 57. Rien ne se voit. Fini quand 800 questions sont
   prêtes, dont vingt œuvres des bentos.
3. **Jalon B, jouer et revenir** : le 58 et le 59, allumés le même jour, après un
   essai d'une semaine par l'équipe.
4. **Jalon C, rien que pour toi** : le 60, puis le 61.
5. **Un mois après le jalon B** : on relit la page « Fréquentation » (§9).

Tout est en JavaScript, sans fonction native nouvelle : une mise à jour à distance
suffirait aux téléphones en 2.5. Le jalon B passe quand même par les stores (D38),
pour que les quiz apparaissent sur les fiches, avec de nouvelles captures. La version
web suit seule. Les téléphones restés en 2.0.0 ne verront rien.

## 8. Les garde-fous

- **Les images et les extraits.** Les logos appartiennent aux marques, les musiques
  et les films à leurs ayants droit : il faudrait des licences payantes. On n'en
  prend aucun. Une question est un texte, des emojis, une réplique, ou une image
  déjà créditée du catalogue.
- **La triche.** La bonne réponse ne part pas avec la question : la base corrige.
  Elle ne protège rien de précieux tant qu'il n'y a pas de classement.
- **Les questions fausses.** Redemandé par Clément le 16 décembre : un membre peut
  signaler une question, depuis la réponse ou depuis la liste de ses erreurs à la fin du
  quiz. Quatre motifs : la bonne réponse est fausse ; une autre réponse est juste aussi ;
  la question est mal écrite ou pas claire ; autre chose, avec un mot facultatif. Le
  détail est au §9 du [57](./UX-57-RESERVE-DE-QUESTIONS.md).
- **L'usure.** Mille questions font environ 120 quiz. À trente minutes par jour, un
  passionné les finit en une dizaine de jours. D'où les questions qui reviennent
  après un temps, d'abord celles qu'il a ratées, et un thème neuf par quinzaine.
- **Le jour sans quiz.** Impossible : le quiz du jour se compose tout seul dans la
  réserve. À huit questions par jour, 800 questions tiennent cent jours sans
  répétition.
- **Les sujets délicats.** Dark romance, alcool, expressions crues : au cas par
  cas, Clément tranche au back-office (D15). La note d'âge des stores se relit si
  un thème entier en sort.
- **Les mots.** « Culte » reste banni ; ni « vies », ni « flammes perdues » : la
  série se raconte en nourriture, pas en menace.
- **Les sons.** Composés par Claude, sans aucun extrait ni banque de sons (D40). Ils
  récompensent, ils ne punissent pas : « raté » est doux et court. Le mode silencieux du
  téléphone gagne toujours, la musique du membre continue, un interrupteur les coupe, et
  rien ne passe par le son seul.
- **Rien ne s'achète** : ni joker, ni quiz, ni capsule.
- **0 €** : du texte dans la base existante. Vingt membres qui jouent dix quiz par
  jour ajoutent une trentaine de Mo par an, sur les 500 du plan gratuit.

## 9. Comment on saura que ça marche

La page « Fréquentation » du 56 donne l'avant et l'après :

| Mesure                                   | Avant (15 décembre) | Ce qu'on espère un mois après        |
| ---------------------------------------- | ------------------- | ------------------------------------ |
| Reviennent le lendemain de l'inscription | 28 sur 98           | un sur deux                          |
| Reviennent la semaine d'après            | 18 sur 88           | un sur trois                         |
| Ont tenu trois jours de suite            | 16 sur 102          | un sur trois parmi les venus du mois |
| Visites sans aucun geste                 | 65 sur 147          | une sur quatre                       |
| Comptes gardés                           | 19 sur 107          | le double                            |

Finir un quiz devient un geste de plus dans le relevé du 56. Le récap Discord gagne
une ligne : quiz finis hier, séries en cours de trois jours ou plus.

Les cibles de la dernière colonne sont une proposition, pas une prévision : avec
huit inscrits par semaine, une personne déplace une ligne.

## 10. Les décisions

### 10.1 Arbitrées par Clément le 15 décembre 2026

| N°  | Décision                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Une activité par jour** fait tenir la série : finir un quiz, ou compléter l'édition. Pas une « question du jour »                       |
| D2  | **Duolingo pour modèle**, la pop culture pour sujet, avec de quoi jouer dix, vingt ou trente minutes                                      |
| D3  | **Un quiz du jour**, le même pour tous, **et des thèmes à étapes** à côté                                                                 |
| D4  | **Toujours quatre propositions**, une seule bonne                                                                                         |
| D5  | **Pas de vies** : les questions ratées reviennent à la fin, on enchaîne sans limite                                                       |
| D6  | **Un épisode ou un article compte par son quiz**, pas par l'écoute ou la lecture                                                          |
| D7  | **Joker** : un tous les quinze jours de série, trois au plus ; un offert au départ, au 3e jour, une seule fois                            |
| D8  | **Tous les membres** jouent ; l'adresse devient **obligatoire au 3e jour** pour continuer la série, anciens membres compris               |
| D9  | **Une question peut être dans plusieurs thèmes**, et reliée à une œuvre, pour proposer un quiz Breaking Bad à qui l'a mise dans son bento |
| D10 | **Des capsules en récompense**, et à terme des éléments pour personnaliser Popy                                                           |
| D11 | **Série et record visibles sur le profil**, masquables dans les réglages                                                                  |
| D12 | **Un seul rappel**, le soir, accepté par le membre                                                                                        |
| D13 | **La base d'Anjou Pop Corner** est reprise, recatégorisée et enrichie                                                                     |
| D14 | **Claude vérifie tout, Clément tranche les douteuses** ; l'équipe relit les autres si elle veut (57, D21)                                 |
| D15 | **Sujets délicats : au cas par cas**                                                                                                      |
| D16 | La vérification des questions n'est pas faite pendant la découverte : d'abord la feuille de route                                         |

### 10.2 Prises à l'option recommandée, validées le 16 décembre 2026

| N°  | Décision                                                                                                                                                          | Pourquoi                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| D17 | Un quiz compte **huit questions**                                                                                                                                 | Deux minutes, et un chiffre qui remplit bien la barre du haut |
| D18 | **Le quiz du jour se compose tout seul**, dans plusieurs rayons, du facile au difficile ; l'équipe peut imposer le sien une date donnée                           | Aucun jour vide, rien à préparer                              |
| D19 | **Capsule au 3e jour puis tous les sept jours** (§5.2)                                                                                                            | La première arrive quand on demande l'adresse                 |
| D20 | **Succès à 7, 30 et 100 jours**                                                                                                                                   | Le système de succès existe, il donne déjà une capsule        |
| D21 | **Un jour sauvé par un joker ne fait pas monter la série**                                                                                                        | Le chiffre reste un nombre de jours joués                     |
| D22 | **Passer minuit** : tolérance d'une demi-heure (§5.1)                                                                                                             | Perdre une série pour deux minutes serait injuste             |
| D23 | **La boîte de sept jours** : chaque jour remplit une case, la septième donne la capsule                                                                           | La série devient un bento, pas une flamme empruntée           |
| D24 | **Toucher une proposition répond tout de suite**, sans bouton « Vérifier »                                                                                        | Un geste de moins par question                                |
| D25 | **Une phrase après chaque réponse** quand il y en a une                                                                                                           | C'est là qu'on apprend ; elle n'est pas obligatoire           |
| D26 | **Les étapes d'un thème s'ouvrent dans l'ordre**, huit questions chacune, niveau par niveau (D41). Fixes et datées depuis le [65](./UX-65-LES-ETAPES-DES-QUIZ.md) | On sait toujours où reprendre                                 |
| D27 | **Une question déjà réussie revient après 60 jours** au plus tôt, une ratée après 3. Ne vaut plus pour les étapes, fixes depuis le 65                             | Assez pour l'avoir oubliée                                    |
| D28 | **« Signaler cette question »** sous chaque réponse, avec le motif : réponse fausse, énoncé, etc. (§8)                                                            | Les membres trouveront ce que la relecture a laissé           |
| D29 | **Le quiz d'une œuvre s'ouvre à partir de huit questions prêtes**                                                                                                 | Sinon il n'apparaît nulle part                                |
| D30 | **Deux tables à la série** : les jours validés et l'état (série, record, jokers), jamais `member_days`                                                            | D19 du 56 : une statistique s'efface, une promesse non        |
| D31 | **Deux interrupteurs** au back-office : les quiz, la série                                                                                                        | Comme la collection : fusionné éteint, allumé sans build      |

### 10.3 Arbitrées par Clément le 16 décembre 2026

| N°  | Décision                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D32 | **Les quiz ont leur onglet**, « Quiz », à la place de Trouver, qui devient une loupe dans l'en-tête de La table. Barre : La table, Quiz, Compose, Collection, Profil                              |
| D33 | **L'app s'ouvre toujours sur Compose.** La série s'y voit en haut, dans une pastille qui ouvre Quiz, et l'onglet Quiz porte un point tant que rien n'a été joué aujourd'hui                       |
| D34 | **La série est une boîte de sept jours** (confirme D23)                                                                                                                                           |
| D35 | **Une question est un bento** : la question dans une grande case de couleur, les quatre réponses en cases dessous                                                                                 |
| D36 | **Les récompenses du §5.2**, telles quelles (confirme D19 et D20)                                                                                                                                 |
| D37 | **Sept rayons et sept angles** ([57](./UX-57-RESERVE-DE-QUESTIONS.md) §3.2), sans culture générale ni expressions françaises                                                                      |
| D38 | **Les quiz et la série sortent avec une version des stores**, pour apparaître sur les fiches                                                                                                      |
| D39 | **Pas de minuteur dans les quiz.** « Contre la montre » est gardé comme évolution, dans un mode à part                                                                                            |
| D40 | **Des sons composés pour les quiz**, dans le 58 : bonne et mauvaise réponse, transitions, fin, série, capsule. Ambiance **« Le comptoir »** : marimba, baguettes, bol en céramique, grains de riz |
| D41 | **Trois niveaux par thème : doux, relevé, épicé.** On commence par celui qu'on veut, et les questions sont tirées pour chaque membre                                                              |
| D42 | **Huit thèmes le premier jour** : les sept rayons et Emojis. Puis un par quinzaine : Années 80 et 90, Frissons, Voix françaises                                                                   |
| D43 | **Une question signalée par deux membres différents sort des quiz**, en attendant une décision                                                                                                    |
| D44 | **« Partager mon score »** à la fin du quiz du jour, dès le 58 : un message sans aucune réponse, et un lien                                                                                       |

### 10.4 Écarté

- **Un accueil « Aujourd'hui »**, recommandé, sur lequel l'app se serait ouverte.
  Clément préfère un onglet : Compose reste l'écran d'ouverture.
- **Une carte sur Compose** au lieu d'un onglet. Les quiz y seraient à deux touchers.
- **La pile d'assiettes, l'humeur de Popy et la flamme** pour la série ; **la liste et
  le plein écran** pour une question.
- **Une question par jour et rien d'autre**, la première piste. Clément veut de quoi
  rester.
- **N'importe quel geste pour la série.** Un j'aime au hasard suffirait.
- **Des vies, comme Duolingo.** Elles chassent ceux qui veulent jouer longtemps.
- **Le compte obligatoire à l'entrée.** En décembre, 15 inscrits sur 17 publient un
  bento : l'entrée est ce qui marche.
- **Vrai ou faux, relier, remettre dans l'ordre.** Toujours quatre propositions (D4).
- **« La borne » et « Le plateau »**, les deux autres ambiances de sons, l'une de console
  des années 80, l'autre de jeu télé. Elles restent sur la [page
  d'écoute](https://claude.ai/artifact/JxeDwz1qfynPjxakkjF2iZ).
- **Une série à la semaine**, recommandée puis écartée par Clément.
- **Un seul chemin du facile au difficile** dans un thème, et **des étapes avec un
  sujet** (« Les Pixar », « Les méchants »). Le pourquoi est au §3.6 du
  [58](./UX-58-LES-QUIZ.md).

## 11. Ce qui reste à trancher

Rien pour les quiz ni pour la série. Les décisions prises à l'option recommandée dans
les plans du [58](./UX-58-LES-QUIZ.md) §3 et du [59](./UX-59-LA-SERIE.md) §3.2 restent à
relire.
