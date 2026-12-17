import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { MCP_CLIENTS, isAllowedRedirect, type McpClient } from './clients';

/**
 * Les règles d'OAuth 2.1 dont Claude se sert, sans base ni Next pour être testées
 * seules : code d'autorisation et PKCE S256, clients en liste fermée.
 */

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Un jeton opaque de 256 bits : seule son empreinte entre en base. */
export const randomToken = () => randomBytes(32).toString('base64url');

/** RFC 7636 : BASE64URL(SHA256(code_verifier)) doit valoir le défi. */
export function isPkceValid(verifier: string | undefined, challenge: string): boolean {
  if (!verifier || !/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const computed = Buffer.from(createHash('sha256').update(verifier).digest('base64url'));
  const expected = Buffer.from(challenge);
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}

export type AuthorizationRequest = {
  clientId: string;
  client: McpClient;
  redirectUri: string;
  state?: string;
  challenge: string;
};

/** Les seuls paramètres de l'adresse que la page d'accord reprend dans son formulaire. */
export const AUTHORIZATION_FIELDS = [
  'client_id',
  'redirect_uri',
  'response_type',
  'code_challenge',
  'code_challenge_method',
  'resource',
  'state',
] as const;

/** La valeur d'un champ, s'il n'a été envoyé qu'une fois : répété, il ne vaut rien. */
export function singleField(form: FormData, key: string): string | undefined {
  const [value, ...others] = form.getAll(key);
  return typeof value === 'string' && value !== '' && others.length === 0 ? value : undefined;
}

export type AuthorizationCheck =
  | { ok: true; request: AuthorizationRequest }
  /**
   * `redirect` absent : client inconnu ou adresse de retour refusée. On ne renvoie
   * alors JAMAIS vers l'adresse reçue, la page dit l'erreur elle-même.
   */
  | { ok: false; message: string; redirect?: string };

type Params = Record<string, string | undefined>;

export function checkAuthorization(
  q: Params,
  { resource, issuer }: { resource: string; issuer: string },
): AuthorizationCheck {
  const client = q.client_id ? MCP_CLIENTS.get(q.client_id) : undefined;
  if (!client || !q.client_id) {
    return {
      ok: false,
      message: 'Cette application n’est pas Claude : elle ne peut pas se brancher ici.',
    };
  }
  if (!q.redirect_uri || !isAllowedRedirect(client, q.redirect_uri)) {
    return { ok: false, message: 'L’adresse de retour n’est pas celle de Claude.' };
  }
  const redirectUri = q.redirect_uri;
  const refuse = (error: string, message: string): AuthorizationCheck => ({
    ok: false,
    message,
    redirect: callbackUrl(redirectUri, issuer, {
      error,
      error_description: message,
      state: q.state,
    }),
  });
  if (q.response_type !== 'code') {
    return refuse('unsupported_response_type', 'Seul response_type=code est accepté.');
  }
  if (!q.code_challenge || q.code_challenge_method !== 'S256') {
    return refuse('invalid_request', 'PKCE S256 obligatoire.');
  }
  if (!/^[A-Za-z0-9\-_]{43}$/.test(q.code_challenge)) {
    return refuse('invalid_request', 'Défi PKCE mal formé.');
  }
  if (q.resource && q.resource !== resource) {
    return refuse('invalid_target', `Ressource inconnue : ${resource} attendue.`);
  }
  return {
    ok: true,
    request: {
      clientId: q.client_id,
      client,
      redirectUri,
      state: q.state,
      challenge: q.code_challenge,
    },
  };
}

/** RFC 9207 : `iss` accompagne toujours le retour, pour que Claude sache qui lui répond. */
export function callbackUrl(redirectUri: string, issuer: string, params: Params): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries({ ...params, iss: issuer })) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url.toString();
}

/** L'erreur rendue telle quelle par /oauth/token (RFC 6749, § 5.2). */
export class OAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
