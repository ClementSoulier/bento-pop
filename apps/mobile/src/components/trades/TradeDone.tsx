import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Screen,
  Sticker,
  Text,
  TopBar,
  TradeSwap,
  Vignette,
  timingConfig,
  tradeCardWidth,
  useAnnouncement,
  useMotion,
  vignetteHeight,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { COLLECTION_QUERY_ROOT } from '@/lib/collection-actions';
import { successFeedback } from '@/lib/haptics';
import { doneLine, tradeSummaryLabel, type Trade } from '@/lib/trades';
import { useTradeSide } from './TradeFooter';
import { tradeSide } from './trade-items';

/** Elles se croisent, puis se posent (x06, image par image). */
const CROSS_MS = 420;
const SETTLE_MS = 200;
const FADE_MS = 200;
/** Face à face, le temps de les reconnaître. */
const FACE_MS = 260;
/** La hauteur de l'arc, et l'inclinaison au milieu. */
const ARC = 26;
const TILT = 8;
const GAP = 64;
/** « Voir dans l'album » n'attend pas l'album relu plus longtemps. */
const REFRESH_WAIT_MS = 4_000;

/**
 * « Échange fait », chantier 47 (x06) : les deux vignettes, chacune de son
 * côté, se croisent en arc, la mienne devant, puis se posent dans un petit
 * rebond ; alors viennent « Échange fait », le retour de succès et la phrase.
 * Pas de confettis : ils restent aux grands moments. « Réduire les
 * animations » : un fondu vers l'état final, le retour reste.
 *
 * À la fin, la reçue est de mon côté, à gauche : c'est l'image 3 du dessin,
 * que la phrase suit dans cet ordre.
 */
export function TradeDone({ trade, onClose }: { trade: Trade; onClose: () => void }) {
  const motion = useMotion();
  const { reduced } = motion;
  const width = useScreenWidth('feed');
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const side = useTradeSide(width);
  const card = tradeCardWidth(width - 2 * side);
  const cardHeight = vignetteHeight(card);
  const travel = card + GAP;
  const cross = useSharedValue(reduced ? 1 : 0);
  const settle = useSharedValue(1);
  const shown = useSharedValue(0);
  const [landed, setLanded] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (reduced) {
      shown.value = withTiming(1, timingConfig({ duration: FADE_MS, curve: 'standard' }));
      successFeedback();
      setLanded(true);
      return;
    }
    const start = FACE_MS;
    cross.value = withDelay(
      start,
      withTiming(1, timingConfig({ duration: CROSS_MS, curve: 'standard' })),
    );
    settle.value = withDelay(
      start + CROSS_MS,
      withSequence(
        withTiming(0.95, timingConfig({ duration: 60, curve: 'standard' })),
        withTiming(1, timingConfig({ duration: SETTLE_MS, curve: 'pop' })),
      ),
    );
    shown.value = withDelay(
      start + CROSS_MS + SETTLE_MS,
      withTiming(1, timingConfig({ duration: FADE_MS, curve: 'standard' })),
    );
    const timer = setTimeout(
      () => {
        successFeedback();
        setLanded(true);
      },
      start + CROSS_MS + SETTLE_MS,
    );
    return () => clearTimeout(timer);
    // Se joue une fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useAnnouncement(landed ? `Échange fait. ${doneLine(trade)}` : null);

  const received = useAnimatedStyle(() => ({
    opacity: reduced ? shown.value : 1,
    transform: [
      { translateX: (1 - cross.value) * travel },
      { translateY: -ARC * Math.sin(Math.PI * cross.value) },
      { rotate: `${TILT * Math.sin(Math.PI * cross.value)}deg` },
      { scale: settle.value },
    ],
  }));
  const given = useAnimatedStyle(() => ({
    opacity: reduced ? shown.value : 1,
    transform: [
      { translateX: (cross.value - 1) * travel },
      { translateY: ARC * Math.sin(Math.PI * cross.value) },
      { rotate: `${-TILT * Math.sin(Math.PI * cross.value)}deg` },
      { scale: settle.value },
    ],
  }));
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));

  const seeInAlbum = async () => {
    const seriesId = trade.get?.series.id;
    if (leaving || !seriesId) return;
    setLeaving(true);
    // La boîte s'ouvre sur l'album relu, où la vignette est « Nouvelle ».
    await Promise.race([
      client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT, 'mine'] }).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, REFRESH_WAIT_MS)),
    ]);
    router.replace({ pathname: '/album/[seriesId]', params: { seriesId } });
  };

  return (
    <Screen column="feed" tone="brand">
      <TopBar transparent onClose={onClose} closeLabel="Fermer" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          gap: 20,
          paddingTop: 8,
          paddingBottom: 24,
          paddingHorizontal: side,
        }}
      >
        <Animated.View style={fade}>
          <Sticker label="Échange fait" tilt={-3} />
        </Animated.View>
        <View
          accessible
          accessibilityLabel={tradeSummaryLabel(trade, true)}
          style={{ width: 2 * card + GAP, gap: 8 }}
        >
          <Animated.View style={[{ flexDirection: 'row', justifyContent: 'space-between' }, fade]}>
            {['Reçue', 'Donnée'].map((label) => (
              <Text key={label} variant="eyebrow" style={{ width: card, textAlign: 'center' }}>
                {label}
              </Text>
            ))}
          </Animated.View>
          <View style={{ height: cardHeight }}>
            {trade.give ? (
              <Animated.View style={[{ position: 'absolute', right: 0 }, given]}>
                <Vignette {...tradeSide(trade.give)} width={card} still hidden />
              </Animated.View>
            ) : null}
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: cardHeight / 2 - 20,
                  alignItems: 'center',
                },
                fade,
              ]}
            >
              <TradeSwap done />
            </Animated.View>
            {trade.get ? (
              <Animated.View style={[{ position: 'absolute', left: 0 }, received]}>
                <Vignette {...tradeSide(trade.get)} width={card} still hidden />
              </Animated.View>
            ) : null}
          </View>
        </View>
        <Animated.View style={[{ maxWidth: 380 }, fade]}>
          <Text variant="body-l" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {doneLine(trade)}
          </Text>
        </Animated.View>
      </ScrollView>
      <Animated.View
        style={[{ paddingHorizontal: side, paddingBottom: insets.bottom + 12 }, fade]}
        pointerEvents={landed ? 'auto' : 'none'}
      >
        <Button
          variant="on-brand"
          block
          label="Voir dans l’album"
          loading={leaving}
          onPress={() => void seeInAlbum()}
        />
      </Animated.View>
    </Screen>
  );
}
