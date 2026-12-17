/**
 * Les adresses que Claude appelle sans session : le middleware les laisse passer, et
 * chacune vérifie elle-même son jeton. La page d'accord (`/oauth/authorize`), elle,
 * demande la connexion habituelle.
 *
 * Sans import : le middleware tourne sur le runtime Edge.
 */
export function isMcpMachinePath(pathname: string): boolean {
  return (
    pathname === '/mcp' ||
    pathname.startsWith('/mcp/') ||
    pathname === '/oauth/token' ||
    pathname.startsWith('/.well-known/')
  );
}
