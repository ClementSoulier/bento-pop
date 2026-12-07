# Coachmark

Une bulle d'explication, posée près de ce qu'elle désigne. À la 2.5, une seule : à la première ouverture de La table, sous la cloche des notifications (A1).

**Le consommateur fournit** : `title`, `message`, `action` (« Compris »), la position (`top`, `left`, `right`), `width`, `arrowX` (l'abscisse de la flèche dans la bulle), `arrow` (`bottom` pour une flèche en bas).

- Elle ne bloque rien : elle part avec « Compris », ou au premier toucher sur la cloche. Elle ne revient jamais.
- Le lecteur d'écran l'annonce une fois (`role="status"`).
- Couleurs : `coachmark-bg` et `coachmark-fg`, qui s'inversent dans le thème sombre.
