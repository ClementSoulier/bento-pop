import { forwardRef, useEffect, useState, type ForwardedRef } from 'react';
import { PixelRatio, Platform, View } from 'react-native';
import { displayAccentRoom } from '@/lib/display-title';
import { Logo } from '../brand/Logo';
import { ShareDots, ShareFoot } from '../bento/ShareCard';
import { shareHandle } from '../bento/share-card-rules';
import { FixedFontScale, Text } from '../Text';
import { ThemeProvider, useTheme } from '../theme';
import {
  SHARE_COLLECTION,
  SHARE_COLLECTION_CTA,
  SHARE_FRAME,
  SHARE_STICKER,
  shareBoxSub,
  shareBoxWidth,
  shareTitleType,
  shareVignetteSub,
  shareVignetteWidth,
} from './share-collection-rules';
import { boxLayout } from './box-geometry';
import { Vignette, vignetteImageSource, type VignetteArt, type VignetteProps } from './Vignette';
import { VignetteBox, type BoxCase, type VignetteBoxProps } from './VignetteBox';

export type ShareCollectionCardProps = {
  pseudo: string;
  /** L'adresse du profil, sans protocole, cf. `publicBentoLabel`. */
  address: string;
  /** Les images que l'image charge, à leur taille : à précharger avant la capture. */
  onImages?: (uris: readonly string[]) => void;
} & (
  | {
      kind: 'vignette';
      vignette: VignetteArt;
      series: { name: string; size: number };
      /** Le sceau d'une légendaire numérotée (chantier 46). */
      serial?: VignetteProps['serial'];
    }
  | { kind: 'box'; series: VignetteBoxProps['series']; cases: readonly BoxCase[] }
);

const { width, height, inset } = SHARE_FRAME;
const { gap, logo, sticker, vignette: big, box, titlesGap, sub } = SHARE_COLLECTION;

/**
 * L'image partagée de la collection (chantier 43, lot 6, v13), au format story
 * de l'image du bento (D19) : le jaune à pois, le logo et l'autocollant
 * « Nouvelle vignette » ou « Boîte complète », la vignette penchée ou la boîte
 * ouverte, le titre en Gasoek One, « dans la collection de @pseudo », l'icône
 * d'app et l'adresse du profil. Ni doubles ni « Nouvelle » (LISEZMOI-2-5).
 *
 * Rendue hors de l'écran et capturée par `shareCollectionImage`. La vignette
 * ou la boîte prend la place que laissent les titres, mesurée : un titre sur
 * deux lignes, une série au long nom, une boîte de neuf rapetissent l'image,
 * jamais le pied ne sort des 300 du bas.
 *
 * **Figée à la police par défaut et au thème clair** : composée en points,
 * l'image ne suit ni la police ni le thème de la personne qui partage.
 */
export const ShareCollectionCard = forwardRef<View, ShareCollectionCardProps>(
  function ShareCollectionCard(props, ref) {
    return (
      <ThemeProvider scheme="light">
        <FixedFontScale>
          <Card {...props} innerRef={ref} />
        </FixedFontScale>
      </ThemeProvider>
    );
  },
);

function Card({
  innerRef,
  onImages,
  ...props
}: ShareCollectionCardProps & { innerRef: ForwardedRef<View> }) {
  const { palette } = useTheme();
  const [room, setRoom] = useState<number | null>(null);
  const visualWidth =
    room === null
      ? null
      : props.kind === 'box'
        ? shareBoxWidth(props.series.size, room)
        : shareVignetteWidth(room);
  const images = visualWidth === null ? null : imageUris(props, visualWidth);
  const imagesKey = images?.join('\n') ?? null;
  useEffect(() => {
    if (images) onImages?.(images);
    // Les adresses changent avec la place mesurée, pas à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesKey]);
  const handle = shareHandle(props.pseudo);
  const title = props.kind === 'box' ? props.series.name : props.vignette.name;
  const subline =
    props.kind === 'box'
      ? shareBoxSub(props.series.size, handle)
      : shareVignetteSub(props.series.name, props.vignette.rarity, handle);
  const titleType = shareTitleType(title);
  // Gasoek One dessine ses accents au-dessus de la boîte d'une ligne serrée :
  // le « É » de « LES RÉPLIQUES » était rogné. Leur place est réservée au-dessus
  // du titre, sans rien déplacer (`displayAccentRoom`).
  const accentRoom = displayAccentRoom(
    title,
    titleType.fontSize,
    Platform.OS === 'android' ? PixelRatio.get() : undefined,
  );
  const label = props.kind === 'box' ? SHARE_STICKER.box : SHARE_STICKER.vignette;

  let visual = null;
  if (visualWidth !== null && props.kind === 'box') {
    visual = (
      <VignetteBox
        series={props.series}
        cases={props.cases}
        width={visualWidth}
        frame={{ border: box.border, shadow: box.shadow }}
        still
      />
    );
  } else if (visualWidth !== null && props.kind === 'vignette') {
    visual = (
      <Vignette
        vignette={props.vignette}
        series={props.series}
        width={visualWidth}
        serial={props.serial}
        shadow={big.shadow}
        still
        hidden
        style={{ transform: [{ rotate: `${big.rotate}deg` }] }}
      />
    );
  }

  return (
    <View
      ref={innerRef}
      collapsable={false}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Image à partager : ${title}, ${subline}`}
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
            minHeight: logo,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Logo height={logo} />
          <View style={{ transform: [{ rotate: `${sticker.rotate}deg` }] }}>
            <View
              style={{
                position: 'absolute',
                left: sticker.shadow,
                top: sticker.shadow,
                right: -sticker.shadow,
                bottom: -sticker.shadow,
                borderRadius: sticker.radius,
                backgroundColor: palette['nori-900'],
                opacity: sticker.shadowOpacity,
              }}
            />
            <View
              style={{
                height: sticker.height,
                justifyContent: 'center',
                paddingHorizontal: sticker.paddingH,
                borderRadius: sticker.radius,
                backgroundColor: palette['nori-900'],
              }}
            >
              <Text
                variant="eyebrow"
                fixed
                numberOfLines={1}
                style={{
                  fontSize: sticker.fontSize,
                  lineHeight: sticker.height,
                  letterSpacing: sticker.letterSpacing,
                  color: palette['yolk-300'],
                }}
              >
                {label}
              </Text>
            </View>
          </View>
        </View>
        <View
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
          onLayout={(event) => setRoom(Math.floor(event.nativeEvent.layout.height))}
        >
          {visual}
        </View>
        <View style={{ gap: titlesGap }}>
          <Text
            variant="display-xl"
            fixed
            numberOfLines={SHARE_COLLECTION.title.lines}
            style={{
              fontSize: titleType.fontSize,
              lineHeight: titleType.lineHeight,
              letterSpacing: titleType.letterSpacing,
              color: palette['nori-900'],
              paddingTop: accentRoom,
              marginTop: -accentRoom,
            }}
          >
            {title}
          </Text>
          <Text
            variant="label-l"
            fixed
            style={{
              fontSize: sub.fontSize,
              lineHeight: sub.lineHeight,
              color: palette['nori-900'],
            }}
          >
            {subline}
          </Text>
        </View>
        <ShareFoot address={props.address} cta={SHARE_COLLECTION_CTA} />
      </View>
    </View>
  );
}

/** Les adresses des images de l'image partagée, celles que ses vignettes chargent. */
function imageUris(props: ShareCollectionCardProps, width: number): string[] {
  const uri = (source: { uri?: string } | null) => (source?.uri ? [source.uri] : []);
  if (props.kind === 'vignette') return uri(vignetteImageSource(props.vignette, width, 'm'));
  return boxLayout(width, props.series.size, false, box.border)
    .rows.flat()
    .flatMap((cell) => {
      const item = props.cases[cell.index];
      return item?.owned ? uri(vignetteImageSource(item.vignette, cell.width, cell.size)) : [];
    });
}
