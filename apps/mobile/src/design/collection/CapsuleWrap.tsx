import { useEffect, type ReactNode } from 'react';
import { Text as RNText, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  type AnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { CAPSULE_LOOKS, type CapsuleWrapKind } from '@/lib/capsules';
import { useTheme } from '../theme';
import { palette } from '../tokens';
import { fontFamilyOf } from '../type';
import {
  CAPSULE_PICTOS,
  CAPSULE_VIEWBOX,
  CARD_RATIO,
  CARD_SPOT,
  CLOTH,
  CLOTH_CARD,
  CLOTH_FOLDS,
  CLOTH_OPEN1,
  CLOTH_OPEN2,
  CLOTH_OPEN2_HEM,
  COLLAR,
  DOME,
  DOME_ORIGIN,
  DOME_POSES,
  DOME_SHADE,
  EARS,
  FILM_GLINTS,
  FILM_HALVES,
  FILM_LINES,
  FILM_SCALE,
  FUROSHIKI_TAG,
  GRAINS,
  GROUND,
  HINT_CARD,
  HOLD_TILT,
  KNOT,
  NORI,
  ONIGIRI_STICKER,
  OPEN_LINES,
  PULL_LINES,
  REST,
  RICE,
  RIDGES,
  RING,
  RING_LENGTH,
  SHELL,
  SHELL_GLINT,
  SHELL_SHADE,
  STICKER,
  STICKER_SPLIT,
  STRAND,
  STRIP,
  TAB,
  TABS,
  TAG_STRING,
  TREMBLE,
  UNSCREW_LINES,
  UNTIE_LINES,
  earPath,
  tintTones,
  type Ear,
  type StickerSpot,
  type WrapPose,
} from './capsule-geometry';

/**
 * Les trois emballages d'une capsule, chantier 44 (D14 du design, lot 4) : la
 * capsule de distributeur, le furoshiki et l'onigiri 1-2-3, dessinés d'après
 * `capsule.js` du design, en calques que Reanimated bouge sur le fil de
 * l'interface. Décoratifs : qui les pose dit au lecteur d'écran ce qu'ils
 * sont (« Capsule de la semaine, emballage furoshiki »).
 *
 * Un emballage se lit d'une valeur, `open`, de 0 (fermé) à 2 (ouvert) : 1 est
 * le premier temps (dévissé, dénoué, languette tirée). Chaque calque en tire
 * sa pose ou son opacité ; les états du design (`closed`, `open1`, `open2`)
 * en sont les points fixes. L'appui (`hold`, l'anneau ; `holding`, penché),
 * le tremblement, le gigotement et l'arrivée se posent par-dessus.
 *
 * Le mot de l'autocollant et les chiffres des languettes sont des textes de
 * React Native posés par-dessus, dans la police de l'app : `react-native-svg`
 * ne la garantit pas sous Android. Ils ne grandissent pas avec le texte du
 * système : c'est un dessin.
 */

/** Les valeurs qui font bouger un emballage, partagées avec l'écran d'ouverture. */
export type WrapMotion = {
  /** L'arrivée, de 0 à 1 (480 ms, `pop`, qui dépasse un peu : il rebondit). */
  enter: SharedValue<number>;
  /** L'anneau de l'appui, de 0 à 1. */
  hold: SharedValue<number>;
  /** Penché par l'appui, de 0 à 1 ; l'anneau se montre avec. */
  holding: SharedValue<number>;
  /** Le tremblement de l'appui, de -1 à 1. */
  shake: SharedValue<number>;
  /** Le gigotement d'un toucher bref, de -1 à 1. */
  wiggle: SharedValue<number>;
  /** De 0, fermé, à 2, ouvert. */
  open: SharedValue<number>;
  /** La vignette sort de l'emballage, de 0 à 1. */
  rise: SharedValue<number>;
  /** La vignette s'envole : l'emballage s'efface, de 0 à 1. */
  away: SharedValue<number>;
};

export type CapsuleWrapProps = {
  /** La capsule de distributeur par défaut : la seule montrée avant l'ouverture. */
  wrap?: CapsuleWrapKind;
  origin: CapsuleOrigin;
  /** Au repos ; l'appui, avec `progress` ; les deux temps de l'ouverture. */
  state?: 'closed' | 'hold' | 'open1' | 'open2';
  /** L'anneau de l'appui, de 0 à 1. */
  progress?: number;
  /** Le côté, en points ; le dessin est carré. */
  size: number;
  /** Le dos de la vignette, posé dans l'emballage ouvert (`open2`). */
  card?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Un emballage immobile, dans l'un de ses états : l'album, le catalogue de développement. */
export function CapsuleWrap({
  wrap = 'capsule',
  origin,
  state = 'closed',
  progress = 0,
  size,
  card,
  style,
}: CapsuleWrapProps) {
  const enter = useSharedValue(1);
  const hold = useSharedValue(0);
  const holding = useSharedValue(0);
  const shake = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const open = useSharedValue(0);
  const rise = useSharedValue(0);
  const away = useSharedValue(0);
  useEffect(() => {
    hold.value = state === 'hold' ? progress : 0;
    holding.value = state === 'hold' ? 1 : 0;
    open.value = state === 'open1' ? 1 : state === 'open2' ? 2 : 0;
    rise.value = state === 'open2' ? 1 : 0;
  }, [state, progress, hold, holding, open, rise]);
  return (
    <AnimatedCapsuleWrap
      wrap={wrap}
      origin={origin}
      size={size}
      card={card}
      motion={{ enter, hold, holding, shake, wiggle, open, rise, away }}
      reduced={false}
      style={style}
    />
  );
}

export type AnimatedCapsuleWrapProps = {
  wrap: CapsuleWrapKind;
  origin: CapsuleOrigin;
  size: number;
  motion: WrapMotion;
  /** « Réduire les animations » : ni chute, ni penché, ni tremblement (k07). */
  reduced: boolean;
  /** Le dos de la vignette, à sa place dans l'emballage ouvert. */
  card?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const INK = palette['nori-900'];
const RICE_0 = palette['rice-0'];

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

const mixPose = (a: WrapPose, b: WrapPose, t: number): WrapPose => {
  'worklet';
  return {
    tx: a.tx + (b.tx - a.tx) * t,
    ty: a.ty + (b.ty - a.ty) * t,
    rotate: a.rotate + (b.rotate - a.rotate) * t,
    scale: a.scale + (b.scale - a.scale) * t,
  };
};

const poseTransform = (pose: WrapPose, k: number) => {
  'worklet';
  return [
    { translateX: pose.tx * k },
    { translateY: pose.ty * k },
    { rotate: `${pose.rotate}deg` },
    { scale: pose.scale },
  ];
};

/** Un emballage qui bouge : l'écran d'ouverture lui passe ses valeurs. */
export function AnimatedCapsuleWrap({
  wrap,
  origin,
  size,
  motion,
  reduced,
  card,
  style,
}: AnimatedCapsuleWrapProps) {
  const k = size / CAPSULE_VIEWBOX;
  const { enter, holding, shake, wiggle, open, away } = motion;
  const tilt = HOLD_TILT[wrap];

  // Tout l'emballage s'efface quand la vignette s'envole.
  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01(away.value * 2.5) }));
  // L'arrivée, le penché de l'appui, le tremblement et le gigotement.
  const bodyStyle = useAnimatedStyle(() => {
    const e = enter.value;
    const angle = reduced
      ? 0
      : holding.value * (1 - clamp01(open.value * 3)) * tilt.rotate +
        shake.value * 1.2 +
        wiggle.value * 6;
    return {
      opacity: reduced ? e : clamp01(e * 4),
      transform: [{ translateY: reduced ? 0 : (1 - e) * -70 * k }, { rotate: `${angle}deg` }],
    };
  });

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[{ width: size, height: size }, style, rootStyle]}
    >
      <HoldRing size={size} motion={motion} />
      <Ground wrap={wrap} size={size} motion={motion} />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [tilt.x * k, tilt.y * k, 0] },
          bodyStyle,
        ]}
      >
        {wrap === 'furoshiki' ? (
          <Furoshiki origin={origin} size={size} motion={motion} card={card} />
        ) : wrap === 'onigiri' ? (
          <Onigiri origin={origin} size={size} motion={motion} card={card} />
        ) : (
          <Capsule origin={origin} size={size} motion={motion} card={card} />
        )}
      </Animated.View>
      <Tremble wrap={wrap} size={size} motion={motion} reduced={reduced} />
    </Animated.View>
  );
}

type PartProps = { origin: CapsuleOrigin; size: number; motion: WrapMotion; card?: ReactNode };

// ─── Ce qui est commun ───────────────────────────────────────────────────

/** Un calque de dessin, dans le viewBox de l'emballage. */
function Layer({
  size,
  pivot,
  style,
  children,
}: {
  size: number;
  /** Le pivot de sa pose, en unités du viewBox. */
  pivot?: { x: number; y: number };
  style?: StyleProp<AnimatedStyle<ViewStyle>>;
  children: ReactNode;
}) {
  const k = size / CAPSULE_VIEWBOX;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        pivot ? { transformOrigin: [pivot.x * k, pivot.y * k, 0] } : null,
        style,
      ]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${CAPSULE_VIEWBOX} ${CAPSULE_VIEWBOX}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** L'anneau de l'appui : la piste, puis ce qui est rempli, depuis midi. */
function HoldRing({ size, motion }: { size: number; motion: WrapMotion }) {
  const { colors } = useTheme();
  const { hold, holding, open } = motion;
  const style = useAnimatedStyle(() => ({
    opacity: holding.value * (1 - clamp01(open.value * 4)),
  }));
  const props = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - clamp01(hold.value)),
    strokeOpacity: hold.value > 0.005 ? 1 : 0,
  }));
  return (
    <Layer size={size} style={style}>
      <Circle
        cx={RING.cx}
        cy={RING.cy}
        r={RING.r}
        fill="none"
        stroke={colors['hold-track']}
        strokeWidth={RING.width}
      />
      <G transform={`rotate(-90 ${RING.cx} ${RING.cy})`}>
        <AnimatedCircle
          cx={RING.cx}
          cy={RING.cy}
          r={RING.r}
          fill="none"
          stroke={colors['hold-ring']}
          strokeWidth={RING.width}
          strokeLinecap="round"
          strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
          animatedProps={props}
        />
      </G>
    </Layer>
  );
}

/** L'ombre au sol : elle se resserre pendant l'appui, s'élargit à l'ouverture. */
function Ground({
  wrap,
  size,
  motion,
}: {
  wrap: CapsuleWrapKind;
  size: number;
  motion: WrapMotion;
}) {
  const g = GROUND[wrap];
  const k = size / CAPSULE_VIEWBOX;
  const middle: number = wrap === 'furoshiki' ? 70 : g.closed;
  const { enter, holding, open } = motion;
  const style = useAnimatedStyle(() => {
    const o = open.value;
    const rx =
      o > 0.001
        ? interpolate(o, [0, 1, 2], [g.closed, middle, g.open], Extrapolation.CLAMP)
        : g.closed + (g.hold - g.closed) * holding.value;
    const dy = interpolate(o, [1, 2], [0, g.openCy - g.cy], Extrapolation.CLAMP);
    return {
      opacity: clamp01(enter.value),
      transform: [{ translateY: dy * k }, { scaleX: rx / g.closed }],
    };
  });
  return (
    <Layer size={size} pivot={{ x: 120, y: g.cy }} style={style}>
      <Ellipse cx={120} cy={g.cy} rx={g.closed} ry={6} fill={INK} fillOpacity={g.opacity} />
    </Layer>
  );
}

/** Le tremblement de l'appui, ou la tension du nœud, de part et d'autre. */
function Tremble({
  wrap,
  size,
  motion,
  reduced,
}: {
  wrap: CapsuleWrapKind;
  size: number;
  motion: WrapMotion;
  reduced: boolean;
}) {
  const { holding, open } = motion;
  const style = useAnimatedStyle(() => ({
    opacity: reduced ? 0 : holding.value * (1 - clamp01(open.value * 4)),
  }));
  return (
    <Layer size={size} style={style}>
      {(wrap === 'furoshiki' ? PULL_LINES : TREMBLE).map((d) => (
        <InkLine key={d} d={d} />
      ))}
    </Layer>
  );
}

function InkLine({ d, width = 5 }: { d: string; width?: number }) {
  return (
    <Path
      d={d}
      fill="none"
      stroke={INK}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Une opacité qui suit l'ouverture. */
function useOpenOpacity(open: SharedValue<number>, input: number[], output: number[]) {
  return useAnimatedStyle(() => ({
    opacity: interpolate(open.value, input, output, Extrapolation.CLAMP),
  }));
}

/**
 * Le dos de la vignette, à sa place dans l'emballage ouvert : il monte de
 * `from` unités en sortant, et s'éteint quand l'écran le fait s'envoler.
 */
function CardSlot({
  spot,
  size,
  motion,
  from,
  children,
}: {
  spot: { x: number; y: number; width: number; rotate: number };
  size: number;
  motion: WrapMotion;
  from: number;
  children?: ReactNode;
}) {
  const k = size / CAPSULE_VIEWBOX;
  const { rise, away } = motion;
  const style = useAnimatedStyle(() => ({
    opacity: away.value > 0.001 ? 0 : clamp01(rise.value * 3),
    transform: [{ translateY: (1 - rise.value) * from * k }, { rotate: `${spot.rotate}deg` }],
  }));
  if (!children) return null;
  const width = spot.width * k;
  const height = width * CARD_RATIO;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: spot.x * k - width / 2,
          top: spot.y * k - height / 2,
          width,
          height,
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ─── La capsule de distributeur ─────────────────────────────────────────

function Capsule({ origin, size, motion, card }: PartProps) {
  const tone = tintTones(CAPSULE_LOOKS[origin].tint);
  const light = palette[tone.light];
  const mid = palette[tone.mid];
  const dark = palette[tone.dark];
  const k = size / CAPSULE_VIEWBOX;
  const { open } = motion;

  const hint = useOpenOpacity(open, [1, 1.3], [1, 0]);
  const unscrew = useOpenOpacity(open, [0.4, 1, 1.3], [0, 1, 0]);
  const burst = useOpenOpacity(open, [1.5, 2], [0, 1]);
  const dome = useAnimatedStyle(() => {
    const o = open.value;
    const pose =
      o <= 1
        ? mixPose(REST, DOME_POSES.open1, clamp01(o))
        : mixPose(DOME_POSES.open1, DOME_POSES.open2, clamp01(o - 1));
    return { transform: poseTransform(pose, k) };
  });

  return (
    <>
      <Layer size={size} style={hint}>
        <Defs>
          <Pattern id="capsule-pois" width={7} height={7} patternUnits="userSpaceOnUse">
            <Circle cx={3.5} cy={3.5} r={1.4} fill={palette['yolk-300']} />
          </Pattern>
        </Defs>
        <G transform={`rotate(${HINT_CARD.rotate} 120 80)`}>
          <Rect
            x={HINT_CARD.x}
            y={HINT_CARD.y}
            width={HINT_CARD.width}
            height={HINT_CARD.height}
            rx={HINT_CARD.rx}
            fill={palette['yolk-500']}
            stroke={INK}
            strokeWidth={3}
          />
          <Rect
            x={HINT_CARD.x}
            y={HINT_CARD.y}
            width={HINT_CARD.width}
            height={HINT_CARD.height}
            rx={HINT_CARD.rx}
            fill="url(#capsule-pois)"
          />
          <Circle cx={120} cy={66} r={11} fill={INK} />
          <Circle cx={120} cy={66} r={4.5} fill={palette['yolk-300']} />
        </G>
      </Layer>
      <CardSlot spot={CARD_SPOT.capsule} size={size} motion={motion} from={50}>
        {card}
      </CardSlot>
      <Layer size={size}>
        <Path d={SHELL} fill={light} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <Path
          d={SHELL_SHADE}
          fill="none"
          stroke={mid}
          strokeWidth={9}
          strokeLinecap="round"
          opacity={0.55}
        />
        <Path
          d={SHELL_GLINT}
          fill="none"
          stroke={RICE_0}
          strokeWidth={6}
          strokeLinecap="round"
          opacity={0.6}
        />
        <Rect {...COLLAR} fill={mid} stroke={INK} strokeWidth={4} />
        {RIDGES.map((d) => (
          <Path
            key={d}
            d={d}
            stroke={dark}
            strokeWidth={2.5}
            strokeLinecap="round"
            opacity={0.75}
          />
        ))}
      </Layer>
      <WrapSticker origin={origin} k={k} spot={STICKER} />
      <Layer size={size} pivot={DOME_ORIGIN} style={dome}>
        <Path d={DOME} fill={RICE_0} fillOpacity={0.42} />
        <Path
          d={DOME}
          fill={light}
          fillOpacity={0.22}
          stroke={INK}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <Path
          d={DOME_SHADE}
          fill="none"
          stroke={mid}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.5}
        />
        <Ellipse
          cx={91}
          cy={58}
          rx={8}
          ry={18}
          transform="rotate(-30 91 58)"
          fill={RICE_0}
          opacity={0.92}
        />
        <Circle cx={105} cy={38} r={4} fill={RICE_0} opacity={0.92} />
      </Layer>
      <Layer size={size} style={unscrew}>
        {UNSCREW_LINES.map((d) => (
          <InkLine key={d} d={d} />
        ))}
      </Layer>
      <Layer size={size} style={burst}>
        {OPEN_LINES.map((d) => (
          <InkLine key={d} d={d} />
        ))}
      </Layer>
    </>
  );
}

// ─── Le furoshiki ───────────────────────────────────────────────────────

/** Le tissu à pois : sa teinte, son trait, puis les pois de riz par-dessus. */
function Cloth({ d, light, transform }: { d: string; light: string; transform?: string }) {
  return (
    <G transform={transform}>
      <Path d={d} fill={light} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <Path d={d} fill="url(#furoshiki-pois)" />
    </G>
  );
}

function ClothDots() {
  return (
    <Defs>
      <Pattern id="furoshiki-pois" width={12} height={12} patternUnits="userSpaceOnUse">
        <Circle cx={6} cy={6} r={2.3} fill={RICE_0} fillOpacity={0.85} />
      </Pattern>
    </Defs>
  );
}

function Ears({ ears, light }: { ears: readonly Ear[]; light: string }) {
  return (
    <>
      {ears.map((ear) => (
        <Cloth
          key={`${ear.cx}-${ear.cy}`}
          d={earPath(ear.cx, ear.cy, ear.rx, ear.ry)}
          light={light}
          transform={ear.mirrored ? `translate(${2 * ear.cx} 0) scale(-1 1)` : undefined}
        />
      ))}
    </>
  );
}

function Furoshiki({ origin, size, motion, card }: PartProps) {
  const tone = tintTones(CAPSULE_LOOKS[origin].tint);
  const light = palette[tone.light];
  const mid = palette[tone.mid];
  const k = size / CAPSULE_VIEWBOX;
  const { open, holding } = motion;

  // Noué, puis ouvert par le haut (open1), puis à plat (open2), en fondus.
  const tied = useOpenOpacity(open, [0.15, 0.6], [1, 0]);
  const half = useOpenOpacity(open, [0.15, 0.6, 1.15, 1.5], [0, 1, 1, 0]);
  const flat = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [1.15, 1.5], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(open.value, [1, 2], [0.88, 1], Extrapolation.CLAMP) }],
  }));
  const restEars = useAnimatedStyle(() => ({
    opacity:
      interpolate(open.value, [0.15, 0.6], [1, 0], Extrapolation.CLAMP) * (1 - holding.value),
  }));
  const pulledEars = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0.15, 0.6], [1, 0], Extrapolation.CLAMP) * holding.value,
  }));

  return (
    <>
      <Layer size={size} style={tied}>
        <ClothDots />
        <Cloth d={CLOTH} light={light} />
        {CLOTH_FOLDS.map((d) => (
          <Path
            key={d}
            d={d}
            fill="none"
            stroke={INK}
            strokeOpacity={0.22}
            strokeWidth={3}
            strokeLinecap="round"
          />
        ))}
      </Layer>
      <Layer size={size} style={restEars}>
        <ClothDots />
        <Ears ears={EARS.closed} light={light} />
      </Layer>
      <Layer size={size} style={pulledEars}>
        <ClothDots />
        <Ears ears={EARS.hold} light={light} />
      </Layer>
      <Layer size={size} style={tied}>
        <Circle cx={KNOT.cx} cy={KNOT.cy} r={KNOT.r} fill={mid} stroke={INK} strokeWidth={4} />
        <Path d={TAG_STRING} fill="none" stroke={INK} strokeWidth={2.5} />
      </Layer>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, tied]}>
        <WrapSticker origin={origin} k={k} spot={FUROSHIKI_TAG.closed} />
      </Animated.View>

      <Layer size={size} style={half}>
        <ClothDots />
        <Cloth d={CLOTH_OPEN1} light={light} />
        <G transform={`rotate(${CLOTH_CARD.rotate} 120 120)`}>
          <Rect
            x={CLOTH_CARD.x}
            y={CLOTH_CARD.y}
            width={CLOTH_CARD.width}
            height={CLOTH_CARD.height}
            rx={CLOTH_CARD.rx}
            fill={palette['yolk-500']}
            stroke={INK}
            strokeWidth={3}
          />
        </G>
        <Ears ears={EARS.open1} light={light} />
        {UNTIE_LINES.map((d) => (
          <InkLine key={d} d={d} />
        ))}
      </Layer>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, half]}>
        <WrapSticker origin={origin} k={k} spot={FUROSHIKI_TAG.open1} />
      </Animated.View>

      <Layer size={size} pivot={{ x: 120, y: 152 }} style={flat}>
        <ClothDots />
        <Cloth d={CLOTH_OPEN2} light={light} />
        <Path d={CLOTH_OPEN2_HEM} fill="none" stroke={INK} strokeOpacity={0.22} strokeWidth={3} />
      </Layer>
      <CardSlot spot={CARD_SPOT.furoshiki} size={size} motion={motion} from={24}>
        {card}
      </CardSlot>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, flat]}>
        <WrapSticker origin={origin} k={k} spot={FUROSHIKI_TAG.open2} />
      </Animated.View>
    </>
  );
}

// ─── L'onigiri 1-2-3 ────────────────────────────────────────────────────

function Film() {
  return (
    <>
      <Path
        d={RICE}
        transform={`translate(${FILM_SCALE.x} ${FILM_SCALE.y}) scale(${FILM_SCALE.scale}) translate(${-FILM_SCALE.x} ${-FILM_SCALE.y})`}
        fill={RICE_0}
        fillOpacity={0.32}
        stroke={INK}
        strokeOpacity={0.5}
        strokeWidth={3}
      />
      {FILM_GLINTS.map((d) => (
        <Path key={d} d={d} stroke={RICE_0} strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      ))}
    </>
  );
}

/**
 * La pose d'une moitié du film : la gauche part au 2, la droite au 3.
 * `shift` écarte en plus les deux moitiés de l'autocollant quand la
 * languette 1 fend le film.
 */
function useFilmHalf(open: SharedValue<number>, side: 'left' | 'right', k: number, shift = 0) {
  const { pose } = FILM_HALVES[side];
  const [from, to] = side === 'left' ? [1, 1.5] : [1.5, 2];
  const sign = side === 'left' ? -1 : 1;
  return useAnimatedStyle(() => {
    const o = open.value;
    const p = mixPose(REST, pose, clamp01((o - from) / (to - from)));
    const split = shift * sign * clamp01((o - 0.3) / 0.7);
    return { transform: poseTransform({ ...p, tx: p.tx + split }, k) };
  });
}

function Onigiri({ origin, size, motion, card }: PartProps) {
  const k = size / CAPSULE_VIEWBOX;
  const { open } = motion;

  const leftFilm = useFilmHalf(open, 'left', k);
  const rightFilm = useFilmHalf(open, 'right', k);
  const leftSticker = useFilmHalf(open, 'left', k, STICKER_SPLIT);
  const rightSticker = useFilmHalf(open, 'right', k, STICKER_SPLIT);
  const strip = useAnimatedStyle(() => ({
    opacity: open.value >= 0.99 ? 0 : 1,
    transform: [{ scaleY: 1 - clamp01(open.value) }],
  }));
  const strand = useOpenOpacity(open, [0.5, 1, 1.2, 1.5], [0, 1, 1, 0]);
  const leftLine = useOpenOpacity(open, [1.25, 1.5], [0, 1]);
  const rightLine = useOpenOpacity(open, [1.75, 2], [0, 1]);
  const half = 120 * k;
  const sticker = <WrapSticker origin={origin} k={k} spot={ONIGIRI_STICKER} />;

  return (
    <>
      {/* La vignette sort de derrière le riz, comme une garniture. */}
      <CardSlot spot={CARD_SPOT.onigiri} size={size} motion={motion} from={70}>
        {card}
      </CardSlot>
      <Layer size={size}>
        <Defs>
          <ClipPath id="onigiri-riz">
            <Path d={RICE} />
          </ClipPath>
        </Defs>
        <Path d={RICE} fill={RICE_0} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        {GRAINS.map(([x, y, r]) => (
          <Ellipse
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            rx={5}
            ry={2.6}
            transform={`rotate(${r} ${x} ${y})`}
            fill={palette['rice-300']}
          />
        ))}
        <G clipPath="url(#onigiri-riz)">
          <Rect x={NORI.x} y={NORI.y} width={NORI.width} height={NORI.height} fill={INK} />
        </G>
      </Layer>
      <Layer size={size} pivot={FILM_HALVES.left.origin} style={leftFilm}>
        <Defs>
          <ClipPath id="film-gauche">
            <Rect x={0} y={0} width={120} height={240} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#film-gauche)">
          <Film />
        </G>
      </Layer>
      <Layer size={size} pivot={FILM_HALVES.right.origin} style={rightFilm}>
        <Defs>
          <ClipPath id="film-droite">
            <Rect x={120} y={0} width={120} height={240} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#film-droite)">
          <Film />
        </G>
      </Layer>
      <Layer size={size} pivot={{ x: 120, y: STRIP.y + STRIP.height }} style={strip}>
        <Rect
          x={STRIP.x}
          y={STRIP.y}
          width={STRIP.width}
          height={STRIP.height}
          rx={STRIP.rx}
          fill={palette['ume-500']}
          stroke={INK}
          strokeWidth={2}
        />
      </Layer>
      <Layer size={size} style={strand}>
        <Path
          d={STRAND}
          fill="none"
          stroke={palette['ume-500']}
          strokeWidth={10}
          strokeLinecap="round"
        />
        <Path d={STRAND} fill="none" stroke={INK} strokeWidth={2} />
      </Layer>
      {/* L'autocollant se déchire en deux et part avec le film. */}
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', left: 0, top: 0, width: half, height: size, overflow: 'hidden' },
          { transformOrigin: [FILM_HALVES.left.origin.x * k, FILM_HALVES.left.origin.y * k, 0] },
          leftSticker,
        ]}
      >
        {sticker}
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: half,
            top: 0,
            width: half,
            height: size,
            overflow: 'hidden',
          },
          {
            transformOrigin: [
              FILM_HALVES.right.origin.x * k - half,
              FILM_HALVES.right.origin.y * k,
              0,
            ],
          },
          rightSticker,
        ]}
      >
        <View style={{ position: 'absolute', left: -half, top: 0, width: size, height: size }}>
          {sticker}
        </View>
      </Animated.View>
      <Layer size={size} style={leftLine}>
        <InkLine d={FILM_LINES.left} />
      </Layer>
      <Layer size={size} style={rightLine}>
        <InkLine d={FILM_LINES.right} />
      </Layer>
      <OnigiriTab n="1" k={k} open={open} span={[0, 1]} fade={[1, 1.3]} />
      <OnigiriTab n="2" k={k} open={open} span={[1, 1.5]} />
      <OnigiriTab n="3" k={k} open={open} span={[1.5, 2]} />
    </>
  );
}

/** Une languette numérotée : la 1 descend fendre le film, la 2 et la 3 partent avec lui. */
function OnigiriTab({
  n,
  k,
  open,
  span,
  fade,
}: {
  n: '1' | '2' | '3';
  k: number;
  open: SharedValue<number>;
  span: [number, number];
  fade?: [number, number];
}) {
  const { from, to } = TABS[n];
  const outer = (TAB.r + TAB.stroke / 2) * 2 * k;
  const style = useAnimatedStyle(() => {
    const t = clamp01((open.value - span[0]) / (span[1] - span[0]));
    return {
      opacity: fade ? interpolate(open.value, fade, [1, 0], Extrapolation.CLAMP) : 1,
      transform: [
        { translateX: (from[0] + (to[0] - from[0]) * t) * k - outer / 2 },
        { translateY: (from[1] + (to[1] - from[1]) * t) * k - outer / 2 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          borderWidth: TAB.stroke * k,
          borderColor: INK,
          backgroundColor: RICE_0,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <RNText
        allowFontScaling={false}
        style={{
          fontFamily: fontFamilyOf('heading', 600),
          fontSize: TAB.font * k,
          lineHeight: (TAB.font + 2) * k,
          color: INK,
          includeFontPadding: false,
          textAlign: 'center',
        }}
      >
        {n}
      </RNText>
    </Animated.View>
  );
}

// ─── L'autocollant de provenance ────────────────────────────────────────

/**
 * L'autocollant, penché : le pictogramme et le mot ; noué au furoshiki, une
 * étiquette percée d'un trou.
 */
function WrapSticker({ origin, k, spot }: { origin: CapsuleOrigin; k: number; spot: StickerSpot }) {
  const look = CAPSULE_LOOKS[origin];
  // Le trait de 3 est à cheval sur le bord du dessin ; une bordure de React
  // Native est dedans : la boîte prend le demi-trait de chaque côté.
  const stroke = 3;
  const width = (STICKER.width + stroke) * k;
  const height = (STICKER.height + stroke) * k;
  const inset = spot.hole ? 14 : 10;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: spot.cx * k - width / 2,
        top: spot.cy * k - height / 2,
        width,
        height,
        borderRadius: (STICKER.rx + stroke / 2) * k,
        borderWidth: stroke * k,
        borderColor: INK,
        backgroundColor: RICE_0,
        transform: [{ rotate: `${spot.rotate}deg` }],
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: (inset - stroke / 2) * k,
        gap: 5 * k,
      }}
    >
      {spot.hole ? (
        <View
          style={{
            position: 'absolute',
            left: (7 - 2.6 - stroke / 2) * k,
            width: 5.2 * k,
            height: 5.2 * k,
            borderRadius: 2.6 * k,
            backgroundColor: INK,
          }}
        />
      ) : null}
      <Svg width={16 * k} height={16 * k} viewBox="0 0 256 256">
        <Path d={CAPSULE_PICTOS[look.picto]} fill={INK} />
      </Svg>
      <RNText
        allowFontScaling={false}
        numberOfLines={1}
        style={{
          // Une famille par graisse, sans `fontWeight` : Android ne choisit pas (D7).
          fontFamily: fontFamilyOf('heading', 600),
          fontSize: 12 * k,
          lineHeight: 14 * k,
          letterSpacing: 0.72 * k,
          color: INK,
          includeFontPadding: false,
        }}
      >
        {look.sticker.toUpperCase()}
      </RNText>
    </View>
  );
}
