# Code source 2.5

Les composants ajoutés ou remplacés par la 2.5. Ils se chargent après le paquet de la refonte : le paquet 2.5 reprend les exports de `window.MonBentoPop` et ajoute ou remplace les siens.

## Les fichiers

- `src/shared.js` : les outils partagés (teintes, image d'une Popy, « 3/5 », pictogrammes).
- `src/succes.jsx` : `Achievement`, `Achievements`, `Toast` (chantier 42 ; `Toast` gagne la capsule au chantier 44).
- `src/collection/core.js` : **le noyau de la collection, sans React ni DOM**. Il dessine la vignette (`vignetteHTML`), la carte imprimée (`printHTML`) et la boîte (`boxHTML`), et porte les raretés, les chances (`CHANCES`, 85 / 12 / 3) et les dispositions E1. L'app, le back-office, le site, l'écran du stand et le PDF s'en servent tous.
- `src/collection/capsule.js` : les trois emballages en SVG (`wrapSVG`) et leurs états.
- `src/collection.jsx` : les composants React de la collection (chantiers 43 à 45), autour du noyau ; `QrTile`, `TradeSummary`, `TradeRow` (chantiers 46 et 47).
- `src/sheets.jsx` : `AskSheet` (remplace celui de la refonte : `icon` à la place de la Popy, sur un écran qui montre des vignettes Popy).
- `src/web/bento-collection.js` : le composant web, sans React : `<bento-vignette>` et `<bento-boite>`.
- `src/index.jsx` : la liste des exports 2.5.
- `css/` : les styles 2.5, ajoutés à la fin de `bundle.css`. `43-collection.css` demande les tokens de la collection (`tokens.css`, clair et sombre).
- `build.mjs` : `node build.mjs <bundle.js de la refonte> bundle.js` (esbuild 0.24) ajoute le paquet 2.5 au paquet de la refonte.
- `patch-base.py` : `python3 patch-base.py bundle.js` remplace la découpe provisoire de Popy diable par l'original (Pillow), et retire le fond blanc qui n'existait que pour elle dans `Avatar` et `PopyPick`.
- `build-web.mjs` : `node build-web.mjs web` construit le composant web (`web/bento-collection.js`, module ES) et sa feuille (`web/collection.css`).

React 18 est lu sur `window.React`, comme pour le paquet de la refonte.

## Le composant web (back-office, site, écran du stand, impression)

```html
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="collection.css">
<script type="module" src="bento-collection.js"></script>

<bento-vignette width="189" popy-src="/mascot/popy-{mood}.png" logo-src="/brand/logo.png"
  data='{"kind":"popy","mood":"gene","name":"Popy gêné","series":"Les Popys","number":5,"total":9,"rarity":"courante","tint":"sakura"}'></bento-vignette>
<bento-boite width="370" data='{"title":"Les Popys","tint":"sakura","items":[…]}'></bento-boite>
<bento-vignette print side="recto" data='…'></bento-vignette>
```

- Attributs : `data` (ou la propriété `.data`), `side` (`recto`, `verso`, `dos`, `code` : le verso d'une carte à code), `width`, `size` (`m`, `s`), `empty`, `static`, `print`, `guides`, `lid`, `header`, `interactive`, `popy-src` (modèle d'adresse, `{mood}` remplacé par l'humeur), `logo-src`.
- Le dessin est dans le DOM de la page (pas de shadow DOM) : la feuille `collection.css` s'applique, et l'impression le voit.
- Les données suivent la fiche d'une vignette du back-office (§12.2) : voir `VignetteData` dans `components/index.d.ts`.

## La carte imprimée

`print` rend une planche de **69 × 94 mm** : la carte de 63 × 88 mm et 3 mm de fond perdu. La zone sûre est à 5 mm de la coupe ; `guides` trace la coupe et la zone sûre pour l'aperçu, jamais pour l'impression.

Pour le PDF prêt à imprimer, le back-office met une planche par page et imprime la page avec Chrome (Playwright ou Puppeteer, `page.pdf`) :

```css
@page { size: 69mm 94mm; margin: 0; }
.sheet { width: 69mm; height: 94mm; break-after: page; }
```

`web/exemple-impression.html` et `web/exemple-impression.pdf` en sont l'exemple : trois pages, recto d'une courante, recto d'une légendaire numérotée, verso. Pour l'impression, les Popys viennent des PNG 1000 × 1000 de `packages/brand/assets/mascot`, pas des images réduites de l'app.

**Le verso de la carte à code** (chantier 46, gabarit `e05`) : `side="code"` avec, dans `data`, `code` (8 signes, sans 0, O, 1 ni I), `qr` (l'image du QR : version 3, correction M, noir sur blanc), `serial` (« 37/200 ») et `eventName`. La place des éléments est fixe, mesurée sur la carte : tuile du QR de 20,2 à 46,2 mm de la coupe du haut, QR de 22 × 22 mm centré, code en clair de 48 à 53,4 mm, consigne de 55,2 à 66,6 mm au plus, logo jusqu'à 5 mm de la coupe. `web/carte-a-code.html` et `web/carte-a-code.pdf` en sont l'exemple (recto de Popy au stand, exemplaire 184 sur 200, puis son verso).

`web/exemple.html` montre le composant à l'écran (vignettes, boîte, planches avec repères) ; `web/exemple.png` en est la capture.
