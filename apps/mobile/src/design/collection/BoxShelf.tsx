import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { Text, useFontScale } from '../Text';
import { textStyle } from '../type';
import { SHELF, shelfCellWidth, shelfTitleLineHeight } from './box-geometry';
import { VignetteBox, type VignetteBoxProps } from './VignetteBox';

/** Une boîte de l'étagère : sa série, ses cases et ce que dit sa légende. */
export type ShelfBox = {
  key: string;
  series: VignetteBoxProps['series'];
  cases: VignetteBoxProps['cases'];
  /** Toutes ses cases sont obtenues : le couvercle, et « Complète ». */
  complete: boolean;
  /** « 7/9 ». */
  progressLabel: string;
  /** « Les Popys, 7 vignettes sur 9 », ou « La bande, boîte complète ». */
  accessibilityLabel: string;
};

export type BoxShelfProps = {
  boxes: readonly ShelfBox[];
  /** La largeur disponible, en points. */
  width: number;
  onOpen?: (key: string) => void;
};

/**
 * L'étagère de l'album (chantier 43, lot 5, v01) : toutes les boîtes en
 * petit, deux par rangée, avec leur nom et leur progression « 7/9 ». Une
 * boîte complète montre son couvercle et « Complète ». Une série sans
 * vignette montre ses silhouettes. Chaque boîte est un bouton qui ouvre la
 * série ; le lecteur d'écran dit « Les Popys, 7 vignettes sur 9 ».
 */
export function BoxShelf({ boxes, width, onOpen }: BoxShelfProps) {
  const cell = Math.floor(shelfCellWidth(width));
  return (
    <View
      accessibilityRole="list"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: SHELF.columnGap,
        rowGap: SHELF.rowGap,
        alignItems: 'flex-start',
      }}
    >
      {boxes.map((box) => (
        <ShelfItem key={box.key} box={box} width={cell} onOpen={onOpen} />
      ))}
    </View>
  );
}

/** Une boîte de l'étagère, qui s'enfonce à l'appui par `usePress`. */
function ShelfItem({
  box,
  width,
  onOpen,
}: {
  box: ShelfBox;
  width: number;
  onOpen?: (key: string) => void;
}) {
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * pressed.value }] }));
  const fontScale = useFontScale();
  const titleLine = shelfTitleLineHeight(textStyle('tile-m', fontScale).fontSize);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={box.accessibilityLabel}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={() => onOpen?.(box.key)}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ width }}
    >
      <Animated.View style={[{ gap: SHELF.captionGap }, scale]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <VignetteBox
            series={box.series}
            cases={box.cases}
            width={width}
            mini
            lid={box.complete}
            still
          />
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ gap: 2 }}
        >
          <Text variant="tile-m" numberOfLines={2} style={{ lineHeight: titleLine }}>
            {box.series.name}
          </Text>
          {box.complete ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="seal-check" weight="fill" size={14} />
              <Text variant="subhead-strong">Complète</Text>
            </View>
          ) : (
            <Text
              variant="subhead"
              color="text-secondary"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {box.progressLabel}
            </Text>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}
