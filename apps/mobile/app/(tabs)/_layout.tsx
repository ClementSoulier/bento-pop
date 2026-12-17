// SDK 57 : `Tabs` depuis 'expo-router' est déprécié au profit du subpath
// 'expo-router/js-tabs' (les tabs JS classiques). L'autre option,
// 'expo-router/unstable-native-tabs', rendrait des tabs natives, que la barre
// du design ne peut pas devenir.
import { useContext } from 'react';
import { View } from 'react-native';
import {
  BottomTabBarHeightCallbackContext,
  Tabs,
  type BottomTabBarProps,
} from 'expo-router/js-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { TabBar, popyTint, tabBarHeight, visibleTabs, type TabKey } from '@/design';
import { useNavShape } from '@/design/structure/column';
import {
  useBadgeRefresh,
  useNotificationBadge,
  useNotificationsEnabled,
} from '@/components/notifications/use-notifications';
import { useWaitingCapsules } from '@/components/collection/use-capsules';
import { useCollectionEnabled } from '@/components/collection/use-collection';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { UpdateNotice } from '@/components/UpdateNotice';
import { StreakNews } from '@/components/streak/StreakNews';
import { useStreakDot } from '@/components/streak/use-streak';
import { MiniPlayer } from '@/components/podcast/MiniPlayer';
import { webOr } from '@/lib/on-web';
import { selectionFeedback } from '@/lib/haptics';
import { TAB_ROUTES, tabOfRoute } from '@/lib/tab-routes';
import { useSession } from '@/state/session';

/**
 * La barre d'onglets du design system v2 (chantier 31) : La table, Trouver,
 * Compose au centre, Notifs, Profil.
 *
 * - La collection allumée (chantier 43, A1), Collection prend la place de
 *   Notifs, dont la cloche monte dans l'en-tête de La table ; éteinte, la
 *   barre est exactement celle de la 2.0.0.
 * - Les quiz allumés (chantier 58, D17), Quiz prend la place de Trouver, qui
 *   s'ouvre par la loupe de La table ; éteints, rien ne change (D19).
 * - L'app ouvre toujours Compose, et le retour d'Android y ramène (D1).
 * - La zone de notifications coupée depuis le back-office, Notifs sort de la
 *   barre et Compose devient le troisième de quatre onglets (D2).
 * - Profil montre l'avatar de la personne, sa Popy sur la teinte de sa Popy ;
 *   sans pseudo, « content » sur le jaune (D6).
 * - Changer d'onglet joue une sélection légère (D13).
 * - Le mini-lecteur des podcasts se pose sur la barre, dans le flux : il
 *   pousse les écrans (D15 du 37).
 * - Le bandeau de mise à jour se pose au-dessus des onglets, dans le flux
 *   (D8) : il prend la zone sûre du haut, et les écrans dessous la reçoivent
 *   nulle, par un `SafeAreaProvider` à eux, toujours là pour ne jamais
 *   remonter les onglets.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const notifsOn = useNotificationsEnabled();
  const collectionOn = useCollectionEnabled();
  const quizOn = useQuizEnabled();
  const refreshBadge = useBadgeRefresh();
  return (
    <View style={{ flex: 1 }}>
      <UpdateNotice />
      <StreakNews />
      <SafeAreaProvider style={{ flex: 1 }}>
        <Tabs
          initialRouteName="compose"
          // Dans un navigateur, « Précédent » revient à l'onglet d'avant (chantier 51).
          backBehavior={webOr('fullHistory', 'initialRoute')}
          screenOptions={{
            headerShown: false,
            // La hauteur que `useBottomTabBarHeight` rend avant que la barre se
            // mesure : la sienne, filet compris.
            tabBarStyle: { height: tabBarHeight(insets.bottom) },
          }}
          // Chaque changement d'onglet relit le nombre, s'il date (D9 du 24).
          screenListeners={{ focus: refreshBadge }}
          tabBar={(props) => (
            <AppTabBar {...props} tabs={visibleTabs(notifsOn, collectionOn, quizOn)} />
          )}
        >
          <Tabs.Screen name="table" options={{ title: 'La table' }} />
          <Tabs.Screen name="search" options={{ title: 'Trouver' }} />
          <Tabs.Screen name="quiz" options={{ title: 'Quiz', href: quizOn ? undefined : null }} />
          <Tabs.Screen name="compose" options={{ title: 'Compose' }} />
          <Tabs.Screen
            name="notifications"
            options={{ title: 'Notifs', href: notifsOn && !collectionOn ? undefined : null }}
          />
          <Tabs.Screen
            name="collection"
            options={{ title: 'Collection', href: collectionOn ? undefined : null }}
          />
          <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
        </Tabs>
      </SafeAreaProvider>
    </View>
  );
}

/**
 * La `TabBar` du design branchée sur la navigation : l'appui émet
 * `tabPress`, que les écrans écoutent pour remonter en haut, puis change
 * d'onglet ; la hauteur mesurée remonte à `useBottomTabBarHeight`.
 */
function AppTabBar({ state, navigation, tabs }: BottomTabBarProps & { tabs: readonly TabKey[] }) {
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const notifications = useNotificationBadge();
  const capsules = useWaitingCapsules();
  const quizWaits = useStreakDot();
  const pseudo = useSession((s) => s.profile?.pseudo);
  const avatar = useSession((s) => s.profile?.avatar);
  const popy = pseudo ? popyKeyFor(pseudo, avatar) : 'content';
  const focused = state.routes[state.index];
  // Sur un ordinateur, la navigation est à gauche (chantier 51, `SideNav`).
  const barBelow = useNavShape() === 'bar';
  return (
    <View onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}>
      <MiniPlayer />
      {barBelow ? (
        <TabBar
          active={tabOfRoute(focused?.name)}
          tabs={tabs}
          notifs={notifications}
          capsules={capsules}
          quizWaits={quizWaits}
          mood={popy}
          color={popyTint(popy)}
          onSelect={(tab) => {
            const route = state.routes.find((r) => r.name === TAB_ROUTES[tab]);
            if (!route) return;
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (route.key === focused?.key || event.defaultPrevented) return;
            selectionFeedback();
            navigation.navigate(route.name, route.params);
          }}
        />
      ) : null}
    </View>
  );
}
