import { createFormMemory, type SyncStorage } from '@/lib/form-memory';
import { ON_WEB } from '@/lib/on-web';

/** Le stockage du navigateur ; sa seule lecture peut être refusée. */
function browserStorage(): SyncStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** La mémoire des parcours par code, cf. `lib/form-memory.ts`. Vide dans l'app. */
export const formMemory = createFormMemory(ON_WEB ? browserStorage() : null);
