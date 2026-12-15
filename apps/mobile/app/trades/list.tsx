import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { EmptyState, Screen, Skeleton, Text, TopBar, TradeRow, useTheme } from '@/design';
import { SectionList } from '@/design/structure/scroll';
import { useRefreshOnFocus } from '@/components/collection/use-collection';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { useMyTrades } from '@/components/collection/use-trades';
import { tradeSide } from '@/components/trades/trade-items';
import { leaveTrades, openTrade, useTradesGuard } from '@/components/trades/trade-nav';
import { otherHandle, tradeDetail, tradeRowLabel, tradeSections, tradeState } from '@/lib/trades';

/**
 * « Mes échanges », chantier 47 (x04) : à toi de répondre, en attente de
 * réponse, terminés. Une section vide ne se montre pas.
 */
export default function MyTradesScreen() {
  const open = useTradesGuard();
  const { colors } = useTheme();
  const { trades, loaded, isLoading, isError, refetch } = useMyTrades();
  const focused = useIsFocused();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (focused) setNow(Date.now());
  }, [focused, trades]);
  const sections = useMemo(() => tradeSections(trades), [trades]);
  const pull = usePulledRefresh(refetch);
  useRefreshOnFocus();
  if (!open) return null;

  return (
    <Screen>
      <TopBar title="Mes échanges" onBack={leaveTrades} />
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
        renderSectionHeader={({ section }) => (
          <View style={{ paddingTop: 20, paddingBottom: 4, paddingHorizontal: 16 }}>
            <Text variant="title-3" accessibilityRole="header">
              {section.title}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <TradeRow
            give={item.give ? tradeSide(item.give) : null}
            get={item.get ? tradeSide(item.get) : null}
            title={otherHandle(item)}
            detail={tradeDetail(item, now)}
            state={tradeState(item)}
            accessibilityLabel={tradeRowLabel(item, now)}
            onPress={() => openTrade(item.id)}
          />
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ paddingTop: 12 }}>
              <Skeleton kind="list" rows={4} />
            </View>
          ) : isError ? (
            <View style={{ paddingTop: 64 }}>
              <EmptyState
                mood="gene"
                message="On n’arrive pas à charger tes échanges. Vérifie ta connexion et réessaie."
                action="Réessayer"
                actionVariant="secondary"
                onAction={() => void refetch()}
              />
            </View>
          ) : loaded ? (
            <View style={{ paddingTop: 64 }}>
              <EmptyState
                mood="content"
                title="Aucun échange pour le moment"
                message="Propose un de tes doubles à un abonné mutuel : sa réponse arrivera ici."
                action="Voir mes doubles"
                actionVariant="secondary"
                onAction={() => router.dismissTo('/trades')}
              />
            </View>
          ) : null
        }
      />
    </Screen>
  );
}
