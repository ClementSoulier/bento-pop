import { View } from 'react-native';
import type { QuizHeat } from '@/lib/quiz';
import { Icon } from '../Icon';
import { useTheme } from '../theme';

/**
 * Le niveau d'un quiz en piments (chantier 58, D1) : un pour doux, deux pour relevé,
 * trois pour épicé ; ceux qui manquent en contour pâle, pour qu'on voie la mesure.
 * Décoratif : le nom du niveau est toujours écrit à côté.
 */
export function Piments({ heat, size = 20, ink }: { heat: QuizHeat; size?: number; ink?: string }) {
  const { colors, palette } = useTheme();
  const line = ink ?? colors['text-primary'];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', gap: 1 }}
    >
      {[1, 2, 3].map((n) => (
        <View key={n} style={{ width: size, height: size, opacity: n > heat ? 0.3 : 1 }}>
          {n <= heat ? (
            <View style={{ position: 'absolute' }}>
              <Icon name="pepper" weight="fill" size={size} tint={palette['ume-500']} />
            </View>
          ) : null}
          <Icon name="pepper" size={size} tint={line} />
        </View>
      ))}
    </View>
  );
}
