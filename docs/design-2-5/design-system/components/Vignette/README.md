# Vignette

Une vignette de la collection (D1), dans le cadre « plateau » (D12) : fond riz cerclé d'encre, fenêtre teintée à pois, étiquette blanche. Le même dessin sert partout : l'app, l'aperçu du back-office, le site, l'écran du stand et la carte imprimée (voir `VignettePrint` et le composant web `bento-vignette` dans `code-source/2-5/web`).

**Le consommateur fournit** :
- le contenu, `kind` : `popy` (`mood`, une des 9 Popys), `photo` (`src`, un PNG détouré), `image` (`src` en 16:9, avec `ep` et `duration` si c'est un épisode) ou `quote` (`quote` et `quoteMeta`) ;
- `name`, `series`, `number`, `total`, `rarity` (`courante`, `rare`, `brillante`, `legendaire`), `tint` (une des 7 teintes) ;
- `back` (le texte du dos, 220 signes au plus), `provenance` (« Code de l'épisode 142 ») et, pour une légendaire, `serial` (« 37/200 », le numéro de l'exemplaire) ;
- `side` : `recto`, `verso` (le texte du dos) ou `dos` (le dos anonyme du tirage : la série et la rareté seulement) ;
- `width` (en points ; la hauteur suit, 63 × 88) et `size` : `m` avec l'étiquette, `s` sans (le nom passe au lecteur d'écran) ;
- `empty` : pas encore obtenue ; `interactive` : un bouton ; `static` : reflet figé.

- **La rareté (C1)** se lit à la pastille qui la nomme (rond, losange, étincelle, couronne, et le mot) et au cadre qui monte en gamme : rien pour la courante, un anneau pour la rare, fond à reflets et reflet qui passe pour la brillante, fond encre, anneau jaune et sceau numéroté pour la légendaire. Jamais la couleur seule.
- **Pas encore obtenue (D19)** : silhouette du contenu, numéro dans la série et rareté, bord en tirets. En taille M, l'étiquette montre la provenance à la place du nom. Le nom est dans la fiche et au lecteur d'écran.
- Toutes les mesures sont en millimètres de la carte : `--u` vaut 1 mm à l'écran (3 pt en taille M, 189 × 264).
- **La vignette est un objet** : elle garde ses couleurs dans le thème sombre ; seule la case vide suit le thème (tokens `case-empty-*`).
- Le texte imprimé sur la vignette suit sa taille, pas le réglage de taille du texte. Tout ce qu'il dit est aussi dans la fiche, en texte qui suit le réglage, et au lecteur d'écran : « Popy gêné, Les Popys, 5 sur 9, courante, pas encore obtenue ».
- **Le reflet de la brillante** passe toutes les 4,2 s ; animations réduites : figé.

**2.5, chantier 46 · les événements**
- `eventName` (ou `eventLogo`) pose un badge sur l'image, en bas à gauche : « Japan Expo 2027 ». Il ne remplace pas la rareté : une vignette d'événement est une légendaire numérotée, avec sa pastille et son sceau. Taille S : pas de badge, le lecteur d'écran garde tout.
- `side: 'code'` est le verso d'une carte à code : la série, « Exemplaire 37 sur 200 », la tuile du QR (`qr`), le code en clair (`code`, deux groupes de 4 : K7MX-2QPA) et la consigne (`howto`). Fond jaune à pois, encre pour une légendaire. Le lecteur d'écran épelle le code.
