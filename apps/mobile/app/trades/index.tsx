import { RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  EmptyState,
  Screen,
  Skeleton,
  Text,
  TopBar,
  VignetteGrid,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { useRefreshOnFocus } from '@/components/collection/use-collection';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { useMyDoubles } from '@/components/collection/use-trades';
import { TradeFooter, useTradeSide } from '@/components/trades/TradeFooter';
import { doubleItem } from '@/components/trades/trade-items';
import { leaveTrades, useTradesGuard } from '@/components/trades/trade-nav';

/**
 * « Mes doubles », chantier 47 (x01) : ce que je peux échanger, deux
 * vignettes par rangée, leur nombre en coin. « Proposer un échange » ouvre
 * le parcours à distance, « En vrai » le QR à montrer ; toucher une vignette
 * ouvre sa fiche, qui propose aussi l'échange.
 * « Mes échanges », en haut, dès qu'il y en a un.
 */
export default function MyDoublesScreen() {
  const open = useTradesGuard();
  const { colors } = useTheme();
  const width = useScreenWidth('feed');
  const side = useTradeSide(width);
  const { doubles, trades, isLoading, isError, refetch } = useMyDoubles();
  const pull = usePulledRefresh(refetch);
  useRefreshOnFocus();
  if (!open) return null;
  const some = doubles !== null && doubles.length > 0;

  return (
    <Screen column="feed">
      <TopBar
        title="Mes doubles"
        onBack={leaveTrades}
        actions={
          trades.length > 0
            ? [{ kind: 'pill', label: 'Mes échanges', onPress: () => router.push('/trades/list') }]
            : []
        }
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 8,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 24,
        }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        {some ? (
          <>
            <Text variant="body-l" color="text-secondary">
              Un échange se fait un contre un : avec un abonné mutuel, ou en vrai, face à face. Ta
              vignette reste à toi tant que l’échange n’est pas fait.
            </Text>
            <VignetteGrid
              items={doubles.map(doubleItem)}
              width={width - 2 * side}
              accessibilityHint="Ouvre sa fiche"
              onPress={(vignetteId) =>
                router.push({ pathname: '/album/vignette/[vignetteId]', params: { vignetteId } })
              }
            />
          </>
        ) : doubles ? (
          <View style={{ paddingTop: 56 }}>
            <EmptyState
              mood="content"
              title="Pas encore de double"
              message="Un double, c’est un deuxième exemplaire de la même vignette. Les capsules en donnent souvent."
            />
          </View>
        ) : isLoading ? (
          <Skeleton kind="list" rows={4} />
        ) : isError ? (
          <View style={{ paddingTop: 56 }}>
            <EmptyState
              mood="gene"
              message="On n’arrive pas à charger tes doubles. Vérifie ta connexion et réessaie."
              action="Réessayer"
              actionVariant="secondary"
              onAction={() => void refetch()}
            />
          </View>
        ) : null}
      </ScrollView>
      {some ? (
        <TradeFooter>
          {/* Côte à côte, comme x01 ; sinon l'un sous l'autre, le jaune au-dessus. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap-reverse', gap: 10 }}>
            <Button
              variant="secondary"
              label="En vrai"
              accessibilityHint="Montre un code à lire, face à face"
              onPress={() => router.push('/trades/live')}
              style={{ flexGrow: 1 }}
            />
            <Button
              variant="primary"
              label="Proposer un échange"
              onPress={() => router.push('/trades/propose')}
              style={{ flexGrow: 1 }}
            />
          </View>
        </TradeFooter>
      ) : null}
    </Screen>
  );
}
