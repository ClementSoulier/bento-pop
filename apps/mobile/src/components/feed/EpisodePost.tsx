import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { Button, Icon, PostHeader, Sticker, Text, ThemeProvider, useTheme } from '@/design';
import { LIGHT_GROUND } from '@/design/structure/column';
import {
  listenAccessibilityLabel,
  listenLabel,
  listeningOf,
  type EpisodeListening,
} from '@/lib/episode-listening';
import {
  EPISODE_IN_APP_HINT,
  episodeAccessibilityLabel,
  episodeActionLabel,
  episodeAuthor,
  episodeBadgeLabel,
  episodeDurationLabel,
  episodeImageUrl,
  episodeOpenHint,
  playableEpisode,
  type FeedEpisode,
} from '@/lib/episodes';
import type { PlayableEpisode } from '@/lib/player-rules';
import { canPlayPodcasts } from '@/lib/player-runtime';
import { relativeDate } from '@/lib/relative-date';
import { usePlayer } from '@/state/player';

/** Le rayon de la carte, 20, et celui de la vignette, posée dans ses 12 de marge. */
const CARD_RADIUS = 20;
const THUMB_RADIUS = 12;

/** Le filet de progression : le contour encre de 2 garde 4 de couleur. */
const PROGRESS_HEIGHT = 8;

type EpisodePostProps = {
  episode: FeedEpisode;
  /** Horloge injectable, pour des captures et des tests reproductibles. */
  now?: number;
  /** Le catalogue montre un état d'écoute sans lire de son ni ouvrir d'écran. */
  preview?: EpisodeListening;
};

/**
 * Un épisode de l'émission ou du podcast dans La table (chantier 19, D5),
 * au dessin du design (chantier 33, D3) : l'en-tête d'un post signé « Bento Pop -
 * Podcast », Popy content sur jaune, puis la carte de `t02`, fond `wasabi-300`,
 * contour encre de 2, rayon 20, la pastille « S2 · E4 » d'un `Sticker` jaune.
 * La maquette ne dessine que cela ; la carte garde ce que montre celle
 * d'aujourd'hui : la vignette, la durée, le titre, où mène le tap.
 *
 * **Une émission**, et un podcast que l'app ne sait pas lire (sans fichier, ou
 * sans le module audio, D10 et D32 du 37), ouvrent leur plateforme (D3 du 19)
 * par `Linking`, qui passe par l'app YouTube ou Spotify quand elle est installée ;
 * l'adresse a été vérifiée à la lecture de la route (D8 du 19, `isAllowedOpenUrl`).
 *
 * **Un podcast** s'écoute dans l'app (chantier 37, §5.1) : sa miniature, ou sa
 * pochette recadrée en 16:9 (D39) ; au pied, « Écouter ». Deux zones (D26) : la
 * carte ouvre l'écran sans rien lancer, le bouton l'ouvre et lance la lecture.
 * Commencé, un filet de progression sous l'image et « Reprendre · 12 min
 * restantes » ; en train de jouer, « En lecture » (D44).
 *
 * **Accessibilité.** Un seul élément pour une émission, comme un post : le libellé
 * dit le type, le numéro, le titre, la durée et la date, l'indication où s'ouvre
 * l'épisode. Deux pour un podcast, la carte puis son bouton.
 */
export function EpisodePost({ episode, now, preview }: EpisodePostProps) {
  const playable = playableEpisode(episode);
  return playable && (preview || canPlayPodcasts()) ? (
    <PodcastPost episode={episode} playable={playable} now={now} preview={preview} />
  ) : (
    <LinkPost episode={episode} now={now} />
  );
}

function LinkPost({ episode, now }: EpisodePostProps) {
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
        <EpisodeHeader episode={episode} now={now} />
        <Card style={{ gap: 12, padding: 12 }}>
          <EpisodeImage episode={episode} />
          <EpisodeTitle episode={episode} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text variant="label-s">{episodeActionLabel(episode)}</Text>
            <Icon name="arrow-up-right" size={14} />
          </View>
        </Card>
      </View>
    </Pressable>
  );
}

function PodcastPost({
  episode,
  playable,
  now,
  preview,
}: EpisodePostProps & { playable: PlayableEpisode }) {
  const live = usePlayer(useShallow((state) => listeningOf(episode.id, state)));
  const listening = preview ?? live;
  const open = () => {
    if (preview) return;
    router.push({ pathname: '/podcast/[slug]', params: { slug: episode.slug } });
  };
  const listen = () => {
    if (preview) return;
    usePlayer.getState().start(playable);
    open();
  };

  return (
    <View style={{ gap: 10 }}>
      {/* L'en-tête s'ouvre aussi, sans être lu : la carte dit déjà l'auteur et la date. */}
      <Pressable
        onPress={open}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <EpisodeHeader episode={episode} now={now} />
      </Pressable>
      <Card>
        <Pressable
          onPress={open}
          accessible
          accessibilityRole="link"
          accessibilityLabel={episodeAccessibilityLabel(episode, now)}
          accessibilityHint={EPISODE_IN_APP_HINT}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ gap: 12, padding: 12 }}
          >
            <View style={{ gap: 8 }}>
              <EpisodeImage episode={episode} />
              {listening.kind === 'new' ? null : <Progress percent={listening.percent} />}
            </View>
            <EpisodeTitle episode={episode} />
          </View>
        </Pressable>
        {/* Le reste du pied ouvre l'épisode, comme la carte ; le bouton est dedans. */}
        <Pressable
          onPress={open}
          accessible={false}
          importantForAccessibility="no"
          style={{ flexDirection: 'row', paddingHorizontal: 12, paddingBottom: 12 }}
        >
          <Button
            size="md"
            variant="inverse"
            iconWeight="fill"
            icon={listening.kind === 'playing' ? 'music-notes' : 'play'}
            label={listenLabel(listening)}
            accessibilityLabel={listenAccessibilityLabel(listening)}
            accessibilityHint={listening.kind === 'playing' ? EPISODE_IN_APP_HINT : undefined}
            onPress={listen}
            style={{ flexShrink: 1 }}
          />
        </Pressable>
      </Card>
    </View>
  );
}

function EpisodeHeader({ episode, now }: EpisodePostProps) {
  return (
    <PostHeader
      handle={episodeAuthor(episode.kind)}
      time={relativeDate(episode.publishedAt, now)}
      mood="content"
      color="yolk"
    />
  );
}

/** Verte dans les deux thèmes, donc tout ce qu'elle contient en clair (chantier 55, D3). */
function Card({ style, children }: { style?: ViewStyle; children: ReactNode }) {
  const { palette } = useTheme();
  return (
    <ThemeProvider scheme="light">
      <View
        {...LIGHT_GROUND}
        style={[
          {
            borderRadius: CARD_RADIUS,
            borderWidth: 2,
            borderColor: palette['nori-900'],
            backgroundColor: palette['wasabi-300'],
          },
          style,
        ]}
      >
        {children}
      </View>
    </ThemeProvider>
  );
}

/** La vignette, sa durée, et la pastille « S2 · E4 » dans la marge de la carte. */
function EpisodeImage({ episode }: { episode: FeedEpisode }) {
  const { palette } = useTheme();
  const image = episodeImageUrl(episode);
  const duration = episodeDurationLabel(episode.durationSeconds);
  return (
    <View>
      <View
        style={{
          aspectRatio: 16 / 9,
          borderRadius: THUMB_RADIUS,
          overflow: 'hidden',
          backgroundColor: palette['nori-900'],
        }}
      >
        {image ? (
          <Image
            source={{ uri: image }}
            style={StyleSheet.absoluteFill}
            // Les vignettes YouTube sont en 4:3, bandes noires comprises, et les
            // pochettes carrées, le plus souvent entre deux bandes blanches :
            // recadrées en 16:9, il n'en reste que l'image.
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={160}
            recyclingKey={image}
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
      {/* La pastille de `t02`, sur le coin de la vignette. */}
      <View style={{ position: 'absolute', top: 0, left: 0 }}>
        <Sticker label={episodeBadgeLabel(episode)} tone="yolk" tilt={0} compact />
      </View>
    </View>
  );
}

function EpisodeTitle({ episode }: { episode: FeedEpisode }) {
  return (
    <Text variant="title-3" numberOfLines={3}>
      {episode.title}
    </Text>
  );
}

/** La part écoutée, au vocabulaire de la jauge du lecteur (D38) : rail crème au contour encre. */
function Progress({ percent }: { percent: number }) {
  const { palette, radius } = useTheme();
  return (
    <View
      style={{
        height: PROGRESS_HEIGHT,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: palette['nori-900'],
        overflow: 'hidden',
        backgroundColor: palette['rice-100'],
      }}
    >
      <View
        style={{ height: '100%', width: `${percent}%`, backgroundColor: palette['yolk-300'] }}
      />
    </View>
  );
}
