import { useAppStatus } from '@/state/app-status';

/**
 * L'interrupteur du chantier 35 (D27) : éteint, ou sur une base d'avant la
 * migration, l'app retire ses deux entrées « J'ai un code de
 * récupération ».
 */
export function useGuestClaimsEnabled(): boolean {
  return useAppStatus((s) => s.config?.guestClaimsEnabled ?? false);
}
