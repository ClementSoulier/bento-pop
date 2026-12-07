import { View } from 'react-native';
import { MedalDisc, Sheet, Text } from '@/design';
import { achievementUnlockLine } from '@/lib/achievements';
import { useAchievementLookup } from './use-achievements';

/** Un succès débloqué, à expliquer : sa clé, du catalogue, et sa date. */
export type ShownMedal = { key: string; unlockedAt: string };

/** La médaille en tête de la feuille : plus grande que les 68 de la grille. */
const SHEET_MEDAL = 96;

/**
 * La feuille d'un succès (retour de recette de la 2.0.0, 1er décembre 2026, D3,
 * choisie par Clément) : la médaille en grand, son nom, ce qu'elle récompense en
 * une phrase, et quand elle a été débloquée, « Tu l'as débloqué le 28 mai
 * 2026. » sur sa page, « @bensys l'a débloqué… » sur celle d'un autre. Ouverte
 * par une médaille de la page d'un compte, et par la ligne « Succès débloqué »
 * de « Notifs ».
 *
 * La feuille du design (chantier 30), à la hauteur de son contenu, fermée par
 * sa croix, son voile ou sa poignée ; le contenu centré, comme la boîte de
 * dialogue du système. `medal` reste posé pendant la sortie : la feuille
 * redescend avec son contenu.
 *
 * Depuis le chantier 42 (§8.1), le succès se lit au catalogue de la base :
 * son nom, sa Popy, sa teinte et ce qu'il récompense, même pour un succès
 * créé après la mise à jour. Le dessin de b02 et b03 vient au lot 4.
 */
export function AchievementSheet({
  medal,
  visible,
  isOwn,
  pseudo,
  onClose,
}: {
  medal: ShownMedal | null;
  visible: boolean;
  /** Sa propre page, ou « Notifs » : « Tu l'as débloqué ». */
  isOwn: boolean;
  /** Le compte, nommé chez un autre. */
  pseudo: string;
  onClose: () => void;
}) {
  const lookup = useAchievementLookup();
  const meta = medal ? lookup(medal.key) : null;
  const line = medal ? achievementUnlockLine({ unlockedAt: medal.unlockedAt, isOwn, pseudo }) : null;
  return (
    <Sheet visible={visible && meta !== null} onClose={onClose}>
      {meta ? (
        <View style={{ alignItems: 'center', gap: 10, paddingBottom: 12 }}>
          <View style={{ marginBottom: 8 }}>
            <MedalDisc mood={meta.popy} color={meta.tint} size={SHEET_MEDAL} />
          </View>
          <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {meta.title}
          </Text>
          <Text variant="body" style={{ textAlign: 'center' }}>
            {meta.reward}
          </Text>
          {line ? (
            <Text variant="subhead" color="text-secondary" style={{ textAlign: 'center' }}>
              {line}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
