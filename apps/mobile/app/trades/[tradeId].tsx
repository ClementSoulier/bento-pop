import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  Avatar,
  Button,
  EmptyState,
  Screen,
  Skeleton,
  Text,
  TopBar,
  TradeSummary,
  popyTint,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { useTrade, useTradeGestures } from '@/components/collection/use-trades';
import { useRefreshOnFocus } from '@/components/collection/use-collection';
import { TradeDone } from '@/components/trades/TradeDone';
import { TradeFooter, useTradeSide } from '@/components/trades/TradeFooter';
import { useTradeRefusal } from '@/components/trades/TradeRefusalSheet';
import { tradeSide } from '@/components/trades/trade-items';
import { leaveTrades, useTradesGuard } from '@/components/trades/trade-nav';
import {
  deadlineLine,
  isToAnswer,
  otherHandle,
  tradeEndLine,
  tradeSummaryLabel,
  type Trade,
} from '@/lib/trades';
import { useToast } from '@/state/toast';

type Busy = 'accept' | 'refuse' | 'cancel' | null;

/**
 * Un échange, chantier 47 (x03) : ce que je donne, ce que je reçois, et
 * « Accepter l'échange » ou « Refuser ». Le mien qui attend s'annule ; fini,
 * il dit comment. Accepté ici, l'échange se fait, et « Échange fait » (x06)
 * prend l'écran.
 */
export default function TradeScreen() {
  const open = useTradesGuard();
  const { tradeId } = useLocalSearchParams<{ tradeId: string }>();
  const focused = useIsFocused();
  const query = useTrade(tradeId);
  const { answer, cancel } = useTradeGestures();
  const refusal = useTradeRefusal({ onReload: () => void query.refetch() });
  const [busy, setBusy] = useState<Busy>(null);
  const [done, setDone] = useState<Trade | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!focused) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [focused]);
  useRefreshOnFocus();

  if (done) return <TradeDone trade={done} onClose={leaveTrades} />;
  if (!open) return null;
  const trade = query.data ?? null;

  const act = async (kind: Exclude<Busy, null>) => {
    if (!trade || busy) return;
    setBusy(kind);
    const outcome =
      kind === 'cancel' ? await cancel(trade.id) : await answer(trade.id, kind === 'accept');
    setBusy(null);
    if (!outcome) return;
    if (outcome.kind === 'refused') return refusal.show(outcome.refusal, trade.mode);
    if (outcome.result === 'done') return setDone(outcome.trade);
    useToast
      .getState()
      .show(kind === 'cancel' ? 'Proposition annulée' : 'Échange refusé', { variant: 'neutral' });
    leaveTrades();
  };

  return (
    <Screen column="feed">
      <TopBar
        title={trade && trade.status !== 'open' ? 'Un échange' : 'Une proposition'}
        onBack={leaveTrades}
      />
      {trade ? (
        <TradeBody trade={trade} now={now} />
      ) : query.isLoading ? (
        <View style={{ flex: 1, paddingTop: 12 }}>
          <Skeleton kind="list" rows={3} />
        </View>
      ) : (
        <View style={{ flex: 1, paddingTop: 64 }}>
          <EmptyState
            mood="gene"
            message={
              query.isError
                ? 'On n’arrive pas à charger cet échange. Vérifie ta connexion et réessaie.'
                : 'Cet échange n’existe plus.'
            }
            action={query.isError ? 'Réessayer' : undefined}
            actionVariant="secondary"
            onAction={() => void query.refetch()}
          />
        </View>
      )}
      {trade && isToAnswer(trade) ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label={busy === 'accept' ? 'Un instant…' : 'Accepter l’échange'}
            loading={busy === 'accept'}
            disabled={busy !== null}
            onPress={() => void act('accept')}
          />
          <Button
            variant="secondary"
            block
            label="Refuser"
            loading={busy === 'refuse'}
            disabled={busy !== null}
            onPress={() => void act('refuse')}
          />
        </TradeFooter>
      ) : trade && trade.status === 'open' && trade.mode === 'remote' ? (
        <TradeFooter>
          <Button
            variant="secondary"
            block
            label="Annuler cette proposition"
            loading={busy === 'cancel'}
            disabled={busy !== null}
            onPress={() => void act('cancel')}
          />
        </TradeFooter>
      ) : trade?.status === 'done' && trade.get ? (
        <TradeFooter>
          <Button
            variant="secondary"
            block
            label="Voir dans l’album"
            onPress={() =>
              router.push({
                pathname: '/album/vignette/[vignetteId]',
                params: { vignetteId: trade.get?.vignette.id ?? '' },
              })
            }
          />
        </TradeFooter>
      ) : null}
      {refusal.sheet}
    </Screen>
  );
}

function TradeBody({ trade, now }: { trade: Trade; now: number }) {
  const width = useScreenWidth();
  const side = useTradeSide(width);
  const waiting = trade.status === 'open';
  const done = trade.status === 'done';
  const who = otherHandle(trade);
  const title = !waiting
    ? trade.other
      ? `Ton échange avec ${who}`
      : 'Un échange'
    : trade.mine
      ? `Tu proposes un échange à ${who}`
      : `${who} te propose un échange`;
  const mood = trade.other ? popyKeyFor(trade.other.pseudo, trade.other.avatar) : 'content';
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingTop: 12,
        paddingBottom: 32,
        paddingHorizontal: side,
        gap: 24,
      }}
    >
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${title}. ${waiting ? deadlineLine(trade, now) : tradeEndLine(trade)}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Avatar mood={mood} color={popyTint(mood)} size={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="title-3">{title}</Text>
          <Text variant="body" color="text-secondary">
            {waiting ? deadlineLine(trade, now) : tradeEndLine(trade)}
          </Text>
        </View>
      </View>
      {trade.give && trade.get ? (
        <TradeSummary
          give={tradeSide(trade.give)}
          get={tradeSide(trade.get)}
          room={width - 2 * side}
          giveLabel={done ? 'Donnée' : 'Tu donnes'}
          getLabel={done ? 'Reçue' : 'Tu reçois'}
          giveTag={waiting && trade.giveCopies > 1 ? `ton double ×${trade.giveCopies}` : undefined}
          getTag={waiting && trade.other ? `de ${who}` : undefined}
          done={done}
          accessibilityLabel={tradeSummaryLabel(trade, done)}
        />
      ) : null}
      {waiting && !trade.mine && trade.getCopies > 0 ? (
        <Text variant="body" color="text-secondary">
          {`Tu as déjà ${trade.get?.vignette.name ?? 'cette vignette'} : ce serait un double.`}
        </Text>
      ) : null}
    </ScrollView>
  );
}
