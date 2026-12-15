import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { containedSize } from '@/lib/item-sheet';
import type { CategoryKey } from '@/supabase/types';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { tileInitial } from './bento-rules';
import { TileDots } from './BentoTile';
import { CATEGORY_STYLES } from './categories';

/** L'écart entre l'image et le bord de sa couleur. */
const HERO_PADDING = 14;

export type ItemHeroProps = {
  /** `null` : un type sans couleur, qui prend un repli neutre, comme sa case. */
  category: CategoryKey | null;
  title: string;
  imageUrl?: string | null;
  height: number;
};

/**
 * L'image d'un item en grand, sur la feuille de sa case (chantier 53) : entière,
 * jamais recadrée, sur la couleur de sa catégorie et ses pois. Sans image, ou si
 * elle ne se charge pas, l'initiale géante, comme dans la boîte.
 *
 * Muette au lecteur d'écran : le titre est dit juste avant, son crédit juste après.
 */
export function ItemHero({ category, title, imageUrl, height }: ItemHeroProps) {
  const { colors, palette, radius } = useTheme();
  const [width, setWidth] = useState(0);
  // Les proportions de l'image, connues une fois chargée : ses coins arrondis se
  // posent sur elle, et non sur le vide qui l'entoure.
  const [loaded, setLoaded] = useState<{ url: string; ratio: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const style = category ? CATEGORY_STYLES[category] : null;
  const shown = imageUrl && imageUrl !== failed ? imageUrl : null;
  const ratio = loaded && loaded.url === shown ? loaded.ratio : null;
  const box = {
    width: Math.max(0, width - 2 * HERO_PADDING),
    height: height - 2 * HERO_PADDING,
  };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        height,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: radius.lg,
        backgroundColor: style ? colors[style.color] : colors['bg-sunken'],
      }}
    >
      {style && width > 0 ? (
        <TileDots width={width} height={height} color={colors[style.deep]} />
      ) : null}
      {shown ? (
        <Image
          source={{ uri: shown }}
          contentFit="contain"
          cachePolicy="memory-disk"
          onLoad={({ source }) => {
            if (source.width > 0 && source.height > 0) {
              setLoaded({ url: shown, ratio: source.width / source.height });
            }
          }}
          onError={() => setFailed(shown)}
          style={[
            ratio === null ? { ...box, opacity: 0 } : containedSize(box, ratio),
            { borderRadius: radius.sm },
          ]}
        />
      ) : (
        <Text
          variant="display-m"
          style={{
            fontSize: 92,
            lineHeight: 92,
            letterSpacing: 0,
            color: style ? colors[style.deep] : palette['nori-900'],
          }}
        >
          {tileInitial(title)}
        </Text>
      )}
    </View>
  );
}
