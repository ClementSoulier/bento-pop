import { View } from 'react-native';
import { Icon } from '../Icon';
import { Text } from '../Text';
import { useTheme } from '../theme';
import { Vignette, type VignetteArt } from './Vignette';

/** Une vignette d'un échange, et de sa série ce qu'elle imprime. */
export type TradeSide = { vignette: VignetteArt; series: { name: string; size: number } };

/** La largeur d'une vignette du dessin, et ce que la flèche et ses marges prennent. */
export const TRADE_CARD = 150;
export const TRADE_SWAP = 40;
export const TRADE_GAP = 12;

/** La largeur d'une vignette dans la place donnée : 150, moins sur un petit téléphone. */
export const tradeCardWidth = (room: number): number =>
  Math.max(96, Math.min(TRADE_CARD, Math.floor((room - TRADE_SWAP - 2 * TRADE_GAP) / 2)));

export type TradeSummaryProps = {
  give: TradeSide;
  get: TradeSide;
  /** La place du groupe dans l'écran. */
  room: number;
  /** « Tu donnes », « Tu reçois » ; « Donnée », « Reçue » une fois fait. */
  giveLabel?: string;
  getLabel?: string;
  /** « ton double ×2 », « de @lea.cine ». */
  giveTag?: string;
  getTag?: string;
  /** Fait : la flèche passe au vert ; l'écran le dit aussi en mots. */
  done?: boolean;
  /** Ce que lit le lecteur d'écran, d'un trait. */
  accessibilityLabel: string;
};

/**
 * Un échange face à face (chantier 47 : x02-4, x03, x05-3) : ce que je donne à
 * gauche, ce que je reçois à droite, la double flèche entre les deux. Lu d'un
 * trait ; les reflets y sont figés, l'échange se lit, il ne brille pas.
 */
export function TradeSummary({
  give,
  get,
  room,
  giveLabel = 'Tu donnes',
  getLabel = 'Tu reçois',
  giveTag,
  getTag,
  done,
  accessibilityLabel,
}: TradeSummaryProps) {
  const width = tradeCardWidth(room);
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', justifyContent: 'center', gap: TRADE_GAP }}
    >
      <Side side={give} label={giveLabel} tag={giveTag} width={width} />
      <TradeSwap done={done} style={{ alignSelf: 'center', marginTop: 18 }} />
      <Side side={get} label={getLabel} tag={getTag} width={width} />
    </View>
  );
}

/** La double flèche dans son disque ; verte une fois l'échange fait. */
export function TradeSwap({
  done,
  style,
}: {
  done?: boolean;
  style?: { alignSelf?: 'center'; marginTop?: number };
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        {
          width: TRADE_SWAP,
          height: TRADE_SWAP,
          borderRadius: TRADE_SWAP / 2,
          borderWidth: 2,
          borderColor: palette['nori-900'],
          backgroundColor: palette[done ? 'wasabi-300' : 'yolk-300'],
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Icon name="arrows-left-right" weight="bold" size={22} tint={palette['nori-900']} />
    </View>
  );
}

function Side({
  side,
  label,
  tag,
  width,
}: {
  side: TradeSide;
  label: string;
  tag?: string;
  width: number;
}) {
  return (
    <View style={{ width, alignItems: 'center', gap: 8 }}>
      <Text variant="eyebrow" color="text-secondary" style={{ textAlign: 'center' }}>
        {label}
      </Text>
      <Vignette vignette={side.vignette} series={side.series} width={width} still hidden />
      {tag ? (
        <Text
          variant="subhead"
          color="text-secondary"
          style={{ textAlign: 'center', marginTop: 4 }}
        >
          {tag}
        </Text>
      ) : null}
    </View>
  );
}
