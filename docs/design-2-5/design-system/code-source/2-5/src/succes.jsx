// Mon Bento Pop 2.5 · chantier 42 · les succès visibles.
// Achievement et Achievements remplacent ceux de la refonte (mêmes props, plus : locked, progress, unit, size).
// Toast remplace celui de la refonte (mêmes props, plus : title, mood, color pour la médaille d'un succès).
import { h, base, cx, truthy, num, tint, popySrc, ratio } from './shared.js';
import { wrapSVG, ORIGINES } from './collection/capsule.js';

/**
 * Une médaille de succès : une Popy sur sa teinte, cerclée d'encre, et son titre.
 * Modèle unique : tout succès créé au back-office se dessine avec ces seules données.
 */
export function Achievement({ label, mood = 'content', color = 'yolk', size = 'm', locked, progress, unit, hideLabel }) {
  const isLocked = truthy(locked);
  const p = ratio(progress);
  const pct = p && p.total > 0 ? Math.max(0, Math.min(1, p.value / p.total)) : 0;
  const spoken = [label, isLocked ? 'à débloquer' : 'obtenu', p ? `${p.value} sur ${p.total}${unit ? ' ' + unit : ''}` : null]
    .filter(Boolean).join(', ');
  return h('button', {
    type: 'button',
    className: cx('mbp-achievement', size === 'l' && 'mbp-achievement--l', isLocked && 'is-locked'),
    'aria-label': spoken,
  },
    h('span', { className: 'mbp-achievement__wrap', 'aria-hidden': 'true' },
      h('span', { className: 'mbp-achievement__medal', style: { '--m-bg': tint(color) } }, h('img', { src: popySrc(mood), alt: '' })),
      isLocked ? h('span', { className: 'mbp-achievement__lock' }, base.Icon ? h(base.Icon, { name: 'lock-simple', size: size === 'l' ? 20 : 13, weight: 'bold' }) : null) : null),
    truthy(hideLabel) ? null : h('span', { className: 'mbp-achievement__label', 'aria-hidden': 'true' }, label),
    p && !truthy(hideLabel) && isLocked
      ? h('span', { className: 'mbp-achievement__progress', 'aria-hidden': 'true' },
          h('span', { className: 'mbp-achievement__bar' }, h('i', { style: { width: `${Math.round(pct * 100)}%` } })),
          h('span', { className: 'mbp-achievement__count' }, `${p.value}/${p.total}`))
      : null);
}

/** La grille des succès d'un profil, dans l'ordre reçu (les obtenus d'abord, puis ceux à débloquer). */
export function Achievements({ items }) {
  const all = Array.isArray(items) ? items : [];
  return h('div', { className: 'mbp-achievements', role: 'list' },
    all.map((t, i) => h('div', { key: i, role: 'listitem', className: 'mbp-achievements__cell' }, h(Achievement, t))));
}

/** Le toast : ce qui vient de se passer. Avec mood et color, il porte la médaille d'un succès débloqué. */
export function Toast({ message, title, action, icon, offset, mood, color, origin }) {
  // 2.5 : la médaille d'un succès (mood) ou la capsule qui attend (origin : semaine, succes, edition).
  const medal = origin
    ? h('span', { className: 'mbp-toast__medal mbp-toast__medal--capsule', 'aria-hidden': 'true',
      dangerouslySetInnerHTML: { __html: wrapSVG({ wrap: 'capsule', origin: ORIGINES[origin] ? origin : 'semaine' }) } })
    : mood
      ? h('span', { className: 'mbp-toast__medal', style: { '--m-bg': tint(color) }, 'aria-hidden': 'true' }, h('img', { src: popySrc(mood), alt: '' }))
      : null;
  const lead = medal || (icon && base.Icon ? h(base.Icon, { name: icon, size: 22, className: 'mbp-toast__icon', weight: 'fill' }) : null);
  const text = title
    ? h('span', { className: 'mbp-toast__msg' }, h('span', { className: 'mbp-toast__title' }, title), h('span', { className: 'mbp-toast__sub' }, message))
    : h('span', { className: 'mbp-toast__msg' }, message);
  return h('div', {
    className: cx('mbp-toast', medal && 'has-medal'), role: 'status', 'aria-live': 'polite',
    style: { '--toast-offset': `${num(offset, 98)}px` },
  }, lead, text, action ? h('button', { type: 'button', className: 'mbp-toast__action' }, action) : null);
}
