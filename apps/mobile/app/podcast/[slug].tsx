import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, EmptyState, Screen, Spinner, Text, TopBar } from '@/design';
import { episodesQueryOptions, playableEpisode } from '@/lib/episodes';
import { LANDING_URL } from '@/lib/landing-url';
import { formatClock } from '@/lib/player-rules';
import { usePlayer } from '@/state/player';

/**
 * Le lecteur d'un podcast (chantier 37, §5.2), ouvert par sa carte dans La table.
 *
 * Provisoire : le lot 2 n'en a que la lecture de l'épisode et ses états vides ;
 * le dessin choisi, « le plateau jaune » (D38), est le lot 3.
 */
export default function PodcastScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, isPending, refetch } = useQuery(episodesQueryOptions(fetch, LANDING_URL));
  const episode = data?.find((e) => e.kind === 'podcast' && e.slug === slug);
  const playable = episode ? playableEpisode(episode) : null;

  const loaded = usePlayer((s) => playable !== null && s.episode?.id === playable.id);
  const playing = usePlayer((s) => loaded && s.playing);
  const position = usePlayer((s) => (loaded ? Math.floor(s.position) : 0));

  return (
    <Screen>
      <TopBar
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/table'))}
      />
      <View style={{ flex: 1, justifyContent: 'center', padding: 16, gap: 16 }}>
        {episode && playable ? (
          <>
            <Text variant="title-2">{episode.title}</Text>
            <Text variant="body">{formatClock(position)}</Text>
            <Button
              label={playing ? 'Mettre en pause' : 'Lire'}
              onPress={() =>
                playing ? usePlayer.getState().pause() : usePlayer.getState().start(playable)
              }
            />
          </>
        ) : isPending ? (
          <View style={{ alignItems: 'center' }}>
            <Spinner />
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
            actionVariant="secondary"
            onAction={() => void refetch()}
          />
        )}
      </View>
    </Screen>
  );
}
