import { parseEmail } from './form';
import { SUBSCRIBERS_TABLE as TABLE, type AdminClient } from './team';

/**
 * L'inscription depuis l'app Mon Bento Pop (docs/NEWSLETTER.md, D11).
 *
 * Un compte gardé de l'app a une adresse déjà vérifiée par un code à 6
 * chiffres, dans le Supabase mobile. L'app envoie le jeton de sa session ; la
 * landing le fait vérifier par le GoTrue mobile (`auth.getUser`), qui rend
 * l'adresse. Jamais l'adresse envoyée par l'app : seule celle que rend le
 * GoTrue compte, et elle s'inscrit confirmée d'office, sans mail de
 * confirmation, puisqu'elle a déjà fait ses preuves.
 *
 * Contrairement au formulaire du site (D9), la réponse dit si l'adresse est
 * inscrite : seul le titulaire du compte la demande, pour sa propre adresse.
 *
 * Les fonctions du haut sont pures ; celles du bas écrivent en service-role,
 * la table n'ayant aucune policy pour les visiteurs (D8).
 */

/** La provenance d'une inscription faite dans l'app. */
export const APP_SOURCE = 'app';

/** Ce que l'app sait de l'adresse de son compte. */
export type AppSubscription = 'subscribed' | 'none';

/** Un JWT : trois segments en base64url. Le reste ne vaut pas un appel au GoTrue. */
const JWT_SHAPE = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const TOKEN_MAX = 4096;

/** Le jeton de `Authorization: Bearer <jeton>`, ou `null`. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? '');
  const token = match?.[1];
  if (!token || token.length > TOKEN_MAX || !JWT_SHAPE.test(token)) return null;
  return token;
}

/** Le compte tel que le rend le GoTrue mobile. */
export type MobileUserLike =
  | {
      is_anonymous?: boolean | null;
      email?: string | null;
      email_confirmed_at?: string | null;
    }
  | null
  | undefined;

/**
 * L'adresse d'un compte gardé, vérifiée par son code, en minuscules ; `null`
 * pour un compte anonyme, ou une adresse pas encore confirmée.
 */
export function verifiedAppEmail(user: MobileUserLike): string | null {
  if (!user || user.is_anonymous) return null;
  if (!user.email_confirmed_at) return null;
  return parseEmail(user.email);
}

/**
 * Ce que veut dire le refus du GoTrue : un jeton expiré, faux, ou d'une
 * session fermée (4xx) n'ouvre rien ; le reste (réseau, 5xx, 429) est une
 * panne, que l'app traite en silence.
 */
export function authFailure(status: number | undefined): 'unauthorized' | 'unavailable' {
  return status !== undefined && status >= 400 && status < 500 && status !== 429
    ? 'unauthorized'
    : 'unavailable';
}

/** Une demande en attente du site (lien pas encore ouvert) ne compte pas : l'app la confirme. */
export function appSubscriptionOf(row: { confirmed_at: string | null } | null): AppSubscription {
  return row?.confirmed_at ? 'subscribed' : 'none';
}

export async function readAppSubscription(
  supabase: AdminClient,
  email: string,
): Promise<AppSubscription | 'error'> {
  // `email` est en citext : la comparaison ignore la casse.
  const { data, error } = await supabase
    .from(TABLE)
    .select('confirmed_at')
    .eq('email', email)
    .maybeSingle();
  if (error) {
    console.error(`[newsletter] app, lecture refusée par la base : ${error.code} ${error.message}`);
    return 'error';
  }
  return appSubscriptionOf(data);
}

/**
 * Inscrit l'adresse, confirmée d'office. `subscribed` : elle vient d'être
 * inscrite (Resend et Discord à prévenir) ; `already` : elle l'était déjà.
 *
 * Une demande en attente venue du site devient une inscription de l'app : le
 * dernier consentement est celui-ci, et son jeton est effacé. Écritures
 * conditionnelles, dans un ordre qui tient deux appels simultanés : une seule
 * des deux inscrit.
 */
export async function subscribeFromApp(
  supabase: AdminClient,
  email: string,
  now = Date.now(),
): Promise<'subscribed' | 'already' | 'error'> {
  const at = new Date(now).toISOString();
  const confirmed = {
    source: APP_SOURCE,
    consent_at: at,
    confirmed_at: at,
    confirm_token_hash: null,
  };

  const confirmPending = async () => {
    const { data, error } = await supabase
      .from(TABLE)
      .update(confirmed)
      .eq('email', email)
      .is('confirmed_at', null)
      .select('id');
    if (error) {
      console.error(
        `[newsletter] app, confirmation refusée par la base : ${error.code} ${error.message}`,
      );
      return 'error' as const;
    }
    return data.length > 0;
  };

  const pending = await confirmPending();
  if (pending === 'error') return 'error';
  if (pending) return 'subscribed';

  const { error } = await supabase
    .from(TABLE)
    .insert({ email, ...confirmed, confirm_sent_at: null });
  if (!error) return 'subscribed';
  if (error.code !== '23505') {
    console.error(
      `[newsletter] app, inscription refusée par la base : ${error.code} ${error.message}`,
    );
    return 'error';
  }

  // 23505 : l'adresse a déjà sa ligne. Confirmée, rien à faire ; en attente
  // (créée par le site entre les deux écritures), on la confirme.
  const late = await confirmPending();
  if (late === 'error') return 'error';
  return late ? 'subscribed' : 'already';
}
