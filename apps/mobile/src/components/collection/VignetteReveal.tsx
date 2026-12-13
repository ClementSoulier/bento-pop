import type { ReactNode, Ref } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';
import { Button, RarityPill, Sticker, Text } from '@/design';

/** Ce que dit une révélation : celle d'une capsule (k06) ou d'un code (q02). */
export type RevealCopy = {
  /** L'étiquette au-dessus : « Nouvelle », « Double · ×4 », « Code de l'épisode 11, saison 2 ». */
  badge: string;
  badgeTone: 'ink' | 'rice';
  name: string;
  /** « Les Popys · n° 6 sur 9 ». */
  seriesLine: string;
  note: string | null;
};

/**
 * La révélation d'une vignette, chantier 44 (k06, k07), sortie de
 * l'ouverture d'une capsule au chantier 45 (D22) pour celle d'un code (q02) :
 * l'étiquette penchée, la vignette en grand, son nom, sa série et son
 * numéro, la rareté écrite quand le système réduit les animations, la note,
 * puis « Voir dans l'album ».
 *
 * La place de la vignette est à l'écran qui l'appelle (`card`) : la capsule
 * y fait voler le dos et le retourne, le code l'y fait paraître. `shown`
 * porte le fondu du texte et des boutons, de 0 à 1 ; `active` rend la
 * révélation touchable et lisible.
 */
export function VignetteReveal({
  copy,
  rarity,
  card,
  cardWidth,
  cardHeight,
  slotRef,
  shown,
  bottom,
  active,
  leaving,
  onSeeInAlbum,
}: {
  copy: RevealCopy | null;
  /** « Réduire les animations » : la rareté écrite, sans le reflet qui la montre (k07). */
  rarity: VignetteRarity | null;
  card: ReactNode;
  cardWidth: number;
  cardHeight: number;
  /** La place de la vignette, mesurée par la capsule pour son vol. */
  slotRef?: Ref<View>;
  shown: SharedValue<number>;
  /** L'espace sous le bouton, encoche comprise. */
  bottom: number;
  active: boolean;
  leaving: boolean;
  onSeeInAlbum: () => void;
}) {
  const revealStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        // Le coin d'une longue étiquette penchée monte de 12 points au plus
        // (« Code de l'épisode 11, saison 2 » au plus grand texte).
        paddingTop: 14,
        paddingBottom: bottom,
        paddingHorizontal: 20,
      }}
      scrollEnabled={active}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <Animated.View style={[{ marginBottom: 14, zIndex: 1 }, revealStyle]}>
        {copy ? <Sticker label={copy.badge} tone={copy.badgeTone} tilt={-4} lines={2} /> : null}
      </Animated.View>

      <View
        ref={slotRef}
        collapsable={false}
        style={{ width: cardWidth, height: cardHeight }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {card}
      </View>

      <Animated.View
        style={[{ alignItems: 'center', gap: 6, marginTop: 20, maxWidth: 360 }, revealStyle]}
      >
        {copy ? (
          <>
            <Text variant="title-1" accessibilityRole="header" style={{ textAlign: 'center' }}>
              {copy.name}
            </Text>
            <Text variant="body-l" style={{ textAlign: 'center' }}>
              {copy.seriesLine}
            </Text>
            {rarity ? <RarityPill rarity={rarity} style={{ alignSelf: 'center' }} /> : null}
            {copy.note ? (
              // À l'encre, comme sur k06 et q02 : le gris manquait de contraste sur le jaune.
              <Text variant="subhead" style={{ textAlign: 'center' }}>
                {copy.note}
              </Text>
            ) : null}
          </>
        ) : null}
      </Animated.View>

      <Animated.View style={[{ alignSelf: 'stretch', marginTop: 28 }, revealStyle]}>
        <Button
          variant="on-brand"
          block
          label="Voir dans l’album"
          onPress={onSeeInAlbum}
          loading={leaving}
        />
      </Animated.View>
    </ScrollView>
  );
}
