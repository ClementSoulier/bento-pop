import { useWindowDimensions, View } from 'react-native';
import { AppIcon, Text, reachesWrapScale, useTheme } from '@/design';
import type { NotificationPreview } from '@/lib/notification-ask';

/**
 * Trois notifications telles qu'elles arrivent, à la place de la Popy sur la demande
 * (chantier 63). Un exemple, donc tu au lecteur d'écran, et retiré dès 130 % de texte, où
 * les boutons sortiraient de l'écran.
 */
export function NotificationPreviews({ previews }: { previews: readonly NotificationPreview[] }) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  if (reachesWrapScale(fontScale)) return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ alignSelf: 'stretch', gap: 8, marginBottom: 8 }}
    >
      {previews.map(({ title, body }) => (
        <View
          key={title}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 18,
            backgroundColor: colors['bg-plate'],
          }}
        >
          <AppIcon size={34} />
          <View style={{ flex: 1 }}>
            <Text variant="body-strong">{title}</Text>
            <Text variant="caption" color="text-secondary">
              {body}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
