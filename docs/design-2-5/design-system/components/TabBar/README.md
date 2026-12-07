# TabBar

Les cinq onglets de l'app, Compose au centre dans sa pastille jaune.

**Le consommateur fournit** : `active` (`table`, `trouver`, `compose`, `notifs` ou `collection`, `profil`), `notifs` (nombre de nouveautés), `mood` et `color` de l'avatar de la personne pour l'onglet Profil. **2.5** : `collection` (l'onglet Collection prend la place de Notifs) et `capsules` (le point d'une capsule qui attend).

- Toujours les cinq onglets, dans cet ordre, libellés visibles.
- L'onglet courant passe en icône pleine et en libellé gras ; l'onglet Profil montre l'avatar cerclé.
- Visible sur les racines et les écrans poussés ; masquée sous une feuille, une boîte de dialogue ou un parcours de compte.
- **2.5, choix A1** : Collection, icône vignette, prend la place de Notifs ; les notifications montent sous la cloche à compteur de La table. Un point sur Collection quand une capsule attend ; le lecteur d'écran dit « Une capsule à ouvrir ».
- **Collection coupée à distance** : sans `collection`, la barre est exactement celle de la 2.0.0, avec Notifs. **Notifs coupé** : la barre ne bouge pas, la cloche de La table disparaît.
