import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { AdminRole, AdminSession } from '@/lib/access';
import { OAuthError, isPkceValid, randomToken, sha256, type AuthorizationRequest } from './oauth';
import { MCP_SCOPE, mcpResource } from './config';
import { MCP_CLIENTS } from './clients';

/**
 * Les connexions de Claude et leurs jetons, en base (chantier 66). Clé de service :
 * personne d'autre n'a le moindre droit sur ces tables. La personne et son rôle sont
 * relus à chaque appel, donc un compte fermé ou une connexion coupée ne passe plus.
 */

const CODE_SECONDS = 60;
const ACCESS_SECONDS = 60 * 60;
const REFRESH_SECONDS = 30 * 24 * 60 * 60;
/**
 * Claude a pu ne jamais recevoir la réponse à son renouvellement : l'ancien jeton reste
 * accepté un court moment, sinon la personne devrait se reconnecter.
 */
const REFRESH_GRACE_SECONDS = 120;

const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();

function db() {
  const client = createAdminClient();
  if (!client) throw new Error('[mcp] SUPABASE_SERVICE_ROLE_KEY manquante.');
  return client;
}

/** L'interrupteur. Table absente ou base muette : éteint. */
export async function isMcpEnabled(): Promise<boolean> {
  const { data, error } = await db()
    .from('mcp_settings')
    .select('enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) console.error('[mcp] interrupteur illisible :', error.message);
  return data?.enabled === true;
}

/**
 * Le compte, son adresse et son rôle, ou `null` s'il n'a plus accès au back-office : compte
 * disparu, fermé, sans droits, ou sans double authentification. Une panne lève, elle ne
 * veut pas dire « plus d'accès ».
 */
async function adminOf(userId: string): Promise<AdminSession | null> {
  const client = db();
  const [{ data: row, error }, { data: account, error: authError }] = await Promise.all([
    client.from('admin_users').select('role').eq('user_id', userId).maybeSingle(),
    client.auth.admin.getUserById(userId),
  ]);
  if (error) throw new Error(`[mcp] admin_users illisible : ${error.message}`);
  if (authError && authError.status !== 404) {
    throw new Error(`[mcp] compte illisible : ${authError.message}`);
  }
  if (!account.user || !row) return null;
  if (!account.user.factors?.some((f) => f.status === 'verified')) return null;
  const { banned_until: bannedUntil } = account.user as { banned_until?: string };
  if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) return null;
  return { userId, email: account.user.email ?? '', role: row.role as AdminRole };
}

/** L'accord de la personne : une connexion en attente et son code, valable une minute. */
export async function grantConnection(
  request: AuthorizationRequest,
  admin: AdminSession,
  canWrite: boolean,
): Promise<string> {
  const client = db();
  const { data, error } = await client
    .from('mcp_connections')
    .insert({
      user_id: admin.userId,
      client_id: request.clientId,
      client_name: request.client.name,
      can_write: canWrite,
    })
    .select('id')
    .single();
  if (error) throw new Error(`[mcp] connexion non créée : ${error.message}`);
  const code = randomToken();
  const { error: codeError } = await client.from('mcp_tokens').insert({
    hash: sha256(code),
    connection_id: data.id,
    kind: 'code',
    data: {
      challenge: request.challenge,
      redirect_uri: request.redirectUri,
      client_id: request.clientId,
    },
    expires_at: inSeconds(CODE_SECONDS),
  });
  if (codeError) throw new Error(`[mcp] code non créé : ${codeError.message}`);
  return code;
}

export type IssuedTokens = {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
};

async function issueTokens(connectionId: string): Promise<IssuedTokens> {
  const access = randomToken();
  const refresh = randomToken();
  const { error } = await db()
    .from('mcp_tokens')
    .insert([
      {
        hash: sha256(access),
        connection_id: connectionId,
        kind: 'access',
        expires_at: inSeconds(ACCESS_SECONDS),
      },
      {
        hash: sha256(refresh),
        connection_id: connectionId,
        kind: 'refresh',
        expires_at: inSeconds(REFRESH_SECONDS),
      },
    ]);
  if (error) throw new Error(`[mcp] jetons non créés : ${error.message}`);
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: ACCESS_SECONDS,
    refresh_token: refresh,
    scope: MCP_SCOPE,
  };
}

type TokenBody = Record<string, string | undefined>;

export async function exchangeToken(body: TokenBody): Promise<IssuedTokens> {
  if (body.resource && body.resource !== mcpResource()) {
    throw new OAuthError('invalid_target', `Ressource inconnue : ${mcpResource()} attendue.`);
  }
  if (!body.client_id || !MCP_CLIENTS.has(body.client_id)) {
    throw new OAuthError('invalid_client', 'Client inconnu.');
  }
  if (body.grant_type !== 'authorization_code' && body.grant_type !== 'refresh_token') {
    throw new OAuthError('unsupported_grant_type', 'authorization_code ou refresh_token.');
  }
  const issued = await (body.grant_type === 'refresh_token' ? exchangeRefresh : exchangeCode)(body);
  // Le ménage suit l'usage : un jeton se renouvelle toutes les heures. Après un échange
  // réussi seulement, pour ne rien faire faire à la base par un inconnu.
  const { error } = await db().rpc('mcp_cleanup', {});
  if (error) console.error('[mcp] ménage :', error.message);
  return issued;
}

async function exchangeCode(body: TokenBody): Promise<IssuedTokens> {
  const client = db();
  // Usage unique : la ligne est retirée avant toute vérification, un code rejoué ne passe jamais.
  const { data: row, error } = await client
    .from('mcp_tokens')
    .delete()
    .eq('hash', sha256(body.code ?? ''))
    .eq('kind', 'code')
    .select('connection_id, data, expires_at')
    .maybeSingle();
  if (error) throw new Error(`[mcp] code illisible : ${error.message}`);
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    throw new OAuthError('invalid_grant', 'Code inconnu, expiré ou déjà utilisé.');
  }
  const data = row.data as { challenge: string; redirect_uri: string; client_id: string };
  if (body.client_id !== data.client_id || body.redirect_uri !== data.redirect_uri) {
    throw new OAuthError('invalid_grant', 'Le code a été émis pour un autre client.');
  }
  if (!isPkceValid(body.code_verifier, data.challenge)) {
    throw new OAuthError('invalid_grant', 'Vérificateur PKCE invalide.');
  }
  const now = new Date().toISOString();
  const { data: connection, error: activateError } = await client
    .from('mcp_connections')
    .update({ activated_at: now, last_used_at: now })
    .eq('id', row.connection_id)
    .is('activated_at', null)
    .is('revoked_at', null)
    .select('id, user_id')
    .maybeSingle();
  if (activateError) throw new Error(`[mcp] connexion non ouverte : ${activateError.message}`);
  if (!connection || !(await adminOf(connection.user_id))) {
    throw new OAuthError('invalid_grant', 'Ce compte n’a pas accès au back-office.');
  }
  return issueTokens(connection.id);
}

async function exchangeRefresh(body: TokenBody): Promise<IssuedTokens> {
  const client = db();
  const hash = sha256(body.refresh_token ?? '');
  const { data: token, error } = await client
    .from('mcp_tokens')
    .select('connection_id, data, expires_at')
    .eq('hash', hash)
    .eq('kind', 'refresh')
    .maybeSingle();
  if (error) throw new Error(`[mcp] jeton illisible : ${error.message}`);
  if (!token) throw new OAuthError('invalid_grant', 'Jeton de renouvellement inconnu ou expiré.');
  const { replaced } = token.data as { replaced?: boolean };
  if (new Date(token.expires_at).getTime() < Date.now()) {
    // Remplacé, et pourtant rendu : il est en deux mains, et rien ne dit lesquelles.
    if (replaced) {
      await revokeConnection(token.connection_id);
      console.warn('[mcp] jeton de renouvellement rejoué : connexion coupée.');
    }
    throw new OAuthError('invalid_grant', 'Jeton de renouvellement inconnu ou expiré.');
  }

  const { data: connection, error: connectionError } = await client
    .from('mcp_connections')
    .select('id, user_id, client_id, revoked_at')
    .eq('id', token.connection_id)
    .maybeSingle();
  if (connectionError) throw new Error(`[mcp] connexion illisible : ${connectionError.message}`);
  if (!connection || connection.revoked_at || connection.client_id !== body.client_id) {
    throw new OAuthError('invalid_grant', 'Connexion coupée.');
  }
  if (!(await adminOf(connection.user_id))) {
    await revokeConnection(connection.id);
    throw new OAuthError('invalid_grant', 'Ce compte n’a plus accès au back-office.');
  }
  const issued = await issueTokens(connection.id);
  // Une seule fois : un ancien jeton rejoué ne regagne pas deux minutes.
  if (!replaced) {
    const { error: replaceError } = await client
      .from('mcp_tokens')
      .update({ expires_at: inSeconds(REFRESH_GRACE_SECONDS), data: { replaced: true } })
      .eq('hash', hash);
    if (replaceError) throw new Error(`[mcp] jeton non remplacé : ${replaceError.message}`);
  }
  return issued;
}

export type Caller = {
  session: AdminSession;
  connectionId: string;
  canWrite: boolean;
};

/** Qui appelle `/mcp`, ou `null` : jeton, connexion et compte relus en base. */
export async function authenticate(authorization: string | null): Promise<Caller | null> {
  const token = /^Bearer ([A-Za-z0-9\-_]{43})$/i.exec(authorization ?? '')?.[1];
  if (!token) return null;
  const client = db();
  const { data: row, error } = await client
    .from('mcp_tokens')
    .select('connection_id')
    .eq('hash', sha256(token))
    .eq('kind', 'access')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`[mcp] jeton illisible : ${error.message}`);
  if (!row) return null;
  const { data: connection, error: connectionError } = await client
    .from('mcp_connections')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', row.connection_id)
    .is('revoked_at', null)
    .select('id, user_id, can_write')
    .maybeSingle();
  if (connectionError) throw new Error(`[mcp] connexion illisible : ${connectionError.message}`);
  if (!connection) return null;
  const session = await adminOf(connection.user_id);
  if (!session) return null;
  return { session, connectionId: connection.id, canWrite: connection.can_write };
}

/** Coupe une connexion : ses jetons partent aussitôt, ses demandes ne se valident plus. */
export async function revokeConnection(id: string, userId?: string): Promise<boolean> {
  const client = db();
  let update = client
    .from('mcp_connections')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .is('revoked_at', null);
  if (userId) update = update.eq('user_id', userId);
  const { data, error } = await update.select('id').maybeSingle();
  if (error) throw new Error(`[mcp] connexion non coupée : ${error.message}`);
  if (!data) return false;
  await client.from('mcp_tokens').delete().eq('connection_id', id);
  await client
    .from('mcp_requests')
    .update({ status: 'refused', args: {}, preview: {}, settled_at: new Date().toISOString() })
    .eq('connection_id', id)
    .eq('status', 'pending');
  return true;
}

/**
 * Coupe tous les Claude d'une personne : accès retiré, ou mot de passe changé. Sans ça, un
 * accès rétabli ranimerait le Claude d'avant.
 */
export async function revokeAllConnections(userId: string): Promise<void> {
  const { data, error } = await db()
    .from('mcp_connections')
    .select('id')
    .eq('user_id', userId)
    .is('revoked_at', null);
  if (error) throw new Error(`[mcp] connexions illisibles : ${error.message}`);
  for (const { id } of data) await revokeConnection(id);
}
