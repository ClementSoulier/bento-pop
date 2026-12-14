import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import * as Application from 'expo-application';
import { useIsFocused } from 'expo-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  COLLECTION_QUERY_ROOT,
  accountAlbumKey,
  fetchAccountAlbumRaw,
  myAlbumKey,
} from '@/lib/collection-actions';
import {
  buildAlbum,
  holdingsFromAccount,
  holdingsFromMine,
  isCollectionNativeVersion,
  isCollectionOn,
  parseAccountCollection,
  parseAppCatalogue,
  type Album,
} from '@/lib/collection';
import type { VignetteLookup } from '@/lib/notifications';
import { onTradePushReceived } from '@/lib/push-runtime';
import { useAppStatus } from '@/state/app-status';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';
import { readMyAlbum } from './code-claims';

/**
 * Les crochets de la collection, chantier 43 (§8 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`) : quand elle s'allume, et son album.
 */

/**
 * L'option de développement du banc (D12) : une build de développement en
 * 2.0.0 montre la collection, l'interrupteur décidant toujours. Lue sous sa
 * forme statique, que Metro incruste ; jamais dans une build du store.
 */
const COLLECTION_DEV = __DEV__ && process.env.EXPO_PUBLIC_COLLECTION_DEV === '1';

/**
 * La collection est allumée (D12, D13) : son interrupteur, à sa dernière
 * valeur connue hors connexion, éteint sans valeur ; et une version native
 * 2.5.0 ou plus, que la mise à jour à distance ne change pas.
 */
export function useCollectionEnabled(): boolean {
  const switchOn = useAppStatus((s) => s.config?.collectionEnabled ?? false);
  return isCollectionOn({
    switchOn,
    nativeVersion: Application.nativeApplicationVersion,
    devOverride: COLLECTION_DEV,
  });
}

/**
 * La version native ne sait pas montrer la collection, interrupteur allumé ou
 * non (chantier 49, D3) : un lien de vignette y invite à mettre à jour, sans
 * dire que les codes ne marchent pas.
 */
export function collectionNeedsUpdate(): boolean {
  return !COLLECTION_DEV && !isCollectionNativeVersion(Application.nativeApplicationVersion);
}

/** La même chose hors d'un composant : après un geste, pour le toast d'une capsule. */
export function collectionEnabledNow(): boolean {
  return isCollectionOn({
    switchOn: useAppStatus.getState().config?.collectionEnabled ?? false,
    nativeVersion: Application.nativeApplicationVersion,
    devOverride: COLLECTION_DEV,
  });
}

/**
 * Les capsules sont ouvertes (chantier 44, D15) : la collection allumée et
 * leur interrupteur. Éteint, l'album ne parle pas des capsules ; celles
 * reçues attendent.
 */
export function useCapsulesOpen(): boolean {
  const collection = useCollectionEnabled();
  const capsules = useAppStatus((s) => s.config?.capsulesEnabled ?? false);
  return collection && capsules;
}

/** La même chose hors d'un composant. */
export function capsulesOpenNow(): boolean {
  return collectionEnabledNow() && (useAppStatus.getState().config?.capsulesEnabled ?? false);
}

/**
 * Les codes sont ouverts (chantier 45, D17) : la collection allumée et leur
 * interrupteur. Éteints, « J'ai un code » disparaît de l'album et des cases.
 */
export function useCodesOpen(): boolean {
  const collection = useCollectionEnabled();
  const codes = useAppStatus((s) => s.config?.codesEnabled ?? false);
  return collection && codes;
}

/**
 * L'échange est ouvert (chantier 47, T4) : la collection allumée et son
 * interrupteur. Éteint, ses entrées disparaissent, et un lien d'échange dit
 * qu'il fait une pause.
 */
export function useTradesOpen(): boolean {
  const collection = useCollectionEnabled();
  const trades = useAppStatus((s) => s.config?.tradesEnabled ?? false);
  return collection && trades;
}

/**
 * Un seul écouteur pour toute l'app : l'album se relit au retour au premier
 * plan, et au push d'un échange reçu app ouverte.
 */
let listening: QueryClient | null = null;

function refreshOnForeground(client: QueryClient): void {
  if (listening === client) return;
  listening = client;
  const refresh = () => void client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] });
  AppState.addEventListener('change', (next) => {
    if (next === 'active') refresh();
  });
  onTradePushReceived(refresh);
}

/**
 * À chaque retour sur l'écran, les albums périmés (lus il y a plus de 30 s)
 * se relisent. Les onglets restent montés : sans cela, une vignette donnée
 * par l'équipe n'y paraissait qu'au retour au premier plan ou au geste tiré
 * (recette du lot 6).
 */
export function useRefreshOnFocus(): void {
  const client = useQueryClient();
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) {
      void client.refetchQueries({
        queryKey: [COLLECTION_QUERY_ROOT],
        type: 'active',
        stale: true,
      });
    }
  }, [focused, client]);
}

/**
 * Son album (§8.1) : de la base, ou sa copie gardée hors connexion (D21).
 * `album` vaut `null` tant que rien n'est lu, collection éteinte ou sans
 * compte ; `offline` dit que c'est la copie. Chaque lecture remet d'abord
 * les codes mis de côté d'un compte gardé (chantier 45, D15).
 */
export function useMyAlbum() {
  const enabled = useCollectionEnabled();
  const userId = useSession((s) => s.user?.id ?? null);
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  const query = useQuery({
    queryKey: myAlbumKey(userId ?? ''),
    queryFn: () => readMyAlbum(userId ?? ''),
    enabled: enabled && userId !== null,
    staleTime: 30_000,
  });
  const { data } = query;
  const album = useMemo<Album | null>(
    () => (data ? buildAlbum(data.catalogue, holdingsFromMine(data.mine)) : null),
    [data],
  );
  return {
    album,
    offline: data?.offline ?? false,
    savedAt: data?.savedAt ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}

/**
 * La collection d'un autre compte (v10, r05-25), ou la sienne lue comme
 * celle d'un autre : jamais « Nouvelle ». `null` tant que rien n'est lu,
 * collection éteinte ou sans compte.
 */
export function useAccountAlbum(userId: string | null) {
  const enabled = useCollectionEnabled();
  const query = useQuery({
    queryKey: accountAlbumKey(userId ?? ''),
    queryFn: () => fetchAccountAlbumRaw(supabase, userId ?? ''),
    enabled: enabled && userId !== null,
    staleTime: 30_000,
  });
  const { data } = query;
  const album = useMemo<Album | null>(
    () =>
      data
        ? buildAlbum(
            parseAppCatalogue(data.catalogue),
            holdingsFromAccount(parseAccountCollection(data.held)),
          )
        : null,
    [data],
  );
  return {
    album,
    isLoading: query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}

/**
 * Le nom d'une vignette par son identifiant, pour « Quoi de neuf ? » (D18) :
 * par le catalogue de son album, `null` tant qu'il n'est pas lu.
 */
export function useVignetteLookup(): VignetteLookup {
  const { album } = useMyAlbum();
  return useMemo(() => {
    const names = new Map<string, string>();
    for (const box of album?.boxes ?? []) {
      for (const c of box.cases) names.set(c.vignette.id, c.vignette.name);
    }
    return (id: string) => {
      const name = names.get(id);
      return name ? { name } : null;
    };
  }, [album]);
}

/**
 * Le rafraîchissement tiré à la main (v01, v10) : l'indicateur ne tourne que
 * pour le geste de la personne. Piloté par `isFetching`, il restait bloqué en
 * haut de l'onglet sur iOS : la boîte qui marque ses vignettes vues recharge
 * la collection pendant que l'onglet est caché (relevé à la recette du lot 5).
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
