/**
 * La newsletter dans l'app : le bandeau du bas de l'onglet Notifs, pour les
 * comptes gardés (docs/NEWSLETTER.md, D11). Tout ce qui se décide sans React
 * Native : testé sous `node:test`.
 *
 * La liste des inscrits vit dans le Supabase de la landing, pas dans celui de
 * l'app : l'app demande à la landing, `GET` et `POST` sur
 * `/api/newsletter/app`, avec le jeton de sa session. La landing le fait
 * vérifier par le GoTrue de l'app et en tire l'adresse du compte, déjà
 * vérifiée par son code : l'inscription est confirmée d'office, sans mail.
 *
 * Le bandeau ne paraît que s'il a quelque chose à proposer : un compte gardé,
 * dont l'adresse n'est pas inscrite, sans croix depuis 30 jours, en ligne.
 * Une landing muette, en panne ou d'avant cette route, et il se tait.
 */

import { maskEmail } from './account';

export const NEWSLETTER_PATH = '/api/newsletter/app';

/** Au-delà, l'appel est abandonné : le bandeau ne paraît pas, ou l'abonnement échoue. */
export const NEWSLETTER_TIMEOUT_MS = 8000;

/** L'état d'inscription relu au plus toutes les 10 minutes. */
export const NEWSLETTER_STALE_MS = 10 * 60 * 1000;

/** Fermé d'une croix, le bandeau revient 30 jours plus tard (D11). */
export const NEWSLETTER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

export type NewsletterStatus = 'subscribed' | 'none';

/** Un refus de la landing, avec son statut HTTP (0 : pas de jeton de session). */
export class NewsletterError extends Error {
  constructor(readonly status: number) {
    super(`Newsletter : ${status}`);
    this.name = 'NewsletterError';
  }
}

export function newsletterQueryKey(userId: string | null) {
  return ['newsletter', userId] as const;
}

/** La date de la croix, par compte : un autre compte sur le même téléphone a son propre bandeau. */
export function newsletterSnoozeKey(userId: string): string {
  return `newsletter-offer-dismissed:${userId}`;
}

/** La date rangée par `newsletterSnoozeKey`, ou `null` si elle ne se lit pas. */
export function parseSnooze(raw: string | null): number | null {
  if (!raw) return null;
  const at = Number(raw);
  return Number.isFinite(at) && at > 0 ? at : null;
}

/** Fermé il y a moins de 30 jours. Une date à venir (horloge reculée) ne retient rien. */
export function isSnoozed(dismissedAt: number | null, now: number): boolean {
  if (dismissedAt === null) return false;
  const elapsed = now - dismissedAt;
  return elapsed >= 0 && elapsed < NEWSLETTER_SNOOZE_MS;
}

export function shouldOfferNewsletter(input: {
  email: string | null;
  status: NewsletterStatus | undefined;
  snoozed: boolean;
  offline: boolean;
}): boolean {
  return input.email !== null && input.status === 'none' && !input.snoozed && !input.offline;
}

function parseStatus(body: unknown): NewsletterStatus | null {
  const status = (body as { status?: unknown } | null)?.status;
  return status === 'subscribed' || status === 'none' ? status : null;
}

function call(
  fetchFn: typeof fetch,
  landingUrl: string,
  token: string,
  method: 'GET' | 'POST',
  signal?: AbortSignal,
): Promise<Response> {
  return fetchFn(`${landingUrl}${NEWSLETTER_PATH}`, {
    method,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    signal,
  });
}

/** L'adresse du compte est-elle inscrite ? Lève `NewsletterError` sur tout refus. */
export async function fetchNewsletterStatus(
  fetchFn: typeof fetch,
  landingUrl: string,
  token: string,
  signal?: AbortSignal,
): Promise<NewsletterStatus> {
  const res = await call(fetchFn, landingUrl, token, 'GET', signal);
  if (!res.ok) throw new NewsletterError(res.status);
  const status = parseStatus(await res.json().catch(() => null));
  if (!status) throw new NewsletterError(res.status);
  return status;
}

/** Inscrit l'adresse du compte. Lève `NewsletterError` si la landing ne confirme pas. */
export async function subscribeToNewsletter(
  fetchFn: typeof fetch,
  landingUrl: string,
  token: string,
  signal?: AbortSignal,
): Promise<void> {
  const res = await call(fetchFn, landingUrl, token, 'POST', signal);
  if (!res.ok) throw new NewsletterError(res.status);
  if (parseStatus(await res.json().catch(() => null)) !== 'subscribed') {
    throw new NewsletterError(res.status);
  }
}

export const NEWSLETTER_OFFER = {
  title: 'La newsletter de Bento Pop',
  message: 'Les épisodes, les dates en convention et les coulisses, dans ta boîte mail.',
  action: 'M’abonner',
  busy: 'Un instant…',
  confirmTitle: 'S’abonner à la newsletter ?',
  confirm: 'M’abonner',
  cancel: 'Annuler',
  failed: 'L’abonnement n’a pas abouti. Réessaie dans un instant.',
} as const;

/** La boîte de confirmation : l'adresse masquée, comme partout dans l'app (D13 du 28). */
export function newsletterConfirmMessage(email: string): string {
  return `Elle arrivera sur ${maskEmail(email)}, l’adresse qui garde ton compte. Un lien en bas de chaque numéro suffit pour te désabonner.`;
}

export function newsletterSubscribedMessage(email: string): string {
  return `C’est noté : la prochaine newsletter arrivera sur ${maskEmail(email)}.`;
}
