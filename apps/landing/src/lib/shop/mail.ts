/**
 * Les mails de la boutique envoyés par la landing : pour l'instant l'accusé de
 * réception d'une rétractation (docs/BOUTIQUE.md, D21). Les mails d'étape
 * (« expédiée », « prête au retrait ») partent du BO.
 *
 * Variable **runtime** de l'app landing sur Coolify, jamais `NEXT_PUBLIC_` :
 * `RESEND_BOUTIQUE_API_KEY`, une clé « sending access » limitée à
 * `news.bento-pop.com` (la même que celle du BO). `RESEND_API_URL` ne sert
 * qu'à la recette locale. Les journaux ne citent jamais l'adresse.
 */

export const SHOP_MAIL_FROM = 'Bento Pop <boutique@news.bento-pop.com>';
export const SHOP_MAIL_REPLY_TO = 'contact@bento-pop.com';

export type ShopMail = { subject: string; html: string; text: string };

export type ShopMailOutcome = { ok: true } | { ok: false; error: string };

type Env = Partial<Record<string, string | undefined>>;

export const MAIL_NOT_CONFIGURED = 'Envoi des mails non branché (RESEND_BOUTIQUE_API_KEY absente).';

export async function sendShopMail(
  to: string,
  mail: ShopMail,
  {
    env = process.env,
    fetchImpl = fetch,
    idempotencyKey,
  }: { env?: Env; fetchImpl?: typeof fetch; idempotencyKey?: string } = {},
): Promise<ShopMailOutcome> {
  const apiKey = env.RESEND_BOUTIQUE_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: MAIL_NOT_CONFIGURED };
  const base = (env.RESEND_API_URL?.trim() || 'https://api.resend.com').replace(/\/+$/, '');
  try {
    const res = await fetchImpl(`${base}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: SHOP_MAIL_FROM,
        to: [to],
        reply_to: SHOP_MAIL_REPLY_TO,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `Resend a répondu ${res.status}.` };
  } catch (error) {
    return { ok: false, error: `Resend injoignable : ${error instanceof Error ? error.message : 'erreur inconnue'}` };
  }
}
