/**
 * Les seuls clients acceptés : Claude et Claude Code.
 *
 * Une liste fermée, pas d'enregistrement : le serveur n'accepte que ces deux
 * identités et ne télécharge jamais un document fourni par un inconnu. Ce sont les
 * documents publiés par Anthropic, recopiés le 17 décembre 2026 :
 *   - https://claude.ai/oauth/mcp-oauth-client-metadata (claude.ai, ordinateur, téléphone)
 *   - https://claude.ai/oauth/claude-code-client-metadata (Claude Code)
 *
 * Si Anthropic change une adresse de retour, la connexion échoue avec « adresse de
 * retour refusée » : recopier le nouveau document ici.
 */
export type McpClient = {
  name: string;
  /** Adresses de retour exactes. Le port d'une adresse locale est libre (RFC 8252). */
  redirects: readonly string[];
};

export const MCP_CLIENTS: ReadonlyMap<string, McpClient> = new Map([
  [
    'https://claude.ai/oauth/mcp-oauth-client-metadata',
    { name: 'Claude', redirects: ['https://claude.ai/api/mcp/auth_callback'] },
  ],
  [
    'https://claude.ai/oauth/claude-code-client-metadata',
    {
      name: 'Claude Code',
      redirects: ['http://localhost/callback', 'http://127.0.0.1/callback'],
    },
  ],
]);

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

export function isAllowedRedirect(client: McpClient, redirect: string): boolean {
  let url: URL;
  try {
    url = new URL(redirect);
  } catch {
    return false;
  }
  if (url.search || url.hash || url.username || url.password) return false;
  return client.redirects.some((expected) => {
    const ref = new URL(expected);
    if (!LOCAL_HOSTS.has(ref.hostname)) return redirect === expected;
    return (
      url.protocol === 'http:' && url.hostname === ref.hostname && url.pathname === ref.pathname
    );
  });
}
