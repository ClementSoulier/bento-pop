# Chantier 57 · La réserve de questions

> Spécification écrite le 15 décembre 2026, à partir du code de `main` (`9b19920`)
> et de la base de quiz fournie par Clément. Rien n'est en production.
>
> **Clément a dit de coder le 16 décembre 2026**, sur une branche à part,
> `feat/ux-57-reserve-de-questions`, un lot après l'autre, chacun validé avant le
> suivant. Rien n'est fusionné avant l'envoi de la 2.5, sauf si les quiz partent avec
> elle ([58](./UX-58-LES-QUIZ.md), §11.1). Les lots 1 (la base) et 2 (la
> page du back-office) sont validés ; **le lot 3, la reprise et le lot d'essai, est
> validé** aussi, ton compris, avec l'onglet « À relire » demandé par Clément (D21). Le
> lot 4, le remplissage, est fini et contrôlé : 830 questions prêtes, sur la base locale.
>
> Premier chantier de la [feuille de route des quiz et de la
> série](./ROADMAP-3-0-QUIZ-ET-SERIE.md), dont il reprend les décisions : elles
> s'écrivent ici « R1 » à « R38 ». D7 et D8 sont arbitrées par Clément le 16 décembre ;
> les autres décisions de ce document sont prises à l'option recommandée, **à
> relire**.
>
> La migration ne se joue qu'une fois la 2.5 envoyée aux stores et celle du [chantier
> 56](./UX-56-MESURER-LE-RETOUR.md) passée.
>
> Cf. [le chantier 53](./UX-53-SAVOIR-PLUS-CASE.md) et
> [le catalogue](./MON-BENTO-POP-CATALOG.md) §17 pour la passe de vérification,
> dont celle-ci reprend la méthode.

---

## 1. Intention

Avant le premier quiz, il faut des questions **justes, bien écrites et bien
rangées**. Le 57 construit la réserve où les quiz viendront piocher, la remplit, et
donne à Clément une page pour trancher ce qui est douteux.

Un membre ne voit rien. C'est voulu : tout le reste de la v3 repose dessus, et une
question fausse se remarque plus qu'un bouton mal placé.

**Fait quand** : 800 questions sont prêtes, réparties sur les sept rayons ; les
vingt œuvres les plus mises dans les bentos ont chacune au moins huit questions
prêtes ; plus aucune question n'attend la décision de Clément.

## 2. Ce qui est vrai aujourd'hui

### 2.1 La base d'Anjou Pop Corner, relue de près

Le détail par sujet est dans la feuille de route (§4.1). Ce qui compte pour la
reprise, mesuré sur les 1 114 questions de pop culture :

| Point                                    | Constat                                                                    | Conséquence                                                |
| ---------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Doublons                                 | 14 questions y sont deux fois                                              | 1 100 à reprendre                                          |
| Déjà en QCM à quatre                     | 614                                                                        | à vérifier                                                 |
| Sans leurs quatre propositions           | 486                                                                        | à compléter, puis vérifier                                 |
| Fausses ou bancales                      | une sur dix, d'après 130 relues de tête                                    | **toutes** se vérifient                                    |
| Questions longues                        | 173 au-delà de 90 signes, 51 au-delà de 120                                | 51 à raccourcir                                            |
| Réponses longues                         | 250 au-delà de 28 signes, 103 au-delà de 40                                | l'écran prévoit la liste ; 103 à raccourcir                |
| Questions faites d'emojis seulement      | 114                                                                        | elles reçoivent une phrase, les emojis ont leur place (D3) |
| La bonne réponse se devine à sa longueur | non : c'est la plus longue une fois sur quatre, le hasard                  | rien à corriger en masse                                   |
| Musique                                  | 3 questions rangées là, mais une trentaine cachée dans « Années 80 et 90 » | le rangement se refait                                     |

Cette première mesure était faite à la main. Le script de reprise, lui, garde **1 099
questions** : 14 doublons retirés, 743 questions laissées dehors (D17), 483 sans leurs
quatre propositions.

La passe d'essai du 16 décembre confirme l'estimation : sur 38 questions reprises,
quatre avaient une réponse fausse et une était posée deux fois avec d'autres mots.
Presque toutes ont été réécrites : accents perdus, « a. b. c. » restés dans les
réponses, bonne réponse répétée parmi les mauvaises, vrai ou faux à transformer.
Aucune question n'est donc prête parce qu'elle avait déjà ses quatre réponses.

Le fichier contient aussi des comptes de personnes. Ils n'ont pas été lus, et le
fichier reste hors du dépôt, qui est public. Le script n'ouvre que quatre tables :
les questions, les réponses, les catégories et leur lien.

### 2.2 Dans le code

| Besoin                             | Ce qui existe                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| Les œuvres                         | `items`, le catalogue, avec titre, sous-titre, année, type, image créditée                       |
| Les doublons du catalogue          | Fusionnés par `admin_merge_items`, qui pose `merged_into_id`                                     |
| Une passe de vérification          | `catalog:about` : sort un fichier, contrôle les règles, range avec `--apply`, ne remplace jamais |
| Une file à trancher au back-office | Le centre de tri du catalogue                                                                    |
| Le journal                         | `logAdminAction()`, et son test qui tient la liste                                               |
| Un interrupteur                    | `app_config`, comme `collection_enabled` ; le 57 n'en a pas besoin                               |

## 3. Décisions

### 3.1 Une question

| N°  | Décision                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **La forme est unique** : une question, une bonne réponse, trois mauvaises, une phrase facultative après. Jamais de vrai ou faux, jamais « toutes les réponses » (R4). |
| D2  | **Des plafonds** : la question à 120 signes, une réponse à 40, la phrase à 160. Au-delà, on réécrit.                                                                   |
| D3  | **Les emojis ont leur place à eux**, hors du texte : l'écran les montre en grand, et le lecteur d'écran les lit à part.                                                |
| D4  | **Pas d'image dans ce chantier.** La question en image du catalogue viendra quand un thème la demandera.                                                               |
| D5  | **La bonne réponse est rangée à part des trois autres**, pour que le 58 puisse envoyer la question sans dire laquelle est juste.                                       |
| D6  | **Trois niveaux** : 1, un curieux trouve ; 2, il faut l'avoir vu ; 3, il faut l'avoir aimé. Claude propose le niveau, les réponses des membres le corrigeront (§9).    |

### 3.2 Le rangement

| N°  | Décision                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D7  | **Sept rayons** : Jeux vidéo, Cinéma, Séries et télé, Manga et animé, Musique, Livres et BD, Internet. Une question en a un au moins, plusieurs si c'est vrai.                                                                                                                                                                                                                  |
| D8  | **Des angles à part**, facultatifs : Emojis, Résumé absurde, Qui a dit ?, Années 80 et 90, Frissons, Voix françaises, Cosplay. Un angle peut faire un thème à lui seul.                                                                                                                                                                                                         |
| D9  | **Une œuvre est une fiche du catalogue**, jamais un mot tapé. C'est ce lien qui donnera le quiz Breaking Bad à qui l'a dans son bento (R9).                                                                                                                                                                                                                                     |
| D10 | **Quand deux fiches sont fusionnées, leurs questions suivent** la fiche gardée, toutes seules.                                                                                                                                                                                                                                                                                  |
| D11 | **Les 50 questions de cosplay vont au rayon Manga et animé**, avec leur angle : c'est là que se trouvent ceux qui en font. Révisée le 19/12/2026, après un retour de joueur : elles gardent ce rayon, mais l'angle Cosplay est **à part** (`quiz_tags.apart`), et elles ne sortent plus que dans le thème Cosplay, ni dans le quiz du jour ni dans les étapes d'un autre thème. |

### 3.3 La vérification

| N°  | Décision                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D12 | **Quatre états** : à vérifier, à trancher, prête, écartée. Seule une question prête sort dans un quiz. Rien ne devient prêt sans être passé par une vérification.                                                        |
| D13 | **Claude ouvre une source pour chaque question, et deux** quand la réponse est une date, un nombre, un record ou un « premier ». L'adresse reste avec la question.                                                       |
| D14 | **Va à Clément ce qui est douteux, et seulement cela** : deux réponses défendables, introuvable, sources qui se contredisent, réponse qui peut changer, sujet délicat (R15). Chaque fois avec une proposition de Claude. |
| D15 | **Une réponse qui peut changer** est réécrite avec sa date (« en 2024 »), ou écartée.                                                                                                                                    |
| D16 | **On ne gâche rien** : la situation de départ, jamais la fin. Une question qui dévoile un dénouement est réécrite ou écartée.                                                                                            |
| D17 | **Dark romance, alcool, expressions crues** : hors de la reprise. On y revient si Clément veut un thème (R15). Les questions sur Toulouse, Angers, l'airsoft et un partenaire sont écartées.                             |

**D21. La relecture se partage, et ne bloque rien.** Demandé par Clément le 16 décembre.
Les questions prêtes que personne n'a lues attendent dans l'onglet « À relire », ouvert
à tous les admins. Une seule relecture suffit, et la question garde qui l'a relue et
quand. Une question prête sort dans un quiz sans l'attendre : Claude l'a déjà vérifiée.
Seules les douteuses (D14) demandent une décision.

### 3.4 Le secret et l'argent

| N°  | Décision                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D18 | **Aucune question dans le dépôt.** Il est public : un fichier de questions y donnerait les réponses. Elles vivent dans la base, et dans des fichiers de travail hors du dépôt. Les contrôles utilisent des questions inventées. |
| D19 | **La réserve est fermée à l'app.** Ni lecture ni écriture. Le 58 ouvrira une seule porte, qui ne dit pas la bonne réponse.                                                                                                      |
| D20 | **0 €** : du texte dans la base existante, aucune source payante, aucun appel à un service. 2 000 questions pèsent moins de 2 Mo.                                                                                               |

### 3.5 Écarté

- **Importer les 1 114 questions telles quelles et corriger ensuite.** Une sur dix
  est fausse ou bancale : plus d'un quiz sur deux en aurait une.
- **Rendre la relecture obligatoire.** Plus de mille lectures avant le premier quiz. On
  ne doit trancher que les douteuses ; relire les autres est ouvert à qui veut (D21).
- **Une seule catégorie par question**, comme dans la base d'origine. Elle
  empêcherait le quiz d'une œuvre.
- **Les logos, les extraits de musique et de film.** Ils demandent des licences
  payantes (feuille de route, §8).
- **Une application à part pour préparer les questions.** Le back-office suffit, et
  le MCP de la session 3 pourra y ranger ses propositions.

## 4. La page « Quiz » du back-office

Au menu, dans « App Mon Bento Pop », entre Catalogue et Collection. Planche :
`p8-back-office.png` (§10).

### 4.1 Les onglets

| Onglet                                     | Contenu                                                                                                                                                                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **À trancher**                             | La file des douteuses, une par une : la question d'origine, la raison du doute, la proposition de Claude, la source. Trois gestes : **Prendre la proposition**, **Modifier**, **Écarter**. La suivante arrive toute seule. Un compteur dit combien il en reste. |
| **À relire**                               | Les questions prêtes que personne de l'équipe n'a lues, une par une (D21) : **Ça me va**, **Modifier**, **Écarter**. Les rayons sont en haut, avec ce qui reste dans chacun, pour se les partager.                                                              |
| **La réserve**                             | Toutes les questions : recherche, filtres par rayon, angle, œuvre, niveau et état. On ouvre, on corrige, on écarte, on en écrit une.                                                                                                                            |
| **Le rangement** (« Thèmes » depuis le 58) | Les rayons et les angles, avec leur nombre de questions prêtes ; les œuvres, avec « 6 sur 8 prêtes » pour voir ce qui manque avant qu'un quiz s'ouvre (R29).                                                                                                    |

Les thèmes, leurs étapes et le quiz du jour s'ajouteront avec le 58.

**Trancher vite, sans se tromper.** Entrée fait le geste principal, M ouvre la
correction, E écarte. Le geste principal suit ce que Claude propose : prendre sa
version, garder la question telle quelle, ou l'écarter quand il n'a rien trouvé de
juste. « Passer » laisse une question pour plus tard, et « Annuler » défait la dernière
décision. Garder une touche enfoncée ne tranche rien.

**Relire à plusieurs sans se gêner.** Chacun reçoit les questions dans un ordre à lui,
toujours le même : deux personnes qui ouvrent la page ensemble ne commencent pas par les
mêmes. Si elles se croisent quand même, la seconde est prévenue et rien n'est écrasé. Ce
que l'équipe écrit, corrige ou tranche compte comme relu. Ce que la passe réécrit revient
à relire. La pastille du menu ne compte que les douteuses.

**Une correction ne se perd pas** : changer de question ou fermer la page en pleine
saisie demande d'abord confirmation.

### 4.2 Ses états

| État                                                      | Ce qu'on voit                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------- |
| Plus rien à trancher                                      | « Rien à trancher », et les trois rayons les moins fournis                |
| Plus rien à relire, partout ou dans un rayon              | « Tout est relu », et le chemin vers les autres rayons                    |
| Une question déjà tranchée ou relue par quelqu'un d'autre | Un message, et la suivante. Rien n'est écrasé.                            |
| Deux réponses identiques, champ trop long, aucun rayon    | Le champ fautif le dit, l'enregistrement attend                           |
| Œuvre refusée au catalogue                                | La question reste, sans quiz d'œuvre ; l'œuvre est signalée               |
| Proposition hors des règles                               | Le geste principal s'éteint et dit pourquoi ; « Modifier » reste          |
| Base pas encore à jour                                    | « Pas encore en service »                                                 |
| Téléphone                                                 | Les deux versions l'une sous l'autre, les trois gestes au pied de l'écran |

### 4.3 Lisible par tous

La bonne réponse porte une coche et le mot « bonne réponse », pas seulement du vert.
Les trois gestes ont leur raccourci au clavier, affiché sur le bouton.

## 5. La base

Migration `apps/mobile/supabase/migrations/20261217100000_quiz_reserve.sql`, à jouer
sur « My Bento Pop ». Elle se rejoue sans rien changer.

| Élément                 | Contenu                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quiz_questions`        | La question, les emojis, la bonne réponse, les trois autres, la phrase, le niveau, l'état, la raison du doute, la version proposée, les sources, la date de vérification, qui l'a relue et quand, l'origine et son numéro d'origine, et le texte de recherche, sans accents ni majuscules, que la base tient seule                                              |
| `quiz_tags`             | Les rayons et les angles : un nom court immuable, un libellé, une sorte, une couleur du garde-manger, un ordre                                                                                                                                                                                                                                                  |
| `quiz_question_tags`    | Quelle question porte quelles étiquettes                                                                                                                                                                                                                                                                                                                        |
| `quiz_question_items`   | Quelle question parle de quelles fiches du catalogue                                                                                                                                                                                                                                                                                                            |
| Contraintes             | Quatre réponses différentes, sans tenir compte des majuscules, des accents ni des apostrophes ; les plafonds de D2 ; une question prête a un niveau, une source et une date de vérification ; une douteuse a sa raison ; une relecture a un nom et une date, et ne vaut que pour une question prête ; la même question avec la même réponse n'entre qu'une fois |
| Déclencheur sur `items` | Quand `merged_into_id` se pose, les liens passent à la fiche gardée (D10). Un échec ne bloque jamais la fusion.                                                                                                                                                                                                                                                 |
| `admin_quiz_figures()`  | Les nombres de la page, en un appel                                                                                                                                                                                                                                                                                                                             |
| `admin_quiz_save(…)`    | Créer, corriger, trancher, écarter : la question, ses étiquettes et ses œuvres d'un bloc. Refuse une question prête sans rayon, et une question qui a changé entre-temps                                                                                                                                                                                        |
| `admin_quiz_review(…)`  | « Ça me va » : note qui a relu, sans toucher à la question ni à sa date de vérification. Sans nom, elle redevient à relire                                                                                                                                                                                                                                      |
| `admin_quiz_import(…)`  | La reprise : tout entre « à vérifier ». Rejouée, elle n'ajoute rien et n'écrase aucune correction                                                                                                                                                                                                                                                               |

**Une question incomplète a le droit d'attendre.** Les plafonds et les quatre
réponses ne s'imposent qu'au moment de la déclarer prête : 486 questions reprises
arrivent sans leurs propositions, et 51 sont trop longues.

**Une question écartée garde sa raison**, et ne bloque pas une meilleure version
d'elle-même.

**Les droits.** Protection par ligne allumée sans aucune politique, tous les droits
retirés à `anon` et `authenticated`, sur les tables comme sur les fonctions. Seul le
back-office y accède, derrière `requireAdmin()`.

**Qui a relu** est noté par l'identifiant de son compte au back-office, qui vit sur
l'autre base : aucune adresse n'entre dans celle de l'app. La fiche de la question relit
l'adresse au moment de l'afficher.

**Aucune donnée de membre.** Rien à écrire dans la politique de confidentialité : ce
sera le cas au 58, qui gardera les réponses.

## 6. Le back-office et la passe

| Fichier                                 | Changement                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/app/(protected)/quiz/`             | **Neuf.** Les quatre onglets, chacun commence par `await requireAdmin()`                           |
| `src/lib/quiz.ts` et son test           | **Neuf.** Les règles pures : plafonds, réponses distinctes, raisons de doute, phrases              |
| `src/lib/quiz-data.ts`                  | **Neuf.** Les lectures de la page, et le cas où la migration n'est pas jouée                       |
| `src/lib/quiz-import.ts` et son test    | **Neuf.** Les règles de la reprise et de la passe, éprouvées sur des questions inventées           |
| `scripts/quiz-questions.ts`             | **Neuf.** La reprise et la passe, sur le modèle de `catalog-about.mjs`                             |
| `AppShell/` et `(protected)/layout.tsx` | La ligne « Quiz », son icône, et le nombre de questions à trancher                                 |
| `audit.ts` et `audit-coverage.test.ts`  | `quiz.question_creee`, `quiz.question_modifiee`, `quiz.question_tranchee`, `quiz.question_ecartee` |
| `packages/supabase-mobile/src/types.ts` | Les tables et les fonctions                                                                        |
| `.gitignore`                            | `.context/`, qui n'était ignoré que sur une machine (D18)                                          |

Une relecture n'écrit rien au journal : la question porte déjà le nom et la date, et le
journal ne montre que les 200 dernières actions, que mille relectures effaceraient.

Rien ne change dans `apps/mobile`, hors la migration et ses contrôles.

### 6.1 La passe, pas à pas

1. **Reprendre**, une seule fois : le script lit le fichier d'Anjou Pop Corner, n'en
   garde que les questions et les réponses, retire les doublons, propose un
   rangement, et pose tout « à vérifier ».
2. **Sortir un lot** de quarante, les œuvres des bentos d'abord, puis les rayons les
   moins fournis.
3. **Vérifier** : ouvrir la source, corriger, écrire les mauvaises réponses qui
   manquent et la phrase d'après, choisir le niveau et les étiquettes.
4. **Contrôler**, sans rien écrire, puis **ranger** avec `--apply`. Le script refuse
   une question hors des règles, sans source, ou modifiée entre-temps.
5. Les douteuses attendent Clément dans « À trancher », les prêtes l'équipe dans « À
   relire ».

```bash
pnpm --filter admin quiz:questions                               # où on en est
pnpm --filter admin quiz:questions --reprendre /chemin/apc.sql   # à blanc
pnpm --filter admin quiz:questions --sortir 40 --rayon cinema    # vers .context/quiz/
pnpm --filter admin quiz:questions --ranger /chemin/lot.json     # à blanc
```

Reprendre et ranger n'écrivent rien sans `--apply`. Avec `--sql <fichier>`, ils
préparent à la place un texte à coller dans l'éditeur SQL, sans clé ni base : c'est la
voie de la production. Seul `--sortir` lit une réserve, et une copie locale suffit, car
le texte retrouve les questions par leur numéro d'origine. Les chemins sont absolus.

**Une œuvre se confirme à la main.** Le script propose les fiches du catalogue dont le
titre est dans la question, mais un titre fait d'un mot courant (« Avant », « Ghost »)
sort à tort.

### 6.2 Ce qui fait une bonne mauvaise réponse

| Règle                                         | Exemple                                                          |
| --------------------------------------------- | ---------------------------------------------------------------- |
| De la même famille que la bonne               | Pour un mangaka, trois autres mangakas                           |
| Fausse sans discussion                        | Pas Takeshi Obata à « Qui a créé Death Note ? » : il l'a dessiné |
| Aucune absurde, sauf pour faire rire une fois | Quatre vraies possibilités                                       |
| Pas reconnaissable à sa forme                 | Même longueur, même ton, même langue                             |
| Jamais une personne accusée de quelque chose  | On n'invente rien sur quelqu'un                                  |

## 7. Ce qu'on remplit, et dans quel ordre

| Ordre | Quoi                                                                                              | Combien |
| ----- | ------------------------------------------------------------------------------------------------- | ------- |
| 1     | Un premier lot d'essai, tous rayons, dont Clément lit quatre ou cinq questions pour régler le ton | 40      |
| 2     | Les vingt œuvres les plus mises dans les bentos, dix questions chacune                            | 200     |
| 3     | Les QCM déjà complets d'Anjou Pop Corner                                                          | 614     |
| 4     | Musique et cinéma, les deux rayons maigres, écrits à partir du catalogue                          | 100     |
| 5     | Les questions à compléter, « Devine le film » et « Qui a dit ? » d'abord                          | 486     |

Les 800 questions prêtes sont atteintes **pendant l'étape 4**, avec une sur dix
écartée en route. L'étape 5 se fait ensuite, par lots, sans bloquer le 58.

La liste des vingt œuvres se tire le jour même, par un total en lecture seule. Au
15 décembre, en tête : Le Seigneur des anneaux (10 membres), Breaking Bad et Game of
Thrones (6), Retour vers le futur et Your Name (5), Fight Club et Inception (4).

## 8. Contrôles : fait quand

**La base**, sur une Supabase locale, annulé à la fin :

- [x] Deux réponses identiques à un accent ou une majuscule près sont refusées.
- [x] Une question sans source ou sans date ne peut pas devenir prête.
- [x] Rejouer la reprise n'ajoute aucune ligne, par le script comme par le SQL.
- [x] Rejouer un lot déjà rangé est refusé en bloc, sans rien écraser.
- [x] Deux fiches fusionnées : leurs questions suivent, sans doublon de lien ; si le
      rattachement échoue, la fusion passe quand même.
- [x] Un client de l'app, connecté ou non, ne lit ni les tables ni les fonctions.
- [x] Trancher une question déjà tranchée est refusé.
- [x] Relire ne change ni la question ni sa date de vérification ; la passe qui la
      réécrit la remet à relire.
- [x] Les règles cassées exprès dans la migration sont toutes vues.

Joué le 16 décembre, sur une base locale à part : 93 contrôles tenus
(`check-quiz-reserve-local.sql`), 70 règles cassées une à une et toutes vues. Par la
vraie API, la base d'Anjou Pop Corner donne 1 100 questions, puis zéro la seconde fois.
Les contrôles SQL des autres chantiers répondent la même chose avec et sans la
réserve.

**Le back-office**, dans un vrai navigateur :

- [x] Trancher dix questions à la suite, au clavier et au téléphone.
- [x] Les états du §4.2, de 360 à 1 440 points de large.
- [x] `page-guards`, `audit-coverage` et `nav` verts ; lint, typage et build.

Joué le 16 décembre dans Chrome, sur la base locale et des questions inventées, plus
les 1 100 d'Anjou Pop Corner : dix décisions au clavier, dix au doigt ; annuler, une
question tranchée ailleurs, une proposition trop longue, un doublon, la file vidée ; la
recherche sans accents et les filtres combinés ; la page avant la migration. Reste à
voir dans Safari et sur un vrai téléphone.

**« À relire »**, joué le 16 décembre dans Chrome avec les 35 questions prêtes du lot
d'essai et deux comptes simulés : un ordre différent pour chacun ; la même question
relue par l'autre entre l'affichage et le clic, refusée sans rien écraser ; relire,
corriger, écarter, et annuler chacun des trois ; un rayon fini, tout fini ; neuf
relectures de suite par paquets de trois, sans trou ni doublon ; de 360 à 1 440 points.

**Le lot d'essai**, joué le 16 décembre sur une base locale neuve, avec le catalogue
public : 1 099 questions reprises, puis 42 passées. 35 sont prêtes, dont quatre écrites
pour les rayons maigres, 5 sont à trancher, 2 écartées. Les sept rayons et les sept
angles y sont ; 16 questions de niveau 1, 14 de niveau 2, 9 de niveau 3, douteuses
comprises. La mise en service a été répétée avec les deux textes SQL, sur une réserve
sans ces questions, puis annulée : 1 099 reprises, et 42 rangées à l'identique du script.

**Les questions** :

- [x] Clément a validé le ton du lot d'essai.
- [ ] Aucune question ni réponse dans l'historique du dépôt.
- [x] Trente questions prêtes tirées au hasard et revérifiées par une autre session,
      sans voir la première vérification : aucune fausse. Sinon, on agrandit le
      tirage et on reprend le lot en cause. Tenu le 16 décembre : un premier tirage
      avait trouvé une fausse, corrigée, et quatre lots relus en entier ; les trois
      suivants, puis quarante-cinq questions tirées ici, n'en ont trouvé aucune.

## 9. Ce que le 58 trouvera

- **De quoi composer un quiz** : huit questions prêtes, par étiquettes, par œuvre et
  par niveau.
- **Une question à montrer sans sa réponse** : les quatre propositions mélangées par
  la base, qui corrige elle-même.
- **Le vrai niveau.** Quand une trentaine de membres auront répondu, leur taux de
  réussite dira si une question est facile. Le back-office proposera alors de changer
  son niveau.
- **« Signaler cette question »** (R28, redemandé par Clément le 16 décembre). La base
  a déjà la raison « Signalée par un membre » ; le 58 ajoute le bouton et la table des
  signalements. Confirmé à sa planification ([58](./UX-58-LES-QUIZ.md), D14) :
  - quatre motifs : la bonne réponse est fausse ; une autre réponse est juste aussi ; la
    question est mal écrite ou pas claire ; autre chose, avec un mot facultatif ;
  - un seul signalement par membre et par question, et un « Merci, on regarde » ;
  - dès le premier, elle apparaît dans « À trancher », avec les motifs et leur nombre ;
  - elle reste dans les quiz jusqu'à **deux membres différents**, puis en sort toute
    seule en attendant une décision. Un seul membre ne peut donc pas vider la réserve ;
  - signaler ne change ni le score ni la série, et le signalement part avec le compte si
    le membre le supprime.
- **Les sons** (R40), demandés par Clément le 16 décembre, composés et calculés en
  local, rien d'emprunté. Clément a choisi **« Le comptoir »** le même
  jour, parmi trois ambiances ([page
  d'écoute](https://claude.ai/artifact/JxeDwz1qfynPjxakkjF2iZ)). Les sons sont dans
  `~/.cache/bento-recette/c57/sons/wav/comptoir`, la partition dans `composer.py`.
  - Deux idées à garder : **chaque bonne réponse d'affilée
    part plus haut** que la précédente, sur huit marches, et une erreur remet en bas ;
    **la semaine s'écrit en notes**, une de plus par jour, la septième terminant la
    mélodie juste avant la capsule.
  - `expo-audio` est déjà dans l'app, pour les podcasts : rien de natif à ajouter. Mais
    le réglage du son est **commun à toute l'app**, et celui du lecteur
    (`src/lib/player-runtime.ts`) coupe la musique des autres et passe outre le mode
    silencieux. Le quiz devra poser le sien (`playsInSilentMode: false`,
    `mixWithOthers`) et rendre celui du lecteur ensuite. Si un podcast joue, pas de son
    de quiz. À éprouver sur de vrais téléphones.
  - Chaque son part avec sa vibration (`src/lib/haptics.ts`), et se coupe avec
    l'interrupteur « Sons du quiz » des réglages, allumé au départ.

## 10. Les maquettes

Huit planches et une page privée où le quiz du jour se joue, dans
`~/.cache/bento-recette/c57`, qui contient aussi les seize questions d'essai, hors
du dépôt (D18) : [Quiz et série, les
maquettes](https://claude.ai/artifact/CgNGyfPij9o2vuMDSRySaP).

Deux règles d'écran à garder pour le 58 :

- **Sur un petit téléphone ou en texte agrandi**, le bento remonte quand le bilan
  s'affiche : la bonne réponse reste visible.
- **Dès qu'une réponse dépasse 28 signes**, les quatre propositions passent en liste.

## 11. Lots

Effort **L**, quatre lots, chacun validé avant le suivant.

1. **La base** : migration, droits, déclencheur, contrôles. Écrit et éprouvé le 16
   décembre.
2. **Le back-office** : la page et ses onglets. Écrit et éprouvé le 16 décembre.
3. **La reprise et le lot d'essai** : le script, la reprise, quarante questions
   vérifiées, puis l'onglet « À relire » (D21). Écrit, éprouvé et validé le 16
   décembre.
4. **Le remplissage** : les étapes 2 à 4 du §7, par lots de quarante, dans une
   session à part, sans toucher au code. Fini le 16 décembre : 830 prêtes, 5 à trancher,
   197 écartées, 571 reprises encore à vérifier. Parmi les 24 œuvres présentes dans
   trois bentos ou plus, 21 ont au moins huit questions prêtes.

Estimation pour l'agent : environ 120 000 jetons à écrire pour les lots 1 à 3, soit
un peu plus d'un quart d'heure d'écriture ; environ 350 000 pour le lot 4, soit une
petite heure. S'y ajoutent les contrôles et la lecture des sources, dont la durée
dépend de la machine et des sites.

Pour Clément : le ton du lot d'essai, puis les douteuses, qu'un autre admin peut aussi
trancher. Si une question sur dix le devient, cela fait une centaine de décisions.

## 12. Mise en service

1. **Fusionner.** Le back-office se met à jour : la page dit « Pas encore en
   service ».
2. **La migration**, dans l'éditeur SQL de « My Bento Pop »
   (`ggjgktbcqumfxrixcdyx`), pas dans le Studio du site. Puis son contrôle en lecture
   seule, `apps/mobile/scripts/check-quiz-reserve.sql`, tous ses verdicts à `true`.
3. **La reprise**, une fois : le script prépare le texte SQL depuis la machine de
   Clément, où est le fichier, et il se colle au même endroit. Aucune clé à poser.
4. **Le lot d'essai**, avec les retouches de Clément, rangé de la même façon.
5. **Le remplissage** : cinq textes SQL, de `3-remplissage-1.sql` à
   `7-remplissage-5.sql`, dans l'ordre, rangés hors du dépôt avec les deux premiers.

Revenir en arrière : rien dans l'app ne lit la réserve, il suffit de ne pas s'en
servir.

## 13. À savoir

- **Wikipédia limite le nombre de lectures par minute.** La passe groupe ses
  demandes et attend quand on le lui dit. Rencontré le 15 décembre.
- **Les faits ne s'achètent pas, les phrases si** : on reprend une information, jamais
  une phrase de Wikipédia. Les répliques de « Qui a dit ? » sont courtes et
  attribuées.
- **La base d'Anjou Pop Corner a été donnée par Clément** pour cet usage.
- **Une question juste aujourd'hui peut devenir fausse** : une suite qui sort, un
  record battu. « Signaler cette question » est là pour cela.
