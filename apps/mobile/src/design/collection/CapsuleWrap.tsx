import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import { CAPSULE_LOOKS } from '@/lib/capsules';
import { palette } from '../tokens';
import { fontFamilyOf } from '../type';
import {
  CAPSULE_PICTOS,
  CAPSULE_VIEWBOX,
  COLLAR,
  DOME,
  DOME_SHADE,
  OPEN_LINES,
  RIDGES,
  SHELL,
  SHELL_GLINT,
  SHELL_SHADE,
  STICKER,
  tintTones,
} from './capsule-geometry';

export type CapsuleWrapProps = {
  origin: CapsuleOrigin;
  /** `closed` au repos ; `open2`, ouverte, le dessus envolé (k09). */
  state?: 'closed' | 'open2';
  /** Le côté, en points ; le dessin est carré. */
  size: number;
  style?: StyleProp<ViewStyle>;
};

const INK = palette['nori-900'];
const RICE = palette['rice-0'];

/**
 * La capsule de distributeur du design 2.5, chantier 44 (D14) : la coque de
 * la teinte de sa provenance, le dessus translucide où se devine la
 * vignette, la jointure et l'autocollant. Décorative : qui la pose dit au
 * lecteur d'écran ce qu'elle est. L'appui maintenu, les deux autres
 * emballages et l'ouverture viennent au lot 4.
 *
 * Le mot de l'autocollant est un texte de React Native posé par-dessus,
 * penché comme lui, dans la police de l'app : `react-native-svg` ne la
 * garantit pas sous Android. Il ne grandit pas avec le texte du système :
 * c'est un dessin.
 */
export function CapsuleWrap({ origin, state = 'closed', size, style }: CapsuleWrapProps) {
  const look = CAPSULE_LOOKS[origin];
  const tone = tintTones(look.tint);
  const light = palette[tone.light];
  const mid = palette[tone.mid];
  const dark = palette[tone.dark];
  const k = size / CAPSULE_VIEWBOX;
  const open = state === 'open2';

  const shell = (
    <G>
      <Path d={SHELL} fill={light} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <Path
        d={SHELL_SHADE}
        fill="none"
        stroke={mid}
        strokeWidth={9}
        strokeLinecap="round"
        opacity={0.55}
      />
      <Path
        d={SHELL_GLINT}
        fill="none"
        stroke={RICE}
        strokeWidth={6}
        strokeLinecap="round"
        opacity={0.6}
      />
    </G>
  );
  const collar = (
    <G>
      <Rect {...COLLAR} fill={mid} stroke={INK} strokeWidth={4} />
      {RIDGES.map((d) => (
        <Path key={d} d={d} stroke={dark} strokeWidth={2.5} strokeLinecap="round" opacity={0.75} />
      ))}
    </G>
  );
  const dome = (
    <G>
      <Path d={DOME} fill={RICE} fillOpacity={0.42} />
      <Path
        d={DOME}
        fill={light}
        fillOpacity={0.22}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <Path
        d={DOME_SHADE}
        fill="none"
        stroke={mid}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.5}
      />
      <Ellipse
        cx={91}
        cy={58}
        rx={8}
        ry={18}
        transform="rotate(-30 91 58)"
        fill={RICE}
        opacity={0.92}
      />
      <Circle cx={105} cy={38} r={4} fill={RICE} opacity={0.92} />
    </G>
  );
  // La vignette qui se devine sous le dessus : une carte jaune à pois, un œil.
  const card = (
    <G transform="rotate(-7 120 80)">
      <Rect
        x={95}
        y={40}
        width={50}
        height={70}
        rx={6}
        fill={palette['yolk-500']}
        stroke={INK}
        strokeWidth={3}
      />
      <Rect x={95} y={40} width={50} height={70} rx={6} fill="url(#capsule-pois)" />
      <Circle cx={120} cy={66} r={11} fill={INK} />
      <Circle cx={120} cy={66} r={4.5} fill={palette['yolk-300']} />
    </G>
  );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[{ width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${CAPSULE_VIEWBOX} ${CAPSULE_VIEWBOX}`}>
        <Defs>
          <Pattern id="capsule-pois" width={7} height={7} patternUnits="userSpaceOnUse">
            <Circle cx={3.5} cy={3.5} r={1.4} fill={palette['yolk-300']} />
          </Pattern>
        </Defs>
        <Ellipse cx={120} cy={216} rx={open ? 54 : 48} ry={6} fill={INK} fillOpacity={0.14} />
        {open ? null : card}
        {shell}
        {collar}
        {open ? (
          <>
            <G transform="translate(186 58) rotate(38) scale(0.62) translate(-120 -66)">{dome}</G>
            {OPEN_LINES.map((d) => (
              <Path
                key={d}
                d={d}
                fill="none"
                stroke={INK}
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </>
        ) : (
          dome
        )}
      </Svg>
      <CapsuleSticker origin={origin} k={k} />
    </View>
  );
}

/** L'autocollant de provenance, penché sur la coque : le pictogramme et le mot. */
function CapsuleSticker({ origin, k }: { origin: CapsuleOrigin; k: number }) {
  const look = CAPSULE_LOOKS[origin];
  // Le trait de 3 est à cheval sur le bord du dessin ; une bordure de React
  // Native est dedans : la boîte prend le demi-trait de chaque côté.
  const stroke = 3;
  const width = (STICKER.width + stroke) * k;
  const height = (STICKER.height + stroke) * k;
  return (
    <View
      style={{
        position: 'absolute',
        left: STICKER.cx * k - width / 2,
        top: STICKER.cy * k - height / 2,
        width,
        height,
        borderRadius: (STICKER.rx + stroke / 2) * k,
        borderWidth: stroke * k,
        borderColor: INK,
        backgroundColor: RICE,
        transform: [{ rotate: `${STICKER.rotate}deg` }],
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: (10 - stroke / 2) * k,
        gap: 5 * k,
      }}
    >
      <Svg width={16 * k} height={16 * k} viewBox="0 0 256 256">
        <Path d={CAPSULE_PICTOS[look.picto]} fill={INK} />
      </Svg>
      <RNText
        allowFontScaling={false}
        numberOfLines={1}
        style={{
          // Une famille par graisse, sans `fontWeight` : Android ne choisit pas (D7).
          fontFamily: fontFamilyOf('heading', 600),
          fontSize: 12 * k,
          lineHeight: 14 * k,
          letterSpacing: 0.72 * k,
          color: INK,
          includeFontPadding: false,
        }}
      >
        {look.sticker.toUpperCase()}
      </RNText>
    </View>
  );
}
