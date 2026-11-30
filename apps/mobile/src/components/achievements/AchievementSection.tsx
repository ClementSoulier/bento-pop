import { View } from 'react-native';
import { Achievements, SectionHeader, popyTint } from '@/design';
import { achievementLabel, shownAchievements } from '@/lib/achievements';
import { PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import { useAchievements, useAchievementsEnabled } from './use-achievements';

/**
 * « Succès », sur la page d'un compte, chantier 27 (D2), au dessin du design
 * (chantier 33, `r02`) : le titre de section, puis les médailles d'`Achievements`,
 * chacune son Popy sur sa teinte (D18). Rien sans succès : la page ne change pas.
 */
export function AchievementSection({ userId }: { userId: string | null }) {
  const enabled = useAchievementsEnabled();
  const { data } = useAchievements(userId);
  const medals = shownAchievements(data);
  if (!enabled || medals.length === 0) return null;
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader title="Succès" />
      <Achievements
        items={medals.map((medal) => ({
          key: medal.key,
          label: medal.title,
          mood: medal.popy,
          color: popyTint(medal.popy),
          accessibilityLabel: achievementLabel(medal.key),
        }))}
      />
    </View>
  );
}
