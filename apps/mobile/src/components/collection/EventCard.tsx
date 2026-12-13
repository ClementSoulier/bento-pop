import type { CatalogueSeries, SeriesEvent } from '@bento-pop/supabase-mobile/bento';
import { Pressable, View } from 'react-native';
import { RarityPill, Text, useTheme } from '@/design';
import { usePress } from '@/design/actions/usePress';
import { PressedFill } from '@/design/inputs/List';
import { eventCard } from '@/lib/events';

/**
 * Un salon en cours, en tête de l'album (chantier 46, e01) : « Exclusive
 * Japan Expo 2027 », où et jusqu'à quand. Toute la carte ouvre sa série.
 *
 * Au dessin, la pastille est à gauche du texte, qui n'y garde que la moitié
 * de la carte ; posée au-dessus, il en a toute la largeur, au plus grand
 * réglage aussi.
 */
export function EventCard({
  series,
  event,
  onPress,
}: {
  series: Pick<CatalogueSeries, 'vignettes'>;
  event: SeriesEvent;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const { title, body } = eventCard(series, event);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityHint="Ouvre la série."
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{
        gap: 10,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
        overflow: 'hidden',
      }}
    >
      <PressedFill pressed={pressed} />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: 10 }}
      >
        <RarityPill rarity="legendary" style={{ alignSelf: 'flex-start' }} />
        <View style={{ gap: 4 }}>
          <Text variant="title-3">{title}</Text>
          <Text variant="body" color="text-secondary">
            {body}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
