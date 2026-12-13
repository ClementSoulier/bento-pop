/**
 * La newsletter chez Resend (docs/NEWSLETTER-ENVOI.md, D8 ; docs/NEWSLETTER.md,
 * D9) :
 *
 *   - le mail de confirmation de l'inscription, par l'API des mails classiques
 *     (il compte dans les 100 mails du jour du compte) ;
 *   - les contacts, créés à la confirmation et effacés à la désinscription,
 *     juste après la réponse. L'alignement que le back-office fait avant
 *     chaque envoi rattrape un appel perdu ici.
 *
 * Variables **runtime** de l'app landing sur Coolify, jamais `NEXT_PUBLIC_` :
 * `RESEND_NEWSLETTER_API_KEY` (clé « full access » propre à la landing, qui
 * sert aussi au mail de confirmation) et `RESEND_NEWSLETTER_SEGMENT_ID`.
 * Sans la clé, aucun mail de confirmation ne part et aucune inscription n'est
 * enregistrée ; sans le segment, aucun contact n'est créé. `RESEND_API_URL`
 * ne sert qu'à la recette locale.
 *
 * Les journaux ne citent jamais l'adresse.
 */

import { NEWSLETTER_ADDRESS } from './form';

/** Le domaine d'envoi de la newsletter : le webhook ignore les mails des autres. */
export const NEWSLETTER_DOMAIN = 'news.bento-pop.com';

/** L'expéditeur de la newsletter et du mail de confirmation (D2 de NEWSLETTER-ENVOI.md). */
export const NEWSLETTER_MAIL_FROM = `Bento Pop <${NEWSLETTER_ADDRESS}>`;
export const NEWSLETTER_REPLY_TO = 'contact@bento-pop.com';

type Env = Partial<Record<string, string | undefined>>;

const apiBase = (env: Env) =>
  (env.RESEND_API_URL?.trim() || 'https://api.resend.com').replace(/\/+$/, '');

export type NewsletterMail = { subject: string; html: string; text: string };

export type NewsletterMailer = {
  /** Envoie un mail ; lève une erreur si Resend le refuse ou ne répond pas. */
  send: (to: string, mail: NewsletterMail) => Promise<void>;
};

export function newsletterMailerFromEnv(
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): NewsletterMailer | null {
  const apiKey = env.RESEND_NEWSLETTER_API_KEY?.trim();
  if (!apiKey) return null;
  const base = apiBase(env);

  return {
    async send(to, mail) {
      const res = await fetchImpl(`${base}/emails`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: NEWSLETTER_MAIL_FROM,
          to: [to],
          reply_to: NEWSLETTER_REPLY_TO,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend, envoi du mail : ${res.status}`);
    },
  };
}

export type NewsletterContacts = {
  add: (email: string) => Promise<void>;
  remove: (email: string) => Promise<void>;
};

export function newsletterContactsFromEnv(
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): NewsletterContacts | null {
  const apiKey = env.RESEND_NEWSLETTER_API_KEY?.trim();
  const segmentId = env.RESEND_NEWSLETTER_SEGMENT_ID?.trim();
  if (!apiKey || !segmentId) return null;
  const base = apiBase(env);

  const call = (method: 'POST' | 'DELETE', path: string, body?: unknown) =>
    fetchImpl(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  const contact = (email: string) => `/contacts/${encodeURIComponent(email)}`;

  return {
    async add(email) {
      const res = await call('POST', '/contacts', {
        email,
        unsubscribed: false,
        segments: [{ id: segmentId }],
      });
      if (res.ok) return;
      // L'adresse existe déjà chez Resend, hors du segment : on l'y ajoute.
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        const added = await call('POST', `${contact(email)}/segments/${encodeURIComponent(segmentId)}`);
        if (added.ok) return;
        throw new Error(`Resend, ajout au segment : ${added.status}`);
      }
      throw new Error(`Resend, création du contact : ${res.status}`);
    },
    async remove(email) {
      const res = await call('DELETE', contact(email));
      if (!res.ok && res.status !== 404) throw new Error(`Resend, effacement du contact : ${res.status}`);
    },
  };
}

/** Un appel à Resend qui ne doit jamais faire échouer ce qui l'a précédé. */
export async function bestEffort(label: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (e) {
    console.error(`[newsletter] ${label} :`, e instanceof Error ? e.message : e);
  }
}
