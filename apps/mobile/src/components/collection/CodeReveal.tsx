import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import {
  Confetti,
  OPENING_MS,
  Screen,
  TopBar,
  Vignette,
  timingConfig,
  useAnnouncement,
  useMotion,
} from '@/design';
import { codeReveal } from '@/lib/codes';
import { successFeedback } from '@/lib/haptics';
import type { CodeOutcome } from './use-codes';
import { VignetteReveal } from './VignetteReveal';

/** Sous cette hauteur (l'iPhone SE), la vignette fait 196 au lieu de 230, comme la capsule. */
const COMPACT_HEIGHT = 700;
/** « Voir dans l'album » n'attend pas l'album relu plus longtemps. */
const REFRESH_WAIT_MS = 4_000;

/**
 * La révélation d'un code, chantier 45 (q02) : celle de la capsule (D22),
 * sans emballage ni tirage. La vignette arrive d'un coup, un peu penchée,
 * puis l'étiquette « Code de l'épisode 11, saison 2 », son nom, sa série et
 * « Ajoutée à ta collection. », ou son double, « ×2 » (D23). Les confettis
 * d'une brillante nouvelle, ou d'une légendaire de salon, numérotée. « Réduire les animations » : un fondu, la
 * rareté écrite.
 */
export function CodeReveal({
  outcome,
  onClose,
}: {
  outcome: Extract<CodeOutcome, { kind: 'added' }>;
  onClose: () => void;
}) {
  const motion = useMotion();
  const { reduced } = motion;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const cardWidth = height < COMPACT_HEIGHT ? 196 : 230;
  const cardHeight = Math.round((cardWidth * 88) / 63);
  const copy = useMemo(
    () =>
      codeReveal({
        vignette: outcome.vignette,
        series: outcome.series,
        isNew: outcome.isNew,
        copies: outcome.copies,
        about: outcome.about,
      }),
    [outcome],
  );
  // Chantier 46 (e03) : le sceau d'une légendaire de salon.
  const { serial: number, total } = outcome.about;
  const serial = number && total ? { number, total } : null;
  const arrive = useSharedValue(0);
  const shown = useSharedValue(0);
  const [confetti, setConfetti] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    successFeedback();
    if (reduced) {
      const fade = timingConfig({ duration: OPENING_MS.fadeReduced, curve: 'standard' });
      arrive.value = withTiming(1, fade);
      shown.value = withTiming(1, fade);
      return;
    }
    arrive.value = withTiming(1, timingConfig({ duration: OPENING_MS.back, curve: 'pop' }));
    shown.value = withDelay(
      OPENING_MS.back / 2,
      withTiming(1, timingConfig({ duration: OPENING_MS.reveal, curve: 'standard' })),
    );
    if (copy.confetti && motion.confetti) setConfetti(true);
    // L'arrivée se joue une fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useAnnouncement(copy.announcement);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: reduced ? arrive.value : Math.min(1, arrive.value * 2),
    transform: reduced
      ? []
      : [{ scale: 0.85 + 0.15 * arrive.value }, { rotate: `${(1 - arrive.value) * -6}deg` }],
  }));

  const seeInAlbum = async () => {
    if (leaving) return;
    setLeaving(true);
    // La boîte s'ouvre sur l'album relu, où la vignette est « Nouvelle ».
    await Promise.race([
      outcome.refreshed,
      new Promise((resolve) => setTimeout(resolve, REFRESH_WAIT_MS)),
    ]);
    router.replace({ pathname: '/album/[seriesId]', params: { seriesId: outcome.series.id } });
  };

  return (
    <Screen column="feed" tone="brand">
      <TopBar transparent onClose={onClose} closeLabel="Fermer" />
      <View style={{ flex: 1 }}>
        <VignetteReveal
          copy={copy}
          rarity={reduced ? outcome.vignette.rarity : null}
          card={
            <Animated.View style={[StyleSheet.absoluteFill, cardStyle]}>
              <Vignette
                vignette={outcome.vignette}
                series={{ name: outcome.series.name, size: outcome.series.size }}
                width={cardWidth}
                serial={serial}
                still={reduced}
                hidden
              />
            </Animated.View>
          }
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          shown={shown}
          bottom={insets.bottom + 12}
          active
          leaving={leaving}
          onSeeInAlbum={() => void seeInAlbum()}
        />
        {confetti ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Confetti onDone={() => setConfetti(false)} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
