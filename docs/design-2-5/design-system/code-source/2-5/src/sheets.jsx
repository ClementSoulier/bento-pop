// Mon Bento Pop 2.5 · AskSheet remplace celui de la refonte (mêmes props, plus : icon).
// Règle de l'arbitrage : une Popy libre par écran au plus, aucune sur un écran qui montre des vignettes Popy.
// Sur ces écrans (Mes doubles, l'album, un échange), la feuille prend un pictogramme à la place de la Popy.
import { h, base, truthy } from './shared.js';

export function AskSheet({ mood = 'content', icon, title, message, primary, secondary, secondaryVariant = 'tertiary', confetti }) {
  const lead = icon
    ? h('span', { className: 'mbp-ask__icon', 'aria-hidden': 'true' }, base.Icon ? h(base.Icon, { name: icon, size: 40, weight: 'bold' }) : null)
    : (base.Popy ? h(base.Popy, { mood, size: 112, wiggle: true }) : null);
  return h('div', { className: 'mbp-layer' },
    h('div', { className: 'mbp-scrim', 'aria-hidden': 'true' }),
    truthy(confetti) && base.Confetti ? h(base.Confetti, null) : null,
    h('section', { className: 'mbp-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { className: 'mbp-sheet__grabber', 'aria-hidden': 'true' }),
      h('div', { className: 'mbp-ask' },
        lead,
        h('h2', { className: 'mbp-ask__title' }, title),
        message ? h('p', { className: 'mbp-ask__text' }, message) : null,
        h('div', { className: 'mbp-btn-stack' },
          primary && base.Button ? h(base.Button, { variant: 'primary', block: true }, primary) : null,
          secondary && base.Button ? h(base.Button, { variant: secondaryVariant, block: secondaryVariant !== 'tertiary' }, secondary) : null))));
}
