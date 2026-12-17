# Chantier 59 · La série

> Spécification écrite le 17 décembre 2026, à partir du code de `main` (les quiz fusionnés
> le matin même, éteints) et des règles arbitrées par Clément les 15 et 16 décembre.
> Clément a tranché D1 le jour même, et demandé les cinq lots d'une traite. Codés et
> essayés en local le 17 décembre (§9.4) ; rien n'est encore en service.
>
> **Les écrans** : une page privée, [La série, le plan en
> images](https://claude.ai/artifact/TRHf9Dfzw4RURKLWAszoRw).
>
> Troisième chantier de la [feuille de route des quiz et de la
> série](./ROADMAP-3-0-QUIZ-ET-SERIE.md), dont les décisions s'écrivent ici « R1 » à
> « R44 ». Celles du [58](./UX-58-LES-QUIZ.md) s'écrivent « 58-D1 », celles des
> [capsules](./UX-44-CAPSULES.md) « 44-D1 ».
>
> Le 17 décembre, Clément a choisi de l'embarquer dans la 2.5 avec les quiz, quitte à
> l'envoyer le lundi 21 plutôt que le vendredi 18.

---

## 1. Intention

Donner une raison de revenir demain. Les quiz donnent de quoi rester ; la série donne de
quoi revenir.

Chaque journée jouée pose une bouchée dans une boîte de sept cases. La septième donne une
capsule. Un oubli ne coûte rien tant qu'il reste un joker, et une série qui s'arrête
laisse tout ce qu'elle a rapporté. Elle se raconte en nourriture, jamais en menace.

## 2. Ce qui est vrai aujourd'hui

- **16 membres sur 102** ont un jour tenu trois jours de suite (15 décembre) ; 28 nouveaux
  sur 98 sont revenus le lendemain de leur inscription.
- **19 comptes gardés sur 107.** L'adresse demandée au 3e jour touche donc presque tout le
  monde.
- **Un quiz fini laisse déjà une trace** (`quiz_runs.finished_at`) et passe par un seul
  endroit, `quiz_run_save`. La tolérance de 0 h 30 y est déjà, pour le quiz du jour.
- **Les capsules savent se rattraper** : `grant_capsules` pose ce qui manque, au geste et à
  la lecture, sans jamais bloquer un geste (44-D1, 44-D13).
- **Les rappels partent du serveur**, par le battement de cinq minutes du back-office. La
  version web n'en reçoit pas.
- **« Boîte complète »** désigne déjà une boîte de vignettes finie. La série dit « boîte
  pleine » et « bouchée », jamais « boîte complète ».

## 3. Décisions

### 3.1 Déjà arbitrées

| N°          | Décision                                                                                                                                       |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| R1          | Compte : finir un quiz, quel que soit le score, ou publier le bento de l'édition en cours                                                      |
| R7, R21     | Joker : un offert au 3e jour, une seule fois, puis un tous les quinze jours de série, trois au plus. Il se dépense tout seul, un par jour raté |
| R8          | Tous les membres. Le compte doit être gardé pour que le 4e jour compte ; la première capsule et le premier joker attendent derrière            |
| R10         | Capsule au 3e jour, puis à chaque boîte pleine. Succès à 7, 30 et 100 jours. Au 7e, le succès donne la capsule, pas deux                       |
| R11         | Série et record sur le profil, masquables                                                                                                      |
| R12         | Un seul rappel, vers 19 h, accepté après le 2e jour ; l'app se tait après deux rappels sans effet                                              |
| R22         | Le jour de minuit à minuit, heure de Paris ; un quiz commencé avant et fini avant 0 h 30 compte pour la veille, si elle en a besoin            |
| R23, R34    | Le visage de la série : la boîte de sept cases                                                                                                 |
| R31         | Un interrupteur à elle                                                                                                                         |
| R33         | Une pastille en haut de Compose, un point sur l'onglet Quiz tant que rien n'a été joué. L'app s'ouvre toujours sur Compose                     |
| R40, 58-D21 | Huit sons : une note par bouchée, qui monte jusqu'à la septième, et la capsule. Ambiance « Le comptoir », déjà composés                        |

### 3.2 Proposées ici

| N°      | Décision                                                                                                                                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Tranché par Clément : sans compte gardé, la série **attend à trois jours** : elle ne monte pas, elle ne tombe pas. Le jour où l'on garde son compte, la journée compte si l'on a joué, et la capsule et le joker arrivent                |
| **D2**  | **La base refait le compte à partir des jours joués.** Elle ne garde que « ce jour-là, il a joué » ; série, record, jokers et boîtes s'en déduisent par une seule fonction. Réparer un jour, ou réunir deux comptes, remet tout d'aplomb |
| **D3**  | **Un joker qui n'a pas suffi revient.** Trois jours ratés avec un seul joker : la série s'arrête, le joker reste en réserve                                                                                                              |
| **D4**  | **Une journée protégée ne compte pour personne.** Si les quiz ou la série sont éteints, même un moment, aucune série ne tombe ce jour-là et aucun joker ne part. L'équipe peut aussi protéger un jour passé, après une panne             |
| **D5**  | La série commence le jour où on l'allume. Les quiz joués avant ne comptent pas                                                                                                                                                           |
| **D6**  | **Sans pseudo, pas de série**, mais une invitation à la fin du quiz : choisir son pseudo le jour même fait de ce quiz le premier jour                                                                                                    |
| **D7**  | Seul le premier quiz de la journée montre la série. Les suivants finissent comme au 58, avec « Partager mon score »                                                                                                                      |
| **D8**  | Sur un profil, la ligne paraît à partir d'une série de trois jours, ou d'un record de trois jours. Personne ne voit « 0 jour de série »                                                                                                  |
| **D9**  | **Trois succès** : Sept d'affilée, Trente d'affilée, Cent d'affilée. Cachés tant que la série est éteinte                                                                                                                                |
| **D10** | Une capsule de la série dit « Série » sur son autocollant, comme les autres disent Semaine, Succès ou Édition                                                                                                                            |
| **D11** | Collection éteinte : la série marche et ne parle pas de capsule. Celles gagnées arrivent quand la collection s'allume, comme les autres (44-D1)                                                                                          |
| **D12** | Le rappel a son propre réglage, par téléphone, **éteint tant qu'on ne l'a pas accepté**. Rien pour un compte qui attend à trois jours : sa boîte ne peut pas avancer                                                                     |
| **D13** | Pas de page publique sur le site, pas de classement, pas de série partagée : le classement et les défis sont dans leur session                                                                                                           |

**Pourquoi D2.** Tenir des compteurs (« série : 12, jokers : 1 ») oblige à ne jamais se
tromper, à chaque geste, avec deux téléphones, une panne ou un compte récupéré. En
refaisant le compte depuis les jours joués, une erreur se corrige d'un jour ajouté, et un
contrôle peut comparer des milliers de séries tirées au hasard à un calcul écrit à part.
Un an de série fait 365 lignes par membre : la base les relit en moins d'une milliseconde.

## 4. Les écrans

Tous sont sur la page d'images. Les textes ci-dessous sont ceux des dessins.

### 4.1 L'onglet Quiz

La boîte passe devant le quiz du jour. Le bouton « Jouer » reste visible sans défiler, y
compris sur un iPhone SE.

| Moment                | Titre              | Phrase                                                                              |
| --------------------- | ------------------ | ----------------------------------------------------------------------------------- |
| Jamais joué           | Ta première boîte  | Un quiz fini par jour, une bouchée de plus. La septième case cache une capsule.     |
| À jouer               | 4 jours de série   | Un quiz aujourd'hui et la boîte avance.                                             |
| Joué                  | 5 jours de série   | C'est gagné pour aujourd'hui. À demain !                                            |
| Compte pas gardé (D1) | 3 jours de série   | Ta série t'attend ici. Garde ton compte pour passer au 4e jour. / Garder mon compte |
| Arrêtée               | Une nouvelle boîte | Ta série de 12 jours s'est arrêtée. Ton record reste, tes capsules aussi.           |

Les cases portent le vrai numéro du jour : la deuxième boîte va de 8 à 14. Toucher le titre
ouvre « Ma série ».

### 4.2 Après un quiz

Le bilan du 58 garde sa place ; son bouton devient **« Voir ma série »**. Puis l'écran
« Ta série » : le nombre, la boîte, la bouchée qui tombe dans sa case, sa note.

| Jour            | Ce qui suit                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1               | « Première bouchée ! Reviens demain pour la deuxième. »                                                                                    |
| 2               | La feuille du rappel, une seule fois : « On te fait signe le soir ? Un seul message, vers 19 h, et seulement si tu n'as pas encore joué. » |
| 3, compte gardé | « Ta première capsule » et « Un joker », puis « Ouvrir ma capsule »                                                                        |
| 3, pas gardé    | La feuille « Garde ta série », puis l'écran qui existe déjà (`account/keep`). Au retour, les deux récompenses                              |
| 7, 14, 21…      | « Boîte pleine ! » et « Ouvrir ma capsule ». Au 7e, le succès est dit dans la même phrase, sans seconde annonce                            |
| 15, 30, 45…     | « Un joker de plus ». Déjà trois en réserve : on ne l'annonce pas                                                                          |
| Les autres      | « Plus que deux jours avant ta capsule. », puis « Continuer avec Cinéma »                                                                  |

Deux feuilles ne se suivent jamais : le rappel au 2e jour, le compte au 3e.

**Une édition publiée** compte aussi. Elle a déjà sa fête : la série ne fait qu'un message
court, « 5 jours de série ».

### 4.3 Quand on oublie

- **Vers 19 h**, si le rappel est accepté : « Ta boîte attend sa 5e bouchée. Le quiz du jour
  prend deux minutes. » Le toucher ouvre Quiz.
- **Le lendemain**, une feuille le dit une fois : « Ton joker a servi hier ».
- **Sans joker**, aucune feuille : la carte dit « Une nouvelle boîte », jusqu'au quiz
  suivant.

### 4.4 « Ma série »

Le nombre, les jokers, le record, la boîte, les trois prochaines récompenses avec leur
délai, le mois en cours et les précédents, puis les règles en trois phrases.

### 4.5 Compose, profil, réglages

- **Compose** : la pastille dit « Jouer », « 4 », ou « 5 » avec une coche. Elle ouvre Quiz.
- **Profil**, le sien et celui des autres : « 23 jours de série. Record : 31 jours. », sous
  les nombres (D8). La sienne ouvre « Ma série ».
- **Réglages** : « Ma série » dans Notifications, « Afficher ma série » dans
  Confidentialité.

### 4.6 Pour tous les écrans

Thème sombre, iPhone SE, texte à 200 %, VoiceOver et TalkBack (« 4 bouchées sur 7 dans la
boîte »), mouvement réduit (la bouchée est posée, sans tomber), clavier et largeur
d'ordinateur sur le web. Rien ne passe par la couleur ou le son seul.

## 5. La base

Une migration, `20261219100000_la_serie.sql`, après celles du 56, du 57 et du 58.

### 5.1 Ce qu'elle garde

| Table ou colonne            | Contenu                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `streak_days`               | un membre, un jour, d'où il vient (quiz ou édition), la partie qui l'a validé                                                                           |
| `streaks`                   | une ligne par membre : la date où son compte a été gardé, le dernier rappel, combien sont restés sans effet. Aucune copie du compte : il se refait (D2) |
| `streak_pauses`             | les journées protégées (D4), en plages de dates : celles où l'interrupteur a bougé, et celles de l'équipe, avec la raison                               |
| `app_config.streak_enabled` | l'interrupteur, éteint. La série demande aussi que les quiz soient allumés                                                                              |
| `users.streak_visible`      | « Afficher ma série », allumé                                                                                                                           |
| `push_tokens.streak`        | le rappel, éteint (D12)                                                                                                                                 |
| `capsules.streak_box`       | quelle boîte a donné la capsule ; 0 pour celle du 3e jour. Nouvelle provenance `streak`                                                                 |
| `achievements.counter`      | un compteur de plus, `streak_days` : le record                                                                                                          |

Tables fermées à tous : seules les fonctions les lisent. Supprimer son compte efface tout.

### 5.2 Le compte (D2)

Une fonction parcourt les jours joués dans l'ordre :

1. un trou de n jours, sans compter les journées protégées ni l'attente de D1 : s'il reste
   n jokers ou plus, ils partent et la série tient ; sinon elle repart de zéro, et les
   jokers restent (D3) ;
2. le jour s'ajoute ; au 3e, le joker offert, une seule fois ; tous les quinze, un joker,
   trois au plus ; tous les sept, une boîte pleine ;
3. le record suit.

Elle rend aussi les jours où un joker a servi, pour le calendrier, et la date où chaque
record a été atteint, pour les succès.

**La veille ne se ferme qu'à 0 h 30.** Ouvrir l'app à 0 h 10, un quiz en cours, ne dépense
pas de joker.

### 5.3 Les portes

| Fonction                                         | Pour qui                                                                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `my_streak()`                                    | l'app : la série, la boîte, les jokers, le record, ce qui arrive, ce qui vient d'arriver. Rattrape un quiz fini sans pseudo (D6) |
| `my_streak_month(mois)`                          | le calendrier de « Ma série »                                                                                                    |
| `account_streak(membre)`                         | le profil : série et record, ou rien s'ils sont masqués, trop courts, bloqués, ou ceux d'un invité                               |
| `streak_reminders_take()`, `_release()`          | le back-office : qui prévenir ce soir ; rendu si l'envoi n'est pas parti                                                         |
| `admin_streak_overview()`, `admin_protect_day()` | le back-office : des totaux, jamais une liste ; protéger un jour                                                                 |

**Un geste ne tombe jamais à cause de la série** : un quiz se finit et une édition se publie
même si elle a un problème, comme pour les capsules.

**Reprises d'autres chantiers**, à partir de leur dernière version : `quiz_run_save`,
`quiz_carry`, `my_quiz_export`, `daily_recap_figures`, `daily_recap_text` (58) ;
`grant_capsules`, `my_capsules`, `capsules_guard` (44) ; `achievement_events`,
`achievement_catalogue`, `register_push_token` (47).

### 5.4 Les versions déjà installées

- **La 2.0.0** ne voit rien de tout cela. Elle sait déjà ignorer un compteur de succès
  qu'elle ne connaît pas, et les trois succès restent cachés série éteinte.
- **Une 2.5.0 sans la série** (les versions 24 et 22, chez nous seulement) ne connaît pas la
  provenance « Série » d'une capsule : elle ne la montre pas, sans erreur. Si la série suit
  la 2.5 par mise à jour à distance, elle part quelques jours avant l'allumage.

## 6. Le back-office

- **Configuration** : l'interrupteur « La série », à côté de celui des quiz. Il dit que les
  quiz doivent être allumés.
- **Quiz, onglet « Séries »** : combien de séries de trois jours et plus, de sept, de
  trente ; la plus longue ; combien attendent une adresse (D1) ; combien de jokers hier ;
  combien de rappels envoyés, et combien ont fait jouer.
- **« Protéger une journée »** : une date, une raison, une confirmation, une ligne au
  journal.
- **Catalogue des succès** : le compteur « Jours de série ». **Capsules** : la provenance
  « Série » dans les totaux.
- **Récap Discord** : « 🍙 Séries de trois jours ou plus : 12 ».

## 7. La confidentialité

- **Politique** en ligne avant la migration : les jours joués, la série et le record, ce que
  voient les autres et comment le masquer, le rappel du soir.
- **« Exporter mes données »** : les jours joués, la série, le record, les jokers.
- **Supprimer son compte** efface tout. **Récupérer son compte** réunit les jours joués des
  deux, et le compte se refait.
- **Fiches d'Apple et de Google** : aucune case ne change, les mêmes que pour les quiz.

**Les notes pour la revue d'Apple** gagnent deux phrases, à coller sous celles des quiz (§7
du 58) et avant leur « Switched off for now » :

```text
Daily streak: finishing one quiz a day fills a seven-slot box; three days, then every seven days, give a free collectible capsule, and a "joker" saves one missed day. Nothing can be bought, and losing a streak costs nothing.
```

## 8. Les fichiers de l'app

| Fichier                                                            | Changement                                                                        |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `src/lib/streak.ts` et son test                                    | **Neuf.** La boîte, les phrases, ce qui arrive bientôt, le calendrier, sans écran |
| `src/lib/streak-actions.ts`, `src/components/streak/use-streak.ts` | **Neufs.** Les appels, et quand relire : au retour, à minuit, après un quiz       |
| `src/design/streak/`                                               | **Neuf.** Les six bouchées, la boîte, la carte, la pastille, le mois              |
| `src/components/streak/`                                           | **Neuf.** L'écran « Ta série », les trois feuilles, la ligne du profil            |
| `app/streak.tsx`                                                   | **Neuf.** « Ma série »                                                            |
| `app/(tabs)/quiz.tsx`, `compose.tsx`, `_layout.tsx`                | La carte, la pastille, le point sur l'onglet                                      |
| `src/components/quiz/QuizFinished.tsx`, `app/quiz/play.tsx`        | « Voir ma série », l'invitation sans pseudo                                       |
| `app/u/[pseudo].tsx`                                               | La ligne du profil                                                                |
| `NotificationSettings.tsx`, `PrivacySettings.tsx`, `lib/push*.ts`  | Les deux réglages, le canal Android, le toucher du rappel                         |
| `src/lib/capsules.ts`, `design/collection/`                        | La provenance « Série »                                                           |
| `packages/supabase-mobile`                                         | Les types, le compteur                                                            |
| `assets/sounds/quiz/`, `quiz-sounds.ts`                            | Les huit sons                                                                     |
| `apps/admin/src/lib/push/`                                         | Le rappel dans le battement de cinq minutes                                       |

Aucune fonction native nouvelle : une mise à jour à distance suffirait à une 2.5 installée.

## 9. Contrôles : fait quand

### 9.1 La base

- Des milliers de séries tirées au hasard, comparées à un second calcul écrit à part, en
  JavaScript : trous, jokers, journées protégées, compte gardé tard, deux comptes réunis.
- Les bords : minuit, 0 h 29 et 0 h 31, les deux changements d'heure, le 29 février, deux
  téléphones en même temps, un quiz fini deux fois.
- Les récompenses une seule fois chacune, même après une série perdue et reprise.
- Le rappel : jamais deux le même jour, jamais après avoir joué, jamais un troisième sans
  effet.
- Chaque règle cassée une à une, pour vérifier que le contrôle le voit.

### 9.2 L'app et le back-office

- **Éteinte, aucun écran ne bouge**, comparé au pixel, sur iPhone, Android et le web.
- Les cent premiers jours joués d'un trait sur une horloge avancée, avec leurs récompenses.
- Réseau coupé au moment de finir le quiz ; app tuée entre le quiz et la série ; app laissée
  ouverte à minuit.
- Le rappel reçu pour de vrai, app ouverte, en fond et fermée. **Sur un vrai téléphone.**
- iPhone SE, iPhone 17 Pro, Android, Chromium, Safari, Firefox ; clair et sombre ; texte à
  200 % ; mouvement réduit ; lecteurs d'écran.

### 9.3 Fini quand

- [x] Sept jours de suite donnent une boîte pleine, une capsule et un succès.
- [x] Un jour raté dépense un joker ; sans joker, une nouvelle boîte commence.
- [x] Le 4e jour demande un compte gardé, et garder son compte donne tout ce qui attendait.
- [x] Le rappel part une fois, vers 19 h, et se tait quand il faut.
- [x] Interrupteur éteint, rien n'a changé pour personne.
- [ ] Essayée sur un vrai iPhone et un vrai Android.

### 9.4 Ce que les essais ont montré

Faits en local le 17 décembre, sur une copie de la base et des téléphones simulés. Reste
pour un vrai téléphone : le rappel reçu, les sons et les vibrations.

- **La base** : 132 contrôles, 4 000 séries tirées au hasard sans un écart avec le second
  calcul, une centaine de règles cassées une à une et toutes vues.
- **Cent jours par la vraie porte** : 12 capsules, 2 succès, des jokers aux jours 3, 15, 30,
  45 et 60, un arrêt au 4e oubli de suite. Lecture en 34 ms au plus.
- **Éteinte** : treize écrans comparés au pixel sur iPhone, Android et le web, aucun ne bouge.
- **La mise en service, répétée** sur une base dans l'état exact de la production : 0,15
  seconde, 11 contrôles sur 11, rejouable. Le back-office et l'app web neufs fonctionnent
  aussi avant elle, sans rien montrer de la série.

- **Une relecture du code par un œil neuf** : aucune fuite entre membres, aucune série
  perdue, les fonctions reprises n'ont rien laissé en route.

Défauts trouvés et corrigés :

- un compte gardé au 3e jour ne voyait pas tout de suite sa première capsule ;
- l'app laissée ouverte à minuit gardait la journée de la veille ;
- la bulle de la cloche passait par-dessus « Ton joker a servi hier » ;
- sur iPhone, le grand chiffre était rogné en haut et le « j » de « jours » à gauche ; sur
  Android, « 1 joker » perdait son second mot ;
- le rappel du soir pouvait repartir si la réponse d'Expo se perdait : dans le doute, il ne
  repart plus, mieux vaut un rappel perdu que deux ;
- « Me le rappeler » ne disait rien quand le réseau manquait, et la question ne revenait
  plus ; la refermer sans choisir vaut maintenant un non ;
- un mois sans fin demandé à la base la faisait tourner jusqu'à son délai.

## 10. Lots

Effort **M**, cinq lots.

| Lot | Contenu                                                                                                  | Ce que Clément peut essayer               |
| --- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1   | **La base** : le compte, les récompenses, les portes, les contrôles                                      | rien, un compte rendu                     |
| 2   | **L'app** : la carte, la fin de quiz, « Ma série », Compose, le profil, les sons                         | **une série entière**, dans un navigateur |
| 3   | **Le compte, les capsules et les succès** : les feuilles, les récompenses, l'édition, le compte récupéré | le 3e et le 7e jour                       |
| 4   | **Le rappel et le back-office** : l'envoi, les réglages, l'onglet « Séries », le récap, l'interrupteur   | les pages, en captures                    |
| 5   | **La recette d'ensemble** : §9, politique, export, notes pour Apple, répétition de la mise en service    | tout                                      |

## 11. Mise en service

Chaque étape demande l'accord de Clément.

1. **Fusionner**, politique de confidentialité comprise. Tout se met à jour, série éteinte.
2. **La migration** sur « My Bento Pop », puis `check-streak.sql`.
3. **Deux nouvelles versions**, iOS et Android, qui remplacent les 24 et 22 dans la 2.5.
4. **L'essai** sur de vrais téléphones, puis les fiches des stores et l'envoi.
5. **L'allumage** : les quiz et la série le même jour. Cette journée-là est protégée, comme
   toute journée où l'interrupteur a bougé : personne n'y perd rien.

**Repli, si elle n'est pas prête à temps** : la 2.5 part avec les quiz, versions 24 et 22
déjà faites, et la série suit par mise à jour à distance.

**Le calendrier** : Apple a ralenti ses relectures du 20 au 26 décembre en 2024 et n'a rien
annoncé pour 2026. Un envoi le lundi 21 tombe dans cette période.

**Revenir en arrière** : éteindre l'interrupteur. La carte, la pastille, le profil et le
rappel disparaissent ; les jours joués attendent, protégés (D4).
