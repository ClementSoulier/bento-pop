/**
 * Ce que la page du web garde d'un parcours par code, chantier 51 (D3).
 *
 * Lire son mail fait quitter l'onglet, et un navigateur de téléphone recharge
 * souvent la page au retour : le pseudo, l'adresse et l'attente du code
 * repartaient de zéro, et redemander un code était refusé pendant une minute.
 * L'app, elle, garde son écran : `state/form-memory.ts` ne lui donne aucun
 * stockage, et tout ceci ne fait rien.
 *
 * Rien ne reste plus longtemps que nécessaire : le code vaut 10 minutes, le
 * formulaire un jour, et le parcours fini efface tout.
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */

/** Le parcours qui attend un code : les codes de l'un ne valent pas pour l'autre. */
export type CodePurpose = 'publish' | 'keep' | 'sign-in' | 'reconnect';

/** Un code envoyé, qu'on attend. */
export type CodeWait = { email: string; sentAt: number };

/** Le pseudo et l'adresse du premier bento, tels que saisis. */
export type PublishForm = { pseudo: string; email: string };

/** La durée d'un code, celle de la configuration de l'authentification (D7 du 28). */
export const CODE_LIFETIME_MS = 10 * 60 * 1000;
export const FORM_LIFETIME_MS = 24 * 60 * 60 * 1000;

/** Le stockage du navigateur, lu tout de suite : le premier rendu sait déjà où on en était. */
export type SyncStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

const FORM_KEY = 'bp_publish_form';
const waitKey = (purpose: CodePurpose) => `bp_code_wait:${purpose}`;
const PURPOSES: readonly CodePurpose[] = ['publish', 'keep', 'sign-in', 'reconnect'];

export type FormMemory = ReturnType<typeof createFormMemory>;

/**
 * `storage` absent, l'app : rien ne se lit ni ne se garde. Un stockage qui
 * refuse (navigation privée, cookies bloqués) vaut l'absence de stockage : le
 * parcours marche, il ne survit simplement pas au rechargement.
 */
export function createFormMemory(storage: SyncStorage | null, now: () => number = Date.now) {
  const read = (key: string): Record<string, unknown> | null => {
    try {
      const value: unknown = JSON.parse(storage?.getItem(key) ?? 'null');
      return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: object) => {
    try {
      storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Stockage refusé : rien ne survivra au rechargement, c'est tout.
    }
  };
  const remove = (key: string) => {
    try {
      storage?.removeItem(key);
    } catch {
      // Rien n'y avait été écrit.
    }
  };
  const fresh = (at: unknown, lifetime: number): at is number =>
    typeof at === 'number' && at <= now() && now() - at < lifetime;

  return {
    /** Le code qu'on attend encore, ou `null` : jamais demandé, ou expiré. */
    wait(purpose: CodePurpose): CodeWait | null {
      const value = read(waitKey(purpose));
      if (!value || typeof value.email !== 'string' || !fresh(value.sentAt, CODE_LIFETIME_MS)) {
        return null;
      }
      return { email: value.email, sentAt: value.sentAt };
    },
    saveWait(purpose: CodePurpose, wait: CodeWait): void {
      write(waitKey(purpose), wait);
    },
    clearWait(purpose: CodePurpose): void {
      remove(waitKey(purpose));
    },
    form(): PublishForm | null {
      const value = read(FORM_KEY);
      if (!value || !fresh(value.savedAt, FORM_LIFETIME_MS)) return null;
      if (typeof value.pseudo !== 'string' || typeof value.email !== 'string') return null;
      return { pseudo: value.pseudo, email: value.email };
    },
    saveForm(form: PublishForm): void {
      if (form.pseudo === '' && form.email === '') remove(FORM_KEY);
      else write(FORM_KEY, { ...form, savedAt: now() });
    },
    /** Le compte change ou s'en va : rien de l'ancien ne reste. */
    clearAll(): void {
      remove(FORM_KEY);
      PURPOSES.forEach((purpose) => remove(waitKey(purpose)));
    },
  };
}
