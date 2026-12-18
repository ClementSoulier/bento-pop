/**
 * Les adresses du site qu'un iPhone ouvre dans l'app, chantier 49 (§3.2 de
 * `docs/UX-49-SORTIE-2-5.md`).
 *
 * La même liste que les filtres Android d'`apps/mobile/app.json` et que
 * `APP_LINK_PREFIXES` dans l'app, au format d'Apple ; un test les tient
 * ensemble. `/boite/` n'y est pas : la boîte partagée est une page du site.
 * `/quiz` (le score partagé, chantier 58) entre le jour J, avec les autres :
 * un iPhone resté en 2.0.0 l'ouvre sur « Rien par ici » et « Mettre à jour ».
 */
export const IOS_LINK_PATHS = ['/u/*', '/vignette/*', '/echange/*', '/quiz*'] as const;
