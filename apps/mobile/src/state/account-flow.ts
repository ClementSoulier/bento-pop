import { confirmSignInCode, requestSignInCode } from '@/lib/account-actions';
import { deleteOwnAccount } from '@/lib/bento-actions';
import { forgetReadyReminders, refreshPush } from '@/lib/push-runtime';
import { createSignInClient, supabase } from '@/supabase/client';
import { useBlocked } from './blocked';
import { screenCaptchaToken } from './captcha';
import { useOwnWhys } from './own-whys';
import { useQuizPending } from './quiz-pending';
import { useSession } from './session';
import { useSocial } from './social';

/**
 * Les gestes du chantier 28 qui touchent plus que la session : les rappels de
 * bento prêt (chantier 8) et l'appareil des notifications (chantier 17).
 *
 * À part de `session.ts` : `push-runtime` lit déjà la session, et la session
 * qui l'importerait ferait une boucle.
 */

/**
 * « J'ai déjà un compte » et « Reconnecte-toi », première étape : un code à
 * l'adresse, avec un jeton neuf du captcha, la feuille permise. Rend
 * l'adresse rangée, ou lève l'échec, `CaptchaError` compris.
 */
export async function sendSignInCode(email: string): Promise<string> {
  const captchaToken = await screenCaptchaToken();
  return requestSignInCode(supabase, email, captchaToken);
}

/**
 * « J'ai déjà un compte » et « Reconnecte-toi », dernière étape : le code
 * vérifié sur un client à part, puis la bascule sur le compte retrouvé.
 * `dropCurrent` efface le compte de ce téléphone (D2, D9).
 */
export async function signInWithCode(
  email: string,
  code: string,
  { dropCurrent }: { dropCurrent: boolean },
): Promise<void> {
  const session = await confirmSignInCode(createSignInClient(), email, code);
  await useSession.getState().switchTo(session, { dropCurrent });
  // Les rappels du compte quitté partent avec lui. L'appareil passe au compte
  // retrouvé : `register_push_token` donne son jeton au dernier qui
  // l'enregistre.
  await forgetReadyReminders().catch((e) => console.warn('[compte] rappels', e));
  void refreshPush(true);
  // Chantier 22 (D9) : les cœurs lus étaient ceux de l'autre compte, et la
  // liste des comptes bloqués suit le compte retrouvé. Chantier 12 : ses
  // pourquoi aussi. Chantier 58 : une réponse de quiz en attente était à lui.
  useSocial.getState().reset();
  useOwnWhys.getState().reset();
  useQuizPending.getState().drop();
  void useBlocked.getState().syncWithServer();
}

/** « Se déconnecter », pour un compte gardé (D10). */
export async function signOutAccount(): Promise<void> {
  await forgetReadyReminders().catch((e) => console.warn('[compte] rappels', e));
  // Chantier 22 (D9) : sa liste reste en base, et revient à la reconnexion.
  await useBlocked.getState().clear();
  useSocial.getState().reset();
  useOwnWhys.getState().reset();
  useQuizPending.getState().drop();
  await useSession.getState().resetAndReinit();
  // Chantier 40 (D16) : le jeton passe aussitôt au compte neuf, et l'ancien
  // ne sonne plus sur ce téléphone, sans attendre le retour au premier plan.
  void refreshPush(true);
}

/** « Supprimer mon compte » (D8), puis l'app repart de zéro. */
export async function deleteAccountAndRestart(): Promise<void> {
  await deleteOwnAccount();
  // Chantier 8 : ses rappels de bento prêt partent avec lui.
  await forgetReadyReminders();
  await useBlocked.getState().clear();
  useSocial.getState().reset();
  useOwnWhys.getState().reset();
  useQuizPending.getState().drop();
  await useSession.getState().resetAndReinit();
  // Le jeton est parti avec le compte : le compte neuf le reprend (D16 du 40).
  void refreshPush(true);
}
