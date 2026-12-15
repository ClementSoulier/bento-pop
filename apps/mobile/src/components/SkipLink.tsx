import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, useTheme } from '@/design';
import { goToContent } from './web-page';

/**
 * « Aller au contenu », le premier arrêt de la touche Tab sur un ordinateur (chantier
 * 51, D14) : la navigation se passe d'un coup. Invisible tant qu'il n'a pas le focus.
 */
export function SkipLink() {
  const { colors, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      role="navigation"
      aria-label="Accès direct"
      pointerEvents={focused ? 'auto' : 'none'}
      style={{ position: 'absolute', top: 12, left: 12, zIndex: 10, opacity: focused ? 1 : 0 }}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Aller au contenu"
        onPress={goToContent}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderRadius: radius.md,
          backgroundColor: colors['bg-inverse'],
        }}
      >
        <Text variant="label-l" color="text-on-inverse">
          Aller au contenu
        </Text>
      </Pressable>
    </View>
  );
}
