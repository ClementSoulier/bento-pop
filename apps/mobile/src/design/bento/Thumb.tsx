import { Image } from 'expo-image';
import { useMemo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import type { CategoryKey } from '@/supabase/types';
import { itemImageUrl } from '@/lib/item-image';
import { Text } from '../Text';
import { DISPLAY_CAP_MATCH } from '../type';
import { useTheme } from '../theme';
import { tileInitial } from './bento-rules';
import { CATEGORY_STYLES } from './categories';

export type ThumbProps = {
  title: string;
  imageUrl?: string | null;
  /** `null` : un type sans couleur, sur `bg-sunken`. */
  category: CategoryKey | null;
  /** 44 dans un pourquoi publié, 40 dans le champ qui l'écrit. */
  size?: number;
};

/**
 * La vignette d'un item (chantier 33, famille du bento) : son image, ou la
 * couleur de sa catégorie et son initiale dans la police d'affiche ; rayon 12, cerclée d'un
 * filet d'encre de 1,5, comme `.mbp-thumb`. Décorative : le texte voisin la dit.
 */
export function Thumb({ title, imageUrl, category, size = 44 }: ThumbProps) {
  const { colors, palette } = useTheme();
  const pixelRatio = useMemo(() => PixelRatio.get(), []);
  const style = category ? CATEGORY_STYLES[category] : null;
  const uri = imageUrl ? itemImageUrl(imageUrl, size, pixelRatio) : null;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: style ? colors[style.color] : colors['bg-sunken'],
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
          recyclingKey={uri}
        />
      ) : (
        <Text
          variant="display-m"
          fixed
          style={{
            // 22 du dossier, dessinés en Extenda : la même hauteur de capitales en Gasoek One.
            fontSize: Math.round(22 * DISPLAY_CAP_MATCH * 100) / 100,
            lineHeight: 22,
            letterSpacing: 0,
            color: style ? colors[style.deep] : palette['nori-900'],
          }}
        >
          {tileInitial(title)}
        </Text>
      )}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 12, borderWidth: 1.5, borderColor: palette['nori-900'] },
        ]}
      />
    </View>
  );
}
