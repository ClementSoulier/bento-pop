import { View } from 'react-native';
import { Icon } from '../Icon';
import { Text } from '../Text';
import { useTheme } from '../theme';

export type CollectionSummaryProps = {
  owned: number;
  total: number;
  /** Les boîtes complètes ; rien n'en est dit à zéro. */
  complete: number;
};

/** « 1 boîte complète », « 2 boîtes complètes ». */
export function completeBoxesLabel(complete: number): string {
  return complete > 1 ? `${complete} boîtes complètes` : `${complete} boîte complète`;
}

/**
 * Le compte de la collection, en tête de l'album (chantier 43, lot 5, v01 et
 * v10) : « 23 vignettes sur 42 », les boîtes complètes à droite, et la barre,
 * lue « Collection : 23 vignettes sur 42 ».
 */
export function CollectionSummary({ owned, total, complete }: CollectionSummaryProps) {
  const { colors } = useTheme();
  const share = total > 0 ? Math.min(1, owned / total) : 0;
  const rest = ` vignette${owned > 1 ? 's' : ''} sur ${total}`;
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          columnGap: 12,
          rowGap: 6,
        }}
      >
        <Text variant="body-l" color="text-secondary" accessibilityLabel={`${owned}${rest}`}>
          <Text variant="title-2" style={{ fontVariant: ['tabular-nums'] }}>
            {owned}
          </Text>
          {rest}
        </Text>
        {complete > 0 ? (
          <View
            accessible
            accessibilityLabel={completeBoxesLabel(complete)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
          >
            <Icon name="seal-check" weight="fill" size={16} />
            <Text variant="label-m">{completeBoxesLabel(complete)}</Text>
          </View>
        ) : null}
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Collection : ${owned} vignette${owned > 1 ? 's' : ''} sur ${total}`}
        accessibilityValue={{ min: 0, max: total, now: owned }}
        style={{
          height: 10,
          borderRadius: 5,
          borderWidth: 1,
          borderColor: colors['border-default'],
          backgroundColor: colors['bg-sunken'],
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${share * 100}%`,
            height: '100%',
            borderRadius: 5,
            backgroundColor: colors['text-primary'],
          }}
        />
      </View>
    </View>
  );
}
