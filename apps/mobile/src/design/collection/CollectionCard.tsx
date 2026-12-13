import { Pressable, View } from 'react-native';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { PressedFill } from '../inputs/List';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { completeBoxesLabel } from './CollectionSummary';
import { Vignette, type VignetteArt, type VignetteProps } from './Vignette';

/** Une vignette de la bande de la carte. */
export type CollectionCardItem = {
  key: string;
  vignette: VignetteArt;
  series: { name: string; size: number };
  serial?: VignetteProps['serial'];
};

export type CollectionCardProps = {
  /** « Ma collection », « Sa collection ». */
  title: string;
  owned: number;
  total: number;
  complete: number;
  /** Ses dernières vignettes, quatre au plus. */
  items: readonly CollectionCardItem[];
  /** La largeur de la carte, pour y loger quatre vignettes. */
  width: number;
  onPress: () => void;
};

/** « 23 vignettes sur 42 · 1 boîte complète ». */
export function collectionCardMeta(owned: number, total: number, complete: number): string {
  const count = `${owned} vignette${owned > 1 ? 's' : ''} sur ${total}`;
  return complete > 0 ? `${count} · ${completeBoxesLabel(complete)}` : count;
}

/** La marge intérieure de la carte, à gauche et à droite. */
const PAD_X = 16;
const GAP = 10;
/** La vignette de la bande, 72 points au plus, comme le design. */
const ITEM_MAX = 72;

/**
 * L'entrée de la collection sur un profil (chantier 43, lot 5, r02-25 et
 * r05-25) : le compte, les boîtes complètes et les quatre dernières vignettes.
 * Toute la carte est un bouton : la sienne mène à l'onglet Collection, celle
 * d'un autre à sa collection (v10).
 */
export function CollectionCard({
  title,
  owned,
  total,
  complete,
  items,
  width,
  onPress,
}: CollectionCardProps) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const meta = collectionCardMeta(owned, total, complete);
  const shown = items.slice(0, 4);
  const itemWidth = Math.min(ITEM_MAX, Math.floor((width - 2 * PAD_X - 2 - 3 * GAP) / 4));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${meta}`}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{
        gap: 14,
        paddingHorizontal: PAD_X,
        paddingTop: 14,
        paddingBottom: 16,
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
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title-3">{title}</Text>
          <Text variant="subhead" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
            {meta}
          </Text>
        </View>
        <Icon name="caret-right" size={20} color="text-secondary" />
      </View>
      {shown.length > 0 ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: GAP }}
        >
          {shown.map((item) => (
            <Vignette
              key={item.key}
              vignette={item.vignette}
              series={item.series}
              width={itemWidth}
              serial={item.serial}
              size="s"
              still
              hidden
            />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
