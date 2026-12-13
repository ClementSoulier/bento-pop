import { useWindowDimensions, View } from 'react-native';
import { FIXED_MAX_FONT_MULTIPLIER, scaledType } from '@/components/bento/font-scaling';
import { PopShadow } from '../PopShadow';
import { Text } from '../Text';
import { useTheme } from '../theme';

export type StickerProps = {
  /** Trois mots au plus, mis en capitales. */
  label: string;
  /** `ink` par défaut, `yolk` ou `rice`. */
  tone?: 'ink' | 'yolk' | 'rice';
  /** En degrés, de -6 à 6 ; -3 par défaut. */
  tilt?: number;
  /** 28 de haut au lieu de 32 : la pastille d'un épisode, comme `t02` (chantier 33). */
  compact?: boolean;
  /** 1 par défaut ; 2 quand la fin de l'étiquette compte (la saison d'un code, D25 du 45). */
  lines?: 1 | 2;
};

const RADIUS = 10;

/**
 * L'étiquette penchée des moments de marque (chantier 30, famille de la
 * marque). Encre : texte jaune, ombre d'encre à 28 % ; jaune ou riz : cernée
 * d'encre, sur l'ombre `pop-sm`.
 *
 * Le design l'écrit en 14 ; le système n'a pas ce style, elle prend `label-s`
 * (13/16) et son approche de 0,08 em, qui suit la taille du texte. Comme le
 * reste d'un moment de marque, elle s'arrête à 130 % : au-delà, posée sur le
 * plateau de l'accueil, elle couvrait les « + » (lot 3 du 31).
 */
export function Sticker({ label, tone = 'ink', tilt = -3, compact, lines = 1 }: StickerProps) {
  const { palette, type } = useTheme();
  const { fontScale } = useWindowDimensions();
  const { fontSize, lineHeight } = scaledType(
    fontScale,
    FIXED_MAX_FONT_MULTIPLIER,
    type['label-s'].fontSize,
    type['label-s'].lineHeight,
  );
  const ink = tone === 'ink';
  const face = (
    <View
      style={{
        minHeight: compact ? 28 : 32,
        paddingHorizontal: 14,
        paddingVertical: 4,
        borderRadius: RADIUS,
        justifyContent: 'center',
        backgroundColor: ink
          ? palette['nori-900']
          : palette[tone === 'yolk' ? 'yolk-300' : 'rice-100'],
        borderWidth: ink ? 0 : 2,
        borderColor: palette['nori-900'],
      }}
    >
      <Text
        variant="label-s"
        numberOfLines={lines}
        style={{
          fontSize,
          lineHeight,
          color: ink ? palette['yolk-300'] : palette['nori-900'],
          textTransform: 'uppercase',
          letterSpacing: Math.round(fontSize * 0.08 * 100) / 100,
          textAlign: lines > 1 ? 'center' : undefined,
        }}
      >
        {label}
      </Text>
    </View>
  );
  return (
    <View style={{ alignSelf: 'flex-start', transform: [{ rotate: `${tilt}deg` }] }}>
      {ink ? (
        <View>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 3,
              left: 3,
              right: -3,
              bottom: -3,
              borderRadius: RADIUS,
              backgroundColor: palette['nori-900'],
              opacity: 0.28,
            }}
          />
          {face}
        </View>
      ) : (
        <PopShadow level="pop-sm" radius={RADIUS}>
          {face}
        </PopShadow>
      )}
    </View>
  );
}
