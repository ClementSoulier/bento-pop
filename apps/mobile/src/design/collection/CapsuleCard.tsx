import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '../actions/Button';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { PressedFill } from '../inputs/List';
import { PopShadow } from '../PopShadow';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { border } from '../tokens';
import { reachesWrapScale, resizedTextStyle } from '../type';
import { CapsuleWrap } from './CapsuleWrap';
import { Dots } from './Vignette';

/** Le fond de la capsule : le jaune de la marque et ses pois, cerclé d'encre. */
export function CapsuleStage({
  origin,
  state = 'closed',
  size,
  radius,
  cell,
  dot,
  edge,
  count,
}: {
  origin: CapsuleOrigin;
  state?: 'closed' | 'open2';
  size: number;
  radius: number;
  cell: number;
  dot: number;
  edge: number;
  /** Plusieurs capsules : « ×3 » en coin. */
  count?: number;
}) {
  const { colors, palette } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: edge,
          borderColor: palette['nori-900'],
          backgroundColor: colors['bg-brand'],
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Dots width={size} height={size} cell={cell} r={dot} color={colors['bg-brand-dots']} />
        <CapsuleWrap origin={origin} state={state} size={size - 2 * edge} />
      </View>
      {count && count > 1 ? (
        <View
          style={{
            position: 'absolute',
            right: -8 - 2,
            top: -8 - 2,
            minWidth: 30 + 4,
            minHeight: 24 + 4,
            paddingHorizontal: 7 + 2,
            borderRadius: 14,
            borderWidth: 2,
            borderColor: colors['bg-surface'],
            backgroundColor: colors['count-bg'],
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label-s" color="count-fg">
            {`×${count}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export type CapsuleCardProps = {
  origin: CapsuleOrigin;
  /** `open2` : celle de la semaine, déjà ouverte (k09). */
  state?: 'closed' | 'open2';
  /** Plusieurs capsules attendent (k02). */
  count?: number;
  eyebrow: string;
  title: string;
  detail?: string;
  /** Les chances, sous un filet ; `null` pour une capsule d'édition. */
  odds?: ReactNode;
  /** « Ce que contient une capsule », souligné sous les chances. */
  oddsLink?: { label: string; onPress: () => void };
  /** « Ouvrir », « Les voir » ; sans action, pas de bouton (hors connexion, k09). */
  action?: { label: string; onPress: () => void; loading?: boolean };
};

/**
 * La carte de la capsule en tête de l'album (chantier 44, k01, k02, k09) :
 * la capsule sur son fond, d'où elle vient, les chances, le bouton jaune.
 * Une plaque cerclée d'encre et son ombre franche, comme le design. Le
 * lecteur d'écran lit le haut d'une traite, puis les chances, puis le bouton.
 * Dès 130 %, la capsule passe au-dessus du texte : à côté, le titre n'avait
 * plus sa largeur et « t'attendent » se coupait au milieu (lot 6, SE au plus
 * grand texte).
 */
export function CapsuleCard({
  origin,
  state = 'closed',
  count,
  eyebrow,
  title,
  detail,
  odds,
  oddsLink,
  action,
}: CapsuleCardProps) {
  const { colors } = useTheme();
  const fontScale = useFontScale();
  const stacked = reachesWrapScale(fontScale);
  return (
    <PopShadow radius={22}>
      <View
        style={{
          gap: 14,
          padding: 16,
          borderRadius: 22,
          borderWidth: border.ink,
          borderColor: colors.ink,
          backgroundColor: colors['bg-surface'],
        }}
      >
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={[eyebrow, title, detail].filter(Boolean).join('. ')}
          style={
            stacked
              ? { alignItems: 'flex-start', gap: 12 }
              : { flexDirection: 'row', alignItems: 'center', gap: 14 }
          }
        >
          <CapsuleStage
            origin={origin}
            state={state}
            size={92}
            radius={18}
            cell={12}
            dot={1.3}
            edge={2}
            count={count}
          />
          <View
            style={stacked ? { alignSelf: 'stretch', gap: 3 } : { flex: 1, minWidth: 0, gap: 3 }}
          >
            <Text variant="eyebrow" color="text-secondary">
              {eyebrow}
            </Text>
            <Text variant="title-3" style={resizedTextStyle('title-3', fontScale, 20, 25)}>
              {title}
            </Text>
            {detail ? (
              <Text variant="subhead" color="text-secondary">
                {detail}
              </Text>
            ) : null}
          </View>
        </View>
        {odds ? (
          <View
            style={{
              gap: 6,
              paddingTop: 12,
              borderTopWidth: border.hairline,
              borderTopColor: colors['border-subtle'],
            }}
          >
            {odds}
            {oddsLink ? <TextLink {...oddsLink} /> : null}
          </View>
        ) : null}
        {action ? (
          <Button
            variant="primary"
            block
            label={action.label}
            loading={action.loading}
            onPress={action.onPress}
          />
        ) : null}
      </View>
    </PopShadow>
  );
}

/**
 * Un lien souligné, 600 15/20, à gauche, comme `.mbp-capcard__link`. Centré
 * sous les chances de l'ouverture : passé à la ligne au grand texte, il y
 * restait calé à gauche (lot 6).
 */
export function TextLink({
  label,
  onPress,
  align = 'left',
}: {
  label: string;
  onPress: () => void;
  align?: 'left' | 'center';
}) {
  const center = align === 'center';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      style={{
        alignSelf: center ? 'center' : 'flex-start',
        minHeight: 32,
        justifyContent: 'center',
      }}
    >
      <Text
        variant="subhead-strong"
        style={{ textDecorationLine: 'underline', textAlign: center ? 'center' : 'left' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export type CapsuleRowProps = {
  origin: CapsuleOrigin;
  title: string;
  detail: string;
  /** Les chances d'une capsule au hasard, en petit. */
  odds?: ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
};

/**
 * Une ligne de « Tes capsules » (k02) : la capsule en petit, la provenance,
 * la raison, les chances d'une capsule au hasard, le chevron. Toute la ligne
 * l'ouvre.
 */
export function CapsuleRow({
  origin,
  title,
  detail,
  odds,
  accessibilityLabel,
  onPress,
  disabled,
}: CapsuleRowProps) {
  const { colors, size } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Ouvre la capsule"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 88,
        paddingVertical: 12,
        paddingHorizontal: size['screen-margin'],
        borderBottomWidth: border.hairline,
        borderBottomColor: colors['border-subtle'],
      }}
    >
      <PressedFill pressed={pressed} />
      <CapsuleStage origin={origin} size={64} radius={14} cell={10} dot={1.1} edge={1.5} />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1, minWidth: 0, gap: 3 }}
      >
        <Text variant="label-l">{title}</Text>
        <Text variant="subhead" color="text-secondary">
          {detail}
        </Text>
        {odds}
      </View>
      <Icon name="caret-right" size={20} color="text-secondary" />
    </Pressable>
  );
}
