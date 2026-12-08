import { useEffect } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { EmptyState, Screen, Skeleton, Text, TopBar, useTheme } from '@/design';
import { useCollectionEnabled, useMyAlbum } from '@/components/collection/use-collection';
import { TAB_HREFS } from '@/lib/tab-routes';

/**
 * L'onglet Collection, chantier 43 (A1) : à la place de Notifs, la collection
 * allumée. Provisoire jusqu'au lot 5, qui pose l'album du design (v01 à v12) :
 * il montre ce que lit la bibliothèque, le compte, les boîtes et leur
 * progression, de la base ou de la copie gardée hors connexion (D21).
 *
 * La collection coupée pendant qu'il est à l'écran, La table le remplace : son
 * onglet a quitté la barre.
 */
export default function CollectionTab() {
  const { colors, size } = useTheme();
  const enabled = useCollectionEnabled();
  const focused = useIsFocused();
  const { album, offline, isLoading, isError, isFetching, refetch } = useMyAlbum();

  useEffect(() => {
    if (focused && !enabled) router.navigate(TAB_HREFS.table);
  }, [focused, enabled]);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        <TopBar
          variant="large"
          title="Collection"
          subtitle={album ? album.countLabel : undefined}
        />
        {album ? (
          <View style={{ paddingHorizontal: size['screen-margin'], gap: 12 }}>
            {offline ? (
              <Text variant="footnote" color="text-secondary">
                Hors connexion : ta collection telle qu’elle était à ta dernière visite.
              </Text>
            ) : null}
            {album.boxes.map((box) => (
              <View
                key={box.series.id}
                accessible
                accessibilityLabel={box.accessibilityLabel}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 }}
              >
                <Text variant="body-strong" style={{ flex: 1 }}>
                  {box.series.name}
                </Text>
                <Text variant="subhead" color="text-secondary">
                  {box.progressLabel}
                </Text>
              </View>
            ))}
          </View>
        ) : isLoading ? (
          <View style={{ paddingTop: 6 }}>
            <Skeleton kind="list" rows={4} />
          </View>
        ) : isError ? (
          <View style={{ paddingTop: 64 }}>
            <EmptyState
              mood="gene"
              message="On n’arrive pas à charger ta collection. Vérifie ta connexion et réessaie."
              action="Réessayer"
              actionVariant="secondary"
              onAction={() => void refetch()}
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
