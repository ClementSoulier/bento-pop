// Mon Bento Pop 2.5 · outils partagés des composants ajoutés à la 2.5.
// Ces composants complètent le paquet de la refonte (window.MonBentoPop) sans le reconstruire :
// le paquet 2.5 se charge après lui, reprend ses exports et ajoute ou remplace les siens.
const R = window.React;
export const h = R.createElement;
export const Fragment = R.Fragment;
export const base = window.__MonBentoPopBase || window.MonBentoPop || {};

export const cx = (...a) => a.filter(Boolean).join(' ');
export const truthy = (v) => v === true || v === 'true' || v === '' || v === 1;
export const num = (v, d) => (v == null || v === '' ? d : Number(v));
export const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v ? v.split('|').map((s) => s.trim()) : []);

/** Les teintes du garde-manger (300), comme dans Avatar et Achievement. */
export const TINT = {
  yolk: 'var(--yolk-300)', ume: 'var(--ume-300)', thon: 'var(--thon-300)', sakura: 'var(--sakura-300)',
  shiso: 'var(--shiso-300)', ramune: 'var(--ramune-300)', wasabi: 'var(--wasabi-300)',
  rice: 'var(--rice-100)', white: 'var(--neutral-0)',
};
export const tint = (c) => TINT[c] || TINT.yolk;

/** L'image d'une Popy, prise au composant Popy de la refonte (les 9 humeurs). */
export const popySrc = (mood) => (base.Popy ? base.Popy({ mood: mood || 'content' }).props.src : '');

/** « 3/10 », { value: 3, total: 10 } ou [3, 10] → { value, total } */
export function ratio(p) {
  if (p == null || p === '') return null;
  if (Array.isArray(p)) return { value: Number(p[0]), total: Number(p[1]) };
  if (typeof p === 'object') return { value: Number(p.value), total: Number(p.total) };
  const m = String(p).match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  return m ? { value: Number(m[1]), total: Number(m[2]) } : null;
}

/** Pictogrammes et dégradés de démonstration : définis dans le noyau de la collection, sans React. */
export { ART, PICTO, picto } from './collection/core.js';
import { picto as _picto } from './collection/core.js';

/** Un pictogramme (Phosphor) en SVG, à la couleur du texte : « sticker/fill », « ticket/bold »… */
export function Picto({ name, size = 20, className, style }) {
  return h('span', { className: cx('mbp-picto', className), 'aria-hidden': 'true', style: { width: size, height: size, ...style },
    dangerouslySetInnerHTML: { __html: _picto(name, size) } });
}
