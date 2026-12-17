# Chantier 64 · Noter l'app sur les stores

**État** : demandé, arbitré et codé le 17 décembre 2026, pour la 2.5 (iOS 25, Android 23).

## 1. Ce que ça fait

1. **La fenêtre d'étoiles du téléphone** se propose à la première série complétée : sept
   jours d'affilée, ou une première boîte de vignettes complète, la première des deux.
2. **« Noter l'app », en tête des Réglages**, ouvre le store à tout moment : l'avis à écrire
   sur iPhone, la fiche de l'app sur Android.

## 2. Les règles

| #      | Règle                                                                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1** | La fenêtre est celle d'Apple et de Google, sans texte à nous. Apple refuse les demandes maison, Google les questions posées avant la sienne (« Tu aimes l'app ? »)           |
| **R2** | Elle attend d'être revenu sur un onglet, sans autre demande en attente : jamais par-dessus une capsule ou une boîte qui se ferme                                             |
| **R3** | Une fois par téléphone. L'app fermée avant, elle revient à la série complétée suivante                                                                                       |
| **R4** | Les deux systèmes décident seuls de la montrer, sans le dire à l'app. D'où la ligne des Réglages, le seul chemin garanti                                                     |
| **R5** | Rien sous TestFlight, rien sur le web, rien sur une version installée avant le module : l'app le cherche sans l'importer, une mise à jour à distance ne peut donc pas casser |

## 3. La technique

- `expo-store-review` 57.0.3, officiel et gratuit. Il est natif : il faut de nouvelles
  versions, 24 et 22 ne l'ont pas.
- `lib/store-review.ts` retient qu'une série vient d'être complétée ; `StoreReviewHost`
  attend le moment calme et appelle la fenêtre.
- Les deux départs : `StreakEnd` (jour 7, 14, …) et la boîte qui se ferme dans
  `app/album/[seriesId].tsx`.
- Aucune migration, aucune donnée envoyée chez nous : on ne sait ni si la fenêtre s'est
  montrée, ni la note.

## 4. Ce qui ne s'essaie pas au simulateur

Sur Android, la fenêtre ne paraît que pour une app installée par le Play Store, la piste de
test interne comprise.

## 5. Essayé en local le 17 décembre 2026

Vraies versions compilées avec le module, iPhone 17 Pro et Android 17 simulés.

| Parcours                                       | Résultat                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| iPhone, septième jour                          | « Boîte pleine ! » sans rien par-dessus, puis la fenêtre d'étoiles sur l'onglet    |
| Puis une boîte de vignettes, même téléphone    | Rien : une fois par téléphone                                                      |
| iPhone neuf, la boîte de vignettes la première | La boîte se ferme, la fenêtre vient une fois sur l'onglet Collection               |
| Android, septième jour                         | Google reçoit la demande et répond, sans fenêtre : l'app ne vient pas de son store |
| « Noter l'app », Android                       | Ouvre le Play Store                                                                |
| « Noter l'app », iPhone                        | Part vers l'App Store, que le simulateur n'a pas : à voir sur un vrai téléphone    |
| Le même code dans une app sans le module       | Aucune fenêtre, aucun plantage                                                     |
