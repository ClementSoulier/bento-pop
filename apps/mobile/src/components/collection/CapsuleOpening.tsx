import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { MyCapsule } from '@bento-pop/supabase-mobile/bento';
import {
  AnimatedCapsuleWrap,
  Button,
  CapsuleOdds,
  Confetti,
  EmptyState,
  OPENING_MS,
  OPENING_STEPS,
  RarityPill,
  Screen,
  Sticker,
  Text,
  TextLink,
  TopBar,
  Vignette,
  holdTicksFrom,
  riseDuration,
  timingConfig,
  useAnnouncement,
  useMotion,
  useTheme,
  type OpeningStep,
  type WrapMotion,
} from '@/design';
import { CAPSULE_VIEWBOX, CARD_SPOT, HAND_TAP } from '@/design/collection/capsule-geometry';
import type { Timing } from '@/design/motion';
import { OpenCapsuleError } from '@/lib/capsule-actions';
import {
  HOLD_HINT,
  capsuleOdds,
  capsuleReveal,
  capsuleWrap,
  isRandomCapsule,
  ODDS_LINK,
  openingHeading,
  wrapAccessibilityLabel,
  type CapsuleReveal,
} from '@/lib/capsules';
import {
  errorFeedback,
  lightFeedback,
  openFeedback,
  successFeedback,
  tickFeedback,
} from '@/lib/haptics';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useToast } from '@/state/toast';
import { CapsuleOddsSheet } from './CapsuleSection';
import { useCapsuleDraw, useMyCapsules, type CapsuleDraw } from './use-capsules';
import { useMyAlbum } from './use-collection';

/**
 * L'écran d'ouverture d'une capsule, chantier 44 (k03 à k07 du design, lot
 * 4). La capsule s'ouvre par l'appui maintenu sur l'emballage (600 ms,
 * l'anneau se remplit) ou par le bouton « Ouvrir » ; la base tire la
 * vignette pendant le premier temps de l'ouverture. Puis l'emballage s'ouvre
 * tout à fait, le dos de la vignette monte à sa place, marque une pause, se
 * retourne : la révélation (k06). Un toucher pendant l'ouverture va à la fin.
 *
 * « Réduire les animations » (k07) : l'emballage ne tremble ni ne penche, et
 * la vignette arrive en fondu, recto, sans dos ni confettis, sa rareté
 * écrite.
 */

type Phase = 'idle' | 'holding' | 'opening' | 'back' | 'flip' | 'revealed';

/** Ce que l'écran garde du tirage : la vignette, sa série, et ce qu'il en dit. */
type Drawn = {
  vignette: NonNullable<CapsuleDraw['found']>['vignette'];
  series: NonNullable<CapsuleDraw['found']>['series'];
  copies: number;
  isNew: boolean;
  reveal: CapsuleReveal;
  refreshed: Promise<void>;
};

/** Sous cette hauteur (l'iPhone SE), l'emballage fait 236 et la vignette 196 (k03 SE). */
const COMPACT_HEIGHT = 700;
/** « Voir dans l'album » n'attend pas l'album relu plus longtemps. */
const REFRESH_WAIT_MS = 4_000;

const LINEAR = (duration: number) => ({
  duration,
  easing: Easing.linear,
  reduceMotion: ReduceMotion.Never,
});

/** Joue une animation et rend, une fois finie, si elle est allée au bout. */
function animate(value: SharedValue<number>, to: number, timing: Timing): Promise<boolean> {
  return new Promise((resolve) => {
    value.value = withTiming(to, timingConfig(timing), (finished) => {
      scheduleOnRN(resolve, finished === true);
    });
  });
}

function stepHaptic(haptic: OpeningStep['haptic']) {
  if (haptic === 'tick') tickFeedback();
  else if (haptic === 'impact') openFeedback();
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace(TAB_HREFS.collection);
}

export function CapsuleOpening({ capsuleId }: { capsuleId: string }) {
  const { capsules, refetch } = useMyCapsules();
  // Gardée au montage : ouverte, elle quitte la liste, l'écran la garde.
  const [capsule, setCapsule] = useState<MyCapsule | null>(
    () => capsules.find((c) => c.id === capsuleId) ?? null,
  );
  const listed = capsules.find((c) => c.id === capsuleId) ?? null;
  useEffect(() => {
    if (!capsule && listed) setCapsule(listed);
  }, [capsule, listed]);
  // Absente de la liste gardée (un lien, une notification) : relue une fois
  // avant de dire qu'elle n'est plus là.
  const [checked, setChecked] = useState(capsule !== null);
  useEffect(() => {
    if (checked) return;
    let live = true;
    void refetch().finally(() => {
      if (live) setChecked(true);
    });
    return () => {
      live = false;
    };
    // Une seule relecture, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (capsule) return <OpeningStage capsule={capsule} />;
  return (
    <Screen tone="brand">
      <TopBar transparent onClose={close} closeLabel="Fermer" />
      {!checked ? null : (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
          <EmptyState
            mood="nani"
            title="Cette capsule n’est plus là"
            message="Elle est déjà ouverte : sa vignette est dans ta collection."
            action="Voir ma collection"
            actionVariant="on-brand"
            onAction={() => router.replace(TAB_HREFS.collection)}
          />
        </View>
      )}
    </Screen>
  );
}

function OpeningStage({ capsule }: { capsule: MyCapsule }) {
  const motion = useMotion();
  const { reduced } = motion;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const compact = windowHeight < COMPACT_HEIGHT;
  const { album } = useMyAlbum();
  const catalogue = useMemo(() => album?.boxes.map((b) => b.series) ?? [], [album]);
  const odds = useMemo(() => capsuleOdds(catalogue), [catalogue]);
  const wrap = useMemo(() => capsuleWrap(capsule.id), [capsule.id]);
  const heading = useMemo(() => openingHeading(capsule, Date.now()), [capsule]);
  const draw = useCapsuleDraw();

  const [phase, setPhaseState] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const setPhase = (next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const drawnRef = useRef<Drawn | null>(null);
  const [oddsShown, setOddsShown] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const skipped = useRef(false);
  const mounted = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pressedAt = useRef(0);

  // La place laissée à l'emballage, entre le titre et la phrase de l'appui.
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const largest = compact ? 236 : 280;
  const wrapSize = room
    ? Math.max(120, Math.floor(Math.min(largest, room.height, room.width - 40)))
    : largest;
  const cardWidth = compact ? 196 : 230;
  const cardHeight = Math.round((cardWidth * 88) / 63);
  const spot = CARD_SPOT[wrap];
  const k = wrapSize / CAPSULE_VIEWBOX;

  const enter = useSharedValue(0);
  const hold = useSharedValue(0);
  const holding = useSharedValue(0);
  const shake = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const open = useSharedValue(0);
  const rise = useSharedValue(0);
  const away = useSharedValue(0);
  const wrapMotion: WrapMotion = { enter, hold, holding, shake, wiggle, open, rise, away };
  /** Les commandes du bas (la phrase, les chances, « Ouvrir ») s'effacent dès l'ouverture. */
  const controls = useSharedValue(1);
  const blink = useSharedValue(1);
  /** Le vol du dos, de l'emballage à sa place ; d'où il part, mesuré au départ. */
  const stage = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0, scale: 1, rotate: 0 });
  const flip = useSharedValue(0);
  /** Le texte de la révélation. */
  const shown = useSharedValue(0);

  const wrapBox = useRef<View>(null);
  const slot = useRef<View>(null);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    // Remis à vrai à chaque montage : le développement monte deux fois.
    mounted.current = true;
    enter.value = withTiming(
      1,
      timingConfig(
        reduced
          ? { duration: OPENING_MS.enterReduced, curve: 'standard' }
          : { duration: OPENING_MS.enter, curve: 'pop' },
      ),
    );
    lightFeedback();
    return () => {
      mounted.current = false;
      clearTimers();
    };
    // L'arrivée se joue une fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── L'appui ───

  const startHold = () => {
    if (phaseRef.current !== 'idle') return;
    setPhase('holding');
    pressedAt.current = Date.now();
    const done = hold.value;
    holding.value = withTiming(1, timingConfig({ duration: 120, curve: 'standard' }));
    if (!reduced) {
      shake.value = withRepeat(
        withSequence(withTiming(1, LINEAR(50)), withTiming(-1, LINEAR(50))),
        -1,
        true,
      );
    }
    timers.current = holdTicksFrom(done).map((ms) => setTimeout(tickFeedback, ms));
    hold.value = withTiming(1, LINEAR(OPENING_MS.hold * (1 - done)), (finished) => {
      if (finished) scheduleOnRN(holdDone);
    });
  };

  const holdDone = () => {
    if (phaseRef.current !== 'holding') return;
    tickFeedback();
    void openNow();
  };

  const releaseHold = () => {
    if (phaseRef.current !== 'holding') return;
    clearTimers();
    cancelAnimation(hold);
    cancelAnimation(shake);
    const back = timingConfig({ duration: OPENING_MS.release, curve: 'standard' });
    hold.value = withTiming(0, back);
    holding.value = withTiming(0, back);
    shake.value = withTiming(0, LINEAR(60));
    setPhase('idle');
    // Un toucher bref : l'emballage gigote, la phrase clignote.
    if (Date.now() - pressedAt.current < OPENING_MS.brief && !reduced) {
      const half = OPENING_MS.wiggle / 2;
      wiggle.value = withSequence(
        withTiming(1, LINEAR(half)),
        withTiming(-1, LINEAR(OPENING_MS.wiggle)),
        withTiming(0, LINEAR(half)),
      );
      blink.value = withSequence(
        withTiming(0.25, LINEAR(OPENING_MS.wiggle)),
        withTiming(1, LINEAR(OPENING_MS.wiggle)),
      );
    }
  };

  // ─── L'ouverture ───

  const openNow = async () => {
    const before = phaseRef.current;
    if (before !== 'idle' && before !== 'holding') return;
    clearTimers();
    skipped.current = false;
    setPhase('opening');
    cancelAnimation(shake);
    shake.value = withTiming(0, LINEAR(60));
    holding.value = withTiming(0, timingConfig({ duration: 160, curve: 'standard' }));
    controls.value = withTiming(0, timingConfig({ duration: 120, curve: 'standard' }));

    const steps = OPENING_STEPS[wrap];
    let first: Promise<boolean> = Promise.resolve(true);
    if (!reduced) {
      stepHaptic(steps.first.haptic);
      first = animate(open, steps.first.to, steps.first);
    }
    let result: CapsuleDraw;
    try {
      [result] = await Promise.all([draw(capsule.id), first]);
    } catch (error) {
      if (!mounted.current) return;
      errorFeedback();
      if (!(error instanceof OpenCapsuleError)) console.warn('[capsules] ouverture', error);
      useToast
        .getState()
        .show(
          error instanceof OpenCapsuleError
            ? error.message
            : 'L’ouverture n’a pas marché. Réessaie.',
          { variant: 'danger', durationMs: 5000 },
        );
      const back = timingConfig({ duration: 280, curve: 'standard' });
      open.value = withTiming(0, back);
      hold.value = withTiming(0, back);
      controls.value = withTiming(1, back);
      setPhase('idle');
      return;
    }
    if (!mounted.current) return;
    if (!result.found) {
      // Tirée, mais le catalogue ne la connaît pas encore : elle est dans l'album.
      successFeedback();
      useToast.getState().show('Ta vignette est dans ta collection.', { variant: 'success' });
      close();
      return;
    }
    const { vignette, series } = result.found;
    const next: Drawn = {
      vignette,
      series,
      copies: result.opened.copies,
      isNew: result.opened.isNew,
      refreshed: result.refreshed,
      reveal: capsuleReveal({
        vignette,
        series,
        isNew: result.opened.isNew,
        copies: result.opened.copies,
        origin: capsule.origin,
        odds,
      }),
    };
    drawnRef.current = next;
    setDrawn(next);

    if (reduced || skipped.current) {
      finish();
      return;
    }
    // La vignette sort pendant les derniers temps de l'emballage.
    rise.value = withTiming(1, timingConfig({ duration: riseDuration(wrap), curve: 'standard' }));
    for (const step of steps.rest) {
      stepHaptic(step.haptic);
      await animate(open, step.to, step);
      if (skipped.current || !mounted.current) return;
    }

    // Le dos s'envole à sa place, marque une pause, se retourne.
    setPhase('back');
    await measureFlight();
    if (skipped.current || !mounted.current) return;
    void animate(away, 1, { duration: OPENING_MS.reveal, curve: 'standard' });
    await animate(stage, 1, { duration: OPENING_MS.back, curve: 'pop' });
    if (skipped.current || !mounted.current) return;
    await new Promise<void>((resolve) => {
      timers.current.push(setTimeout(resolve, OPENING_MS.pause));
    });
    if (skipped.current || !mounted.current) return;
    setPhase('flip');
    await animate(flip, 1, { duration: OPENING_MS.flip, curve: 'standard' });
    if (skipped.current || !mounted.current) return;
    finish();
  };

  /** D'où part le dos : sa place dans l'emballage ouvert, vue depuis sa place à l'écran. */
  const measureFlight = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        const box = wrapBox.current;
        const target = slot.current;
        if (!box || !target) return resolve();
        box.measureInWindow((bx, by) => {
          target.measureInWindow((sx, sy, sw, sh) => {
            from.value = {
              x: bx + spot.x * k - (sx + sw / 2),
              y: by + spot.y * k - (sy + sh / 2),
              scale: (spot.width * k) / cardWidth,
              rotate: spot.rotate,
            };
            resolve();
          });
        });
      });
    });

  /** La révélation (k06), au bout de l'ouverture ou d'un toucher qui y va. */
  const finish = () => {
    const result = drawnRef.current;
    if (!result || phaseRef.current === 'revealed') return;
    skipped.current = true;
    clearTimers();
    for (const value of [open, rise, away, stage, flip, controls]) cancelAnimation(value);
    open.value = 2;
    rise.value = 1;
    controls.value = 0;
    setPhase('revealed');
    successFeedback();
    const fade = timingConfig({ duration: OPENING_MS.fadeReduced, curve: 'standard' });
    if (reduced) {
      // Un fondu de l'emballage vers le recto, à la même place (k07).
      away.value = withTiming(1, fade);
      stage.value = 1;
      flip.value = 1;
      shown.value = withTiming(1, fade);
    } else {
      away.value = 1;
      stage.value = 1;
      flip.value = 1;
      shown.value = withTiming(1, timingConfig({ duration: OPENING_MS.reveal, curve: 'standard' }));
      if (result.reveal.confetti && motion.confetti) setConfetti(true);
    }
  };

  const skip = () => {
    const now = phaseRef.current;
    if (now !== 'opening' && now !== 'back' && now !== 'flip') return;
    skipped.current = true;
    finish();
  };

  const seeInAlbum = async () => {
    const result = drawnRef.current;
    if (!result || leaving) return;
    setLeaving(true);
    // La boîte s'ouvre sur l'album relu, où la vignette est « Nouvelle ».
    await Promise.race([
      result.refreshed,
      new Promise((resolve) => setTimeout(resolve, REFRESH_WAIT_MS)),
    ]);
    router.replace({ pathname: '/album/[seriesId]', params: { seriesId: result.series.id } });
  };

  useAnnouncement(phase === 'revealed' ? drawn?.reveal.announcement : null);

  // ─── Les styles ───

  const headingStyle = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  const controlsStyle = useAnimatedStyle(() => ({ opacity: controls.value }));
  const hintStyle = useAnimatedStyle(() => ({ opacity: blink.value }));
  const passStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stage.value * 2) * (1 - shown.value),
  }));
  const flightStyle = useAnimatedStyle(() => {
    const t = stage.value;
    const f = from.value;
    return {
      opacity: reduced ? shown.value : t > 0.001 ? 1 : 0,
      transform: [
        { translateX: f.x * (1 - t) },
        { translateY: f.y * (1 - t) },
        { rotate: `${f.rotate * (1 - t)}deg` },
        { scale: f.scale + (1 - f.scale) * t },
      ],
    };
  });
  const backFace = useAnimatedStyle(() => ({
    opacity: flip.value < 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${flip.value * 180}deg` }],
  }));
  const frontFace = useAnimatedStyle(() => ({
    opacity: flip.value >= 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${flip.value * 180 - 180}deg` }],
  }));
  const revealStyle = useAnimatedStyle(() => ({ opacity: shown.value }));

  const opening = phase === 'opening' || phase === 'back' || phase === 'flip';
  const before = phase === 'idle' || phase === 'holding';
  const random = isRandomCapsule(capsule.origin);
  const bottom = insets.bottom + 12;

  const back = drawn ? (
    <Vignette
      vignette={drawn.vignette}
      series={{ name: drawn.series.name, size: drawn.series.size }}
      width={cardWidth}
      side="dos"
      hidden
    />
  ) : null;
  // Le même dos, à la taille de sa place dans l'emballage ouvert.
  const backInWrap = drawn ? (
    <Vignette
      vignette={drawn.vignette}
      series={{ name: drawn.series.name, size: drawn.series.size }}
      width={spot.width * k}
      side="dos"
      hidden
      still
    />
  ) : null;

  return (
    <Screen tone="brand">
      <TopBar transparent onClose={close} closeLabel="Fermer" />
      <View style={{ flex: 1 }}>
        {/* L'emballage (k03, k04, k05). */}
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents={before ? 'box-none' : 'none'}
          importantForAccessibility={phase === 'revealed' ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={phase === 'revealed'}
        >
          <View style={{ flex: 1, paddingTop: 8, paddingBottom: bottom }}>
            <Animated.View
              style={[{ paddingHorizontal: 20, alignItems: 'center', gap: 4 }, headingStyle]}
            >
              <Text variant="eyebrow" color="text-secondary" style={{ textAlign: 'center' }}>
                {heading.eyebrow}
              </Text>
              <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
                {heading.title}
              </Text>
            </Animated.View>

            <View
              style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingTop: 16 }}
              onLayout={(event) => {
                const { width, height } = event.nativeEvent.layout;
                setRoom({ width, height: height - 16 });
              }}
            >
              <Pressable
                accessible
                accessibilityRole="image"
                accessibilityLabel={wrapAccessibilityLabel(capsule.origin, wrap)}
                onPressIn={startHold}
                onPressOut={releaseHold}
                disabled={!before}
                accessibilityState={{ disabled: !before }}
              >
                <View ref={wrapBox} collapsable={false}>
                  <AnimatedCapsuleWrap
                    wrap={wrap}
                    origin={capsule.origin}
                    size={wrapSize}
                    motion={wrapMotion}
                    reduced={reduced}
                    card={backInWrap}
                  />
                </View>
              </Pressable>
            </View>

            <Animated.View style={[{ paddingHorizontal: 20, gap: 12 }, controlsStyle]}>
              <Animated.View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingTop: 12,
                  },
                  hintStyle,
                ]}
              >
                <Svg width={20} height={20} viewBox="0 0 256 256">
                  <Path d={HAND_TAP} fill={colors['text-primary']} />
                </Svg>
                <Text variant="label-m">
                  {phase === 'holding' ? HOLD_HINT.holding : HOLD_HINT.idle}
                </Text>
              </Animated.View>

              {heading.contains ? (
                <Text variant="subhead" style={{ textAlign: 'center' }}>
                  {heading.contains}
                </Text>
              ) : random ? (
                <View style={{ alignItems: 'center', gap: 2 }}>
                  <CapsuleOdds odds={odds} align="center" />
                  <TextLink align="center" label={ODDS_LINK} onPress={() => setOddsShown(true)} />
                </View>
              ) : null}

              <Button
                variant="on-brand"
                block
                label="Ouvrir"
                onPress={() => void openNow()}
                disabled={!before}
                loading={phase === 'opening' && drawn === null}
              />
            </Animated.View>
          </View>
        </View>

        {/* La révélation (k05-dos, k06). Sa vue porte `pointerEvents` : la
            ScrollView d'Android l'ignore et, posée sur l'emballage, prenait
            tous ses touchers (recette du lot 6, Pixel 8). */}
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents={phase === 'revealed' ? 'auto' : 'none'}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              alignItems: 'center',
              paddingTop: 8,
              paddingBottom: bottom,
              paddingHorizontal: 20,
            }}
            scrollEnabled={phase === 'revealed'}
            accessibilityElementsHidden={phase !== 'revealed'}
            importantForAccessibility={phase === 'revealed' ? 'auto' : 'no-hide-descendants'}
          >
            <Animated.View style={[{ marginBottom: 14, zIndex: 1 }, revealStyle]}>
              {drawn ? (
                <Sticker label={drawn.reveal.badge} tone={drawn.reveal.badgeTone} tilt={-4} />
              ) : null}
            </Animated.View>

            <View
              ref={slot}
              collapsable={false}
              style={{ width: cardWidth, height: cardHeight }}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              {drawn ? (
                <Animated.View style={[StyleSheet.absoluteFill, flightStyle]}>
                  {reduced ? null : (
                    <Animated.View
                      style={[StyleSheet.absoluteFill, { backfaceVisibility: 'hidden' }, backFace]}
                    >
                      {back}
                    </Animated.View>
                  )}
                  <Animated.View
                    style={[StyleSheet.absoluteFill, { backfaceVisibility: 'hidden' }, frontFace]}
                  >
                    <Vignette
                      vignette={drawn.vignette}
                      series={{ name: drawn.series.name, size: drawn.series.size }}
                      width={cardWidth}
                      still={reduced}
                      hidden
                    />
                  </Animated.View>
                </Animated.View>
              ) : null}
            </View>

            <Animated.View
              style={[{ alignItems: 'center', gap: 6, marginTop: 20, maxWidth: 360 }, revealStyle]}
            >
              {drawn ? (
                <>
                  <Text
                    variant="title-1"
                    accessibilityRole="header"
                    style={{ textAlign: 'center' }}
                  >
                    {drawn.reveal.name}
                  </Text>
                  <Text variant="body-l" style={{ textAlign: 'center' }}>
                    {drawn.reveal.seriesLine}
                  </Text>
                  {reduced ? (
                    <RarityPill rarity={drawn.vignette.rarity} style={{ alignSelf: 'center' }} />
                  ) : null}
                  {drawn.reveal.note ? (
                    <Text variant="subhead" color="text-secondary" style={{ textAlign: 'center' }}>
                      {drawn.reveal.note}
                    </Text>
                  ) : null}
                </>
              ) : null}
            </Animated.View>

            <Animated.View style={[{ alignSelf: 'stretch', marginTop: 28 }, revealStyle]}>
              <Button
                variant="on-brand"
                block
                label="Voir dans l’album"
                onPress={() => void seeInAlbum()}
                loading={leaving}
              />
            </Animated.View>
          </ScrollView>
        </View>

        {/* Un toucher pendant l'ouverture va à la fin. */}
        {opening ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={skip}
            accessibilityRole="button"
            accessibilityLabel="Passer l’ouverture"
          >
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: bottom + 14,
                  alignItems: 'center',
                },
                passStyle,
              ]}
            >
              <Text variant="label-m" color="text-secondary">
                Touche pour passer
              </Text>
            </Animated.View>
          </Pressable>
        ) : null}

        {confetti ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Confetti onDone={() => setConfetti(false)} />
          </View>
        ) : null}
      </View>

      <CapsuleOddsSheet
        visible={oddsShown}
        catalogue={catalogue}
        odds={odds}
        onClose={() => setOddsShown(false)}
      />
    </Screen>
  );
}
