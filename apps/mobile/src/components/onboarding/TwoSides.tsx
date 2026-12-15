import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { FULL_BLEED } from '@/design/structure/column';

/**
 * Deux moitiés côte à côte au milieu de la fenêtre (chantier 51, planche 5) : ce
 * qu'on lit et ce qu'on fait à gauche, un bento à droite. Pour l'accueil et le
 * pseudo, sur un ordinateur : ils n'ont pas de navigation. La page défile si la
 * fenêtre est plus basse que son contenu.
 */
export function TwoSides({
  gap,
  width,
  first,
  second,
}: {
  gap: number;
  /** La largeur de la moitié gauche. */
  width: number;
  first: ReactNode;
  second: ReactNode;
}) {
  return (
    <ScrollView
      {...FULL_BLEED}
      style={{ flex: 1 }}
      contentContainerStyle={{
        flexGrow: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
        paddingHorizontal: 40,
        paddingVertical: 24,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width, flexShrink: 1 }}>{first}</View>
      {second}
    </ScrollView>
  );
}
