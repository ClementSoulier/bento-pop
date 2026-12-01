import { useWindowDimensions } from 'react-native';
import { offlineBannerHeight } from '@/lib/offline-banner';
import { useIsOffline } from '@/lib/use-is-offline';

/**
 * Place à réserver en haut d'un écran pour le bandeau « Pas de connexion ».
 *
 * Nulle tant que l'appareil est en ligne : rien ne bouge. Le `Screen` du design
 * la pose pour tous les écrans (chantier 33, D9) ; les feuilles en route, la
 * recherche d'une case, les commentaires, « Signaler » et « Tes pourquoi », la
 * comptent dans leur marge haute. `YellowBg`, qui la posait avant, est parti
 * avec son dernier écran, Notifs (chantier 34, D11).
 */
export function useOfflineInset(): number {
  const offline = useIsOffline();
  const { fontScale } = useWindowDimensions();
  return offline ? offlineBannerHeight(fontScale) : 0;
}
