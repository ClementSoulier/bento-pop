import { Platform } from 'react-native';
import { useFontScale } from '@/design/Text';
import { DEEP_TEXT_LINE_SLACK, textStyle, type TextVariant } from '@/design/type';

/**
 * La hauteur de ligne d'un texte de l'écran d'un podcast qui peut passer à la
 * ligne, un centième de point plus courte sous iOS (`DEEP_TEXT_LINE_SLACK`) :
 * l'écran défile, et ses textes descendent bien au-delà de 1 024 points dès
 * que la police grandit. Rien ne change sous Android.
 */
export function useDeepLine(variant: TextVariant): { lineHeight: number } | null {
  const fontScale = useFontScale();
  if (Platform.OS !== 'ios') return null;
  return { lineHeight: textStyle(variant, fontScale).lineHeight - DEEP_TEXT_LINE_SLACK };
}
