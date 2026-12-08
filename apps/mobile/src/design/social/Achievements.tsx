import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePress } from '../actions/usePress';
import { pantryTone, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { PopyImage } from '../brand/PopyImage';
import { Icon } from '../Icon';
import { PopShadow } from '../PopShadow';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { textStyle } from '../type';
import { useWidest, wordsOf } from '../useWidest';
import {
  MEDAL_BAR_MIN,
  achievementColumns,
  achievementColumnsCap,
  achievementLabelWidth,
  medalProgressShare,
  medalProgressWidth,
} from './social-rules';

const MEDAL = 68;

/** La médaille en tête de la feuille d'un succès, `.mbp-achievement--l`. */
export const MEDAL_LARGE = 128;

/** Le cadenas d'une médaille à débloquer : son rond, et son pictogramme. */
const LOCK = {
  m: { side: 24, icon: 13, right: -4, bottom: -2 },
  l: { side: 38, icon: 20, right: 0, bottom: 2 },
};

export type MedalDiscProps = {
  mood: Mood;
  color: PantryColor;
  /** 68 dans la grille d'un profil, 128 en tête de la feuille d'un succès. */
  size?: number;
  /** À débloquer (chantier 42) : en retrait, Popy grisée, cadenas. */
  locked?: boolean;
};

/**
 * Le rond d'une médaille, comme `.mbp-achievement` : Popy sur sa teinte, dans un
 * rond cerclé d'encre sur son ombre `pop-sm`, `pop` en grand. Décoratif : ce
 * qui le porte se lit.
 *
 * À débloquer (chantier 42, `.is-locked`) : le fond `bg-sunken`, le contour
 * `border-strong`, sans ombre, la Popy grisée à moitié, et un cadenas en bas
 * à droite. Grisée par une image et non par un filtre : React Native ne grise
 * pas sur iOS sans un drapeau natif (`popyImage`).
 */
export function MedalDisc({ mood, color, size = MEDAL, locked = false }: MedalDiscProps) {
  const { colors, palette } = useTheme();
  const large = size >= MEDAL_LARGE;
  const lock = LOCK[large ? 'l' : 'm'];
  const disc = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: large ? 3 : 2,
        borderColor: locked ? colors['border-strong'] : palette['nori-900'],
        backgroundColor: locked ? colors['bg-sunken'] : palette[pantryTone(color)],
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <PopyImage
        mood={mood}
        gray={locked}
        size={size * 0.82}
        style={{ marginTop: size * 0.08, opacity: locked ? 0.5 : 1 }}
      />
    </View>
  );
  if (!locked) {
    return (
      <PopShadow level={large ? 'pop' : 'pop-sm'} radius={size / 2}>
        {disc}
      </PopShadow>
    );
  }
  return (
    <View style={{ width: size, height: size }}>
      {disc}
      <View
        style={{
          position: 'absolute',
          right: lock.right,
          bottom: lock.bottom,
          width: lock.side,
          height: lock.side,
          borderRadius: lock.side / 2,
          borderWidth: 1.5,
          borderColor: colors['border-strong'],
          backgroundColor: colors['bg-surface'],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="lock-simple" size={lock.icon} weight="bold" tint={colors['text-secondary']} />
      </View>
    </View>
  );
}

/** « 3/5 » : le pas fait d'un succès à débloquer, et ce qu'il demande. */
export type MedalProgress = { value: number; total: number };

export type AchievementProps = {
  /** « Premier bento ». */
  label: string;
  mood: Mood;
  color: PantryColor;
  /** À débloquer (chantier 42) : en retrait, avec un cadenas. */
  locked?: boolean;
  /**
   * La progression d'un succès à débloquer qui se compte : une barre fine et
   * « 3/5 » sous le titre. Rien pour un succès d'un seul geste.
   */
  progress?: MedalProgress | null;
  /** Ce que lit le lecteur d'écran : « Éclaireur, à débloquer, 3 sur 5 items validés ». */
  accessibilityLabel?: string;
  /**
   * Touchée, la médaille ouvre sa feuille (retour de recette de la 2.0.0,
   * 1er décembre 2026, D3) : elle devient un bouton. Sans lui, une image.
   */
  onPress?: () => void;
  /** Ce que fait le toucher, lu après le libellé. */
  accessibilityHint?: string;
  /**
   * Le plus long mot du nom, mesuré par la grille : le nom ne se resserre
   * jamais en deçà, un mot ne se coupe pas (lot 6 du 42).
   */
  labelWidest?: number;
};

/**
 * Une médaille de succès (chantier 33, famille sociale), comme
 * `.mbp-achievement` : Popy sur sa teinte, dans un rond de 68 cerclé d'encre sur
 * son ombre `pop-sm`, puis son nom en Fredoka 600 13/16, sur trois lignes au
 * plus. Touchable, elle se réduit à 94 % à l'appui, comme les boutons du
 * système.
 *
 * À débloquer (chantier 42) : le rond en retrait, le nom en `text-secondary`,
 * et pour un succès qui se compte, une barre de 4 et « 3/5 » en chiffres
 * tabulaires, 96 de large au plus, grandis avec le texte ; sous 24 de barre,
 * « 3/5 » passe à la ligne.
 */
export function Achievement({
  label,
  mood,
  color,
  locked = false,
  progress,
  accessibilityLabel,
  onPress,
  accessibilityHint,
  labelWidest = 0,
}: AchievementProps) {
  const { colors, radius } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * pressed.value }] }));
  // 12 caractères au plus par ligne (`max-width: 12ch`), le « 0 » de Fredoka SemiBold
  // valant 0,572 em : « Premier bento » (83,7) tient, « Premier abonné » (93) passe à la
  // ligne ; jamais moins que le plus long mot.
  const fontScale = useFontScale();
  const { fontSize } = textStyle('label-s', fontScale);
  const progressWidth = medalProgressWidth(
    textStyle('caption', fontScale).fontSize / textStyle('caption', 1).fontSize,
  );
  const share = locked && progress ? medalProgressShare(progress) : null;
  const content = (
    <>
      <MedalDisc mood={mood} color={color} locked={locked} />
      <Text
        variant="label-s"
        color={locked ? 'text-secondary' : undefined}
        numberOfLines={3}
        style={{ textAlign: 'center', maxWidth: achievementLabelWidth(fontSize, labelWidest) }}
      >
        {label}
      </Text>
      {share !== null && progress ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: 6,
            rowGap: 4,
            width: '100%',
            maxWidth: progressWidth,
            marginTop: -2,
          }}
        >
          <View
            style={{
              flexGrow: 1,
              flexBasis: MEDAL_BAR_MIN,
              minWidth: MEDAL_BAR_MIN,
              height: 4,
              borderRadius: radius.full,
              backgroundColor: colors['border-default'],
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${Math.round(share * 100)}%`,
                height: '100%',
                borderRadius: radius.full,
                backgroundColor: colors['text-primary'],
              }}
            />
          </View>
          <Text
            variant="caption"
            weight={600}
            color="text-secondary"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {`${Math.min(progress.value, progress.total)}/${progress.total}`}
          </Text>
        </View>
      ) : null}
    </>
  );
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel ?? label}
        style={{ alignItems: 'center', gap: 8, width: '100%' }}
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
      <Animated.View style={[{ alignItems: 'center', gap: 8, width: '100%' }, scale]}>
        {content}
      </Animated.View>
    </Pressable>
  );
}

export type AchievementsProps = {
  items: readonly (AchievementProps & { key: string })[];
};

/**
 * La grille des succès d'un profil (chantier 33), trois colonnes, écart 16 × 8,
 * comme `.mbp-achievements`, dans l'ordre reçu. Une rangée incomplète garde ses
 * colonnes. Aux grandes tailles, moins de colonnes plutôt qu'un mot coupé :
 * « Défriche / ur » au SE ; et deux au plus dès 150 % (chantier 42), les titres
 * sur trois lignes.
 */
export function Achievements({ items }: AchievementsProps) {
  const [width, setWidth] = useState(0);
  const fontScale = useFontScale();
  const words = useWidest(wordsOf(...items.map((item) => item.label)), 'label-s');
  const columns = Math.min(
    achievementColumns(width, words.widest),
    achievementColumnsCap(fontScale),
  );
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
                    locked={item.locked}
                    progress={item.progress}
                    accessibilityLabel={item.accessibilityLabel}
                    onPress={item.onPress}
                    accessibilityHint={item.accessibilityHint}
                    labelWidest={Math.max(
                      0,
                      ...wordsOf(item.label).map((word) => words.widths.get(word) ?? 0),
                    )}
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
