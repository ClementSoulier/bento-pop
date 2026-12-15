import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import {
  BoxShelf,
  Button,
  CollectionSummary,
  EmptyState,
  Screen,
  SectionHeader,
  Skeleton,
  Text,
  TopBar,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { shelfBoxes } from '@/components/collection/album-view';
import { CapsuleSection } from '@/components/collection/CapsuleSection';
import { EventCard } from '@/components/collection/EventCard';
import { useRefetchCapsules } from '@/components/collection/use-capsules';
import { openCodeScreen } from '@/components/collection/use-codes';
import { useMyTrades } from '@/components/collection/use-trades';
import {
  useCodesOpen,
  useCollectionEnabled,
  useMyAlbum,
  useRefreshOnFocus,
  useTradesOpen,
} from '@/components/collection/use-collection';
import { tableSideInset } from '@/components/feed';
import { TradesCard } from '@/components/trades/TradesCard';
import { keptEmail } from '@/lib/account';
import { HAVE_A_CODE } from '@/lib/codes';
import { liveEvent } from '@/lib/events';
import { webOr } from '@/lib/on-web';
import { TAB_HREFS } from '@/lib/tab-routes';
import { tradesEntry } from '@/lib/trades';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { useSession } from '@/state/session';

/**
 * L'onglet Collection, chantier 43 (A1, lot 5) : à la place de Notifs, la
 * collection allumée.
 *
 * - v01 : « 23 vignettes sur 42 », les boîtes complètes, la barre, puis
 *   l'étagère « Tes boîtes », deux par rangée ; chaque boîte ouvre sa série.
 * - v02 : sans vignette, le compte à zéro et « Ce qui t'attend », les boîtes
 *   en silhouette. Les façons de gagner les premières viennent avec elles,
 *   capsules (44) et codes (45).
 * - v03 : un compte pas encore gardé ne collectionne pas (D6) : « Garde ton
 *   compte pour collectionner », puis « Ce qui t'attend ».
 * - v12 : le squelette, l'erreur, et hors connexion l'album gardé (D21),
 *   sous la barre « Pas de connexion » de toute l'app.
 *
 * Chantier 44 : la carte de la capsule sous le compte (k01, k02, k09, v02).
 * Chantier 45 (v01) : « J'ai un code », une pilule à droite du titre, les
 * codes ouverts ; un compte pas encore gardé l'a aussi, son code se met de
 * côté (D14). Chantier 46 (e01) : un salon en cours a sa carte, et sa boîte
 * passe en tête de l'étagère. Chantier 47 : « Échanger tes doubles », l'échange
 * ouvert, dès un double ou un échange. La collection coupée pendant qu'il est à l'écran, La table le
 * remplace : son onglet a quitté la barre.
 */
export default function CollectionTab() {
  const { colors, size } = useTheme();
  const width = useScreenWidth('feed');
  const enabled = useCollectionEnabled();
  const codesOpen = useCodesOpen();
  const focused = useIsFocused();
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const { album, isLoading, isError, refetch } = useMyAlbum();
  // L'heure, relue à chaque retour sur l'onglet : un salon commence et finit
  // sans que l'album change (chantier 46).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (focused) setNow(Date.now());
  }, [focused]);
  const boxes = useMemo(() => (album ? shelfBoxes(album, now) : []), [album, now]);
  const events = useMemo(
    () => (album?.boxes ?? []).filter((b) => !b.complete && liveEvent(b, now) !== null),
    [album, now],
  );
  const tradesOpen = useTradesOpen();
  const { trades, refetch: refetchTrades } = useMyTrades();
  const exchange = tradesOpen && kept ? tradesEntry(album, trades) : null;
  const refetchCapsules = useRefetchCapsules();
  const pull = usePulledRefresh(
    useCallback(
      () => Promise.all([refetch(), refetchCapsules(), tradesOpen ? refetchTrades() : undefined]),
      [refetch, refetchCapsules, refetchTrades, tradesOpen],
    ),
  );
  useRefreshOnFocus();
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const inner = width - 2 * side;

  useEffect(() => {
    if (focused && !enabled) router.navigate(TAB_HREFS.table);
  }, [focused, enabled]);

  const open = (seriesId: string) =>
    router.push({ pathname: '/album/[seriesId]', params: { seriesId } });

  return (
    <Screen column="feed">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        <TopBar
          variant="large"
          title="Collection"
          actions={codesOpen ? [{ kind: 'pill', label: HAVE_A_CODE, onPress: openCodeScreen }] : []}
        />
        {album && album.boxes.length > 0 ? (
          <View style={{ paddingHorizontal: side, gap: 24 }}>
            {kept ? (
              <>
                <CollectionSummary
                  owned={album.owned}
                  total={album.total}
                  complete={album.completeBoxes}
                />
                <CapsuleSection album={album} />
                {exchange ? <TradesCard {...exchange} /> : null}
              </>
            ) : (
              <KeepAccountCard />
            )}
            {events.map(({ series }) =>
              series.event ? (
                <EventCard
                  key={series.id}
                  series={series}
                  event={series.event}
                  onPress={() => open(series.id)}
                />
              ) : null,
            )}
            <View style={{ gap: 14 }}>
              <SectionHeader title={kept && album.owned > 0 ? 'Tes boîtes' : 'Ce qui t’attend'} />
              <BoxShelf boxes={boxes} width={inner} onOpen={open} />
            </View>
          </View>
        ) : album ? (
          <View style={{ paddingTop: 64 }}>
            <EmptyState
              mood="content"
              message="Les premières boîtes arrivent bientôt. Reviens jeter un œil !"
            />
          </View>
        ) : isLoading ? (
          <View style={{ paddingTop: 6, paddingHorizontal: side }}>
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

/**
 * v03 : un compte anonyme ne collectionne pas (D6), ses vignettes se
 * perdraient avec son téléphone. Le texte du design parle des capsules, des
 * codes et des échanges, qui ne sont pas encore là : il parle des vignettes.
 */
function KeepAccountCard() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        gap: 14,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
      }}
    >
      <View style={{ gap: 6 }}>
        <Text variant="title-3" accessibilityRole="header">
          Garde ton compte pour collectionner
        </Text>
        <Text variant="body" color="text-secondary">
          Les vignettes sont réservées aux comptes gardés. Ta collection reste à toi, même si tu
          changes {webOr('d’appareil', 'de téléphone')}.
        </Text>
      </View>
      <Button
        variant="primary"
        block
        label="Garder mon compte"
        onPress={() => router.push('/account/keep')}
      />
    </View>
  );
}
