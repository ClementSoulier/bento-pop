/**
 * Options des cookies de session Supabase, communes au navigateur, au serveur
 * et au middleware. `@supabase/ssr` les fusionne avec ses valeurs par défaut
 * (chemin `/`, `SameSite=Lax`, 400 jours).
 *
 * `Secure` en production : le cookie ne part jamais sur une connexion en clair.
 * En développement, le BO tourne sur http://127.0.0.1, où un cookie `Secure`
 * ne serait pas gardé par tous les navigateurs.
 */
export const SESSION_COOKIE_OPTIONS = {
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
} as const;
