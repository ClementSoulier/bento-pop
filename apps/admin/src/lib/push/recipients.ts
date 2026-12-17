import { COLLECTION_MIN_NATIVE_VERSION } from '@bento-pop/supabase-mobile/bento';
import type { PushSocialSort } from '@bento-pop/supabase-mobile/types';

/**
 * Qui reçoit une notification. Chantier 17, §6.5 et D6 à D8 ; chantier 40,
 * §5.3 et D26 pour les push sociaux ; chantier 42, §7.2 et D2 pour les succès ;
 * chantier 59, §4.3 pour le rappel du soir.
 *
 * La requête qui lit les appareils filtre déjà de la même façon : cette
 * fonction est la règle, écrite une fois et testée, et elle garde l'envoi
 * même si la requête changeait.
 */

/** Un appareil qu'on n'a pas vu depuis 60 jours ne reçoit plus rien (D7). */
export const PUSH_TOKEN_STALE_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PushTokenRow = {
  id: string;
  user_id: string;
  token: string;
  transactional: boolean;
  editorial: boolean;
  social_followers: boolean;
  social_likes: boolean;
  social_comments: boolean;
  social_following: boolean;
  /** Chantier 42 (D2) : « Succès », allumé par défaut. */
  achievements: boolean;
  /** Chantier 47 (T9) : « Échanges », allumé par défaut. */
  trades: boolean;
  /** Chantier 59 : « Ma série », le rappel du soir. Éteint tant qu'on ne l'a pas accepté. */
  streak: boolean;
  last_seen_at: string;
  revoked_at: string | null;
};

/** L'interrupteur de chaque sorte sociale (D3 du 40). */
export const SOCIAL_SETTING: Record<
  PushSocialSort,
  'social_followers' | 'social_likes' | 'social_comments' | 'social_following' | 'trades'
> = {
  follow: 'social_followers',
  follow_request: 'social_followers',
  like: 'social_likes',
  comment: 'social_comments',
  comment_reply: 'social_comments',
  followed_bento: 'social_following',
  trade_offer: 'trades',
  trade_accepted: 'trades',
  trade_refused: 'trades',
  trade_expired: 'trades',
};

/** Les sortes des échanges (47) : une app d'avant la 2.5 ne saurait pas les ouvrir. */
export function isTradeSort(sort: PushSocialSort): boolean {
  return SOCIAL_SETTING[sort] === 'trades';
}

/** Compare deux versions « X.Y.Z », comme `version.ts` de l'app. */
function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((s) => Number.parseInt(s, 10) || 0);
  const pb = b.split('.').map((s) => Number.parseInt(s, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Une app qui montre la collection, 2.5.0 ou plus (chantier 44, §6.9) : la
 * dernière version vue pour le compte, `user_telemetry.app_version`. Une
 * version absente ou illisible ne reçoit rien.
 */
export function isCollectionAppVersion(version: string | null | undefined): boolean {
  const v = version?.trim();
  if (!v || !/^\d+(\.\d+){0,3}$/.test(v)) return false;
  return compareVersions(v, COLLECTION_MIN_NATIVE_VERSION) >= 0;
}

export function staleCutoff(now: Date): Date {
  return new Date(now.getTime() - PUSH_TOKEN_STALE_DAYS * DAY_MS);
}

export type PushAudience =
  /** Les appareils de l'auteur, s'il y en a un. */
  | { kind: 'item_moderated'; authorId: string | null }
  /** Tous ceux qui ont accepté les éditions (D6). */
  | { kind: 'edition_released' }
  /**
   * Les appareils du destinataire d'un geste, où la sorte est allumée.
   * Son interrupteur seul : « Mes items » ne coupe pas les push sociaux
   * (D26 du 40, rendue par Clément).
   */
  | { kind: 'social'; sort: PushSocialSort; recipientId: string }
  /** Les appareils de celui qui vient de débloquer un succès, où « Succès » est allumé (D2 du 42). */
  | { kind: 'achievement'; userId: string }
  /**
   * L'annonce d'une série (§6.9 du 44) : les appareils qui acceptent les
   * nouveautés, d'un compte dont l'app montre la collection.
   */
  | { kind: 'collection_series'; appVersions: ReadonlyMap<string, string | null> }
  /** Les appareils où celui qui n'a pas encore joué ce soir a accepté le rappel (chantier 59). */
  | { kind: 'streak_reminder'; userId: string };

export function selectRecipients(
  audience: PushAudience,
  tokens: PushTokenRow[],
  now: Date,
): PushTokenRow[] {
  if (audience.kind === 'item_moderated' && !audience.authorId) return [];
  const cutoff = staleCutoff(now).getTime();
  const seen = new Set<string>();

  return tokens.filter((t) => {
    if (t.revoked_at !== null) return false;
    const lastSeen = Date.parse(t.last_seen_at);
    if (Number.isNaN(lastSeen) || lastSeen < cutoff) return false;
    if (audience.kind === 'item_moderated') {
      if (t.user_id !== audience.authorId || !t.transactional) return false;
    } else if (audience.kind === 'social') {
      if (t.user_id !== audience.recipientId || !t[SOCIAL_SETTING[audience.sort]]) return false;
    } else if (audience.kind === 'achievement') {
      if (t.user_id !== audience.userId || !t.achievements) return false;
    } else if (audience.kind === 'collection_series') {
      if (!t.editorial || !isCollectionAppVersion(audience.appVersions.get(t.user_id)))
        return false;
    } else if (audience.kind === 'streak_reminder') {
      if (t.user_id !== audience.userId || !t.streak) return false;
    } else if (!t.editorial) {
      return false;
    }
    // Un jeton est unique en base ; ceinture, pour ne jamais notifier deux fois.
    if (seen.has(t.token)) return false;
    seen.add(t.token);
    return true;
  });
}
