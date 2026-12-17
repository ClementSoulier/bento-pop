import { View } from 'react-native';
import type { CalendarCell, StreakCalendar as Model } from '@/lib/streak';
import { IconButton } from '../actions/IconButton';
import { Icon } from '../Icon';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, resizedTextStyle } from '../type';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
const GAP = 6;

/**
 * Un mois de « Ma série » (chantier 59, §4.4) : les jours joués en jaune, ceux d'un
 * joker en noir avec son ticket, une journée protégée cerclée.
 */
export function StreakCalendar({
  month,
  onMonth,
}: {
  month: Model;
  onMonth: (month: string) => void;
}) {
  const { colors } = useTheme();
  const stacked = reachesWrapScale(useFontScale());
  const { previous, next } = month;
  const slots: (CalendarCell | null)[] = [
    ...Array.from({ length: month.lead }, () => null),
    ...month.cells,
  ];
  while (slots.length % 7 !== 0) slots.push(null);
  const weeks = Array.from({ length: slots.length / 7 }, (_, at) =>
    slots.slice(at * 7, at * 7 + 7),
  );
  const kept = month.cells.some((cell) => cell.state === 'protected');
  const turns = previous !== null || next !== null;
  return (
    <View
      style={{
        gap: 10,
        paddingTop: turns ? 6 : 14,
        paddingHorizontal: 14,
        paddingBottom: 16,
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {turns ? (
          <IconButton
            icon="caret-left"
            label="Mois précédent"
            disabled={previous === null}
            onPress={() => previous && onMonth(previous)}
            style={{ marginLeft: -12 }}
          />
        ) : null}
        <View
          accessible
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${month.title}, ${month.total}`}
          style={{
            flex: 1,
            flexDirection: stacked ? 'column' : 'row',
            alignItems: stacked ? 'flex-start' : 'center',
            justifyContent: 'space-between',
            columnGap: 8,
          }}
        >
          <Text variant="title-3">{month.title}</Text>
          <Text variant="subhead" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
            {month.total}
          </Text>
        </View>
        {turns ? (
          <IconButton
            icon="caret-right"
            label="Mois suivant"
            disabled={next === null}
            onPress={() => next && onMonth(next)}
            style={{ marginRight: -12 }}
          />
        ) : null}
      </View>
      <View style={{ gap: GAP }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: GAP }}
        >
          {WEEK.map((letter, index) => (
            <Text
              key={index}
              variant="tab-label"
              weight={600}
              color="text-tertiary"
              style={{ flex: 1, textAlign: 'center' }}
            >
              {letter}
            </Text>
          ))}
        </View>
        {weeks.map((week, at) => (
          <View key={at} style={{ flexDirection: 'row', gap: GAP }}>
            {week.map((cell, index) =>
              cell ? <Day key={index} cell={cell} /> : <View key={index} style={{ flex: 1 }} />,
            )}
          </View>
        ))}
      </View>
      {kept ? (
        <Text variant="footnote" color="text-secondary">
          Cerclée : une journée protégée, la panne venait de nous. Elle ne coûte rien.
        </Text>
      ) : null}
    </View>
  );
}

function Day({ cell }: { cell: CalendarCell }) {
  const { colors, palette, scheme } = useTheme();
  const fontScale = useFontScale();
  const dark = scheme === 'dark';
  const { state } = cell;
  const ground =
    state === 'played'
      ? palette['yolk-300']
      : state === 'joker'
        ? palette[dark ? 'rice-100' : 'nori-900']
        : undefined;
  return (
    <View
      accessible
      accessibilityLabel={cell.label}
      style={{
        flex: 1,
        height: 34,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ground,
        borderWidth: state === 'protected' ? 1.5 : 0,
        borderColor: colors['border-strong'],
        opacity: state === 'future' ? 0.6 : 1,
      }}
    >
      {state === 'joker' ? (
        <Icon name="ticket" size={18} tint={palette[dark ? 'nori-900' : 'yolk-300']} />
      ) : (
        <Text
          variant="tab-label"
          weight={600}
          style={[
            resizedTextStyle('tab-label', fontScale, 15, 18),
            {
              fontVariant: ['tabular-nums'],
              color: state === 'played' ? palette['nori-900'] : colors['text-tertiary'],
            },
          ]}
        >
          {String(cell.day)}
        </Text>
      )}
    </View>
  );
}
