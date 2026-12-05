import { Image } from 'expo-image';
import { View } from 'react-native';
import { PopShadow, Sticker, useTheme } from '@/design';
import { PopyImage } from '@/design/brand/PopyImage';
import { PLATE_BORDER, PLATE_PADDING } from '@/lib/podcast-screen';

export type PodcastSceneProps = {
  /** La miniature 16:9, ou la pochette carrée recadrée par son centre (D39). */
  imageUrl: string | null;
  /** « S2 · E6 », à cheval sur le bas du plateau. */
  badge: string;
  /** La hauteur de l'image, que l'écran tire de `plateImageHeight`. */
  imageHeight: number;
};

const PLATE_RADIUS = 28;
const IMAGE_RADIUS = 20;
const IMAGE_BORDER = 2;
/** L'ombre franche du plateau, plus forte que `pop-lg` : 6, comme la planche. */
const PLATE_SHADOW = 6;
/** Le Popy posé sur le bord du plateau, à droite, penché de 8°. */
const POPY_SIZE = 70;
const POPY_RIGHT = 54;
const POPY_RISE = 54;

/**
 * La scène de l'écran d'un podcast (chantier 37, §5.2, « le plateau jaune ») :
 * l'image dans un plateau crème au contour encre et à l'ombre franche, penché
 * de 1,5° vers la gauche, un Popy posé sur son bord, la pastille de l'épisode
 * à cheval sur le bas. Décorative : le titre et la ligne du dessous disent ce
 * qu'elle montre.
 */
export function PodcastScene({ imageUrl, badge, imageHeight }: PodcastSceneProps) {
  const { colors } = useTheme();
  const imageWidth = (imageHeight * 16) / 9;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ alignSelf: 'center', transform: [{ rotate: '-1.5deg' }] }}
    >
      {/* Posé derrière le plateau, qui cache le bas de son corps. */}
      <PopyImage
        mood="content"
        size={POPY_SIZE}
        style={{
          position: 'absolute',
          right: POPY_RIGHT,
          top: -POPY_RISE,
          transform: [{ rotate: '8deg' }],
        }}
      />
      <PopShadow radius={PLATE_RADIUS} offset={PLATE_SHADOW}>
        <View
          style={{
            padding: PLATE_PADDING,
            borderWidth: PLATE_BORDER,
            borderColor: colors.ink,
            borderRadius: PLATE_RADIUS,
            backgroundColor: colors['bg-plate'],
          }}
        >
          <View
            style={{
              width: imageWidth,
              height: imageHeight,
              borderRadius: IMAGE_RADIUS,
              borderWidth: IMAGE_BORDER,
              borderColor: colors.ink,
              overflow: 'hidden',
              backgroundColor: colors['accent-soft'],
            }}
          >
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={{ flex: 1 }}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={160}
              />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <PopyImage mood="content" size={Math.round(imageHeight * 0.6)} />
              </View>
            )}
          </View>
        </View>
      </PopShadow>
      <View style={{ position: 'absolute', left: 26, bottom: -16 }}>
        <Sticker label={badge} tone="yolk" />
      </View>
    </View>
  );
}
