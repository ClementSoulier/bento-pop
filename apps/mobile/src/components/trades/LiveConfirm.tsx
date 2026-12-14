import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Icon,
  Screen,
  Text,
  TopBar,
  TradeSummary,
  useAnnouncement,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { useSecondsLeft, useTradeGestures } from '@/components/collection/use-trades';
import { selectionFeedback } from '@/lib/haptics';
import {
  confirmCaption,
  liveEndView,
  otherHandle,
  tradeSummaryLabel,
  type Trade,
} from '@/lib/trades';
import { TradeFooter, useTradeSide } from './TradeFooter';
import { useTradeRefusal } from './TradeRefusalSheet';
import { tradeSide } from './trade-items';

/**
 * « Chacun confirme », chantier 47 (x05-3), le même sur les deux téléphones :
 * ce que je donne, ce que je reçois, et où en est chacun. La seconde
 * confirmation fait l'échange, et « Échange fait » prend l'écran des deux.
 *
 * `trade` se relit toutes les 1,5 s (`useLiveTrade`). L'autre annule, ou les
 * deux minutes passent : une feuille le dit, puis l'écran part.
 */
export function LiveConfirm({ trade, onLeave }: { trade: Trade; onLeave: () => void }) {
  const width = useScreenWidth('feed');
  const side = useTradeSide(width);
  const { confirm } = useTradeGestures();
  const [busy, setBusy] = useState(false);
  // « L'échange a changé » se relit et reste ; tout autre refus n'a plus rien à confirmer.
  const [stays, setStays] = useState(false);
  const refusal = useTradeRefusal({ onLeave: stays ? undefined : onLeave });
  const { show, showView } = refusal;
  const seconds = useSecondsLeft(trade.expiresAt);
  const who = otherHandle(trade);

  const end = liveEndView(trade);
  const ended = trade.status;
  useEffect(() => {
    if (!end) return;
    setStays(false);
    showView(end);
    // Une fois, quand l'échange s'arrête.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);

  const { otherOk } = trade;
  useEffect(() => {
    if (otherOk) selectionFeedback();
  }, [otherOk]);
  useAnnouncement(otherOk ? `${who} a confirmé.` : `Chacun confirme. ${tradeSummaryLabel(trade)}`);

  const send = async () => {
    const get = trade.get?.vignette.id;
    if (busy || !get) return;
    setBusy(true);
    const outcome = await confirm(trade.id, get);
    setBusy(false);
    if (!outcome || outcome.kind === 'ok') return;
    // Fini entre-temps : l'échange relu le montre, fait ou arrêté.
    if (outcome.refusal.error === 'closed' && outcome.refusal.trade) return;
    setStays(outcome.refusal.error === 'changed');
    show(outcome.refusal, 'live');
  };

  const hurry = trade.status === 'open' ? confirmCaption(seconds) : null;
  return (
    <Screen column="feed">
      <TopBar title="Échange en vrai" onClose={onLeave} closeLabel="Annuler l’échange" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 20,
        }}
      >
        <Text variant="title-2" accessibilityRole="header">
          Chacun confirme
        </Text>
        {trade.give && trade.get ? (
          <TradeSummary
            give={tradeSide(trade.give)}
            get={tradeSide(trade.get)}
            room={width - 2 * side}
            giveTag={trade.giveCopies > 1 ? `ton double ×${trade.giveCopies}` : undefined}
            getTag={trade.other ? `de ${who}` : undefined}
            accessibilityLabel={tradeSummaryLabel(trade)}
          />
        ) : null}
        <Confirmations who={who} otherOk={trade.otherOk} meOk={trade.meOk} />
        {trade.getCopies > 0 ? (
          <Text variant="body" color="text-secondary">
            {`Tu as déjà ${trade.get?.vignette.name ?? 'cette vignette'} : ce serait un double.`}
          </Text>
        ) : null}
        {hurry ? (
          <Text variant="label-m" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
            {hurry}
          </Text>
        ) : null}
      </ScrollView>
      <TradeFooter>
        <Button
          variant="primary"
          block
          label={trade.meOk ? `En attente de ${who}` : busy ? 'Un instant…' : 'Confirmer l’échange'}
          loading={busy}
          disabled={busy || trade.meOk || trade.status !== 'open'}
          onPress={() => void send()}
        />
        <Button variant="tertiary" label="Annuler" onPress={onLeave} />
      </TradeFooter>
      {refusal.sheet}
    </Screen>
  );
}

/** Où en est chacun : la coche une fois confirmé, le sablier avant. */
function Confirmations({ who, otherOk, meOk }: { who: string; otherOk: boolean; meOk: boolean }) {
  const { colors } = useTheme();
  const lines = [
    { ok: otherOk, text: otherOk ? `${who} a confirmé` : `${who} : à confirmer` },
    { ok: meOk, text: meOk ? 'Tu as confirmé' : 'Toi : à confirmer' },
  ];
  return (
    <View
      style={{
        gap: 8,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: colors['bg-sunken'],
      }}
    >
      {lines.map(({ ok, text }) => (
        <View key={text} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon
            name={ok ? 'check-circle' : 'hourglass-medium'}
            weight={ok ? 'fill' : 'bold'}
            size={20}
            color={ok ? 'text-primary' : 'text-secondary'}
          />
          <Text
            variant="label-l"
            color={ok ? 'text-primary' : 'text-secondary'}
            style={{ flex: 1 }}
          >
            {text}
          </Text>
        </View>
      ))}
    </View>
  );
}
