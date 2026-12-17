import { useRef } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  MedalDisc,
  Progress,
  Sheet,
  SheetFooter,
  StatusPill,
  Text,
  type IconName,
} from '@/design';
import { MEDAL_LARGE } from '@/design/social/Achievements';
import {
  achievementGesture,
  achievementProgress,
  achievementProgressText,
  achievementAccessibilityLabel,
  achievementSpokenProgress,
  unlockedOnLabel,
  type AchievementGesture,
  type AchievementView,
} from '@/lib/achievements';
import { useFindIsPage, useOpenFind } from '@/components/search/use-open-find';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useAchievementLookup } from './use-achievements';

/**
 * Un succès à expliquer : sa clé, du catalogue ; sa date, `null` s'il est à
 * débloquer ; et sa progression, sur son propre profil.
 */
export type ShownMedal = { key: string; unlockedAt: string | null; value: number | null };

/** L'icône du bouton de chaque geste, à gauche de son libellé. */
const GESTURE_ICONS: Record<AchievementGesture, IconName> = {
  compose: 'squares-four',
  propose: 'plus-circle',
  share: 'share-fat',
  table: 'bowl-steam',
};

/**
 * La feuille d'un succès (retour de recette de la 2.0.0, D3), au dessin du
 * chantier 42 : la médaille en grand, 128.
 *
 * - **Obtenu** (b02) : « Obtenu le 3 nov. 2026 » en pastille, son nom, ce
 *   qu'il récompense. La même sur le profil d'un autre et depuis Notifs.
 * - **À débloquer** (b03), sur son propre profil : la médaille en retrait,
 *   « À débloquer », son nom, la règle, la progression (« 3 / 5 items
 *   validés ») s'il se compte, le conseil, et le bouton qui mène au geste
 *   (§8.2), « Proposer un item ». « Partager mon bento » ne paraît que là où
 *   le bento se partage, sur sa page.
 *
 * La feuille du design (chantier 30), à la hauteur de son contenu, fermée par
 * sa croix, son voile ou sa poignée ; le contenu centré. `medal` reste posé
 * pendant la sortie : la feuille redescend avec son contenu. Le succès se lit
 * au catalogue de la base, même créé après la mise à jour (§8.1).
 */
export function AchievementSheet({
  medal,
  visible,
  isOwn,
  onClose,
  onShare,
}: {
  medal: ShownMedal | null;
  visible: boolean;
  /** Son propre profil, ou Notifs : le bouton du geste d'un succès à débloquer. */
  isOwn: boolean;
  onClose: () => void;
  /** Partager son bento, là où la page le permet. */
  onShare?: () => void;
}) {
  const lookup = useAchievementLookup();
  const meta = medal ? lookup(medal.key) : null;
  const view: AchievementView | null =
    meta && medal ? { ...meta, unlockedAt: medal.unlockedAt, value: medal.value } : null;
  const locked = view !== null && view.unlockedAt === null;
  const gesture = view && locked && isOwn ? achievementGesture(view.counter) : null;
  const action = gesture && (gesture.kind !== 'share' || onShare) ? gesture : null;
  const progress = view ? achievementProgress(view) : null;
  const progressText = view ? achievementProgressText(view) : null;

  // Trouver en page s'ouvre une fois la feuille redescendue : une route poussée
  // pendant qu'une modale se ferme se perd sous iOS (chantier 58).
  const findIsPage = useFindIsPage();
  const openFind = useOpenFind();
  const findNext = useRef(false);
  const onHidden = () => {
    if (!findNext.current) return;
    findNext.current = false;
    openFind();
  };

  const go = (kind: AchievementGesture) => {
    findNext.current = kind === 'propose' && findIsPage;
    onClose();
    if (findNext.current) return;
    if (kind === 'share') onShare?.();
    else
      router.navigate(
        TAB_HREFS[kind === 'compose' ? 'compose' : kind === 'propose' ? 'trouver' : 'table'],
      );
  };

  return (
    <Sheet
      visible={visible && view !== null}
      onClose={onClose}
      onHidden={onHidden}
      footer={
        action ? (
          <SheetFooter>
            <Button
              block
              variant="secondary"
              icon={GESTURE_ICONS[action.kind]}
              label={action.label}
              onPress={() => go(action.kind)}
            />
          </SheetFooter>
        ) : undefined
      }
    >
      {view ? (
        <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 12 }}>
          <View
            accessible
            accessibilityLabel={achievementAccessibilityLabel(view)}
            style={{ marginBottom: 4 }}
          >
            <MedalDisc mood={view.popy} color={view.tint} size={MEDAL_LARGE} locked={locked} />
          </View>
          <StatusPill
            label={view.unlockedAt === null ? 'À débloquer' : unlockedOnLabel(view.unlockedAt)}
            tone={locked ? 'pending' : 'live'}
          />
          <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {view.title}
          </Text>
          <Text variant="body-l" color="text-secondary" style={{ textAlign: 'center' }}>
            {locked ? view.rule : view.reward}
          </Text>
          {progress && progressText ? (
            <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
              <Progress
                value={progress.value}
                total={progress.total}
                label={progressText}
                accessibilityLabel={`Progression : ${achievementSpokenProgress(view) ?? progressText}`}
              />
            </View>
          ) : null}
          {locked && view.tip ? (
            <Text
              variant="body"
              color="text-secondary"
              style={{ textAlign: 'center', marginTop: 12 }}
            >
              {view.tip}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
