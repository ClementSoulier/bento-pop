import { useState, type ReactElement } from 'react';
import { View, type TextStyle } from 'react-native';
import { Text, useFontScale } from './Text';
import {
  breakableWords,
  displayFit,
  fittedTextStyle,
  lineWidths,
  sameWidths,
  type TextVariant,
} from './type';

/**
 * La largeur du plus long des textes donnés, mesurée à l'écran par une copie
 * invisible, un texte par ligne, comme `Display` (D24 du 30) : la place se décide
 * avant qu'un mot ne se coupe au milieu. `probe` se pose n'importe où dans le
 * composant ; `widest` vaut 0 avant la première mesure. `widths` donne la
 * largeur de chaque texte, vide avant la première mesure.
 */
export function useWidest(
  texts: readonly string[],
  variant: TextVariant,
  style?: TextStyle,
): { probe: ReactElement; widest: number; widths: ReadonlyMap<string, number> } {
  const [widths, setWidths] = useState<ReadonlyMap<string, number>>(() => new Map());
  const widest = Math.max(0, ...widths.values());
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
        onTextLayout={(event) => {
          const next = lineWidths(event.nativeEvent.lines);
          // Rien de neuf, pas de rendu de plus : comme l'ancien nombre.
          setWidths((previous) => (sameWidths(previous, next) ? previous : next));
        }}
      >
        {texts.filter(Boolean).join('\n')}
      </Text>
    </View>
  );
  return { probe, widest, widths };
}

/** Les mots d'un texte, pour en mesurer le plus long. */
export function wordsOf(...texts: (string | null | undefined)[]): string[] {
  return texts.flatMap((text) => (text ?? '').split(/\s+/)).filter(Boolean);
}

/**
 * Un titre qui ne coupe jamais un mot au milieu, comme `Display` (D24 du 30) :
 * si le plus long de ses mots, mesuré à la taille du style, dépasse `width`,
 * le titre rapetisse juste assez pour qu'il tienne. Posé au lot 4 du 36 sur le
 * titre d'un article et ses intertitres : à 200 %, « Thermomètre » se coupait
 * en « Thermomètr » et « e ». `style`, à poser par-dessus le style, est nul
 * quand tout tient ou avant la première mesure.
 */
export function useWordFit(
  texts: readonly string[],
  variant: TextVariant,
  width: number,
): { probe: ReactElement; style: TextStyle | null } {
  const fontScale = useFontScale();
  const { probe, widest } = useWidest(breakableWords(...texts), variant);
  return { probe, style: fittedTextStyle(variant, fontScale, displayFit(width, widest)) };
}
