import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { appCors, appPreflight } from '@/lib/app-cors';
import { clientAddress } from '@/lib/bento/visits';
import { authFailure, bearerToken, verifiedAppEmail } from '@/lib/newsletter/app';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createMobileAnonClient } from '@/lib/supabase/mobile';
import {
  appPollBody,
  parseVoteBody,
  readCounts,
  readMyVote,
  readWeek,
  refusalStatus,
  saveAppVote,
  type AdminClient,
} from '@/lib/votes/app';
import { voteRefusal } from '@/lib/votes/guard';

/**
 * Le Thermomètre depuis l'app Mon Bento Pop (docs/UX-38-SONDAGE-DE-LA-SEMAINE.md,
 * §6.2), sur le modèle de `/api/newsletter/app`.
 *
 *   GET  : `{ poll }`, le sondage en cours, ou `null`. Jeton facultatif ;
 *          `myVote` et `results` ne viennent qu'à un compte gardé qui a voté.
 *   POST : `{ weekId, optionId }`, crée ou remplace le vote du compte, et rend
 *          le même corps. Compte gardé exigé.
 *
 * Le jeton est celui de la session de l'app, en `Authorization: Bearer`,
 * vérifié par le GoTrue mobile (D10). Refus : 400 (vote mal formé ou réponse
 * inconnue), 401 (jeton refusé ou absent pour voter), 403 `not_kept` (compte
 * anonyme), 409 `closed` (sondage clos), 429 (trop d'appels), 503 (une base ou
 * une variable manque). Rien n'est mis en cache.
 *
 * Variables runtime de l'app landing, toutes déjà posées : celles de la
 * newsletter de l'app (`NEXT_PUBLIC_MOBILE_SUPABASE_URL`,
 * `MOBILE_SUPABASE_ANON_KEY`) et la service-role de la landing.
 */
export const dynamic = 'force-dynamic';

/** Soixante appels par adresse IP et par quart d'heure, comme la newsletter de l'app. */
const visitorLimiter = createRateLimiter({ limit: 60, windowMs: 15 * 60_000 });
/** Dix votes par compte et par quart d'heure : changer d'avis, pas marteler (D16). */
const voteLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...appCors('GET, POST') },
  });
}

/** L'app web l'appelle avec son jeton : le navigateur demande d'abord (chantier 51, D7). */
export function OPTIONS() {
  return appPreflight('GET, POST');
}

const unavailable = () => reply(503, { error: 'unavailable' });

type Viewer = { userId: string | null; kept: boolean };

/** Qui demande : personne (sans jeton), un compte anonyme ou un compte gardé. */
async function viewer(request: NextRequest, required: boolean): Promise<Viewer | NextResponse> {
  if (!visitorLimiter.take(clientAddress(request.headers) ?? 'inconnu')) {
    return reply(429, { error: 'rate_limited' });
  }
  const header = request.headers.get('authorization');
  const token = bearerToken(header);
  if (!token) {
    // Un en-tête présent mais illisible est un jeton refusé, pas une absence.
    if (required || header) return reply(401, { error: 'unauthorized' });
    return { userId: null, kept: false };
  }
  const mobile = createMobileAnonClient();
  if (!mobile) {
    console.error('[thermometre] app : variables du Supabase mobile absentes.');
    return unavailable();
  }
  const { data, error } = await mobile.auth.getUser(token);
  if (error || !data.user) {
    const failure = authFailure(error?.status);
    if (failure === 'unavailable')
      console.error(
        `[thermometre] app, GoTrue mobile injoignable : ${error?.status} ${error?.message}`,
      );
    return reply(failure === 'unauthorized' ? 401 : 503, { error: failure });
  }
  return { userId: data.user.id, kept: verifiedAppEmail(data.user) !== null };
}

/** Le sondage d'identifiant connu, relu pour l'app : `null` si une lecture échoue. */
async function pollFor(supabase: AdminClient, weekId: string, who: Viewer) {
  const week = await readWeek(supabase, { id: weekId });
  if (!week.ok || !week.value) return null;
  const counts = await readCounts(supabase, weekId);
  if (!counts.ok) return null;
  let myVote: string | null = null;
  if (who.userId && who.kept) {
    const mine = await readMyVote(supabase, weekId, who.userId);
    if (!mine.ok) return null;
    myVote = mine.value;
  }
  return appPollBody(week.value, counts.value, myVote);
}

export async function GET(request: NextRequest) {
  const who = await viewer(request, false);
  if (who instanceof NextResponse) return who;

  const supabase = createAdminClient();
  if (!supabase) return unavailable();

  const current = await readWeek(supabase, { current: true });
  if (!current.ok) return unavailable();
  if (!current.value) return reply(200, { poll: null });

  const poll = await pollFor(supabase, current.value.id, who);
  return poll ? reply(200, { poll }) : unavailable();
}

export async function POST(request: NextRequest) {
  const who = await viewer(request, true);
  if (who instanceof NextResponse) return who;
  if (!who.userId || !who.kept) return reply(403, { error: 'not_kept' });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: 'invalid' });
  }
  const vote = parseVoteBody(body);
  if (!vote) return reply(400, { error: 'invalid' });
  if (!voteLimiter.take(who.userId)) return reply(429, { error: 'rate_limited' });

  const supabase = createAdminClient();
  if (!supabase) return unavailable();

  const week = await readWeek(supabase, { id: vote.weekId });
  if (!week.ok) return unavailable();
  const refusal = voteRefusal(week.value, vote.optionId);
  if (refusal) return reply(refusalStatus(refusal), { error: refusal });

  if (!(await saveAppVote(supabase, { ...vote, userId: who.userId }))) return unavailable();
  // Comme `castVote` : l'accueil du site rendu à nouveau avec les nouveaux totaux.
  revalidatePath('/');

  const poll = await pollFor(supabase, vote.weekId, who);
  return poll ? reply(200, { poll }) : unavailable();
}
