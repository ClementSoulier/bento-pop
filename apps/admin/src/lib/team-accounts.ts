import type { AdminRole } from '@/lib/access';
import type { InvitationRecord } from '@/lib/invitation';

/**
 * Les comptes du back-office, tels que la page /comptes les montre. Sans
 * dépendance à Next ni à Supabase, pour être testé seul.
 */
export type TeamAccount = {
  id: string;
  email: string;
  role: AdminRole;
  createdAt: string;
  lastSignInAt: string | null;
  /** Une appli d'authentification est enregistrée. `null` : le compte n'a pas pu être relu. */
  hasMfa: boolean | null;
  invitation: Omit<InvitationRecord, 'hash'> | null;
  /** La dernière ligne de ce compte au journal (depuis le 01/12/2026). */
  lastAction: { at: string; action: string } | null;
};

/** Un compte connu du serveur d'Auth, sans droit sur le back-office. */
export type ClosedAccount = {
  id: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  /** La révocation au journal ; `null` si le compte n'a jamais eu d'accès. */
  revoked: { at: string; by: string } | null;
};

export type AccountStatus =
  | { kind: 'active' }
  /** Le lien d'accès n'a pas encore servi. */
  | { kind: 'invited'; expiresAt: string }
  | { kind: 'invitation_expired'; expiresAt: string }
  /** Compte sans double authentification : il n'est jamais entré dans le back-office. */
  | { kind: 'unfinished' }
  | { kind: 'unknown' };

export function accountStatus(
  account: Pick<TeamAccount, 'hasMfa' | 'invitation' | 'lastSignInAt'>,
  now: Date = new Date(),
): AccountStatus {
  const { invitation, lastSignInAt } = account;
  // Une connexion plus récente que le lien prouve que le compte sert : la
  // personne avait déjà un mot de passe (compte créé à la main dans le Studio).
  const waiting =
    invitation?.kind === 'access' &&
    !(lastSignInAt && Date.parse(lastSignInAt) > Date.parse(invitation.issued_at));
  if (invitation && waiting) {
    return now.getTime() < Date.parse(invitation.expires_at)
      ? { kind: 'invited', expiresAt: invitation.expires_at }
      : { kind: 'invitation_expired', expiresAt: invitation.expires_at };
  }
  if (account.hasMfa === null) return { kind: 'unknown' };
  return account.hasMfa ? { kind: 'active' } : { kind: 'unfinished' };
}

/**
 * Seul le rôle `admin` crée, révoque et rétablit des comptes. Un `editor` a
 * tout le reste du back-office.
 */
export function canManageAccounts(session: { role: AdminRole }): boolean {
  return session.role === 'admin';
}

/**
 * Pourquoi ce compte ne peut pas être révoqué, ou `null`. Interdire de se
 * révoquer soi-même garantit aussi qu'il reste toujours un administrateur.
 */
export function revokeProblem(actor: { userId: string }, targetId: string): string | null {
  return actor.userId === targetId ? 'Tu ne peux pas révoquer ton propre compte.' : null;
}

/** Le message à envoyer avec le lien : sans lui, personne ne sait quoi préparer. */
export function invitationMessage(input: {
  url: string;
  email: string;
  expiresAt: string;
  kind: InvitationRecord['kind'];
}): string {
  const intro =
    input.kind === 'access'
      ? 'Voici ton accès au back-office Bento Pop. Ouvre ce lien pour choisir ton mot de passe :'
      : 'Voici le lien pour choisir un nouveau mot de passe sur le back-office Bento Pop :';
  return [
    intro,
    input.url,
    '',
    `Ton adresse de connexion : ${input.email}`,
    `Le lien ne sert qu’une fois, jusqu’au ${parisDateTime(input.expiresAt)}.`,
    ...(input.kind === 'access'
      ? [
          'Garde ton téléphone à portée de main : le back-office demande aussi une appli d’authentification (Google Authenticator, 1Password, Authy…).',
        ]
      : []),
  ].join('\n');
}

const PARIS = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** « 13 décembre 2026 à 18:05 », à l'heure de Paris. */
export function parisDateTime(iso: string): string {
  return PARIS.format(new Date(iso));
}

const RELATIVE = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });

/** « il y a 3 heures », « hier », « il y a 4 mois ». */
export function since(iso: string, now: Date): string {
  const minutes = Math.round((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return RELATIVE.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return RELATIVE.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 31) return RELATIVE.format(-days, 'day');
  const months = Math.round(days / 30.44);
  return months < 12
    ? RELATIVE.format(-months, 'month')
    : RELATIVE.format(-Math.round(days / 365.25), 'year');
}
