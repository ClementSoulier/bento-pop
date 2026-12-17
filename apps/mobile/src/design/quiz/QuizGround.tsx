import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { webOr } from '@/lib/on-web';
import { useFontScale } from '../Text';
import { useTheme } from '../theme';
import type { QuizLook } from './quiz-look';

/**
 * Les pois d'une carte ou d'un bandeau de quiz, sur le fond que pose le parent :
 * un tous les 14 points sur une carte, tous les 16 sur un bandeau. Le motif a un
 * nom à lui : dans un navigateur, deux motifs du même nom se confondent, et toutes
 * les cartes prendraient la couleur de la première.
 */
export function QuizGround({
  look,
  step = 14,
  radius = 0,
}: {
  look: QuizLook;
  step?: 14 | 16;
  radius?: number;
}) {
  const { palette } = useTheme();
  // Sur l'iPhone, un dessin en pour cent garde la taille de sa première pose : quand le
  // texte change de taille écran ouvert, la carte grandit, et les pois s'arrêtaient net.
  const fontScale = useFontScale();
  const id = `quiz${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg
      key={fontScale}
      {...webOr({ width: '100%', height: '100%' }, {})}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <Pattern id={id} width={step} height={step} patternUnits="userSpaceOnUse">
          <Circle
            cx={step / 2}
            cy={step / 2}
            r={step / 10 + 0.15}
            fill={palette[look.dots]}
            fillOpacity={look.dotsOpacity}
          />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" rx={radius} fill={`url(#${id})`} />
    </Svg>
  );
}
