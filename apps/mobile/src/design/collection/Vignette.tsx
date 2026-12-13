import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import {
  optimizedImageUrl,
  vignetteAccessibilityLabel,
  vignetteQuoteMeta,
  type CatalogueVignette,
  type VignetteSerial,
} from '@bento-pop/supabase-mobile/bento';
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';
import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import {
  Image,
  PixelRatio,
  Platform,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect } from 'react-native-svg';
import { displayAccentRoom } from '@/lib/display-title';
import { LANDING_URL } from '@/lib/landing-url';
import { upcomingEpisodeDate } from '@/lib/codes';
import { parisDayShortMonth } from '@/lib/paris-time';
import { PopyImage } from '../brand/PopyImage';
import { CURVE } from '../motion';
import { useTheme } from '../theme';
import { palette, type ColorToken } from '../tokens';
import { Text } from '../Text';
import { DISPLAY_CAP_MATCH, fontFamilyOf } from '../type';
import { useMotion } from '../useMotion';
import {
  CUTOUT_OUTLINE,
  EMPTY_PROVENANCE,
  GLINT,
  PICTO_VIEWBOX,
  RARITY_COLORS,
  RARITY_PICTOS,
  SCENE,
  VG,
  glintSchedule,
  hasGlint,
  hasRing,
  rarityLabel,
  ringColor,
  sceneHills,
  tintTones,
  vignetteHeight,
  vignetteLine,
  vignetteNumberLine,
  vignetteSerialLine,
  vignetteSeriesLine,
  vignetteUnit,
  type VignetteSide,
  type VignetteSize,
} from './vignette-geometry';

/** Largeur sur hauteur du logotype, 3 303 sur 761. */
const LOGO_RATIO = 3303 / 761;

/** Ce que la vignette imprime d'elle-même, tel que le catalogue le rend. */
export type VignetteArt = Pick<
  CatalogueVignette,
  | 'name'
  | 'number'
  | 'content'
  | 'popy'
  | 'imageUrl'
  | 'quoteText'
  | 'quoteEpisode'
  | 'quoteDate'
  | 'tint'
  | 'rarity'
  | 'provenance'
  | 'backText'
  | 'upcomingAt'
  | 'episodeCode'
  | 'event'
>;

export type VignetteProps = {
  vignette: VignetteArt;
  series: { name: string; size: number };
  /** En points ; la hauteur suit, 88 pour 63. */
  width: number;
  /** Le recto, le verso (v06), ou le dos anonyme d'un tirage. */
  side?: VignetteSide;
  /** M : l'art et l'étiquette ; S : l'art seul, le nom passe au lecteur d'écran. */
  size?: VignetteSize;
  /** Pas encore obtenue (D19 du design) : la silhouette, le numéro, la rareté, la provenance en M. */
  empty?: boolean;
  /** Le numéro d'une légendaire, frappé en sceau au recto (chantier 46). */
  serial?: VignetteSerial | null;
  /** Le reflet de la brillante immobile ; « réduire les animations » le fige aussi. */
  still?: boolean;
  /** Une image du paquet à la place de l'adresse de la photo ou de l'image 16:9 : le catalogue de dev. */
  imageSource?: ImageSource | number;
  /** Ses exemplaires et « Nouvelle », pour le lecteur d'écran seulement. */
  copies?: number;
  isNew?: boolean;
  /** Ce que lit le lecteur d'écran ; par défaut, tout ce que la vignette imprime. */
  accessibilityLabel?: string;
  /** Muette : posée dans un bouton ou une case qui la nomme. */
  hidden?: boolean;
  /** Le décalage de son ombre, en points : un u par défaut, 14 sur l'image partagée (v13). */
  shadow?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Une vignette de la collection (chantier 43, lot 4), dessinée comme le
 * noyau du design la dessine pour le back-office et le site : le cadre
 * « plateau » (D12), sa fenêtre teintée à pois, son étiquette blanche, et ce
 * que sa rareté ajoute (D13) : l'anneau, le fond holographique et son reflet,
 * l'encre et l'or de la légendaire, son sceau numéroté.
 *
 * Tout se mesure en u, le soixante-troisième de `width` (`vignette-geometry`).
 * Le texte est imprimé sur la carte : il suit sa taille, jamais celle du
 * système ; le lecteur d'écran lit tout ce qu'elle imprime.
 */
export function Vignette({
  vignette,
  series,
  width,
  side = 'recto',
  size = 'm',
  empty: emptyProp = false,
  serial = null,
  still = false,
  imageSource,
  copies,
  isNew,
  accessibilityLabel,
  hidden = false,
  shadow,
  style,
}: VignetteProps) {
  const { colors } = useTheme();
  const u = vignetteUnit(width);
  const shadowOffset = shadow ?? VG.shadow * u;
  const height = vignetteHeight(width);
  const line = vignetteLine(u);
  const empty = emptyProp && side === 'recto';
  const { rarity } = vignette;
  const radius = VG.radius * u;
  const pad = VG.padding[size] * u;
  const label =
    accessibilityLabel ??
    defaultLabel({ vignette, series, side, empty, serial, copies: copies ?? 1, isNew });

  return (
    <View
      style={[{ width, height }, style]}
      {...(hidden
        ? {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          }
        : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label })}
    >
      {empty ? null : (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: shadowOffset,
            top: shadowOffset,
            width,
            height,
            borderRadius: radius,
            backgroundColor: colors['vignette-ink'],
          }}
        />
      )}
      <View
        style={[
          {
            width,
            height,
            gap: VG.gap[size] * u,
            borderRadius: radius,
            justifyContent: side === 'recto' ? undefined : 'space-between',
          },
          empty
            ? {
                padding: pad,
                borderWidth: line,
                borderStyle: 'dashed',
                borderColor: colors['case-empty-border'],
                backgroundColor: colors['case-empty-bg'],
              }
            : // Le trait se pose par-dessus le fond, comme un cadre : le fond et le
              // reflet, arrondis au pixel, débordaient de 2 pixels sous le trait d'en bas.
              { padding: pad + line },
        ]}
      >
        {empty ? null : (
          <>
            <CardBackground
              side={side}
              rarity={rarity}
              inset={line / 2}
              width={width - line}
              height={height - line}
              radius={radius - line / 2}
              u={u}
              still={still}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width,
                height,
                borderRadius: radius,
                borderWidth: line,
                borderColor: colors['vignette-ink'],
              }}
            />
          </>
        )}
        {hasRing(rarity, empty) ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: line + VG.ring.inset * u,
              left: line + VG.ring.inset * u,
              right: line + VG.ring.inset * u,
              bottom: line + VG.ring.inset * u,
              borderRadius: VG.ring.radius * u,
              borderWidth: Math.max(1, VG.ring.width * u),
              borderColor: colors[ringColor(rarity)],
            }}
          />
        ) : null}
        {side === 'recto' ? (
          <Recto
            vignette={vignette}
            series={series}
            u={u}
            artWidth={artBox(width, size).width}
            artHeight={artBox(width, size).height}
            size={size}
            empty={empty}
            still={still}
            imageSource={imageSource}
            line={line}
          />
        ) : side === 'verso' ? (
          <Verso vignette={vignette} series={series} u={u} line={line} serial={serial} />
        ) : (
          <Dos rarity={rarity} seriesName={series.name} u={u} line={line} />
        )}
        {side === 'recto' && rarity === 'legendary' && serial && !empty ? (
          <Stamp serial={serial} u={u} size={size} line={line} />
        ) : null}
      </View>
    </View>
  );
}

function defaultLabel({
  vignette,
  series,
  side,
  empty,
  serial,
  copies,
  isNew,
}: {
  vignette: VignetteArt;
  series: { name: string; size: number };
  side: VignetteSide;
  empty: boolean;
  serial: VignetteSerial | null;
  copies: number;
  isNew?: boolean;
}): string {
  const rarity = rarityLabel(vignette.rarity).toLowerCase();
  if (side === 'dos') return `Vignette de la série ${series.name}, ${rarity}`;
  const text = vignetteAccessibilityLabel(vignette, series, {
    copies: empty ? 0 : copies,
    isNew,
    serial: vignette.rarity === 'legendary' ? serial : null,
  });
  return side === 'verso' && vignette.backText ? `${text}, au dos : ${vignette.backText}` : text;
}

// ─── Le texte imprimé ──────────────────────────────────────────────────

type PrintProps = {
  family: 'display' | 'tile' | 'heading';
  weight?: number;
  /** La taille du design, en points ; la police d'affiche s'y rend à sa hauteur de capitales. */
  size: number;
  line: number;
  /** L'approche, en part de la taille. */
  tracking?: number;
  upper?: boolean;
  color: string;
  lines?: number;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

/** Un texte de la carte : sa police, sa taille en u, jamais celle du système. */
function Print({
  family,
  weight = 600,
  size,
  line,
  tracking,
  upper,
  color,
  lines,
  style,
  children,
}: PrintProps) {
  const fontSize = family === 'display' ? size * DISPLAY_CAP_MATCH : size;
  // Les accents des capitales dépassent une ligne serrée, qu'iOS coupe (« GÊNÉ »
  // y perdait son circonflexe) : la réserve des titres du bento, qui ne déplace rien.
  const room =
    upper && typeof children === 'string'
      ? displayAccentRoom(
          children,
          fontSize,
          Platform.OS === 'android' ? PixelRatio.get() : undefined,
        )
      : 0;
  // Le `Text` du design system, à sa taille par défaut (`fixed`) : son style
  // (`label-m`, sans approche ni casse) cède tout à celui de la carte, et il
  // ôte lui-même le centième de point qui garde la dernière ligne sous iOS.
  return (
    <Text
      variant="label-m"
      fixed
      numberOfLines={lines}
      ellipsizeMode="tail"
      style={[
        {
          fontFamily: fontFamilyOf(family, weight),
          fontSize,
          lineHeight: line,
          color,
          includeFontPadding: false,
        },
        tracking ? { letterSpacing: tracking * fontSize } : null,
        upper ? { textTransform: 'uppercase' } : null,
        room ? { paddingTop: room, marginTop: -room } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Un pictogramme de rareté, Phosphor en `fill`. */
export function RarityPicto({
  rarity,
  size,
  color,
}: {
  rarity: VignetteRarity;
  size: number;
  color: string;
}) {
  return (
    <Svg width={size} height={size} viewBox={PICTO_VIEWBOX} pointerEvents="none">
      <Path d={RARITY_PICTOS[rarity]} fill={color} />
    </Svg>
  );
}

// ─── Les fonds ─────────────────────────────────────────────────────────

/** Des pois d'une couleur, centrés dans des cellules de `cell` ; aussi le couvercle d'une boîte (lot 5). */
export function Dots({
  width,
  height,
  cell,
  r,
  color,
  opacity = 1,
}: {
  width: number;
  height: number;
  cell: number;
  r: number;
  color: string;
  opacity?: number;
}) {
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <Pattern id="pois" width={cell} height={cell} patternUnits="userSpaceOnUse">
          <Circle cx={cell / 2} cy={cell / 2} r={r} fill={color} opacity={opacity} />
        </Pattern>
      </Defs>
      <Rect width={width} height={height} fill="url(#pois)" />
    </Svg>
  );
}

/**
 * Le fond holographique de la brillante : quatre bandes pastel de 5 u en
 * boucle, perpendiculaires à 125° comme le dégradé du design.
 */
function Holo({ width, height, u }: { width: number; height: number; u: number }) {
  const { colors } = useTheme();
  const band = 5 * u;
  const reach = Math.hypot(width, height) / 2 + band;
  const count = Math.ceil((2 * reach) / band);
  const cx = width / 2;
  const cy = height / 2;
  const tones: ColorToken[] = [
    'vignette-holo-1',
    'vignette-holo-2',
    'vignette-holo-3',
    'vignette-holo-4',
  ];
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <G transform={`rotate(35 ${cx} ${cy})`}>
        {Array.from({ length: count }, (_, i) => (
          <Rect
            key={i}
            x={cx - reach + i * band}
            y={cy - reach}
            width={band + 0.5}
            height={2 * reach}
            fill={colors[tones[i % 4] ?? 'vignette-holo-1']}
          />
        ))}
      </G>
    </Svg>
  );
}

/** Le fond de la carte, sous son trait : papier, holo, encre ; au verso et au dos, les pois du jaune. */
function CardBackground({
  side,
  rarity,
  inset,
  width,
  height,
  radius,
  u,
  still,
}: {
  side: VignetteSide;
  rarity: VignetteRarity;
  /** Sous le milieu du trait, qui le recouvre. */
  inset: number;
  width: number;
  height: number;
  radius: number;
  u: number;
  still: boolean;
}) {
  const { colors } = useTheme();
  const back = side !== 'recto';
  let fill: ReactNode;
  if (rarity === 'shiny') fill = <Holo width={width} height={height} u={u} />;
  else if (back) {
    const legendary = rarity === 'legendary';
    fill = (
      <>
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width,
            height,
            backgroundColor: legendary ? colors['vignette-ink'] : palette['yolk-500'],
          }}
        />
        <Dots
          width={width}
          height={height}
          cell={VG.verso.dotCell * u}
          r={VG.verso.dotRadius * u}
          color={palette[legendary ? 'yolk-700' : 'yolk-300']}
        />
      </>
    );
  } else {
    fill = (
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height,
          backgroundColor: colors[rarity === 'legendary' ? 'vignette-ink' : 'vignette-paper'],
        }}
      />
    );
  }
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: inset,
        top: inset,
        width,
        height,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      {fill}
      {back && hasGlint(rarity, false) ? (
        <Glint width={width} height={height} still={still} />
      ) : null}
    </View>
  );
}

/**
 * Le reflet de la brillante : deux lames blanches qui traversent la fenêtre
 * (ou la carte, au verso et au dos) une fois par cycle de 4,2 s, figées à
 * 80 % quand la vignette est immobile ou que le système réduit les
 * animations.
 */
function Glint({ width, height, still }: { width: number; height: number; still: boolean }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const frozen = still || reduced;
  const progress = useSharedValue(0);
  const bandWidth = GLINT.width * width;

  useEffect(() => {
    if (frozen) return undefined;
    const { wait, cross, rest } = glintSchedule();
    progress.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 0, reduceMotion: ReduceMotion.Never }),
        withDelay(
          wait,
          withTiming(1, {
            duration: cross,
            easing: Easing.bezier(...CURVE.standard),
            reduceMotion: ReduceMotion.Never,
          }),
          ReduceMotion.Never,
        ),
        withTiming(1, { duration: rest, reduceMotion: ReduceMotion.Never }),
      ),
      -1,
      false,
      undefined,
      ReduceMotion.Never,
    );
    return () => cancelAnimation(progress);
  }, [frozen, progress]);

  const moving = useAnimatedStyle(() => ({
    transform: [
      { translateX: (GLINT.from + (GLINT.to - GLINT.from) * progress.value) * width },
      { rotate: `${GLINT.angle}deg` },
    ],
  }));

  const band: ViewStyle = {
    position: 'absolute',
    left: 0,
    top: -GLINT.overflow * height,
    width: bandWidth,
    height: (1 + 2 * GLINT.overflow) * height,
  };
  const blades = GLINT.blades.map((blade) => (
    <View
      key={blade.from}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: blade.from * bandWidth,
        width: (blade.to - blade.from) * bandWidth,
        backgroundColor: colors['vignette-label'],
        opacity: blade.opacity,
      }}
    />
  ));
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}
    >
      {frozen ? (
        <View
          style={[
            band,
            { transform: [{ translateX: GLINT.still * width }, { rotate: `${GLINT.angle}deg` }] },
          ]}
        >
          {blades}
        </View>
      ) : (
        <Animated.View style={[band, moving]}>{blades}</Animated.View>
      )}
    </View>
  );
}

// ─── Le recto ──────────────────────────────────────────────────────────

function Recto({
  vignette,
  series,
  u,
  artWidth,
  artHeight,
  size,
  empty,
  still,
  imageSource,
  line,
}: {
  vignette: VignetteArt;
  series: { name: string; size: number };
  u: number;
  artWidth: number;
  artHeight: number;
  size: VignetteSize;
  empty: boolean;
  still: boolean;
  imageSource: ImageSource | number | undefined;
  line: number;
}) {
  const { colors } = useTheme();
  const tones = tintTones(vignette.tint);
  const deep = palette[tones.deep];
  return (
    <>
      <View
        style={{
          width: artWidth,
          height: artHeight,
          borderRadius: VG.art.radius * u,
          overflow: 'hidden',
          backgroundColor: empty ? colors['case-empty-art'] : palette[tones.window],
        }}
      >
        {empty ? null : (
          <Dots
            width={artWidth}
            height={artHeight}
            cell={VG.art.dotCell * u}
            r={VG.art.dotRadius * u}
            color={deep}
            opacity={VG.art.dotOpacity}
          />
        )}
        <Content
          vignette={vignette}
          u={u}
          width={artWidth}
          height={artHeight}
          size={size}
          empty={empty}
          deep={deep}
          imageSource={imageSource}
          line={line}
        />
        <Pill rarity={vignette.rarity} u={u} size={size} empty={empty} />
        {empty ? (
          <Print
            family="display"
            size={VG.ghost[size].size * u}
            line={VG.ghost[size].size * u}
            color={colors['case-empty-number']}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: VG.ghost[size].bottom * u,
              textAlign: 'center',
            }}
          >
            {vignette.number}
          </Print>
        ) : null}
        {empty && size === 's' && vignette.upcomingAt ? (
          <UpcomingDate
            text={upcomingDayLabel(vignette.upcomingAt)}
            u={u}
            color={colors['case-empty-number']}
          />
        ) : empty && size === 's' && vignette.episodeCode?.upcoming ? (
          <UpcomingDate
            text={upcomingEpisodeDate(vignette.episodeCode.opensAt)}
            u={u}
            color={colors['case-empty-number']}
            small
          />
        ) : null}
        {hasGlint(vignette.rarity, empty) ? (
          <Glint width={artWidth} height={artHeight} still={still} />
        ) : null}
        {vignette.event && size === 'm' && !empty ? (
          <EventBadge event={vignette.event} u={u} />
        ) : null}
      </View>
      {size === 'm' ? (
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            gap: VG.label.gap * u,
            paddingVertical: VG.label.padV * u,
            paddingHorizontal: VG.label.padH * u,
            borderRadius: VG.label.radius * u,
            backgroundColor: empty ? colors['case-empty-art'] : colors['vignette-label'],
            overflow: 'hidden',
          }}
        >
          <Print
            family="heading"
            size={VG.label.series.size * u}
            line={VG.label.series.line * u}
            tracking={VG.label.series.tracking}
            upper
            lines={1}
            color={empty ? colors['case-empty-text'] : palette['neutral-700']}
          >
            {vignetteSeriesLine(series.name, vignette.number, series.size)}
          </Print>
          {empty ? (
            <Print
              family="heading"
              size={VG.label.provenance.size * u}
              line={VG.label.provenance.line * u}
              lines={2}
              color={colors['case-empty-text']}
            >
              {vignette.provenance ?? EMPTY_PROVENANCE}
            </Print>
          ) : (
            <Print
              family="tile"
              weight={700}
              size={VG.label.name.size * u}
              line={VG.label.name.line * u}
              tracking={VG.label.name.tracking}
              upper
              lines={2}
              color={colors['vignette-ink']}
            >
              {vignette.name}
            </Print>
          )}
        </View>
      ) : null}
    </>
  );
}

/**
 * La date d'une édition à venir, « 18 JANV. », sur la silhouette S (D3 du
 * chantier 44) : à l'heure de Paris, comme la provenance que la case M
 * imprime, « Édition du lundi 18 janvier ».
 */
function upcomingDayLabel(at: string): string | null {
  const ms = Date.parse(at);
  return Number.isNaN(ms) ? null : parisDayShortMonth(ms);
}

/**
 * La date sous le numéro fantôme d'une case S à venir : « 18 janv. » pour
 * une édition (chantier 44), « dès le 14 janv. » pour un épisode dont le code
 * n'est pas ouvert (chantier 45), un peu plus petit pour tenir sur la case.
 */
function UpcomingDate({
  text,
  u,
  color,
  small = false,
}: {
  text: string | null;
  u: number;
  color: string;
  small?: boolean;
}) {
  if (!text) return null;
  const k = small ? VG.upcoming.smaller : 1;
  return (
    <Print
      family="heading"
      size={VG.upcoming.size * k * u}
      line={VG.upcoming.line * k * u}
      tracking={VG.upcoming.tracking}
      upper
      lines={1}
      color={color}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: VG.upcoming.bottom * u,
        textAlign: 'center',
      }}
    >
      {text}
    </Print>
  );
}

/**
 * Le contenu de la fenêtre : une Popy, une photo détourée, une photo pleine,
 * une image 16:9 ou une réplique.
 */
function Content({
  vignette,
  u,
  width,
  height,
  size,
  empty,
  deep,
  imageSource,
  line,
}: {
  vignette: VignetteArt;
  u: number;
  width: number;
  height: number;
  size: VignetteSize;
  empty: boolean;
  deep: string;
  imageSource: ImageSource | number | undefined;
  line: number;
}) {
  const { colors } = useTheme();
  const silhouette = colors['case-empty-silhouette'];
  const ink = colors['vignette-ink'];

  if (vignette.content === 'quote') {
    const meta = vignetteQuoteMeta(vignette.quoteEpisode, vignette.quoteDate);
    const markSize = (size === 's' ? VG.quote.markS.size : VG.quote.mark.size) * u;
    const mark = (
      <Print
        family="display"
        weight={400}
        size={markSize}
        line={markSize}
        color={empty ? silhouette : deep}
        style={[
          {
            position: 'absolute',
            opacity: empty ? 1 : size === 's' ? VG.quote.markS.opacity : VG.quote.mark.opacity,
          },
          size === 's'
            ? { left: 0, right: 0, top: VG.quote.markS.top * u, textAlign: 'center' }
            : { left: VG.quote.mark.left * u, top: VG.quote.mark.top * u },
        ]}
      >
        «
      </Print>
    );
    if (empty) return mark;
    return (
      <>
        {mark}
        <View
          style={{
            position: 'absolute',
            left: VG.quote.block.side * u,
            right: VG.quote.block.side * u,
            top: (size === 's' ? VG.quote.blockTopS : VG.quote.block.top) * u,
            bottom: VG.quote.block.bottom * u,
            justifyContent: 'center',
            gap: VG.quote.block.gap * u,
          }}
        >
          {size === 'm' && vignette.quoteText ? (
            <Print
              family="heading"
              size={VG.quote.text.size * u}
              line={VG.quote.text.size * VG.quote.text.line * u}
              lines={8}
              color={ink}
            >
              {vignette.quoteText}
            </Print>
          ) : null}
          {meta ? (
            size === 's' ? (
              <Print
                family="tile"
                weight={700}
                size={VG.quote.metaS.size * u}
                line={VG.quote.metaS.size * u}
                tracking={VG.quote.meta.tracking}
                upper
                color={ink}
                style={{ textAlign: 'center' }}
              >
                {meta}
              </Print>
            ) : (
              <Print
                family="heading"
                size={VG.quote.meta.size * u}
                line={VG.quote.meta.line * u}
                tracking={VG.quote.meta.tracking}
                color={ink}
                style={{ opacity: VG.quote.meta.opacity }}
              >
                {meta}
              </Print>
            )
          ) : null}
        </View>
      </>
    );
  }

  if (vignette.content === 'popy') {
    // Cadrée comme les découpes du design, où le dessin touche les bords du carré.
    const side = VG.popy.side * u;
    return (
      <PopyImage
        mood={vignette.popy ?? 'content'}
        size={side}
        tint={empty ? silhouette : undefined}
        style={{
          position: 'absolute',
          left: VG.popy.x * width - side / 2,
          top: VG.popy.y * height - side / 2,
        }}
      />
    );
  }

  if (vignette.content === 'full') {
    // Elle remplit la fenêtre, centrée : envoyée en 5:7, la fenêtre de la
    // taille S ; la M, presque carrée, en rogne le haut et le bas.
    const photo =
      imageSource ?? remoteSource(vignette.imageUrl, imageDisplayWidth(vignette, u, width, height));
    if (!empty && photo) {
      return (
        <ExpoImage
          source={photo}
          contentFit="cover"
          contentPosition="center"
          transition={0}
          style={{ position: 'absolute', left: 0, top: 0, width, height }}
        />
      );
    }
    return (
      <Scene
        width={width}
        height={height}
        color={empty ? silhouette : deep}
        opacity={empty ? 1 : SCENE.placeholderOpacity}
      />
    );
  }

  const source =
    imageSource ?? remoteSource(vignette.imageUrl, imageDisplayWidth(vignette, u, width, height));

  if (vignette.content === 'cutout') {
    const w = VG.cutout.width * u;
    const h = VG.cutout.height * u;
    const left = (width - w) / 2;
    const top = height - h;
    if (!source) return null;
    const copy = (dx: number, dy: number, tint: string | null, key: string) => (
      <ExpoImage
        key={key}
        source={source}
        contentFit="contain"
        contentPosition="bottom"
        tintColor={tint}
        transition={0}
        style={{
          position: 'absolute',
          left: left + dx * u,
          top: top + dy * u,
          width: w,
          height: h,
        }}
      />
    );
    if (empty) return copy(0, 0, silhouette, 'silhouette');
    return (
      <>
        {CUTOUT_OUTLINE.ink.map(([dx, dy]) => copy(dx, dy, ink, `i${dx},${dy}`))}
        {CUTOUT_OUTLINE.white.map(([dx, dy]) =>
          copy(dx, dy, colors['vignette-label'], `w${dx},${dy}`),
        )}
        {copy(0, 0, null, 'photo')}
      </>
    );
  }

  // L'image 16:9, posée comme un écran, tournée de 3°.
  const w = VG.wide.width * u;
  const h = VG.wide.height * u;
  const r = VG.wide.radius * u;
  return (
    <View
      style={{
        position: 'absolute',
        left: (width - w) / 2,
        top: VG.wide.y * height - h / 2,
        width: w,
        height: h,
        transform: [{ rotate: `${VG.wide.rotate}deg` }],
      }}
    >
      {empty ? null : (
        <View
          style={{
            position: 'absolute',
            left: VG.wide.shadow * u,
            top: VG.wide.shadow * u,
            width: w,
            height: h,
            borderRadius: r,
            backgroundColor: ink,
          }}
        />
      )}
      <View
        style={{
          width: w,
          height: h,
          borderRadius: r,
          borderWidth: line,
          borderStyle: empty ? 'dashed' : 'solid',
          borderColor: empty ? colors['case-empty-border'] : ink,
          backgroundColor: empty ? undefined : palette['neutral-800'],
          overflow: 'hidden',
        }}
      >
        {!empty && source ? (
          <ExpoImage source={source} contentFit="cover" transition={0} style={{ flex: 1 }} />
        ) : null}
      </View>
    </View>
  );
}

/** Le paysage d'une photo pleine pas encore obtenue, ou pas encore envoyée. */
function Scene({
  width,
  height,
  color,
  opacity,
}: {
  width: number;
  height: number;
  color: string;
  opacity: number;
}) {
  const { x, y, r } = SCENE.sun;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, opacity }}>
      <Svg width={width} height={height}>
        <Circle cx={x * width} cy={y * height} r={r * width} fill={color} />
        <Path d={sceneHills(width, height)} fill={color} />
      </Svg>
    </View>
  );
}

/** L'image d'une vignette ou d'un couvercle par l'optimiseur du site, à la largeur affichée (D8). */
/** La fenêtre du recto d'une vignette de `width` points, en taille `size`. */
function artBox(width: number, size: VignetteSize): { width: number; height: number } {
  const u = vignetteUnit(width);
  const line = vignetteLine(u);
  const pad = VG.padding[size] * u;
  return {
    width: width - 2 * line - 2 * pad,
    height:
      size === 'm' ? VG.art.height * u : vignetteHeight(width) - 2 * line - 2 * pad - VG.gap.s * u,
  };
}

/**
 * La largeur à laquelle la fenêtre montre l'image d'une vignette, celle que
 * l'adresse optimisée demande : la photo pleine la remplit, le détourage et
 * l'image 16:9 y prennent leur place.
 */
function imageDisplayWidth(
  vignette: VignetteArt,
  u: number,
  artWidth: number,
  artHeight: number,
): number {
  if (vignette.content === 'full') return Math.max(artWidth, artHeight * VG.full.aspect);
  return (vignette.content === 'cutout' ? VG.cutout.width : VG.wide.width) * u;
}

/**
 * L'image que charge une vignette de `width` points, à la même adresse que
 * son recto : l'image partagée (v13) la précharge avant sa capture. Rien pour
 * Popy et la citation, dessinées sans image distante.
 */
export function vignetteImageSource(
  vignette: VignetteArt,
  width: number,
  size: VignetteSize = 'm',
): ImageSource | null {
  if (vignette.content === 'popy' || vignette.content === 'quote') return null;
  const art = artBox(width, size);
  return remoteSource(
    vignette.imageUrl,
    imageDisplayWidth(vignette, vignetteUnit(width), art.width, art.height),
  );
}

export function remoteSource(raw: string | null, displayed: number): ImageSource | null {
  if (!raw) return null;
  return { uri: optimizedImageUrl(LANDING_URL, raw, displayed * PixelRatio.get()) };
}

/** La pastille de rareté, posée dans la fenêtre : le pictogramme et le mot (le pictogramme seul en S). */
function Pill({
  rarity,
  u,
  size,
  empty,
  flow = false,
}: {
  rarity: VignetteRarity;
  u: number;
  size: VignetteSize;
  empty: boolean;
  /** Dans le verso et le dos, à sa place dans le panneau. */
  flow?: boolean | 'center';
}) {
  const { colors } = useTheme();
  const background = empty ? colors['case-empty-text'] : colors['vignette-ink'];
  const ink = empty ? colors['case-empty-bg'] : colors['vignette-paper'];
  const picto = empty ? colors['case-empty-bg'] : colors[RARITY_COLORS[rarity]];
  if (size === 's' && !flow) {
    const s = VG.pill.s;
    return (
      <View
        style={{
          position: 'absolute',
          left: s.inset * u,
          top: s.inset * u,
          width: s.side * u,
          height: s.side * u,
          borderRadius: (s.side * u) / 2,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <RarityPicto rarity={rarity} size={s.picto * u} color={picto} />
      </View>
    );
  }
  const m = VG.pill.m;
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: m.gap * u,
          height: m.height * u,
          paddingLeft: m.padLeft * u,
          paddingRight: m.padRight * u,
          borderRadius: m.radius * u,
          backgroundColor: background,
        },
        flow
          ? { alignSelf: flow === 'center' ? 'center' : 'flex-start' }
          : { position: 'absolute', left: m.inset * u, top: m.inset * u },
      ]}
    >
      <RarityPicto rarity={rarity} size={m.picto * u} color={picto} />
      <Print
        family="heading"
        size={VG.pill.text.size * u}
        line={VG.pill.text.size * u}
        tracking={VG.pill.text.tracking}
        upper
        lines={1}
        color={ink}
      >
        {rarityLabel(rarity)}
      </Print>
    </View>
  );
}

/**
 * Le badge du salon (chantier 46, e02) : son logo, ou son nom, collé sur
 * l'image. Muet en S, où il ne se lirait pas ; le lecteur d'écran dit la
 * série, qui porte le même nom.
 */
function EventBadge({ event, u }: { event: NonNullable<VignetteArt['event']>; u: number }) {
  const { colors } = useTheme();
  const m = VG.event;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: m.left * u,
        bottom: m.bottom * u,
        maxWidth: m.maxWidth * u,
        height: m.height * u,
        paddingHorizontal: m.padH * u,
        justifyContent: 'center',
        borderRadius: m.radius * u,
        borderWidth: Math.max(1, m.edge * u),
        borderColor: colors['vignette-ink'],
        backgroundColor: colors['vignette-label'],
        transform: [{ rotate: `${m.rotate}deg` }],
        overflow: 'hidden',
      }}
    >
      {event.logoUrl ? (
        <ExpoImage
          source={remoteSource(event.logoUrl, (m.maxWidth - 2 * m.padH) * u)}
          contentFit="contain"
          contentPosition="left"
          style={{ height: m.logo * u, width: (m.maxWidth - 2 * m.padH) * u }}
        />
      ) : (
        <Print
          family="tile"
          weight={700}
          size={m.text.size * u}
          line={m.text.size * u}
          tracking={m.text.tracking}
          upper
          lines={1}
          color={colors['vignette-ink']}
        >
          {event.name}
        </Print>
      )}
    </View>
  );
}

/** Le numéro d'une légendaire, frappé comme un sceau. */
function Stamp({
  serial,
  u,
  size,
  line,
}: {
  serial: VignetteSerial;
  u: number;
  size: VignetteSize;
  /** Le trait du cadre, d'où se comptent ses mesures, comme dans le design. */
  line: number;
}) {
  const { colors } = useTheme();
  const geometry = VG.stamp[size];
  const side = geometry.side * u;
  const edge = Math.max(1, VG.stamp.edge * u);
  const paper = palette['rice-0'];
  const place: ViewStyle =
    size === 's'
      ? { right: line + VG.stamp.s.right * u - edge, bottom: line + VG.stamp.s.bottom * u - edge }
      : { right: line + VG.stamp.m.right * u - edge, top: line + VG.stamp.m.top * u - edge };
  return (
    <View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: side + 2 * edge,
          height: side + 2 * edge,
          borderRadius: side / 2 + edge,
          padding: edge,
          backgroundColor: colors['vignette-ink'],
          transform: [{ rotate: `${VG.stamp.rotate}deg` }],
        },
        place,
      ]}
    >
      <View
        style={{
          width: side,
          height: side,
          borderRadius: side / 2,
          backgroundColor: palette['ume-700'],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: VG.stamp.ring.from * u,
            top: VG.stamp.ring.from * u,
            right: VG.stamp.ring.from * u,
            bottom: VG.stamp.ring.from * u,
            borderRadius: side / 2,
            borderWidth: (VG.stamp.ring.to - VG.stamp.ring.from) * u,
            borderColor: paper,
          }}
        />
        <Print
          family="display"
          weight={400}
          size={geometry.number * u}
          line={geometry.number * u}
          color={paper}
        >
          {serial.number}
        </Print>
        {size === 'm' ? (
          <Print
            family="heading"
            size={VG.stamp.total.size * u}
            line={VG.stamp.total.size * u}
            tracking={VG.stamp.total.tracking}
            color={paper}
            style={{ marginTop: VG.stamp.total.gap * u }}
          >
            /{serial.total}
          </Print>
        ) : null}
      </View>
    </View>
  );
}

// ─── Le verso et le dos ────────────────────────────────────────────────

function Panel({
  u,
  line,
  children,
  centered = false,
}: {
  u: number;
  line: number;
  children: ReactNode;
  centered?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          padding: VG.verso.panel.padding * u,
          backgroundColor: colors['vignette-label'],
          borderWidth: line,
          borderColor: colors['vignette-ink'],
          borderRadius: VG.verso.panel.radius * u,
          overflow: 'hidden',
        },
        centered
          ? { alignItems: 'center', gap: VG.verso.dosGap * u }
          : { flex: 1, gap: VG.verso.panel.gap * u },
      ]}
    >
      {children}
    </View>
  );
}

function PanelTitle({
  u,
  centered = false,
  children,
}: {
  u: number;
  centered?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Print
      family="heading"
      size={VG.verso.title.size * u}
      line={VG.verso.title.line * u}
      lines={2}
      color={colors['vignette-ink']}
      style={centered ? { textAlign: 'center' } : null}
    >
      {children}
    </Print>
  );
}

/** La marque, sous le panneau. */
function Brand({ u, line }: { u: number; line: number }) {
  const { colors } = useTheme();
  const logoHeight = VG.brand.logo * u;
  return (
    <View
      style={{
        alignSelf: 'center',
        height: VG.brand.height * u,
        paddingHorizontal: VG.brand.padH * u,
        justifyContent: 'center',
        backgroundColor: colors['vignette-label'],
        borderWidth: line,
        borderColor: colors['vignette-ink'],
        borderRadius: VG.brand.radius * u,
      }}
    >
      <Image
        source={logo}
        resizeMode="contain"
        style={{ height: logoHeight, width: logoHeight * LOGO_RATIO }}
      />
    </View>
  );
}

/** Le verso (v06) : la série, le numéro, la rareté et le texte du dos. */
function Verso({
  vignette,
  series,
  u,
  line,
  serial,
}: {
  vignette: VignetteArt;
  series: { name: string; size: number };
  u: number;
  line: number;
  serial: VignetteSerial | null;
}) {
  const { colors } = useTheme();
  const meta = (text: string) => (
    <Print
      family="heading"
      size={VG.verso.meta.size * u}
      line={VG.verso.meta.line * u}
      tracking={VG.verso.meta.tracking}
      upper
      lines={1}
      color={palette['neutral-700']}
    >
      {text}
    </Print>
  );
  const rule = Math.max(1, VG.verso.back.rule * u);
  return (
    <>
      <Panel u={u} line={line}>
        <View style={{ alignItems: 'flex-start', gap: VG.verso.panel.headGap * u }}>
          <PanelTitle u={u}>{series.name}</PanelTitle>
          {meta(vignetteNumberLine(vignette.number, series.size))}
          {serial && vignette.rarity === 'legendary' ? meta(vignetteSerialLine(serial)) : null}
          <Pill rarity={vignette.rarity} u={u} size="m" empty={false} flow />
        </View>
        {vignette.backText ? (
          <View style={{ flex: 1, paddingTop: VG.verso.back.padTop * u, overflow: 'hidden' }}>
            <DashedRule color={palette['neutral-400']} width={rule} />
            <Print
              family="heading"
              weight={500}
              size={VG.verso.back.size * u}
              line={VG.verso.back.line * u}
              color={colors['vignette-ink']}
            >
              {vignette.backText}
            </Print>
          </View>
        ) : null}
      </Panel>
      <Brand u={u} line={line} />
    </>
  );
}

/** Un filet en tirets, en haut de son parent : iOS ne trace pas un seul bord en tirets. */
function DashedRule({ color, width }: { color: string; width: number }) {
  return (
    <Svg
      height={width}
      width="100%"
      style={{ position: 'absolute', left: 0, right: 0, top: 0 }}
      pointerEvents="none"
    >
      <Line
        x1={0}
        y1={width / 2}
        x2="100%"
        y2={width / 2}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={[3 * width, 3 * width]}
      />
    </Svg>
  );
}

/** Le dos anonyme d'un tirage : la médaille de la rareté, la série, la marque. */
function Dos({
  rarity,
  seriesName,
  u,
  line,
}: {
  rarity: VignetteRarity;
  seriesName: string;
  u: number;
  line: number;
}) {
  const { colors } = useTheme();
  const side = VG.medal.side * u;
  const ring = (outset: number, color: string) => (
    <View
      style={{
        position: 'absolute',
        left: -outset,
        top: -outset,
        width: side + 2 * outset,
        height: side + 2 * outset,
        borderRadius: side / 2 + outset,
        backgroundColor: color,
      }}
    />
  );
  return (
    <>
      <View
        style={{
          alignSelf: 'center',
          marginTop: VG.medal.top * u,
          width: side,
          height: side,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {ring(VG.medal.ink * u, colors['vignette-ink'])}
        {ring(VG.medal.paper * u, colors['vignette-paper'])}
        {ring(0, colors['vignette-ink'])}
        <RarityPicto rarity={rarity} size={side / 2} color={colors[RARITY_COLORS[rarity]]} />
      </View>
      <Panel u={u} line={line} centered>
        <PanelTitle u={u} centered>
          {seriesName}
        </PanelTitle>
        <Pill rarity={rarity} u={u} size="m" empty={false} flow="center" />
      </Panel>
      <Brand u={u} line={line} />
    </>
  );
}
