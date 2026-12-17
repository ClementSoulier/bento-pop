import { Pressable, View } from 'react-native';
import type { QuizHeat } from '@/lib/quiz';
import { PopShadow } from '../PopShadow';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';
import { Piments } from './Piments';

export type QuizHeatOption = {
  heat: QuizHeat;
  /** « Doux », « Relevé », « Épicé ». */
  label: string;
  /** « 3 sur 10 », « 4 étapes ». */
  detail: string;
  /** « Relevé, 1 étape finie sur 10 ». */
  accessibilityLabel: string;
};

const RADIUS = 18;

/**
 * Le choix du piment, en tête d'un thème (chantier 58, D1) : trois boîtes côte à
 * côte, celle choisie en jaune sur son ombre. Dès 130 %, l'une sous l'autre, le
 * nombre à droite. Un niveau sans assez de questions n'y est pas (D4) ; s'il n'en
 * reste qu'un, il se lit, sans bouton : il n'y a rien à choisir.
 */
export function QuizHeatPicker({
  options,
  value,
  onChange,
}: {
  options: readonly QuizHeatOption[];
  value: QuizHeat;
  onChange: (heat: QuizHeat) => void;
}) {
  const { colors, palette, border } = useTheme();
  const stacked = reachesWrapScale(useFontScale());
  const [only, second] = options;
  if (only && !second) {
    return (
      <View
        accessible
        accessibilityLabel={only.accessibilityLabel}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingHorizontal: 4,
          paddingBottom: 8,
        }}
      >
        <Piments heat={only.heat} size={21} />
        <Text variant="label-l">{only.label}</Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 8 }}>
      {options.map((option, index) => {
        const on = option.heat === value;
        const ink = on ? palette['nori-900'] : undefined;
        const box = (
          <View
            style={{
              flexDirection: stacked ? 'row' : 'column',
              alignItems: 'center',
              gap: stacked ? 12 : 3,
              paddingTop: stacked ? 12 : 11,
              paddingBottom: stacked ? 12 : 10,
              paddingHorizontal: stacked ? 16 : 4,
              borderRadius: RADIUS,
              borderWidth: on ? border.ink : border.control,
              // Le contour choisi est plus épais : sa marge le reprend, rien ne bouge.
              margin: on ? 0 : border.ink - border.control,
              borderColor: on ? colors.ink : colors['border-default'],
              backgroundColor: on ? colors.accent : colors['bg-surface'],
            }}
          >
            <Piments heat={option.heat} size={21} ink={ink} />
            <Text variant="label-l" style={ink ? { color: ink } : undefined}>
              {option.label}
            </Text>
            <Text
              variant="label-s"
              weight={500}
              color="text-secondary"
              style={[
                { fontVariant: ['tabular-nums'] },
                stacked ? { flex: 1, textAlign: 'right' } : null,
                on ? { color: palette['neutral-850'] } : null,
              ]}
            >
              {option.detail}
            </Text>
          </View>
        );
        return (
          <Pressable
            key={option.heat}
            accessibilityRole="button"
            accessibilityLabel={`${option.accessibilityLabel}, niveau ${index + 1} sur ${options.length}`}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.heat)}
            style={stacked ? undefined : { flex: 1 }}
          >
            {on ? <PopShadow radius={RADIUS}>{box}</PopShadow> : box}
          </Pressable>
        );
      })}
    </View>
  );
}
