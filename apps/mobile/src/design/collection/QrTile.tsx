import { useMemo } from 'react';
import { PixelRatio, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { qrPath } from '@bento-pop/ui/qr';
import { PopShadow } from '../PopShadow';
import { Text } from '../Text';
import { useTheme } from '../theme';

/** La tuile du dessin (x05-1). */
const TILE = 250;
/**
 * Le blanc autour du QR, en modules : celui de la norme. Le dessin n'en laisse
 * pas deux, contour noir juste après : un appareil photo peut s'y perdre.
 */
const QUIET = 4;

export type QrTileProps = {
  /** Le lien que porte le QR. */
  value: string;
  /** Ce qui reste, de 1 à 0 : la barre. */
  progress: number;
  /** « Ce code marche encore 1 min 34 ». */
  caption: string;
  /** Il ne marche plus : le QR s'efface. */
  over?: boolean;
  accessibilityLabel: string;
};

/**
 * Un QR à montrer (chantier 47, x05-1) : noir sur blanc dans les deux thèmes,
 * la barre et le temps qui reste dessous. Il ne grandit pas avec le texte :
 * c'est un appareil photo qui le lit.
 */
export function QrTile({ value, progress, caption, over, accessibilityLabel }: QrTileProps) {
  const { colors, palette } = useTheme();
  const { size, d } = useMemo(() => qrPath(value), [value]);
  const across = size + 2 * QUIET;
  // Un module tombe juste sur les pixels de l'écran : ses bords restent francs.
  const side = (Math.floor(((TILE - 4) * PixelRatio.get()) / across) / PixelRatio.get()) * across;
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <PopShadow radius={20}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={accessibilityLabel}
          style={{
            width: TILE,
            height: TILE,
            borderRadius: 20,
            borderWidth: 2,
            borderColor: palette['nori-900'],
            backgroundColor: palette['neutral-0'],
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Svg
            width={side}
            height={side}
            viewBox={`${-QUIET} ${-QUIET} ${across} ${across}`}
            opacity={over ? 0.12 : 1}
          >
            <Path d={d} fill={palette['nori-900']} />
          </Svg>
        </View>
      </PopShadow>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 175,
          height: 8,
          borderRadius: 4,
          overflow: 'hidden',
          backgroundColor: colors['hold-track'],
        }}
      >
        <View
          style={{
            width: `${Math.max(0, Math.min(1, progress)) * 100}%`,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors['hold-ring'],
          }}
        />
      </View>
      <Text variant="label-m" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {caption}
      </Text>
    </View>
  );
}
