/** L'en-tête où le middleware range la page demandée, pour `requireAdmin()`. */
export const RETURN_PATH_HEADER = 'x-bo-page';

/** `/login` ou `/securite`, avec la page où revenir ensuite. Les autres n'y reviennent pas. */
export function withNext(target: string, requested: string | null): string {
  const next = safeNextPath(requested);
  if (next === '/' || (target !== '/login' && target !== '/securite')) return target;
  return `${target}?next=${encodeURIComponent(next)}`;
}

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
    // « /.//hote » se résout en « //hote » : la même tromperie, après coup.
    if (url.origin !== base || url.pathname.startsWith('//')) return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}
