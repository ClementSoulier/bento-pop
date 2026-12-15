import { useMemo } from 'react';
import { RefreshControl, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  BoxShelf,
  CollectionSummary,
  EmptyState,
  Screen,
  SectionHeader,
  Skeleton,
  TopBar,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { shelfBoxes } from '@/components/collection/album-view';
import { useAccountAlbum } from '@/components/collection/use-collection';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import { TAB_HREFS } from '@/lib/tab-routes';

/** « La collection de @lea.cine », le titre de v10. */
const accountCollectionTitle = (pseudo: string | undefined) =>
  pseudo ? `La collection de @${pseudo}` : 'Sa collection';

/**
 * La collection d'un autre compte, chantier 43 (lot 5, v10) : publique,
 * comme ses succès. Son compte, ses boîtes ; chacune s'ouvre, en lecture.
 * Poussée depuis « Sa collection » sur son profil (r05-25).
 */
export default function AccountCollectionScreen() {
  const { userId, pseudo } = useLocalSearchParams<{ userId: string; pseudo?: string }>();
  const { colors, size } = useTheme();
  const width = useScreenWidth('feed');
  const { album, isLoading, isError, refetch } = useAccountAlbum(userId ?? null);
  const boxes = useMemo(() => (album ? shelfBoxes(album) : []), [album]);
  const pull = usePulledRefresh(refetch);
  const side = Math.max(tableSideInset(width), size['screen-margin']);

  const open = (seriesId: string) =>
    router.push({ pathname: '/album/[seriesId]', params: { seriesId, owner: userId } });

  return (
    <Screen column="feed">
      <TopBar
        title={accountCollectionTitle(pseudo)}
        border
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.table))}
      />
      <ScrollView
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 32, paddingHorizontal: side }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {album && album.boxes.length > 0 ? (
          <View style={{ gap: 24 }}>
            <CollectionSummary
              owned={album.owned}
              total={album.total}
              complete={album.completeBoxes}
            />
            <View style={{ gap: 14 }}>
              <SectionHeader title="Ses boîtes" />
              <BoxShelf boxes={boxes} width={width - 2 * side} onOpen={open} />
            </View>
          </View>
        ) : isLoading ? (
          <Skeleton kind="list" rows={4} />
        ) : (
          <View style={{ paddingTop: 44 }}>
            <EmptyState
              mood="gene"
              message={
                isError
                  ? 'On n’arrive pas à charger cette collection. Vérifie ta connexion et réessaie.'
                  : 'Cette collection est vide pour l’instant.'
              }
              action={isError ? 'Réessayer' : undefined}
              actionVariant="secondary"
              onAction={() => void refetch()}
            />
          </View>
        )}
      </ScrollView>
      <RouteTabBar />
    </Screen>
  );
}
