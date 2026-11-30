import { cache } from 'react';
import type { NavCta, NavLink } from '@/lib/content/schemas';
import { loadCtas } from '@/lib/content/ctas';
import { hasPublishedProducts } from '@/content/shop';

const STATIC_NAV_CTA: NavCta = {
  label: "Voir l'émission",
  href: 'https://www.youtube.com/@BentoPop.Officiel',
  iconKey: 'youtube',
};

/**
 * Liens vers les sections de la home. On préfixe par `/` pour que les liens
 * fonctionnent depuis n'importe quelle page (mentions légales, confidentialité…)
 * en redirigeant vers la home avec l'ancre cible. Sur la home elle-même,
 * Next.js fait juste un scroll vers l'ancre, sans full reload.
 */
export async function getNav(): Promise<NavLink[]> {
  // « Boutique » dès qu'un article est en ligne (docs/BOUTIQUE.md, D18).
  const shop = await hasPublishedProducts();
  return [
    { id: 'emissions',    label: 'Émissions',      href: '/emissions' },
    { id: 'podcasts',     label: 'Podcasts',       href: '/podcasts' },
    { id: 'blog',         label: 'Blog',           href: '/blog' },
    ...(shop ? [{ id: 'boutique', label: 'Boutique', href: '/boutique' }] : []),
    { id: 'invites',      label: 'Invités',        href: '/#invites' },
    { id: 'agenda',       label: 'Agenda',         href: '/#agenda' },
    { id: 'thermometre',  label: 'Le Thermomètre', href: '/#thermometre' },
    { id: 'univers',      label: 'Les Univers',    href: '/#univers' },
    { id: 'team',         label: 'La Team',        href: '/#team' },
  ];
}

/**
 * Le CTA principal de la nav (en haut à droite) suit le CTA primary du hero —
 * c'est le même bouton « Regarder l'émission ». Si le BO ne renvoie rien,
 * fallback statique.
 */
export const getNavCta = cache(async (): Promise<NavCta> => {
  const ctas = await loadCtas();
  const primary = ctas?.primary;
  if (!primary) return STATIC_NAV_CTA;
  return {
    label: 'Voir l\'émission',
    href: primary.url,
    iconKey: 'youtube',
  };
});
