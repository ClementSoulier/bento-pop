import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Achievements, Button, SectionHeader, Text } from '@/design';
import {
  achievementAccessibilityLabel,
  achievementProgress,
  achievementSection,
  tallyAccessibilityLabel,
  tallyLabel,
  type AchievementGroup,
  type AchievementView,
} from '@/lib/achievements';
import { PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import { usePushTarget } from '@/state/push-target';
import { AchievementSheet, type ShownMedal } from './AchievementSheet';
import { useAccountAchievements } from './use-achievements';

/** L'écran poussé « Succès », au-delà de 15 (b10). */
export const ACHIEVEMENTS_ROUTE = '/achievements';

/**
 * « Succès », sur la page d'un compte, chantier 27 (D2), au dessin du chantier
 * 42 (`achievementSection`) :
 *
 * - **son profil** (b01) : « 5 sur 11 », ses obtenus, puis ceux à débloquer en
 *   retrait, avec leur progression ; rien d'obtenu (b09), une phrase pour le
 *   premier ; au-delà de 15 (b10), ses obtenus, les trois plus proches et
 *   « Voir les 18 succès » ;
 * - **le profil d'un autre** (b04) : ses obtenus et « 4 sur 11 » ; rien sans
 *   obtenu ;
 * - **sans la base migrée** (D12) : ses obtenus, comme la 2.0.0.
 *
 * Chaque médaille se touche et ouvre sa feuille (b02, b03). Le tap du push
 * d'un succès, ou « Voir » sur son toast, ouvre sa feuille ici, sur son
 * propre profil.
 */
export function AchievementSection({
  userId,
  isOwn,
  onShare,
}: {
  userId: string | null;
  isOwn: boolean;
  /** Partager son bento : le bouton de Premier abonné et de Dix abonnés. */
  onShare?: () => void;
}) {
  const { ready, source, views, tally, fetching, refetch } = useAccountAchievements(userId, isOwn);
  const model = useMemo(
    () => (ready ? achievementSection({ views, tally, isOwn, source }) : null),
    [ready, views, tally, isOwn, source],
  );
  const [medal, setMedal] = useState<ShownMedal | null>(null);
  const [open, setOpen] = useState(false);
  const show = (view: AchievementView) => {
    setMedal({ key: view.key, unlockedAt: view.unlockedAt, value: view.value });
    setOpen(true);
  };

  // Le tap du push d'un succès, ou « Voir » sur son toast (chantier 42) : sa
  // feuille, une fois la médaille lue. Absente, ses succès se relisent une
  // fois, puis la demande s'oublie : un push resté d'un autre compte n'ouvre rien.
  const spotlight = usePushTarget((s) => s.achievementSpotlight);
  const retried = useRef<string | null>(null);
  useEffect(() => {
    if (!isOwn || !spotlight || !ready || fetching) return;
    const found = views.find((view) => view.key === spotlight && view.unlockedAt !== null);
    if (found) {
      usePushTarget.getState().takeAchievementSpotlight();
      setMedal({ key: found.key, unlockedAt: found.unlockedAt, value: found.value });
      setOpen(true);
      return;
    }
    if (retried.current !== spotlight) {
      retried.current = spotlight;
      void refetch();
      return;
    }
    usePushTarget.getState().takeAchievementSpotlight();
  }, [isOwn, spotlight, ready, fetching, views, refetch]);

  if (!model) return null;
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader
        title="Succès"
        meta={model.tally ? tallyLabel(model.tally) : undefined}
        metaAccessibilityLabel={model.tally ? tallyAccessibilityLabel(model.tally) : undefined}
      />
      {model.hint ? (
        <Text variant="body" color="text-secondary">
          {model.hint}
        </Text>
      ) : null}
      <AchievementGroups groups={model.groups} onOpen={show} />
      {model.seeAll !== null ? (
        <Button
          block
          variant="secondary"
          label={`Voir les ${model.seeAll} succès`}
          onPress={() => router.push(ACHIEVEMENTS_ROUTE)}
          style={{ marginTop: 8 }}
        />
      ) : null}
      <AchievementSheet
        medal={medal}
        visible={open}
        isOwn={isOwn}
        onShare={onShare}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

/**
 * Les grilles de médailles, chacune sous son intitulé en capitales
 * (« Obtenus », « À débloquer », « Les plus proches ») quand elle en a un ;
 * un intitulé pour les lecteurs d'écran, qui passent de l'un à l'autre.
 */
export function AchievementGroups({
  groups,
  onOpen,
}: {
  groups: readonly AchievementGroup[];
  onOpen: (view: AchievementView) => void;
}) {
  return (
    <View style={{ gap: 24 }}>
      {groups.map((group, index) => (
        <View key={group.title ?? `groupe-${index}`} style={{ gap: 14 }}>
          {group.title ? (
            <Text variant="eyebrow" color="text-secondary" accessibilityRole="header">
              {group.title}
            </Text>
          ) : null}
          <Achievements
            items={group.items.map((view) => ({
              key: view.key,
              label: view.title,
              mood: view.popy,
              color: view.tint,
              locked: view.unlockedAt === null,
              progress: achievementProgress(view),
              accessibilityLabel: achievementAccessibilityLabel(view),
              accessibilityHint:
                view.unlockedAt === null
                  ? 'Dit comment débloquer ce succès'
                  : 'Dit ce que récompense ce succès, et quand il a été débloqué',
              onPress: () => onOpen(view),
            }))}
          />
        </View>
      ))}
    </View>
  );
}
