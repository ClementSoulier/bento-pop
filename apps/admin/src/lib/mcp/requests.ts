import 'server-only';
import type { Json } from '@bento-pop/supabase/types';
import { createAdminClient } from '@/lib/supabase/admin';
import { CLICK_MINUTES, CONFIRM_MINUTES, canonical, confirmationCode } from './confirm';
import { sha256 } from './oauth';
import type { Preview } from './tool';

/** Les gestes préparés par Claude, en attente d'un oui ou d'un clic (chantier 66, §4). */

export type ClaudeRequest = {
  id: string;
  connection_id: string;
  user_id: string;
  kind: 'oui' | 'clic';
  tool: string;
  args: Json;
  title: string;
  preview: Json;
  status: 'pending' | 'running' | 'done' | 'refused' | 'failed';
  result: string | null;
  created_at: string;
  expires_at: string;
  settled_at: string | null;
};

const COLUMNS =
  'id, connection_id, user_id, kind, tool, args, title, preview, status, result, created_at, expires_at, settled_at';

const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

function db() {
  const client = createAdminClient();
  if (!client) throw new Error('[mcp] SUPABASE_SERVICE_ROLE_KEY manquante.');
  return client;
}

type NewRequest = {
  connectionId: string;
  userId: string;
  tool: string;
  args: unknown;
  preview: Preview;
};

async function insert(r: NewRequest, kind: 'oui' | 'clic', minutes: number, code?: string) {
  const { data, error } = await db()
    .from('mcp_requests')
    .insert({
      connection_id: r.connectionId,
      user_id: r.userId,
      kind,
      tool: r.tool,
      args: r.args as Json,
      title: r.preview.title,
      preview: r.preview as unknown as Json,
      code_hash: code ? sha256(code) : null,
      expires_at: inMinutes(minutes),
    })
    .select('id')
    .single();
  if (error) throw new Error(`[mcp] demande non gardée : ${error.message}`);
  return data.id;
}

export async function askYes(r: NewRequest): Promise<string> {
  const code = confirmationCode();
  await insert(r, 'oui', CONFIRM_MINUTES, code);
  return code;
}

export const askClick = (r: NewRequest) => insert(r, 'clic', CLICK_MINUTES);

/**
 * Consomme un oui : la bonne connexion, le bon outil, les mêmes valeurs, encore valable.
 * L'écriture est conditionnée à `pending`, donc un code rejoué ne passe jamais.
 */
export async function consumeYes(r: {
  connectionId: string;
  tool: string;
  args: unknown;
  code: string;
}): Promise<{ ok: true; id: string; seen: Json } | { ok: false; error: string }> {
  const client = db();
  const { data: row, error } = await client
    .from('mcp_requests')
    .select('id, args, preview')
    .eq('connection_id', r.connectionId)
    .eq('kind', 'oui')
    .eq('tool', r.tool)
    .eq('code_hash', sha256(r.code.trim().toUpperCase()))
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`[mcp] demande illisible : ${error.message}`);
  if (!row) {
    return {
      ok: false,
      error:
        'Code de confirmation inconnu, expiré ou déjà utilisé. Rappelle l’outil sans confirmation pour un nouvel aperçu.',
    };
  }
  if (canonical(row.args) !== canonical(JSON.parse(JSON.stringify(r.args)))) {
    return {
      ok: false,
      error:
        'Les valeurs ont changé depuis l’aperçu que la personne a vu. Rappelle l’outil sans confirmation et remontre-lui l’aperçu.',
    };
  }
  return (await claim(row.id))
    ? { ok: true, id: row.id, seen: row.preview }
    : { ok: false, error: 'Déjà utilisé.' };
}

/**
 * Réserve une demande encore en attente. Faux si quelqu'un l'a prise, ou si elle a expiré.
 * Elle reste « commencée » jusqu'à `settle` : coupé en route, un geste ne se dit pas fait.
 */
export async function claim(id: string, userId?: string): Promise<boolean> {
  let update = db()
    .from('mcp_requests')
    .update({ status: 'running', settled_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString());
  if (userId) update = update.eq('user_id', userId);
  const { data, error } = await update.select('id').maybeSingle();
  if (error) throw new Error(`[mcp] demande non réservée : ${error.message}`);
  return data !== null;
}

/** Clôt une demande. Ses valeurs et son aperçu s'effacent : ils peuvent porter une adresse mail. */
export async function settle(
  id: string,
  status: 'done' | 'failed' | 'refused',
  result: string | null,
): Promise<void> {
  const { error } = await db()
    .from('mcp_requests')
    .update({ status, result, args: {}, preview: {}, settled_at: new Date().toISOString() })
    .eq('id', id);
  if (error) console.error('[mcp] demande non close :', error.message);
}

export async function loadRequest(id: string, userId: string): Promise<ClaudeRequest | null> {
  const { data, error } = await db()
    .from('mcp_requests')
    .select(COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .eq('kind', 'clic')
    .maybeSingle();
  if (error) throw new Error(`[mcp] demande illisible : ${error.message}`);
  return data;
}

/**
 * Les demandes au clic d'une personne : celles qui attendent, toutes, puis les dernières
 * réglées. Une demande expire en une heure, cent lignes les couvrent largement.
 */
export async function loadRequests(
  userId: string,
): Promise<{ pending: ClaudeRequest[]; settled: ClaudeRequest[] }> {
  const { data, error } = await db()
    .from('mcp_requests')
    .select(COLUMNS)
    .eq('user_id', userId)
    .eq('kind', 'clic')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(`[mcp] demandes illisibles : ${error.message}`);
  const waits = (r: ClaudeRequest) => requestState(r) === 'pending';
  return { pending: data.filter(waits), settled: data.filter((r) => !waits(r)) };
}

export type RequestState = 'expired' | ClaudeRequest['status'];

export const requestState = (r: Pick<ClaudeRequest, 'status' | 'expires_at'>): RequestState =>
  r.status === 'pending' && new Date(r.expires_at).getTime() < Date.now() ? 'expired' : r.status;
