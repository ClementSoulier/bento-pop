# CapsuleWrap

Les trois emballages d'une capsule (D14), tirés au hasard à chaque ouverture, dessinés en code (SVG) :

- **La capsule de distributeur**, redessinée pour ne rien rappeler d'une Poké Ball : une coque ovale, un dessus translucide où l'on devine la vignette, une jointure à pas de vis, et l'autocollant de provenance. Ni bouton au centre, ni bandeau sombre.
- **Le furoshiki** : un tissu à pois noué, l'étiquette accrochée au nœud.
- **L'onigiri** : le film de konbini avec ses languettes 1, 2, 3, l'étiquette sur le film.

**Le consommateur fournit** : `wrap`, `origin` (`semaine`, `succes`, `edition` : l'autocollant et la teinte), `state` (`closed`, `hold` avec `progress` de 0 à 1, `open1`, `open2`), `size`, `card` (la vignette dont le dos sort à l'état `open2`).

- **Un seul geste pour les trois** : l'appui maintenu, 600 ms, l'anneau se remplit ; toujours avec le bouton « Ouvrir », qui ouvre d'un toucher (c'est aussi le chemin de VoiceOver).
- L'animation change d'un emballage à l'autre, pas le geste. Le dos (série et rareté), la révélation et la version sans animation sont les mêmes.
- **Couleurs** : la coque, le tissu ou l'étiquette prennent la teinte de la provenance : ramune pour la semaine, wasabi pour un succès, sakura pour une édition. L'anneau de l'appui : tokens `hold-ring` et `hold-track`.
