import { View } from 'react-native';
import { Button } from '../actions/Button';
import type { IconName } from '../icons';
import { Text } from '../Text';

export type SectionHeaderProps = {
  title: string;
  /** Un lien texte à droite : « Tout voir ». */
  action?: string;
  actionIcon?: IconName;
  onAction?: () => void;
  /**
   * Un compte à droite, en `text-secondary` : « 5 sur 11 » (chantier 42).
   * Lu avec le titre, en un seul en-tête : « Succès, 5 sur 11 obtenus ».
   */
  meta?: string;
  /** Ce que lit le lecteur d'écran du compte, quand les chiffres seuls ne disent pas assez. */
  metaAccessibilityLabel?: string;
};

/**
 * Le titre d'une section dans un écran qui défile (chantier 30, famille de la
 * structure) : « Pourquoi ces choix », « Succès ». Un titre pour les lecteurs
 * d'écran, qui passent de l'un à l'autre.
 */
export function SectionHeader({
  title,
  action,
  actionIcon,
  onAction,
  meta,
  metaAccessibilityLabel,
}: SectionHeaderProps) {
  if (meta) {
    return (
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${title}, ${metaAccessibilityLabel ?? meta}`}
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: 28,
        }}
      >
        <Text variant="title-3" style={{ flexShrink: 1 }}>
          {title}
        </Text>
        <Text variant="subhead" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
          {meta}
        </Text>
      </View>
    );
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        minHeight: 28,
      }}
    >
      <Text variant="title-3" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {title}
      </Text>
      {action ? (
        <Button variant="tertiary" size="sm" label={action} icon={actionIcon} onPress={onAction} />
      ) : null}
    </View>
  );
}
