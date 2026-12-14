import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Icon, Text, TradeSwap, useTheme } from '@/design';
import { usePress } from '@/design/actions/usePress';
import { PressedFill } from '@/design/inputs/List';

/**
 * « Échanger tes doubles », dans l'onglet Collection (chantier 47). Le design
 * ne dessine pas d'entrée vers x01 : une ligne sobre, sous la capsule. Une
 * proposition attend : la ligne le dit, et mène à « Mes échanges ».
 */
export function TradesCard({
  title,
  detail,
  waiting,
}: {
  title: string;
  detail: string;
  waiting: boolean;
}) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityHint={waiting ? 'Ouvre tes échanges' : 'Ouvre tes doubles'}
      onPress={() => router.push(waiting ? '/trades/list' : '/trades')}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
        overflow: 'hidden',
      }}
    >
      <PressedFill pressed={pressed} />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <TradeSwap />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="label-l">{title}</Text>
        <Text
          variant="subhead"
          weight={waiting ? 500 : undefined}
          color={waiting ? 'text-primary' : 'text-secondary'}
        >
          {detail}
        </Text>
      </View>
      <Icon name="caret-right" size={20} color="text-tertiary" />
    </Pressable>
  );
}
