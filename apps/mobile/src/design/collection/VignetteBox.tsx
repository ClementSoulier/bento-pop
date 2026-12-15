import type { AchievementTint } from '@bento-pop/supabase-mobile/types';
import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { PopShadow } from '../PopShadow';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { palette } from '../tokens';
import { BOX_BADGE, BOX_LID, boxLayout, lidAccessibilityLabel, lidMeta } from './box-geometry';
import { Dots, Vignette, remoteSource, type VignetteArt, type VignetteProps } from './Vignette';
import { tintTones } from './vignette-geometry';

/** Une case d'une boîte : la vignette, obtenue ou non, et ce qui se pose dessus. */
export type BoxCase = {
  key: string;
  vignette: VignetteArt;
  owned: boolean;
  /** Ses exemplaires : « ×3 » au-delà d'un. */
  copies: number;
  /** « Nouvelle » (D20). */
  isNew: boolean;
  /** Le sceau d'une légendaire numérotée (chantier 46). */
  serial?: VignetteProps['serial'];
  /** Tout ce que la case dit au lecteur d'écran (`vignetteAccessibilityLabel`). */
  accessibilityLabel: string;
  /** Une image du paquet à la place de l'adresse : le catalogue de dev. */
  imageSource?: ImageSource | number;
};

/** Les animations de la boîte complète (v08), menées par l'écran de la série. */
export type BoxMotion = {
  /** 0 levé, 1 posé : le couvercle. */
  lid: SharedValue<number>;
  /** 0 puis 1 : les cases de `arriving` arrivent. */
  arrival: SharedValue<number>;
  /** 0 puis 1 : le reflet traverse la boîte. */
  shine: SharedValue<number>;
  arriving: ReadonlySet<string>;
  /** « Réduire les animations » : des fondus, ni échelle, ni chute, ni reflet. */
  reduced: boolean;
};

export type VignetteBoxProps = {
  series: { name: string; size: number; tint: AchievementTint; coverUrl?: string | null };
  /** Ses cases, dans l'ordre ; autant que `series.size`. */
  cases: readonly BoxCase[];
  /** En points, la boîte entière. */
  width: number;
  /** Sur l'étagère : un plateau plus fin, sans pastilles, sans toucher. */
  mini?: boolean;
  /**
   * Le couvercle d'une boîte complète, posé : il cache les cases, et se touche
   * pour les revoir (`onPressLid`). Sans `motion`, posé ou absent d'un coup.
   */
  lid?: boolean;
  onPressLid?: () => void;
  /** Une case touchée : une vignette ouvre sa fiche, une case vide sa feuille. */
  onPressCase?: (index: number) => void;
  motion?: BoxMotion;
  /** Le reflet des brillantes immobile : l'étagère, les captures. */
  still?: boolean;
  /** Le trait et le décalage de l'ombre, en points : 5 et 12 sur l'image partagée (v13). */
  frame?: { border: number; shadow: number };
  style?: StyleProp<ViewStyle>;
};

/**
 * Une boîte de l'album (chantier 43, lot 5) : une série de 1 à 9 vignettes,
 * posée sur le plateau du bento (E1, D15 du design). Des rangées de vignettes
 * entières, deux par rangée avec le nom (boîtes de 1, 2 et 4), trois sans
 * (3, 5 à 9) ; les cases vides en silhouette ; « ×3 » et « Nouvelle » sur la
 * case ; le couvercle d'une boîte complète, à la teinte de la série et à ses
 * pois, ou à l'illustration de boîte (D27 de la roadmap), avec son bandeau
 * riz et l'étiquette « Complète · 5/5 ».
 *
 * Les pastilles et l'étiquette sont imprimées sur la boîte : elles suivent sa
 * taille, pas le réglage du texte. Chaque case est un bouton qui se nomme
 * entièrement ; le couvercle aussi.
 */
export function VignetteBox({
  series,
  cases,
  width,
  mini = false,
  lid = false,
  onPressLid,
  onPressCase,
  motion,
  still = false,
  frame,
  style,
}: VignetteBoxProps) {
  const { colors } = useTheme();
  const layout = boxLayout(width, series.size, mini, frame?.border);
  const interactive = !mini && !lid && onPressCase !== undefined;

  return (
    <View style={[{ width }, style]}>
      <PopShadow level={mini ? 'pop-sm' : 'pop-lg'} radius={layout.radius} offset={frame?.shadow}>
        <View
          {...(lid
            ? {
                accessibilityElementsHidden: true,
                importantForAccessibility: 'no-hide-descendants' as const,
              }
            : null)}
          style={{
            width,
            padding: layout.pad,
            gap: layout.gap,
            borderRadius: layout.radius,
            borderWidth: layout.border,
            borderColor: colors['plate-outline'],
            backgroundColor: colors['bg-plate'],
          }}
        >
          {layout.rows.map((row, r) => (
            <View
              key={r}
              style={{ flexDirection: 'row', justifyContent: 'center', gap: layout.gap }}
            >
              {row.map((cell) => {
                const item = cases[cell.index];
                if (!item) return null;
                return (
                  <BoxCell
                    key={item.key}
                    item={item}
                    seriesName={series.name}
                    seriesSize={series.size}
                    width={cell.width}
                    size={cell.size}
                    badges={!mini}
                    still={still || mini}
                    onPress={interactive ? () => onPressCase?.(cell.index) : undefined}
                    motion={motion}
                  />
                );
              })}
            </View>
          ))}
          {motion && !motion.reduced ? (
            <Shine shine={motion.shine} width={width} radius={layout.radius} />
          ) : null}
        </View>
        {lid ? (
          <Lid
            series={series}
            width={width}
            mini={mini}
            radius={layout.radius}
            line={layout.border}
            onPress={mini ? undefined : onPressLid}
            motion={motion}
          />
        ) : null}
      </PopShadow>
    </View>
  );
}

function BoxCell({
  item,
  seriesName,
  seriesSize,
  width,
  size,
  badges,
  still,
  onPress,
  motion,
}: {
  item: BoxCase;
  seriesName: string;
  seriesSize: number;
  width: number;
  size: 'm' | 's';
  badges: boolean;
  still: boolean;
  onPress?: () => void;
  motion?: BoxMotion;
}) {
  const { pressed, onPressIn, onPressOut } = usePress();
  const pressedScale = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.03 * pressed.value }],
  }));
  const arriving = motion !== undefined && motion.arriving.has(item.key);
  const vignette = (
    <Vignette
      vignette={item.vignette}
      series={{ name: seriesName, size: seriesSize }}
      width={width}
      size={size}
      empty={!item.owned}
      serial={item.serial}
      still={still}
      imageSource={item.imageSource}
      hidden
    />
  );
  const content = (
    <>
      {arriving && motion ? <Arrival motion={motion}>{vignette}</Arrival> : vignette}
      {badges && item.owned && item.copies > 1 ? <CountBadge copies={item.copies} /> : null}
      {badges && item.owned && item.isNew ? <NewBadge lid={motion?.lid} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={item.accessibilityLabel} style={{ width }}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.accessibilityLabel}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ width }}
    >
      <Animated.View style={pressedScale}>{content}</Animated.View>
    </Pressable>
  );
}

/** Une vignette qui arrive dans sa case (v08, étape 1) : 320 ms en rebond, ou un fondu. */
function Arrival({ motion, children }: { motion: BoxMotion; children: ReactNode }) {
  const { reduced, arrival } = motion;
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, arrival.value * (reduced ? 1 : 2))),
    transform: [{ scale: reduced ? 1 : interpolate(arrival.value, [0, 1], [0.6, 1]) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** « ×3 » : le nombre d'exemplaires, détaché du plateau par un filet. */
function CountBadge({ copies }: { copies: number }) {
  const { colors } = useTheme();
  const b = BOX_BADGE.count;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: b.top - b.ring,
        right: b.right - b.ring,
        minWidth: b.minWidth + 2 * b.ring,
        height: b.height + 2 * b.ring,
        paddingHorizontal: b.padX,
        borderRadius: b.height / 2 + b.ring,
        borderWidth: b.ring,
        borderColor: colors['bg-plate'],
        backgroundColor: colors['count-bg'],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="label-s"
        fixed
        style={{
          fontSize: b.font,
          lineHeight: b.font + 3,
          color: colors['count-fg'],
          fontVariant: ['tabular-nums'],
        }}
      >
        {`×${copies}`}
      </Text>
    </View>
  );
}

/**
 * « Nouvelle », penchée à cheval sur le haut de la case. Au premier rang elle
 * déborde du plateau : elle s'efface quand le couvercle se pose, sinon son haut
 * dépasserait derrière lui, et revient quand il s'ouvre.
 */
function NewBadge({ lid }: { lid?: SharedValue<number> }) {
  const b = BOX_BADGE.fresh;
  const underLid = useAnimatedStyle(() => ({
    opacity: lid ? 1 - Math.min(1, Math.max(0, lid.value * 2.5)) : 1,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: b.top,
          left: 0,
          right: 0,
          alignItems: 'center',
        },
        underLid,
      ]}
    >
      <View style={{ transform: [{ rotate: `${b.rotate}deg` }] }}>
        <View
          style={{
            position: 'absolute',
            left: b.shadow,
            top: b.shadow,
            right: -b.shadow,
            bottom: -b.shadow,
            borderRadius: 6,
            backgroundColor: 'rgba(14, 14, 14, 0.28)',
          }}
        />
        <View
          style={{
            height: b.height,
            paddingHorizontal: b.padX,
            borderRadius: 6,
            backgroundColor: palette['nori-900'],
            justifyContent: 'center',
          }}
        >
          <Text
            variant="eyebrow"
            fixed
            style={{
              fontSize: b.font,
              lineHeight: b.height,
              letterSpacing: b.tracking * b.font,
              color: palette['yolk-300'],
            }}
          >
            Nouvelle
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

/** Le reflet qui traverse la boîte qui se complète (v08, étape 2), 480 ms. */
function Shine({
  shine,
  width,
  radius,
}: {
  shine: SharedValue<number>;
  width: number;
  radius: number;
}) {
  const band = width * 0.45;
  const style = useAnimatedStyle(() => ({
    opacity: shine.value > 0 && shine.value < 1 ? 1 : 0,
    transform: [
      { translateX: interpolate(shine.value, [0, 1], [-band * 1.4, width + band * 0.4]) },
      { rotate: '18deg' },
    ],
  }));
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[{ position: 'absolute', top: '-30%', bottom: '-30%', left: 0, width: band }, style]}
      >
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}

/**
 * Le couvercle d'une boîte complète : la teinte de la série et ses pois, ou
 * l'illustration de boîte ; le bandeau riz et l'étiquette « Complète · 5/5 ».
 * Il tombe d'en haut et se cale (360 ms, en rebond), ou paraît en fondu ; il
 * se soulève d'un toucher (240 ms).
 */
function Lid({
  series,
  width,
  mini,
  radius,
  line,
  onPress,
  motion,
}: {
  series: VignetteBoxProps['series'];
  width: number;
  mini: boolean;
  radius: number;
  line: number;
  onPress?: () => void;
  motion?: BoxMotion;
}) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ width, height: 0 });
  const g = mini ? BOX_LID.mini : BOX_LID.full;
  const tones = tintTones(series.tint);
  const cover = series.coverUrl ? remoteSource(series.coverUrl, width) : null;
  const lidValue = motion?.lid;
  const reduced = motion?.reduced ?? true;
  const animated = useAnimatedStyle(() => {
    if (!lidValue) return {};
    const v = lidValue.value;
    if (reduced) return { opacity: Math.min(1, Math.max(0, v)) };
    return {
      opacity: Math.min(1, Math.max(0, v * 2.5)),
      transform: [{ translateY: (1 - v) * -Math.max(80, size.height * 0.6) }],
    };
  });

  const body = (
    <View
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        borderWidth: line,
        borderColor: colors['plate-outline'],
        backgroundColor: palette[tones.window],
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {cover ? (
        <ExpoImage
          source={cover}
          contentFit="cover"
          transition={0}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
        />
      ) : size.height > 0 ? (
        <Dots
          width={size.width}
          height={size.height}
          cell={BOX_LID.dots.cell}
          r={BOX_LID.dots.r}
          color={palette[tones.deep]}
          opacity={BOX_LID.dots.opacity}
        />
      ) : null}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          height: g.band,
          marginTop: -g.band / 2,
          backgroundColor: palette['rice-100'],
          borderTopWidth: g.line,
          borderBottomWidth: g.line,
          borderColor: palette['nori-900'],
        }}
      />
      <View
        style={{
          maxWidth: `${BOX_LID.labelMaxWidth * 100}%`,
          transform: [{ rotate: `${g.label.rotate}deg` }],
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: g.label.shadow,
            top: g.label.shadow,
            right: -g.label.shadow,
            bottom: -g.label.shadow,
            borderRadius: g.label.radius,
            backgroundColor: palette['nori-900'],
          }}
        />
        <View
          style={{
            alignItems: 'center',
            gap: g.label.gap,
            paddingHorizontal: g.label.padX,
            paddingVertical: g.label.padY,
            borderRadius: g.label.radius,
            borderWidth: g.line,
            borderColor: palette['nori-900'],
            backgroundColor: palette['neutral-0'],
          }}
        >
          <Text
            variant="tile-l"
            fixed
            numberOfLines={2}
            style={{
              fontSize: g.title.size,
              lineHeight: g.title.line,
              letterSpacing: 0.01 * g.title.size,
              textAlign: 'center',
              color: palette['nori-900'],
            }}
          >
            {series.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: g.meta.gap }}>
            <Icon name="seal-check" weight="fill" size={g.meta.icon} tint={palette['wasabi-700']} />
            <Text
              variant="label-s"
              fixed
              style={{
                fontSize: g.meta.size,
                lineHeight: g.meta.line,
                color: palette['neutral-700'],
              }}
            >
              {lidMeta(series.size)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const label = lidAccessibilityLabel(series.name, series.size);
  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }, animated]}
      {...(mini
        ? {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          }
        : null)}
    >
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={{ flex: 1 }}
        >
          {body}
        </Pressable>
      ) : (
        <View
          style={{ flex: 1 }}
          {...(mini ? null : { accessible: true, accessibilityLabel: label })}
        >
          {body}
        </View>
      )}
    </Animated.View>
  );
}
