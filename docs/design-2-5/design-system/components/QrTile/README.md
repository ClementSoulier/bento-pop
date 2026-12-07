# QrTile

Un QR à montrer, sur sa tuile blanche cerclée d'encre : l'échange en vrai (x05) et, en très grand, l'écran du stand (e04). Avec `seconds`, une barre dit le temps qui reste.

**Le consommateur fournit** : `src` (l'image du QR), `size` (le côté de la tuile, 240 par défaut), `seconds` et `period` (30 par défaut) pour la barre, `caption` (le texte sous la barre ; « Nouveau code dans 23 s » par défaut), `label` (ce que dit le lecteur d'écran).

- **Le QR reste noir sur blanc** dans les deux thèmes, avec sa zone de silence : la tuile ne prend jamais la couleur du fond.
- La barre se vide en continu (linéaire) ; le nouveau QR arrive en fondu de 200 ms. Animations réduites : sans fondu, la barre saute de seconde en seconde.
- Le texte sous la barre dit la même chose que la barre : le temps ne se lit jamais à la barre seule.
- Un QR périmé ne s'affiche jamais : hors connexion, l'écran montre « Connexion perdue, on réessaie » à la place.
