import { View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from '../actions/Button';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { textStyle } from '../type';
import { useAnnouncement } from '../useAnnouncement';

export type CoachmarkProps = {
  title: string;
  message: string;
  /** « Compris » par défaut. */
  action?: string;
  onDismiss: () => void;
  width: number;
  /** Le centre de la flèche, depuis le bord gauche de la bulle : sous ce qu'elle désigne. */
  arrowX: number;
  /** Sa place, posée par l'écran près de ce qu'elle désigne. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Une bulle d'explication (chantier 43, A1 du design de la 2.5), posée sous ce
 * qu'elle désigne : à la 2.5, une seule, sous la cloche de La table. Elle ne
 * bloque rien et part avec son bouton ; l'écran décide quand elle ne revient
 * plus.
 *
 * Le dessin de `mbp-coach` : 16 de marge, 14 en bas, un rayon de 18, la
 * flèche, un carré de 18 tourné, l'ombre franche décalée de 4 sans flou ;
 * titre 600 17/22 (`label-l`), texte 15/21. Ses couleurs, `coachmark-bg` et
 * `coachmark-fg` du design, sont celles du fond inverse, retournées en
 * sombre ; le bouton les retourne encore.
 *
 * Le lecteur d'écran l'annonce une fois à son arrivée (`role="status"`).
 */
export function Coachmark({
  title,
  message,
  action = 'Compris',
  onDismiss,
  width,
  arrowX,
  style,
}: CoachmarkProps) {
  const { colors, palette } = useTheme();
  const { fontScale } = useWindowDimensions();
  useAnnouncement(`${title}. ${message}`);
  // La ligne de 21 du texte, à la taille du système, comme `subhead` (15/20).
  const messageLine = (textStyle('subhead', fontScale).fontSize * 21) / 15;
  return (
    <View style={[{ width }, style]}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 4,
          left: 4,
          right: -4,
          bottom: -4,
          borderRadius: 18,
          backgroundColor: palette['nori-900'],
          opacity: 0.28,
        }}
      />
      <View
        style={{
          gap: 6,
          paddingTop: 16,
          paddingHorizontal: 16,
          paddingBottom: 14,
          borderRadius: 18,
          backgroundColor: colors['bg-inverse'],
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -8,
            left: arrowX - 9,
            width: 18,
            height: 18,
            borderRadius: 3,
            backgroundColor: colors['bg-inverse'],
            transform: [{ rotate: '45deg' }],
          }}
        />
        <Text variant="label-l" color="text-on-inverse">
          {title}
        </Text>
        <Text variant="subhead" color="text-on-inverse" style={{ lineHeight: messageLine }}>
          {message}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6 }}>
          <Button
            label={action}
            variant="on-inverse"
            size="md"
            onPress={onDismiss}
            style={{ minWidth: 112 }}
          />
        </View>
      </View>
    </View>
  );
}
