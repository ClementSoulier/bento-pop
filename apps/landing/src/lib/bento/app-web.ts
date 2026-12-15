/**
 * L'adresse de l'app web, `https://app.bento-pop.com` (chantier 51, D4), quand elle
 * est en ligne. Sans elle, le site ne montre ni le lien des pages de bentos, ni
 * « Mon Bento » dans le menu, ni « Compose le tien » sur l'accueil.
 *
 * `APP_WEB_URL`, à poser dans Coolify **en build et en runtime** : les pages des
 * bentos sont rendues au build, puis à nouveau toutes les 5 minutes sur le serveur,
 * et les pages légales au build seulement.
 * Pas de `NEXT_PUBLIC_` : seul le serveur la lit.
 */
export function appWebUrl(raw: string | undefined = process.env.APP_WEB_URL): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    return url.protocol === 'https:' || local ? url.origin : null;
  } catch {
    return null;
  }
}
