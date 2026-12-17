# Chantier 63 · Demander les notifications une bonne fois

**État** : planifié, dessiné, codé et essayé en local le 17 décembre 2026 (§7). Demandé par Clément le
même jour : « on est pas assez agressif et donc on loupe plein de joueurs », demander
toutes les notifications dès que le premier Bento est complété, chacun coupant ensuite ce
qu'il veut dans les réglages.

## 1. Ce qu'on perd aujourd'hui

Mesuré en production le 17 décembre 2026, en totaux :

| Membres                                         | Joignables | Éditions allumées |
| ----------------------------------------------- | ---------- | ----------------- |
| 52 ont publié un bento                          | 14         | 12                |
| 16 ont publié leur premier bento depuis le 5/12 | 9          | 7                 |

Petits nombres, à lire comme une tendance. Parmi les 38 injoignables, la plupart n'ont sans
doute pas encore ouvert une version 2, la seule qui sache envoyer : ils passeront par la 2.5.

Pourquoi : l'app a **cinq demandes, chacune pour une seule chose**, et la plus importante
arrive en dernier.

| Moment                        | Ce qu'on demande             | Ce que « Oui » allume        |
| ----------------------------- | ---------------------------- | ---------------------------- |
| On propose un item            | Prévenir quand il est validé | Tout, sauf éditions et série |
| Après la première publication | Prévenir des éditions        | Les éditions                 |
| On quitte un bento prêt       | Le rappeler demain           | Un rappel, une fois          |
| Onglet Notifs                 | Une carte, rangée 30 jours   | Tout, sauf éditions et série |
| Deuxième jour de série        | Un signe le soir             | La série                     |

La demande d'après la publication passe derrière la feuille « Garde ton bento », ne vient
pas quand une case attend sa validation, et « Non merci » la fait taire pour toujours.

## 2. Ce qui change

1. **Une seule demande**, la même partout : trois exemples de vraies notifications, une
   phrase qui dit ce qu'on envoie et où le couper, « Activer les notifications » et « Plus
   tard ».
2. **« Activer » allume tout** : items, éditions, abonnés, j'aime, commentaires, comptes
   suivis, succès, échanges, série.
3. **Elle vient dès que la dernière case du premier bento est remplie**, avant « Publier ».
   « Garde ton bento » reste après la publication : une question par étape, plus jamais deux
   de suite.
4. **« Plus tard » n'est plus un adieu** : elle revient au moment fort suivant, trois jours
   plus tard au moins, trois fois au plus. Ensuite, seule la carte de l'onglet Notifs reste.
5. **Les membres d'avant** la voient à leur première ouverture de la 2.5.
6. **Refusée dans la boîte du téléphone**, elle ne peut plus revenir sur iPhone : l'onglet
   Notifs montre alors où les rallumer.

## 3. Les règles

| #       | Règle                                                                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1**  | La feuille de l'app vient toujours avant la boîte du système : iOS ne montre la sienne qu'une fois                                                                               |
| **R2**  | La feuille nomme les éditions et dit où tout couper. C'est l'accord explicite que demande la règle 4.5.4 d'Apple (remplace D6 et D20 du chantier 17)                             |
| **R3**  | Un interrupteur éteint à la main le reste : « Activer » n'allume que les éditions et la série, les seules lignes éteintes d'origine, sauf coupées à la main                      |
| **R4**  | Le titre suit le moment : « On te tient au courant ? », « On te prévient quand « X » est validé ? », « On te fait signe le soir ? ». Le reste ne change pas                      |
| **R5**  | La série n'est citée que si elle est allumée                                                                                                                                     |
| **R6**  | Activées, un bento prêt et pas publié se rappelle le lendemain à 18 h, une fois, sans question. La question en quittant le composer et le lien « Me le rappeler demain » partent |
| **R7**  | Réseau absent : dix secondes au plus, puis on le dit, et la question revient                                                                                                     |
| **R8**  | Rien sur le web, qui n'envoie pas de notifications                                                                                                                               |
| **R9**  | Une seule question à la fois : si « Garde ton bento » attend, les notifications passent leur tour jusqu'à l'ouverture suivante                                                   |
| **R10** | Déjà accordées, il ne manque que la série (allumée plus tard) : elle se demande au soir d'une bouchée, nulle part ailleurs                                                       |

## 4. La technique

Rien de natif et aucune migration : les neuf interrupteurs existent depuis celle du chantier
59, jouée le 17 décembre. Tout peut aussi partir par mise à jour à distance.

| Fichier                                             | Ce qu'il porte                                                                          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `lib/notification-ask.ts`                           | Quand demander, ce que dit la feuille, ce que « Activer » allume : pur et testé         |
| `lib/push-runtime.ts`                               | `offerNotifications(moment)`, seule porte, et `enableNotifications()`, seul « Activer » |
| `components/notifications/NotificationPreviews.tsx` | Les trois exemples, retirés dès 130 % de texte                                          |
| `PushOffer`, `NotificationSettings`                 | La carte « coupées », et le même « Activer »                                            |
| `lib/ready-reminder.ts`, `app/(tabs)/compose.tsx`   | Le rappel du bento prêt, programmé dès que les notifications sont permises              |

Les moments, et où la feuille monte :

| Moment                                   | Où                                                        |
| ---------------------------------------- | --------------------------------------------------------- |
| La dernière case d'un bento              | Le composer, une seconde et demie après, confettis tombés |
| L'ouverture de l'app, bento déjà complet | Le composer, seulement si la demande n'a jamais été vue   |
| Un item proposé                          | Le composer, la recherche refermée                        |
| Un bento publié, à partir du deuxième    | Sa page                                                   |
| Une édition rejointe                     | Le composer                                               |
| Un quiz fini                             | L'onglet, au retour, sauf qui part composer               |
| Un jour de série sans récompense         | L'écran « Ta série »                                      |

## 5. Arbitré par Clément le 17 décembre 2026

1. Après « Plus tard » : **trois fois, trois jours d'écart**, puis la carte de Notifs seule.
2. Dans les versions **iOS 25 et Android 23**, avec les quiz et la série.

## 6. Écarté

- **Demander dès l'ouverture de l'app** : avant le moindre geste, la boîte se refuse par
  réflexe, et sur iPhone c'est définitif.
- **Les notifications discrètes d'iOS**, accordées sans demander : elles arrivent sans bruit
  ni bannière, au fond du centre, et brouilleraient le compte des vrais accords.

## 7. Essayé en local le 17 décembre 2026

Versions compilées sur le Mac, sur une base d'essai : iPhone 17 Pro, iPhone SE, Android 17, et
le web sous Chrome et Safari.

| Parcours                                              | Résultat                                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Membre d'avant, première ouverture                    | La feuille, puis la boîte du système ; « Autoriser » allume les neuf réglages           |
| « Les éditions » coupées à la main                    | Elles le restent, plus aucune demande                                                   |
| Nouveau venu, sixième case                            | Les confettis, puis la feuille ; publié ensuite, « Garde ton bento » seule              |
| « Plus tard », quatre jours après, fin d'un quiz      | « On te fait signe le soir ? » sur « Ta série »                                         |
| Refus dans la boîte du système                        | La carte « Tes notifications sont coupées » et « Ouvrir les réglages », plus de demande |
| Accord donné plus tard dans les réglages du téléphone | « Tout activer », sans boîte du système                                                 |
| Serveur figé                                          | Un message au bout de dix secondes, puis tout s'allume au second essai                  |
| Item proposé en dernière case                         | Une seule demande, au nom de cet item                                                   |
| Quiz fini, puis « Composer mon bento »                | Rien au départ du quiz, la demande à la dernière case                                   |
| Bento prêt, pas publié                                | Le rappel est posé au lendemain 18 h, et retiré à la publication                        |
| Très grand texte, thème sombre, petit écran           | Les exemples se retirent, les deux boutons restent visibles                             |
| Web, invité puis membre                               | Aucune demande, aucune carte                                                            |

Reste à voir sur un vrai téléphone : recevoir le rappel de 19 h et celui de 18 h.
