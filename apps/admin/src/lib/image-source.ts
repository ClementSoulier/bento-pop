/**
 * Les images que le back-office accepte de télécharger côté serveur pour les
 * publier dans le bucket `item-images` : uniquement les fichiers de Wikimedia
 * Commons, en HTTPS. Toute autre adresse (réseau interne, métadonnées du
 * serveur, autre site) est refusée avant le moindre appel.
 */
const ALLOWED_HOSTS = new Set(['upload.wikimedia.org']);

export function isAllowedImageSource(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    ALLOWED_HOSTS.has(url.hostname) &&
    url.port === '' &&
    url.username === '' &&
    url.password === ''
  );
}
