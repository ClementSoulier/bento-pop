import { hide as hideNativeSplash } from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { BrandGround, Logo, Popy } from '@/design';

/**
 * Le lancement côté JavaScript, tant que les polices, la session anonyme et la
 * configuration de l'app ne sont pas là (chantier 31, D11).
 *
 * Sans maquette, il est composé des éléments de l'accueil, sur le même jaune :
 * Popy reste à la place, au centre et à la taille de celle du lancement natif
 * (`assets/splash-icon.png`, 176 points), qui prend ses pois, son logo et son
 * dandinement, sans saut.
 *
 * Sa légende « Mise à jour… » est partie avec le rechargement au lancement
 * (12 quater, 1er décembre 2026) : une mise à jour à distance s'applique au
 * démarrage suivant, sans rien montrer.
 *
 * Rendu hors de l'arbre de l'app : le thème y est celui par défaut.
 */
export function Splash() {
  return (
    <BrandGround
      onLayout={() => hideNativeSplash()}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <StatusBar style="dark" />
      <View style={{ alignItems: 'center' }}>
        <View style={{ position: 'absolute', bottom: '100%', marginBottom: 28 }}>
          <Logo height={40} />
        </View>
        <Popy mood="content" size={176} wiggle />
      </View>
    </BrandGround>
  );
}
