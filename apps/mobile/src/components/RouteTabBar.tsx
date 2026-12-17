import { router, useRootNavigationState } from 'expo-router';
import { View } from 'react-native';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { TabBar, popyTint, visibleTabs, type TabKey } from '@/design';
import { useNavShape } from '@/design/structure/column';
import {
  useNotificationBadge,
  useNotificationsEnabled,
} from '@/components/notifications/use-notifications';
import { useWaitingCapsules } from '@/components/collection/use-capsules';
import { useCollectionEnabled } from '@/components/collection/use-collection';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { useStreakDot } from '@/components/streak/use-streak';
import { MiniPlayer } from '@/components/podcast/MiniPlayer';
import { selectionFeedback } from '@/lib/haptics';
import { TAB_HREFS, originTab } from '@/lib/tab-routes';
import { useSession } from '@/state/session';

/**
 * La barre d'onglets sous un écran poussé sur les onglets, la page d'un compte
 * (chantier 33, D7 ; D4 du 31) et l'article (chantier 36) : la `TabBar` du
 * design, celle des onglets, avec l'onglet d'où l'on vient actif. Toucher un
 * onglet referme les écrans poussés et l'ouvre, celui d'où l'on vient compris,
 * comme on revient à la racine d'un onglet. Les routes ne bougent pas : l'écran
 * porte sa barre, et le mini-lecteur des podcasts au-dessus d'elle (chantier
 * 37). Les mêmes onglets que la barre des onglets, Collection compris (43), et
 * Quiz (58).
 *
 * `fallback`, l'onglet à garder allumé quand aucun ne l'est sous l'écran, l'app
 * ouverte sur lui par un lien, ou quand celui d'où l'on vient a quitté la barre.
 */
export function RouteTabBar({ fallback }: { fallback?: TabKey } = {}) {
  const notifsOn = useNotificationsEnabled();
  const collectionOn = useCollectionEnabled();
  const quizOn = useQuizEnabled();
  const notifications = useNotificationBadge();
  const capsules = useWaitingCapsules();
  const quizWaits = useStreakDot();
  const pseudo = useSession((s) => s.profile?.pseudo);
  const avatar = useSession((s) => s.profile?.avatar);
  const popy = pseudo ? popyKeyFor(pseudo, avatar) : 'content';
  const tabs = visibleTabs(notifsOn, collectionOn, quizOn);
  const origin = originTab(useRootNavigationState());
  const active = fallback && !(origin && tabs.includes(origin)) ? fallback : origin;
  // Sur un ordinateur, la navigation est à gauche (chantier 51, `SideNav`).
  if (useNavShape() !== 'bar') return <MiniPlayer />;
  return (
    <View>
      <MiniPlayer />
      <TabBar
        active={active}
        tabs={tabs}
        notifs={notifications}
        capsules={capsules}
        quizWaits={quizWaits}
        mood={popy}
        color={popyTint(popy)}
        onSelect={(tab) => {
          selectionFeedback();
          router.dismissTo(TAB_HREFS[tab]);
        }}
      />
    </View>
  );
}
