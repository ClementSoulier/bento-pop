import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { MiniPlayer, PodcastPlayer } from '@/components/podcast';
import { EmptyState, IconButton, Screen, Spinner } from '@/design';
import {
  episodeActionLabel,
  episodesQueryOptions,
  playableEpisode,
  type FeedEpisode,
} from '@/lib/episodes';
import { LANDING_URL } from '@/lib/landing-url';
import { canPlayPodcasts } from '@/lib/player-runtime';
import { usePlayer } from '@/state/player';

/**
 * L'écran d'un podcast (chantier 37, §5.2), « le plateau jaune » (D38), ouvert
 * par sa carte dans La table ou par un lien `/podcasts/<slug>` d'un article.
 * Plein écran, sans barre d'onglets, monté par le bas et refermé par le
 * chevron, en glissant vers le bas depuis la barre du chevron (D40,
 * `app/_layout.tsx`), ou en tirant la page vers le bas depuis son haut (iOS).
 *
 * Pendant l'écoute d'un autre épisode, son mini-lecteur se tient au bas de
 * l'écran : c'est lui qui commande ce qu'on entend (D33).
 *
 * L'épisode se lit dans la liste du fil, déjà en mémoire, et la demande s'il
 * n'y est pas (arrivée par un article). Un slug inconnu : « Épisode
 * introuvable », comme l'article ; un épisode sans fichier, ou une app sans le
 * module audio (D32) : sa plateforme (D10).
 */
export default function PodcastScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, isPending, refetch } = useQuery(episodesQueryOptions(fetch, LANDING_URL));
  const episode = data?.find((e) => e.kind === 'podcast' && e.slug === slug);
  const playable = episode && canPlayPodcasts() ? playableEpisode(episode) : null;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/table'));
  // Un autre épisode est chargé : son mini-lecteur au bas de l'écran (D33).
  const otherLoaded = usePlayer((s) => s.episode != null && s.episode.slug !== slug);

  if (episode && playable) {
    return (
      <Screen column="feed" tone="brand">
        <CloseBar onClose={close} />
        <PodcastPlayer
          episode={episode}
          playable={playable}
          onClose={close}
          reachesBottom={!otherLoaded}
        />
        <MiniPlayer hideFor={slug} safeBottom />
      </Screen>
    );
  }
  return (
    <Screen column="feed">
      <CloseBar onClose={close} />
      <View style={{ flex: 1, justifyContent: 'center', padding: 16 }}>
        {episode ? (
          <Elsewhere episode={episode} />
        ) : isPending ? (
          <View style={{ alignItems: 'center' }}>
            <Spinner label="Chargement de l’épisode" />
          </View>
        ) : data ? (
          <EmptyState
            mood="surpris"
            title="Épisode introuvable"
            message="Il n’est plus en ligne, ou pas encore."
          />
        ) : (
          <EmptyState
            mood="gene"
            title="Connexion perdue"
            message="L’épisode n’a pas pu se charger."
            action="Réessayer"
            actionAccessibilityLabel="Réessayer de charger l’épisode"
            actionVariant="secondary"
            onAction={() => void refetch()}
          />
        )}
      </View>
      <MiniPlayer hideFor={slug} safeBottom />
    </Screen>
  );
}

/** Le chevron qui referme l'écran vers le bas. */
function CloseBar({ onClose }: { onClose: () => void }) {
  return (
    <View style={{ height: 52, justifyContent: 'center', paddingHorizontal: 8 }}>
      <IconButton icon="caret-down" label="Fermer" onPress={onClose} />
    </View>
  );
}

/** Un podcast que l'app ne sait pas lire : sa plateforme le joue (D10, D32). */
function Elsewhere({ episode }: { episode: FeedEpisode }) {
  return (
    <EmptyState
      mood="content"
      title="Pas encore à écouter ici"
      message="Cet épisode s’écoute sur sa plateforme pour l’instant."
      action={episodeActionLabel(episode)}
      actionVariant="secondary"
      onAction={() => {
        Linking.openURL(episode.openUrl).catch(() => {});
      }}
    />
  );
}
