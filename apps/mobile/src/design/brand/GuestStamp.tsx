import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Polyline } from 'react-native-svg';
import { POINTER_ONLY } from '../structure/pointer-only';
import { type as TYPE } from '../tokens';
import { useTheme } from '../theme';
import type { TextVariant } from '../type';
import {
  CHECK_POINTS,
  CHECK_STROKE,
  SEAL_PATH,
  SEAL_STROKE,
  STAMP_TILT,
  stampHitSlop,
  stampSize,
} from './guest-stamp-rules';

/**
 * Ce qu'un composant du design reçoit pour poser le tampon à côté d'un pseudo :
 * de quoi ouvrir sa feuille. Absent ou `null` : pas de tampon.
 */
export type GuestMark = { onPress?: () => void };

export type GuestStampProps = {
  /**
   * Le style du texte qu'il suit : sa taille règle celle du tampon.
   * `body-strong` par défaut, celui du pseudo d'une ligne et d'une carte.
   */
  variant?: TextVariant;
  /** Une taille fixe, en points, pour la feuille : `variant` est alors ignoré. */
  size?: number;
  /** Rend le tampon touchable, sur une zone de 44 points. Sans, il ne fait que se montrer. */
  onPress?: () => void;
  /**
   * Un bouton pour le lecteur d'écran : « Invité de Bento Pop ». Seulement
   * dans l'en-tête d'un profil (D23) ; ailleurs, le libellé de la ligne dit
   * « invité de Bento Pop », et le tampon se tait.
   */
  accessibleButton?: boolean;
};

/**
 * Le tampon d'invité, chantier 35 (D5, D21) : le sceau dentelé de
 * `seal-check`, rouge Bento, contour encre, coche crème, penché, à plat. Il dit
 * que le compte est passé dans l'émission, réclamé ou non. Collé au pseudo,
 * partout où le pseudo dit qui est le compte (D22).
 *
 * Il ne porte pas d'ombre : les ombres franches sont réservées au bouton
 * principal, au plateau, aux dialogues et aux médailles (design system v2).
 */
export function GuestStamp({
  variant = 'body-strong',
  size,
  onPress,
  accessibleButton = false,
}: GuestStampProps) {
  const { palette } = useTheme();
  const { fontScale } = useWindowDimensions();
  const side = size ?? stampSize(TYPE[variant].fontSize, fontScale);

  const mark = (
    <View style={{ width: side, height: side, transform: [{ rotate: `${STAMP_TILT}deg` }] }}>
      <Svg width={side} height={side} viewBox="0 0 256 256">
        <Path
          d={SEAL_PATH}
          fill={palette['ume-500']}
          stroke={palette['nori-900']}
          strokeWidth={SEAL_STROKE}
          strokeLinejoin="round"
        />
        <Polyline
          points={CHECK_POINTS}
          fill="none"
          stroke={palette['rice-0']}
          strokeWidth={CHECK_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );

  if (!onPress) {
    return (
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {mark}
      </View>
    );
  }

  // Rôle et libellé écrits en clair, comme sur tout tapable de l'app
  // (`accessibilite.test.ts`). Hors de l'en-tête d'un profil, le tampon se tait
  // pour le lecteur d'écran : la ligne qui le porte dit déjà « invité de Bento
  // Pop » (D23).
  return (
    <Pressable
      onPress={onPress}
      hitSlop={stampHitSlop(side)}
      accessible={accessibleButton}
      accessibilityRole="button"
      accessibilityLabel="Invité de Bento Pop"
      accessibilityHint="Ouvre l'explication"
      accessibilityElementsHidden={!accessibleButton}
      importantForAccessibility={accessibleButton ? 'yes' : 'no-hide-descendants'}
      {...(accessibleButton ? null : POINTER_ONLY)}
    >
      {mark}
    </Pressable>
  );
}
