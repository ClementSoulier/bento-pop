import { useState, type ReactElement } from 'react';
import { View, type TextStyle } from 'react-native';
import { Text } from './Text';
import type { TextVariant } from './type';

/**
 * La largeur du plus long des textes donnés, mesurée à l'écran par une copie
 * invisible, un texte par ligne, comme `Display` (D24 du 30) : la place se décide
 * avant qu'un mot ne se coupe au milieu. `probe` se pose n'importe où dans le
 * composant ; `widest` vaut 0 avant la première mesure.
 */
export function useWidest(
  texts: readonly string[],
  variant: TextVariant,
  style?: TextStyle,
): { probe: ReactElement; widest: number } {
  const [widest, setWidest] = useState(0);
  const probe = (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, width: 2000, opacity: 0 }}
    >
      <Text
        variant={variant}
        style={style}
        onTextLayout={(event) =>
          setWidest(Math.max(0, ...event.nativeEvent.lines.map((line) => line.width)))
        }
      >
        {texts.filter(Boolean).join('\n')}
      </Text>
    </View>
  );
  return { probe, widest };
}

/** Les mots d'un texte, pour en mesurer le plus long. */
export function wordsOf(...texts: (string | null | undefined)[]): string[] {
  return texts.flatMap((text) => (text ?? '').split(/\s+/)).filter(Boolean);
}
