import { useSession } from './session';

/**
 * Le compte que demande un geste, et que la base refuse sans lui (chantier 51, D5).
 *
 * L'app en crée un à l'ouverture ; un navigateur attend le premier geste qui en a
 * besoin : aimer, signaler, lire des commentaires ou une liste d'abonnés. Quand il y
 * en a un, rien ne se passe.
 */
export class NoAccountError extends Error {
  /** Comme un refus de la base : `queryClient` ne réessaie pas de lui-même. */
  readonly status = 401;

  /** `null` quand il n'y a rien à dire : la feuille du captcha a été fermée. */
  constructor(readonly reason: unknown) {
    super('account_needed');
  }
}

export async function needAccount(): Promise<void> {
  const account = await useSession.getState().ensureAccount();
  if (account.userId === null) throw new NoAccountError(account.error);
}
