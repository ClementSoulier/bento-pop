import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { FIXED_MAX_FONT_MULTIPLIER, scaledType } from '@/components/bento/font-scaling';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { palette } from '../tokens';
import { RarityPicto } from './Vignette';
import { RARITY_COLORS, rarityLabel } from './vignette-geometry';

const SIZES = {
  m: { height: 26, padLeft: 8, padRight: 10, font: 12, gap: 6 },
  s: { height: 22, padLeft: 6, padRight: 8, font: 11, gap: 5 },
} as const;

/** Le pictogramme, 14 points dans les deux tailles. */
const PICTO = 14;

export type RarityPillProps = {
  rarity: VignetteRarity;
  /** M (26 points de haut) ; S (22), dans une ligne serrée. */
  size?: 'm' | 's';
  style?: StyleProp<ViewStyle>;
};

/**
 * La rareté d'une vignette hors de son cadre (chantier 43, lot 4) : la fiche
 * d'une vignette, les chances d'une capsule. Le pictogramme de sa couleur et
 * le mot, jamais la couleur seule (D5 du design), sur l'encre dans les deux
 * thèmes ; un filet clair l'en détache sur le fond sombre.
 *
 * Son texte grandit avec celui du système jusqu'à 130 %, comme le texte fixe
 * du design : la pastille garde sa hauteur.
 */
export function RarityPill({ rarity, size = 'm', style }: RarityPillProps) {
  const { colors } = useTheme();
  const fontScale = useFontScale();
  const geometry = SIZES[size];
  // Une ligne de 1 em (celle du design) rognait l'accent de « LÉGENDAIRE » sous
  // iOS : la ligne prend 4 points de plus, la pastille garde sa hauteur.
  const text = scaledType(fontScale, FIXED_MAX_FONT_MULTIPLIER, geometry.font, geometry.font + 4);
  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: geometry.gap,
          height: geometry.height,
          // Le filet d'un point se compte dans le retrait du design, une ombre intérieure.
          paddingLeft: geometry.padLeft - 1,
          paddingRight: geometry.padRight - 1,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: colors['rarity-pill-edge'],
          backgroundColor: palette['nori-900'],
        },
        style,
      ]}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RarityPicto rarity={rarity} size={PICTO} color={colors[RARITY_COLORS[rarity]]} />
      </View>
      <Text
        variant="eyebrow"
        numberOfLines={1}
        style={{
          fontSize: text.fontSize,
          lineHeight: text.lineHeight,
          letterSpacing: 0.07 * text.fontSize,
          color: palette['rice-100'],
        }}
      >
        {rarityLabel(rarity)}
      </Text>
    </View>
  );
}
