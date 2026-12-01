import { useState } from 'react';
import { View } from 'react-native';
import { Achievements, SectionHeader, popyTint } from '@/design';
import { achievementLabel, shownAchievements } from '@/lib/achievements';
import { PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import { AchievementSheet, type ShownMedal } from './AchievementSheet';
import { useAchievements, useAchievementsEnabled } from './use-achievements';

/**
 * « Succès », sur la page d'un compte, chantier 27 (D2), au dessin du design
 * (chantier 33, `r02`) : le titre de section, puis les médailles d'`Achievements`,
 * chacune son Popy sur sa teinte (D18). Rien sans succès : la page ne change pas.
 *
 * Depuis le retour de recette de la 2.0.0 (D3), chaque médaille se touche et
 * ouvre sa feuille : ce qu'elle récompense, et quand elle a été débloquée.
 */
export function AchievementSection({
  userId,
  pseudo,
  isOwn,
}: {
  userId: string | null;
  pseudo: string;
  isOwn: boolean;
}) {
  const enabled = useAchievementsEnabled();
  const { data } = useAchievements(userId);
  const medals = shownAchievements(data);
  const [medal, setMedal] = useState<ShownMedal | null>(null);
  const [open, setOpen] = useState(false);
  if (!enabled || medals.length === 0) return null;
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader title="Succès" />
      <Achievements
        items={medals.map((shown) => ({
          key: shown.key,
          label: shown.title,
          mood: shown.popy,
          color: popyTint(shown.popy),
          accessibilityLabel: achievementLabel(shown.key),
          accessibilityHint: 'Dit ce que récompense ce succès, et quand il a été débloqué',
          onPress: () => {
            setMedal({ key: shown.key, unlockedAt: shown.unlockedAt });
            setOpen(true);
          },
        }))}
      />
      <AchievementSheet
        medal={medal}
        visible={open}
        isOwn={isOwn}
        pseudo={pseudo}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
