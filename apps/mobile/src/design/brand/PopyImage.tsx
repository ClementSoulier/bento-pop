import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { POPY_SOURCE_SIDE } from './popy-crops';
import { popyCrop, popyImage, type Mood } from './popy-images';

/**
 * Le dessin de Popy dans un carré de `size`, cadré comme les découpes du
 * dossier (`popy-crops.ts`) : l'original agrandi et décalé, ses marges
 * transparentes débordant du carré. `Popy`, `Avatar` et `AppIcon` le posent ;
 * il ne dit rien au lecteur d'écran, eux en décident.
 */
export function PopyImage({
  mood,
  size,
  gray = false,
  tint,
  style,
}: {
  mood: Mood;
  size: number;
  /** Grisée : la Popy d'une médaille à débloquer (chantier 42). */
  gray?: boolean;
  /** Une seule couleur sur la forme du dessin : la silhouette d'une vignette pas encore obtenue (43). */
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { x, y, side } = popyCrop(mood);
  const scale = size / side;
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Image
        // Sur iOS, une teinte posée ou retirée sur une image déjà chargée ne
        // s'applique pas : une case qui perd sa vignette gardait ses couleurs
        // (recette du lot 5 du 43). Une image neuve à chaque changement.
        key={tint === undefined ? 'dessin' : 'teinte'}
        source={popyImage(mood, gray)}
        style={{
          position: 'absolute',
          left: -x * scale,
          top: -y * scale,
          width: POPY_SOURCE_SIDE * scale,
          height: POPY_SOURCE_SIDE * scale,
          tintColor: tint,
        }}
      />
    </View>
  );
}
