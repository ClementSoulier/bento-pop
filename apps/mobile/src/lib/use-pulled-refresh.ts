import { useCallback, useState } from 'react';

/**
 * Le rafraîchissement tiré à la main : l'indicateur ne tourne que pour le geste
 * de la personne. Piloté par `isFetching` ou `isRefetching`, il reste bloqué en
 * haut de la liste sur iOS dès qu'une relecture part d'elle-même pendant que
 * l'onglet est caché : l'album à la recette du lot 5 du 43, puis La table et
 * Notifs à la recette du 14 décembre 2026.
 */
export function usePulledRefresh(refetch: () => Promise<unknown>): {
  refreshing: boolean;
  onRefresh: () => void;
} {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
}
