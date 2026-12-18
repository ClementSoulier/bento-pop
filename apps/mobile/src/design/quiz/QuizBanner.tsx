import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { QuizTint } from '@/lib/quiz';
import { useIsOffline } from '@/lib/use-is-offline';
import { IconButton } from '../actions/IconButton';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { useNavShape } from '../structure/column';
import { Text } from '../Text';
import { ThemeProvider, useTheme } from '../theme';
import { QuizGround } from './QuizGround';
import { quizLook } from './quiz-look';

/** La rangée du retour, et les pois du bandeau. */
export const BACK_ROW = 48;
const DOTS = 16;
/** Ce que le bandeau peint au-dessus de lui : l'élan d'un défilement tiré vers le bas. */
export const OVERSCROLL = 600;

/**
 * Le haut du bandeau d'un thème (chantier 58, §4), qui reste en place : la barre
 * d'état et le retour, sur la couleur du thème. L'heure y prend l'encre du bandeau,
 * noire sur une teinte même en sombre, blanche sur un angle même en clair ; hors
 * connexion, le bandeau noir du haut la garde en blanc.
 *
 * `title`, le nom du thème une fois le sien parti sous la barre. Le lecteur d'écran
 * l'a déjà dans la page.
 *
 * `floating` : posée sur l'image d'une œuvre (chantier 60). `bare`, sans fond, tant que
 * rien ne passe dessous : le retour s'écrirait sur la puce et le nom.
 */
export function QuizBannerBar({
  tint,
  title,
  onBack,
  floating,
  bare,
}: {
  tint: QuizTint | null;
  title?: string;
  onBack: () => void;
  floating?: boolean;
  bare?: boolean;
}) {
  const { colors, palette, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const offline = useIsOffline();
  const wide = useNavShape() !== 'bar';
  const look = quizLook(tint, scheme);
  const bar = (
    <ThemeProvider scheme={look.scheme}>
      {focused && !offline ? (
        <StatusBar style={look.scheme === 'light' ? 'dark' : 'light'} />
      ) : null}
      <View
        pointerEvents="box-none"
        style={[
          {
            paddingTop: insets.top,
            overflow: 'hidden',
            borderTopLeftRadius: wide ? 24 : 0,
            borderTopRightRadius: wide ? 24 : 0,
          },
          bare ? null : { backgroundColor: palette[look.ground] },
        ]}
      >
        {/* Le motif part du bas : il se prolonge sans couture dans le titre. */}
        {bare ? null : (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: DOTS * 10 }}>
            <QuizGround look={look} step={DOTS} />
          </View>
        )}
        <View
          pointerEvents="box-none"
          style={{
            height: BACK_ROW,
            paddingHorizontal: 8,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <IconButton icon="caret-left" label="Retour" onPress={onBack} />
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={{ flex: 1, paddingLeft: 4, paddingRight: 48 }}
          >
            {title ? (
              <Text
                variant="label-l"
                numberOfLines={1}
                style={{ textAlign: 'center', color: palette[look.ink] }}
              >
                {title}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </ThemeProvider>
  );
  if (!floating) return bar;
  return (
    <View
      pointerEvents="box-none"
      style={[
        { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
        // L'image qui passe dessous ne doit pas se voir dans ses coins arrondis.
        wide && !bare ? { backgroundColor: colors['bg-app'] } : null,
      ]}
    >
      {bar}
    </View>
  );
}

/** Le nom du thème et où l'on en est : il défile avec la page, sous son retour. */
export function QuizBannerTitle({
  tint,
  icon,
  title,
  progress,
}: {
  tint: QuizTint | null;
  icon: IconName;
  title: string;
  progress: string;
}) {
  const { palette, scheme } = useTheme();
  const look = quizLook(tint, scheme);
  return (
    <View style={{ backgroundColor: palette[look.ground] }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: -OVERSCROLL,
          height: OVERSCROLL,
          backgroundColor: palette[look.ground],
        }}
      />
      <QuizGround look={look} step={DOTS} />
      <View style={{ paddingTop: 2, paddingHorizontal: 20, paddingBottom: 18, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Icon name={icon} size={38} tint={palette[look.icon]} />
          <Text
            variant="title-1"
            accessibilityRole="header"
            style={{ flex: 1, color: palette[look.ink] }}
          >
            {title}
          </Text>
        </View>
        <Text
          variant="subhead"
          weight={500}
          style={{ color: palette[look.soft], fontVariant: ['tabular-nums'] }}
        >
          {progress}
        </Text>
      </View>
    </View>
  );
}
