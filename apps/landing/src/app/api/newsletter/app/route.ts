import { NextResponse, after, type NextRequest } from 'next/server';
import { appCors, appPreflight } from '@/lib/app-cors';
import { clientAddress } from '@/lib/bento/visits';
import {
  authFailure,
  bearerToken,
  readAppSubscription,
  subscribeFromApp,
  verifiedAppEmail,
} from '@/lib/newsletter/app';
import { subscriptionMessage } from '@/lib/newsletter/discord';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { bestEffort, newsletterContactsFromEnv } from '@/lib/newsletter/resend';
import { notifyTeam } from '@/lib/newsletter/team';
import { createAdminClient } from '@/lib/supabase/admin';
import { createMobileAnonClient } from '@/lib/supabase/mobile';

/**
 * La newsletter depuis l'app Mon Bento Pop (docs/NEWSLETTER.md, D11).
 *
 *   GET  : `{ status: 'subscribed' | 'none' }`, l'adresse du compte est-elle
 *          inscrite ? L'app n'offre l'inscription qu'à `none`.
 *   POST : inscrit l'adresse du compte, confirmée d'office, et répond
 *          `{ status: 'subscribed' }`, qu'elle vienne de l'être ou qu'elle le
 *          fût déjà.
 *
 * Les deux demandent `Authorization: Bearer <jeton de la session mobile>`.
 * L'adresse est celle que rend le GoTrue mobile pour ce jeton, jamais une
 * adresse envoyée par l'app. Refus : 401 (jeton refusé), 403 (compte anonyme
 * ou adresse pas confirmée), 429 (trop d'appels), 503 (une base ou une
 * variable manque). Rien n'est mis en cache.
 *
 * Variables runtime de l'app landing, toutes déjà posées :
 * `NEXT_PUBLIC_MOBILE_SUPABASE_URL` et `MOBILE_SUPABASE_ANON_KEY` (le GoTrue
 * mobile), la service-role de la landing, et pour la suite de l'inscription,
 * `RESEND_NEWSLETTER_API_KEY`, `RESEND_NEWSLETTER_SEGMENT_ID` et
 * `NEWSLETTER_DISCORD_WEBHOOK_URL`, comme la confirmation du site.
 */
export const dynamic = 'force-dynamic';

/** Soixante appels par adresse IP et par quart d'heure : beaucoup de téléphones partagent une adresse. */
const visitorLimiter = createRateLimiter({ limit: 60, windowMs: 15 * 60_000 });
/** Cinq inscriptions par compte et par quart d'heure. */
const subscribeLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

function reply(status: number, body: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...appCors('GET, POST') },
  });
}

/** L'app web l'appelle avec son jeton : le navigateur demande d'abord (chantier 51, D7). */
export function OPTIONS() {
  return appPreflight('GET, POST');
}

type Account = { userId: string; email: string };

/** Le compte gardé derrière le jeton, ou la réponse de refus. */
async function account(request: NextRequest): Promise<Account | NextResponse> {
  if (!visitorLimiter.take(clientAddress(request.headers) ?? 'inconnu')) {
    return reply(429, { error: 'rate_limited' });
  }
  const token = bearerToken(request.headers.get('authorization'));
  if (!token) return reply(401, { error: 'unauthorized' });

  const mobile = createMobileAnonClient();
  if (!mobile) {
    console.error('[newsletter] app : variables du Supabase mobile absentes.');
    return reply(503, { error: 'unavailable' });
  }
  const { data, error } = await mobile.auth.getUser(token);
  if (error || !data.user) {
    const failure = authFailure(error?.status);
    if (failure === 'unavailable')
      console.error(
        `[newsletter] app, GoTrue mobile injoignable : ${error?.status} ${error?.message}`,
      );
    return reply(failure === 'unauthorized' ? 401 : 503, { error: failure });
  }
  const email = verifiedAppEmail(data.user);
  if (!email) return reply(403, { error: 'not_kept' });
  return { userId: data.user.id, email };
}

export async function GET(request: NextRequest) {
  const who = await account(request);
  if (who instanceof NextResponse) return who;

  const supabase = createAdminClient();
  if (!supabase) return reply(503, { error: 'unavailable' });

  const status = await readAppSubscription(supabase, who.email);
  if (status === 'error') return reply(503, { error: 'unavailable' });
  return reply(200, { status });
}

export async function POST(request: NextRequest) {
  const who = await account(request);
  if (who instanceof NextResponse) return who;
  if (!subscribeLimiter.take(who.userId)) return reply(429, { error: 'rate_limited' });

  const supabase = createAdminClient();
  if (!supabase) return reply(503, { error: 'unavailable' });

  const outcome = await subscribeFromApp(supabase, who.email);
  if (outcome === 'error') return reply(503, { error: 'unavailable' });

  if (outcome === 'subscribed') {
    // Comme la confirmation du site : l'équipe prévenue, le contact créé chez Resend.
    notifyTeam(supabase, subscriptionMessage);
    const contacts = newsletterContactsFromEnv();
    if (contacts) after(() => bestEffort('contact Resend non créé', () => contacts.add(who.email)));
  }
  return reply(200, { status: 'subscribed' });
}
