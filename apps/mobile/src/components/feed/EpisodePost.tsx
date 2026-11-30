import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, PostHeader, Sticker, Text, useTheme } from '@/design';
import {
  episodeAccessibilityLabel,
  episodeActionLabel,
  episodeAuthor,
  episodeBadgeLabel,
  episodeDurationLabel,
  episodeOpenHint,
  type FeedEpisode,
} from '@/lib/episodes';
import { relativeDate } from '@/lib/relative-date';

/** Le rayon de la carte, 20, et celui de la vignette, posée dans ses 12 de marge. */
const CARD_RADIUS = 20;
const THUMB_RADIUS = 12;

type EpisodePostProps = {
  episode: FeedEpisode;
  /** Horloge injectable, pour des captures et des tests reproductibles. */
  now?: number;
};

/**
 * Un épisode de l'émission ou du podcast dans La table (chantier 19, D5),
 * au dessin du design (chantier 33, D3) : l'en-tête d'un post signé « Bento Pop -
 * Podcast », Popy content sur jaune, puis la carte de `t02`, fond `wasabi-300`,
 * contour encre de 2, rayon 20, la pastille « S2 · E4 » d'un `Sticker` jaune.
 * La maquette ne dessine que cela ; la carte garde ce que montre celle
 * d'aujourd'hui : la vignette, la durée, le titre, où mène le tap.
 *
 * Le tap ouvre la plateforme (D3 du 19) par `Linking`, qui passe par l'app
 * YouTube ou Spotify quand elle est installée ; l'adresse a été vérifiée à la
 * lecture de la route (D8 du 19, `isAllowedOpenUrl`).
 *
 * **Accessibilité.** Un seul élément, comme un post : le libellé dit le type, le
 * numéro, le titre, la durée et la date, l'indication où s'ouvre l'épisode. Rôle
 * « lien » : le tap quitte l'app.
 */
export function EpisodePost({ episode, now }: EpisodePostProps) {
  const { palette } = useTheme();
  const duration = episodeDurationLabel(episode.durationSeconds);
  const open = () => {
    // Une adresse https s'ouvre toujours, au pire dans le navigateur : un échec
    // n'a rien à proposer à la place.
    Linking.openURL(episode.openUrl).catch(() => {});
  };

  return (
    <Pressable
      onPress={open}
      accessible
      accessibilityRole="link"
      accessibilityLabel={episodeAccessibilityLabel(episode, now)}
      accessibilityHint={episodeOpenHint(episode.platform)}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: 10 }}
      >
        <PostHeader
          handle={episodeAuthor(episode.kind)}
          time={relativeDate(episode.publishedAt, now)}
          mood="content"
          color="yolk"
        />
        <View
          style={{
            gap: 12,
            padding: 12,
            borderRadius: CARD_RADIUS,
            borderWidth: 2,
            borderColor: palette['nori-900'],
            backgroundColor: palette['wasabi-300'],
          }}
        >
          <View
            style={{
              aspectRatio: 16 / 9,
              borderRadius: THUMB_RADIUS,
              overflow: 'hidden',
              backgroundColor: palette['nori-900'],
            }}
          >
            {episode.thumbnailUrl ? (
              <Image
                source={{ uri: episode.thumbnailUrl }}
                style={StyleSheet.absoluteFill}
                // Les vignettes YouTube sont en 4:3, bandes noires comprises :
                // recadrées en 16:9, il n'en reste que l'image.
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={160}
                recyclingKey={episode.thumbnailUrl}
              />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Icon
                  name={episode.kind === 'show' ? 'monitor-play' : 'music-notes'}
                  size={48}
                  color="text-on-inverse"
                />
              </View>
            )}
            {duration ? (
              <View
                style={{
                  position: 'absolute',
                  right: 10,
                  bottom: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 6,
                  backgroundColor: palette['nori-900'],
                }}
              >
                <Text
                  variant="label-s"
                  color="text-on-inverse"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {duration}
                </Text>
              </View>
            ) : null}
          </View>
          {/* La pastille de `t02`, dans la marge de la carte, sur le coin de la vignette. */}
          <View style={{ position: 'absolute', top: 12, left: 12 }}>
            <Sticker label={episodeBadgeLabel(episode)} tone="yolk" tilt={0} compact />
          </View>
          <Text variant="title-3" numberOfLines={3}>
            {episode.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text variant="label-s">{episodeActionLabel(episode)}</Text>
            <Icon name="arrow-up-right" size={14} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}
