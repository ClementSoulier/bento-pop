import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { View } from 'react-native';
import { Avatar, pantryTone, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { PopyImage } from '../brand/PopyImage';
import { CapsuleWrap } from '../collection/CapsuleWrap';
import { Icon } from '../Icon';
import { useTheme } from '../theme';
import type { ColorToken } from '../tokens';
import { medallionDrawing, type MedallionKind } from './social-rules';

/** Le rond du trophée d'un succès, et le liseré du fond qui le détache. */
const CORNER = 20;
const CORNER_GAP = 2;

export type MedallionProps = {
  kind?: MedallionKind;
  /** La Popy d'un succès ou d'un compte. */
  mood?: Mood;
  /** Sa teinte du garde-manger. */
  color?: PantryColor;
  /** La provenance d'une capsule (chantier 44), la teinte de sa coque. */
  capsule?: CapsuleOrigin;
  /** 44 par défaut, comme dans une ligne de notification. */
  size?: number;
  /**
   * Le fond sous le médaillon, que reprend le liseré du trophée : `bg-app` par
   * défaut, `accent-soft` sous une nouvelle notification (D4 du 34).
   */
  surface?: ColorToken;
};

/**
 * La pastille de tête d'une notification (chantier 34, famille sociale), comme
 * `.mbp-medallion` : un rond de 44 cerclé d'encre, une icône de 22 sur son fond
 * (le cœur d'un j'aime, la coche d'une validation, la croix d'un refus,
 * l'étincelle d'une édition), ou la Popy d'un succès sur sa teinte, son trophée
 * en coin, ou l'avatar d'un compte. Décorative : la ligne qui la porte se lit.
 */
export function Medallion({
  kind,
  mood,
  color,
  capsule,
  size = 44,
  surface = 'bg-app',
}: MedallionProps) {
  const { colors, palette } = useTheme();
  const drawing = medallionDrawing(kind);
  if (drawing.kind === 'avatar') return <Avatar mood={mood} color={color} size={size} />;

  const disc = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  const hidden = {
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants' as const,
  };

  if (drawing.kind === 'capsule') {
    // k11 : la capsule fermée sur le jaune, un filet d'encre de 1,5.
    return (
      <View
        {...hidden}
        style={[
          disc,
          { borderWidth: 1.5, backgroundColor: palette['yolk-300'], overflow: 'hidden' },
        ]}
      >
        <CapsuleWrap origin={capsule ?? 'week'} size={size} />
      </View>
    );
  }

  if (drawing.kind === 'icon') {
    return (
      <View {...hidden} style={[disc, { backgroundColor: palette[drawing.icon.background] }]}>
        <Icon
          name={drawing.icon.icon}
          weight={drawing.icon.weight}
          size={22}
          tint={palette['nori-900']}
        />
      </View>
    );
  }

  // Le trophée déborde de 3 en bas à droite, sur un liseré de 2 du fond.
  const ring = CORNER + 2 * CORNER_GAP;
  return (
    <View {...hidden} style={{ width: size, height: size }}>
      <View
        style={[
          disc,
          { backgroundColor: palette[pantryTone(color ?? 'yolk')], overflow: 'hidden' },
        ]}
      >
        <PopyImage mood={mood ?? 'content'} size={size * 0.84} style={{ marginTop: size * 0.08 }} />
      </View>
      <View
        style={{
          position: 'absolute',
          right: -3 - CORNER_GAP,
          bottom: -3 - CORNER_GAP,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          backgroundColor: colors[surface],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: CORNER,
            height: CORNER,
            borderRadius: CORNER / 2,
            borderWidth: 1.5,
            borderColor: colors.ink,
            backgroundColor: palette['yolk-300'],
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="trophy" weight="fill" size={12} tint={palette['nori-900']} />
        </View>
      </View>
    </View>
  );
}
