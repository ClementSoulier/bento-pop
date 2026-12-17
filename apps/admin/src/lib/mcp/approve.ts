import 'server-only';
import type { AdminSession } from '@/lib/access';
import { mcpActor, runAsMcpActor } from './actor';
import { isOpenTo, runTool, toolFailure } from './call';
import { claim, loadRequest, settle, type ClaudeRequest } from './requests';
import type { Preview, ToolDef } from './tool';
import { TOOLS } from './tools';

/**
 * La validation d'un geste au back-office (chantier 66, §4) : la personne a ses cookies
 * et sa double authentification, l'action part avec sa propre session.
 */

export type Approval =
  | { ok: true; text: string; secret?: { label: string; value: string } }
  | { ok: false; error: string };

type Ready = { def: ToolDef; args: Record<string, unknown> };

function prepare(request: ClaudeRequest, admin: AdminSession): Ready | { error: string } {
  const def = TOOLS.find((t) => t.name === request.tool && t.level === 'click');
  if (!def) return { error: 'Cet outil n’existe plus. Redemande le geste à Claude.' };
  if (!isOpenTo(def, { session: admin, canWrite: true })) {
    return { error: 'Ce geste est réservé aux administrateurs du back-office.' };
  }
  const args = def.input.safeParse(request.args);
  return args.success
    ? { def, args: args.data }
    : { error: 'Cette demande n’est plus lisible. Redemande le geste à Claude.' };
}

const asHuman = <T>(request: ClaudeRequest, admin: AdminSession, run: () => Promise<T>) =>
  runAsMcpActor(
    { session: admin, connectionId: request.connection_id, canWrite: true, human: true },
    run,
  );

/** Ce qui va se passer, relu en base maintenant, pas au moment où Claude l'a demandé. */
export async function freshPreview(
  request: ClaudeRequest,
  admin: AdminSession,
): Promise<{ ok: true; preview: Preview } | { ok: false; error: string }> {
  const ready = prepare(request, admin);
  if ('error' in ready) return { ok: false, error: ready.error };
  const { def, args } = ready;
  if (def.level !== 'click') return { ok: false, error: 'Geste sans validation.' };
  try {
    const preview = await asHuman(request, admin, () => def.preview(args, { admin }));
    return { ok: true, preview };
  } catch (error) {
    return { ok: false, error: toolFailure(def, error).text };
  }
}

export async function approveRequest(id: string, admin: AdminSession): Promise<Approval> {
  const request = await loadRequest(id, admin.userId);
  if (!request) return { ok: false, error: 'Demande inconnue.' };
  const ready = prepare(request, admin);
  if ('error' in ready) return { ok: false, error: ready.error };
  // Réservée avant d'agir : deux clics, ou deux onglets, ne font le geste qu'une fois.
  if (!(await claim(id, admin.userId))) {
    return { ok: false, error: 'Cette demande a expiré, ou elle est déjà traitée.' };
  }
  return asHuman(request, admin, async (): Promise<Approval> => {
    try {
      const actor = mcpActor();
      if (!actor) throw new Error('contexte absent');
      const output = await runTool(ready.def, ready.args, actor);
      await settle(id, 'done', output.text);
      return { ok: true, text: output.text, secret: output.secret };
    } catch (error) {
      const { text } = toolFailure(ready.def, error);
      await settle(id, 'failed', text);
      return { ok: false, error: text };
    }
  });
}

export async function refuseRequest(id: string, admin: AdminSession): Promise<Approval> {
  if (!(await claim(id, admin.userId))) {
    return { ok: false, error: 'Cette demande a expiré, ou elle est déjà traitée.' };
  }
  await settle(id, 'refused', null);
  return { ok: true, text: 'Demande refusée. Rien n’a été fait.' };
}
