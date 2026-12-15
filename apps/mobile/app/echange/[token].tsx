import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  Avatar,
  Button,
  EmptyState,
  Screen,
  Text,
  TopBar,
  VignetteGrid,
  popyTint,
  useAnnouncement,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { collectionNeedsUpdate, useTradesOpen } from '@/components/collection/use-collection';
import { useLiveTrade, useTradeGestures } from '@/components/collection/use-trades';
import { LiveConfirm } from '@/components/trades/LiveConfirm';
import { TradeDone } from '@/components/trades/TradeDone';
import { TradeFooter, useTradeSide } from '@/components/trades/TradeFooter';
import { useTradeRefusal } from '@/components/trades/TradeRefusalSheet';
import { LoadError, Wait } from '@/components/trades/steps';
import { spareItem } from '@/components/trades/trade-items';
import { errorFeedback, selectionFeedback } from '@/lib/haptics';
import { tradeLink } from '@/lib/link-sheet';
import { readLiveTrade } from '@/lib/trade-actions';
import {
  TRADE_TOO_OLD_VIEW,
  liveToken,
  otherHandle,
  type Trade,
  type TradeRefusalInfo,
  type TradeSpare,
} from '@/lib/trades';
import { supabase } from '@/supabase/client';

const plainRefusal = (error: TradeRefusalInfo['error']): TradeRefusalInfo => ({
  error,
  tradeId: null,
  pseudo: null,
  trade: null,
});

type Stage =
  | { kind: 'reading' }
  | { kind: 'failed' }
  | { kind: 'choose'; trade: Trade; choices: TradeSpare[] };

/**
 * Le lien `bento-pop.com/echange/<jeton>`, chantier 47 (x05-2) : le QR que
 * l'autre montre, lu par l'appareil photo. Ce qu'il propose, mes doubles à
 * donner en retour, puis « Chacun confirme » et « Échange fait ».
 *
 * Un second QR lu pendant que cet écran est devant le reprend à zéro avec son
 * jeton (`lib/link-sheet.ts`). Ouvert à froid, il est seul dans la pile : le
 * fermer mène à l'entrée de l'app.
 */
export default function LiveTradeLink() {
  const { token: raw } = useLocalSearchParams<{ token?: string | string[] }>();
  useFocusEffect(
    useCallback(() => {
      tradeLink.setOnTop(true);
      return () => tradeLink.setOnTop(false);
    }, []),
  );
  return <LiveLink key={String(raw)} token={liveToken(raw)} />;
}

function LiveLink({ token }: { token: string | null }) {
  const width = useScreenWidth('feed');
  const side = useTradeSide(width);
  const tradesOpen = useTradesOpen();
  const { choose } = useTradeGestures();
  const [stage, setStage] = useState<Stage>({ kind: 'reading' });
  const [attempt, setAttempt] = useState(0);
  const [giveId, setGiveId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Trade | null>(null);
  const [busy, setBusy] = useState(false);
  const trade = useLiveTrade(chosen);

  // Lu dans la pile, comme le lien d'une vignette : `canGoBack` répond encore
  // pour l'écran d'avant au premier rendu.
  const navigation = useNavigation();
  const [standalone] = useState(() => (navigation.getState()?.index ?? 0) === 0);
  const leave = () => (standalone ? router.replace('/') : router.back());

  // Mon double n'en est plus un, ou il est déjà proposé : j'en choisis un
  // autre. Tout autre refus n'a plus rien à montrer ici.
  const [stays, setStays] = useState(false);
  const refusal = useTradeRefusal({
    onReload: stays ? () => setAttempt((n) => n + 1) : undefined,
    onLeave: stays ? undefined : leave,
  });
  const { show, showView } = refusal;

  const openAtStart = useRef(tradesOpen);
  openAtStart.current = tradesOpen;
  useEffect(() => {
    let current = true;
    if (collectionNeedsUpdate()) return showView(TRADE_TOO_OLD_VIEW);
    if (token === null) return show(plainRefusal('unknown'), 'live');
    if (!openAtStart.current) return show(plainRefusal('disabled'), 'live');
    void (async () => {
      try {
        const seen = await readLiveTrade(supabase, token);
        if (!current) return;
        if (seen.kind === 'refused') {
          errorFeedback();
          show(seen.refusal, 'live');
          return;
        }
        setStage({ kind: 'choose', trade: seen.trade, choices: seen.choices });
      } catch (error) {
        console.warn('[trades] lien', error);
        if (!current) return;
        errorFeedback();
        setStage({ kind: 'failed' });
      }
    })();
    return () => {
      current = false;
    };
  }, [token, attempt, show, showView]);

  const offered = stage.kind === 'choose' ? stage.trade.get?.vignette.name : null;
  const who = stage.kind === 'choose' ? otherHandle(stage.trade) : '';
  useAnnouncement(offered ? `${who} te propose ${offered}. Choisis ce que tu lui donnes.` : null);

  if (trade?.status === 'done') return <TradeDone trade={trade} onClose={leave} />;
  if (trade) return <LiveConfirm trade={trade} onLeave={leave} />;

  const take = async () => {
    if (!token || !giveId || busy) return;
    setBusy(true);
    const outcome = await choose(token, giveId);
    setBusy(false);
    if (!outcome) return;
    if (outcome.kind === 'ok') return setChosen(outcome.trade);
    const again = outcome.refusal.error === 'not_double' || outcome.refusal.error === 'in_play';
    setStays(again);
    if (again) setGiveId(null);
    show(outcome.refusal, 'live');
  };

  const other = stage.kind === 'choose' ? stage.trade.other : null;
  const mood = other ? popyKeyFor(other.pseudo, other.avatar) : 'content';
  const picked =
    stage.kind === 'choose' ? stage.choices.find((c) => c.vignette.id === giveId) : undefined;
  return (
    <Screen column="feed">
      <TopBar title="Échange en vrai" onClose={leave} closeLabel="Fermer" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 20,
        }}
      >
        {stage.kind === 'reading' ? (
          refusal.open ? null : (
            <Wait />
          )
        ) : stage.kind === 'failed' ? (
          <LoadError
            what="cet échange"
            onRetry={() => {
              setStage({ kind: 'reading' });
              setAttempt((n) => n + 1);
            }}
          />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar mood={mood} color={popyTint(mood)} size={44} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="title-3" accessibilityRole="header">
                  {`${who} te propose ${offered ?? 'une vignette'}`}
                </Text>
                <Text variant="body" color="text-secondary">
                  {stage.choices.length > 0
                    ? 'En vrai, face à face. Choisis ce que tu lui donnes.'
                    : 'En vrai, face à face.'}
                </Text>
              </View>
            </View>
            {stage.choices.length > 0 ? (
              <>
                <VignetteGrid
                  items={stage.choices.map(spareItem)}
                  width={width - 2 * side}
                  selected={giveId}
                  onPress={(id) => {
                    selectionFeedback();
                    setGiveId(id);
                  }}
                />
                {picked?.otherHas ? (
                  <Text variant="body" color="text-secondary">
                    {`${who} a déjà ${picked.vignette.name} : ce serait un double de plus.`}
                  </Text>
                ) : null}
              </>
            ) : (
              <View style={{ paddingTop: 40 }}>
                <EmptyState
                  mood="content"
                  title="Pas de double à lui donner"
                  message="Un échange se fait un double contre un double. Les capsules en donnent souvent."
                />
              </View>
            )}
          </>
        )}
      </ScrollView>
      {stage.kind === 'choose' && stage.choices.length > 0 ? (
        <TradeFooter>
          <Button
            variant="primary"
            block
            label={busy ? 'Un instant…' : 'Continuer'}
            loading={busy}
            disabled={!giveId || busy}
            onPress={() => void take()}
          />
        </TradeFooter>
      ) : null}
      {refusal.sheet}
    </Screen>
  );
}
