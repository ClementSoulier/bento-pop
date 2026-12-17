import { MCP_SCOPE, adminUrl, mcpResource } from './config';
import { isMcpEnabled } from './store';

/** Ce que Claude lit pour trouver où se connecter. 404 tant que l'accès est éteint. */
async function serve(body: () => Record<string, unknown>): Promise<Response> {
  if (!(await isMcpEnabled())) return new Response(null, { status: 404 });
  return Response.json(body(), { headers: { 'Cache-Control': 'no-store' } });
}

/** RFC 9728. Servie aussi sous `/mcp`, l'adresse que Claude essaie en premier. */
export const protectedResource = () =>
  serve(() => ({
    resource: mcpResource(),
    authorization_servers: [adminUrl()],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Back-office Bento Pop',
  }));

/**
 * RFC 8414. `client_id_metadata_document_supported` et `none` font choisir à Claude son
 * identité publiée plutôt qu'un enregistrement, que ce serveur n'offre pas.
 */
export const authorizationServer = () =>
  serve(() => ({
    issuer: adminUrl(),
    authorization_endpoint: `${adminUrl()}/oauth/authorize`,
    token_endpoint: `${adminUrl()}/oauth/token`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [MCP_SCOPE],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  }));
