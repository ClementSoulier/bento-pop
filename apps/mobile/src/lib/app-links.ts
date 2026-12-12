/**
 * Les chemins de bento-pop.com qui ouvrent l'app, chantier 49 (D1). Le filtre
 * Android d'`app.json` les déclare dans la build ; le fichier d'association
 * du site les déclare pour iOS (`apple-app-site-association`).
 *
 * - `/u/` : la page d'un compte ;
 * - `/vignette/` : le code d'une vignette (chantier 45) ;
 * - `/echange/` : l'échange en vrai (chantier 47), déclaré d'avance pour que
 *   ses écrans arrivent à distance, sans build ;
 * - `/quiz` : l'adresse d'un score partagé (chantier 58). Dans le fichier du site
 *   depuis que les stores servent la 2.5 (jour J du chantier 49).
 */
export const APP_LINK_PREFIXES = ['/u/', '/vignette/', '/echange/', '/quiz'] as const;
