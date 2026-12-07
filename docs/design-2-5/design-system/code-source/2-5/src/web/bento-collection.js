// Mon Bento Pop 2.5 · la vignette et la boîte en composant web, sans React.
// Pour l'aperçu du back-office, la page bento-pop.com/u/…, l'écran du stand et le PDF d'impression des cartes.
// Le dessin vient du même noyau que l'app (collection/core.js) ; les styles sont dans collection.css, avec tokens.css.
//
//   <link rel="stylesheet" href="tokens.css"> <link rel="stylesheet" href="collection.css">
//   <script type="module" src="bento-collection.js"></script>
//   <bento-vignette data='{"kind":"popy","mood":"gene","name":"Popy gêné","series":"Les Popys","number":5,"total":9,"rarity":"rare","tint":"sakura"}'
//                   width="189" popy-src="/mascot/popy-{mood}.png"></bento-vignette>
//   <bento-vignette print guides side="recto" data='…'></bento-vignette>   → planche de 69 × 94 mm
//   <bento-boite data='{"title":"Les Popys","tint":"sakura","items":[…]}' width="370"></bento-boite>
import { vignetteHTML, printHTML, boxHTML, vignetteLabel, RARETES, CHANCES, DISPOSITIONS, TEINTES } from '../collection/core.js';

export { vignetteHTML, printHTML, boxHTML, vignetteLabel, RARETES, CHANCES, DISPOSITIONS, TEINTES };

function readData(el) {
  if (el._data) return el._data;
  try { return JSON.parse(el.getAttribute('data') || '{}'); } catch (e) { return {}; }
}

function options(el) {
  const tpl = el.getAttribute('popy-src') || 'popy-{mood}.png';
  return {
    side: el.getAttribute('side') || 'recto',
    width: Number(el.getAttribute('width')) || undefined,
    size: el.getAttribute('size') || 'm',
    empty: el.hasAttribute('empty'),
    static: el.hasAttribute('static'),
    guides: el.hasAttribute('guides'),
    lid: el.getAttribute('lid') || undefined,
    header: el.getAttribute('header') !== 'false',
    interactive: el.getAttribute('interactive') !== 'false',
    popySrc: (mood) => tpl.replace('{mood}', encodeURIComponent(mood)),
    logoSrc: el.getAttribute('logo-src') || '',
  };
}

class Base extends HTMLElement {
  static get observedAttributes() {
    return ['data', 'side', 'width', 'size', 'empty', 'static', 'print', 'guides', 'lid', 'header', 'interactive', 'popy-src', 'logo-src'];
  }
  set data(v) { this._data = v; this.render(); }
  get data() { return readData(this); }
  connectedCallback() { this.render(); }
  attributeChangedCallback() { if (this.isConnected) this.render(); }
}

/** <bento-vignette> : une vignette (recto, verso, dos, petite taille, pas encore obtenue) ou sa carte imprimée (print). */
class BentoVignette extends Base {
  render() {
    const o = options(this);
    this.innerHTML = this.hasAttribute('print') ? printHTML(this.data, o) : vignetteHTML(this.data, o);
  }
}

/** <bento-boite> : une boîte (une série) en rangées E1, cases vides, doubles, couvercle quand elle est complète. */
class BentoBoite extends Base {
  render() {
    const o = options(this);
    this.innerHTML = boxHTML(this.data, { ...o, width: o.width || 370 });
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('bento-vignette')) customElements.define('bento-vignette', BentoVignette);
  if (!customElements.get('bento-boite')) customElements.define('bento-boite', BentoBoite);
}
