# Achievement

Une médaille de succès : une Popy sur sa teinte, cerclée d'encre, et son titre. **Un seul modèle pour tous les succès**, y compris ceux que l'équipe crée au back-office : aucun dessin propre à un succès, seulement un titre, une Popy et une teinte.

**Le consommateur fournit** : `label`, `mood` (une des 9 Popys), `color` (une teinte du garde-manger). Pour un succès à débloquer : `locked`, et s'il se compte `progress` (« 3/5 ») avec `unit` (« items validés »). `size` : `m` dans la grille, `l` dans la feuille du succès. `hideLabel` quand le titre est écrit à côté.

- **Obtenu** : la Popy en couleur sur sa teinte, contour encre et ombre franche.
- **À débloquer** : en retrait. La Popy passe en gris sur `bg-sunken`, contour `border-strong`, sans ombre, avec un cadenas. Sous le titre, une barre fine et le compte « 3/5 » quand le succès se compte ; rien pour un succès en une fois (Premier bento).
- C'est un bouton : il ouvre la feuille du succès. Le lecteur d'écran dit « Éclaireur, à débloquer, 3 sur 5 items validés » ou « Défricheur, obtenu ».
- Débloquer un succès joue `Confetti` et un retour haptique de succès, avec le `Toast` du succès (`title`, `mood`, `color`) ; puis sa ligne arrive dans Notifs.
- À partir de 150 % de texte, la grille passe à deux médailles par rangée.
