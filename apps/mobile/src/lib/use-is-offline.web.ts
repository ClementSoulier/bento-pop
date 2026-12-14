import { useSyncExternalStore } from 'react';

/**
 * Vrai quand le navigateur se sait hors connexion (chantier 51).
 *
 * `NetInfo`, dans Chrome, n'écoute que les changements de débit : couper le réseau
 * n'affichait aucun bandeau. Il redemande aussi la page d'accueil toutes les
 * minutes, et une seule réponse perdue passait pour une coupure.
 */
export function useIsOffline(): boolean {
  return useSyncExternalStore(
    (changed) => {
      window.addEventListener('online', changed);
      window.addEventListener('offline', changed);
      return () => {
        window.removeEventListener('online', changed);
        window.removeEventListener('offline', changed);
      };
    },
    () => !navigator.onLine,
    () => false,
  );
}
