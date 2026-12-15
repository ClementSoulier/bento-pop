import { router, useRootNavigationState, useSegments, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavShape } from '@/design/structure/column';
import { showsNav } from '@/design/structure/wide-rules';
import { panelParent } from '@/lib/panel-parent';
import { SideNav } from './SideNav';
import { SkipLink } from './SkipLink';
import { useWebPage } from './web-page';

/**
 * Les écrans, et à leur gauche la navigation dès 768 points (chantier 51, D12).
 * La même structure à toutes les largeurs : une fenêtre qu'on élargit ne remonte
 * pas les écrans, et ne perd rien de ce qu'on y faisait.
 */
export function WideFrame({ children }: { children: ReactNode }) {
  const shape = useNavShape();
  const shown = showsNav(useSegments());
  useScreenBehindPanel();
  useWebPage();
  return (
    <View style={styles.frame}>
      {shape !== 'bar' && shown ? <SkipLink /> : null}
      {shape !== 'bar' && shown ? <SideNav names={shape === 'names'} /> : null}
      <View role="main" style={styles.screens}>
        {children}
      </View>
    </View>
  );
}

/**
 * Une feuille ouverte par son adresse, ou par une page rechargée : l'écran qui la
 * porte se pose derrière elle, et la fermer y mène. Au premier écran seulement.
 */
function useScreenBehindPanel() {
  const segments = useSegments() as readonly string[];
  const root = useRootNavigationState();
  // L'état racine d'expo-router enveloppe la pile de l'app dans une route `__root`.
  const stack = root?.routes[0]?.state ?? root;
  const parent = panelParent(segments, stack?.routes.length ?? 0);
  useEffect(() => {
    if (!parent) return;
    const here = `${window.location.pathname}${window.location.search}` as Href;
    router.replace(parent);
    router.push(here);
  }, [parent]);
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row' },
  // `minWidth` à 0 : un enfant trop large défile chez lui au lieu d'élargir l'écran.
  screens: { flex: 1, minWidth: 0 },
});
