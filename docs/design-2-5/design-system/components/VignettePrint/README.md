# VignettePrint

La carte imprimée (D18) : la vignette sur une planche de **69 × 94 mm**, soit la carte de 63 × 88 mm et **3 mm de fond perdu** tout autour. Ce que le back-office assemble dans le PDF prêt à imprimer (une page par carte, recto puis verso).

**Le consommateur fournit** : les mêmes données que `Vignette`, `side`, et `guides` pour voir la coupe (tirets) et la **zone sûre à 5 mm** de la coupe (pointillés) ; les repères ne s'impriment jamais.

- **Le fond va jusqu'au fond perdu** : riz, reflets de la brillante ou encre de la légendaire.
- **Pas de bord d'encre ni d'ombre** : la coupe fait le bord. Un filet si près de la coupe se verrait de travers d'une carte à l'autre.
- **L'anneau de rareté** est à 3,2 mm de la coupe, comme à l'écran.
- **La fenêtre, l'étiquette, la pastille et le sceau** tiennent dans la zone sûre.
- Le reflet de la brillante ne s'imprime pas : son fond à reflets suffit.
- **Le verso de la carte à code** (`side: 'code'`, chantier 46, gabarit `e05`) : place fixe, mesurée sur le composant, qui ne bouge pas avec le texte.
  - en-tête de 10,2 mm à 8,2 mm de la coupe du haut : la série sur une ligne (18 signes au plus), puis « Exemplaire 37 sur 200 » ;
  - tuile blanche de 26 × 26 mm, centrée, de 20,2 à 46,2 mm ; le QR de 22 × 22 mm au milieu (version 3, 29 modules de 0,76 mm, correction M), 2 mm de silence ;
  - le code en clair de 48 à 53,4 mm : Fredoka SemiCondensed Bold, 5,4 mm de corps (15 pt), capitale de 3,8 mm, approche +12 %, lisible à 30 cm ; jamais de 0, de O, de 1 ni de I ;
  - la consigne de 55,2 à 66,6 mm au plus (3 lignes de 2,9 mm de corps) ; le logo, 9 mm de haut, finit à 5 mm de la coupe.
