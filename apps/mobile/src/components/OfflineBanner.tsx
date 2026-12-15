import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef } from 'react';
import { Banner, useTheme } from '@/design';
import { connectionAnnouncement } from '@/lib/announce';
import { useIsOffline } from '@/lib/use-is-offline';
import { offlineBannerHeight } from '@/lib/offline-banner';
import { usePageLevel } from '@/state/page-level';

/**
 * Le bandeau « Pas de connexion » quand l'appareil est hors ligne : le `Banner`
 * « offline » du design (chantier 33, D9, `t07`), la barre d'état peinte en encre
 * au-dessus de lui, comme la bande, ses lettres passées en clair.
 *
 * Posé en absolu par-dessus la zone sûre pour rester visible quel que soit
 * l'écran courant ; les écrans réservent sa hauteur sous leur zone sûre
 * (`useOfflineInset`, `Screen`), si bien qu'il pousse l'écran au lieu de le
 * recouvrir. Il s'efface quand la connexion revient.
 *
 * Occupe le haut de l'écran en `zIndex` 1000 : il passe devant le bandeau de
 * mise à jour, qui de son côté s'efface hors ligne. La détection réseau vit
 * dans `useIsOffline`, partagée entre les deux.
 *
 * Sur iPhone, une page ouverte depuis une feuille recouvre la racine : la place du
 * bandeau y restait vide. Chaque étage de la pile a donc le sien (`level`, cf.
 * `pages-over-sheets.ios.tsx`), montré quand une de ses pages est devant ; celui de
 * la racine reste là, derrière une feuille, et lui seul s'annonce.
 */
export function OfflineBanner({ level = 0 }: { level?: number }) {
  const offline = useIsOffline();
  const levelInFront = usePageLevel((s) => s.level);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Le bandeau apparaît et disparaît tout seul : il s'annonce, dans les deux
  // sens. Le premier rendu ne dit rien, il ne raconte aucun changement.
  const previous = useRef(offline);
  useEffect(() => {
    if (previous.current === offline) return;
    previous.current = offline;
    if (level === 0) AccessibilityInfo.announceForAccessibility(connectionAnnouncement(offline));
  }, [offline, level]);

  if (!offline || (level > 0 && level !== levelInFront)) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        paddingTop: insets.top,
        backgroundColor: colors['toast-bg'],
      }}
    >
      <StatusBar style="light" />
      {/* La hauteur que les écrans réservent : cf. `useOfflineInset`. */}
      <View style={{ height: offlineBannerHeight(fontScale), justifyContent: 'center' }}>
        <Banner tone="offline" />
      </View>
    </View>
  );
}
