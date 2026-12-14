import { Pressable, View } from 'react-native';
import { usePress } from '../actions/usePress';
import { Icon } from '../Icon';
import { PressedFill } from '../inputs/List';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';
import type { TradeSide } from './TradeSummary';
import { Vignette } from './Vignette';

export type TradeRowProps = {
  /** En vrai, la seconde peut manquer. */
  give: TradeSide | null;
  get: TradeSide | null;
  /** Le pseudo de l'autre. */
  title: string;
  /** « Popy diable contre Popy intello · envoyée hier ». */
  detail: string;
  /** « À toi », « En attente », « Échangé », « Refusé »… */
  state: { label: string; tone: 'pending' | 'live' | 'muted' };
  onPress: () => void;
  /** Toute la ligne, d'un trait. */
  accessibilityLabel: string;
};

/**
 * Une ligne de « Mes échanges » (chantier 47, x04) : les deux vignettes en
 * petit, avec qui, ce qui s'échange, et l'état en un mot. Toute la ligne est
 * un bouton. Dès 130 %, la pastille passe sous le détail : à droite, elle ne
 * laissait au texte qu'un tiers de la ligne.
 */
export function TradeRow({
  give,
  get,
  title,
  detail,
  state,
  onPress,
  accessibilityLabel,
}: TradeRowProps) {
  const { colors } = useTheme();
  const { pressed, onPressIn, onPressOut } = usePress();
  const stacked = reachesWrapScale(useFontScale());
  const pill = <StatePill {...state} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Ouvre l'échange"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 72,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors['border-subtle'],
      }}
    >
      <PressedFill pressed={pressed} />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
      >
        <Mini side={give} />
        <Icon name="arrows-left-right" weight="bold" size={16} color="text-secondary" />
        <Mini side={get} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="label-l" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="subhead" color="text-secondary">
          {detail}
        </Text>
        {stacked ? <View style={{ flexDirection: 'row', marginTop: 6 }}>{pill}</View> : null}
      </View>
      {stacked ? null : pill}
    </Pressable>
  );
}

const MINI = 40;

function Mini({ side }: { side: TradeSide | null }) {
  return side ? (
    <Vignette
      vignette={side.vignette}
      series={side.series}
      width={MINI}
      size="s"
      shadow={0}
      still
      hidden
    />
  ) : (
    <View style={{ width: MINI }} />
  );
}

function StatePill({ label, tone }: TradeRowProps['state']) {
  const { colors, palette } = useTheme();
  const muted = tone === 'muted';
  return (
    <View
      style={{
        minHeight: 26,
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 13,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: muted ? colors['border-default'] : 'transparent',
        backgroundColor: muted
          ? colors['bg-sunken']
          : palette[tone === 'live' ? 'wasabi-300' : 'yolk-300'],
      }}
    >
      <Text
        variant="label-s"
        style={{ color: muted ? colors['text-secondary'] : palette['nori-900'] }}
      >
        {label}
      </Text>
    </View>
  );
}
