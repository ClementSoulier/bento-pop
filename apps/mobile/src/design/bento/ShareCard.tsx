import { forwardRef, useState } from 'react';
import { GuestStamp } from '../brand/GuestStamp';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { AppIcon } from '../brand/AppIcon';
import { Logo } from '../brand/Logo';
import { Popy } from '../brand/Popy';
import { FixedFontScale, Text } from '../Text';
import { ThemeProvider, useTheme } from '../theme';
import { displayFit } from '../type';
import { Bento, type BentoSlot } from './Bento';
import {
  SHARE_CARD,
  SHARE_CTA,
  SHARE_PLATE_WIDTH,
  SHARE_URL_WIDTH,
  shareHandle,
  SHARE_STAMP_GAP,
  shareHandleType,
  shareStampSize,
  shareHeightScale,
  shareStickerText,
  shareStickerType,
} from './share-card-rules';

export type ShareCardProps = {
  pseudo: string;
  /** Les cases du bento partagé, de 2 à 6 : leur nombre fait la disposition. */
  slots: readonly BentoSlot[];
  /** Le titre de l'édition, dans l'autocollant à la place de « Mon bento pop culture ». */
  editionTitle?: string | null;
  /** L'adresse du bento partagé, sans protocole, cf. `publicBentoLabel`. */
  address: string;
  /** Le tampon d'invité après le pseudo (chantier 35, D22). */
  guest?: boolean;
};

const { width, height, inset, gap, head, sticker, handle, foot, dots } = SHARE_CARD;

/**
 * L'image partagée au format story, 1 080 × 1 920 points (chantier 32, D14) :
 * le jaune à pois, le logo et Popy, l'autocollant, le pseudo en Gasoek One, le
 * plateau `share`, l'icône d'app, l'adresse et l'invitation. Rendue hors de
 * l'écran et capturée par `shareBentoImage`, ses images chargées d'abord.
 *
 * Tout tient dans les zones sûres des stories, 120 en haut et 300 en bas
 * (D19) : le dossier y laisse dépasser son pied, de 85.
 *
 * **Figée à la police par défaut et au thème clair** : composée en points,
 * l'image ne peut pas suivre la police de la personne qui partage (chantier 7,
 * lot 3). Tout ce qu'elle contient, cases comprises, s'écrit sous
 * `FixedFontScale`. Son thème non plus ne la change pas (chantier 55, D6).
 */
export const ShareCard = forwardRef<View, ShareCardProps>(function ShareCard(
  { pseudo, slots, editionTitle, address, guest = false },
  ref,
) {
  const { palette } = useTheme();
  const at = shareHandle(pseudo);
  const handleType = shareHandleType(at, guest);
  const label = shareStickerText(editionTitle);
  const labelType = shareStickerType(label);
  return (
    <FixedFontScale>
      <ThemeProvider scheme="light">
        <View
          ref={ref}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Image à partager : le bento de ${at}`}
          style={{ width, height, overflow: 'hidden', backgroundColor: palette['yolk-500'] }}
        >
          <ShareDots />
          <View
            style={{
              position: 'absolute',
              left: inset.side,
              right: inset.side,
              top: inset.top,
              bottom: inset.bottom,
              gap,
            }}
          >
            <View
              style={{
                height: head.popy,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Logo height={head.logo} />
              <Popy mood="content" size={head.popy} tilt={head.tilt} />
            </View>
            <View
              style={{
                alignSelf: 'flex-start',
                height: sticker.height,
                justifyContent: 'center',
                paddingHorizontal: sticker.paddingH,
                borderRadius: sticker.radius,
                backgroundColor: palette['nori-900'],
                transform: [{ rotate: `${sticker.rotate}deg` }],
              }}
            >
              <Text
                variant="eyebrow"
                fixed
                numberOfLines={1}
                style={{
                  fontSize: labelType.fontSize,
                  lineHeight: sticker.height,
                  letterSpacing: labelType.letterSpacing,
                  color: palette['yolk-300'],
                }}
              >
                {label}
              </Text>
            </View>
            <View
              style={{
                marginTop: handle.marginTop,
                flexDirection: 'row',
                alignItems: 'center',
                gap: SHARE_STAMP_GAP,
              }}
            >
              <Text
                variant="display-xl"
                fixed
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  fontSize: handleType.fontSize,
                  lineHeight: handleType.lineHeight,
                  letterSpacing: handleType.letterSpacing,
                  color: palette['nori-900'],
                }}
              >
                {at}
              </Text>
              {guest ? <GuestStamp size={shareStampSize(handleType.fontSize)} /> : null}
            </View>
            <Bento
              slots={slots}
              density="share"
              mode="view"
              width={SHARE_PLATE_WIDTH}
              heightScale={shareHeightScale()}
            />
            <ShareFoot address={address} cta={SHARE_CTA} style={{ marginTop: 'auto' }} />
          </View>
        </View>
      </ThemeProvider>
    </FixedFontScale>
  );
});

/** Le fond à pois `yolk-300` d'une image partagée, un tous les 40. */
export function ShareDots() {
  const { palette } = useTheme();
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="pois" width={dots.cell} height={dots.cell} patternUnits="userSpaceOnUse">
          <Circle
            cx={dots.cell / 2}
            cy={dots.cell / 2}
            r={dots.radius}
            fill={palette['yolk-300']}
          />
        </Pattern>
      </Defs>
      <Rect width={width} height={height} fill="url(#pois)" />
    </Svg>
  );
}

/**
 * Le pied d'une image partagée : l'icône d'app, l'adresse et l'invitation.
 * Celui du bento, et celui de la collection (chantier 43, v13).
 */
export function ShareFoot({
  address,
  cta,
  style,
}: {
  address: string;
  cta: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        {
          height: foot.icon,
          flexDirection: 'row',
          alignItems: 'center',
          gap: foot.gap,
        },
        style,
      ]}
    >
      <AppIcon size={foot.icon} />
      <View style={{ flex: 1 }}>
        <ShareAddress address={address} color={palette['nori-900']} />
        <Text
          variant="subhead"
          fixed
          color="text-on-brand-muted"
          numberOfLines={1}
          style={{
            fontSize: foot.cta.fontSize,
            lineHeight: foot.cta.lineHeight,
            fontWeight: '500',
          }}
        >
          {cta}
        </Text>
      </View>
    </View>
  );
}

/**
 * L'adresse tient sur sa ligne : celle d'une édition ajoute son nom au pseudo,
 * et Fredoka en minuscules n'a pas de table de largeurs. Une copie invisible
 * la mesure à sa taille ; si elle dépasse, elle rapetisse juste assez, sans
 * changer de hauteur. L'image n'est capturée qu'au partage, mesure faite.
 */
function ShareAddress({ address, color }: { address: string; color: string }) {
  const [natural, setNatural] = useState(0);
  const fit = displayFit(SHARE_URL_WIDTH, natural);
  const type = { fontSize: foot.url.fontSize, lineHeight: foot.url.lineHeight };
  return (
    <View>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', top: 0, left: 0, width: 2000, opacity: 0 }}
      >
        <Text
          variant="label-l"
          fixed
          style={type}
          onTextLayout={(event) =>
            setNatural(Math.max(0, ...event.nativeEvent.lines.map((line) => line.width)))
          }
        >
          {address}
        </Text>
      </View>
      <Text
        variant="label-l"
        fixed
        numberOfLines={1}
        style={[type, { fontSize: type.fontSize * fit, color }]}
      >
        {address}
      </Text>
    </View>
  );
}
