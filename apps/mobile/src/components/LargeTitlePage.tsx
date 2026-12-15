import { useState, type ReactNode } from 'react';
import { View, type ScrollViewProps } from 'react-native';
import { Text, TopBar, useTheme } from '@/design';
import { ScrollView } from '@/design/structure/scroll';

export type LargeTitlePageProps = Omit<ScrollViewProps, 'children' | 'onScroll'> & {
  title: string;
  /** Sous le grand titre : « Mon Bento Pop · v2.0.0 ». */
  subtitle?: string;
  onBack: () => void;
  children: ReactNode;
};

/**
 * Une page au grand titre qui se replie (chantier 34, D9) : en haut, la `TopBar`
 * au grand titre (`g01`) ; passé sous la barre, le titre y remonte, en ligne, avec
 * un filet (`g02`), comme la page d'un compte depuis le 33 (`r02`).
 *
 * La barre au retour reste en place, et le grand titre défile avec la page : la
 * ligne du retour de la `TopBar` au grand titre fait 48 de haut, la barre en ligne
 * 52 ; le titre commence donc 4 plus haut dans la page, pour tomber au même
 * point que sur la maquette. Le retour est le même bouton du haut en bas.
 */
export function LargeTitlePage({
  title,
  subtitle,
  onBack,
  children,
  ...scroll
}: LargeTitlePageProps) {
  const { size } = useTheme();
  const [titled, setTitled] = useState(false);
  // Le bas du grand titre, mesuré : la barre le prend une fois qu'il est passé dessous.
  const [threshold, setThreshold] = useState(40);
  return (
    <>
      <TopBar onBack={onBack} title={titled ? title : undefined} border={titled} />
      <ScrollView
        scrollEventThrottle={16}
        {...scroll}
        onScroll={(event) => {
          const under = event.nativeEvent.contentOffset.y > threshold;
          setTitled((was) => (was === under ? was : under));
        }}
      >
        <View
          onLayout={(event) => setThreshold(event.nativeEvent.layout.height - 10)}
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            minHeight: size.topbar - 4,
            paddingTop: 2,
            paddingRight: 8,
            paddingBottom: 10,
            paddingLeft: size['screen-margin'],
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="title-1" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text variant="subhead" color="text-secondary" style={{ marginTop: 2 }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {children}
      </ScrollView>
    </>
  );
}
