import { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  QrTile,
  Screen,
  Text,
  TopBar,
  Vignette,
  useAnnouncement,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import {
  useLiveTrade,
  useMyDoubles,
  useSecondsLeft,
  useTradeGestures,
} from '@/components/collection/use-trades';
import { LiveConfirm } from '@/components/trades/LiveConfirm';
import { TradeDone } from '@/components/trades/TradeDone';
import { TradeFooter, useTradeSide } from '@/components/trades/TradeFooter';
import { useTradeRefusal } from '@/components/trades/TradeRefusalSheet';
import { GiveStep, inPlay } from '@/components/trades/steps';
import { tradeSide } from '@/components/trades/trade-items';
import { leaveTrades, useTradesGuard } from '@/components/trades/trade-nav';
import { selectionFeedback } from '@/lib/haptics';
import { liveCaption, liveUrl, type Trade } from '@/lib/trades';

/** La vie d'un code, en secondes : la barre part pleine. */
const LIFE = 120;

/**
 * L'échange en vrai, chantier 47 (x05), chez celui qui propose : il choisit un
 * double, montre son QR deux minutes, puis confirme ce que l'autre a choisi.
 * L'échange se relit tout seul ; quitter l'écran l'annule.
 *
 * Choisir le double n'est pas dessiné : c'est la première étape de « Proposer
 * un échange » (x02-1), sous la barre de celui-ci.
 */
export default function LiveTradeScreen() {
  const open = useTradesGuard();
  const width = useScreenWidth('feed');
  const side = useTradeSide(width);
  const { doubles, isLoading, isError, refetch } = useMyDoubles();
  const { start } = useTradeGestures();
  const [giveId, setGiveId] = useState<string | null>(null);
  const [started, setStarted] = useState<{ trade: Trade; token: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const trade = useLiveTrade(started?.trade ?? null);
  const refusal = useTradeRefusal({ onReload: () => void refetch() });
  const give = doubles?.find((d) => d.vignette.id === giveId) ?? null;

  if (trade?.status === 'done') return <TradeDone trade={trade} onClose={leaveTrades} />;
  if (trade?.other && trade.get) return <LiveConfirm trade={trade} onLeave={leaveTrades} />;
  if (!open) return null;

  const choose = (id: string) => {
    const double = doubles?.find((d) => d.vignette.id === id);
    if (!double) return;
    // Le mien, d'un code d'avant : le nouveau l'annule, la base le sait.
    if (double.free === 0 && double.heldBy && double.heldBy.mode === 'remote') {
      refusal.show(inPlay(double.heldBy), 'live');
      return;
    }
    selectionFeedback();
    setGiveId(id);
  };

  const show = async (id: string) => {
    if (busy) return;
    setBusy(true);
    const outcome = await start(id);
    setBusy(false);
    if (!outcome) return;
    if (outcome.kind === 'refused') {
      setStarted(null);
      refusal.show(outcome.refusal, 'live');
      return;
    }
    if (outcome.token) setStarted({ trade: outcome.trade, token: outcome.token });
  };

  return (
    <Screen column="feed">
      <TopBar title="Échange en vrai" onClose={leaveTrades} closeLabel="Fermer" />
      {trade && started ? (
        <ShownCode
          trade={trade}
          token={started.token}
          busy={busy}
          onAgain={() => void show(trade.give?.vignette.id ?? '')}
        />
      ) : (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingTop: 12,
              paddingBottom: 32,
              paddingHorizontal: side,
              gap: 12,
            }}
          >
            <Text variant="title-2" accessibilityRole="header">
              Quel double proposes-tu ?
            </Text>
            <GiveStep
              doubles={doubles}
              isLoading={isLoading}
              isError={isError}
              refetch={() => void refetch()}
              width={width - 2 * side}
              selected={giveId}
              onSelect={choose}
            />
          </ScrollView>
          {doubles && doubles.length > 0 ? (
            <TradeFooter>
              <Button
                variant="primary"
                block
                label={busy ? 'Un instant…' : 'Montrer mon code'}
                loading={busy}
                disabled={!give || busy}
                onPress={() => void show(giveId ?? '')}
              />
            </TradeFooter>
          ) : null}
        </>
      )}
      {refusal.sheet}
    </Screen>
  );
}

/** x05-1 : le QR, ce qu'il lui reste, et ce que je propose. */
function ShownCode({
  trade,
  token,
  busy,
  onAgain,
}: {
  trade: Trade;
  token: string;
  busy: boolean;
  onAgain: () => void;
}) {
  const { colors } = useTheme();
  const width = useScreenWidth();
  const side = useTradeSide(width);
  const left = useSecondsLeft(trade.expiresAt);
  const over = trade.status !== 'open' || left === 0;
  useAnnouncement(over ? 'Ce code ne marche plus.' : 'Ton code est prêt. Il marche 2 minutes.');
  const { give } = trade;
  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 24,
        }}
      >
        <Text variant="body-l" style={{ textAlign: 'center' }}>
          {over
            ? 'Personne ne l’a lu à temps. Ton double reste à toi.'
            : 'Montre ce code à l’autre personne : elle le lit avec l’appareil photo de son téléphone.'}
        </Text>
        <QrTile
          value={liveUrl(token)}
          progress={over ? 0 : left / LIFE}
          caption={liveCaption(over ? 0 : left)}
          over={over}
          accessibilityLabel={over ? 'Code QR de l’échange, terminé' : 'Code QR de l’échange'}
        />
        {give ? (
          <View
            accessible
            accessibilityLabel={`Tu proposes ${give.vignette.name}, ton double, ${trade.giveCopies} exemplaires`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              padding: 14,
              borderRadius: 20,
              backgroundColor: colors['bg-sunken'],
            }}
          >
            <Vignette {...tradeSide(give)} width={58} still hidden />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text variant="eyebrow" color="text-secondary">
                Tu proposes
              </Text>
              <Text variant="label-l">
                {`${give.vignette.name}, ton double ×${trade.giveCopies}`}
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
      {over ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label={busy ? 'Un instant…' : 'Montrer un nouveau code'}
            loading={busy}
            disabled={busy}
            onPress={onAgain}
          />
        </TradeFooter>
      ) : null}
    </>
  );
}
