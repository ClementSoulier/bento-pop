import { View } from 'react-native';
import type { StreakAhead, StreakGain } from '@/lib/streak';
import { CapsuleWrap } from '../collection/CapsuleWrap';
import { Icon } from '../Icon';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';

type Kind = StreakGain['kind'];

/** L'image d'une récompense : la capsule de la série, le joker, le succès. */
export function StreakGiftIcon({ kind, size = 44 }: { kind: Kind; size?: number }) {
  const { palette, scheme } = useTheme();
  if (kind === 'capsule') return <CapsuleWrap origin="streak" size={size + 6} />;
  const joker = kind === 'joker';
  // Noir sur noir, le joker disparaîtrait : il passe en clair dans le thème sombre.
  const dark = scheme === 'dark';
  const ground = joker ? (dark ? 'rice-100' : 'nori-900') : 'wasabi-300';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: palette[ground],
      }}
    >
      <Icon
        name={joker ? 'ticket' : 'trophy'}
        weight={joker ? 'bold' : 'fill'}
        size={Math.round(size * 0.52)}
        tint={palette[joker && !dark ? 'yolk-300' : 'nori-900']}
      />
    </View>
  );
}

/** Ce que la journée vient de donner, ou ce que garder son compte donnera. */
export function StreakGains({ gains }: { gains: readonly StreakGain[] }) {
  return (
    <View accessibilityRole="list" style={{ alignSelf: 'stretch', gap: 10 }}>
      {gains.map((gain) => (
        <View
          key={gain.kind}
          accessible
          accessibilityLabel={gain.detail ? `${gain.title}. ${gain.detail}` : gain.title}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 }}
        >
          <View style={{ width: 52, alignItems: 'center' }}>
            <StreakGiftIcon kind={gain.kind} />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Text variant="label-l">{gain.title}</Text>
            {gain.detail ? (
              <Text variant="subhead" color="text-secondary">
                {gain.detail}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Les prochaines récompenses de « Ma série », et dans combien de jours. */
export function StreakNextList({ rows }: { rows: readonly StreakAhead[] }) {
  const { colors } = useTheme();
  const stacked = reachesWrapScale(useFontScale());
  return (
    <View accessibilityRole="list">
      {rows.map((row, index) => (
        <View
          key={row.kind}
          accessible
          accessibilityLabel={`${row.title}, ${row.when}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 54,
            paddingVertical: 6,
            borderTopWidth: index === 0 ? 0 : 1.5,
            borderColor: colors['border-subtle'],
          }}
        >
          <View style={{ width: 40, alignItems: 'center' }}>
            <StreakGiftIcon kind={row.kind} size={row.kind === 'capsule' ? 38 : 40} />
          </View>
          <View
            style={{
              flex: 1,
              flexDirection: stacked ? 'column' : 'row',
              alignItems: stacked ? 'flex-start' : 'center',
              justifyContent: 'space-between',
              columnGap: 12,
            }}
          >
            <Text variant="label-l" style={stacked ? undefined : { flexShrink: 1 }}>
              {row.title}
            </Text>
            <Text
              variant="subhead"
              color="text-secondary"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {row.when}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
