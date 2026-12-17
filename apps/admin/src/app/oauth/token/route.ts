import { OAuthError } from '@/lib/mcp/oauth';
import { exchangeToken, isMcpEnabled } from '@/lib/mcp/store';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

/** L'échange d'un code, ou d'un jeton de renouvellement (RFC 6749, formulaire). */
export async function POST(request: Request) {
  if (!(await isMcpEnabled())) return new Response(null, { status: 404 });
  const text = await request.text();
  if (text.length > 10_000) return new Response(null, { status: 413 });
  const body = Object.fromEntries(new URLSearchParams(text));
  try {
    return Response.json(await exchangeToken(body), { headers: NO_STORE });
  } catch (error) {
    if (!(error instanceof OAuthError)) throw error;
    // Sans le jeton : de quoi comprendre une déconnexion après coup.
    console.warn(`[mcp] jeton refusé (${body.grant_type}) : ${error.message}`);
    return Response.json(
      { error: error.code, error_description: error.message },
      { status: error.code === 'invalid_client' ? 401 : 400, headers: NO_STORE },
    );
  }
}
