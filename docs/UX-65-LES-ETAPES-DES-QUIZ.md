# Chantier 65 · Les étapes des quiz

> Plan écrit le 17 décembre 2026, à partir du code fusionné le jour même (`09cdd356`) et des
> 830 questions prêtes de la réserve. Demandé par Clément : « Revoir un peu l'organisation des
> quiz, notamment côté back-office ». D1 à D4 sont tranchées par lui le jour même, les autres
> sont prises à l'option recommandée, **à relire**.
>
> **Écrit et recetté en local le jour même** : la base, le remplissage, le back-office et
> l'app (§7). **En service le 17 décembre 2026 à 16 h 05, quiz éteints** : PR #219 fusionnée,
> migration jouée avec 103 étapes, 61 en ligne, 40 programmées et 2 brouillons.
>
> Suite du [58](./UX-58-LES-QUIZ.md), dont les décisions s'écrivent ici « 58-D1 » à « 58-D23 ».
> Les quiz ne sont pas encore allumés en production : personne n'a joué, rien n'est à convertir.

---

## 1. Ce qui manque

| Demandé                          | Aujourd'hui                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------- |
| La liste des questions           | Là : onglets « À relire » et « La réserve »                                   |
| La liste des thèmes              | Là : onglet « Thèmes »                                                        |
| La liste des étapes d'un thème   | Impossible : la base compte « une étape pour huit questions » (58-D4)         |
| Construire une étape             | Impossible : les huit questions sont tirées au hasard à chaque départ (58-D3) |
| Programmer la sortie d'une étape | Impossible : une étape n'existe pas                                           |
| Programmer la sortie d'un thème  | Impossible : il s'ouvre et se ferme à la main, sur le moment                  |

Une seule cause : **une étape n'est écrite nulle part**. Le chantier en fait un objet, avec un
nom, huit questions et une date.

## 2. Décisions

### 2.1 Tranchées par Clément le 17 décembre 2026

| N°  | Décision                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Une étape a huit questions fixes, les mêmes pour tout le monde.** « Rejouer » repose les mêmes. Remplace 58-D3, 58-D4 et la deuxième moitié de 58-D5.                    |
| D2  | **Trois étapes par niveau au lancement** dans les huit thèmes ouverts, soit 61 étapes et deux heures de jeu. Le reste est préparé et sort trois par trois, chaque semaine. |
| D3  | **Une étape peut porter un nom**, facultatif : « Étape 4 · La Terre du Milieu ». Sans nom, elle garde son numéro.                                                          |
| D4  | **Les joueurs voient ce qui arrive, avec la date** : la prochaine étape au bout du chemin, le prochain thème sous les thèmes.                                              |

### 2.2 Prises à l'option recommandée

| N°  | Décision                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D5  | **Une question ne sert que dans une seule étape.** La réserve remplit alors 103 étapes : 61 au lancement, 42 ensuite. Il reste 6 questions libres.                                                                                                                                                                                                                                                                |
| D6  | **Claude remplit les 103 étapes**, l'équipe les change quand elle veut. Dans une étape : jamais deux fois la même réponse, deux questions au plus sur la même œuvre.                                                                                                                                                                                                                                              |
| D7  | **L'ordre des étapes est celui des dates.** La première sortie est l'étape 1. Pas de rangement à part, donc pas d'étape 5 sortie avant l'étape 4.                                                                                                                                                                                                                                                                 |
| D8  | **Trois états** : brouillon (pas de date), programmée (date à venir), en ligne. Il faut huit questions prêtes pour donner une date.                                                                                                                                                                                                                                                                               |
| D9  | **Une étape déjà jouée garde sa place.** On change son nom et ses questions, on ne la retire plus et on ne la déplace plus : l'avancée des joueurs en dépend. Tant que personne n'y a joué, tout est possible.                                                                                                                                                                                                    |
| D10 | **Une question retirée de la réserve est remplacée toute seule** par une question libre du même thème et du même niveau, et l'étape le dit au back-office. S'il n'y en a aucune, l'étape se joue à sept et passe dans « À trancher ».                                                                                                                                                                             |
| D11 | **Un thème s'ouvre à une date**, ou tout de suite. Il faut trois étapes qui seront sorties ce jour-là (58-D6 tient toujours).                                                                                                                                                                                                                                                                                     |
| D12 | **Sorties le jeudi à 18 h**, heure de Paris. Le lundi a déjà le bento à compléter : la semaine a deux rendez-vous. La date et l'heure se changent au cas par cas.                                                                                                                                                                                                                                                 |
| D13 | **Plus de limite de dix étapes par niveau** : elle servait à un calcul qui disparaît.                                                                                                                                                                                                                                                                                                                             |
| D14 | **« Nouvelle étape » sur la carte d'un thème** pendant sept jours après une sortie, tant que le joueur ne l'a pas commencée. Sans cela, il faudrait ouvrir chaque thème pour s'en rendre compte. Le thème s'ouvre alors sur le niveau de la nouvelle étape, si elle est la prochaine à jouer. Aucune notification.                                                                                                |
| D15 | **Le quiz du jour évite les questions des étapes en ligne** et de celles qui sortent dans les quinze jours. Il en reste environ 260 au départ, un bon mois. Plus les étapes sortent, moins il en reste : ensuite il reprend la question vue depuis le plus longtemps, sauf si la réserve a grandi.                                                                                                                |
| D16 | **Composer, c'est aussi piocher dans une étape pas encore sortie.** Comme tout est déjà rangé, les questions d'un même sujet sont dispersées. En prendre une l'échange avec celle qu'elle remplace, si celle-ci va dans l'autre étape ; sinon une question libre la remplace ; sinon l'autre étape redevient un brouillon. Le back-office le dit avant. Une question d'une étape déjà en ligne reste où elle est. |

### 2.3 Ce que ça change pour le joueur

- Rejouer une étape est plus facile : ce sont les mêmes questions. Le meilleur score reste celui
  affiché, et les réponses sont toujours mélangées.
- Deux amis peuvent comparer leur score sur la même étape.
- Une question déjà vue dans le quiz du jour peut revenir dans une étape, plus tard. Avec un
  tirage par joueur, la base l'évitait. D15 l'espace, sans l'empêcher.

### 2.4 Écarté

- **Construites et automatiques mélangées.** La liste montrerait des étapes sans pouvoir dire ce
  qu'elles contiennent.
- **Des dates calculées par la base** (« trois par semaine, toute seule »). Une date posée se lit,
  se change et s'annonce. Un calcul, non.
- **Une notification à chaque sortie.** Les réglages en ont déjà assez. À revoir si les nouvelles
  étapes passent inaperçues.
- **Une page « Calendrier » à part.** « Ce qui arrive » tient sous la liste des thèmes.

## 3. Le calendrier de départ

La réserve, sans jamais reposer une question :

| Thème           | Au lancement (doux, relevé, épicé) | Ensuite            | En tout |
| --------------- | ---------------------------------- | ------------------ | ------- |
| Cinéma          | 3, 3, 3                            | 5                  | 14      |
| Séries et télé  | 3, 3, 2                            | 5                  | 13      |
| Jeux vidéo      | 3, 3, 3                            | 4                  | 13      |
| Manga et animé  | 3, 3, 2                            | 4                  | 12      |
| Musique         | 3, 3, 3                            | 3                  | 12      |
| Livres et BD    | 3, 3, 1                            | 2                  | 9       |
| Internet        | 3, 3, 2                            | 1                  | 9       |
| Emojis          | 3, 0, 0                            | 0                  | 3       |
| Années 80 et 90 | fermé                              | 7 à l'ouverture, 3 | 10      |
| Frissons        | fermé                              | 6 à l'ouverture    | 6       |
| Voix françaises | fermé                              | 2                  | 2       |
| **Total**       | **61**                             | **42**             | **103** |

**Onze jeudis d'affilée** : neuf avec trois nouvelles étapes, un pour l'ouverture d'Années 80 et
90, un pour celle de Frissons, deux semaines plus tard (R42). Si les quiz s'allument avant le
7 janvier, cela mène au 18 mars 2027.

Voix françaises n'a que deux étapes sans doublon : il lui en manque une pour s'ouvrir. Cosplay,
Résumé absurde et Qui a dit ? n'en ont aucune.

**Après le 18 mars, il faut de nouvelles questions.** La réserve en a 571 pas encore vérifiées :
huit de plus dans un thème et un niveau, c'est une étape de plus. Le back-office prévient quand il
reste moins de quatre semaines d'avance (§5.1).

## 4. La base

Une migration, `20261220100000_les_etapes_des_quiz.sql`.

### 4.1 Les tables

- **`quiz_steps`** : thème, niveau, nom facultatif (40 signes au plus), `question_ids` (huit au
  plus, sans doublon), `released_at` (vide : brouillon), qui l'a changée, révision, dernière
  réparation automatique. Fermée à tous : seules les portes y touchent.
- **`quiz_themes.opens_at`** remplace `is_open` : vide, fermé ; passée, ouvert ; à venir,
  programmé. Les huit thèmes ouverts gardent leur date d'ouverture.
- **`quiz_runs.step`** n'a plus de plafond à dix.

Le numéro d'une étape est son rang par date dans son thème et son niveau. D9 garantit qu'il ne
bouge pas sous une étape jouée : la base refuse une date passée, et refuse de retirer ou de
déplacer une étape qui a des parties.

### 4.2 Les portes

| Porte                                                                                | Ce qu'elle fait                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `quiz_home()`                                                                        | Compte les étapes en ligne au lieu de diviser par huit. **Garde le même format** et ajoute : le nom des étapes, la prochaine (numéro, nom, jour), « nouvelle étape » par thème et par niveau, le jour du prochain thème. Une app qui ne les connaît pas joue quand même. |
| `quiz_start()`                                                                       | Prend les huit questions de l'étape au lieu de les tirer. Refuse une étape pas encore sortie, même en devançant l'app. La partie porte le nom de son étape.                                                                                                              |
| `quiz_run_refresh()`                                                                 | Une question retirée en pleine partie est remplacée par celle de l'étape réparée.                                                                                                                                                                                        |
| `quiz_pick()`                                                                        | Le quiz du jour évite les étapes (D15).                                                                                                                                                                                                                                  |
| `admin_quiz_board()`                                                                 | **Neuve.** Les thèmes avec leurs comptes, et tout ce qui arrive, étapes et thèmes, par date.                                                                                                                                                                             |
| `admin_quiz_theme(clé)`                                                              | **Neuve.** Un thème : ses étapes par niveau, leur état, joueurs et score moyen, questions libres.                                                                                                                                                                        |
| `admin_quiz_theme_open(clé, quand, date)`                                            | **Neuve.** Ouvre un thème, tout de suite ou à une date, ou le ferme. Remplace `admin_quiz_theme_save()`.                                                                                                                                                                 |
| `admin_quiz_step(id)`                                                                | **Neuve.** Une étape et ses questions.                                                                                                                                                                                                                                   |
| `admin_quiz_step_search(…)`                                                          | **Neuve.** Les questions à choisir : les libres d'abord, puis celles des étapes à venir, avec ce que les prendre change là-bas.                                                                                                                                          |
| `admin_quiz_step_create`, `…_questions`, `…_fill`, `…_name`, `…_release`, `…_delete` | **Neuves.** Construire, remplir, nommer, dater, retirer. Chacune demande la révision lue : deux personnes sur la même étape ne s'écrasent pas.                                                                                                                           |
| `admin_quiz_releases_shift(semaines, qui)`                                           | **Neuve.** Décale tout ce qui n'est pas encore sorti.                                                                                                                                                                                                                    |

`quiz_draw()` et `quiz_theme_steps()` disparaissent.

### 4.3 Ce que la base garantit

- Aucune étape, aucun nom, aucune question d'une étape à venir ne sort avant sa date, sauf le nom
  et la date de la toute prochaine.
- Une étape datée a toujours huit questions au moment où on la date.
- Une étape jouée garde son numéro pour toujours.
- À minuit comme à 18 h, rien à lancer : c'est la date qui ouvre.

## 5. Le back-office

Cinq planches, gardées hors du dépôt parce qu'elles montrent de vraies questions :
`~/.cache/bento-recette/c65/planches`.

### 5.1 « Thèmes », la liste

Les colonnes de questions laissent la place à ce qu'on pilote : étapes en ligne, programmées,
brouillons, prochaine sortie, et l'état dans l'app (« Ouvert », « Ouvre le jeudi 14 janvier »,
« Fermé »). Toucher un thème ouvre sa page.

Dessous, **« Ce qui arrive »** : les sorties par semaine, étapes et thèmes ensemble. Une semaine
vide se voit. « Tout décaler d'une semaine » pour un lancement qui glisse. Quand il reste moins de
quatre semaines d'avance, la page le dit. Un thème qui ouvrirait avec moins de trois étapes aussi.

« Les œuvres » passe dans La réserve, où l'on s'occupe des questions.

### 5.2 La page d'un thème

Trois colonnes, doux, relevé, épicé. Dans chacune, les étapes dans l'ordre : numéro, nom, état,
date, et une fois en ligne le nombre de joueurs et le score moyen. En bas de colonne : « Construire
une étape », et les questions encore libres (« Aucune libre : huit nouvelles feraient une étape »).

En haut : ouvrir, programmer l'ouverture, fermer.

### 5.3 Construire une étape

À gauche, les huit places. Chacune montre la question, sa bonne réponse, et « Changer »,
« Retirer », monter, descendre. « Compléter les places vides » remplit le reste d'un coup.

À droite, le nom, la sortie (« Brouillon », « À une date », « Maintenant »), et la ligne telle que
le joueur la verra.

Chaque changement de question s'enregistre aussitôt, avec « Annuler », comme dans Quiz du jour.

**Choisir une question** s'ouvre sur les questions libres du thème et du niveau, avec une recherche
par énoncé, réponse ou œuvre : c'est ainsi qu'on fait une étape sur un sujet. Celles d'une étape à
venir se prennent aussi, avec ce que cela change là-bas (D16), en rouge quand cette étape perdrait
sa date. Celles d'une étape en ligne se montrent sans pouvoir se prendre.

### 5.4 Droits et journal

Toute l'équipe, comme le reste des quiz. Construire, programmer, retirer une étape, ouvrir et
fermer un thème s'écrivent dans le journal.

## 6. L'app

| Écran              | Changement                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Un thème           | « La Terre du Milieu », et dessous « Étape 4, 8 questions ». Sans nom, « Étape 4 » et « 8 questions », comme avant. Au bout du chemin, la prochaine, un calendrier à la place du cadenas : « Étape 5, jeudi 4 février ». |
| Les thèmes         | « Années 80 et 90 », « Ouvre le jeudi 14 janvier. » « Nouvelle étape » sur la carte (D14).                                                                                                                               |
| La fin d'une étape | « La Terre du Milieu. L'étape 5 est ouverte. » Après la dernière sortie : « La suite arrive le jeudi 4 février. », et un autre niveau à jouer.                                                                           |

Rien de natif. Une version plus ancienne joue les mêmes étapes, sans les noms ni les dates : les
versions iOS 24 et Android 22, déjà faites, restent un repli valable. Dans l'autre sens, l'app
d'après lit la base d'avant : pas de nom, pas de date, « Le prochain thème ouvre bientôt. »

Le nom ne se montre pas pendant la partie, où l'en-tête est déjà pris par la croix, l'avancée et
le compte.

## 7. Contrôles

Faits en local le 17 décembre 2026, sur une base à part portant les 830 questions prêtes.

- **La base** : `check-quiz-local.sql`, 271 contrôles, rejoués deux fois. Chacun est éprouvé : 91
  pannes volontaires, une règle cassée à la fois, toutes vues. `check-quiz.sql`, en lecture
  seule, rend dix verdicts en production. Les contrôles de la série, de la réserve, des capsules,
  des succès et des réponses passent toujours.
- **Le remplissage** : 103 étapes, 824 questions, aucune en double, aucune réponse répétée dans
  une étape, trois par niveau au lancement. Il refuse de tourner si un thème de départ est fermé.
- **Le back-office** : construire, remplir, choisir, nommer, dater, décaler, annuler, retirer,
  ouvrir et fermer un thème ; deux personnes en même temps ; une question écartée ; une adresse
  inventée ; la base d'avant. À 1440 et à 375 points, sans erreur ni débordement.
- **L'app** : iPhone, Android et web, en clair et en sombre, en grande taille de texte, de 320 à
  1440 points de large ; avec et sans nom, avec et sans suite, avant et après une sortie, en
  avançant l'horloge de la base.
- **Les deux ensemble** : une étape construite au back-office, nommée, mise en ligne, puis jouée.
- **L'app d'avant** joue les quatre étapes d'un niveau sur la nouvelle base, sans rien d'anormal.

Reste à voir sur de vrais téléphones.

## 8. Lots

Les quatre sont écrits, d'une traite, le 17 décembre 2026. Reste la mise en service (§9).

| Lot | Contenu                                                                                     | Ce que Clément peut essayer     |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | **La base** : étapes, dates, portes, réparation, et leurs contrôles. Le remplissage des 103 | rien, un compte rendu           |
| 2   | **Le back-office** : la liste, la page d'un thème, construire une étape, « Ce qui arrive »  | la page, en captures            |
| 3   | **L'app** : noms, dates, « Nouvelle étape »                                                 | les écrans                      |
| 4   | **La recette d'ensemble** et la mise en service                                             | construire une étape et y jouer |

## 9. Mise en service

À faire **avant d'allumer les quiz** : ensuite, des parties auraient été jouées sur des étapes
tirées au hasard.

1. Fusionner. Le back-office et la version web se mettent à jour, quiz éteints.
2. Jouer la migration sur « My Bento Pop », puis le remplissage, refait à partir d'une lecture de
   la réserve du jour, puis les contrôles.
3. Les versions iOS 25 et Android 23, qui emportent aussi les chantiers 63 et 64.
4. Relire au back-office les premières étapes et le calendrier. Décaler d'une semaine si besoin.
5. Clément allume les quiz quand il veut.

**Repli** : si le chantier n'était pas prêt à temps, la 2.5 part quand même, quiz éteints ou
allumés plus tard. Rien dans l'envoi aux stores n'en dépend.
