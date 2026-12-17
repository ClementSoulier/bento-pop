/**
 * Le menu du back-office, rangé par produit : ce qui touche le site d'un côté,
 * ce qui touche l'app Mon Bento Pop de l'autre. Les deux lisent des bases
 * différentes, et une même rubrique (« Configuration ») peut exister dans les
 * deux : c'est le titre de la section qui les distingue, plus un « (mobile) »
 * répété à chaque ligne.
 *
 * Sans icône ni JSX, pour être testé sous `node:test`.
 */
export type NavId =
  | 'dashboard'
  | 'emissions'
  | 'podcasts'
  | 'blog'
  | 'events'
  | 'polls'
  | 'newsletter'
  | 'boutique'
  | 'team'
  | 'links'
  | 'config-site'
  | 'users'
  | 'attendance'
  | 'bentos'
  | 'comments'
  | 'reports'
  | 'editions'
  | 'catalogue'
  | 'quiz'
  | 'collection'
  | 'config-app'
  | 'accounts'
  | 'claude'
  | 'journal';

export type NavItem = { id: NavId; href: string; label: string };

export type NavSection = {
  id: 'home' | 'site' | 'app' | 'system';
  /** `null` : l'accueil, sans titre. */
  label: string | null;
  items: readonly NavItem[];
};

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'home',
    label: null,
    items: [{ id: 'dashboard', href: '/', label: 'Dashboard' }],
  },
  {
    id: 'site',
    label: 'Site web',
    items: [
      { id: 'emissions', href: '/emissions', label: 'Émissions' },
      { id: 'podcasts', href: '/podcasts', label: 'Podcasts' },
      { id: 'blog', href: '/blog', label: 'Blog' },
      { id: 'events', href: '/events', label: 'Événements' },
      { id: 'polls', href: '/polls', label: 'Sondages' },
      { id: 'newsletter', href: '/newsletter', label: 'Newsletter' },
      { id: 'boutique', href: '/boutique', label: 'Boutique' },
      { id: 'team', href: '/team', label: 'Team' },
      { id: 'links', href: '/links', label: 'Liens & CTAs' },
      { id: 'config-site', href: '/config', label: 'Configuration' },
    ],
  },
  {
    id: 'app',
    label: 'App Mon Bento Pop',
    items: [
      { id: 'users', href: '/utilisateurs', label: 'Utilisateurs' },
      { id: 'attendance', href: '/frequentation', label: 'Fréquentation' },
      { id: 'bentos', href: '/bentos', label: 'Bentos' },
      { id: 'comments', href: '/commentaires', label: 'Commentaires' },
      { id: 'reports', href: '/reports', label: 'Modération' },
      { id: 'editions', href: '/editions', label: 'Éditions' },
      { id: 'catalogue', href: '/catalogue', label: 'Catalogue' },
      { id: 'quiz', href: '/quiz', label: 'Quiz' },
      { id: 'collection', href: '/collection', label: 'Collection' },
      { id: 'config-app', href: '/config/mobile', label: 'Configuration' },
    ],
  },
  {
    id: 'system',
    label: 'Système',
    items: [
      { id: 'accounts', href: '/comptes', label: 'Comptes admin' },
      { id: 'claude', href: '/acces-claude', label: 'Accès Claude' },
      { id: 'journal', href: '/journal', label: 'Journal' },
    ],
  },
];

/**
 * L'entrée à surligner : la plus précise qui contienne l'adresse. Sans cela,
 * `/config/mobile` allumerait aussi la configuration du site.
 */
export function activeNavId(pathname: string): NavId | null {
  let best: NavItem | null = null;
  for (const item of NAV_SECTIONS.flatMap((s) => s.items)) {
    const match =
      item.href === '/'
        ? pathname === '/'
        : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && (!best || item.href.length > best.href.length)) best = item;
  }
  return best?.id ?? null;
}
