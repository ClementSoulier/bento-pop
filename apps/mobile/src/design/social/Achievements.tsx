import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePress } from '../actions/usePress';
import { pantryTone, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { PopyImage } from '../brand/PopyImage';
import { PopShadow } from '../PopShadow';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { textStyle } from '../type';
import { useWidest, wordsOf } from '../useWidest';
import { achievementColumns } from './social-rules';

const MEDAL = 68;

/** La largeur du « 0 » de Fredoka SemiBold, en em : l'unité `ch` du CSS. */
const ACHIEVEMENT_CH = 0.572;

export type MedalDiscProps = {
  mood: Mood;
  color: PantryColor;
  /** 68 dans la grille d'un profil ; plus grand en tête de la feuille d'un succès. */
  size?: number;
};

/**
 * Le rond d'une médaille, comme `.mbp-achievement` : Popy sur sa teinte, dans un
 * rond cerclé d'encre sur son ombre `pop-sm`. Décoratif : ce qui le porte se lit.
 */
export function MedalDisc({ mood, color, size = MEDAL }: MedalDiscProps) {
  const { palette } = useTheme();
  return (
    <PopShadow level="pop-sm" radius={size / 2}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: palette['nori-900'],
          backgroundColor: palette[pantryTone(color)],
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PopyImage mood={mood} size={size * 0.82} style={{ marginTop: size * 0.08 }} />
      </View>
    </PopShadow>
  );
}

export type AchievementProps = {
  /** « Premier bento ». */
  label: string;
  mood: Mood;
  color: PantryColor;
  /** Ce que lit le lecteur d'écran : « Premier bento : un bento publié ». */
  accessibilityLabel?: string;
  /**
   * Touchée, la médaille dit ce qu'elle récompense et quand elle a été gagnée
   * (retour de recette de la 2.0.0, 1er décembre 2026, D3) : elle devient un
   * bouton. Sans lui, une image.
   */
  onPress?: () => void;
  /** Ce que fait le toucher, lu après le libellé. */
  accessibilityHint?: string;
};

/**
 * Une médaille de succès (chantier 33, famille sociale), comme
 * `.mbp-achievement` : Popy sur sa teinte, dans un rond de 68 cerclé d'encre sur
 * son ombre `pop-sm`, puis son nom en Fredoka 600 13/16. Touchable, elle se
 * réduit à 94 % à l'appui, comme les boutons du système.
 */
export function Achievement({
  label,
  mood,
  color,
  accessibilityLabel,
  onPress,
  accessibilityHint,
}: AchievementProps) {
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * pressed.value }] }));
  // 12 caractères au plus par ligne (`max-width: 12ch`), le « 0 » de Fredoka SemiBold
  // valant 0,572 em : « Premier bento » (83,7) tient, « Premier abonné » (93) passe à la ligne.
  const { fontSize } = textStyle('label-s', useFontScale());
  const content = (
    <>
      <MedalDisc mood={mood} color={color} />
      <Text
        variant="label-s"
        style={{ textAlign: 'center', maxWidth: fontSize * ACHIEVEMENT_CH * 12 }}
      >
        {label}
      </Text>
    </>
  );
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel ?? label}
        style={{ alignItems: 'center', gap: 8 }}
      >
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ alignItems: 'center' }}
    >
      <Animated.View style={[{ alignItems: 'center', gap: 8 }, scale]}>{content}</Animated.View>
    </Pressable>
  );
}

export type AchievementsProps = {
  items: readonly (AchievementProps & { key: string })[];
};

/**
 * La grille des succès d'un profil (chantier 33), trois colonnes, écart 16 × 8,
 * comme `.mbp-achievements`. Une rangée incomplète garde ses colonnes. Aux grandes
 * tailles, moins de colonnes plutôt qu'un mot coupé : « Défriche / ur » au SE.
 */
export function Achievements({ items }: AchievementsProps) {
  const [width, setWidth] = useState(0);
  const words = useWidest(wordsOf(...items.map((item) => item.label)), 'label-s');
  const columns = achievementColumns(width, words.widest);
  const rows: (typeof items)[number][][] = [];
  items.forEach((item, index) => {
    if (index % columns === 0) rows.push([]);
    rows[rows.length - 1]?.push(item);
  });
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ gap: 16 }}>
      {words.probe}
      {rows.map((row, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: columns }, (_, column) => {
            const item = row[column];
            return (
              <View key={item?.key ?? `vide-${column}`} style={{ flex: 1, minWidth: 0 }}>
                {item ? (
                  <Achievement
                    label={item.label}
                    mood={item.mood}
                    color={item.color}
                    accessibilityLabel={item.accessibilityLabel}
                    onPress={item.onPress}
                    accessibilityHint={item.accessibilityHint}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
