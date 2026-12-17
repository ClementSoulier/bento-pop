import { createMcpHandler } from '@modelcontextprotocol/server';
import { mcpActor, runAsMcpActor } from '@/lib/mcp/actor';
import { adminUrl } from '@/lib/mcp/config';
import { buildServer } from '@/lib/mcp/server';
import { authenticate, isMcpEnabled } from '@/lib/mcp/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
/** `prepareSend` relit chaque contact chez Resend : plusieurs dizaines de secondes. */
export const maxDuration = 300;

/** Appels par personne et par minute : Claude en enchaîne quelques-uns par question. */
const CALLS_PER_MINUTE = 120;
const calls = new Map<string, number[]>();

const handler = createMcpHandler(() => {
  const actor = mcpActor();
  if (!actor) throw new Error('Appel MCP sans personne connectée.');
  return buildServer(actor);
});

/**
 * `POST /mcp` : le back-office vu par Claude (chantier 66). Sans état : chaque appel
 * porte son jeton, relu en base avec la connexion et le compte.
 */
export async function POST(request: Request) {
  if (!(await isMcpEnabled())) return new Response(null, { status: 404 });

  const authorization = request.headers.get('authorization');
  const caller = await authenticate(authorization);
  if (!caller) {
    // RFC 9728, § 5.1 : c'est ce refus qui fait ouvrir la page d'accord par Claude.
    const metadata = `${adminUrl()}/.well-known/oauth-protected-resource/mcp`;
    const reason = authorization ? ', error="invalid_token"' : '';
    return Response.json(
      { error: 'invalid_token', error_description: 'Connexion à refaire.' },
      {
        status: 401,
        headers: { 'WWW-Authenticate': `Bearer resource_metadata="${metadata}"${reason}` },
      },
    );
  }

  // Un lot compterait pour un seul appel et mêlerait ses lignes de journal. La version du
  // protocole que Claude parle n'en envoie plus.
  const body: unknown = await request
    .clone()
    .json()
    .catch(() => null);
  if (Array.isArray(body)) {
    return Response.json({ error: 'Un seul message par requête.' }, { status: 400 });
  }

  const now = Date.now();
  const recent = (calls.get(caller.session.userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= CALLS_PER_MINUTE) {
    return Response.json(
      { error: 'Trop d’appels, réessayer dans une minute.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }
  calls.set(caller.session.userId, [...recent, now]);

  return runAsMcpActor({ ...caller, human: false }, () => handler.fetch(request));
}

/** Sans état : ni flux ouvert, ni session à fermer. */
const notAllowed = async () =>
  (await isMcpEnabled())
    ? new Response(null, { status: 405, headers: { Allow: 'POST' } })
    : new Response(null, { status: 404 });
export const GET = notAllowed;
export const DELETE = notAllowed;
