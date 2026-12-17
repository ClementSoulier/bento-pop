import { AsyncLocalStorage } from 'node:async_hooks';
import type { AdminSession } from '@/lib/access';

/**
 * Qui agit quand l'appel vient de Claude (chantier 66, docs/UX-66-MCP-ADMIN.md).
 *
 * Les outils appellent les actions du back-office telles quelles. Ce contexte,
 * qui suit l'appel d'un bout à l'autre, leur dit au nom de qui : `requireAdmin()`
 * rend sa session au lieu de lire les cookies, et `logAdminAction` marque la ligne
 * du journal. Posé par `app/mcp/route.ts` après avoir vérifié le jeton, et relu en
 * base à chaque appel : jamais ailleurs.
 */
export type McpActor = {
  session: AdminSession;
  connectionId: string;
  canWrite: boolean;
  /**
   * Vrai quand la personne valide elle-même, au back-office, un geste préparé par
   * Claude : ses cookies sont là, les actions gardent donc son propre client.
   */
  human: boolean;
  /** Combien de lignes l'action en cours a déjà écrites au journal. */
  journaled: number;
  /** Combien d'actions ont réussi : de quoi dire qu'un geste s'est arrêté en chemin. */
  acted: number;
};

const storage = new AsyncLocalStorage<McpActor>();

export function runAsMcpActor<T>(
  actor: Omit<McpActor, 'journaled' | 'acted'>,
  run: () => Promise<T>,
): Promise<T> {
  return storage.run({ ...actor, journaled: 0, acted: 0 }, run);
}

export function mcpActor(): McpActor | null {
  return storage.getStore() ?? null;
}
