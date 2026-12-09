import { View, type StyleProp, type ViewStyle } from 'react-native';
import { oddsAccessibilityLabel, percentText, type CapsuleOdd } from '@/lib/capsules';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';
import { RarityPill } from './RarityPill';
import { RarityPicto } from './Vignette';

export type CapsuleOddsProps = {
  /** Les chances, calculées par `capsuleOdds`. */
  odds: readonly CapsuleOdd[];
  /**
   * `inline` (par défaut) : « Chances » puis les trois en ligne, à côté d'une
   * capsule (k01, k02, k09) ; `table` : une rangée par rareté, sa barre et sa
   * part, puis la légendaire (k08).
   */
  variant?: 'inline' | 'table';
  /** `s` dans une ligne de « Tes capsules », 13/18 au lieu de 15/20. */
  size?: 'm' | 's';
  /** Centrées sous l'emballage (k03). */
  align?: 'start' | 'center';
  style?: StyleProp<ViewStyle>;
};

/**
 * Les chances d'une capsule tirée au hasard (D2, D17), toujours à côté d'elle :
 * le pictogramme de la rareté et sa part, jamais la couleur seule. Le lecteur
 * d'écran les lit en une phrase, « Chances : courante 85 %, rare 12 %,
 * brillante 3 % » ; le tableau, rangée par rangée.
 */
export function CapsuleOdds({
  odds,
  variant = 'inline',
  size = 'm',
  align = 'start',
  style,
}: CapsuleOddsProps) {
  if (variant === 'table') return <OddsTable odds={odds} style={style} />;
  const small = size === 's';
  const centered = align === 'center';
  return (
    <View
      accessible
      accessibilityLabel={oddsAccessibilityLabel(odds)}
      style={[{ gap: small ? 2 : 3, alignItems: centered ? 'center' : undefined }, style]}
    >
      <Text variant="eyebrow" color="text-secondary">
        Chances
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: centered ? 'center' : undefined,
          columnGap: small ? 10 : 12,
          rowGap: 2,
        }}
      >
        {odds.map((odd) => (
          <View key={odd.rarity} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <OddPicto rarity={odd.rarity} />
            <Text
              variant={small ? 'footnote' : 'subhead'}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {`${odd.label} ${percentText(odd.percent)}`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function OddPicto({ rarity }: { rarity: CapsuleOdd['rarity'] }) {
  const { colors } = useTheme();
  return <RarityPicto rarity={rarity} size={13} color={colors['text-primary']} />;
}

/** k08 : la pastille, la barre et la part ; la légendaire, jamais dans une capsule. */
function OddsTable({ odds, style }: { odds: readonly CapsuleOdd[]; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const fontScale = useFontScale();
  // Dès 130 %, la pastille au-dessus de sa barre : à côté, la barre n'aurait
  // plus de place sur un SE.
  const stacked = reachesWrapScale(fontScale);
  const row: ViewStyle = stacked
    ? { gap: 8 }
    : { flexDirection: 'row', alignItems: 'center', gap: 12 };
  return (
    <View style={[{ gap: 14 }, style]}>
      {odds.map((odd) => (
        <View
          key={odd.rarity}
          accessible
          accessibilityLabel={`${odd.label}, ${odd.percent} %`}
          style={row}
        >
          <View style={stacked ? undefined : { width: 128 }}>
            <RarityPill rarity={odd.rarity} />
          </View>
          <View
            style={{
              flex: stacked ? undefined : 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                flex: 1,
                height: 10,
                borderRadius: 5,
                borderWidth: 1,
                borderColor: colors['border-default'],
                backgroundColor: colors['bg-sunken'],
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, odd.percent))}%`,
                  height: '100%',
                  borderRadius: 5,
                  backgroundColor: colors['text-primary'],
                }}
              />
            </View>
            <Text
              variant="label-l"
              style={{ minWidth: 52, textAlign: 'right', fontVariant: ['tabular-nums'] }}
            >
              {percentText(odd.percent)}
            </Text>
          </View>
        </View>
      ))}
      <View
        accessible
        accessibilityLabel="Légendaire : jamais dans une capsule, seulement sur un événement"
        style={row}
      >
        <View style={stacked ? undefined : { width: 128 }}>
          <RarityPill rarity="legendary" />
        </View>
        <Text variant="subhead" color="text-secondary" style={stacked ? undefined : { flex: 1 }}>
          {'Jamais dans une capsule\u00a0: seulement sur un événement'}
        </Text>
      </View>
    </View>
  );
}
