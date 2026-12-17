import type { Ref } from 'react';
import { View } from 'react-native';
import { IconButton } from '../actions/IconButton';
import { Text } from '../Text';
import { useTheme } from '../theme';

export type QuizGameBarProps = {
  /** La question en cours, à partir de 1, sur combien, et combien de faites. */
  at: number;
  total: number;
  done: number;
  /** Le tour des ratées : la barre compte alors celles qu'il reste à rattraper. */
  again?: boolean;
  onClose: () => void;
  /** Là où le lecteur d'écran se pose à chaque question. */
  progressRef?: Ref<View>;
};

/**
 * Le haut d'une partie (chantier 58, §4) : la croix, une part par question, et où
 * l'on en est. Quitter ne demande rien : tout est déjà gardé (D13).
 */
export function QuizGameBar({ at, total, done, again, onClose, progressRef }: QuizGameBarProps) {
  const { colors, border, scheme } = useTheme();
  // Un contour noir disparaîtrait sur un écran noir.
  const line = scheme === 'dark' ? colors.accent : colors.ink;
  return (
    <View
      style={{
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingLeft: 6,
        paddingRight: 16,
      }}
    >
      <IconButton icon="x" label="Quitter le quiz" onPress={onClose} />
      <View
        ref={progressRef}
        accessible
        accessibilityLabel={
          again ? `Question à rattraper, ${at} sur ${total}` : `Question ${at} sur ${total}`
        }
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <View style={{ flex: 1, flexDirection: 'row', gap: 5 }}>
          {Array.from({ length: total }, (_, index) => {
            const full = index < done;
            const current = index === at - 1 && !full;
            return (
              <View
                key={index}
                style={{
                  flex: 1,
                  height: 10,
                  borderRadius: 6,
                  overflow: 'hidden',
                  borderWidth: border.control,
                  borderColor: full || current ? line : colors['border-strong'],
                  backgroundColor: full ? colors.accent : colors['bg-sunken'],
                }}
              >
                {current ? (
                  <View style={{ width: '50%', height: '100%', backgroundColor: colors.accent }} />
                ) : null}
              </View>
            );
          })}
        </View>
        <Text
          variant="label-m"
          color="text-secondary"
          style={{ fontVariant: ['tabular-nums'], minWidth: 34, textAlign: 'right' }}
        >
          {`${at} / ${total}`}
        </Text>
      </View>
    </View>
  );
}
