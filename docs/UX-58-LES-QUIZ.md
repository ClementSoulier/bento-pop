# Chantier 58 · Les quiz

> Spécification écrite le 16 décembre 2026, à partir du code de la branche
> `feat/ux-57-reserve-de-questions`, des 830 questions prêtes de la réserve et de totaux
> lus en production, en lecture seule. Clément a tranché D1, D2, D11 et D14 le jour même.
> **Les six lots sont écrits et contrôlés**, les cinq premiers le 16 décembre, la recette
> d'ensemble dans la nuit du 16 au 17, sur une base locale à part (§6, §9.1 à §9.3). Reste
> l'essai sur de vrais téléphones.
>
> **Les écrans** : une page privée, [Les quiz, le plan en
> images](https://claude.ai/artifact/GmFqsXFzf1pDR2BCGQ1mv5).
>
> Deuxième chantier de la [feuille de route des quiz et de la
> série](./ROADMAP-3-0-QUIZ-ET-SERIE.md), dont les décisions s'écrivent ici « R1 » à
> « R44 ». Celles du [57](./UX-57-RESERVE-DE-QUESTIONS.md) s'écrivent « 57-D1 » à
> « 57-D21 ».
>
> Prévu éteint jusqu'au 59, pour allumer les quiz et la série le même jour. **Le 16 décembre au
> soir, Clément a proposé de les faire partir avec la 2.5** si la recette était concluante. Elle
> l'est, et il a donné son accord le 17 au matin : on suit le §11.1.

---

## 1. Intention

Donner à chaque membre de quoi jouer deux minutes tous les jours, et une demi-heure
quand il en a envie.

Le 58 apporte tout ce qui se joue : l'onglet Quiz, le quiz du jour, les thèmes, l'écran
de question, les sons, et « Signaler cette question ». Le 59 ajoutera la série par-dessus,
le 60 le quiz des œuvres de son bento, le 61 celui d'un épisode.

## 2. Ce qui est vrai aujourd'hui

### 2.1 Ce que la réserve permet

Compté le 16 décembre sur les 830 questions prêtes. Une étape demande huit questions.

| Thème           | Faciles | Moyennes | Difficiles | Étapes, dix au plus par niveau |
| --------------- | ------- | -------- | ---------- | ------------------------------ |
| Cinéma          | 138     | 103      | 39         | 24                             |
| Années 80 et 90 | 85      | 61       | 29         | 20                             |
| Séries et télé  | 63      | 58       | 21         | 16                             |
| Jeux vidéo      | 60      | 49       | 30         | 16                             |
| Musique         | 43      | 60       | 32         | 16                             |
| Manga et animé  | 62      | 52       | 22         | 15                             |
| Livres et BD    | 39      | 41       | 10         | 10                             |
| Internet        | 31      | 37       | 21         | 9                              |
| Frissons        | 26      | 30       | 10         | 7                              |
| Emojis          | 28      | 6        | 0          | 3                              |
| Voix françaises | 7       | 17       | 15         | 3                              |
| Cosplay         | 5       | 11       | 3          | 1                              |
| Résumé absurde  | 12      | 4        | 0          | 1                              |
| Qui a dit ?     | 5       | 5        | 0          | 0                              |

Trois conséquences :

- **Du facile au difficile sur un seul chemin ne marche pas.** En Cinéma, la première
  question difficile n'arriverait qu'à la trentième étape.
- **Les mêmes questions servent à plusieurs thèmes** : 179 sont dans deux rayons ou plus,
  et un angle ne contient que des questions déjà rangées ailleurs. Des étapes fixes
  reposeraient la même question d'un thème à l'autre.
- **Le quiz du jour tient.** Avec une question par rayon chaque jour, le rayon le plus
  court, Internet, dure 89 jours.

Sur les 830, 595 ont une phrase à lire après la réponse, 34 des emojis, et 47 une réponse
de plus de 28 signes, qui demande la mise en liste.

### 2.2 Qui joue

Entre 9 et 16 membres ouvrent l'app chaque semaine
([56, §2.3](./UX-56-MESURER-LE-RETOUR.md)). Tout ce qui attend « beaucoup de monde » doit
donc marcher avec dix personnes : le seuil des signalements, le vrai niveau d'une
question, les comparaisons entre membres.

La base pèse 29 Mo, sur les 500 du plan gratuit.

### 2.3 Dans le code

| Besoin                               | Ce qui existe                                                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| La barre d'onglets                   | `tab-items.ts` et `tab-routes.ts` ; l'onglet Collection a déjà pris la place de Notifs par un interrupteur   |
| Une icône de plus dans La table      | `useTableBell` pour la cloche, avec sa bulle montrée une fois                                                |
| Ce qui mène à Trouver                | l'onglet, « Trouver des comptes » dans La table, « Dans 9 autres bentos » sur la fiche d'une case            |
| Un écran plein, monté par le bas     | l'ouverture d'une capsule, refermée par sa croix                                                             |
| Une feuille de signalement           | `app/report.tsx` : des motifs, un détail facultatif, un merci                                                |
| Un interrupteur                      | `app_config`, lu avec ses colonnes récentes retirées une à une sur une vieille base                          |
| Le son                               | `expo-audio`, déjà là pour les podcasts ; son réglage est commun à toute l'app                               |
| Les vibrations                       | `src/lib/haptics.ts`                                                                                         |
| Un compte sans pseudo, et sur le web | `needAccount()` crée le compte au premier geste qui en a besoin                                              |
| Un compte repris par un code         | `carry_account_rows` porte ce qui tient au compte                                                            |
| Un lien qui ouvre l'app              | `app.json` pour Android, `apple-app-site-association` pour l'iPhone, à compléter avec une version des stores |

## 3. Décisions

D1, D2, D11 et D14 sont tranchées par Clément le 16 décembre 2026. Les autres sont
prises à l'option recommandée, **à relire**.

**Changé le 17 décembre par le [chantier 65](./UX-65-LES-ETAPES-DES-QUIZ.md)**, avant que
personne n'ait joué : une étape a huit questions fixes, les mêmes pour tout le monde, choisies
au back-office et sorties à une date. D3 et D4 ne valent plus ; de D5, « Rejouer » repose les
mêmes questions. Les thèmes s'ouvrent eux aussi à une date (D2).

### 3.1 Les thèmes

| N°  | Décision                                                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Trois niveaux dans chaque thème : doux, relevé, épicé.** On choisit son piment en entrant, et on peut commencer par l'épicé. Dans un niveau, les étapes s'ouvrent dans l'ordre (R26).                                                        |
| D2  | **Huit thèmes ouverts le premier jour** : les sept rayons et Emojis. Années 80 et 90, Frissons et Voix françaises gardés pour en ouvrir un par quinzaine.                                                                                      |
| D3  | **Les questions d'une étape sont tirées pour chaque membre**, au moment où il la commence : d'abord celles qu'il n'a jamais vues, puis ses ratées d'au moins trois jours, puis les plus anciennes, donc ses réussies d'il y a longtemps (R27). |
| D4  | **Le nombre d'étapes se calcule** : une pour huit questions prêtes, dix au plus par niveau. Il suit la réserve sans que personne y touche. Un niveau sans huit questions ne se montre pas.                                                     |
| D5  | **Finir suffit pour ouvrir la suivante**, quel que soit le score. « Rejouer » tire d'autres questions, et garde le meilleur score.                                                                                                             |
| D6  | **Un thème s'ouvre à partir de trois étapes.** Cosplay, Résumé absurde et Qui a dit ? attendent des questions.                                                                                                                                 |

### 3.2 Le quiz du jour

| N°  | Décision                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D7  | **Une question par rayon, plus une d'un angle** (emojis, années 80 et 90, frissons, à tour de rôle). Quatre douces, trois relevées, une épicée, dans cet ordre : tout le monde démarre bien, et le sans-faute se mérite.                                                                                                       |
| D8  | **Composé sept jours d'avance**, toutes les heures, pour que l'équipe puisse le lire et le changer. S'il manquait un matin, il se compose à la première ouverture : jamais de jour vide (R18). Aucune question déjà sortie dans les 60 jours, jamais deux fois la même œuvre, et un thème ne tire pas une question qui arrive. |
| D9  | **Une seule partie par jour**, reprise où on l'a laissée. Commencé avant minuit, il se finit après, et garde sa date. Celui d'hier ne se joue plus.                                                                                                                                                                            |
| D10 | **Si une question sort de la réserve dans la journée**, une autre du même rayon et du même niveau prend sa place pour ceux qui n'y sont pas encore arrivés.                                                                                                                                                                    |
| D11 | **« Partager mon score »** à la fin : un message sans aucune réponse, un onigiri par bonne réponse, des baguettes pour une rattrapée, et l'adresse `bento-pop.com/quiz`. Pour le quiz du jour seulement, le seul que tout le monde a en commun.                                                                                |

### 3.3 Jouer

| N°  | Décision                                                                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D12 | **La base corrige** ; la bonne réponse n'arrive qu'après le toucher. La case touchée réagit tout de suite, son et vibration compris. Le verdict doit venir en moins de 300 millièmes de seconde en 4G, mesuré au lot 4.                      |
| D13 | **Quitter ne demande rien** : chaque réponse est gardée au fur et à mesure, la carte dit « Reprendre ». Sans réseau, la réponse touchée reste choisie et part au retour.                                                                     |
| D14 | **Une question sort toute seule des quiz à deux signalements** de deux membres différents, en attendant une décision. Dès le premier, elle est dans « À trancher », avec le motif. Trois étaient prévus avant de compter les membres (§2.2). |
| D15 | **Tout le monde joue, même sans pseudo**, sur téléphone comme dans un navigateur. Le compte se crée au premier « Jouer ». Rien n'est demandé dans ce chantier : l'adresse et la série viennent au 59.                                        |
| D16 | **Le score est celui du premier coup.** Les ratées reviennent à la fin, jusqu'à la bonne réponse (R5), sans le changer.                                                                                                                      |

### 3.4 La place dans l'app

| N°  | Décision                                                                                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D17 | **Quiz prend la place de Trouver dans la barre** (R32). Trouver devient une page, ouverte par une loupe dans La table, et une bulle le dit une fois. Jamais deux bulles ensemble : celle de la cloche passe d'abord. |
| D18 | **Sur un ordinateur, Trouver reste dans la colonne**, à côté de Quiz : la place ne manque pas.                                                                                                                       |
| D19 | **Un interrupteur, « Quiz »**, éteint au départ. Éteint, la barre et La table sont exactement celles d'aujourd'hui, et la base refuse de jouer. Aucune garde de version : rien de natif n'est nécessaire pour jouer. |
| D20 | **Le point sur l'onglet et la pastille de Compose** (R33) viennent avec la série, au 59 : compléter l'édition compte aussi, et seul le 59 le saura.                                                                  |

**Pris en écrivant le lot 3**, à relire :

- **La bulle de la loupe attend le lancement suivant** quand celle de la cloche vient de
  paraître : jamais deux explications d'affilée.
- **Un seul thème remonte en tête** de la page Quiz, le dernier joué. Les autres gardent
  l'ordre choisi au back-office.
- **Le piment montré en entrant** : celui choisi ici, sinon celui joué ici en dernier, sinon le
  dernier choisi dans un autre thème, sinon le plus doux.
- **Un thème à un seul piment** (Emojis) le dit en une ligne, sans boîte à choisir.
- **L'étape à jouer se met en vue** à l'arrivée quand elle est plus bas que l'écran, et le nom
  du thème reste alors en haut, à côté du retour.
- **Les thèmes et un thème n'ont pas la barre d'onglets**, comme les autres pages qu'on ouvre.
  Trouver en page l'a, avec l'onglet d'où l'on vient allumé : « La table », par la loupe.
- **Éteint dans la base alors que l'app le croit allumé** : « Les quiz font une pause ».
- **Trois dessins des maquettes sont devenus ceux de Phosphor** : l'épée de Manga et animé, le
  globe d'Internet, le piment.

**Pris en écrivant le lot 4**, à relire :

- **« Réponse : Un Emmy Award »** plutôt que « C'était Un Emmy Award » quand la réponse commence
  par un article, une préposition ou un verbe. « C'était Ratatouille » partout ailleurs.
- **Une longue réponse se coupe en deux lignes égales**, jamais un mot seul sur la seconde. Un
  mot de plus de treize lettres passe aussi les réponses en liste.
- **La croix est là partout**, sur l'écran des ratées et celui de fin compris : les dessins ne la
  montraient que pendant les questions.
- **Une réponse dont on n'a pas vu le bilan** (app fermée, réseau coupé) se rouvre sur ce bilan,
  pas sur la question suivante.
- **« Les réponses » rappellent la phrase** de chaque question, et s'ouvrent aussi à la fin d'une
  étape. « Fini : 7 sur 8 » rouvre l'écran de fin du quiz du jour.
- **Signaler est une feuille dans la partie**, pas une page : le clavier et le retour d'Android
  ne font jamais quitter le quiz.
- **`bento-pop.com/quiz`** propose de jouer dans le navigateur ou d'installer l'app. L'adresse
  n'ouvre pas encore l'app toute seule : c'est à la mise en service (§11).

### 3.5 Les sons

| N°  | Décision                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D21 | **« Le comptoir »** (R40) : quinze sons dans le 58, huit de plus au 59 pour la série et la capsule. Les vingt-trois pèsent 450 Ko dans l'app.                                                |
| D22 | **Ils se taisent** en mode silencieux, quand un podcast joue, ou si « Sons du quiz » est coupé. La musique du membre continue. Chaque son a sa vibration, et rien ne passe par le son seul.  |
| D23 | **Le réglage du son de l'app se prête et se rend** : le quiz pose le sien en s'ouvrant, le lecteur de podcasts reprend le sien dès qu'il joue. Un seul fichier décide, testé sans téléphone. |

**Pris en écrivant le lot 5**, à relire :

- **Quel son, quand** : le départ en ouvrant une partie ; un grain à la case touchée ; huit
  marches qui montent, une par bonne réponse d'affilée ; un bol pour une erreur, qui ramène la
  marche en bas ; un tour de page entre deux questions ; un son pour les rattrapées, un pour la
  fin, un pour le sans-faute. Une partie reprise retrouve sa marche. Un quiz déjà fini qu'on
  rouvre ne sonne pas.
- **Les vibrations** : légère à la case et à la question suivante, un peu plus au départ, douce
  pour une erreur, « réussi » pour une bonne réponse et pour le sans-faute. Elles restent
  quand les sons se taisent.
- **Le volume** est celui de la page d'écoute où Clément a choisi. Les quinze sons pèsent 278 Ko.
- **Un son en retard ne part pas** : au-delà de 0,3 seconde, il ne dirait plus rien.
- **Les sons suivent l'écran de devant.** Une page ouverte par-dessus, ou l'app quittée : ils se
  taisent, et le réglage du son revient à l'épisode en pause, qui repart du casque ou de l'écran
  verrouillé comme avant.
- **L'épisode passe toujours d'abord.** Relancé au casque en plein quiz, il reprend son réglage
  et le quiz continue sans un son.
- **Le réglage « Sons du quiz »** est dans une section « Quiz » des Réglages, gardé sur le
  téléphone, allumé au départ. Il se cache si les quiz sont éteints, ou sur une app trop
  ancienne pour les jouer (builds 15 à 19).
- **Dans un navigateur**, un site ne sait pas si le téléphone est en silencieux : sur iPhone, Safari
  les tait de lui-même, les autres non. Et rien ne sonne avant le premier toucher : c'est la
  règle des navigateurs, visible seulement pour qui ouvre l'adresse d'un quiz directement.

### 3.6 Écarté

- **Un seul chemin du facile au difficile**, et **des étapes avec un sujet** (« Les Pixar »,
  « Les méchants »). Le premier ennuie ceux qui connaissent, le second demande une centaine
  d'étapes composées puis tenues à la main. Les deux dessins restent sur la page.
- **Envoyer les réponses avec les questions.** Le verdict serait instantané même sans
  réseau, mais n'importe qui pourrait les lire, et un classement entre membres est prévu.
- **« Tu quittes ? »** Rien n'est perdu en partant.
- **« 62 % ont eu bon »** après une réponse. Avec dix joueurs, ce nombre ne voudrait rien
  dire. À revoir quand une question aura trente réponses.
- **Rejouer les quiz des jours passés.** Les thèmes sont là pour ceux qui en veulent plus.

## 4. Les écrans

Les maquettes du 57 gardent leur valeur pour l'écran de question (R35). Celles du 58 sont
sur [la page privée](https://claude.ai/artifact/GmFqsXFzf1pDR2BCGQ1mv5), et leurs sources
dans `~/.cache/bento-recette/c58/design`.

| Écran            | Ce qu'on y voit                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Quiz**         | La carte du quiz du jour : « Jouer », « Reprendre », ou « Fini : 7 sur 8 ». Puis les thèmes, celui qu'on a joué en dernier d'abord. |
| **Les thèmes**   | Les thèmes ouverts avec leur avancée, et le prochain, « bientôt ». Les rayons en couleur, les angles en noir.                       |
| **Un thème**     | Les trois piments, puis les étapes du niveau choisi. L'app se souvient du dernier piment.                                           |
| **La question**  | Le bento : la question dans la grande case, quatre réponses dessous, la barre de huit en haut.                                      |
| **Le verdict**   | « Bien vu ! » ou « C'était Tsugumi Ohba », la phrase quand il y en a une, « Question suivante », « Signaler cette question ».       |
| **On la rejoue** | Combien de questions restent à rattraper.                                                                                           |
| **Fini**         | Le score du premier coup, les huit cases, « Partager mon score » pour le quiz du jour, et de quoi enchaîner.                        |
| **Les réponses** | Les huit questions, les ratées d'abord, avec ce qu'on avait répondu et un drapeau pour signaler.                                    |
| **Signaler**     | Quatre motifs, un détail facultatif, « Envoyer ». Le lien devient « Merci, on regarde ».                                            |
| **Trouver**      | La page d'aujourd'hui, avec un retour.                                                                                              |
| **Réglages**     | Une section « Quiz », avec « Sons du quiz ».                                                                                        |

**Les états difficiles.** Réserve trop courte, quiz éteint pendant qu'on joue, question
corrigée pendant qu'on la lit, réseau coupé, app tuée au milieu d'une question, deux
téléphones sur le même compte : chacun a sa réponse dans le §5.3, et son contrôle au §9.

**Accessibilité.** Une question se lit d'un trait, les emojis à part ; les réponses sont
quatre boutons, « Sega, réponse 2 sur 4 » ; le verdict s'annonce et le lecteur d'écran s'y
pose. Le juste et le faux se disent par une coche, une croix et un mot, jamais par la
seule couleur. Le bento remonte sur un petit téléphone, les réponses passent en liste
au-delà de 28 signes ou en texte agrandi (57, §10). Sur un clavier, les touches 1 à 4
répondent et Entrée continue. Mouvement réduit : rien ne saute, rien ne glisse.

## 5. La base

Migration `apps/mobile/supabase/migrations/20261218100000_les_quiz.sql`, à jouer sur « My
Bento Pop » après celles du 56 et du 57. Elle se rejoue sans rien changer.

### 5.1 Les tables

| Table                     | Contenu                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quiz_days`               | Un jour, ses huit questions, et qui l'a composé : la base ou l'équipe                                                                              |
| `quiz_themes`             | Les thèmes : leur étiquette, ouvert ou non, leur ordre                                                                                             |
| `quiz_runs`               | Une partie, une ligne : le compte, le quiz du jour ou l'étape, les huit questions, la première réponse à chacune, les rattrapées, le début, la fin |
| `quiz_memory`             | Un compte et une question : la dernière fois, juste ou non. C'est ce qui permet D3                                                                 |
| `quiz_tallies`            | Une question : combien l'ont vue pour la première fois, combien ont eu juste. Jamais qui                                                           |
| `quiz_reports`            | Un signalement : le compte, la question, le motif, le mot, la date, et quand l'équipe l'a réglé. Un seul par compte et par question                |
| `app_config.quiz_enabled` | L'interrupteur                                                                                                                                     |

Une partie tient sur une ligne au lieu de huit. Vingt membres qui jouent dix quiz par
jour, ce qui serait beaucoup, ajoutent une trentaine de Mo par an.

Les tables suivent le compte, pas le profil, puisqu'on joue sans pseudo : supprimer le
compte les emporte, et `carry_account_rows` les porte quand un membre récupère le sien.

### 5.2 Les portes

Aucune table n'est ouverte à l'app. Six fonctions, et rien d'autre :

| Fonction         | Ce qu'elle rend                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `quiz_home`      | L'état du quiz du jour et l'avancée dans les thèmes. La seule qui répond sans compte, pour une page ouverte dans un navigateur |
| `quiz_start`     | Une partie neuve ou celle qu'on avait commencée : les huit questions, leurs quatre réponses mélangées, **jamais la bonne**     |
| `quiz_answer`    | Juste ou non, la bonne réponse, la phrase, et le score quand c'est fini                                                        |
| `quiz_review`    | Une partie et ses réponses, pour les revoir                                                                                    |
| `quiz_report`    | Le signalement. Vingt par jour et par compte au plus                                                                           |
| `my_quiz_export` | Les parties, les réponses données et les signalements, pour « Exporter mes données » (§7)                                      |

Un refus attendu se rend en clair (`quiz_closed`, `quiz_step_locked`, `quiz_theme_closed`,
`quiz_empty`, `quiz_run_not_found`, `quiz_report_unseen`, `quiz_report_too_many`), pour que
l'app en fasse une phrase.

Les tables sont fermées au back-office aussi : il passe par des fonctions qui rendent des
totaux, jamais un compte.

### 5.3 Ce que la base garantit

- **Une seule première réponse par question.** La même réponse envoyée deux fois, après une
  coupure ou depuis deux téléphones, rend le même verdict et ne compte qu'une fois.
- **L'ordre des réponses ne bouge pas** dans une partie, même reprise le lendemain.
- **Une question corrigée pendant qu'on la lit** : si la réponse touchée n'existe plus, la
  base rend la nouvelle version et rien n'est compté.
- **Une question sortie de la réserve** est remplacée dans les parties qui ne l'ont pas
  encore posée (D10). S'il n'y a aucune remplaçante, la partie se joue avec une question de
  moins. Ratée puis retirée, elle ne se rattrape pas et ne bloque pas la fin.
- **On signale une question à laquelle on a répondu**, une fois par compte. Une décision de
  l'équipe règle les signalements en attente ; changer le seul niveau n'en est pas une.
- **La bonne réponse ne sort que pour une question déjà répondue**, même en appelant les
  fonctions à la main. Contrôlé par un test qui essaie.
- **Le quiz du jour est le même pour tous**, à la minute près, à l'heure de Paris.

### 5.4 Ce qui change ailleurs

- **La fréquentation (56)** : finir un quiz compte comme un geste du jour. La date s'écrit à
  la fin de la partie, sans toucher au relevé horaire du 56.
- **Le récap Discord** gagne une ligne quand les quiz sont allumés : « Quiz finis : 9, dont 6
  quiz du jour (6,4 sur 8 en moyenne) ».
- **Un compte récupéré (50)** emporte ses parties, ce qu'il a déjà vu et ses signalements.

## 6. Le back-office

La page « Quiz » du 57 gagne deux onglets, et « À trancher » les signalements.

| Endroit           | Ce qu'on y fait                                                                                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Quiz du jour**  | Lire les sept jours qui viennent, changer une question, ou choisir les huit d'une date. Celui du jour dit combien l'ont fini et la moyenne. Celui en cours ne change plus que pour retirer une question fausse. |
| **Thèmes**        | Ouvrir, fermer, ranger. Pour chacun, le nombre de questions par niveau et d'étapes. « Pas encore assez de questions » sous trois étapes.                                                                        |
| **À trancher**    | Une question signalée y arrive avec ses motifs et leur nombre, jamais le nom des membres. On corrige, on la remet en service, ou on l'écarte.                                                                   |
| **La réserve**    | Le vrai niveau : après trente premières réponses, la page propose de changer celui qui ne colle pas. Trois réussites sur quatre ou plus, doux ; moins de deux sur cinq, épicé.                                  |
| **Configuration** | L'interrupteur « Quiz ».                                                                                                                                                                                        |

Chaque geste passe par `requireAdmin()` et entre au journal.

**Ce que le lot 2 a précisé** :

- **Un premier signalement suffit pour arriver dans « À trancher »** (D14). La question est
  encore dans les quiz, et la page le dit. Deux signalements : elle en est sortie. Claude n'y
  propose rien, donc la touche Entrée ne décide pas : on garde, on modifie ou on écarte.
- **« Annuler » remet aussi les signalements en attente.** Sans ça, une erreur de clic les
  faisait disparaître.
- **Quiz du jour** : chaque changement est enregistré aussitôt, avec « Annuler ». « Changer »
  propose d'abord le même rayon et le même niveau, et prévient quand une question est sortie il
  y a moins de 60 jours, est déjà prévue, ou répète une œuvre ou une réponse du même quiz. Deux
  admins sur le même jour : le second est prévenu, rien n'est écrasé.
- **« Thèmes » remplace « Le rangement »** du 57 : le compte des questions y est, avec les
  étapes. La liste des œuvres est restée dessous.
- **Doux, relevé, épicé** et leurs piments partout, à la place des niveaux 1, 2 et 3.
- L'ordre des thèmes se change par deux flèches, sur un écran de tablette ou plus large.
- Les icônes des thèmes du back-office sont dessinées pour lui. Celles de l'app, au lot 3.
- Tant que la migration du 58 n'est pas jouée, ces onglets disent « Pas encore en service » et
  le reste de la page marche comme avant.

Deux portes de plus dans la base pour ça, réservées au back-office : `admin_quiz_day_search`
et `admin_quiz_reports_reopen`.

## 7. La confidentialité

Une donnée neuve est gardée : les quiz joués, la première réponse à chaque question, et les
signalements.

- **Politique de confidentialité**, en ligne avant la migration : ce qui est gardé, pour
  quoi (reprendre sa partie, ne pas reposer la même question, corriger le niveau des
  questions), combien de temps (tant que le compte existe).
- **« Exporter mes données »** gagne les quiz joués, les scores et les signalements.
- **Supprimer son compte** les efface. Restent les compteurs de `quiz_tallies`, qui ne
  disent pas qui a répondu.
- **Sur le téléphone** restent le choix des sons, le dernier piment et une réponse que le
  réseau n'a pas laissé partir. Cette réponse s'efface quand on change de compte.

Écrit au lot 6 : `/confidentialite`, `/suppression-compte` et `data-export-payload.ts`.

### Les fiches d'Apple et de Google

Relues le 16 décembre, d'après celles de la 2.5 ([49, §6](./UX-49-SORTIE-2-5.md)).
**Aucune case ne change** :

| Où                           | Question                               | Réponse                     | Pourquoi                                                                                                                                 |
| ---------------------------- | -------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Apple, confidentialité       | User Content · Gameplay Content        | Oui, déjà coché pour la 2.5 | les quiz joués et les réponses s'y rangent                                                                                               |
| Apple, confidentialité       | User Content · Other User Content      | Oui, inchangé               | le mot écrit en signalant une question                                                                                                   |
| Apple, âge                   | Gambling, Simulated Gambling, Contests | Aucun                       | ni mise, ni lot, ni classement entre membres                                                                                             |
| Apple, âge                   | Mature Themes, Violence                | Inchangé                    | les 830 questions relues par mots : ni sexe, ni drogue, ni gros mot ; la violence n'y est que celle des œuvres, nommée sans être décrite |
| Google, sécurité des données | Activité dans l'app · Autres actions   | Oui, facultative, inchangé  | Google y range le fait de jouer                                                                                                          |
| Google, classification       | Jeux d'argent, achats                  | Non                         | inchangé                                                                                                                                 |

**Les notes pour la revue d'Apple** gagnent un paragraphe, à coller à la suite de celles de la
version qui ouvre les quiz. Si l'interrupteur est encore éteint à l'envoi, la dernière phrase
le dit : une fonction cachée à la revue est un motif de refus (règle 2.3.1).

```text
Pop culture quizzes ("Quiz" tab): a daily quiz of 8 questions, the same for everyone, and eight themed quizzes in three levels. No sign-in, purchase, prize or ranking. Every question can be reported after it has been answered ("Signaler cette question").
Switched off for now, and opened later for everyone, also free.
```

Si les quiz sont allumés avant l'envoi (§11.1), la seconde phrase ne se colle pas.

## 8. Les fichiers de l'app

| Fichier                                                         | Changement                                                                                          |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `app/(tabs)/quiz.tsx`                                           | **Neuf.** L'onglet.                                                                                 |
| `app/quiz/themes.tsx`, `theme/[key].tsx`, `review/[run].tsx`    | **Neufs.** Les thèmes, un thème, les réponses.                                                      |
| `app/quiz/play.tsx`                                             | **Neuf.** Une partie : plein écran, montée par le bas, refermée par sa croix.                       |
| `src/components/quiz/`                                          | **Neuf.** La partie à l'écran, la fin, la feuille « Signaler », le clavier d'un ordinateur.         |
| `app/find.tsx`                                                  | **Neuf.** Trouver en page ; l'écran lui-même sort de `(tabs)/search.tsx` pour servir aux deux.      |
| `src/lib/quiz.ts` et son test                                   | **Neuf.** La partie sans écran : ses étapes, les rattrapées, les phrases, le message partagé.       |
| `src/lib/quiz-game.ts` et son test                              | **Neuf.** Une partie question après question : où l'on en est, les ratées, le bilan, la reprise.    |
| `src/lib/quiz-actions.ts`, `src/state/quiz-pending.ts`          | **Neufs.** Les appels, et la réponse gardée quand le réseau manque.                                 |
| `src/lib/quiz-sounds.ts`, `src/lib/sound-mode.ts`, leurs tests  | **Neufs.** Quel son pour quel moment ; qui décide du réglage du son (D23).                          |
| `src/lib/quiz-sound-player.ts` et `.web.ts`, `audio-runtime.ts` | **Neufs.** Jouer un son, sur un téléphone et dans un navigateur ; le réglage branché sur l'app.     |
| `src/components/quiz/use-quiz-sounds.ts`, `state/quiz-sound.ts` | **Neufs.** Les sons suivent la partie à l'écran ; le choix gardé sur le téléphone.                  |
| `assets/sounds/quiz/`                                           | **Neuf.** Les quinze sons.                                                                          |
| `src/components/QuizSettings.tsx`                               | **Neuf.** La section « Quiz » des Réglages.                                                         |
| `src/design/quiz/`                                              | **Neuf.** Le bento de la question, la barre de huit, le verdict, le piment, la carte d'un thème.    |
| `src/design/structure/tab-items.ts`, `src/lib/tab-routes.ts`    | L'onglet Quiz, et l'adresse de Trouver qui change avec l'interrupteur.                              |
| `app/(tabs)/table.tsx`, `TableBell.tsx`                         | La loupe et sa bulle. `table-coachmark.ts` dit laquelle des deux bulles se montre.                  |
| `src/components/search/`                                        | **Neufs.** L'écran de Trouver, et `use-open-find.ts` : onglet ou page, pour tous ceux qui y mènent. |
| `src/components/SideNav.tsx`                                    | Quiz dans la colonne d'ordinateur.                                                                  |
| `src/lib/player-runtime.ts`                                     | Passe par `sound-mode.ts`. **Le seul fichier des podcasts touché**, à recetter pour lui-même.       |
| `app/settings.tsx`, `data-export-payload.ts`, `app-config.ts`   | Le réglage, l'export, l'interrupteur.                                                               |
| `apps/landing/src/app/quiz/`                                    | **Neuf** (D11) : l'adresse du message, qui ouvre l'app ou propose de jouer dans le navigateur.      |

Les icônes neuves (ampoule, piment, fantôme, cassette…) viennent de Phosphor, comme les
autres, téléchargées au lot 3 avec l'accord de Clément.

**Deux pièges d'`expo-audio`**, trouvés au lot 5. Sur Android, un lecteur simple se déclare au
système comme une lecture en cours : le bouton d'un casque suivait le dernier son du quiz au lieu
de relancer l'épisode. Les sons y passent par une liste d'un seul titre, qui ne se déclare pas.
Sur iPhone, un son qui vient de partir répond d'abord qu'il ne joue pas : on le coupait en croyant
le ranger. `expo-asset`, déjà installé par Expo, est déclaré dans l'app : il donne l'adresse des
sons dans un navigateur.

**Un outil partagé a changé** : `src/design/text-layout.web.ts` (chantier 51) remesure les textes
quand une police finit d'arriver. Sans cela, Firefox coupait mal les réponses au premier
affichage. Vérifié au pixel sur les écrans existants (§9.3).

## 9. Contrôles : fait quand

### 9.1 La base

- Un contrôle annulé à la fin, avec des questions inventées (57-D18), sur une pile locale à
  part. Il essaie chaque garantie du §5.3, et en casse une à la fois pour vérifier qu'il le
  voit.
- **Aucun appel ne rend une bonne réponse avant d'avoir répondu**, pour les six fonctions,
  avec et sans compte.
- 400 jours de quiz du jour composés d'affilée sur la vraie réserve locale : aucun jour
  vide, aucune question répétée avant 60 jours, les niveaux de D7 tenus.
- Un membre imaginaire qui finit tout : jamais la même question deux fois tant qu'il en
  reste une neuve dans le niveau.

**Résultat du 16 décembre.** `check-quiz-local.sql` : 199 contrôles tenus, dont 14 ajoutés au
lot 2. 145 règles cassées une à une, toutes vues ; les premières passes en laissaient échapper
35, d'où une trentaine de contrôles de plus. Sur la vraie réserve :

| Essai                     | Résultat                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 400 jours de quiz du jour | aucun jour vide ; 60 jours au moins entre deux sorties, 100 ou plus une fois sur deux ; les 830 questions sortent toutes |
| Les niveaux de D7         | tenus 398 jours sur 400 ; les sept rayons, 399. Les écarts sont voulus : plutôt un autre niveau qu'une répétition        |
| Un membre qui finit tout  | 109 étapes en 19 jours ; jamais une question déjà vue tant qu'il en restait une neuve et libre                           |
| Par la vraie API          | 144 essais pour obtenir une réponse avant de répondre, aucune fuite ; une réponse en 4 ms                                |
| En même temps             | quinze membres à minuit sans quiz composé : un seul quiz ; huit réponses à la fois : une seule compte                    |

Emojis est le thème où l'on retrouve le plus de questions déjà vues ailleurs : ses questions
sont aussi celles d'un rayon. Après tout le reste, 6 sur 24 sont encore neuves.

### 9.2 Le back-office

Essayé le 16 décembre dans un vrai navigateur, sur la base locale et la vraie réserve :

- 32 gestes, du changement d'une question à l'interrupteur, avec leur effet relu dans la base
  et leur ligne au journal ; aucune erreur de console.
- Cinq largeurs, de 360 à 1280 points : rien ne sort de l'écran. Le tableau des thèmes y
  défilait au téléphone, boutons cachés ; corrigé.
- Sans la migration du 58 : chaque page s'ouvre encore.
- Les 735 tests du back-office, les types et le lint.

### 9.3 L'app

- Les états difficiles du §4, un par un, dont l'app tuée au milieu d'une question et le
  réseau coupé.
- iPhone SE, iPhone 17 Pro, un Android, la version web ; clair et sombre ; texte à 200 % ;
  VoiceOver et TalkBack ; mouvement réduit.
- **Éteint, aucun écran ne bouge**, comparé au pixel avant et après.
- Le podcast : lancé avant, pendant et après un quiz ; mode silencieux ; musique d'une autre
  app. **Sur de vrais téléphones**, pour le son et pour le délai : ni un simulateur ni un
  émulateur ne le disent.

**Résultat du 16 décembre, lot 3**, sur des apps de release branchées sur la base locale, avec
des membres et une avancée inventés :

- **Éteint, rien ne bouge.** Neuf écrans sur iPhone et neuf sur Android, six sur le web en
  téléphone et six en ordinateur, photographiés avec l'app de `main` puis avec celle-ci :
  aucun pixel d'écart, sauf « il y a 41 min » devenu « 42 ». Deux séries de la même app
  donnent le même écart.
- Vus un par un : la page Quiz (à jouer, commencé, fini), les thèmes, un thème et ses trois
  piments, un thème à un seul piment ; clair, sombre et texte doublé ; iPhone SE, iPhone 17
  Pro, un Android ; Chromium, Safari et Firefox, en téléphone, tablette et ordinateur ; sans
  compte.
- Les cinq chemins vers Trouver : la loupe, la fiche d'une case, un succès, un échange, une
  ancienne adresse. Le retour ramène d'où l'on vient.
- Serveur coupé : « Réessayer », et les quiz reviennent. Interrupteur éteint pendant qu'on est
  dans les quiz : « Les quiz font une pause ».
- Ce que lisent VoiceOver et TalkBack, relevé dans l'arbre d'accessibilité : chaque bouton dit
  ce qu'il ouvre, une étape fermée dit pourquoi. **Pas encore écouté sur un vrai téléphone.**
- Les 1 899 tests de l'app, les types et le lint.

**Résultat du 16 décembre, lot 4**, mêmes apps, même base, membres inventés :

- **Des quiz joués en entier** : iPhone 17 Pro, un Android, Chromium, Safari et Firefox, au
  doigt et au clavier ; quiz du jour et étapes ; avec une, deux ou aucune ratée ; et un quiz fait
  des huit questions les plus difficiles à afficher.
- **Trente-huit contrôles par navigateur, dans les trois** : quitter et reprendre ; réseau coupé,
  puis revenu ; app fermée pendant la coupure ; verdict perdu en route ; serveur en panne ; deux
  téléphones sur le même compte ; quiz éteints en pleine partie ; question corrigée ou retirée
  pendant qu'on la lit ; signaler ; rejouer ; partager. Une réponse n'est jamais comptée deux
  fois, ni perdue.
- **Le réseau coupé et l'app tuée au même moment**, refait sur iPhone et sur Android : la réponse
  est gardée, part à la réouverture, et son bilan s'affiche.
- **Le verdict (D12)** : 0,2 seconde dans un navigateur en 4G simulée (85 ms d'aller-retour,
  base locale), 0,3 sur un réseau deux fois plus lent. La base en ligne ajoute 20 à 40 ms,
  mesurés sans rien y lire. **À confirmer sur un vrai téléphone.**
- iPhone SE, iPhone 17 Pro et Android ; clair et sombre ; très grand texte ; de 320 points à un
  écran d'ordinateur ; mouvement réduit : rien ne saute, rien ne glisse. Ce que lisent VoiceOver
  et TalkBack, relevé mais **pas encore écouté**.
- **Éteint, rien ne bouge** : neuf écrans sur iPhone, neuf sur Android, six en téléphone et six en
  ordinateur sur le web, aucun pixel franc d'écart avec l'app de `main`.
- Les 1 927 tests de l'app, les 442 du site, les 735 du back-office, les types et le lint.

**Résultat du 16 décembre, lot 5**, mêmes apps, même base. Les sons sont relevés dans ce que
jouent vraiment iOS, Android et les navigateurs, pas dans ce que l'app croit jouer :

- **Des quiz entiers, sons compris**, sur iPhone 17 Pro, un Android, Chromium, Safari et Firefox :
  avec et sans erreur, rattrapées et fin. Chaque son part au bon moment et va au bout.
- **Le délai** : 2 à 4 ms après le doigt dans un navigateur, moins d'un dixième de seconde sur
  l'iPhone simulé. Firefox ajoute 44 ms, à cause du format du fichier.
- **Avec un épisode**, sur iPhone, Android et les trois navigateurs : lancé avant (le quiz se
  tait), mis en pause (le quiz sonne), relancé au casque en plein quiz, relancé app quittée ou
  téléphone verrouillé, relancé par-dessus le quiz. Il repart à chaque fois, y compris en mode
  silencieux sur Android.
- **Mode silencieux** : aucun son sur Android. Sur iPhone, le réglage posé est celui qui obéit au
  bouton et laisse jouer la musique des autres apps, relu dans l'app ; **le simulateur n'a pas de
  bouton pour l'entendre.**
- **Réglage coupé** : aucun son, et le réglage des épisodes n'est même pas touché. La ligne est vue en
  clair, en sombre et en très grand texte.
- **Éteint** : ni onglet, ni section dans les Réglages, aucun fichier de son demandé.
- Les vibrations partent, relevées sur Android. Les 1 947 tests de l'app, les types et le lint.
- **Reste pour un vrai téléphone**, au lot 6 : entendre les sons et leur volume, sentir les
  vibrations, le bouton silencieux d'un iPhone, la musique d'une autre app, un casque Bluetooth.

**Résultat du 16 décembre, lot 6** : concluante, dans la nuit du 16 au 17, sur la dernière
version du code.

- **Éteint, rien ne change**, dans le réglage exact de la 2.5 (collection et capsules allumées,
  codes et échanges fermés) : aucun écart au pixel avec `main` sur iPhone, Android et le web, hors
  le bruit que `main` a déjà face à lui-même.
- **Allumé** : dix écrans regardés sur iPhone 17 Pro, iPhone SE et Android, en clair et en sombre ;
  des quiz joués en entier sur iPhone SE, Android, Safari, Firefox et Chrome, le dernier au clavier.
- **Les cas tordus** (hors ligne, réseau lent, deux onglets, partie reprise, app tuée, signalement) :
  114 contrôles dans trois navigateurs, aucun vrai raté.
- **Le passage de minuit** : une app laissée ouverte la nuit propose le quiz du lendemain sans
  relance, et la tâche programmée a préparé le huitième jour toute seule.
- **Le compte** : l'export rend exactement ce qu'a la base, et la suppression efface parties,
  réponses et signalements.
- **Trois défauts trouvés et corrigés** :
  - « a-t-il » ou « est-ce » coupés en fin de ligne dans Chrome et Firefox ;
  - les pois de la carte, arrêtés à l'ancienne hauteur quand la taille du texte change écran ouvert ;
  - **l'onglet ne se serait jamais allumé en production.** Quand la base ne connaît pas un
    interrupteur, l'app relit sans lui. Elle retirait les plus récents un à un depuis la fin, et
    la production n'a pas encore celui du 54, placé juste avant celui des quiz. Elle ne retire plus
    que celui que la base nomme (`withoutMissingColumn`, testé).
- **Pas fait** : un vrai téléphone. Volume, vibrations, bouton silencieux, musique d'une autre app,
  casque, délai du verdict en 4G, et VoiceOver ou TalkBack à l'oreille.

**À savoir** : un compte sans pseudo compte comme un membre pour les deux signalements (D14).
Quelqu'un qui vide son navigateur pourrait donc signaler deux fois. Sans gravité aujourd'hui : la
question attend une décision, elle n'est pas supprimée.

### 9.4 Fini quand

- [x] Le quiz du jour se joue du début à la fin, se quitte et se reprend.
- [x] Les huit thèmes s'ouvrent, et leurs trois niveaux.
- [x] Une question signalée deux fois sort des quiz et attend dans « À trancher ».
- [x] L'équipe lit et change le quiz des sept jours qui viennent (en local).
- [x] Les sons sonnent, et se taisent quand il le faut (reste à les écouter sur un vrai téléphone).
- [x] Interrupteur éteint, rien n'a changé pour personne (lots 3, 4 et 6).
- [x] Aucune question de la réserve dans les fichiers du dépôt (à revérifier au commit).
- [ ] Un quiz joué sur un vrai iPhone et un vrai Android, avec le son.

## 10. Lots

Effort **L**, six lots, chacun validé avant le suivant.

| Lot | Contenu                                                                                                                             | Ce que Clément peut essayer                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | **La base** : tables, portes, quiz du jour, tirage, signalements, et leurs contrôles. **Fait le 16 décembre**                       | rien, un compte rendu                                   |
| 2   | **Le back-office** : Quiz du jour, Thèmes, signalements, vrai niveau, interrupteur. **Fait le 16 décembre**                         | la page, en captures                                    |
| 3   | **La place** : l'onglet, la page Quiz, les thèmes, Trouver en loupe, les icônes. **Fait le 16 décembre**                            | les écrans, sans pouvoir jouer                          |
| 4   | **Le jeu** : la question, le verdict, les rattrapées, la fin, la reprise, les réponses, signaler, partager. **Fait le 16 décembre** | **un quiz entier**, dans le simulateur ou un navigateur |
| 5   | **Les sons et les vibrations**, le réglage, le prêt avec les podcasts. **Fait le 16 décembre**                                      | le quiz avec ses sons, sur son téléphone                |
| 6   | **La recette d'ensemble** : §9.3, politique, export, fiches des stores, répétition de la mise en service. **Faite le 17 décembre**  | tout                                                    |

Estimation pour l'agent : environ 250 000 jetons à écrire, soit un peu plus d'une
demi-heure d'écriture. S'y ajoutent les constructions de l'app, les simulateurs et les
contrôles, dont la durée dépend de la machine.

Pour Clément : essayer le lot 4, écouter le lot 5 sur son téléphone, et lire une semaine de
quiz du jour avant l'allumage.

## 11. Mise en service

Deux chemins. Dans les deux, **la fusion passe avant la base** : elle met en ligne la politique de
confidentialité, et le code fusionné vit sans les tables (le back-office écrit « Pas encore en
service », l'app garde Trouver).

### 11.1 Avec la 2.5

Proposé par Clément le 16 décembre au soir, décidé le 17 au matin. La sortie 2.5 part au plus tard le vendredi 18 au
soir, sinon le lundi 4 janvier.

1. **Fusionner**, la date des pages `/confidentialite` et `/suppression-compte` mise au jour même.
   Le site, le back-office et la version web se mettent à jour, quiz éteints.
2. **La base**, « My Bento Pop », dans l'ordre : migration du 56, puis `check-member-days.sql` ;
   migration du 57, puis `check-quiz-reserve.sql` ; les sept textes de questions ; migration du 58,
   puis `check-quiz.sql`. Le 56 passe donc avant l'envoi de la 2.5, et non après. Le 54 reste où il
   est : rien ici n'en dépend.
3. **Deux nouvelles versions**, iOS et Android : les quiz sont là dès la première ouverture, et
   Android ouvre `bento-pop.com/quiz` dans l'app.
4. **L'essai sur de vrais téléphones**, interrupteur allumé. Il paraît aussitôt sur
   app.bento-pop.com ; les 2.0.0 n'en voient rien.
5. Lire les sept premiers quiz du jour au back-office.
6. **Les fiches des stores avec les quiz**, collection et quiz allumés, puis l'envoi.

**Repli** : si l'essai déçoit, la même version part, quiz éteints, identique au pixel à celle d'avant.
Ou les versions 23 et 21, déjà chez Apple et Google. Les textes des stores reviennent alors à ceux
du [49](./UX-49-SORTIE-2-5.md).

**Écarté** : envoyer les versions 23 et 21 et faire suivre les quiz par mise à jour à distance. Ils
manqueraient à la première ouverture, et à la revue d'Apple, donc aux fiches.

**Sans la série** : le 59 n'est pas écrit. Il arrivera ensuite, seul.

### 11.2 Plus tard, avec la série

Le plan d'origine : la 2.5 est envoyée ; fusion ; la base, comme au §11.1 ; lire les sept premiers
quiz ; le 59, puis une semaine d'essai par l'équipe ; l'allumage des deux le jour d'une version des
stores (R38).

### 11.3 À savoir

- **Le lien `bento-pop.com/quiz`** s'ouvre dans l'app sur Android dès qu'une version des stores le
  déclare. Sur iPhone, il ouvre la page du site : l'ajouter au fichier d'Apple ferait ouvrir des
  apps d'avant les quiz, qui ne sauraient pas y jouer. À ajouter quand elles seront rares.
- **Revenir en arrière** : éteindre l'interrupteur. Trouver retrouve son onglet, les parties et les
  scores attendent.

**Répétée en local les 16 et 17 décembre**, sur une base neuve mise dans l'état de la production du
soir même (la migration du 54 n'y est pas encore, vérifié en lecture seule) :

- le 56, le 57, ses sept textes de questions et le 58 passent, chacun d'un bloc, en moins d'une
  demi-seconde ; la réserve compte 830 questions prêtes, sept quiz du jour sont préparés, huit
  thèmes ouverts ;
- les huit verdicts de `check-quiz.sql` sont à `true` ; ils le restent quand le 58 est joué deux
  fois, et quand le 54 est joué après lui ;
- éteint, jouer est refusé ; allumé, un membre joue son quiz du jour ; éteint de nouveau, il ne
  voit plus rien, mais ses données s'exportent encore ; rallumé, son score est là.

Le contrôle du 56, `check-member-days.sql`, rend `passe_repris` à `false` sur une base sans passé :
normal en local, à lire à `true` en production.

## 12. À savoir

- **Trois fonctions sont reprises d'autres chantiers** : `carry_account_rows` (47),
  `daily_recap_figures` et `daily_recap_text` (56). Toute migration plus récente qui les
  touche doit repartir de celles du 58, et celle du 58 se jouer après le 56 et le 57.
- **« Contre la montre »** (R39) viendra plus tard, dans un mode à part : rien à préparer
  ici.
- **Un défi entre amis** (session 5) aura besoin de rejouer les mêmes huit questions.
  `quiz_runs` garde leur liste : c'est possible sans rien changer.
