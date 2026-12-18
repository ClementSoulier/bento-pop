# Chantier 60 · Le quiz d'une œuvre

> Plan écrit le 17 décembre 2026 au soir, à partir de `db938331` et de la réserve de
> production (1 543 questions prêtes). Demandé par Clément : « Pour le moment les quiz
> spécifiques type Breaking Bad ne sont pas encore proposés ? », puis « Est-ce qu'on peut
> commencer le développement et que ça passe uniquement par une mise à jour OTA ? »
>
> D1 à D4 tranchées par Clément le 17 décembre, les autres prises à l'option recommandée,
> **à relire**. Base, app et back-office codés le même soir, et essayés en local seulement :
> l'état est au §10.
>
> Suite du [58](./UX-58-LES-QUIZ.md) et du [65](./UX-65-LES-ETAPES-DES-QUIZ.md), dont les
> décisions s'écrivent ici « 58-D1 » et « 65-D1 ». Feuille de route :
> [ROADMAP-3-0-QUIZ-ET-SERIE.md](./ROADMAP-3-0-QUIZ-ET-SERIE.md), chantier 60.

---

## 1. Ce qui manque

Les questions sur Breaking Bad existent, mais elles sont dispersées dans « Séries et télé ».
Rien ne propose un quiz à qui a mis la série dans son bento, alors que c'est ce qu'aucune
autre app de quiz ne peut faire.

Deux jeux neufs : **le quiz d'une œuvre**, et **le quiz d'un bento**, qui mélange ses œuvres.

## 2. Ce qu'on a déjà, mesuré le 17 décembre

| Un quiz par…                                 | Quiz | Étapes de huit | Comptes servis, sur 136 |
| -------------------------------------------- | ---- | -------------- | ----------------------- |
| fiche du catalogue                           | 39   | 62             | 79                      |
| **œuvre, plusieurs fiches réunies** (retenu) | 35   | 59             | **89**                  |

Par fiche, Naruto sort deux fois (animé et manga, 29 questions communes sur 30), et qui a mis
« Le Prisonnier d'Azkaban » n'a pas le quiz Harry Potter. Par œuvre, les deux se règlent.

| Œuvre                   | Questions | Comptes qui l'ont dans un bento |
| ----------------------- | --------- | ------------------------------- |
| Game of Thrones         | 40        | 10                              |
| Dragon Ball             | 36        | 2                               |
| Harry Potter            | 34        | 1                               |
| Breaking Bad            | 28        | 12                              |
| One Piece               | 22        | 5                               |
| Le Seigneur des anneaux | 19        | 13                              |
| Star Wars               | 17        | 4                               |
| Joueur du Grenier       | 9         | 14                              |
| Michael Jackson         | 9         | 9                               |

Ces comptes sont d'avant la règle D16, qui écarte les questions dont le nom de l'œuvre donne la
réponse. Après elle, et après un dernier tri des fiches : **36 œuvres rangées, 132 fiches ;
33 se jouent, en 57 étapes** (mesuré sur la base d'essai, à recompter en production le jour J).
Les trois autres attendent une ou deux questions : Amixem, Titanic, Hans Zimmer.

## 3. Décisions

### 3.1 Tranchées par Clément le 17 décembre

| N°  | Question                                                       | Décidé                                                                                                                                                                                                                                                      |
| --- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Qui peut jouer à une œuvre ?                                   | **Tout le monde, à toutes.** Celles de ses bentos d'abord, puis « Toutes les œuvres ».                                                                                                                                                                      |
| D2  | Une question peut-elle être dans un thème et dans une œuvre ?  | **Oui, les inédites d'abord.** Sur les 573 questions des œuvres, 558 sont déjà rangées dans une étape de thème : sans partage, aucune œuvre n'a de quiz. À la composition, une question pas encore sortie dans un thème passe avant une qu'on a pu y jouer. |
| D3  | Le quiz mélangé de tout un bento, plus tard ou tout de suite ? | **Dans la même mise à jour.** Le plan proposait d'attendre.                                                                                                                                                                                                 |
| D4  | Le feu vert : quoi, et jusqu'où ?                              | **La base, l'app et le back-office, testés sur le Mac seulement.** Rien n'est mis en ligne sans son accord : fusion, base de production, envoi aux téléphones.                                                                                              |

### 3.2 Prises à l'option recommandée

| N°  | Décision                                                                                                                                                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D5  | **Une œuvre réunit plusieurs fiches** sous un nom court : « Harry Potter », « Le Seigneur des anneaux ». Une fiche n'est que dans une œuvre. Les 36 premières sont rangées par Claude, l'équipe les change au back-office.                                                                                                  |
| D6  | **Des étapes de huit questions fixes, les mêmes pour tous**, comme les thèmes (65-D1). Elles s'ouvrent l'une après l'autre (58-D1) et se rejouent.                                                                                                                                                                          |
| D7  | **Pas de choix du niveau.** Trop peu de questions par œuvre. À inédites égales (D2), les plus douces vont dans les premières étapes, et chaque étape se joue de la plus douce à la plus épicée.                                                                                                                             |
| D8  | **Les étapes se composent toutes seules.** Huit questions prêtes et libres font une étape de plus, la nuit. Une étape jouée ne bouge plus, sauf une question retirée, remplacée comme en 65-D10.                                                                                                                            |
| D9  | **Pas de quiz prêt, rien ne se voit** : ni carte, ni ligne sur la fiche (D29 de la feuille de route). Aucun « bientôt ».                                                                                                                                                                                                    |
| D10 | **« Ton bento en quiz » se place entre le quiz du jour et les thèmes**, avec les œuvres de tous ses bentos, éditions comprises. Les entamées d'abord, les finies à la fin. Personne dans ce cas : la rangée propose les plus mises dans les bentos, sous le titre « Les œuvres ».                                           |
| D11 | **Sur la fiche d'une case**, la sienne ou celle d'un autre : « Le quiz Breaking Bad », où l'on en est, et la page de l'œuvre au bout. La partie ne part pas d'un coup.                                                                                                                                                      |
| D12 | **Finir une étape d'œuvre ou un quiz de bento compte pour la série** (D1 de la feuille de route). Rien à changer : la base valide n'importe quelle partie finie. La première réussie du jour passe donc par « Ta série », comme les autres.                                                                                 |
| D13 | **Les activités et les lieux n'ont pas de quiz d'œuvre.** « Cosplay » est déjà un thème.                                                                                                                                                                                                                                    |
| D14 | **Un interrupteur, « Les quiz des œuvres »**, éteint à la fusion, qui commande les deux jeux. Il a besoin des quiz.                                                                                                                                                                                                         |
| D15 | **Pas de partage du score** au départ : l'image d'une œuvre n'est pas à nous, et le message du quiz du jour repose sur des questions communes à tous.                                                                                                                                                                       |
| D16 | **Une question dont le nom de l'œuvre donne la réponse n'y entre pas** : « Quel film se cache derrière ces emojis ? », réponse « Titanic », dans le quiz Titanic. Trente et une questions écartées ainsi ; elles restent dans leur thème. Deux questions dont l'une souffle l'autre se jouent dans l'ordre qui ne dit rien. |
| D17 | **Finir toutes les étapes d'une œuvre ne gagne rien de plus** que la série et le score. Un succès « Incollable » peut venir ensuite.                                                                                                                                                                                        |
| D18 | **Le quiz du jour n'évite pas les étapes des œuvres.** Il évite déjà celles des thèmes, où presque toutes ces questions sont rangées ; s'interdire aussi le reste viderait sa réserve.                                                                                                                                      |

### 3.3 Le quiz d'un bento

| N°  | Décision                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D19 | **Huit questions tirées au départ, propres au joueur** : jamais vues d'abord, puis l'œuvre la moins servie, pour que chaque case ait sa part. Rejouer pose d'autres questions.                    |
| D20 | **Il faut huit questions et deux œuvres**, sinon rien ne se montre : avec une seule, c'est le quiz de cette œuvre.                                                                                |
| D21 | **Une case ouvre toute son œuvre** : « Harry Potter 3 » apporte les questions de Harry Potter. Une fiche sans œuvre apporte les siennes. Jamais une question dont la réponse se lit sur une case. |
| D22 | **Le sien depuis l'onglet Quiz, celui d'un autre depuis sa page**, sous la boîte : « Le quiz de son bento ». Le bento doit être publié, comme pour le lire.                                       |
| D23 | **Un quiz de bento ne rapporte rien à son propriétaire**, et il n'en sait rien. Supprimé, le bento s'en va et la partie reste à qui l'a jouée.                                                    |

## 4. Les écrans

Planches : `~/.cache/bento-recette/c60/planches/`. « Ton bento en quiz » et la fiche avaient déjà
été montrées à Clément le 16 décembre.

| N°  | Écran               | Ce qui est neuf                                                                            | Fichiers                            |
| --- | ------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------- |
| 1   | L'onglet Quiz       | une rangée de tuiles qui défile : l'image de la fiche, l'avancée, et son bento mélangé     | `(tabs)/quiz.tsx`, `WorksShelf.tsx` |
| 2   | Toutes les œuvres   | page neuve : filtres par rayon, les siennes d'abord, deux tuiles par rangée                | `quiz/works.tsx`                    |
| 3   | La page d'une œuvre | l'image en tête, « chez 12 membres », puis le chemin des thèmes sans ses onglets de niveau | `quiz/work/[id].tsx`                |
| 4   | La fiche d'une case | une ligne, sous le texte                                                                   | `ItemSheet.tsx`                     |
| 5   | Le bento d'un autre | « Le quiz de son bento », sous la boîte                                                    | `u/[pseudo].tsx`                    |
| 6   | La fin d'une partie | l'étape suivante, sinon une autre œuvre ; « Encore une partie » pour un bento              | `QuizFinished.tsx`                  |

Image absente ou qui ne charge pas : l'initiale géante sur la couleur de la catégorie, comme
dans la boîte. Le crédit de l'image reste sur la fiche.

## 5. La base

Une migration, `20261223100000_le_quiz_d_une_oeuvre.sql`. Elle ajoute, et ne retire rien.

| Table             | Rôle                                                                           |
| ----------------- | ------------------------------------------------------------------------------ |
| `quiz_works`      | une œuvre : son nom, la fiche qui prête son image, masquée ou non              |
| `quiz_work_items` | ses fiches ; une fiche n'a qu'une œuvre                                        |
| `quiz_work_steps` | ses étapes : un rang, huit questions, la date d'une réparation                 |
| `quiz_runs`       | deux sortes de parties en plus, `work` et `bento`, et l'étape ou le bento joué |

| Porte                          | Pour                                                                       |
| ------------------------------ | -------------------------------------------------------------------------- |
| `quiz_works_home()`            | toutes les œuvres, leurs fiches, mon avancée, et le mélange de mon bento   |
| `quiz_bento(bento)`            | la carte du quiz d'un bento qu'on regarde, ou rien                         |
| `quiz_work_start(œuvre, rang)` | une étape neuve, ou la partie qu'on avait laissée                          |
| `quiz_bento_start(bento)`      | pareil pour un bento                                                       |
| `quiz_works_compose()`         | les réparations et les étapes neuves, la nuit à 2 h 40 (heure universelle) |
| `admin_quiz_works…`            | la liste, une œuvre, enregistrer, masquer                                  |

Reprises, chacune dans sa dernière version : `quiz_run_refresh` et `quiz_run_json` (65),
`quiz_carry` et `my_quiz_export` (59), `quiz_items_follow_merge` (57) pour qu'une fiche fusionnée
garde son œuvre. `quiz_home`, `quiz_start` et `quiz_answer` ne bougent pas : une 2.5.0 qui n'a pas
encore reçu la mise à jour continue comme avant.

Les trois tables sont fermées ; tout passe par les fonctions, et une réponse juste n'est jamais
envoyée avant d'avoir répondu (58-D12).

Elle suit la règle des comptes cachés (`20261222100000_comptes_caches.sql`, déjà en production) :
le quiz de leur bento n'existe que pour eux, et ils ne se comptent pas dans « chez 12 membres ».

Contrôles : `scripts/check-quiz-works-local.sql` pour les comportements, en local, et
`scripts/check-quiz-works.sql`, en lecture seule, après la mise en production.

## 6. Le back-office

Un septième onglet dans « Quiz », **« Œuvres »** :

- **la liste** : fiches, membres qui l'ont, étapes, questions, joueurs et moyenne, et l'état (« Dans
  l'app », « Trop courte », « Masquée ») ;
- **« Presque prêtes »** : les fiches sans œuvre qui ont au moins quatre questions, pour savoir quoi
  écrire ou quoi réunir ;
- **une œuvre** : son nom, ses fiches à ajouter ou retirer, celle qui prête son image, ses étapes en
  lecture, « Masquer dans l'app ». Pas de construction à la main.

Changer les fiches refait les étapes à partir de la fin, jusqu'à la dernière jouée : la page le dit
avant d'enregistrer. Deux personnes sur la même œuvre ne s'écrasent pas (`revision`).

Claude a les mêmes gestes ([66](./UX-66-MCP-ADMIN.md)) : `oeuvres_quiz`, `enregistrer_oeuvre_quiz`, et
`oeuvres` parmi les interrupteurs.

## 7. La livraison, sans passer par les stores

| Besoin               | Vérifié le 17 décembre                                                            |
| -------------------- | --------------------------------------------------------------------------------- |
| Module natif neuf    | aucun : images, sons, vibrations et feuilles sont déjà dans les versions 25 et 23 |
| Autorisation neuve   | aucune                                                                            |
| Lien qui ouvre l'app | `/quiz` est déjà déclaré sur Android, et se règle sur le site pour iPhone         |
| Version visée        | 2.5.0 (`runtimeVersion` suit la version de l'app)                                 |

Donc une mise à jour à distance suffit, **pour les téléphones en 2.5**. Un téléphone resté en
2.0.0 l'aura en passant à la 2.5. Le web suit à la fusion.

L'ordre :

1. fusion sur `main`, interrupteur éteint : le site, la version web et le back-office suivent ;
2. migration en production, puis le rangement des 36 œuvres, sur l'accord de Clément ;
3. **la 2.5 acceptée par Apple et Google**, la mise à jour à distance. Pas avant : elle arriverait
   sur les téléphones des examinateurs, qui jugent ce qu'on leur a envoyé ;
4. Clément allume.

## 8. Contrôles

- La base : droits, une réponse jamais envoyée trop tôt, deux téléphones en même temps, fusion de
  deux comptes, fiche fusionnée, question retirée en cours de partie, série validée.
- Aucun écran ne bouge interrupteur éteint, au pixel, sur iPhone, Android et web.
- Une 2.5.0 sans la mise à jour, face à la base neuve.
- Petit iPhone, texte à 200 %, lecteur d'écran, thème sombre, image absente, hors ligne.
- La mise à jour exacte essayée sur une vraie 2.5.0 avant l'envoi.

## 9. Après

Le succès « Incollable » (D17), et les œuvres presque prêtes à compléter : Amixem, Titanic et
Feldup n'ont besoin que d'une question.

## 10. État

**En service depuis le 18 décembre 2026 au matin**, la 2.5 étant servie par les deux stores :
PR #225 fusionnée, migration jouée en production (les 29 fonctions identiques à celles du banc),
36 œuvres rangées, dix contrôles bons, mise à jour à distance envoyée aux téléphones en 2.5.0
(paquet essayé avant sur un iPhone simulé, empreintes identiques une fois en ligne), puis
interrupteur allumé.

Codé et recetté le 17 décembre, sur le Mac :

| Contrôle                                                    | Résultat                                           |
| ----------------------------------------------------------- | -------------------------------------------------- |
| La base (`check-quiz-works-local.sql`)                      | 102 tenus sur 102 ; 75 pannes glissées, 75 vues    |
| Quiz, réserve, série, fréquentation, capsules, succès       | tenus sur la base neuve                            |
| Récupération et réclamation d'un compte, codes, événements  | tenus                                              |
| Essais de l'app et du back-office                           | 2 020 sur 2 020, 824 sur 824                       |
| Parties jouées jusqu'au bout, iPhone, Android et navigateur | étape, rattrapage, quiz de son bento et d'un autre |
| Interrupteur éteint, l'app d'avant face à la neuve          | 14 écrans sur iPhone, 20 sur Android, aucun écart  |
| L'app d'avant face à la base neuve, interrupteur allumé     | quiz du jour et étape d'un thème, normaux          |
| Sombre, texte à 200 %, hors ligne, image absente            | corrects                                           |
| Mise en service répétée sur une base neuve                  | 0,1 s de migration, 1,3 s de rangement             |

En production : 132 fiches, 36 œuvres, 33 jouables, 57 étapes. Amixem, Titanic et Hans Zimmer
attendent une ou deux questions de plus.

La recette a trouvé et corrigé trois défauts d'affichage : le retour s'écrivait sur la puce de
l'œuvre en défilant, le trait entre deux étapes manquait son but en texte agrandi (thèmes
compris), l'image d'une œuvre perdait ses coins arrondis sur ordinateur.

Pas encore fait : le lecteur d'écran sur un vrai téléphone, et la mise à jour exacte sur une
vraie 2.5.0, qui se joue au moment de l'envoi (§7).
