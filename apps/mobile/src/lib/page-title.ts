/**
 * Le titre de l'onglet du navigateur (chantier 51, D14) : le grand titre de la page,
 * puis le nom de l'app. L'accueil garde le nom seul.
 */
export const APP_TITLE = 'Mon Bento Pop';

/** Au-delà, un onglet coupe de toute façon : un titre d'article y tient. */
const MAX = 70;

export function pageTitle(path: string, heading: string | null): string {
  if (path === '/' || path === '/onboarding/splash') return APP_TITLE;
  const text = (heading ?? '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  if (!text) return APP_TITLE;
  const short = text.length > MAX ? `${text.slice(0, MAX - 1).trimEnd()}…` : text;
  return `${short} · ${APP_TITLE}`;
}
