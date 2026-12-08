import { View } from 'react-native';
import { Text } from '../Text';
import { useTheme } from '../theme';

export type ProgressProps = {
  /** Les cases remplies. */
  value: number;
  /** Les cases du bento, 6 par défaut, de 2 à 6 sur une édition. */
  total?: number;
  /** Le compte écrit à droite, « 3 / 5 items validés » (chantier 42) ; « 2 / 6 » par défaut. */
  label?: string;
  /** Ce que lit le lecteur d'écran, « Cases remplies : 2 sur 6 » par défaut. */
  accessibilityLabel?: string;
};

/**
 * Au-delà, un segment par pas ne se lirait plus (« 41/365 » d'Ancien) : une
 * seule barre, remplie de la part faite.
 */
export const PROGRESS_MAX_SEGMENTS = 10;

/**
 * Les segments qui se remplissent avec les cases (chantier 32), sous le titre de
 * Compose tant que le bento n'est pas en ligne : un segment par case, et « 2 / 6 »
 * en chiffres tabulaires.
 */
export function Progress({ value, total = 6, label, accessibilityLabel }: ProgressProps) {
  const { colors, border } = useTheme();
  const shown = Math.min(Math.max(value, 0), total);
  const segments = total > PROGRESS_MAX_SEGMENTS ? 1 : total;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? `Cases remplies : ${value} sur ${total}`}
      accessibilityValue={{ min: 0, max: total, now: shown }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: segments }, (_, index) =>
          segments === total ? (
            <View
              key={index}
              style={{
                flex: 1,
                height: 8,
                borderRadius: 4,
                borderWidth: border.control,
                borderColor: index < shown ? colors.ink : colors['border-strong'],
                backgroundColor: index < shown ? colors.accent : 'transparent',
              }}
            />
          ) : (
            <View
              key={index}
              style={{
                flex: 1,
                height: 8,
                borderRadius: 4,
                borderWidth: border.control,
                borderColor: colors['border-strong'],
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${Math.round((shown / total) * 100)}%`,
                  height: '100%',
                  backgroundColor: colors.accent,
                }}
              />
            </View>
          ),
        )}
      </View>
      <Text variant="label-s" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
        {label ?? `${value} / ${total}`}
      </Text>
    </View>
  );
}
