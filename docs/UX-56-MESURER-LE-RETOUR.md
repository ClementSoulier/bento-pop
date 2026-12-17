# Chantier 56 · Mesurer le retour

> Spécification écrite le 15 décembre 2026, à partir du code de `main`
> (`308e38f`) et de lectures de la production en lecture seule, projet
> « My Bento Pop ». Des totaux seulement, aucune liste de personnes. Aucune
> écriture en production.
>
> **La question**, première de la v3 : qui revient dans l'app, au bout de combien
> de jours, et qui l'ouvre sans rien y faire ?
>
> **Arbitré par Clément le 15 décembre 2026** : le dessin « un carré par visite »
> (D12), la reprise du passé jour par jour (D8), les jours d'affilée dans la liste
> et sur la fiche (D15), une ligne par jour sur Discord (D17), un interrupteur par
> compte (D10), les jours gardés tant que le compte existe (D9). Les autres
> décisions du §3 sont prises à l'option recommandée, « à relire ».
>
> **Codé à partir du 15 décembre 2026**, sur « Code ». **Lot 1 fait** : la base
> (§6, §9.1). **Lot 2 fait** : le back-office (§7, §9.2). **Lot 3 fait** : la
> politique de confidentialité, la documentation et la répétition de la mise en
> service (§8, §9.3). Reste la mise en service elle-même (§12), avancée avant l'envoi de
> la 2.5 le 17 décembre, parce que les quiz en dépendent ([58](./UX-58-LES-QUIZ.md), §11.1).
>
> Cf. [le récap Discord](./RECAP-DISCORD.md), [le chantier 35](./UX-35-RECLAMER-UN-PROFIL-INVITE.md)
> et [le 50](./UX-50-RECUPERER-UN-COMPTE.md) pour les comptes qui changent
> d'identifiant.

---

## 1. Intention

La v3 veut donner une raison de revenir. Il faut donc savoir d'abord combien de
membres reviennent aujourd'hui, sinon personne ne pourra dire si la v3 a servi.

L'app garde bien une date de dernière visite, mais elle s'écrase à chaque fois :
on sait qu'un membre est venu le 14, plus s'il était venu le 13. Le 56 garde **un
jour par membre et par jour de visite**, et dit si ce jour-là le membre a fait
quelque chose. Rien de plus : ni l'heure, ni la durée, ni les écrans vus.

L'équipe le lit sur une page neuve du back-office, « Fréquentation », et dans une
ligne du récap Discord du matin.

Le chantier ne demande **ni nouvelle version de l'app, ni mise à jour à
distance** : il mesure la 2.0.0 déjà sur les téléphones, la 2.5 et la version web
de la même façon.

## 2. Ce qui est vrai aujourd'hui

### 2.1 Dans le code

| Point               | Constat                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Dernière visite » | `user_telemetry` garde une ligne par membre : la dernière date, la plateforme, la version. La date d'avant est perdue.                                                                                           |
| Quand elle s'écrit  | Une fois par **lancement** (`session.ts`), jamais au retour dans une app restée ouverte.                                                                                                                         |
| Le premier jour     | Sur téléphone, rien ne s'écrit le jour de l'inscription : au lancement, le pseudo n'existe pas encore. Le membre n'apparaît qu'à son lancement suivant, s'il y en a un.                                          |
| L'heure             | Celle du téléphone. Sur la version web, celle du serveur.                                                                                                                                                        |
| La connexion        | L'app renouvelle sa connexion à l'ouverture ou au retour au premier plan, quand plus d'une heure a passé. Supabase date chaque renouvellement et les garde. **C'est un historique des visites qui existe déjà.** |
| Les gestes          | Presque tous datés en base : case remplie, publication, j'aime, commentaire, abonnement, pourquoi, item proposé, capsule, code, échange, signalement, blocage.                                                   |
| L'exception         | **Remplacer un titre dans une case déjà remplie ne laisse aucune date.**                                                                                                                                         |
| Les outils          | Six travaux réguliers tournent déjà en base par `pg_cron`, dont le récap Discord. Rien de neuf à installer.                                                                                                      |

### 2.2 En production, au 15 décembre 2026

| Mesure                                                                      | Nombre                                                     |
| --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Membres                                                                     | 107, dont 5 comptes de l'équipe, non comptés dans la suite |
| Ouvertures de l'app restées sans pseudo                                     | 57, déjà visibles page Utilisateurs                        |
| Membres avec une « dernière visite »                                        | 15                                                         |
| Inscrits depuis le 7 décembre absents de « dernière visite »                | 5 sur 9                                                    |
| Renouvellements de connexion gardés, depuis le 11 mai                       | 737                                                        |
| Jours ajoutés par un renouvellement automatique, sans personne devant l'app | 0                                                          |

La « dernière visite » actuelle rate donc la moitié des nouveaux. L'historique des
connexions, lui, remonte au premier jour de l'app.

### 2.3 Ce que les chiffres disent déjà

Calculés par la requête même de la migration, jouée en lecture seule, équipe
exclue. Deux comptes qui ressemblent à des
essais y sont encore : ils se retirent avec l'interrupteur (D10).

**Au bout de combien de jours ?** Le premier retour des 102 membres :

| Premier retour          | Membres |
| ----------------------- | ------- |
| Le lendemain            | 28      |
| 2 à 6 jours après       | 13      |
| 7 à 13 jours après      | 3       |
| 14 à 29 jours après     | 0       |
| 30 jours après, ou plus | 3       |
| Pas encore revenus      | 55      |

**La première semaine décide de tout** : 41 des 47 membres revenus l'ont fait dans
les six jours. Passé ce délai, presque personne ne revient de lui-même.

**Qui revient ?** Parmi ceux dont le délai est passé :

| Inscrits en        | Nombre  | Le lendemain  | La semaine d'après | Le deuxième mois |
| ------------------ | ------- | ------------- | ------------------ | ---------------- |
| Mai à juillet      | 12      | 2 sur 12      | 1 sur 12           | 2 sur 12         |
| Août               | 29      | 11 sur 29     | 8 sur 29           | 6 sur 29         |
| Septembre          | 15      | 1 sur 15      | 1 sur 15           | 0 sur 15         |
| Octobre            | 6       | 2 sur 6       | 2 sur 6            | 1 sur 4          |
| Novembre           | 24      | 6 sur 24      | 5 sur 24           | trop tôt         |
| Décembre, en cours | 16      | 6 sur 12      | 1 sur 2            | trop tôt         |
| **Ensemble**       | **102** | **28 sur 98** | **18 sur 88**      | **9 sur 60**     |

**Combien viennent ?** Les cinq dernières semaines :

| Semaine du            | Membres venus | dont nouveaux | Visites | dont sans geste |
| --------------------- | ------------- | ------------- | ------- | --------------- |
| 16 novembre           | 9             | 2             | 19      | 15              |
| 23 novembre           | 16            | 8             | 18      | 7               |
| 30 novembre           | 10            | 7             | 15      | 4               |
| 7 décembre            | 11            | 5             | 22      | 8               |
| 14 décembre, en cours | 12            | 4             | 15      | 2               |

**Qui ouvre sans rien faire ?** Depuis le 5 octobre, 65 visites sur 147. **C'est un
maximum** : un membre qui n'avait fait que remplacer un titre y passe pour
inactif, faute de date (§2.1). Le chiffre devient juste à la mise en service (D6).

**Les jours d'affilée**, utiles à la série de la v3 : 71 membres n'ont jamais fait
deux jours de suite, 15 en ont fait deux, 10 trois, 6 quatre ou plus. Le record
est de 11.

À lire avec prudence : ce sont de petits nombres. Une personne de plus ou de
moins change une ligne entière, d'où les « sur 12 » plutôt que des pourcentages.

## 3. Décisions

| N°  | Décision                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Une visite = un membre, un jour.** Téléphone ou navigateur, une ouverture ou dix dans la journée : une seule visite.                                                                                                                                                                                                                                                                                        |
| D2  | **Le jour change à minuit, heure de Paris**, comme les capsules et le récap. Un membre qui vit ailleurs est compté au jour de Paris.                                                                                                                                                                                                                                                                          |
| D3  | **Sont comptés les membres : ceux qui ont un pseudo.** Ni les profils d'invités, ni les ouvertures sans pseudo, qui restent page Utilisateurs.                                                                                                                                                                                                                                                                |
| D4  | **Le premier jour est celui où le compte reçoit son pseudo.** Pour un invité qui a réclamé son profil, c'est le jour de la réclamation : le bento composé avant par l'équipe n'est pas une visite. Ce jour est noté une fois et ne bouge plus, même si le compte est récupéré plus tard.                                                                                                                      |
| D5  | **« A fait quelque chose »** : s'inscrire, remplir ou remplacer une case, publier, aimer, commenter, suivre, écrire un pourquoi, proposer un item, ouvrir une capsule, valider un code, échanger, signaler, bloquer. **Ne compte pas** : regarder des bentos, lire Notifs, écouter un podcast, ni une publication faite par l'app toute seule. Un geste annulé ensuite compte toujours.                       |
| D6  | **Le remplacement d'un titre devient daté**, par un petit ajout en base, seulement quand c'est le membre lui-même qui remplace. S'il échoue, le choix du membre passe quand même.                                                                                                                                                                                                                             |
| D7  | **Un relevé toutes les heures, en base.** Il réunit les connexions, la « dernière visite », les notifications et les gestes des trois derniers jours. Le rejouer ne change rien. Aucune ligne de l'app ne bouge.                                                                                                                                                                                              |
| D8  | **Le passé est repris jour par jour depuis le 11 mai 2026**, une fois la politique de confidentialité à jour. _Arbitré._                                                                                                                                                                                                                                                                                      |
| D9  | **Les jours se gardent tant que le compte existe.** Ils partent avec lui. _Arbitré._                                                                                                                                                                                                                                                                                                                          |
| D10 | **Un interrupteur par compte**, « Compter dans la fréquentation », sur sa fiche. Pour l'équipe, les essais, et un membre qui le demande. Éteint : ses jours s'effacent et ne sont plus relevés, il sort de tous les totaux. Rallumé : il repart de ce jour-là, le passé ne revient pas ; il reste alors hors des retours, sinon il y passerait pour « pas revenu ». Le geste s'inscrit au journal. _Arbitré._ |
| D11 | **Trois retours** : le lendemain ; la semaine d'après (7 à 13 jours) ; le deuxième mois (30 à 59 jours). Une plage plutôt qu'un jour exact : avec une quinzaine d'inscrits par mois, presque personne ne revient pile le septième jour.                                                                                                                                                                       |
| D12 | **Le dessin : un carré par visite**, coloré si le membre a fait quelque chose, gris sinon. _Arbitré._                                                                                                                                                                                                                                                                                                         |
| D13 | **Toujours « 6 sur 12 », jamais un pourcentage seul.** Un groupe ne compte que ceux dont le délai est entièrement passé ; sinon la page écrit « trop tôt ».                                                                                                                                                                                                                                                   |
| D14 | **Les retours se lisent par mois d'inscription**, pas par semaine comme envisagé : une semaine compte deux à dix inscrits, trop peu pour lire quoi que ce soit.                                                                                                                                                                                                                                               |
| D15 | **Les jours d'affilée d'un membre se voient au back-office** : dans la liste Utilisateurs sous sa dernière visite, dès deux jours ; sur sa fiche, en cours et record. Un nombre, jamais la liste des dates. _Arbitré._                                                                                                                                                                                        |
| D16 | **La page Fréquentation ne montre que des totaux.** Aucun nom, aucun lien vers un compte.                                                                                                                                                                                                                                                                                                                     |
| D17 | **Discord : une ligne chaque jour**, « Membres venus hier : 6, dont 2 sans rien faire ». Hier, de minuit à minuit. _Arbitré._                                                                                                                                                                                                                                                                                 |
| D18 | **« Dernière visite » prend la plus récente des deux dates** : l'actuelle, ou le dernier jour relevé. La moitié des nouveaux n'y serait pas sinon.                                                                                                                                                                                                                                                            |
| D19 | **La série de la v3 aura sa propre table** (§10). Celle-ci est une statistique ; la série est une promesse faite au membre.                                                                                                                                                                                                                                                                                   |
| D20 | **Aucun service extérieur, 0 €.** Une ligne par visite : à vingt visites par jour, environ 7 000 petites lignes par an.                                                                                                                                                                                                                                                                                       |
| D21 | **Un troisième bloc, « Au bout de combien de jours reviennent-ils ? »** : le premier retour de chaque membre, par tranches, depuis l'ouverture de l'app, quelle que soit la période choisie. La phrase en tête dit combien l'ont fait dans les six jours. _Ajouté par Clément après le lot 1._                                                                                                                |

### 3.1 Ce qui a été écarté

- **Faire garder les jours par la « dernière visite » seule**, la première piste.
  Elle marche sans nouvelle version, mais elle rate le jour de l'inscription, donc
  la moitié des nouveaux, elle rate les retours dans une app restée ouverte, et
  elle n'a aucun passé : il aurait fallu attendre deux mois le premier chiffre.
- **Écrire la visite depuis l'app.** Il faudrait une version de plus, et les
  téléphones restés en 2.0.0 ne compteraient pas.
- **Compter le temps passé, les écrans vus ou le nombre d'ouvertures.** Rien de
  tout cela ne répond à la question, et c'est en savoir plus long que nécessaire.
- **Deux autres dessins** : quatre grands chiffres en tête, et une page en phrases.
- **Garder 13 mois seulement.** Proposé, non retenu (D9).

## 4. La page « Fréquentation »

Au menu du back-office, dans « App Mon Bento Pop », sous Utilisateurs. Planches :
`B.png`, `B-telephone.png`, `D-fiche.png`, dans `~/.cache/bento-recette/c56/planches`,
avec les vrais totaux du 15 décembre et des membres inventés.

### 4.1 Ce qu'elle contient

| Bloc                        | Contenu                                                                                                                                                                                  |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| En-tête                     | « Fréquentation », la mention « équipe et invités non comptés », et le choix **5 semaines** (par défaut), **3 mois**, **Tout**.                                                          |
| Les visites, jour par jour  | Une colonne par jour, un carré par membre venu. Au-dessus de chaque semaine : membres venus, dont nouveaux, visites, dont sans geste. Au survol d'un jour : sa date et ses deux nombres. |
| Est-ce qu'ils reviennent ?  | Une ligne par mois d'inscription : le nombre d'inscrits et les trois retours, chacun avec sa barre. Les mois anciens se regroupent sur la dernière ligne ; « Tout » les détaille.        |
| Au bout de combien de jours | Six lignes : le lendemain, 2 à 6 jours, 7 à 13, 14 à 29, 30 ou plus, et pas encore revenus, dont ceux inscrits depuis moins d'une semaine (D21).                                         |
| En bas                      | Ce que « trop tôt » veut dire ; que les carrés gris d'avant la mise en service sont un maximum ; l'heure du dernier relevé.                                                              |

### 4.2 Ses états

| État                                      | Ce qu'on voit                                                                                                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 mois, Tout                              | Une colonne par **semaine** au lieu d'un jour : un carré par membre venu, coloré s'il a fait quelque chose au moins une fois. À 91 colonnes, les jours seraient illisibles. |
| Plus de vingt dans une colonne            | Tout le dessin passe en barres de mêmes couleurs, chacune avec son nombre : mêler carrés et barres fausserait l'échelle.                                                    |
| Jour en cours                             | Le nombre du moment, à une heure près.                                                                                                                                      |
| Personne ce jour-là                       | La colonne est vide, le jour reste écrit.                                                                                                                                   |
| Relevé arrêté depuis plus de trois heures | Un bandeau : « Le relevé ne tourne plus depuis… ». Sans lui, une panne ressemblerait à une chute des visites.                                                               |
| Base pas encore à jour                    | « Pas encore en service », à la place des blocs ; la liste et la fiche restent comme avant.                                                                                 |
| Téléphone                                 | Les deux dernières semaines, et les retours en fiches au lieu d'un tableau.                                                                                                 |

### 4.3 La liste et la fiche

- **Liste Utilisateurs** : « 3 jours d'affilée » en petit sous la dernière visite,
  dès deux jours, si le dernier est aujourd'hui ou hier. Une étiquette « Non
  compté » à côté du pseudo quand l'interrupteur est éteint.
- **Fiche** : un cinquième repère, « Jours d'affilée », et dessous « record :
  4 jours ». Puis l'interrupteur « Compter dans la fréquentation », et sa phrase :
  « À éteindre pour l'équipe, un compte d'essai, ou un membre qui le demande : ses
  jours de visite s'effacent et ne sont plus gardés. » Éteindre demande une
  confirmation : l'effacement ne se rattrape pas.

### 4.4 Lisible par tous

Le gris et l'orange se distinguent aussi en noir et blanc, et chaque semaine porte
ses nombres écrits. Chaque colonne se lit au lecteur d'écran : « Lundi
14 décembre : 9 membres venus, 8 ont fait quelque chose ».

## 5. Discord

Une ligne, en tête du récap de 8 h, sous le titre, avant « Sur les dernières 24 h » puisqu'elle
parle d'hier, de minuit à minuit :

```
• 👀 Membres venus hier : **6**, dont **2** sans rien faire
```

Elle part tous les jours, même à zéro. « dont 1 sans rien faire » au singulier ;
rien après le nombre quand tout le monde a fait quelque chose. Si le relevé s'est
arrêté, elle le dit, « le relevé ne tourne plus », plutôt qu'un nombre trop bas. Des nombres
seulement, comme tout le récap. Ce sera la décision D12 de
[`RECAP-DISCORD.md`](./RECAP-DISCORD.md).

## 6. La base

Migration `apps/mobile/supabase/migrations/20261216100000_mesurer_le_retour.sql`, à
jouer sur « My Bento Pop ». Elle se rejoue sans rien changer. Noms choisis pour ne pas se confondre
avec `bento_visit_days`, qui compte les visites **reçues par un bento**.

| Élément                                       | Contenu                                                                                                                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `member_presence`                             | Une ligne par membre : son premier jour (D4), compté ou non, et depuis quand.                                                                                                 |
| `member_days`                                 | Une ligne par membre et par jour de visite : le jour, et `acted`, vrai s'il a fait quelque chose. `acted` ne redevient jamais faux.                                           |
| `member_days_state`                           | Une seule ligne : le jour de la mise en service, et l'heure du dernier relevé.                                                                                                |
| `member_days_sweep(p_since)`                  | Le relevé. Trois derniers jours par défaut ; s'il s'est arrêté plus longtemps, il reprend seul depuis la veille de son dernier passage. `2026-05-11` pour reprendre le passé. |
| Travail `member-days`                         | Toutes les heures, à la minute 7. Celui de 7 h 07 a donc fini la veille avant le récap de 8 h.                                                                                |
| Déclencheur sur `bento_items`                 | Au remplacement d'un titre par le propriétaire du bento, marque le jour. Toute erreur est avalée, comme pour les capsules.                                                    |
| `admin_frequentation(p_from)`                 | Tous les totaux de la page, en un appel, plus l'heure du dernier relevé.                                                                                                      |
| `admin_member_streaks(p_users)`               | Jours d'affilée, record et dernier jour des comptes demandés.                                                                                                                 |
| `admin_set_member_counted(p_user, p_counted)` | L'interrupteur : efface les jours en éteignant. Rend faux si rien n'a changé.                                                                                                 |
| `daily_recap_figures`, `daily_recap_text`     | Gagnent la ligne du §5, sans changer de signature, à partir de leur dernière version.                                                                                         |

### 6.1 Les droits

- Les trois tables sont fermées à l'app : protection par ligne allumée, aucune
  politique, tous les droits retirés à `anon` et `authenticated`. Les fonctions
  aussi. Seul le back-office les appelle, derrière `requireAdmin()`.
- « Compté ou non » vit dans `member_presence`, jamais dans `users`, que toute l'app
  peut lire : personne ne doit voir qu'un membre s'est opposé à la mesure.
- Les deux tables de membres suivent le compte : **suppression et changement d'identifiant en
  cascade**. Un compte récupéré (50) garde donc ses jours, un compte supprimé les
  emporte.

### 6.2 D'où vient une visite

| Source                       | Ce qu'elle apporte                                                            |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Renouvellements de connexion | L'ouverture et le retour au premier plan, téléphone et web, et tout le passé. |
| `user_telemetry`             | Le lancement, même dans l'heure qui suit un renouvellement.                   |
| `push_tokens`                | Le retour au premier plan des membres qui ont les notifications.              |
| Les gestes datés             | Le jour de l'inscription, et tout ce qui porte `acted`.                       |

Plusieurs sources exprès : si Supabase change un jour sa façon de garder les
connexions, les autres tiennent le compte le temps de corriger.

## 7. Le back-office

| Fichier                                                         | Changement                                                                                                                |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(protected)/frequentation/page.tsx`                    | **Neuf.** Commence par `await requireAdmin()`.                                                                            |
| `src/app/(protected)/frequentation/VisitsChart.tsx`             | **Neuf.** Le dessin des visites et sa bulle, au survol ou au doigt. Le reste de la page est rendu par le serveur.         |
| `src/lib/frequentation.ts` et son test                          | **Neuf.** Fonctions pures : semaines, colonnes, « trop tôt », regroupement des mois, phrases du lecteur d'écran.          |
| `src/components/AppShell/nav.ts`                                | La ligne « Fréquentation ».                                                                                               |
| `utilisateurs/page.tsx`, `UsersClient.tsx`                      | Jours d'affilée, « Non compté », dernière visite (D18).                                                                   |
| `utilisateurs/[id]/page.tsx`, `MemberCounted.tsx`, `actions.ts` | Le cinquième repère et l'interrupteur, inscrit au journal (`compte.frequentation`) seulement s'il a changé quelque chose. |
| `src/lib/audit-coverage.test.ts`                                | L'action de plus.                                                                                                         |
| `packages/supabase-mobile/src/types.ts`                         | Les trois fonctions. Le back-office ne lit jamais les tables.                                                             |
| `tailwind.config.ts`                                            | La couleur des données, `admin-data`.                                                                                     |

Rien ne change dans `apps/mobile`, hors la migration et ses contrôles.

## 8. La politique de confidentialité

Fichier `apps/landing/src/app/confidentialite/page.tsx`, **écrit**, à mettre en ligne
**avant** de jouer la migration : le relevé garde une donnée neuve, et reprend le
passé. La page « Supprimer mon compte » cite aussi « les jours où tu as ouvert
l'app ». Un test de bout en bout du site surveille les deux.

**§2.2, après « Données techniques de l'app », ajouté :**

> **Jours de visite de l'app** : pour chaque compte qui a un pseudo, les jours où
> l'app a été ouverte, sur téléphone ou dans un navigateur, sans l'heure ni la
> durée, et si quelque chose y a été fait ce jour-là (choisir un titre, commenter,
> aimer…), sans dire quoi. Ces jours sont déduits des connexions et de l'activité
> du compte, y compris pour le passé, depuis le 11 mai 2026. Seule l'équipe les
> lit, au back-office, sous forme de totaux et, pour un compte, du nombre de jours
> d'affilée.

**§3, ajouté :**

> **Jours de visite de l'app** : mesurer combien de membres reviennent, pour savoir
> si l'app leur en donne envie (intérêt légitime).

**§4, remplacé :**

> ~~**Données techniques de l'app** et **anciens pseudos** : tant que le compte
> existe.~~
>
> **Données techniques de l'app**, **jours de visite** et **anciens pseudos** : tant
> que le compte existe. Sur simple demande, les jours de visite d'un compte sont
> effacés et ne sont plus relevés.

La date de mise à jour de la page se met au jour de la fusion (§12).

**Ce qui ne bouge pas** : les fiches d'Apple et de Google déclarent déjà les
interactions avec l'app, à des fins d'analyse
([UX-29, §6.2 et §6.4](./UX-29-RECETTE-DE-SORTIE.md)). « Exporter mes données » non
plus : comme la « dernière visite », ces jours se donnent sur demande, par
l'équipe.

## 9. Contrôles : fait quand

### 9.1 Lot 1, passés le 15 décembre 2026

Sur une base Supabase locale à part, `apps/mobile/scripts/check-member-days-local.sql`,
annulé à la fin : **52 contrôles tenus, aucun manqué**.

- [x] Une connexion, un lancement ou un geste donne un jour ; dix dans la journée
      n'en donnent qu'un.
- [x] 23 h 59 et 0 h 01, heure de Paris, tombent le bon jour, été comme hiver.
- [x] Rejouer le relevé ne change aucune ligne ; arrêté, il se rattrape seul.
- [x] Remplacer un titre marque le jour ; un remplacement par l'équipe ou par un
      autre, non ; si le marquage échoue, le titre est quand même remplacé.
- [x] Un invité qui réclame son profil arrive ce jour-là, pas avant, par la vraie
      fonction de réclamation.
- [x] Un compte récupéré garde ses jours et son premier jour, par la vraie fonction
      de récupération.
- [x] Un compte éteint n'a plus de jours, et le relevé ne lui en redonne pas ;
      rallumé, il repart du jour même.
- [x] Un compte supprimé emporte ses jours.
- [x] « Trop tôt » tant que le délai n'est pas entièrement passé, au jour près.
- [x] Un client de l'app ne lit ni les tables ni les fonctions.

**Ces contrôles mordent** : vingt-deux règles cassées exprès dans la migration, vingt
et une vues. La dernière ne change rien : le relevé retire de lui-même les jours d'un
compte éteint.

**Les vrais chiffres** : la requête de la migration, jouée en lecture seule sur la
production, rend ceux du §2.3, aux mêmes semaines et aux mêmes mois.

**Les autres chantiers** : tous les contrôles de base de `apps/mobile/scripts`
rejoués avec la migration, sauf `check-account.mjs`, qui demande une boîte mail
d'essai. Réclamation, récupération, récap Discord, capsules, échanges, droits et
parcours d'écriture de l'app passent. Six échouent, **à l'identique sans la
migration** : `check-bentos-multi.sql` et `check-search-bentos.mjs`, qui attendent
des données de départ ; `check-push.sql`, qui compte d'anciens travaux planifiés ;
`check-publication.sql`, `check-visits.sql` et `check-garde-fous.sql`, dont la cause
n'a pas été cherchée ici.

**La tenue** : avec 5 000 membres et 300 000 connexions, le relevé de chaque heure
prend 0,04 seconde, la reprise du passé 1,2 seconde, la page entière 0,2 seconde.

### 9.2 Lot 2, passés le 15 décembre 2026

Dans un vrai navigateur, sur la base locale et 102 membres inventés, compte
d'équipe local.

- [x] La page aux trois périodes, de 390 à 1 440 points de large : rien ne déborde.
- [x] La bulle d'une colonne, à la souris et au doigt, sans sortir du cadre ; la
      phrase du lecteur d'écran.
- [x] Les états rares : jour vide, barres, relevé arrêté, relevé jamais passé, base
      pas encore à jour, personne à compter.
- [x] La liste : jours d'affilée, « Non compté », dernière visite.
- [x] L'interrupteur : rien ne s'efface avant la confirmation ; éteint, les jours
      partent ; rallumé, il ne demande rien ; une seule ligne au journal par
      changement, même au double clic, sans adresse.
- [x] Un profil invité n'a ni repère ni interrupteur ; un compte supprimé entre-temps
      est refusé avec une phrase claire.
- [x] 661 tests, dont 27 neufs ; `page-guards`, `audit-coverage` et `nav` verts ;
      lint, typage et build.

Quatre défauts trouvés à l'écran et corrigés : au téléphone, le choix de période
coupait le titre ; la bulle partait dès qu'on levait le doigt ; une jauge à 1 sur 29
se réduisait à un éclat ; le premier du mois s'écrivait « 1 juin ».

### 9.3 Lot 3, passés le 15 décembre 2026

La mise en service, répétée dans l'ordre du §12 sur une base locale neuve : toutes
les migrations sauf celle-ci, et 100 membres inventés qui n'ont que des connexions et
des gestes datés, jusqu'aux bords de minuit, sans aucun jour de visite.

- [x] Avant la migration : la page dit « Pas encore en service », la liste ne change
      pas.
- [x] La migration, collée d'un bloc, rend 215, le nombre exact de jours attendus ;
      les 30 semaines sont identiques une à une. Rejouée, elle rend 0.
- [x] `check-member-days.sql` : ses huit verdicts à `true`.
- [x] Trois comptes d'équipe éteints depuis leur fiche : les totaux et la ligne
      Discord baissent d'autant, et un relevé complet ne ramène rien.
- [x] Un vrai compte, par la vraie connexion : sans pseudo, rien ; inscrit, un jour
      avec geste ; rouvert deux jours après sans rien faire, un jour sans geste. Il ne
      peut lire ni ses jours ni la page. Supprimé, tout part avec lui.
- [x] `pg_cron` lance le relevé tout seul.
- [x] La ligne Discord dit le même nombre que la page ; relevé arrêté, elle le dit.
- [x] La politique, sur ordinateur et au téléphone ; 136 tests de bout en bout du site.

### 9.4 Fait quand

**En production**, en lecture seule :

- [ ] `check-member-days.sql` : tous ses verdicts à `true`, et des semaines qui
      retombent sur celles du §2.3.
- [ ] Le lendemain, la ligne Discord dit le même nombre que la page.

## 10. Et la série de la v3 ?

La session « série par jour » peut partir de ce chantier, sans s'appuyer sur sa
table (D19) :

|                      | Jours de visite (56)     | Série (session 2)      |
| -------------------- | ------------------------ | ---------------------- |
| Pour qui             | L'équipe                 | Le membre              |
| Ce qui compte        | Ouvrir l'app             | Faire le geste du jour |
| Quand                | Relevé, à une heure près | Au moment même         |
| S'efface sur demande | Oui                      | Non, c'est son acquis  |
| Jokers, pauses       | Non                      | À décider là-bas       |

Une erreur d'une heure est sans effet sur une statistique ; sur une série, c'est
une flamme perdue à tort. Le lien est simple : quand la série existera, répondre à
la question du jour deviendra **un geste de plus** dans le relevé, et la page dira
si elle fait revenir.

Côté vocabulaire, « jours d'affilée » reste au back-office, pour les visites ;
« série » reste dans l'app, pour le jeu.

## 11. Lots

Effort **M**, trois lots, chacun validé avant le suivant.

1. **La base** : tables, relevé, déclencheur, reprise du passé, interrupteur,
   totaux, ligne Discord, et `check-member-days.sql`.
2. **Le back-office** : la page, la liste, la fiche, l'interrupteur.
3. **La politique de confidentialité et la recette d'ensemble**, documentation
   comprise.

Estimation : environ 100 000 jetons à écrire, soit un quart d'heure d'écriture
pour l'agent. S'y ajoutent les contrôles en base, les tests, les builds et les
captures, dont la durée dépend de la machine, et les relectures de Clément entre
deux lots.

## 12. Mise en service

Prévue après l'envoi de la 2.5 aux stores, pour ne rien bouger en base avant. Avancée le
17 décembre 2026 : les quiz partent avec la 2.5, et leur migration a besoin de celle-ci.

1. **Mettre la date du jour** en tête de la politique de confidentialité
   (`updatedAt`), puis **fusionner**. La politique part en ligne avec la landing. Le
   back-office se met à jour : la page dit « Pas encore en service ».
2. **Vérifier la politique en ligne**, avant tout le reste.
3. **La migration**, dans l'éditeur SQL de « My Bento Pop »
   (`ggjgktbcqumfxrixcdyx`), pas dans le Studio du site. Elle crée les tables, lance
   le relevé et reprend le passé. L'éditeur peut prévenir d'une opération
   destructrice : c'est le déclencheur reposé et l'effacement des comptes éteints, on
   confirme. Résultat attendu : un nombre, celui des jours repris, 350 au 15 décembre,
   équipe comprise, quelques-uns de plus par jour écoulé. Puis
   `check-member-days.sql`, en lecture seule : ses huit verdicts à `true`.
4. **Éteindre l'interrupteur** des 5 comptes de l'équipe, et des 2 comptes qui
   ressemblent à des essais si c'en sont. Sans cela, les totaux les comptent.
5. **Comparer** la page aux chiffres du §2.3.
6. **Le lendemain à 8 h**, la ligne Discord.

Revenir en arrière : arrêter le relevé, par `select cron.unschedule('member-days');`.
Rien d'autre dans l'app n'en dépend. Discord dit alors « le relevé ne tourne plus »
dès le lendemain matin.

## 13. La roadmap et le récap Discord

Faits avec le code : la ligne du 56 et sa place dans « Ce qui reste », le prochain
numéro libre, **57**, et la décision D12 de [`RECAP-DISCORD.md`](./RECAP-DISCORD.md).
Une fois la page en service, le 56 passe à « livré » dans la roadmap et quitte « Ce
qui reste ».

## 14. À savoir

- **Le passé est un peu moins juste que la suite.** Les remplacements de titre n'y
  sont pas (§2.1), et un compte supprimé depuis n'y est plus du tout.
- **Supprimer un compte fait baisser un peu les chiffres passés.** C'est voulu.
- **Rouvrir l'app dans l'heure, de part et d'autre de minuit**, sans rien y faire et
  sans la relancer, peut faire manquer le second jour.
- **Un onglet web laissé ouvert et visible** renouvelle sa connexion tout seul et
  peut compter un jour de trop. Aucun cas trouvé dans le passé.
- **Un membre perdu qui avait refait un profil avant de récupérer l'ancien** garde
  les jours de l'ancien ; ceux du profil refait partent avec lui, sauf les trois
  derniers, que le relevé retrouve.
- **Une mise à jour de Supabase** peut changer la façon dont les connexions sont
  gardées. Une chute nette des visites sans chute des gestes en serait le signe.
- **Le vote aux sondages ne compte pas comme un geste** : il vit dans la base du
  site, sans lien avec le compte de l'app.
