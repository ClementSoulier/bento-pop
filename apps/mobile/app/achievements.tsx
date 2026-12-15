import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { AchievementGroups } from '@/components/achievements/AchievementSection';
import { AchievementSheet, type ShownMedal } from '@/components/achievements/AchievementSheet';
import { useAccountAchievements } from '@/components/achievements/use-achievements';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import { allAchievementGroups, tallyAccessibilityLabel, tallyLabel } from '@/lib/achievements';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useSession } from '@/state/session';

/**
 * L'écran poussé « Succès », chantier 42 (b10) : au-delà de 15 succès, son
 * profil se resserre, et « Voir les 18 succès » mène ici. Tout : « 7 sur
 * 18 », ses obtenus, puis tous ceux à débloquer, dans l'ordre du
 * back-office, avec leur progression. Chaque médaille ouvre sa feuille.
 *
 * Son propre compte seulement : le profil d'un autre ne montre que ses
 * obtenus, et ne se resserre pas autrement (b04). Poussé sur les onglets, il
 * garde leur barre, comme la page d'un compte.
 */
export default function AchievementsScreen() {
  const { size } = useTheme();
  const width = useScreenWidth('feed');
  const userId = useSession((s) => s.user?.id ?? null);
  const { ready, views, tally } = useAccountAchievements(userId, true);
  const groups = useMemo(() => (ready ? allAchievementGroups(views) : []), [ready, views]);
  const [medal, setMedal] = useState<ShownMedal | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <Screen column="feed">
      <TopBar
        title="Succès"
        border
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.profil))}
      />
      <ScrollView
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: 32,
          paddingHorizontal: Math.max(tableSideInset(width), size['screen-margin']),
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {tally ? (
          <Text variant="label-l" accessibilityLabel={tallyAccessibilityLabel(tally)}>
            {tallyLabel(tally)}
          </Text>
        ) : null}
        <View>
          <AchievementGroups
            groups={groups}
            onOpen={(view) => {
              setMedal({ key: view.key, unlockedAt: view.unlockedAt, value: view.value });
              setOpen(true);
            }}
          />
        </View>
      </ScrollView>
      <RouteTabBar />
      <AchievementSheet medal={medal} visible={open} isOwn onClose={() => setOpen(false)} />
    </Screen>
  );
}
