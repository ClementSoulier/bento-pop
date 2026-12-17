/**
 * L'adresse publique du back-office, celle que Claude connaît. Jamais lue dans la
 * requête : un en-tête `Host` fabriqué ne doit pas pouvoir la changer. `ADMIN_PUBLIC_URL`
 * est déjà posée en production (chantier 22) ; l'adresse ci-dessous la remplace si elle manque.
 */
export function adminUrl(): string {
  const raw =
    process.env.ADMIN_PUBLIC_URL ||
    (process.env.NODE_ENV === 'development'
      ? 'http://localhost:3100'
      : 'https://admin.bento-pop.com');
  return raw.replace(/\/+$/, '');
}

export const mcpResource = () => `${adminUrl()}/mcp`;
export const requestUrl = (id: string) => `${adminUrl()}/acces-claude/demandes/${id}`;

/** La seule portée annoncée : lire ou modifier se choisit sur la page d'accord. */
export const MCP_SCOPE = 'bento.admin';
