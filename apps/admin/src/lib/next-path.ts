/**
 * Où renvoyer après la connexion : un chemin du back-office, rien d'autre.
 *
 * `next` arrive de l'adresse de /login, que n'importe qui peut fabriquer. Il
 * finit dans `router.replace`, qui suit aussi bien une autre origine qu'une
 * adresse `javascript:`. On n'accepte donc qu'un chemin absolu de ce site :
 * ni `//hote` ni `/\hote` (que les navigateurs lisent comme une autre
 * origine), ni caractère de contrôle, et l'adresse résolue doit rester sur
 * l'origine de départ. Tout le reste renvoie vers l'accueil.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/';
  if ([...raw].some((c) => c === '\\' || c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)) {
    return '/';
  }
  const base = 'https://admin.invalid';
  try {
    const url = new URL(raw, base);
    if (url.origin !== base) return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}
