import { createContext, useContext, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  Text as NativeText,
  useWindowDimensions,
  type TextProps as NativeTextProps,
} from 'react-native';
import { useTextLayout } from './text-layout';
import { useTheme } from './theme';
import type { ColorToken } from './tokens';
import { lineSlackStyle, textStyle, type TextVariant, type TextWeight } from './type';

export type TextProps = NativeTextProps & {
  /** Un des 22 styles du design, `body` par défaut. */
  variant?: TextVariant;
  /** Un token de couleur, `text-primary` par défaut. */
  color?: ColorToken;
  /** La graisse d'un état (l'onglet courant passe à 600) ; la taille reste celle du style. */
  weight?: TextWeight;
  /**
   * À la taille par défaut, quelle que soit celle du système : seulement sur
   * l'image partagée, qui sort la même pour tout le monde (D14 du 32).
   */
  fixed?: boolean;
};

const FixedScale = createContext(false);

/**
 * Tout ce qu'il contient s'écrit à la taille par défaut, les cases du plateau
 * comprises : l'image partagée (D14 du 32) est composée en points pour
 * 1 080 × 1 920 et ne peut pas suivre la police de la personne qui partage.
 */
export function FixedFontScale({ children }: { children: ReactNode }) {
  return <FixedScale.Provider value>{children}</FixedScale.Provider>;
}

/** La taille du texte du système, ou 1 sous `FixedFontScale`. */
export function useFontScale(): number {
  const { fontScale } = useWindowDimensions();
  return useContext(FixedScale) ? 1 : fontScale;
}

/**
 * Le seul texte du design system v2 (chantier 30, D8) : la police, la taille,
 * la hauteur de ligne, l'approche et la casse de son style, la couleur de son
 * token.
 *
 * Il applique lui-même la taille du système, plafonnée selon la catégorie de
 * son style, comme les textes du chantier 7 : React Native 0.86 ne plafonne
 * pas `lineHeight` sur Android. `allowFontScaling` est donc posé après les
 * props, pour que l'appelant ne puisse pas le rendre à la plateforme.
 *
 * Sous iOS, la hauteur de ligne finale, la sienne ou celle de l'appelant,
 * perd un centième de point (`lineSlackStyle`) : sans quoi un texte posé à
 * cheval sur 2 048 points du haut ou plus loin peut perdre sa dernière ligne.
 */
export function Text({
  variant = 'body',
  color = 'text-primary',
  weight,
  fixed,
  style,
  onTextLayout,
  ...props
}: TextProps) {
  const systemScale = useFontScale();
  const { colors } = useTheme();
  const textLayout = useTextLayout(onTextLayout);
  const fontScale = fixed ? 1 : systemScale;
  const designStyle = [textStyle(variant, fontScale, weight), { color: colors[color] }, style];
  const slack = lineSlackStyle(StyleSheet.flatten(designStyle).lineHeight, Platform.OS);
  return (
    <NativeText
      {...props}
      {...textLayout}
      allowFontScaling={false}
      style={slack ? [designStyle, slack] : designStyle}
    />
  );
}
