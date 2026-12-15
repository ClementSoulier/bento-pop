import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { tableSideInset } from '@/components/feed';

/**
 * Le bas des écrans de l'échange (chantier 47) : un filet, puis l'action en
 * jaune, et « Annuler » ou « Refuser » dessous, toujours en dernier.
 */
export function TradeFooter({ children }: { children: ReactNode }) {
  const { colors, border } = useTheme();
  const width = useScreenWidth();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        gap: 8,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 12),
        paddingHorizontal: useTradeSide(width),
        borderTopWidth: border.hairline,
        borderTopColor: colors['border-subtle'],
        backgroundColor: colors['bg-app'],
      }}
    >
      {children}
    </View>
  );
}

/** La marge de ces écrans : celle de l'album. */
export function useTradeSide(width: number): number {
  const { size } = useTheme();
  return Math.max(tableSideInset(width), size['screen-margin']);
}
