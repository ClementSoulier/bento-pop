import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { ThemeProvider, useTheme, type Scheme } from '../theme';
import { BrandGround } from './BrandGround';
import { ColumnFrame, columnProps, useScreenAir } from './column';
import type { Column } from './wide-rules';

export type ScreenTone = 'app' | 'surface' | 'sunken' | 'brand';

export type ScreenProps = {
  /** `app` par défaut ; `brand`, le jaune à pois, pour les moments de marque seulement. */
  tone?: ScreenTone;
  /** Le thème du sous-arbre ; le sombre ne sert qu'au catalogue tant qu'il n'est pas décliné. */
  theme?: Scheme;
  /** `false` pour peindre sous la barre d'état. */
  safeTop?: boolean;
  /** Le nom de la région, si l'écran en a besoin. */
  label?: string;
  /**
   * Sa colonne dans un navigateur d'ordinateur (chantier 51, D12) : `list` par
   * défaut. Sans effet dans l'app. L'écran qui calcule sa largeur donne la même à
   * `useScreenWidth`.
   */
  column?: Column;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Le cadre d'un écran (chantier 30, famille de la structure) : son fond, son
 * thème, et la zone sûre du haut, laissée vide et de la couleur de l'écran.
 */
export function Screen({
  tone = 'app',
  theme,
  safeTop = true,
  label,
  column = 'list',
  children,
  style,
}: ScreenProps) {
  const body = (
    <ScreenBody tone={tone} safeTop={safeTop} label={label} column={column} style={style}>
      {children}
    </ScreenBody>
  );
  return theme ? <ThemeProvider scheme={theme}>{body}</ThemeProvider> : body;
}

function ScreenBody({
  tone,
  safeTop,
  label,
  column,
  children,
  style,
}: Required<Pick<ScreenProps, 'tone' | 'safeTop' | 'column'>> &
  Pick<ScreenProps, 'label' | 'children' | 'style'>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Hors connexion, la place du bandeau sous la zone sûre (chantier 33, D9) : il
  // pousse l'écran au lieu de le recouvrir, sur tous les écrans du design.
  const offlineInset = useOfflineInset();
  const air = useScreenAir();
  const frame: StyleProp<ViewStyle> = [
    { flex: 1, paddingTop: (safeTop ? insets.top : 0) + offlineInset + air },
    style,
  ];
  const region = { ...(label ? { accessibilityLabel: label } : {}), ...columnProps(column) };
  const content = <ColumnFrame column={column}>{children}</ColumnFrame>;
  if (tone === 'brand') {
    return (
      <BrandGround {...region} style={frame}>
        {content}
      </BrandGround>
    );
  }
  const backgrounds = {
    app: colors['bg-app'],
    surface: colors['bg-surface'],
    sunken: colors['bg-sunken'],
  };
  return (
    <View {...region} style={[{ backgroundColor: backgrounds[tone] }, frame]}>
      {content}
    </View>
  );
}
