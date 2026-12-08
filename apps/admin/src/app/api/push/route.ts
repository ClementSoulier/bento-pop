import { after, NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { isAuthorizedPushCall } from '@/lib/push/auth';
import { notifyAchievement, notifyItemModerated, notifySocial } from '@/lib/push/pipeline';
import { createPushRuntime } from '@/lib/push/runtime';

/**
 * Un item proposé vient d'être validé, fusionné ou refusé, appelée par le
 * déclencheur `items_notify_moderation` du projet mobile, via `pg_net`
 * (chantier 17, §6.1). Ou un geste social vient d'avoir lieu, appelée par les
 * déclencheurs du chantier 40 avec les lignes du journal qu'ils ont écrites
 * (§6.2, D23). Ou un succès vient d'être débloqué, appelée par le déclencheur
 * `account_achievements_push` du chantier 42 (§6.5, §7.2).
 *
 * Répond 202 dès l'événement reconnu, puis envoie après la réponse : `pg_net`
 * abandonne au bout de 3 secondes, et un envoi lent ne doit pas se lire comme
 * un échec. Ce qui se passe ensuite se lit dans le contrôle de santé et dans
 * les journaux du conteneur, préfixés `[push]`.
 */

export const dynamic = 'force-dynamic';

const itemSchema = z.object({
  type: z.literal('item_moderated'),
  item_id: z.string().uuid(),
  status: z.enum(['validated', 'merged', 'rejected']),
  /** Le bento que la validation vient de publier, s'il y en a un. Chantier 18. */
  published_bento_id: z.string().uuid().optional(),
});

/**
 * Une publication écrit une ligne par abonné accepté : la borne laisse de la
 * marge. Au-delà, l'appel est refusé et le battement reprend les lignes (D17).
 */
const SOCIAL_IDS_MAX = 10_000;

const socialSchema = z.object({
  type: z.literal('social'),
  ids: z.array(z.string().uuid()).min(1).max(SOCIAL_IDS_MAX),
});

const achievementSchema = z.object({
  type: z.literal('achievement'),
  userId: z.string().uuid(),
  key: z.string().regex(/^[a-z][a-z0-9_]{2,39}$/),
});

const eventSchema = z.discriminatedUnion('type', [itemSchema, socialSchema, achievementSchema]);

export async function POST(req: NextRequest) {
  const expected = process.env.PUSH_WEBHOOK_TOKEN;
  if (!expected) {
    // Variable absente : la route reste fermée plutôt qu'ouverte à tous.
    return NextResponse.json({ error: 'Push disabled' }, { status: 503 });
  }
  if (!isAuthorizedPushCall(req.headers.get('authorization'), expected)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Unexpected event' }, { status: 400 });
  }

  const runtime = createPushRuntime();
  if (!runtime) {
    return NextResponse.json({ error: 'Mobile Supabase not configured' }, { status: 503 });
  }

  if (parsed.data.type === 'achievement') {
    const event = { userId: parsed.data.userId, key: parsed.data.key };
    after(async () => {
      try {
        const outcome = await notifyAchievement(event, runtime);
        console.info('[push] achievement', event.key, JSON.stringify(outcome));
      } catch (error) {
        console.error('[push] achievement', event.key, 'échec', error);
        await runtime.store
          .noteError(`AchievementFailed : ${error instanceof Error ? error.message : String(error)}`, runtime.now())
          .catch(() => undefined);
      }
    });
    return NextResponse.json({ accepted: true }, { status: 202 });
  }

  if (parsed.data.type === 'social') {
    const ids = [...new Set(parsed.data.ids)];
    after(async () => {
      try {
        const outcome = await notifySocial({ ids }, runtime);
        console.info('[push] social', ids.length, JSON.stringify(outcome));
      } catch (error) {
        // Une ligne non prise, ou prise sans être envoyée, attend au journal :
        // le battement la reprend dans ses 24 heures (D17).
        console.error('[push] social', ids.length, 'échec', error);
        await runtime.store
          .noteError(`SocialFailed : ${error instanceof Error ? error.message : String(error)}`, runtime.now())
          .catch(() => undefined);
      }
    });
    return NextResponse.json({ accepted: true }, { status: 202 });
  }

  const event = {
    itemId: parsed.data.item_id,
    status: parsed.data.status,
    publishedBentoId: parsed.data.published_bento_id ?? null,
  };
  after(async () => {
    try {
      const outcome = await notifyItemModerated(event, runtime);
      console.info(
        '[push] item_moderated',
        event.itemId,
        event.status,
        event.publishedBentoId ?? '-',
        JSON.stringify(outcome),
      );
    } catch (error) {
      console.error('[push] item_moderated', event.itemId, 'échec', error);
      await runtime.store
        .noteError(`NotifyFailed : ${error instanceof Error ? error.message : String(error)}`, runtime.now())
        .catch(() => undefined);
    }
  });

  return NextResponse.json({ accepted: true }, { status: 202 });
}
