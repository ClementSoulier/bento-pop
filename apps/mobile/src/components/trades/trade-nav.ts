import { useEffect } from 'react';
import { router, useIsFocused } from 'expo-router';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useTradesOpen } from '@/components/collection/use-collection';

/** Revenir d'où l'on vient, ou à la collection : un écran ouvert à froid par une notification. */
export function leaveTrades(): void {
  if (router.canGoBack()) router.back();
  else router.replace(TAB_HREFS.collection);
}

/**
 * L'échange coupé pendant que son écran est devant (T4) : il se referme,
 * comme « J'ai un code » quand les codes s'éteignent. Faux tant qu'il l'est.
 */
export function useTradesGuard(): boolean {
  const open = useTradesOpen();
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && !open) leaveTrades();
  }, [focused, open]);
  return open;
}

export const openTrade = (tradeId: string) =>
  router.push({ pathname: '/trades/[tradeId]', params: { tradeId } });
