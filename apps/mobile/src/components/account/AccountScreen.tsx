import type { ReactNode } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Screen, TopBar, useTheme, type ButtonProps } from '@/design';
import { ScrollView } from '@/design/structure/scroll';

/**
 * L'écran d'un parcours du compte (chantier 34, `a01` à `a10`) : la barre au
 * retour seul, ou 52 d'espace sans retour (« Reconnecte-toi », D16), puis une
 * pile de 16 sur 16 de marge, qui défile au-dessus du clavier.
 *
 * Remplace les pièces d'avant (`AccountParts`, chantier 28), au dessin du
 * design ; la logique reste dans chaque écran.
 *
 * Chaque étape d'un écran pose sa clé (`key`) : ses vues sont neuves. Sinon React
 * réemploie la vue du titre de l'étape d'avant pour le texte de la suivante, et
 * l'arbre d'accessibilité lisait « Code envoyé à… » comme un titre (lot 2 du 34),
 * comme le 28 avait vu un champ garder l'espacement d'un autre.
 */
export function AccountScreen({
  fallback = '/(tabs)/profile',
  back = true,
  children,
}: {
  /** Sans historique, le retour mène ici. */
  fallback?: string;
  /** `false` : ni barre ni retour, la place gardée. */
  back?: boolean;
  children: ReactNode;
}) {
  const { size } = useTheme();
  return (
    <Screen column="form">
      {back ? (
        <TopBar
          onBack={() => (router.canGoBack() ? router.back() : router.replace(fallback as never))}
        />
      ) : (
        <View style={{ height: size.topbar }} />
      )}
      <ScrollView
        contentContainerStyle={{
          gap: 16,
          paddingHorizontal: size['screen-margin'],
          paddingBottom: 40,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

/** Le bouton principal d'un parcours, sur toute la largeur, 6 sous ce qui précède. */
export function AccountPrimary(props: Omit<ButtonProps, 'block' | 'variant'>) {
  return (
    <View style={{ marginTop: 6 }}>
      <Button block {...props} />
    </View>
  );
}

/** Les boutons tertiaires sous le bouton principal, centrés, serrés contre lui. */
export function AccountSecondary({ children }: { children: ReactNode }) {
  return <View style={{ alignItems: 'center', marginTop: -6 }}>{children}</View>;
}
