import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Les liens d'accès au back-office : un compte créé, rétabli ou sans mot de
 * passe reçoit un lien à usage unique, sur lequel la personne choisit elle-même
 * son mot de passe (/invitation). Personne d'autre ne le connaît.
 *
 * Seule l'empreinte du jeton est gardée, dans `app_metadata` du compte : seul
 * le serveur l'écrit (clé de service), et elle part avec le compte. Le jeton
 * fait 256 bits et son échéance est la nôtre, au lieu des codes à 6 chiffres du
 * serveur d'Auth, dont la durée dépend de sa configuration.
 */
export const INVITATION_KEY = 'invitation';
export const INVITATION_TTL_HOURS = 72;

/**
 * `access` : sans ce lien, le compte ne peut pas servir (création, accès
 * rétabli). `password` : compte déjà actif qui a perdu son mot de passe ;
 * l'ancien marche tant que le lien n'est pas utilisé.
 */
export type InvitationKind = 'access' | 'password';

export type InvitationRecord = {
  hash: string;
  kind: InvitationKind;
  issued_at: string;
  expires_at: string;
};

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export function createInvitation(
  kind: InvitationKind,
  now: Date = new Date(),
): { token: string; record: InvitationRecord } {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    record: {
      hash: sha256(token),
      kind,
      issued_at: now.toISOString(),
      expires_at: new Date(now.getTime() + INVITATION_TTL_HOURS * 3_600_000).toISOString(),
    },
  };
}

/** Le lien en cours d'un compte, ou `null` : tout ce qui n'a pas la bonne forme est ignoré. */
export function readInvitation(
  appMetadata: Record<string, unknown> | null | undefined,
): InvitationRecord | null {
  const raw = appMetadata?.[INVITATION_KEY] as Partial<InvitationRecord> | null | undefined;
  if (!raw || typeof raw !== 'object') return null;
  const { hash, kind, issued_at, expires_at } = raw;
  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return null;
  if (kind !== 'access' && kind !== 'password') return null;
  if (typeof issued_at !== 'string' || Number.isNaN(Date.parse(issued_at))) return null;
  if (typeof expires_at !== 'string' || Number.isNaN(Date.parse(expires_at))) return null;
  return { hash, kind, issued_at, expires_at };
}

export function checkInvitation(
  record: InvitationRecord | null,
  token: string,
  now: Date = new Date(),
): 'ok' | 'invalid' | 'expired' {
  if (!record) return 'invalid';
  const given = Buffer.from(sha256(token), 'hex');
  const expected = Buffer.from(record.hash, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return 'invalid';
  return now.getTime() < Date.parse(record.expires_at) ? 'ok' : 'expired';
}

/**
 * Le chemin à envoyer. La clé est dans le fragment (`#`) : le navigateur ne
 * l'envoie à aucun serveur, elle ne finit donc dans aucun journal d'accès, et
 * l'aperçu d'un lien collé dans une messagerie ne peut pas l'utiliser.
 */
export function invitationPath(userId: string, token: string): string {
  return `/invitation#${userId}.${token}`;
}

const KEY = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/;

export function parseInvitationKey(raw: string): { userId: string; token: string } | null {
  const match = KEY.exec(raw);
  return match?.[1] && match[2] ? { userId: match[1], token: match[2] } : null;
}

/** Un mot de passe que personne ne connaît : compte créé ou révoqué. 64 caractères. */
export function unusablePassword(): string {
  return randomBytes(48).toString('base64url');
}
