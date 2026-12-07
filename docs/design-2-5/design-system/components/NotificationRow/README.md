# NotificationRow

Une ligne de « Quoi de neuf ? ».

**Le consommateur fournit** : `kind` (`follow`, `comment`, `like`, `validated`, `refused`, `edition`, `achievement` ; **2.5** : `capsule` avec `origin`, `trade` pour un échange), `mood` et `color` pour un avatar ou un succès, `time`, et le texte en enfants (pseudos en `<b>`).

- Le texte dit qui a fait quoi, avec les pseudos en gras ; l'heure suit en `text-tertiary`.
- **2.5** : une capsule qui attend montre la capsule en petit : « Une capsule t'attend : **la capsule de la semaine** ».
- **2.5, chantier 47** : un échange (`trade`) montre la flèche double dans son médaillon : proposé, accepté, refusé, expiré. Le texte nomme les deux vignettes ; la ligne ouvre l'échange.
