import { useState, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  Button,
  EmptyState,
  RarityPill,
  Screen,
  Skeleton,
  Text,
  TopBar,
  Vignette,
  timingConfig,
  useMotion,
  useTheme,
  vignetteHeight,
} from '@/design';
import { useAccountAlbum, useMyAlbum } from '@/components/collection/use-collection';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import { shortDateLabel } from '@/lib/achievements';
import {
  copiesLine,
  obtainedLine,
  seriesNumberLine,
  type AlbumCase,
  type AlbumBox,
} from '@/lib/collection';
import { selectionFeedback } from '@/lib/haptics';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useSession } from '@/state/session';

/** La vignette en grand, comme le design : 222 points sur un écran de 402. */
const BIG_WIDTH = 222;

/** Le retournement : 320 ms, un fondu croisé de 120 sans animation. */
const FLIP_MS = 320;

/**
 * Une vignette en grand, chantier 43 (lot 5, v05 et v06) : son recto, et
 * son verso par « Retourner » ; sa rareté, sa série et son numéro, d'où et
 * quand vient son premier exemplaire, ses exemplaires et ses doubles.
 *
 * « Partager » vient avec l'image partagée (v13, lot 6) ; « Proposer à
 * l'échange », avec l'échange (47). `owner` ouvre celle d'un autre compte
 * (v10) : sa date, sans sa provenance, que la base ne dit pas.
 */
export default function VignetteScreen() {
  const { vignetteId, owner } = useLocalSearchParams<{ vignetteId: string; owner?: string }>();
  const me = useSession((s) => s.user?.id ?? null);
  const ownerId = owner && owner !== me ? owner : null;
  const mine = useMyAlbum();
  const theirs = useAccountAlbum(ownerId);
  const source = ownerId ? theirs : mine;
  const found = findCase(source.album?.boxes ?? [], vignetteId);

  return (
    <Screen>
      <TopBar
        title={found?.c.vignette.name ?? ''}
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.collection))}
      />
      {found && found.c.copies > 0 ? (
        <VignetteDetail key={found.c.vignette.id} box={found.box} c={found.c} />
      ) : source.isLoading ? (
        <View style={{ paddingTop: 6, flex: 1 }}>
          <Skeleton kind="list" rows={3} />
        </View>
      ) : (
        <View style={{ paddingTop: 64, flex: 1 }}>
          <EmptyState
            mood="gene"
            message={
              source.isError
                ? 'On n’arrive pas à charger cette vignette. Vérifie ta connexion et réessaie.'
                : 'Cette vignette n’est pas dans la collection.'
            }
            action={source.isError ? 'Réessayer' : undefined}
            actionVariant="secondary"
            onAction={() => void source.refetch()}
          />
        </View>
      )}
      <RouteTabBar />
    </Screen>
  );
}

function findCase(boxes: readonly AlbumBox[], id: string | undefined) {
  for (const box of boxes) {
    const c = box.cases.find((x) => x.vignette.id === id);
    if (c) return { box, c };
  }
  return null;
}

function VignetteDetail({ box, c }: { box: AlbumBox; c: AlbumCase }) {
  const { size } = useTheme();
  const { width } = useWindowDimensions();
  const motion = useMotion();
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const bigWidth = Math.min(BIG_WIDTH, Math.round((width - 2 * side) * 0.6));
  const series = { name: box.series.name, size: box.series.size };
  const [verso, setVerso] = useState(false);
  const flip = useSharedValue(0);
  const reduced = motion.reduced;

  const turn = () => {
    const next = !verso;
    setVerso(next);
    selectionFeedback();
    flip.value = withTiming(
      next ? 1 : 0,
      timingConfig(reduced ? motion.fade('fast') : { duration: FLIP_MS, curve: 'standard' }),
    );
  };

  const recto = useAnimatedStyle(() =>
    reduced
      ? { opacity: 1 - flip.value }
      : {
          opacity: flip.value < 0.5 ? 1 : 0,
          transform: [
            { perspective: 900 },
            { rotateY: `${interpolate(flip.value, [0, 1], [0, 180])}deg` },
          ],
        },
  );
  const back = useAnimatedStyle(() =>
    reduced
      ? { opacity: flip.value }
      : {
          opacity: flip.value < 0.5 ? 0 : 1,
          transform: [
            { perspective: 900 },
            { rotateY: `${interpolate(flip.value, [0, 1], [-180, 0])}deg` },
          ],
        },
  );

  const obtained = obtainedLine(c.firstSource, c.firstObtainedAt, shortDateLabel);

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: 12,
        paddingBottom: 32,
        paddingHorizontal: side,
        gap: 16,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ alignItems: 'center', gap: 14 }}>
        <View style={{ width: bigWidth, height: vignetteHeight(bigWidth) }}>
          <Animated.View
            style={[{ position: 'absolute', backfaceVisibility: 'hidden' }, recto]}
            pointerEvents="none"
            {...(verso
              ? {
                  accessibilityElementsHidden: true,
                  importantForAccessibility: 'no-hide-descendants' as const,
                }
              : null)}
          >
            <Vignette vignette={c.vignette} series={series} width={bigWidth} copies={c.copies} />
          </Animated.View>
          <Animated.View
            style={[{ position: 'absolute', backfaceVisibility: 'hidden' }, back]}
            pointerEvents="none"
            {...(verso
              ? null
              : {
                  accessibilityElementsHidden: true,
                  importantForAccessibility: 'no-hide-descendants' as const,
                })}
          >
            <Vignette vignette={c.vignette} series={series} width={bigWidth} side="verso" />
          </Animated.View>
        </View>
        <Button
          variant="secondary"
          size="sm"
          icon="arrow-counter-clockwise"
          label="Retourner"
          accessibilityLabel={verso ? 'Revoir le recto' : 'Retourner la vignette'}
          onPress={turn}
        />
      </View>
      <View>
        <Fact label="Rareté">
          <RarityPill rarity={c.vignette.rarity} />
        </Fact>
        <Fact label="Série" value={seriesNumberLine(series.name, c.vignette.number, series.size)} />
        {obtained ? <Fact label="Obtenue" value={obtained} /> : null}
        <Fact label="Exemplaires" value={copiesLine(c.copies)} />
      </View>
    </ScrollView>
  );
}

/** Une ligne de la fiche : le mot à gauche, la valeur en gras à droite. */
function Fact({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={value ? `${label} : ${value}` : undefined}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        columnGap: 16,
        rowGap: 4,
        minHeight: 56,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors['border-subtle'],
      }}
    >
      <Text variant="body-l" color="text-secondary">
        {label}
      </Text>
      {value ? (
        <Text variant="label-l" style={{ flexShrink: 1, textAlign: 'right' }}>
          {value}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
