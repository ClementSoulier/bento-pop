import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Achievements, SectionHeader } from '@/design';
import { achievementAccessibilityLabel } from '@/lib/achievements';
import { PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import { usePushTarget } from '@/state/push-target';
import { AchievementSheet, type ShownMedal } from './AchievementSheet';
import { useAccountAchievements } from './use-achievements';

/**
 * « Succès », sur la page d'un compte, chantier 27 (D2), au dessin du design
 * (chantier 33, `r02`) : le titre de section, puis les médailles d'`Achievements`,
 * chacune son Popy sur sa teinte (D18). Rien sans succès : la page ne change pas.
 *
 * Depuis le retour de recette de la 2.0.0 (D3), chaque médaille se touche et
 * ouvre sa feuille : ce qu'elle récompense, et quand elle a été débloquée.
 *
 * Depuis le chantier 42 (lot 3), les médailles viennent du catalogue de la
 * base : leur Popy et leur teinte (D20 de la roadmap), et les succès créés
 * au back-office. Le tap du push d'un succès ouvre sa feuille ici, sur son
 * propre profil. Ceux à débloquer et leur progression viennent au lot 4.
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
  const { ready, views, fetching, refetch } = useAccountAchievements(userId, isOwn);
  const medals = useMemo(() => views.filter((view) => view.unlockedAt !== null), [views]);
  const [medal, setMedal] = useState<ShownMedal | null>(null);
  const [open, setOpen] = useState(false);

  // Le tap du push d'un succès (chantier 42) : sa feuille, une fois la
  // médaille lue. Absente, ses succès se relisent une fois, puis la demande
  // s'oublie : un push resté d'un autre compte n'ouvre rien.
  const spotlight = usePushTarget((s) => s.achievementSpotlight);
  const retried = useRef<string | null>(null);
  useEffect(() => {
    if (!isOwn || !spotlight || !ready || fetching) return;
    const found = medals.find((view) => view.key === spotlight);
    if (found?.unlockedAt) {
      usePushTarget.getState().takeAchievementSpotlight();
      setMedal({ key: found.key, unlockedAt: found.unlockedAt });
      setOpen(true);
      return;
    }
    if (retried.current !== spotlight) {
      retried.current = spotlight;
      void refetch();
      return;
    }
    usePushTarget.getState().takeAchievementSpotlight();
  }, [isOwn, spotlight, ready, fetching, medals, refetch]);

  if (!ready || medals.length === 0) return null;
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader title="Succès" />
      <Achievements
        items={medals.map((view) => ({
          key: view.key,
          label: view.title,
          mood: view.popy,
          color: view.tint,
          accessibilityLabel: achievementAccessibilityLabel(view),
          accessibilityHint: 'Dit ce que récompense ce succès, et quand il a été débloqué',
          onPress: () => {
            setMedal({ key: view.key, unlockedAt: view.unlockedAt ?? '' });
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
