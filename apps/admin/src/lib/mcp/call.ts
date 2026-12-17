import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { logAdminAction } from '@/lib/audit';
import { requestUrl } from './config';
import { mcpActor, type McpActor } from './actor';
import { askText, canonical, clickText } from './confirm';
import { askClick, askYes, consumeYes, settle } from './requests';
import { ToolError, type ToolDef, type ToolOutput } from './tool';

/** Un appel d'outil, de la limite de débit au journal (chantier 66). */

const WRITES_PER_MINUTE = 30;
const writes = new Map<string, number[]>();

function limitWrites(userId: string): void {
  const now = Date.now();
  const recent = (writes.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= WRITES_PER_MINUTE) {
    throw new ToolError(
      `Plus de ${WRITES_PER_MINUTE} modifications en une minute : réessaie dans un instant, ou passe par un outil qui en traite plusieurs à la fois.`,
    );
  }
  writes.set(userId, [...recent, now]);
}

/** L'outil est-il proposé à cette personne, avec cette connexion ? Vérifié à l'appel aussi. */
export function isOpenTo(def: ToolDef, actor: Pick<McpActor, 'session' | 'canWrite'>): boolean {
  if (def.adminOnly && actor.session.role !== 'admin') return false;
  return def.level === 'read' || actor.canWrite;
}

const asOutput = (result: string | ToolOutput): ToolOutput =>
  typeof result === 'string' ? { text: result } : result;

/**
 * Exécute l'outil et garantit une ligne au journal pour toute écriture : celle de
 * l'action si elle en écrit une, sinon `claude.<outil>`.
 */
export async function runTool(
  def: ToolDef,
  args: Record<string, unknown>,
  actor: McpActor,
): Promise<ToolOutput> {
  const { journaled, acted } = actor;
  const note = async (target: string | null, details: ToolOutput['details']) => {
    if (def.level === 'read' || actor.journaled !== journaled) return;
    await logAdminAction(actor.session, { action: `claude.${def.name}`, target, details });
  };
  try {
    const output = asOutput(await def.run(args, { admin: actor.session }));
    if (!output.unchanged) await note(output.target ?? null, output.details);
    return output;
  } catch (error) {
    if (def.level === 'read' || actor.acted === acted) throw error;
    const reason = toolFailure(def, error).text;
    // Les noms des champs, pas leurs valeurs : une adresse mail n'entre pas au journal.
    await note(null, { interrompu: reason, champs: Object.keys(args) });
    throw new ToolError(
      `${reason}\nLe geste s’est arrêté en chemin : une partie est déjà faite. Relis avant de recommencer.`,
    );
  }
}

type CallResult = { text: string; status: 'ok' | 'refused' | 'error' | 'asked' };

/** Une erreur, en clair pour Claude ; l'inattendue reste dans les journaux du serveur. */
export function toolFailure(def: Pick<ToolDef, 'name'>, error: unknown): CallResult {
  if (error instanceof ToolError) return { text: error.message, status: 'refused' };
  console.error(`[mcp] ${def.name} :`, error);
  return {
    text: 'Erreur interne du back-office. Rien ne dit que le geste est fait : relis avant de recommencer.',
    status: 'error',
  };
}

async function perform(def: ToolDef, raw: Record<string, unknown>): Promise<CallResult> {
  const actor = mcpActor();
  if (!actor) throw new Error('Appel d’outil sans personne connectée.');
  if (!isOpenTo(def, actor)) {
    throw new ToolError(
      def.adminOnly && actor.session.role !== 'admin'
        ? 'Cet outil est réservé aux administrateurs, comme son écran.'
        : 'Cette connexion est en lecture seule. Pour modifier : couper la connexion sur la page « Accès Claude » du back-office, puis rebrancher Claude en choisissant « Lire et modifier ».',
    );
  }
  if (def.level === 'read') return { text: (await runTool(def, raw, actor)).text, status: 'ok' };

  const { confirmation, ...args } = raw as { confirmation?: string };
  const ask = {
    connectionId: actor.connectionId,
    userId: actor.session.userId,
    tool: def.name,
    args,
  };

  if (def.level === 'click') {
    const preview = await def.preview(args, { admin: actor.session });
    return {
      text: clickText(preview, requestUrl(await askClick({ ...ask, preview }))),
      status: 'asked',
    };
  }
  if (def.level === 'write') {
    limitWrites(actor.session.userId);
    return { text: (await runTool(def, args, actor)).text, status: 'ok' };
  }
  const askAgain = async (): Promise<CallResult> => {
    const preview = await def.preview(args, { admin: actor.session });
    return { text: askText(preview, await askYes({ ...ask, preview })), status: 'asked' };
  };
  if (!confirmation) return askAgain();
  limitWrites(actor.session.userId);
  const yes = await consumeYes({ ...ask, code: confirmation });
  if (!yes.ok) throw new ToolError(yes.error);
  try {
    // Le oui vaut pour ce qui a été montré : si c'est différent maintenant, on remontre.
    const now = await def.preview(args, { admin: actor.session });
    if (canonical(now) !== canonical(yes.seen)) {
      await settle(yes.id, 'failed', null);
      const again = await askAgain();
      return { ...again, text: `Ce que la personne a vu a changé depuis.\n${again.text}` };
    }
    const output = await runTool(def, args, actor);
    await settle(yes.id, 'done', null);
    return { text: output.text, status: 'ok' };
  } catch (error) {
    await settle(yes.id, 'failed', null);
    throw error;
  }
}

export async function callTool(def: ToolDef, raw: Record<string, unknown>): Promise<CallResult> {
  const start = Date.now();
  const result = await perform(def, raw).catch((error: unknown) => toolFailure(def, error));
  const { error } = (await createAdminClient()
    ?.from('mcp_calls')
    .insert({
      connection_id: mcpActor()?.connectionId ?? null,
      tool: def.name,
      status: result.status,
      duration_ms: Date.now() - start,
    })) ?? { error: null };
  if (error) console.error('[mcp] appel non compté :', error.message);
  return result;
}
