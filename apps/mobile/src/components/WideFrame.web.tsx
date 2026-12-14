import { useSegments } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavShape } from '@/design/structure/column';
import { showsNav } from '@/design/structure/wide-rules';
import { SideNav } from './SideNav';

/**
 * Les écrans, et à leur gauche la navigation dès 768 points (chantier 51, D12).
 * La même structure à toutes les largeurs : une fenêtre qu'on élargit ne remonte
 * pas les écrans, et ne perd rien de ce qu'on y faisait.
 */
export function WideFrame({ children }: { children: ReactNode }) {
  const shape = useNavShape();
  const shown = showsNav(useSegments());
  return (
    <View style={styles.frame}>
      {shape !== 'bar' && shown ? <SideNav names={shape === 'names'} /> : null}
      <View style={styles.screens}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row' },
  // `minWidth` à 0 : un enfant trop large défile chez lui au lieu d'élargir l'écran.
  screens: { flex: 1, minWidth: 0 },
});
