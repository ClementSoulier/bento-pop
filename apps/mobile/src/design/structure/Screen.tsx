import type { ReactNode } from 'react';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsOffline } from '@/lib/use-is-offline';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { ThemeProvider, useTheme, type Scheme } from '../theme';
import { BrandGround } from './BrandGround';
import { ColumnFrame, columnProps, useScreenAir } from './column';
import type { Column } from './wide-rules';

export type ScreenTone = 'app' | 'surface' | 'sunken' | 'brand';

export type ScreenProps = {
  /** `app` par défaut ; `brand`, le jaune à pois, pour les moments de marque seulement. */
  tone?: ScreenTone;
  /** Le thème du sous-arbre, pour le catalogue : celui de l'app sinon, et toujours clair en `brand`. */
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
 *
 * Un écran jaune reste celui de la marque dans les deux thèmes (chantier 55,
 * D3) : tout ce qu'il contient se lit en clair.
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
  const around = useTheme();
  const scheme = tone === 'brand' ? 'light' : theme;
  if (!scheme) return body;
  return (
    <ThemeProvider scheme={scheme}>
      {tone === 'brand' && around.scheme === 'dark' ? <InkStatusBar /> : null}
      {body}
    </ThemeProvider>
  );
}

/**
 * En thème sombre, la barre d'état passe en blanc : un écran jaune la redemande
 * en noir tant qu'il est devant. Hors connexion, le bandeau noir du haut la
 * garde en blanc.
 */
function InkStatusBar() {
  const focused = useIsFocused();
  const offline = useIsOffline();
  return focused && !offline ? <StatusBar style="dark" /> : null;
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
  const region = {
    ...(label ? { accessibilityLabel: label } : {}),
    ...columnProps(column, tone === 'brand'),
  };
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
