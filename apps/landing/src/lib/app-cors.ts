/**
 * L'app web, `app.bento-pop.com` (chantier 51, D7) : la seule autre adresse qui lit
 * les routes de l'app depuis un navigateur. Jamais `*` : une autre page ne lit ni les
 * réponses ni ne vote avec le jeton d'un visiteur. Les apps iPhone et Android ne
 * passent pas par là, elles n'ont pas d'origine.
 *
 * `APP_WEB_ORIGIN`, variable runtime facultative, la remplace pour un essai local.
 */
export const APP_WEB_ORIGIN = 'https://app.bento-pop.com';

export function appWebOrigin(): string {
  return process.env.APP_WEB_ORIGIN?.trim() || APP_WEB_ORIGIN;
}

/** Les en-têtes d'une réponse de route lue par l'app web. */
export function appCors(methods: 'GET' | 'GET, POST'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': appWebOrigin(),
    'Access-Control-Allow-Methods': `${methods}, OPTIONS`,
    // Le jeton de la session, et le vote en JSON.
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
  };
}

/** La question que pose le navigateur avant un appel avec jeton : `OPTIONS`. */
export function appPreflight(methods: 'GET' | 'GET, POST'): Response {
  return new Response(null, { status: 204, headers: appCors(methods) });
}
