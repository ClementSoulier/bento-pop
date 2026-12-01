import { View } from 'react-native';
import { GuestStamp, Sheet, Text } from '@/design';
import { guestSheetLine } from '@/lib/guest-claim';

/** Le tampon en tête de la feuille : à la taille de la médaille d'un succès. */
const SHEET_STAMP = 80;

/**
 * La feuille du tampon d'invité, chantier 35 (D8, §5.6), sur le modèle de
 * `AchievementSheet` : le tampon en grand, « Invité de Bento Pop », et ce
 * qu'il veut dire en une phrase. Fermée par la croix, le voile ou la poignée
 * de la feuille du design. `pseudo` reste posé pendant la sortie : la feuille
 * redescend avec son contenu.
 */
export function GuestStampSheet({
  visible,
  pseudo,
  composedByTeam,
  onClose,
}: {
  visible: boolean;
  /** Le compte qui porte le tampon. */
  pseudo: string | null;
  /** Pas encore réclamé : son bento a été composé par l'équipe. */
  composedByTeam: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible && pseudo !== null} onClose={onClose}>
      {pseudo ? (
        <View style={{ alignItems: 'center', gap: 10, paddingBottom: 12 }}>
          <View style={{ marginBottom: 8 }}>
            <GuestStamp size={SHEET_STAMP} />
          </View>
          <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
            Invité de Bento Pop
          </Text>
          <Text variant="body" style={{ textAlign: 'center' }}>
            {guestSheetLine(pseudo, composedByTeam)}
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
}
