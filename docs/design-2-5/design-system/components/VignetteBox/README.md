# VignetteBox

Une boîte : une série de 1 à 9 vignettes, posée sur le plateau du bento (E1, D15).

**Le consommateur fournit** : `title`, `tint`, `items` (des vignettes, chacune avec `empty`, `count` pour les doubles et `isNew`), `width` (370 pt par défaut), `lid` (`closed` ou `open` pour une boîte complète), `header`, `interactive`, `illustration` (l'image de boîte complète, si Rob en fait une).

- **Des rangées de vignettes entières** : deux par rangée avec le nom (boîtes de 1, 2 et 4), trois sans le nom (3, 5 à 9).
- **Les cases vides** montrent la silhouette, le numéro et la rareté.
- **Les doubles** s'empilent sur leur case : « ×3 » dit le nombre d'exemplaires.
- **« Nouvelle »** marque une vignette arrivée depuis la dernière visite.
- **La boîte complète se ferme avec son couvercle** : la teinte de la série et ses pois, un bandeau riz, l'étiquette « Complète · 5/5 ». L'illustration de Rob, si elle existe, remplace la teinte et les pois. Un toucher sur le couvercle le soulève.
- Chaque case est un bouton : une vignette ouvre sa fiche, une case vide dit comment l'obtenir. Le lecteur d'écran lit le nom, la série, le numéro, la rareté, et « pas encore obtenue ».
